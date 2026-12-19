---
name: file-import-export
description: File import (XLSX/CSV to DTOs) and export (DTOs to XLSX/CSV, plus PDF when the project has the pdf-reports skill) via Apache POI and Commons CSV, selected at runtime via factory beans keyed on the Accept header or the file extension, with client errors answered as 400.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the base package layout and the code style conventions. PDF export is in [`../pdf-reports/SKILL.md`](../pdf-reports/SKILL.md); storing uploaded files on disk is in [`../file-upload-download/SKILL.md`](../file-upload-download/SKILL.md).

# File Import & Export — erudio style

Two distinct concerns in the same `file/` package: **import** (inbound — `MultipartFile` → `List<DTO>`) and **export** (outbound — `List<DTO>` / entity → `Resource`). Format selection at runtime via factory pattern + `Accept` header (export) or filename extension (import). Dependencies: `org.apache.poi:poi-ooxml` and `org.apache.commons:commons-csv` (explicit versions, see `maven-config`).

---

## Package structure

```
br.com.erudio/
├── file/
│   ├── exporter/
│   │   ├── MediaTypes.java                  # MIME type constants
│   │   ├── contract/
│   │   │   └── PersonExporter.java          # exporter interface
│   │   ├── factory/
│   │   │   └── FileExporterFactory.java     # selects impl by Accept header
│   │   └── impl/
│   │       ├── XlsxExporter.java
│   │       ├── CsvExporter.java
│   │       └── PdfExporter.java             # only with the pdf-reports skill
│   └── importer/
│       ├── contract/
│       │   └── FileImporter.java            # importer interface
│       ├── factory/
│       │   └── FileImporterFactory.java     # selects impl by file extension
│       └── impl/
│           ├── XlsxImporter.java
│           └── CsvImporter.java
├── services/
│   └── PersonService.java                   # calls factories, returns Resource
└── controllers/
    └── PersonController.java                # exportPage, export (single), massCreation
```

---

## MediaTypes

Interface with MIME type string constants — used in `@GetMapping(produces = ...)`, factories, and Swagger `@Content(mediaType = ...)`.

```java
public interface MediaTypes {
    String APPLICATION_XLSX_VALUE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    String APPLICATION_CSV_VALUE  = "text/csv";
    String APPLICATION_PDF_VALUE  = "application/pdf";
}
```

---

## Contracts

### PersonExporter
Two methods: list export (page) and single entity export.
```java
public interface PersonExporter {
    Resource exportPeople(List<PersonDTO> people) throws Exception;
    Resource exportPerson(PersonDTO person) throws Exception;
}
```

### FileImporter
Single method — receives `InputStream`, returns parsed DTOs.
```java
public interface FileImporter {
    List<PersonDTO> importFile(InputStream inputStream) throws Exception;
}
```

---

## Factories

Both use `ApplicationContext.getBean()` to retrieve Spring-managed `@Component` instances — avoids manual instantiation and keeps Spring lifecycle intact. An unsupported format is the **client's** mistake: `BadRequestException` (400), thrown by the factory. The `PdfExporter` branch belongs to projects with the `pdf-reports` skill; drop it otherwise.

### FileExporterFactory
Resolves by `Accept` header value.
```java
@Component
public class FileExporterFactory {

    @Autowired
    private ApplicationContext context;

    public PersonExporter getExporter(String acceptHeader) {
        if (acceptHeader.equalsIgnoreCase(MediaTypes.APPLICATION_XLSX_VALUE)) {
            return context.getBean(XlsxExporter.class);
        } else if (acceptHeader.equalsIgnoreCase(MediaTypes.APPLICATION_CSV_VALUE)) {
            return context.getBean(CsvExporter.class);
        } else if (acceptHeader.equalsIgnoreCase(MediaTypes.APPLICATION_PDF_VALUE)) {
            return context.getBean(PdfExporter.class);
        } else {
            throw new BadRequestException("Invalid File Format!");
        }
    }
}
```

### FileImporterFactory
Resolves by uploaded filename extension.
```java
@Component
public class FileImporterFactory {

    @Autowired
    private ApplicationContext context;

    public FileImporter getImporter(String fileName) {
        if (fileName.endsWith(".xlsx")) {
            return context.getBean(XlsxImporter.class);
        } else if (fileName.endsWith(".csv")) {
            return context.getBean(CsvImporter.class);
        } else {
            throw new BadRequestException("Invalid File Format!");
        }
    }
}
```

---

## Export implementations

All return `ByteArrayResource` — never write to disk, always stream to memory.

### XlsxExporter (Apache POI)
```java
@Component
public class XlsxExporter implements PersonExporter {

    @Override
    public Resource exportPeople(List<PersonDTO> people) throws Exception {
        try (Workbook workbook = new XSSFWorkbook()) {
            Sheet sheet = workbook.createSheet("People");

            String[] headers = {"ID", "First Name", "Last Name", "Address", "Gender", "Enabled"};
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(createHeaderCellStyle(workbook));
            }

            int rowIndex = 1;
            for (PersonDTO person : people) {
                Row row = sheet.createRow(rowIndex++);
                row.createCell(0).setCellValue(person.getId());
                row.createCell(1).setCellValue(person.getFirstName());
                row.createCell(2).setCellValue(person.getLastName());
                row.createCell(3).setCellValue(person.getAddress());
                row.createCell(4).setCellValue(person.getGender());
                row.createCell(5).setCellValue(
                    person.getEnabled() != null && person.getEnabled() ? "Yes" : "No");
            }

            for (int i = 0; i < headers.length; i++) {
                sheet.autoSizeColumn(i);
            }

            ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
            workbook.write(outputStream);
            return new ByteArrayResource(outputStream.toByteArray());
        }
    }

    private CellStyle createHeaderCellStyle(Workbook workbook) {
        CellStyle style = workbook.createCellStyle();
        Font font = workbook.createFont();
        font.setBold(true);
        style.setFont(font);
        style.setAlignment(HorizontalAlignment.CENTER);
        return style;
    }

    @Override
    public Resource exportPerson(PersonDTO person) throws Exception {
        return null;
    }
}
```

### CsvExporter (Apache Commons CSV)
```java
@Component
public class CsvExporter implements PersonExporter {

    @Override
    public Resource exportPeople(List<PersonDTO> people) throws Exception {
        ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
        OutputStreamWriter writer = new OutputStreamWriter(outputStream, StandardCharsets.UTF_8);

        CSVFormat csvFormat = CSVFormat.Builder.create()
            .setHeader("ID", "First Name", "Last Name", "Address", "Gender", "Enabled")
            .setSkipHeaderRecord(false)
            .get();

        try (CSVPrinter csvPrinter = new CSVPrinter(writer, csvFormat)) {
            for (PersonDTO person : people) {
                csvPrinter.printRecord(
                    person.getId(),
                    person.getFirstName(),
                    person.getLastName(),
                    person.getAddress(),
                    person.getGender(),
                    person.getEnabled()
                );
            }
        }
        return new ByteArrayResource(outputStream.toByteArray());
    }

    @Override
    public Resource exportPerson(PersonDTO person) throws Exception {
        return null;
    }
}
```

### PdfExporter
See [`../pdf-reports/SKILL.md`](../pdf-reports/SKILL.md) — a third implementation of the same `PersonExporter` contract, registered in the factory for `application/pdf`.

---

## Import implementations

### XlsxImporter (Apache POI)
Skips header row, validates each row before parsing, maps by column index.
```java
@Component
public class XlsxImporter implements FileImporter {

    @Override
    public List<PersonDTO> importFile(InputStream inputStream) throws Exception {
        try (XSSFWorkbook workbook = new XSSFWorkbook(inputStream)) {
            XSSFSheet sheet = workbook.getSheetAt(0);
            Iterator<Row> rowIterator = sheet.iterator();

            if (rowIterator.hasNext()) rowIterator.next();

            return parseRowsToPersonDtoList(rowIterator);
        }
    }

    private List<PersonDTO> parseRowsToPersonDtoList(Iterator<Row> rowIterator) {
        List<PersonDTO> people = new ArrayList<>();
        while (rowIterator.hasNext()) {
            Row row = rowIterator.next();
            if (isRowValid(row)) people.add(parseRowToPersonDto(row));
        }
        return people;
    }

    private PersonDTO parseRowToPersonDto(Row row) {
        PersonDTO person = new PersonDTO();
        person.setFirstName(row.getCell(0).getStringCellValue());
        person.setLastName(row.getCell(1).getStringCellValue());
        person.setAddress(row.getCell(2).getStringCellValue());
        person.setGender(row.getCell(3).getStringCellValue());
        person.setEnabled(true);
        return person;
    }

    private static boolean isRowValid(Row row) {
        return row.getCell(0) != null && row.getCell(0).getCellType() != CellType.BLANK;
    }
}
```

### CsvImporter (Apache Commons CSV)
Reads by column header name — CSV must have a header row matching the field names.
```java
@Component
public class CsvImporter implements FileImporter {

    @Override
    public List<PersonDTO> importFile(InputStream inputStream) throws Exception {
        CSVFormat format = CSVFormat.Builder.create()
            .setHeader()
            .setSkipHeaderRecord(true)
            .setIgnoreEmptyLines(true)
            .setTrim(true)
            .get();

        Iterable<CSVRecord> records = format.parse(new InputStreamReader(inputStream));
        return parseRecordsToPersonDTOs(records);
    }

    private List<PersonDTO> parseRecordsToPersonDTOs(Iterable<CSVRecord> records) {
        List<PersonDTO> people = new ArrayList<>();
        for (CSVRecord record : records) {
            PersonDTO person = new PersonDTO();
            person.setFirstName(record.get("first_name"));
            person.setLastName(record.get("last_name"));
            person.setAddress(record.get("address"));
            person.setGender(record.get("gender"));
            person.setEnabled(true);
            people.add(person);
        }
        return people;
    }
}
```

> XLSX import reads by **column index** (0, 1, 2…). CSV import reads by **header name** (`"first_name"`, `"last_name"`…). Match your template/CSV accordingly.

---

## Service layer

The service calls the factory to get the right implementation. **Client errors are not wrapped**: the factory lookup (and the empty-file / missing-name checks) happens outside the `try`, so an unsupported format stays a `BadRequestException` (400); only failures while reading, converting or saving are wrapped, keeping the cause.

```java
public Resource exportPage(Pageable pageable, String acceptHeader) {
    logger.info("Exporting a People page!");
    var people = repository.findAll(pageable)
        .map(person -> parseObject(person, PersonDTO.class))
        .getContent();
    PersonExporter exporter = this.exporter.getExporter(acceptHeader);
    try {
        return exporter.exportPeople(people);
    } catch (Exception e) {
        throw new FileStorageException("Error during file export!", e);
    }
}

public Resource exportPerson(Long id, String acceptHeader) {
    logger.info("Exporting data of one Person!");
    var person = repository.findById(id)
        .map(entity -> parseObject(entity, PersonDTO.class))
        .orElseThrow(() -> new ResourceNotFoundException("No records found for this ID!"));
    PersonExporter exporter = this.exporter.getExporter(acceptHeader);
    try {
        return exporter.exportPerson(person);
    } catch (Exception e) {
        throw new FileStorageException("Error during file export!", e);
    }
}

public List<PersonDTO> massCreation(MultipartFile file) {
    logger.info("Importing People from file!");
    if (file.isEmpty()) throw new BadRequestException("Please set a Valid File!");
    String filename = Optional.ofNullable(file.getOriginalFilename())
        .orElseThrow(() -> new BadRequestException("File name cannot be null"));
    FileImporter importer = this.importer.getImporter(filename);

    try (InputStream inputStream = file.getInputStream()) {
        List<Person> entities = importer.importFile(inputStream).stream()
            .map(dto -> repository.save(parseObject(dto, Person.class)))
            .toList();

        return entities.stream()
            .map(entity -> {
                var dto = parseObject(entity, PersonDTO.class);
                addHateoasLinks(dto);
                return dto;
            })
            .toList();
    } catch (Exception e) {
        throw new FileStorageException("Error processing the file!", e);
    }
}
```
Tests: an unsupported extension on the import endpoint answers `400`; a valid CSV answers `200` with the created people.

---

## Controller endpoints

The client asks for the format with the `Accept` header (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `text/csv` or `application/pdf`). The `massCreation` `produces` list assumes JSON + XML + YAML were all chosen for the API's response bodies — use only `MediaType.APPLICATION_JSON_VALUE` if the project is JSON-only (see `web-config`; unrelated to the XLSX/CSV/PDF export formats).

```java
@GetMapping(value = "/exportPage", produces = {
        MediaTypes.APPLICATION_XLSX_VALUE,
        MediaTypes.APPLICATION_CSV_VALUE,
        MediaTypes.APPLICATION_PDF_VALUE})
public ResponseEntity<Resource> exportPage(
        @RequestParam(value = "page", defaultValue = "0") Integer page,
        @RequestParam(value = "size", defaultValue = "12") Integer size,
        @RequestParam(value = "direction", defaultValue = "asc") String direction,
        HttpServletRequest request) {

    var sortDirection = "desc".equalsIgnoreCase(direction) ? Direction.DESC : Direction.ASC;
    Pageable pageable = PageRequest.of(page, size, Sort.by(sortDirection, "firstName"));
    String acceptHeader = request.getHeader(HttpHeaders.ACCEPT);
    Resource file = service.exportPage(pageable, acceptHeader);

    Map<String, String> extensionMap = Map.of(
        MediaTypes.APPLICATION_XLSX_VALUE, ".xlsx",
        MediaTypes.APPLICATION_CSV_VALUE,  ".csv",
        MediaTypes.APPLICATION_PDF_VALUE,  ".pdf"
    );

    var fileExtension = extensionMap.getOrDefault(acceptHeader, "");
    var contentType   = acceptHeader != null ? acceptHeader : "application/octet-stream";
    var filename      = "people_exported" + fileExtension;

    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType(contentType))
        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
        .body(file);
}

@GetMapping(value = "/export/{id}", produces = {MediaType.APPLICATION_PDF_VALUE})
public ResponseEntity<Resource> export(@PathVariable("id") Long id, HttpServletRequest request) {
    String acceptHeader = request.getHeader(HttpHeaders.ACCEPT);
    Resource file = service.exportPerson(id, acceptHeader);

    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType(acceptHeader))
        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=person.pdf")
        .body(file);
}

@PostMapping(value = "/massCreation",
    produces = {MediaType.APPLICATION_JSON_VALUE,
                MediaType.APPLICATION_XML_VALUE,
                MediaType.APPLICATION_YAML_VALUE})
public List<PersonDTO> massCreation(@RequestParam("file") MultipartFile file) {
    return service.massCreation(file);
}
```

---

## application.yml

```yaml
spring:
  servlet:
    multipart:
      enabled: true
      file-size-threshold: 2KB
      max-file-size: 200MB
      max-request-size: 215MB
```

---

## Key rules

- All export implementations return `ByteArrayResource` — never write to disk, always in-memory.
- Format selection for **export**: `Accept` header → `FileExporterFactory`.
- Format selection for **import**: filename extension → `FileImporterFactory`.
- Both factories use `ApplicationContext.getBean()` — implementations are `@Component`, not `new`.
- Invalid format in a factory throws `BadRequestException("Invalid File Format!")` (400) — and the service does not wrap it.
- XLSX import validates each row with `isRowValid()` before parsing — guards against blank trailing rows.
- CSV import reads by column header name; XLSX import reads by column index — align your templates.
- `massCreation` reads through `try-with-resources` on the `InputStream` and rethrows read/convert/save failures as `FileStorageException` **with the cause**; client errors (empty file, no name, unsupported extension) are checked before the `try` and stay 400.
- Export failures are wrapped in `FileStorageException` with the cause.
- PDF (JasperReports, QR codes) lives in the `pdf-reports` skill; upload/download of stored files in `file-upload-download`.
