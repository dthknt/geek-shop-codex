---
name: integration-testing
description: Integration tests for Spring Boot 4 with Testcontainers (the chosen database) and REST Assured 6 — AbstractIntegrationTest, AuthenticatedIntegrationTest (sign in once), full-context test structure, JSON/XML/YAML variants per controller, test DTO mirrors, CORS and Swagger tests, order-dependent CRUD flows, and running them.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences (database), the base package layout and the code style conventions. Unit tests live in [`../testing/SKILL.md`](../testing/SKILL.md).

# Integration Testing — erudio style

Full Spring context, a real database in a Testcontainers container, REST Assured for the HTTP assertions. No mocks: the test calls the running application on a fixed port and reads the same responses a client would.

Prerequisites (see `maven-config`): Docker running, `spring-boot-starter-test`, `spring-boot-starter-data-jpa-test`, the Testcontainers module of the chosen database, REST Assured with an explicit version, and the Mockito `-javaagent` (the surefire `argLine`, or the `jvmArgs` of the Gradle test task). `mvn test` runs the unit **and** the integration tests; a test class alone is `mvn test -Dtest=BookControllerJsonTest`. With Gradle: `./gradlew cleanTest test` and `./gradlew cleanTest test --tests BookControllerJsonTest` — `cleanTest` because Gradle skips the tests when nothing changed.

---

## Before writing any integration test — ask which content types to cover

This is the same content-type decision as [`../web-config/SKILL.md`](../web-config/SKILL.md) — if it's already been settled for this project, apply that answer here instead of asking again. Otherwise, ask the developer before generating any integration test class:

**"Besides JSON, should the integration tests also cover XML and/or YAML?"**

- **JSON is always generated** — it's the default, every project needs it, and it's never skipped.
- **XML** and **YAML** are optional add-ons, generated only when the developer asks for one or both. Don't create `*XmlTest`/`*YamlTest` classes, the `withxml`/`withyaml` packages, or the XML/YAML wrapper DTOs speculatively — they add real boilerplate (a custom `YAMLMapper`, JAXB annotations on the test DTOs, separate wrapper classes) that's wasted if the client never consumes those formats.
- If the developer has no preference, default to **JSON only**.

---

## Structure

```
src/test/java/br/com/erudio/
├── config/
│   └── TestConfigs.java                       # shared constants
├── integrationtests/
│   ├── AuthenticatedIntegrationTest.java      # signs in once — base of every test that needs a token
│   ├── testcontainers/
│   │   └── AbstractIntegrationTest.java       # starts the database, injects the datasource
│   ├── dto/                                   # test-side mirrors of the production DTOs
│   │   ├── BookDTO.java
│   │   ├── TokenDTO.java
│   │   ├── AccountCredentialsDTO.java
│   │   ├── LocalDateXmlAdapter.java           # only with XML tests
│   │   └── wrappers/
│   │       ├── json/                          # WrapperBookDTO, BookEmbeddedDTO
│   │       └── xmlandyaml/                    # PagedModelBook — only with XML/YAML tests
│   ├── controllers/
│   │   ├── withjson/                          # always present
│   │   ├── withxml/                           # on demand
│   │   ├── withyaml/                          # on demand
│   │   │   └── mapper/YAMLMapper.java         # REST Assured ObjectMapper for YAML
│   │   ├── cors/withjson/
│   │   └── security/                          # invalid-token tests, see authentication
│   └── swagger/
│       └── SwaggerIntegrationTest.java
└── repository/                                # @DataJpaTest, see spring-data-jpa
```
Test DTOs are mirrors of the production DTOs, kept separate on purpose so test code is not coupled to production classes (and can carry JAXB annotations the production ones do not).

---

## TestConfigs

```java
public interface TestConfigs {
    int SERVER_PORT = 8888;

    String HEADER_PARAM_AUTHORIZATION = "Authorization";
    String HEADER_PARAM_ORIGIN = "Origin";

    String ORIGIN_ERUDIO = "https://www.erudio.com.br";
    String ORIGIN_SEMERU = "https://www.semeru.com.br";
    String ORIGIN_LOCAL = "http://localhost:8080";
}
```
Content types are `MediaType.APPLICATION_JSON_VALUE` / `APPLICATION_XML_VALUE` / `APPLICATION_YAML_VALUE` — no string constants. `SERVER_PORT` is the `server.port` of the test `application.yml` (a full copy of the main one — see `code-organization`).

---

## AbstractIntegrationTest

Starts the database container once per JVM and injects the datasource properties into the Spring environment before the context starts. All integration test classes extend it (directly, or through `AuthenticatedIntegrationTest`).

```java
@ContextConfiguration(initializers = AbstractIntegrationTest.Initializer.class)
public class AbstractIntegrationTest {

    static class Initializer implements ApplicationContextInitializer<ConfigurableApplicationContext> {

        static MySQLContainer mysql = new MySQLContainer("mysql:9.1.0")
            .withConfigurationOverride("mysql-default-conf");

        private static void startContainers() {
            Startables.deepStart(Stream.of(mysql)).join();
        }

        private static Map<String, String> createConnectionConfiguration() {
            return Map.of(
                "spring.datasource.url", mysql.getJdbcUrl(),
                "spring.datasource.username", mysql.getUsername(),
                "spring.datasource.password", mysql.getPassword()
            );
        }

        @Override
        public void initialize(ConfigurableApplicationContext applicationContext) {
            startContainers();
            ConfigurableEnvironment environment = applicationContext.getEnvironment();
            MapPropertySource testcontainers = new MapPropertySource("testcontainers",
                new HashMap<String, Object>(createConnectionConfiguration()));
            environment.getPropertySources().addFirst(testcontainers);
        }
    }
}
```
- The container class is `org.testcontainers.mysql.MySQLContainer` (Testcontainers 2, not generic). The deprecated `org.testcontainers.containers.MySQLContainer` used to apply the bundled low-memory `mysql-default-conf` automatically; the new one does not, hence `.withConfigurationOverride("mysql-default-conf")`. Without it the tests still run, but seeded rows with the same title change order between runs and `findAll` assertions fail intermittently.
- Pin a concrete image tag (`mysql:9.1.0`), never `latest`.
- Flyway runs against the container when the context starts, so the seed migrations are the test data.

### Other databases

Keep the class, change the container (and the module in `maven-config`):

| Database | Container class (`org.testcontainers.…`) | Image | Notes |
|---|---|---|---|
| MySQL | `mysql.MySQLContainer` | `mysql:9.1.0` | `.withConfigurationOverride("mysql-default-conf")` |
| PostgreSQL | `postgresql.PostgreSQLContainer` | `postgres:17` | — |
| MariaDB | `mariadb.MariaDBContainer` | `mariadb:11` | — |
| SQL Server | `mssqlserver.MSSQLServerContainer` | `mcr.microsoft.com/mssql/server:2022-latest` | call `.acceptLicense()`; image ≈ 2 GB |
| Oracle | `oracle.OracleContainer` | `gvenzl/oracle-free:23-slim-faststart` | image ≈ 6 GB and **minutes** to start (about 200 s measured): use `.withStartupTimeout(Duration.ofMinutes(8))` |

All of them expose `getJdbcUrl()`, `getUsername()` and `getPassword()`, so `createConnectionConfiguration()` does not change. The migrations must be the ones written for that database (see `flyway-migrations`).

---

## AuthenticatedIntegrationTest

Signs in **once** for the whole JVM and hands out two REST Assured request specifications: `authenticated()` (with the Bearer token) and `anonymous()`. Every test class that calls `/api/**` extends it, so no class repeats the sign-in and no test depends on another class having run first.

```java
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT)
public abstract class AuthenticatedIntegrationTest extends AbstractIntegrationTest {

    private static String accessToken;

    protected static RequestSpecification authenticated() {
        return new RequestSpecBuilder()
            .setPort(TestConfigs.SERVER_PORT)
            .addHeader(TestConfigs.HEADER_PARAM_AUTHORIZATION, "Bearer " + accessToken())
            .build();
    }

    protected static RequestSpecification anonymous() {
        return new RequestSpecBuilder()
            .setPort(TestConfigs.SERVER_PORT)
            .build();
    }

    private static synchronized String accessToken() {
        if (accessToken == null) {
            accessToken = given()
                .port(TestConfigs.SERVER_PORT)
                .basePath("/auth/signin")
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .body(new AccountCredentialsDTO("leandro", "admin123"))
                .when()
                    .post()
                .then()
                    .statusCode(200)
                .extract()
                    .path("accessToken");
            Assertions.assertNotNull(accessToken, "signin did not return an access token");
        }
        return accessToken;
    }
}
```
`leandro` / `admin123` is the seeded user of the migrations (see `authentication`). The token lives for the JVM; if a test suite outlasts the token's lifetime, request a new one.

---

## Why every test class extends the same base class: context reuse

Spring reuses a loaded `ApplicationContext` across test classes whenever the configuration is identical — same configuration classes, same active profiles, same properties, same mock beans, same context initializers. The full-context startup this pattern pays (container start, Flyway, bean wiring) is the expensive part; reusing it is what keeps a growing integration suite fast. Every class here extending `AbstractIntegrationTest`/`AuthenticatedIntegrationTest` as-is, with no per-class differences, is already set up to share **one** context for the whole suite — this is not an accident, it is why the base-class pattern above exists.

**The one way to break it, silently:** adding `@MockitoBean`/`@MockitoSpyBean` to one integration test class, or giving it its own `@TestPropertySource`/inline properties that differ from the others. Either forks the cache key, and that one class (and anything after it with the same fork) pays a brand-new full-context startup. If an integration test genuinely needs to mock something, that is a sign it belongs in `testing` (no Spring context at all) instead — this layer's whole point is exercising the real wiring with nothing mocked.

---

## Integration test — JSON CRUD

The flow inside one class is order-dependent by design: `create → update → delete → findAll`, sharing state through static fields (`book`). Extend `AuthenticatedIntegrationTest`; per request, add the base path to the spec.

```java
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class BookControllerJsonTest extends AuthenticatedIntegrationTest {

    private static ObjectMapper objectMapper;

    private static BookDTO book;

    @BeforeAll
    static void setUp() {
        objectMapper = JsonMapper.builder()
            .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .build();
        book = new BookDTO();
    }

    @Test
    @Order(1)
    void createTest() {
        book.setTitle("Docker Deep Dive");
        book.setAuthor("Nigel Poulton");
        book.setPrice(55.99);
        book.setLaunchDate(LocalDate.now());

        var content = given().spec(authenticated())
            .basePath("/api/book/v1")
            .contentType(MediaType.APPLICATION_JSON_VALUE)
            .body(book)
        .when()
            .post()
        .then()
            .statusCode(200)
        .extract()
            .body()
            .asString();

        BookDTO created = objectMapper.readValue(content, BookDTO.class);
        book = created;

        assertNotNull(created.getId());
        assertTrue(created.getId() > 0);
        assertEquals("Docker Deep Dive", created.getTitle());
        assertEquals(LocalDate.now(), created.getLaunchDate());
    }

    @Test
    @Order(2)
    void updateTest() {
        book.setTitle("Docker Deep Dive - Updated");

        var content = given().spec(authenticated())
            .basePath("/api/book/v1")
            .contentType(MediaType.APPLICATION_JSON_VALUE)
            .body(book)
        .when()
            .put()
        .then()
            .statusCode(200)
        .extract()
            .body()
            .asString();

        BookDTO updated = objectMapper.readValue(content, BookDTO.class);
        book = updated;

        assertEquals("Docker Deep Dive - Updated", updated.getTitle());
    }

    @Test
    @Order(3)
    void deleteTest() {
        given().spec(authenticated())
            .basePath("/api/book/v1")
            .pathParam("id", book.getId())
        .when()
            .delete("{id}")
        .then()
            .statusCode(204);
    }

    @Test
    @Order(4)
    void findAllTest() {
        var content = given().spec(authenticated())
            .basePath("/api/book/v1")
            .accept(MediaType.APPLICATION_JSON_VALUE)
            .queryParams("page", 0, "size", 12, "direction", "asc")
        .when()
            .get()
        .then()
            .statusCode(200)
        .extract()
            .body()
            .asString();

        var books = objectMapper.readValue(content, WrapperBookDTO.class).getEmbedded().getBooks();

        assertFalse(books.isEmpty());
        assertNotNull(books.get(0).getId());
    }

    @Test
    @Order(5)
    void withoutATokenTheApiAnswersForbidden() {
        given().spec(anonymous())
            .basePath("/api/book/v1")
        .when()
            .get()
        .then()
            .statusCode(403);
    }
}
```
- Jackson 3: the mapper is built, `readValue` throws the unchecked `JacksonException` (no `throws` clause), and the imports are `tools.jackson.databind.*` (see `code-style`).
- The test DTO uses `LocalDate` for the launch date, exactly like the production DTO; the API accepts and returns `yyyy-MM-dd` only.
- Because the tests in a class share state, **run the whole class**: `-Dtest=BookControllerJsonTest#createTest` alone fails when the state it needs was never created.
- Tests that create data others must not see (bulk imports, uploads) delete it in `@AfterEach`; the other tests assume the seeded rows are the only ones present.
- The `withjson`/`withxml`/`withyaml` classes of one controller mirror each other: an endpoint change usually means updating all the ones that exist.

---

## Adding XML or YAML tests

Only when the developer asked for XML and/or YAML. Create `*XmlTest` / `*YamlTest` next to the JSON class with the same `@Order` flow, changing the content type and the mapper.

- **XML:** build the mapper with `XmlMapper.builder().disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).build()` for responses. REST Assured serializes **request** bodies with JAXB when the content type is XML, so the test DTOs (`BookDTO`, `AccountCredentialsDTO`, …) carry `@XmlRootElement`, and a `LocalDate` property needs `@XmlJavaTypeAdapter(LocalDateXmlAdapter.class)` on its **getter** (see `web-config`; without it JAXB writes `<launchDate/>` and the API answers 500).
- **YAML:** REST Assured has no YAML support, so give it an `ObjectMapper` wrapper around a Jackson 3 `YAMLMapper` and pass it to `.as(Type.class, objectMapper)`:

```java
public class YAMLMapper implements ObjectMapper {

    private tools.jackson.dataformat.yaml.YAMLMapper mapper;

    public YAMLMapper() {
        mapper = tools.jackson.dataformat.yaml.YAMLMapper.builder()
            .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .build();
    }

    @Override
    public Object deserialize(ObjectMapperDeserializationContext context) {
        var content = context.getDataToDeserialize().asString();
        Class<?> type = (Class<?>) context.getType();
        try {
            return mapper.readValue(content, type);
        } catch (JacksonException e) {
            throw new IllegalArgumentException("Error deserializing YAML content", e);
        }
    }

    @Override
    public Object serialize(ObjectMapperSerializationContext context) {
        try {
            return mapper.writeValueAsString(context.getObjectToSerialize());
        } catch (JacksonException e) {
            throw new IllegalArgumentException("Error serializing YAML content", e);
        }
    }
}
```
(`ObjectMapper` here is `io.restassured.mapper.ObjectMapper`.) Paged responses use the JAXB `PagedModel*` classes of `pagination`.

---

## CORS test

Send the request with an allowed and with a disallowed `Origin` and assert the difference. A disallowed origin is answered `403` with the body `Invalid CORS request`:

```java
@Test
void allowedOrigin() {
    given().spec(authenticated())
        .basePath("/api/book/v1")
        .header(TestConfigs.HEADER_PARAM_ORIGIN, TestConfigs.ORIGIN_ERUDIO)
        .accept(MediaType.APPLICATION_JSON_VALUE)
    .when()
        .get()
    .then()
        .statusCode(200);
}

@Test
void disallowedOrigin() {
    var content = given().spec(authenticated())
        .basePath("/api/book/v1")
        .header(TestConfigs.HEADER_PARAM_ORIGIN, TestConfigs.ORIGIN_SEMERU)
        .accept(MediaType.APPLICATION_JSON_VALUE)
    .when()
        .get()
    .then()
        .statusCode(403)
    .extract()
        .body()
        .asString();

    assertEquals("Invalid CORS request", content);
}
```
The allowed origins are the `cors.originPatterns` of the test `application.yml`.

## Swagger test

The documentation URL is public and must keep working:
```java
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT)
class SwaggerIntegrationTest extends AbstractIntegrationTest {

    @Test
    void shouldDisplaySwaggerUIPage() {
        var content = given()
            .basePath("/swagger-ui/index.html")
            .port(TestConfigs.SERVER_PORT)
        .when()
            .get()
        .then()
            .statusCode(200)
        .extract()
            .body()
            .asString();

        assertTrue(content.contains("Swagger UI"));
    }
}
```

---

## Running and diagnosing

- `mvn test` (or `./gradlew test`) needs Docker. GitHub-hosted runners have it; on a runner without Docker the integration tests cannot start.
- **What "no Docker" actually looks like here, confirmed by testing it**: this pattern starts the container from inside `AbstractIntegrationTest.Initializer`, a Spring `ApplicationContextInitializer` — so a missing Docker daemon surfaces as `IllegalStateException: Failed to load ApplicationContext` with the real Docker/Testcontainers exception as the cause, on every class that extends it. This is **not** a clean JUnit "skipped" result (confirmed: a `JUnit Assumption` thrown from inside an `ApplicationContextInitializer` is reported as an *error*, not a skip — Spring wraps it before JUnit ever sees it) — so don't expect `disabledWithoutDocker`-style graceful skipping from this pattern; the fix is simply to start Docker, not to silence the error.
- **Never make a missing Docker daemon look like a pass, especially in CI.** If a CI runner genuinely has no Docker, that is a CI configuration gap to fix (or a reason to use Testcontainers Cloud), not something to catch and skip past — a "green" integration-test stage that silently never ran its tests is the same false confidence as the H2-instead-of-real-database trap these skills already avoid elsewhere.
- The application boots on the fixed test port (8888) — nothing else may listen there.
- Uploads/files go to `target/` (Gradle: `build/`) in the test yml so a test never writes to the machine's root.
- A test that talks to an external host (for example a report that downloads images) must skip itself when the host is unreachable (see `pdf-reports`), or the build depends on the network.
- Fonts and locale differ between Windows/macOS and Linux runners; when a test passes locally and fails on the runner, reproduce it in a Linux container before changing code: `docker run --rm -v <copy-of-the-project>:/work -w /work maven:3.9-eclipse-temurin-25-noble mvn -B test -Dtest=ThatTest`. With Gradle: `docker run --rm -v <copy-of-the-project>:/work -w /work eclipse-temurin:25-jdk ./gradlew cleanTest test --tests ThatTest`.
- E-mail tests use an in-process SMTP server, never a real one (see `email`).

---

## Key rules

- Ask which content types the integration tests should cover *before* writing any of them — JSON is always included; XML and YAML only when the developer asks.
- All integration tests extend `AbstractIntegrationTest` — never start the container manually; tests that call `/api/**` extend `AuthenticatedIntegrationTest`.
- Sign in once per JVM (`AuthenticatedIntegrationTest`); only the authentication tests sign in on their own.
- Pin the container image tag; on MySQL keep `.withConfigurationOverride("mysql-default-conf")`.
- `@TestMethodOrder(MethodOrderer.OrderAnnotation.class)` for CRUD flows that share static state — and run the whole class, not one method.
- Test DTOs mirror the production DTOs; JAXB annotations live only on them.
- Content types come from `MediaType`, not from string constants.
- The test `application.yml` is a full copy of the main one.
- Never use `application.properties` — always `application.yml`.
- Don't add `@MockitoBean`/per-class property overrides to a class in this layer — it forks the shared context cache and pays a new full-context startup; if something needs mocking, it belongs in `testing`, not here.
- A missing Docker daemon fails these tests with `IllegalStateException: Failed to load ApplicationContext`, not a graceful skip — don't try to make it look like a pass in CI.
