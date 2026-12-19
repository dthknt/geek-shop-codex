---
name: email
description: SMTP email sending on Spring Boot 4 via a fluent EmailSender (JavaMailSender) — attachments, Gmail SMTP configuration, EmailConfig and EmailDefaultsConfig, the EmailService/EmailController layering, the Jackson 3 request parsing, and tests against an in-process SMTP server (GreenMail).
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the base package layout and the code style conventions.

# Email — erudio style

Email sending via `JavaMailSender` with a fluent builder (`EmailSender`). Two modes: simple email and email with attachment. SMTP via Gmail by default. Credentials always via environment variables. Dependency: `spring-boot-starter-mail` (see `maven-config`).

---

## Package structure

```
br.com.erudio/
├── config/
│   ├── EmailConfig.java                    # @ConfigurationProperties — binds spring.mail.*
│   └── EmailDefaultsConfig.java            # @ConfigurationProperties — binds email.* (default subject/message)
├── mail/
│   └── EmailSender.java                    # @Component — fluent builder, wraps JavaMailSender
├── services/
│   └── EmailService.java                   # @Service — orchestrates EmailSender + configs
├── controllers/
│   ├── EmailController.java
│   └── docs/
│       └── EmailControllerDocs.java
└── data/dto/request/
    └── EmailRequestDTO.java
```

---

## application.yml

```yaml
email:
  subject: "Default Subject"
  message: "Default Message"

spring:
  mail:
    host: smtp.gmail.com
    port: 587
    username: ${EMAIL_USERNAME}
    password: ${EMAIL_PASSWORD}
    properties:
      mail.smtp.auth: true
      mail.smtp.starttls.enable: true
      mail.smtp.starttls.required: true
```

- `EMAIL_USERNAME` and `EMAIL_PASSWORD` are always env vars — never hardcoded. For Gmail the password is an app password.
- Port `587` with STARTTLS is the standard for Gmail SMTP. The JavaMail key is `mail.smtp.starttls.enable` — **not** `...enabled` (a misspelled key is ignored silently; only `starttls.required` would then be effective).
- `email.subject` / `email.message` are the fallback subject and message, used **only** for the fields a request leaves out or blank (`EmailDefaultsConfig`); whatever the request sets always wins.
- The test `application.yml` is a full copy of this file; the tests then override `spring.mail.*` to point at the in-process SMTP server (see Tests).

---

## EmailConfig

`@ConfigurationProperties` binding — maps `spring.mail.*` into a typed config bean. No `@Value` annotations in the codebase for mail config.

```java
@Configuration
@ConfigurationProperties(prefix = "spring.mail")
public class EmailConfig {

    private String host;
    private int port;
    private String username;
    private String password;
    private String from;
    private boolean ssl;

    public EmailConfig() {}

    // getters and setters, one per field, each on its own lines

    @Override
    public boolean equals(Object o) {
        if (o == null || getClass() != o.getClass()) return false;
        EmailConfig that = (EmailConfig) o;
        return getPort() == that.getPort() && isSsl() == that.isSsl() && Objects.equals(getHost(), that.getHost()) && Objects.equals(getUsername(), that.getUsername()) && Objects.equals(getPassword(), that.getPassword()) && Objects.equals(getFrom(), that.getFrom());
    }

    @Override
    public int hashCode() {
        return Objects.hash(getHost(), getPort(), getUsername(), getPassword(), getFrom(), isSsl());
    }
}
```

## EmailDefaultsConfig

Without a binding class, `email.subject` / `email.message` in the yml would be dead configuration.

```java
@Configuration
@ConfigurationProperties(prefix = "email")
public class EmailDefaultsConfig {

    private String subject;
    private String message;

    public EmailDefaultsConfig() {}

    public String getSubject() {
        return subject;
    }

    public void setSubject(String subject) {
        this.subject = subject;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
```

---

## EmailSender

Fluent builder — `@Component`, injected with `JavaMailSender` via constructor. Supports multiple recipients separated by `;`. Resets all state after `send()` to allow reuse of the same bean.

```java
@Component
public class EmailSender {

    private static final Logger logger = LoggerFactory.getLogger(EmailSender.class);

    private final JavaMailSender mailSender;
    private String to;
    private String subject;
    private String body;
    private ArrayList<InternetAddress> recipients = new ArrayList<>();
    private File attachment;
    private String attachmentName;

    public EmailSender(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    public EmailSender to(String to) {
        this.to = to;
        this.recipients = getRecipients(to);
        return this;
    }

    public EmailSender withSubject(String subject) {
        this.subject = subject;
        return this;
    }

    public EmailSender withMessage(String body) {
        this.body = body;
        return this;
    }

    public EmailSender attach(String fileDir) {
        return attach(fileDir, null);
    }

    public EmailSender attach(String fileDir, String attachmentName) {
        this.attachment = new File(fileDir);
        this.attachmentName = StringUtils.hasText(attachmentName) ? attachmentName : attachment.getName();
        return this;
    }

    public void send(EmailConfig config) {
        MimeMessage message = mailSender.createMimeMessage();
        try {
            MimeMessageHelper helper = new MimeMessageHelper(message, true);
            helper.setFrom(config.getUsername());
            helper.setTo(recipients.toArray(new InternetAddress[0]));
            helper.setSubject(subject);
            helper.setText(body, true);
            if (attachment != null) {
                helper.addAttachment(attachmentName, attachment);
            }
            mailSender.send(message);
            logger.info("Email sent to {} with the subject '{}'", to, subject);
            reset();
        } catch (MessagingException e) {
            throw new RuntimeException("Error sending the email", e);
        }
    }

    private ArrayList<InternetAddress> getRecipients(String to) {
        String toWithoutSpaces = to.replaceAll("\\s", "");
        StringTokenizer tok = new StringTokenizer(toWithoutSpaces, ";");
        ArrayList<InternetAddress> recipientsList = new ArrayList<>();
        while (tok.hasMoreElements()) {
            try {
                recipientsList.add(new InternetAddress(tok.nextElement().toString()));
            } catch (AddressException e) {
                throw new RuntimeException(e);
            }
        }
        return recipientsList;
    }

    private void reset() {
        this.to = null;
        this.subject = null;
        this.body = null;
        this.recipients = null;
        this.attachment = null;
        this.attachmentName = null;
    }
}
```
- `attach(dir, name)` keeps the name the client uploaded: the recipient sees `report.csv`, not the temp file's `attachment8291746352report.csv`.
- The recipient list is written `a@x.com;b@x.com` (spaces are removed). A single message names every recipient in `To`.
- **`EmailSender` is a singleton holding the state of the message being built, so it is not safe for concurrent requests** — two requests sending at the same moment can mix recipients or bodies. It is acceptable for low-volume mail; a high-volume project builds the message per call instead of keeping state in the bean.
- SLF4J logging: `{}` placeholders (SLF4J does not format `%s`/`%n`).

---

## EmailRequestDTO

```java
public class EmailRequestDTO {

    private String to;
    private String subject;
    private String body;

    public EmailRequestDTO() {}

    // getters, setters

    @Override
    public boolean equals(Object o) {
        if (o == null || getClass() != o.getClass()) return false;
        EmailRequestDTO that = (EmailRequestDTO) o;
        return Objects.equals(getTo(), that.getTo()) && Objects.equals(getSubject(), that.getSubject()) && Objects.equals(getBody(), that.getBody());
    }

    @Override
    public int hashCode() {
        return Objects.hash(getTo(), getSubject(), getBody());
    }
}
```

> Lives in `data/dto/request/` — not in `data/dto/` directly — because it's an inbound request payload, not a domain DTO. `body` is the HTML message.

---

## EmailService

Orchestrates `EmailSender` + the two configs. For attachment: parses the JSON request string manually with a Jackson 3 `JsonMapper`, saves the `MultipartFile` to a temp file, sends, then deletes the temp file in `finally`. Subject and body fall back to the defaults only when the request leaves them out or blank.

```java
@Service
public class EmailService {

    @Autowired
    private EmailSender emailSender;

    @Autowired
    private EmailConfig emailConfigs;

    @Autowired
    private EmailDefaultsConfig emailDefaults;

    public void sendSimpleEmail(EmailRequestDTO emailRequest) {
        emailSender
            .to(emailRequest.getTo())
            .withSubject(subjectOf(emailRequest))
            .withMessage(messageOf(emailRequest))
            .send(emailConfigs);
    }

    public void setEmailWithAttachment(String emailRequestJson, MultipartFile attachment) {
        File tempFile = null;
        try {
            EmailRequestDTO emailRequest = JsonMapper.builder()
                .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .build()
                .readValue(emailRequestJson, EmailRequestDTO.class);
            tempFile = File.createTempFile("attachment", attachment.getOriginalFilename());
            attachment.transferTo(tempFile);

            emailSender
                .to(emailRequest.getTo())
                .withSubject(subjectOf(emailRequest))
                .withMessage(messageOf(emailRequest))
                .attach(tempFile.getAbsolutePath(), attachment.getOriginalFilename())
                .send(emailConfigs);

        } catch (JacksonException e) {
            throw new RuntimeException("Error parsing email request JSON!", e);
        } catch (IOException e) {
            throw new RuntimeException("Error processing the attachment!", e);
        } finally {
            if (tempFile != null && tempFile.exists()) tempFile.delete();
        }
    }

    private String subjectOf(EmailRequestDTO emailRequest) {
        return StringUtils.hasText(emailRequest.getSubject()) ? emailRequest.getSubject() : emailDefaults.getSubject();
    }

    private String messageOf(EmailRequestDTO emailRequest) {
        return StringUtils.hasText(emailRequest.getBody()) ? emailRequest.getBody() : emailDefaults.getMessage();
    }
}
```
- Jackson 3 (`tools.jackson.databind.json.JsonMapper`, `tools.jackson.core.JacksonException`): `JacksonException` is unchecked, and Jackson 3 **ignores unknown properties by default**, so `FAIL_ON_UNKNOWN_PROPERTIES` is enabled explicitly to keep rejecting a request with extra fields.
- `StringUtils` is Spring's (`org.springframework.util`).

---

## EmailController

The attachment endpoint uses `MULTIPART_FORM_DATA` — the email metadata arrives as a JSON **string** in a request part, not as `@RequestBody`, because multipart and a JSON body cannot coexist in one request.

```java
@RestController
@RequestMapping("/api/email/v1")
public class EmailController implements EmailControllerDocs {

    @Autowired
    private EmailService service;

    @PostMapping
    @Override
    public ResponseEntity<String> sendEmail(@RequestBody EmailRequestDTO emailRequest) {
        service.sendSimpleEmail(emailRequest);
        return new ResponseEntity<>("e-Mail sent with success!", HttpStatus.OK);
    }

    @PostMapping(value = "/withAttachment", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Override
    public ResponseEntity<String> sendEmailWithAttachment(
            @RequestParam("emailRequest") String emailRequest,
            @RequestParam("attachment") MultipartFile attachment) {
        service.setEmailWithAttachment(emailRequest, attachment);
        return new ResponseEntity<>("e-Mail with attachment sent successfully!", HttpStatus.OK);
    }
}
```

---

## EmailControllerDocs

```java
public interface EmailControllerDocs {

    @Operation(summary = "Send an e-Mail",
        description = "Sends an e-mail by providing details, subject and body!",
        tags = {"e-Mail"},
        responses = {
            @ApiResponse(description = "Success",               responseCode = "200", content = @Content),
            @ApiResponse(description = "Bad Request",           responseCode = "400", content = @Content),
            @ApiResponse(description = "Forbidden",             responseCode = "403", content = @Content),
            @ApiResponse(description = "Internal Server Error", responseCode = "500", content = @Content)
        })
    ResponseEntity<String> sendEmail(EmailRequestDTO emailRequest);

    @Operation(summary = "Send an e-Mail with Attachment",
        description = "Sends an e-mail with Attachment by providing details, subject and body!",
        tags = {"e-Mail"},
        responses = {
            @ApiResponse(description = "Success",               responseCode = "200", content = @Content),
            @ApiResponse(description = "Bad Request",           responseCode = "400", content = @Content),
            @ApiResponse(description = "Forbidden",             responseCode = "403", content = @Content),
            @ApiResponse(description = "Internal Server Error", responseCode = "500", content = @Content)
        })
    ResponseEntity<String> sendEmailWithAttachment(String emailRequestJson, MultipartFile attachment);
}
```

---

## Tests — never reach a real mail server

Use GreenMail, an in-process SMTP server (dependency `com.icegreen:greenmail` with the `org.eclipse.angus:jakarta.mail` exclusion — see `maven-config`). Integration tests start it on a dynamic port and point `spring.mail.*` at it, so no test can send real mail. Add it next to the database container in `AbstractIntegrationTest` (see `integration-testing`):

```java
static GreenMail smtp = new GreenMail(ServerSetupTest.SMTP.dynamicPort());

private static synchronized void startSmtp() {
    if (smtp.isRunning()) return;
    smtp.start();
    smtp.setUser("sender@erudio.test", "secret");
    Runtime.getRuntime().addShutdownHook(new Thread(smtp::stop));
}
```
and add to the properties map the initializer injects:
```java
"spring.mail.host", "localhost",
"spring.mail.port", String.valueOf(smtp.getSmtp().getPort()),
"spring.mail.username", "sender@erudio.test",
"spring.mail.password", "secret",
"spring.mail.properties.mail.smtp.auth", "true",
"spring.mail.properties.mail.smtp.starttls.enable", "false",
"spring.mail.properties.mail.smtp.starttls.required", "false"
```
Expose it to the tests with `protected static GreenMail greenMail() { return Initializer.smtp; }`.

```java
class EmailControllerTest extends AuthenticatedIntegrationTest {

    private static final String BASE = "/api/email/v1";

    @BeforeEach
    void emptyTheMailboxes() throws Exception {
        greenMail().purgeEmailFromAllMailboxes();
    }

    @Test
    void theSubjectAndTheBodyOfTheRequestArriveAsTheyWereSent() throws Exception {
        given().spec(authenticated())
            .contentType(MediaType.APPLICATION_JSON_VALUE)
            .body(Map.of("to", "ada@erudio.test", "subject", "Welcome", "body", "<h1>Hello Ada</h1>"))
        .when()
            .post(BASE)
        .then()
            .statusCode(200)
            .body(equalTo("e-Mail sent with success!"));

        assertTrue(greenMail().waitForIncomingEmail(5000, 1), "the e-mail never arrived");
        MimeMessage message = greenMail().getReceivedMessages()[0];
        assertEquals("Welcome", message.getSubject());
    }

    @Test
    void severalRecipientsSeparatedBySemicolonAllReceiveTheMessage() throws Exception {
        given().spec(authenticated())
            .contentType(MediaType.APPLICATION_JSON_VALUE)
            .body(Map.of("to", "ada@erudio.test; bob@erudio.test", "subject", "Team", "body", "Hi all"))
        .when()
            .post(BASE)
        .then()
            .statusCode(200);

        assertTrue(greenMail().waitForIncomingEmail(5000, 2));
        assertEquals(2, greenMail().getReceivedMessages().length);
    }

    @Test
    void theDefaultsAreUsedOnlyForTheFieldsTheRequestLeavesOut() throws Exception {
        given().spec(authenticated())
            .contentType(MediaType.APPLICATION_JSON_VALUE)
            .body(Map.of("to", "ada@erudio.test"))
        .when()
            .post(BASE)
        .then()
            .statusCode(200);

        assertTrue(greenMail().waitForIncomingEmail(5000, 1));
        assertEquals("Default Subject", greenMail().getReceivedMessages()[0].getSubject());
    }
}
```
Also cover: an attachment arriving byte-for-byte with the uploaded file's original name (`multiPart("emailRequest", json)` + `multiPart("attachment", name, bytes, "application/octet-stream")`, then read the attachment from the received `MimeMessage`), accented characters, an invalid recipient, a malformed `emailRequest` JSON (`500`, `Error parsing email request JSON!`), and JSON sent to the attachment endpoint (`415`). Unit tests use `mock(EmailSender.class, RETURNS_SELF)` for the fluent builder (see `testing`).

---

## Key rules

- `EMAIL_USERNAME` and `EMAIL_PASSWORD` always come from env vars — never hardcoded in `application.yml`.
- The JavaMail key is `mail.smtp.starttls.enable`.
- `EmailSender` is a `@Component` with constructor injection for `JavaMailSender` — `EmailConfig` is passed at call time via `send(config)`, not injected into `EmailSender` itself.
- `email.subject` / `email.message` are bound by `EmailDefaultsConfig` and used only for fields the request leaves out or blank.
- `helper.setText(body, true)` — the `true` flag enables HTML body. Always set it; plain text is a subset of HTML.
- `reset()` called after every `send()` — `EmailSender` is a singleton bean; state must be cleared between calls, and it is not safe for concurrent requests.
- Multiple recipients: semicolon-separated string — `"a@gmail.com;b@gmail.com"`. Parsed by `getRecipients()` via `StringTokenizer`.
- Attachment flow: `MultipartFile` → `File.createTempFile()` → `transferTo()` → `send()` → `tempFile.delete()` in `finally`; the recipient sees the uploaded file's original name. Never leave temp files on disk.
- Attachment endpoint uses `MULTIPART_FORM_DATA_VALUE` — the email metadata arrives as a JSON **string**, not as `@RequestBody`.
- Jackson 3: `JsonMapper` with `FAIL_ON_UNKNOWN_PROPERTIES` enabled explicitly; catch the unchecked `JacksonException`.
- `EmailRequestDTO` lives in `data/dto/request/` — it is an inbound request payload.
- Tests use GreenMail — never a real SMTP server.
- **No Lombok** — explicit getters, setters, `equals()`, `hashCode()`. This is a deliberate choice.
