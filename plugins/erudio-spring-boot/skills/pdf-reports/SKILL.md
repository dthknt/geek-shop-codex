---
name: pdf-reports
description: PDF reports with JasperReports 7 on Spring Boot 4 — dependencies (including jasperreports-jdt for the fat jar), .jrxml templates compiled once and cached, filling with a bean data source, sub-reports passed as a compiled JasperReport parameter, images and QR codes, the missing-font fix for Linux, a PDF download endpoint, and tests.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the base package layout and the code style conventions. CSV/XLSX export and the factory that selects a format by `Accept` header are in [`../file-import-export/SKILL.md`](../file-import-export/SKILL.md).

# PDF Reports — erudio style

Templates are `.jrxml` files under `src/main/resources/templates/`, **compiled at runtime** (no precompiled `.jasper` files to keep in sync), the compiled report is cached, and the report is filled from a bean collection and exported to a PDF held in memory.

---

## Dependencies

Versions come from a `<jasperreports.version>` property (not managed by the BOM — see `maven-config`):
```xml
<dependency>
    <groupId>net.sf.jasperreports</groupId>
    <artifactId>jasperreports</artifactId>
    <version>${jasperreports.version}</version>
</dependency>
<dependency>
    <groupId>net.sf.jasperreports</groupId>
    <artifactId>jasperreports-fonts</artifactId>
    <version>${jasperreports.version}</version>
</dependency>
<dependency>
    <groupId>net.sf.jasperreports</groupId>
    <artifactId>jasperreports-pdf</artifactId>
    <version>${jasperreports.version}</version>
</dependency>
<dependency>
    <groupId>net.sf.jasperreports</groupId>
    <artifactId>jasperreports-jdt</artifactId>
    <version>${jasperreports.version}</version>
</dependency>
```
**`jasperreports-jdt` is what makes PDF export work from `java -jar` and from a Docker image.** JasperReports compiles the template's expressions to Java; without it, it uses `javac`, which cannot read classes inside the nested jars of a Spring Boot fat jar and fails with `cannot find symbol ... JREvaluator`. With the Eclipse JDT compiler on the classpath the compilation happens in memory and the same code works from the IDE, the fat jar and a container. A plain `COPY target/*.jar app.jar` Dockerfile is enough.

`jasperreports-pdf` also brings OpenPDF (`com.lowagie.text.pdf.*`), which the tests use to read the generated PDF. **With Gradle, add Jaspersoft's repository** next to `mavenCentral()` — OpenPDF's Jaspersoft build is not on Maven Central, Maven follows the repository the POM declares and Gradle does not (the exact line is in the Gradle section of `maven-config`). QR codes (optional) need `com.google.zxing:core` and `javase` (`${zxing.version}`).

---

## Fonts on Linux

A template that asks for a font the machine does not have (for example `Arial`, present on Windows and macOS but not on GitHub runners or slim containers) fails with `JRFontNotFoundException`. Tell JasperReports to fall back to a default font with a `jasperreports.properties` file **on the classpath** (JasperReports reads it from there, not from `-D` system properties):

`src/main/resources/jasperreports.properties`
```properties
net.sf.jasperreports.awt.ignore.missing.font=true
```
This looks removable and is not: without it the report works on the developer's Windows machine and breaks in CI and in production containers.

---

## Template

A minimal list report (JRXML for JasperReports 7). Bean properties become `$F{...}` fields — the field name must match the bean property (`getLaunchDate()` → `launchDate`), and the class must match its Java type (`java.time.LocalDate` for a `LocalDate`):

`src/main/resources/templates/catalog.jrxml`
```xml
<jasperReport name="catalog" language="java" pageWidth="595" pageHeight="842" columnWidth="555" leftMargin="20" rightMargin="20" topMargin="20" bottomMargin="20">
	<field name="title" class="java.lang.String"/>
	<field name="author" class="java.lang.String"/>
	<field name="launchDate" class="java.time.LocalDate"/>
	<title height="40">
		<element kind="staticText" x="0" y="0" width="555" height="30" fontSize="18.0" bold="true">
			<text><![CDATA[Book catalog]]></text>
		</element>
	</title>
	<columnHeader height="24">
		<element kind="staticText" x="0" y="0" width="250" height="24" bold="true">
			<text><![CDATA[Title]]></text>
		</element>
		<element kind="staticText" x="250" y="0" width="200" height="24" bold="true">
			<text><![CDATA[Author]]></text>
		</element>
		<element kind="staticText" x="450" y="0" width="105" height="24" bold="true">
			<text><![CDATA[Launch]]></text>
		</element>
	</columnHeader>
	<detail>
		<band height="22">
			<element kind="textField" x="0" y="0" width="250" height="22">
				<expression><![CDATA[$F{title}]]></expression>
			</element>
			<element kind="textField" x="250" y="0" width="200" height="22">
				<expression><![CDATA[$F{author}]]></expression>
			</element>
			<element kind="textField" x="450" y="0" width="105" height="22">
				<expression><![CDATA[$F{launchDate}.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy"))]]></expression>
			</element>
		</band>
	</detail>
</jasperReport>
```
Design templates in Jaspersoft Studio and copy the `.jrxml` in; Studio adds `uuid` and `property` attributes that the runtime does not need. Date fields exposed as `LocalDate` are formatted in the expression; a `LocalDate` field in an old template declared as `java.util.Date` must be changed to `java.time.LocalDate`.

---

## Service

Compile each template **once** and reuse the compiled `JasperReport` (compiling on every request is slow and repeats the JDT work). Copy the parameter map: JasperReports adds its own `REPORT_*` entries to the map you pass, so an immutable `Map.of()` fails with `UnsupportedOperationException`.

```java
@Component
public class PdfReportService {

    private final Map<String, JasperReport> reports = new ConcurrentHashMap<>();

    public Resource render(String template, Collection<?> rows, Map<String, Object> parameters) throws Exception {
        JasperReport report = compiled(template);
        var jasperPrint = JasperFillManager.fillReport(
            report, new HashMap<>(parameters), new JRBeanCollectionDataSource(rows));
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            JasperExportManager.exportReportToPdfStream(jasperPrint, out);
            return new ByteArrayResource(out.toByteArray());
        }
    }

    public JasperReport compiled(String template) throws Exception {
        JasperReport cached = reports.get(template);
        if (cached != null) return cached;
        String path = "/templates/" + template;
        try (InputStream stream = getClass().getResourceAsStream(path)) {
            if (stream == null) throw new IllegalStateException("Template file not found: " + path);
            JasperReport report = JasperCompileManager.compileReport(stream);
            reports.put(template, report);
            return report;
        }
    }
}
```
- Imports come from `net.sf.jasperreports.engine.*` and `net.sf.jasperreports.engine.data.JRBeanCollectionDataSource`.
- The result is a `ByteArrayResource` — never a file on disk.
- **The cache means editing a `.jrxml` needs an application restart.** The compiled `JasperReport` is safe to share between threads (test it: fill the same report from several threads).
- Read the template through the classpath (`getResourceAsStream`), never through `getResource(...).getPath()` — inside a fat jar there is no file path (`app.jar!/templates/...` gives `FileNotFoundException`).

### One-record reports with a sub-report
A report whose main data source is a single record and that embeds a list (a person and their books) takes the **compiled sub-report as a parameter**:

```java
Map<String, Object> parameters = new HashMap<>();
parameters.put("BOOK_SUB_REPORT", compiled("books.jrxml"));
parameters.put("SUB_REPORT_DATA_SOURCE", new JRBeanCollectionDataSource(person.getBooks()));

var jasperPrint = JasperFillManager.fillReport(
    compiled("person.jrxml"), parameters, new JRBeanCollectionDataSource(List.of(person)));
```
In `person.jrxml` the parameters are declared and the sub-report element uses them (`JasperReport` here is `net.sf.jasperreports.engine.JasperReport`):
```xml
<parameter name="BOOK_SUB_REPORT" class="net.sf.jasperreports.engine.JasperReport"/>
<parameter name="SUB_REPORT_DATA_SOURCE" class="net.sf.jasperreports.engine.data.JRBeanCollectionDataSource"/>

<element kind="subreport" x="10" y="0" width="534" height="60">
	<dataSourceExpression><![CDATA[$P{SUB_REPORT_DATA_SOURCE}]]></dataSourceExpression>
	<expression><![CDATA[$P{BOOK_SUB_REPORT}]]></expression>
</element>
```
Passing a file path to a precompiled `.jasper` (`SUB_REPORT_PATH`) does not survive a fat jar; passing the compiled object does. That is also why the repository has no `.jasper` files.

### Images and QR codes
An image element takes an `InputStream` parameter (`<parameter name="QR_CODEIMAGE" class="java.io.InputStream"/>` and `<element kind="image" ...><expression><![CDATA[$P{QR_CODEIMAGE}]]></expression></element>`). A QR code is generated in memory with ZXing and passed as the stream:
```java
@Service
public class QRCodeService {

    public InputStream generateQRCode(String url, int width, int height) throws Exception {
        QRCodeWriter qrCodeWriter = new QRCodeWriter();
        BitMatrix bitMatrix = qrCodeWriter.encode(url, BarcodeFormat.QR_CODE, width, height);

        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        MatrixToImageWriter.writeToStream(bitMatrix, "PNG", outputStream);
        return new ByteArrayInputStream(outputStream.toByteArray());
    }
}
```
An image whose URL is inside the template (a logo loaded from `https://…`) is downloaded **while the report is generated**: the report then needs outbound network access, fails offline, and is slower. Prefer images from the classpath (`getClass().getResourceAsStream`) or pass them as parameters.

---

## Endpoint

Return the PDF as a `Resource` with a download `Content-Disposition`. Produce only what the endpoint really supports:

```java
@GetMapping(value = "/report", produces = MediaType.APPLICATION_PDF_VALUE)
public ResponseEntity<Resource> report() throws Exception {
    Resource pdf = reports.render("catalog.jrxml", books, Map.of());
    return ResponseEntity.ok()
        .contentType(MediaType.APPLICATION_PDF)
        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"catalog.pdf\"")
        .body(pdf);
}
```
When the PDF is one of several formats chosen by the `Accept` header (see `file-import-export`), the same controller method produces all of them.

**Error responses on PDF-only endpoints.** If such an endpoint throws (a missing record, for example) and the client asked with `Accept: application/pdf` only, the global handler cannot render its JSON error for that `Accept`, and the client receives an **empty** response (403 with Spring Security's blocked error dispatch), not the 404 you expect. Add `application/json` to the `Accept` header to see the real error — and assert that in tests.

---

## Tests

Unit-test the service without Spring; read the PDF back with OpenPDF to assert on its content:

```java
class PdfReportServiceTest {

    private final PdfReportService service = new PdfReportService();

    @Test
    void rendersAPdfWithTheRows() throws Exception {
        var pdf = service.render("catalog.jrxml", List.of(book("Clean Code", "Robert C. Martin")), Map.of());
        byte[] bytes = pdf.getContentAsByteArray();
        assertEquals("%PDF", new String(bytes, 0, 4, US_ASCII));

        var reader = new PdfReader(bytes);
        try {
            var text = new PdfTextExtractor(reader).getTextFromPage(1);
            assertTrue(text.contains("Book catalog"), text);
            assertTrue(text.contains("Clean Code"), text);
            assertTrue(text.contains("29/11/2017"), text);
        } finally {
            reader.close();
        }
    }

    @Test
    void compilesEachTemplateOnlyOnce() throws Exception {
        assertSame(service.compiled("catalog.jrxml"), service.compiled("catalog.jrxml"));
    }

    @Test
    void spansSeveralPages() throws Exception {
        List<BookDTO> books = new ArrayList<>();
        for (int i = 0; i < 120; i++) books.add(book("Title " + i, "Author"));
        var reader = new PdfReader(service.render("catalog.jrxml", books, Map.of()).getContentAsByteArray());
        try {
            assertTrue(reader.getNumberOfPages() > 1);
        } finally {
            reader.close();
        }
    }
}
```
- Also test: no rows still yields a valid one-page PDF; several threads rendering at once; an unknown template fails with a clear message.
- A test whose template loads an image from an external host must **skip itself when the host is unreachable** (JUnit `Assumptions`) — otherwise the build depends on the network. A small helper that opens a socket to the host with a short timeout and calls `Assumptions.assumeTrue(...)` is enough.
- Fonts, locale and network differ between Windows/macOS and a Linux runner. A PDF test that passes locally and fails in CI is almost always the missing-font issue — reproduce it in a Linux container before changing code: `docker run --rm -v <copy-of-the-project>:/work -w /work maven:3.9-eclipse-temurin-25-noble mvn -B test -Dtest=PdfReportServiceTest`. With Gradle: `docker run --rm -v <copy-of-the-project>:/work -w /work eclipse-temurin:25-jdk ./gradlew cleanTest test --tests PdfReportServiceTest`.

---

## Key rules

- Add `jasperreports-jdt` — it is what lets a fat jar (and a Docker image) compile templates.
- `jasperreports.properties` with `net.sf.jasperreports.awt.ignore.missing.font=true` on the classpath — for Linux runners and containers.
- Templates in `src/main/resources/templates/*.jrxml`; no `.jasper` files; never a file path for a sub-report.
- Compile each template once (cache); restart the application after editing a template.
- Pass a **mutable** parameter map to `fillReport`.
- Sub-reports go in as a compiled `JasperReport` parameter; images as `InputStream` parameters; nothing written to disk.
- `LocalDate` fields are declared `java.time.LocalDate` in the template and formatted in the expression.
- Do not depend on the network at report time; skip tests that do when the host is unreachable.
- Tests read the PDF back (`%PDF` header, OpenPDF text extraction), and cover the multi-page and empty cases.
