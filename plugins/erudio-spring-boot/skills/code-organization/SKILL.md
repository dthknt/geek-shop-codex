---
name: code-organization
description: Start here. Asks the developer once for the project preferences (comments, build tool, injection style, plus database, Swagger annotation placement and mapper once their decorator is chosen in scaffold), then defines the flat-by-layer package layout under br.com.erudio, naming conventions, the Startup entrypoint, entity/DTO/controller/service/exception patterns, and application.yml conventions for Spring Boot 4 / Java 25.
---

# Spring Boot Application Structure — erudio style

Flat-by-layer organization: controllers, services, repositories, model, DTOs and config live in dedicated packages under `br.com.erudio`. Not domain-driven. Java and Spring Boot versions evolve fast — always resolve the latest stable releases at project creation time (see the `maven-config` skill) and never copy versions from another project.

Every other skill in this family assumes this skill and `code-style` were read first.

No project yet? Start with `scaffold`: it asks for the Java version, build tool, configuration file and which optional building blocks to include (persistence, Flyway, exception handling, web config, Swagger, Bean Validation — each an independent decorator, on by default), creates the project and runs the applicable parts of this Step 0 alongside them.

---

## Step 0 — Project preferences (ask once, remember)

Run this before generating any code with any skill of this family.

1. **Look for saved answers.** Look for a `## Erudio preferences` section in the project's `AGENTS.md` and reuse answers already given in this conversation. For any remaining preferences, check that section in the project's existing `CLAUDE.md`. With the developer’s agreement, save new decisions in `AGENTS.md`.
2. **Ask once for the missing preferences.** Put the questions in your final response and end the turn. Wait for an explicit reply before doing more work. Each question has a default the developer can explicitly accept with "just use the defaults".

| Preference | Options (default first) | What it changes |
|---|---|---|
| Comments in generated code | **No** / Yes | No comments in Java, XML, YAML, SQL or Dockerfiles unless the developer asks; explanations go in the chat answer, not in the code. |
| Database | **MySQL** / PostgreSQL / SQL Server / Oracle / MariaDB | The five supported databases. Changes the JDBC driver, Flyway database module, Testcontainers module, Docker image and healthcheck, JDBC URL and the SQL syntax of the migrations (`flyway-migrations`, `maven-config` and `docker-and-docker-compose` carry the per-database tables). MySQL is the default and the path the course was built on. For a database outside these five, keep the architecture, resolve the equivalent artifacts from current documentation, and tell the developer that database is not covered. **Asked in `scaffold` only when its Persistence decorator is chosen** — otherwise asked lazily, the first time a skill that needs it runs (for example `spring-data-jpa` opened on an existing project). |
| Swagger/OpenAPI annotations | **Separate `*ControllerDocs` interface** / directly on the controller | Where every `@Operation`, `@ApiResponse` and `@Parameter` lives (see `swagger`). **Say the trade-off when asking:** with the interface, Bean Validation annotations on parameters (`@Valid`, `@Min`, `@NotBlank`…) can **not** be written on the controller method — they must go on the interface method too, otherwise the whole controller fails with a 500 (see `bean-validation`); with annotations directly on the controller, validation stays on the controller and there is no such restriction. **Asked in `scaffold` only when its Swagger decorator is chosen** — otherwise asked lazily by `swagger` itself. |
| Build tool | **Maven** / Gradle | Both are supported. `scaffold` generates either one (Gradle in Groovy or Kotlin DSL) and `maven-config` maps every dependency, plugin and command from Maven to Gradle; Maven is the path the course was built on. |
| Java version | **Latest LTS** | Chosen in `scaffold`: any LTS release from 17, or another number after a warning that a non-LTS release is not a good fit for production. In an existing project it is the `java.version` / toolchain of the build file. |
| Configuration file | **YAML** / properties | `application.yml` (default) or `application.properties`, chosen in `scaffold`. With properties, every YAML block in these skills is written as flat dotted keys. |
| User-facing text language | **English** (same as identifiers) / developer's language | Code identifiers (packages, classes, fields, methods) are always English; only text a client actually reads — Bean Validation messages (see `bean-validation`), exception messages (see `exception-handling`), Swagger summaries/descriptions (see `swagger`) — follows this answer. Chosen in `scaffold`. |
| Entity ↔ DTO mapping | **Dozer** / MapStruct | The `mapper` package and every service conversion (see `spring-data-jpa`). **Asked in `scaffold` only when its Persistence decorator is chosen.** |
| Dependency injection | **Field `@Autowired`** / constructor | Controllers and services; unit tests keep working with `@InjectMocks` either way. |

**Lombok is never used and is not an option.** Entities and DTOs always have explicit constructors, getters, setters, `equals()` and `hashCode()`.

3. **Offer to save.** After the answers, ask whether to record them in the project's `AGENTS.md` (only write it if the developer agrees) so future sessions do not ask again:

```markdown
## Erudio preferences
- Comments in generated code: no
- Database: MySQL
- Swagger annotations: *ControllerDocs interface
- Build tool: Maven
- Java version: 25 (LTS)
- Configuration file: YAML
- User-facing text language: English
- Entity/DTO mapping: Dozer
- Dependency injection: field
```

Whenever a later skill needs a preference that is still unknown (for example `swagger` opened first), ask just that question and add it to the saved section.

---

## Package Structure

```
br.com.erudio/
├── Startup.java                            # @SpringBootApplication entrypoint
├── config/                                 # Global configuration
│   ├── OpenApiConfig.java
│   ├── WebConfig.java                      # CORS, content negotiation
│   ├── JacksonConfig.java                  # YAML converter (see web-config)
│   └── SecurityConfig.java
├── controllers/                            # @RestController — HTTP layer
│   ├── docs/                               # Swagger interface contracts
│   │   └── BookControllerDocs.java
│   └── BookController.java
├── services/                               # @Service — business logic
│   └── BookService.java
├── repository/                             # Spring Data JPA interfaces
│   └── BookRepository.java
├── model/                                  # @Entity — JPA entities
│   ├── Book.java
│   ├── User.java
│   └── Permission.java
├── data/
│   └── dto/                                # Transfer objects
│       ├── BookDTO.java
│       ├── request/                        # Request-only payloads
│       └── security/
│           ├── AccountCredentialsDTO.java
│           └── TokenDTO.java
├── exception/                              # Domain exceptions + global handler
│   ├── ExceptionResponse.java
│   ├── ResourceNotFoundException.java
│   ├── RequiredObjectIsNullException.java
│   ├── BadRequestException.java
│   └── handler/
│       └── CustomEntityResponseHandler.java
├── security/
│   └── jwt/
│       ├── JwtTokenProvider.java
│       └── JwtTokenFilter.java
├── file/                                   # File import/export (when needed)
│   ├── exporter/{contract,factory,impl}/
│   └── importer/{contract,factory,impl}/
├── mail/                                   # E-mail sending (when needed)
└── mapper/
    └── ObjectMapper.java                   # Dozer wrapper (parseObject / parseListObjects)
```

Only create the packages a feature needs; a first CRUD has `controllers`, `services`, `repository`, `model`, `data/dto`, `exception`, `config`, `mapper`.

---

## Naming Conventions

| Type              | Convention        | Example                            |
|-------------------|-------------------|------------------------------------|
| Entrypoint        | `Startup`         | `Startup.java`                     |
| JPA Entity        | Domain name       | `Book`, `Person`, `User`           |
| DTO               | `*DTO`            | `BookDTO`, `AccountCredentialsDTO` |
| Controller        | `*Controller`     | `BookController`, `AuthController` |
| Controller Docs   | `*ControllerDocs` | `BookControllerDocs`               |
| Service           | `*Service`        | `BookService`, `AuthService`       |
| Repository        | `*Repository`     | `BookRepository`, `UserRepository` |
| Exception         | `*Exception`      | `ResourceNotFoundException`        |
| Exporter/Importer | `*Exporter`/`*Importer` | `XlsxExporter`, `CsvImporter` |
| Test-only pagination wrappers | `Wrapper*DTO`, `PagedModel*` | `WrapperBookDTO` (live under `src/test`) |

---

## Code Patterns

### Startup.java
```java
@SpringBootApplication
public class Startup {

    public static void main(String[] args) {
        SpringApplication.run(Startup.class, args);
    }
}
```

### Entity
No Lombok. Explicit no-arg constructor. `equals()`/`hashCode()` via `Objects`, using getters, over every field. Always `implements Serializable` with `serialVersionUID = 1L`. Column constraints declared with `@Column`. Dates without a time part use `java.time.LocalDate` (never `java.util.Date` + `@Temporal`, which Hibernate 7 deprecates). See `spring-data-jpa` for relationships, fetch types and repositories.
```java
@Entity
@Table(name = "books")
public class Book implements Serializable {

    private static final long serialVersionUID = 1L;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 250)
    private String title;

    @Column(name = "launch_date", nullable = false)
    private LocalDate launchDate;

    public Book() {}

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public LocalDate getLaunchDate() {
        return launchDate;
    }

    public void setLaunchDate(LocalDate launchDate) {
        this.launchDate = launchDate;
    }

    @Override
    public boolean equals(Object o) {
        if (o == null || getClass() != o.getClass()) return false;
        Book book = (Book) o;
        return Objects.equals(getId(), book.getId()) && Objects.equals(getTitle(), book.getTitle()) && Objects.equals(getLaunchDate(), book.getLaunchDate());
    }

    @Override
    public int hashCode() {
        return Objects.hash(getId(), getTitle(), getLaunchDate());
    }
}
```

### DTO
Same structure as the entity, without JPA annotations. Entities are never exposed by controllers. If the project uses HATEOAS the DTO also extends `RepresentationModel<T>` and carries `@Relation(collectionRelation = "books")` (see `hateoas`). No `@XmlRootElement` on production DTOs — Jackson 3 writes XML from the class name and property names without JAXB annotations (see `web-config`).
```java
public class BookDTO implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long id;
    private String title;
    private LocalDate launchDate;

    public BookDTO() {}

    // getters, setters, equals, hashCode — same shape as the entity
}
```

### Controller
`@Autowired` on the field by default. Implements `*ControllerDocs` when the Swagger preference is the interface. Returns `ResponseEntity<>` when HTTP status control is needed, the DTO directly otherwise. Endpoints declare the project's chosen media types — JSON always, XML/YAML only when the project asked for them (see `web-config`). Quick input validations live in private methods.
```java
@RestController
@RequestMapping("/api/book/v1")
public class BookController implements BookControllerDocs {

    @Autowired
    private BookService service;

    @GetMapping(value = "/{id}", produces = {
        MediaType.APPLICATION_JSON_VALUE,
        MediaType.APPLICATION_XML_VALUE,
        MediaType.APPLICATION_YAML_VALUE})
    @Override
    public BookDTO findById(@PathVariable("id") Long id) {
        return service.findById(id);
    }

    @PostMapping(
        consumes = {
            MediaType.APPLICATION_JSON_VALUE,
            MediaType.APPLICATION_XML_VALUE,
            MediaType.APPLICATION_YAML_VALUE},
        produces = {
            MediaType.APPLICATION_JSON_VALUE,
            MediaType.APPLICATION_XML_VALUE,
            MediaType.APPLICATION_YAML_VALUE})
    @Override
    public BookDTO create(@RequestBody BookDTO book) {
        return service.create(book);
    }

    @DeleteMapping("/{id}")
    @Override
    public ResponseEntity<?> delete(@PathVariable("id") Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
```
The `produces`/`consumes` above assume JSON + XML + YAML were all chosen; use only `MediaType.APPLICATION_JSON_VALUE` when the project is JSON-only.

With the **constructor injection** preference, replace the field with a `private final BookService service;` and a constructor taking it; the rest is unchanged.

### Controller Docs interface
With the default preference, all Swagger/OpenAPI annotations live here and the controller stays clean (`@Tag` goes on the controller class). With the "directly on the controller" preference, put the same annotations on the controller methods and skip the interface. See `swagger`.
```java
public interface BookControllerDocs {

    @Operation(summary = "Finds a Book", tags = {"Book"},
        responses = {
            @ApiResponse(description = "Success", responseCode = "200",
                content = @Content(schema = @Schema(implementation = BookDTO.class))),
            @ApiResponse(description = "Not Found", responseCode = "404", content = @Content),
            @ApiResponse(description = "Internal Server Error", responseCode = "500", content = @Content)
        })
    BookDTO findById(@PathVariable("id") Long id);
}
```

### Service
SLF4J logger, `private static final`. Entity ↔ DTO conversion through the `mapper` wrapper, imported statically so the name does not clash with Jackson's own `ObjectMapper` (`tools.jackson.databind.ObjectMapper`) in the same file. Throws domain exceptions directly in the method body. With the MapStruct preference, inject a generated mapper interface instead.
```java
@Service
public class BookService {

    private static final Logger logger = LoggerFactory.getLogger(BookService.class);

    @Autowired
    private BookRepository repository;

    public BookDTO findById(Long id) {
        logger.info("Finding one book!");
        var entity = repository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("No records found for this ID!"));
        return parseObject(entity, BookDTO.class);
    }

    public BookDTO create(BookDTO book) {
        if (book == null) throw new RequiredObjectIsNullException();
        logger.info("Creating one book!");
        var entity = parseObject(book, Book.class);
        return parseObject(repository.save(entity), BookDTO.class);
    }
}
```
with `import static br.com.erudio.mapper.ObjectMapper.parseObject;`.

### Mapper wrapper (Dozer preference)
```java
public class ObjectMapper {

    private static final Mapper mapper = DozerBeanMapperBuilder.buildDefault();

    public static <O, D> D parseObject(O origin, Class<D> destination) {
        return mapper.map(origin, destination);
    }

    public static <O, D> List<D> parseListObjects(List<O> origin, Class<D> destination) {
        List<D> destinationObjects = new ArrayList<>();
        for (Object o : origin) {
            destinationObjects.add(mapper.map(o, destination));
        }
        return destinationObjects;
    }
}
```

### Exception
Every exception declares `serialVersionUID`. See `exception-handling` for the full set and the global handler.
```java
@ResponseStatus(HttpStatus.NOT_FOUND)
public class ResourceNotFoundException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public ResourceNotFoundException(String message) {
        super(message);
    }
}
```

---

## Configuration — application.yml

Use YAML (`application.yml`, never `.yaml`) unless the preferences say `properties` (chosen in `scaffold`): then write the same keys as flat dotted keys in `application.properties`. The blocks below are shown in YAML. Below is the base every project starts with; other skills add their own blocks (JWT, e-mail, file upload) when the feature is introduced.

### Main (`src/main/resources/application.yml`)
```yaml
cors:
  originPatterns: http://localhost:8080,http://localhost:3000

spring:
  application:
    name: my-app
  datasource:
    driver-class-name: com.mysql.cj.jdbc.Driver
    url: jdbc:mysql://localhost:3306/my_db?useTimezone=true&serverTimezone=UTC
    username: root
    password: ${DB_PASSWORD:admin123}
  jpa:
    hibernate:
      ddl-auto: none
    properties:
      hibernate:
        check_nullability: true
    show-sql: false
    open-in-view: false

logging:
  level:
    root: INFO

springdoc:
  api-docs:
    enabled: true
  paths-to-match:
    - /auth/**
    - /api/**/v1/**
  swagger-ui:
    enabled: true
```
Driver, URL and the `useTimezone`/`serverTimezone` flags are MySQL-specific — substitute the equivalents for the database chosen in Step 0.

### Test (`src/test/resources/application.yml`)
**A full copy of the main file, not an overlay.** A file with the same name in `src/test/resources` shadows the main one on the test classpath, so anything missing from it (JWT keys, CORS, mail, springdoc, `check_nullability`) is missing in the tests. Copy the whole main file, then change only what differs:
- remove `datasource.url`, `username` and `password` — the Testcontainers initializer injects them at runtime;
- add `server.port: 8888` (or another fixed port the tests target);
- point any upload directory at `target/` (Gradle: `build/`), for example `file.upload-dir: target/test-uploads`.

Every later change to a shared setting must be made in both files.

### Key conventions
- Sensitive values use environment variables: `${ENV_VAR:defaultValue}`; never commit real secrets.
- `ddl-auto: none` always — schema managed exclusively by Flyway (see `flyway-migrations`).
- `check_nullability: true` always — see `spring-data-jpa` for why it is required with Hibernate 7.
- `show-sql: false` in all environments; enable temporarily through logging levels if needed.
- `open-in-view: false` always.
- `springdoc` (not `spring-doc`) is the correct top-level key; a wrong key is silently ignored.
- Property names are spelled exactly as Spring/your code binds them (`expire-length`, not a misspelling) — a typo in a key does not fail the build, it fails at runtime.

---

## Where the rest lives

| Topic | Skill |
|---|---|
| New project (Java version, build tool, configuration file) | `scaffold` |
| Dependencies, plugins, versions, build tool | `maven-config` |
| Entities, relationships, repositories | `spring-data-jpa` |
| Schema migrations | `flyway-migrations` |
| Error handling | `exception-handling` |
| CORS, content negotiation (JSON/XML/YAML) | `web-config` |
| Swagger / OpenAPI | `swagger` |
| Input validation | `bean-validation` |
| Project `AGENTS.md` | `project-agents-md` |

The other bundled skills (`authentication`, `hateoas`, `pagination`, `testing`, `integration-testing`, `docker-and-docker-compose`, and others) follow the same layout and the preferences saved in Step 0.
