---
name: scaffold
description: Creates a new Spring Boot 4 project in the erudio style from scratch. Generates a minimal, working base with Spring Initializr plus the erudio pass (Startup entrypoint, application.yml, 4-space build files, Mockito agent) — group/artifact/package, Java version, Maven/Gradle, YAML/properties and the language of user-facing text are the only things always asked. Then offers optional building blocks, one at a time, simplest to most advanced — persistence (Spring Data JPA + a database), Flyway migrations, exception handling, web config (CORS/content negotiation), Swagger/OpenAPI and Bean Validation — wiring real, verified code for whichever ones are chosen around a shared `Book` example, never speculatively. Verifies the build. Use it first, when there is no project yet.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the package layout and the code style, and [`../maven-config/SKILL.md`](../maven-config/SKILL.md) for what each dependency is for. Step 6 below also applies [`../spring-data-jpa/SKILL.md`](../spring-data-jpa/SKILL.md), [`../flyway-migrations/SKILL.md`](../flyway-migrations/SKILL.md), [`../exception-handling/SKILL.md`](../exception-handling/SKILL.md), [`../web-config/SKILL.md`](../web-config/SKILL.md), [`../swagger/SKILL.md`](../swagger/SKILL.md) and [`../bean-validation/SKILL.md`](../bean-validation/SKILL.md) directly, but only for the decorators the developer actually chose — all six ship in the same Core tier as this skill, so every link above always resolves.

# Project scaffold — erudio style

Creates a **minimal but working** project first — build file, entrypoint, configuration and a smoke test — then layers in only the capabilities the developer actually asks for, one at a time. Nothing beyond the base is ever added speculatively: a project that declines every decorator is just `Startup` plus an empty web layer, exactly like a plain Spring Initializr project would be, only already in the erudio style (package layout, no Lombok, 4-space build files, a real smoke test). Use it when there is no project yet. For an existing project, go straight to the topic skills.

**Spring Initializr generates the base** (it knows the current Spring Boot version, the matching plugin versions and, for Gradle, ships the wrapper, which cannot be written by hand). The **erudio pass** in Step 5 then turns that base into an erudio project, and **Step 6 applies whichever decorators were chosen** by calling straight into their own Core skill. It needs internet access; the fallback is at the end.

**The application class is always `Startup`** (`Startup.java`) and its test is always `StartupTests` — never the `<Artifact>Application` class Initializr generates.

---

## Step 1 — Ask: the base

Run Step 0 of `code-organization` **in the same round**, for the two preferences that never depend on which decorators are chosen (comments, injection style): reuse the answers from that step and ask only what is missing. Whenever you ask a question, end the turn and wait for the developer to reply explicitly before continuing. Every question has a default and "just use the defaults" is a valid answer — except the artifact name, which has no default. **Database, entity/DTO mapper and Swagger annotation placement are asked in Step 2 below, only if their decorator is chosen** — not here.

| Question | Default | Notes |
|---|---|---|
| Group id and base package | `br.com.erudio` | The base package equals the group id unless the developer says otherwise. |
| Artifact (project name) | none — ask | kebab-case, for example `library-api`. It names the folder, the jar and the default database (`library_api`), if persistence is chosen. |
| Java version | the latest LTS | See Step 3. |
| Build tool | **Maven** | If Gradle: DSL **Groovy** (`build.gradle`) or **Kotlin DSL** (`build.gradle.kts`) — default Groovy. |
| Configuration file | **YAML** (`application.yml`) | Or `application.properties`. |
| Language of user-facing text | **English** (same as identifiers) | See "Naming convention" below — asked once, applies to every decorator that produces text a client can read. |

Where the project goes: in the current folder if it is empty (a `.git` folder or an `AGENTS.md` file do not count), otherwise in a new `<artifact>/` folder — say which one you picked.

### Naming convention: identifiers in English, user-facing text in the developer's language

Fixed rule, mirroring `erudio-frontend:scaffold`: **every code identifier stays in English** — packages, classes, fields, methods, DTO properties, migration file names — regardless of this answer. **Only text a client actually reads** follows the language chosen here: a Bean Validation `message` (see `bean-validation`), a domain exception's message (see `exception-handling`), a Swagger `summary`/`description`/`@ApiResponse` description and `OpenApiConfig`'s `Info` text (see `swagger`). English is the default, which is also "no extra work" — Hibernate Validator's built-in messages are already English, so nothing extra is written; any other language means writing an explicit, translated message/description everywhere those three skills would otherwise leave one implicit.

---

## Step 2 — Ask: what to add

Everything below is optional. Ask about the six options in one message, in this order — foundational first, polish last — and explain up front: **every decorator defaults to "yes"**, so "just use the defaults" reproduces a full CRUD-ready project exactly like this skill generated before; decline any of them to get a smaller, more focused scaffold. Declining all six leaves the minimal base described above.

| # | Decorator | Default | Adds | Nested question(s), asked only if this one is "yes" |
|---|---|---|---|---|
| 1 | **Persistence** — Spring Data JPA | Yes | An entity, repository, DTO, mapper and service — the data layer for the shared example below. | Database (**MySQL** / PostgreSQL / SQL Server / Oracle / MariaDB); Entity ↔ DTO mapper (**Dozer** / MapStruct). |
| 2 | **Flyway migrations** | Yes — asked only if #1 is "yes" | Schema ownership via versioned SQL, so `ddl-auto: none` has something to rely on. | — |
| 3 | **Exception handling** | Yes | `CustomEntityResponseHandler` + the generic domain exceptions. No dependency, no persistence required. | — |
| 4 | **Web config** | Yes | `WebConfig` (CORS). | JSON only (**default**) or also XML and/or YAML — see `web-config`. |
| 5 | **Swagger / OpenAPI** | Yes | springdoc dependency + `OpenApiConfig`. | Annotations in a separate `*ControllerDocs` interface (**default**) or directly on the controller — see `swagger`'s trade-off note before asking. |
| 6 | **Bean Validation** | Yes | `spring-boot-starter-validation` + the validation-failure handler. | — |

**Flyway declined after Persistence was accepted** — warn before continuing (say it in the developer's language, keep the meaning):

> Without Flyway, nothing owns the schema — `ddl-auto: none` is not negotiable in this style (see `code-organization`), so Hibernate will not create the `books` table either. You would need to create it by hand before the application can persist anything, and the smoke test below cannot prove a save/find round trip. Keep Flyway, or continue without it anyway?

If the developer continues anyway, generate the entity/repository/DTO/service/controller as usual, but say plainly in Step 7 that persistence was **not** verified end to end.

### The shared `Book` example — how a decorator "wires" itself

Persistence is what creates something to decorate: choosing it builds one real vertical slice — `Book` (`author`, `title`, `launchDate`, `price`), the same domain already used as the running example across every Core skill — with an entity, repository, DTO, service and (since `web` is always in the base) a `BookController`. Every other decorator chosen alongside it **extends that same slice**: Flyway adds its migration, Exception Handling wires `ResourceNotFoundException` into the service, Web Config adds CORS and the chosen media types to the controller, Swagger documents the controller, Bean Validation constrains the DTO. See Step 6 for exactly what each one does.

If **Persistence is declined**, there is nothing to decorate yet — the other chosen decorators still wire real, generic, working infrastructure (a config class, a dependency, exception classes) with **no invented business object**. A "just Swagger and exception handling, no database" scaffold is a legitimate, honest choice: it comes up with an empty API surface, ready for the developer's first real controller.

---

## Step 3 — Java version

Spring Boot 4.1 needs **Java 17 or newer**. Do not guess what is current — read it:

```bash
curl -s https://api.adoptium.net/v3/info/available_releases
curl -s -H "Accept: application/vnd.initializr.v2.3+json" https://start.spring.io/
```
```powershell
Invoke-RestMethod https://api.adoptium.net/v3/info/available_releases
Invoke-RestMethod https://start.spring.io -Headers @{ Accept = "application/vnd.initializr.v2.3+json" }
```

- Adoptium gives `available_lts_releases`, `most_recent_lts` and `most_recent_feature_release`.
- Initializr gives `javaVersion.values` (the versions this Spring Boot supports — the smallest is the minimum) and `bootVersion.default` (the latest stable Spring Boot).
- Without internet, the LTS releases are 17, 21, 25, 29… (one every fourth release from 17). At the time of writing the LTS lines Boot 4.1 supports are 17, 21 and 25.

**Offer the LTS versions that Spring Boot supports, and always suggest the latest one** (the default, marked as recommended); the other LTS lines follow, and the developer can type any other number. Then validate the answer:

| Answer | What to do |
|---|---|
| Not a number, or below the minimum (17) | Refuse and explain that Spring Boot 4 needs 17 or newer. **Never pass it on:** Initializr silently raises 16 to 17 and writes anything else (`abc`) into the build file. |
| An LTS release | Accept. |
| A release that is **not** LTS, up to the most recent feature release | Accept **after the warning below**. |
| Newer than the most recent feature release | Refuse — it is not released, so there is no JDK to build with. |

**Warning for a non-LTS Java version** (say it in the developer's language, keep the meaning):

> Java N is **not** an LTS release. It receives security fixes for only about six months, until the next Java release, and then the project has to move again. That makes it a poor choice for production — it is fine for learning or for trying a new language feature. The latest LTS is L. Keep N, or use L?

If the developer keeps it, continue and record it as `N (non-LTS)` in the saved preferences.

**Is that JDK installed?** Run `java -version` and check `JAVA_HOME`.
- **Maven** compiles with the JDK that `mvn -v` reports. A JDK older than `java.version` fails with `release version N not supported` — point `JAVA_HOME` (and `PATH`) at the right JDK, or install it.
- **Gradle** looks for the requested JDK on the machine (a toolchain) and does **not** download one. If it is missing the build stops with `Cannot find a Java installation … matching: {languageVersion=N …}`. Install that JDK (any vendor — Temurin, Corretto, Zulu, Liberica, Microsoft, Oracle), or use SDKMAN. Gradle itself runs on whatever `JAVA_HOME` points to.

Never install a JDK without asking.

---

## Step 4 — Generate the base with Spring Initializr

One request returns a zip with the build file, wrapper, sources and configuration. `web` is always included; every other dependency id depends on which decorators were chosen in Step 2:

| Chosen in Step 2 | Initializr id(s) added |
|---|---|
| *(always)* | `web` |
| Persistence | `data-jpa`, `<database>`, `testcontainers` |
| Flyway migrations | `flyway` |
| Bean Validation | `validation` |
| Exception handling | none — plain classes, written by hand in Step 6 |
| Web config | none — plain class, written by hand in Step 6 |
| Swagger / OpenAPI | none — springdoc has no Initializr id; added by hand in Step 6 (dependency + version property, see `maven-config`) |

Fill in the values from Step 1/2 (the `<>` parts) and run it **inside the target folder**:

```bash
curl -sSf "https://start.spring.io/starter.zip?type=<type>&language=java&javaVersion=<N>&groupId=<group>&artifactId=<artifact>&name=<artifact>&packageName=<package>&packaging=jar&configurationFileFormat=<yaml|properties>&dependencies=<comma-separated ids from the table>" -o starter.zip
unzip -q starter.zip && rm starter.zip
```
```powershell
Invoke-WebRequest "https://start.spring.io/starter.zip?type=<type>&language=java&javaVersion=<N>&groupId=<group>&artifactId=<artifact>&name=<artifact>&packageName=<package>&packaging=jar&configurationFileFormat=<yaml|properties>&dependencies=<comma-separated ids from the table>" -OutFile starter.zip
Expand-Archive starter.zip -DestinationPath . ; Remove-Item starter.zip
```

- `type` — `maven-project`, `gradle-project` (Groovy DSL) or `gradle-project-kotlin` (Kotlin DSL).
- `bootVersion` is left out on purpose: Initializr then uses the latest stable release. Check that the parent version in the generated build file is a release — no `SNAPSHOT`, `M1`, `RC1`.
- `<database>` is the Initializr id in the table below — only present when Persistence was chosen. It brings the JDBC driver, the Flyway module (if Flyway was also chosen) and the Testcontainers module of that database.
- Confirm the generated build file says the Java version the developer chose.
- No `lombok`, ever. `devtools`, `actuator`, `security` and the rest are not added here — each has its own skill.

If Persistence was chosen, the database table from before still applies:

| Database | Initializr id | Test container (Testcontainers 2) | Image | Datasource URL | User |
|---|---|---|---|---|---|
| **MySQL** | `mysql` | `org.testcontainers.mysql.MySQLContainer` | `mysql:9` | `jdbc:mysql://localhost:3306/{db}?useTimezone=true&serverTimezone=UTC` | `root` |
| **PostgreSQL** | `postgresql` | `org.testcontainers.postgresql.PostgreSQLContainer` | `postgres:17` | `jdbc:postgresql://localhost:5432/{db}` | `postgres` |
| **SQL Server** | `sqlserver` | `org.testcontainers.mssqlserver.MSSQLServerContainer` — add `.acceptLicense()` | `mcr.microsoft.com/mssql/server:2022-latest` | `jdbc:sqlserver://localhost:1433;databaseName={db};encrypt=false` | `sa` |
| **Oracle** | `oracle` | `org.testcontainers.oracle.OracleContainer` | `gvenzl/oracle-free:23-slim-faststart` | `jdbc:oracle:thin:@//localhost:1521/FREEPDB1` | `app` |
| **MariaDB** | `mariadb` | `org.testcontainers.mariadb.MariaDBContainer` | `mariadb:11` | `jdbc:mariadb://localhost:3306/{db}` | `root` |

`{db}` is the artifact with `-` replaced by `_` (`library_api`). The default password is `admin123` (SQL Server needs a strong one: `Admin123!`). Development values only; the real one comes from `DB_PASSWORD`.

---

## Step 5 — The erudio pass

Initializr's output is generic. Turn it into an erudio project — every item below, in this order.

### 5.1 Clean up

- Delete `HELP.md`.
- **Maven wrapper:** always keep `mvnw`, `mvnw.cmd` and `.mvn/`, so the project builds with no Maven installed. The commands are `./mvnw` (Windows `mvnw.cmd`) wherever these skills say `mvn`; a developer who has Maven may still type `mvn`.
- **Gradle wrapper:** always keep `gradlew`, `gradlew.bat` and `gradle/wrapper/` — the commands are `./gradlew` (Windows `gradlew.bat`).
- Keep `.gitignore` and `.gitattributes`.
- Delete Initializr's generated test class(es): `<Artifact>ApplicationTests` always, plus `Test<Artifact>Application` and `TestcontainersConfiguration` (it pins `mysql:latest` — never a bare `latest`) when Persistence was chosen.

### 5.2 The entrypoint and its test

Delete `<Artifact>Application.java` and create, in `src/main/java/<package path>/`:

**`Startup.java`**
```java
package {package};

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class Startup {

    public static void main(String[] args) {
        SpringApplication.run(Startup.class, args);
    }
}
```

**If Persistence was chosen**, the smoke test starts the whole context — Flyway and JPA included — against a **real database in a container** (Docker must be running). In `src/test/java/<package path>/`:

**`StartupTests.java`** (MySQL shown; swap the import, the type and the image from the table)
```java
package {package};

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

@SpringBootTest
@Testcontainers
class StartupTests {

    @Container
    @ServiceConnection
    static MySQLContainer database = new MySQLContainer("mysql:9");

    @Test
    void contextLoads() {
    }
}
```
`@ServiceConnection` hands the container's URL and credentials to the application, so this test needs no `application.yml` of its own. If the project has the `integration-testing` skill, its `AbstractIntegrationTest` later replaces this pattern for the real tests; the smoke test can stay.

**If Persistence was declined**, there is no database to start a container for — the smoke test just proves the context loads:
```java
package {package};

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class StartupTests {

    @Test
    void contextLoads() {
    }
}
```

### 5.3 Configuration

Delete Initializr's `application.yaml`/`application.properties` and write the one the developer chose. **YAML is `application.yml`, never `.yaml`.** The base holds only what was actually chosen — each block below is written only when its decorator is present:

**`src/main/resources/application.yml`** (every decorator chosen, MySQL values shown — the "everything" case; drop the blocks whose decorator was declined)
```yaml
cors:                                          # only if Web Config was chosen
  originPatterns: http://localhost:8080,http://localhost:3000

spring:
  application:
    name: {artifact}
  datasource:                                  # only if Persistence was chosen
    url: jdbc:mysql://localhost:3306/{db}?useTimezone=true&serverTimezone=UTC
    username: root
    password: ${DB_PASSWORD:admin123}
  jpa:                                          # only if Persistence was chosen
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

springdoc:                                      # only if Swagger was chosen
  api-docs:
    enabled: true
  paths-to-match:
    - /api/**/v1/**
  swagger-ui:
    enabled: true
```
With **no decorators chosen**, the file is just `spring.application.name` and the `logging` block.

**`src/main/resources/application.properties`** — the same keys, flattened, following the same per-decorator rule:
```properties
spring.application.name={artifact}
spring.datasource.url=jdbc:mysql://localhost:3306/{db}?useTimezone=true&serverTimezone=UTC
spring.datasource.username=root
spring.datasource.password=${DB_PASSWORD:admin123}
spring.jpa.hibernate.ddl-auto=none
spring.jpa.properties.hibernate.check_nullability=true
spring.jpa.show-sql=false
spring.jpa.open-in-view=false
logging.level.root=INFO
```
Use the URL and user of the chosen database. `ddl-auto: none` and `check_nullability: true` are not options once Persistence is chosen (see `code-organization`). With the properties choice, every YAML block in the other skills is written as flat dotted keys in `application.properties` — say so once and keep doing it.

### 5.4 The build file

Initializr indents with tabs: **rewrite the build files with 4 spaces**, and remove noise: with the comments preference at "no", the `<!-- lookup parent from repository -->` comment and the empty `<url/>`, `<description/>`, `<licenses>`, `<developers>` and `<scm>` elements (fill `<description>` only if the developer gave one).

**Maven** — replace the whole `<build>` with the erudio one, which adds the Mockito agent and native access that the tests need on Java 21+ (see `maven-config`) — needed regardless of which decorators were chosen, since every project has at least the smoke test:
```xml
<build>
    <plugins>
        <plugin>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-maven-plugin</artifactId>
        </plugin>
        <plugin>
            <groupId>org.apache.maven.plugins</groupId>
            <artifactId>maven-dependency-plugin</artifactId>
            <executions>
                <execution>
                    <goals>
                        <goal>properties</goal>
                    </goals>
                </execution>
            </executions>
        </plugin>
        <plugin>
            <groupId>org.apache.maven.plugins</groupId>
            <artifactId>maven-surefire-plugin</artifactId>
            <configuration>
                <argLine>-javaagent:${org.mockito:mockito-core:jar} --enable-native-access=ALL-UNNAMED</argLine>
            </configuration>
        </plugin>
    </plugins>
</build>
```

**Gradle, Groovy DSL** (`build.gradle`) — add a `mockitoAgent` configuration and make the test task use it. Leave everything else Initializr wrote:
```groovy
configurations {
    mockitoAgent
}

dependencies {
    mockitoAgent('org.mockito:mockito-core') { transitive = false }
    // ... the dependencies Initializr generated
}

tasks.named('test') {
    useJUnitPlatform()
    jvmArgs "-javaagent:${configurations.mockitoAgent.asPath}", '--enable-native-access=ALL-UNNAMED'
}
```

**Gradle, Kotlin DSL** (`build.gradle.kts`):
```kotlin
val mockitoAgent = configurations.create("mockitoAgent")

dependencies {
    mockitoAgent("org.mockito:mockito-core") { isTransitive = false }
    // ... the dependencies Initializr generated
}

tasks.withType<Test> {
    useJUnitPlatform()
    jvmArgs("-javaagent:${mockitoAgent.asPath}", "--enable-native-access=ALL-UNNAMED")
}
```
The Java version stays where Initializr put it: `<java.version>` in the Maven properties, `languageVersion = JavaLanguageVersion.of(N)` in the Gradle toolchain. The `mockito-core` version comes from the Spring Boot BOM.

Not added yet, on purpose, regardless of decorators chosen: `devtools`, `actuator`, `security` and the other libraries with their own skill — Step 6 below adds exactly what each *chosen* decorator needs, nothing more.

---

## Step 6 — Apply the chosen decorators

Apply the decorators chosen in Step 2 **in this order** — later ones assume the earlier ones, if chosen, already exist. Skip a numbered item entirely if it was declined; nothing about it is written, mentioned in code, or left half-configured.

### 6.1 Persistence — Spring Data JPA

If chosen, apply [`../spring-data-jpa/SKILL.md`](../spring-data-jpa/SKILL.md) to create the shared illustrative example: one entity, `Book` (`id`, `author`, `title`, `launchDate`, `price`), with its repository, DTO, the mapper wrapper (Dozer or MapStruct, per Step 2), a `BookService`, and — since `web` is always in the base — a `BookController` exposing `/api/book/v1`, following the exact shapes in `code-organization`'s Code Patterns section. This is the slice every decorator below extends.

If declined, skip this step; there is no entity, DTO, service or controller in the project yet.

### 6.2 Flyway migrations

If chosen (only possible when 6.1 was also chosen), apply [`../flyway-migrations/SKILL.md`](../flyway-migrations/SKILL.md) for `V1__Create_Table_Books.sql`, matching the `Book` entity's columns, in the syntax of the database chosen in Step 2.

If 6.1 was chosen but this was declined, do not write a migration — say plainly in Step 7 that the `books` table does not exist yet and persistence is unverified until one is added (see the warning in Step 2).

### 6.3 Exception handling

If chosen, apply [`../exception-handling/SKILL.md`](../exception-handling/SKILL.md) for `CustomEntityResponseHandler` and the generic domain exceptions (`ResourceNotFoundException`, `RequiredObjectIsNullException`, `BadRequestException`). If 6.1 is also present, wire `BookService.findById` to throw `ResourceNotFoundException` via `.orElseThrow(...)`, exactly as shown in `code-organization`'s Service pattern.

Without 6.1, the handler and exceptions still compile and work on their own — they simply have nothing project-specific to catch yet.

### 6.4 Web config

If chosen, apply [`../web-config/SKILL.md`](../web-config/SKILL.md) for `WebConfig` (CORS) with `cors.originPatterns` in `application.yml`; ask its own JSON-only vs. +XML/+YAML question if Step 2 has not already answered it, and add `JacksonConfig` only if YAML was chosen. If 6.1 is also present, declare the chosen media types on `BookController`'s `produces`/`consumes`.

### 6.5 Swagger / OpenAPI

If chosen, apply [`../swagger/SKILL.md`](../swagger/SKILL.md) for the springdoc dependency (with its version property — see `maven-config`), `OpenApiConfig`, and the `springdoc` block in `application.yml`. If 6.1 is also present, document `BookController` (or `BookControllerDocs`, per the placement chosen in Step 2) with `@Operation`/`@ApiResponse`.

Without 6.1, Swagger UI still comes up — with an empty API surface, which is a valid, if quiet, result.

### 6.6 Bean Validation

If chosen, apply [`../bean-validation/SKILL.md`](../bean-validation/SKILL.md) for the `spring-boot-starter-validation` dependency and the `MethodArgumentNotValidException` handler. If 6.1 is also present, add constraints to `BookDTO` (`@NotBlank` on `author`/`title`, `@NotNull @PastOrPresent` on `launchDate`, `@NotNull @Positive` on `price`) and `@Valid` on the controller's create endpoint.

---

## Step 7 — Verify

Run the real build and look at the result — a scaffold that was not built is not a scaffold. What "passing" means depends on what was chosen: with Persistence, expect the container-backed `StartupTests` to pass (a few minutes on the first run, downloading the database image); without it, expect the plain context-loads test.

```bash
./mvnw clean package        # Windows: mvnw.cmd clean package — Gradle: ./gradlew build
```

It must end with `BUILD SUCCESS` (Gradle: `BUILD SUCCESSFUL`) and leave `target/<artifact>-0.0.1-SNAPSHOT.jar` (Gradle: `build/libs/`).

- **Docker not running** (only relevant with Persistence chosen): the smoke test fails to find a container runtime. Start Docker and run again. If the developer cannot, build with `-DskipTests` (Gradle: `-x test`) and say plainly that the context was **not** verified.
- **Java errors from Step 3** (`release version N not supported`, `Cannot find a Java installation`) — fix the JDK, not the build file.

**If Persistence was chosen**, a database that matches `application.yml` must be listening to run the application (the tests start their own; the application does not). A throwaway one, with the values of Step 4:
```bash
docker run -d --name <artifact>-db -p 3306:3306 -e MYSQL_ROOT_PASSWORD=admin123 -e MYSQL_DATABASE=<db> mysql:9
```
PostgreSQL — `-p 5432:5432 -e POSTGRES_PASSWORD=admin123 -e POSTGRES_DB=<db> postgres:17`; MariaDB — `-p 3306:3306 -e MARIADB_ROOT_PASSWORD=admin123 -e MARIADB_DATABASE=<db> mariadb:11`; Oracle — `-p 1521:1521 -e ORACLE_PASSWORD=admin123 -e APP_USER=app -e APP_USER_PASSWORD=admin123 gvenzl/oracle-free:23-slim-faststart`. SQL Server does not create the database from an environment variable — create `<db>` before the first run (see `docker-and-docker-compose`). If a local database already owns the port, publish another one and override the URL with `SPRING_DATASOURCE_URL`.

Then `./mvnw spring-boot:run` (Gradle: `./gradlew bootRun`). **Without Persistence**, no database is needed at all — just run and hit whatever endpoints the chosen decorators created; with none chosen, every URL answers 404, which is the healthy result.

---

## Step 8 — Save and close

1. **Offer to save** the answers in the project's `AGENTS.md` (only write it if the developer agrees), adding these lines to the `## Erudio preferences` block of `code-organization` — the base ones plus one line per decorator decision:
```markdown
- Java version: 25 (LTS)
- Build tool: Maven
- Configuration file: YAML
- User-facing text language: English
- Persistence (Spring Data JPA): yes
- Flyway migrations: yes
- Exception handling: yes
- Web config (CORS/content negotiation): yes, JSON only
- Swagger/OpenAPI: yes
- Bean Validation: yes
```
   A Gradle project says `Gradle (Groovy DSL)` or `Gradle (Kotlin DSL)`; a non-LTS version says `26 (non-LTS)`; a declined decorator says `no`.
2. **Close with a checklist filled in with the real values** — never generic placeholders: what was created (list the files); the exact command to build, to test and to run; if Persistence was chosen, the database the application expects (URL, user, the `DB_PASSWORD` variable) and how to start one. List **only the decorators that were declined** as next steps — for example, if Swagger was skipped: "run `swagger` whenever you want API documentation"; if everything was chosen, say so and point at `project-agents-md` to close out.
3. `git init` and a first commit are the developer's call. **On Windows the wrapper scripts lose their executable bit**, and the Linux CI runner then fails with `Permission denied` — before the first commit run `git add --chmod=+x mvnw gradlew` (only the one that exists). Offer the commit message only if the `erudio-git` plugin is installed (mention it in prose, never depend on it).

---

## Without internet

Initializr is unreachable behind some corporate proxies. **Maven:** write `pom.xml` from the skeleton and dependency tables of `maven-config` (resolve the versions as that skill says, and only the dependencies the chosen decorators need), add the wrapper with `mvn wrapper:wrapper` when Maven is installed and can reach a repository, then continue at Step 5.2. **Gradle:** the wrapper jar cannot be written by hand, so the scaffold needs Initializr — offer Maven, or to try again later. Never invent a Gradle wrapper.

---

## Key rules

- The application class is `Startup`, the test is `StartupTests` — always. Never leave an `<Artifact>Application` behind, and delete every generated test that still points at it.
- **Nothing beyond the base is added unless the developer chose it in Step 2.** Six independent decorators, each defaulting to "yes" so "use the defaults" reproduces a full project — but a developer who declines all six gets exactly `Startup` plus an empty web layer.
- Persistence is what creates the shared `Book` example; every other decorator extends that same example when it exists, and wires only generic, working infrastructure when it does not.
- Flyway can only be asked if Persistence was chosen; declining it after accepting Persistence needs the schema-ownership warning first.
- Identifiers are always English; user-facing text (validation/exception messages, Swagger text) follows the language chosen in Step 1 — see `bean-validation`, `exception-handling` and `swagger` for exactly which strings that covers.
- Ask, then generate: the Java version defaults to the latest LTS, and a non-LTS number always gets the warning before it is used.
- Validate the Java version yourself — Initializr accepts almost any text and turns 16 into 17 silently.
- `application.yml` (never `.yaml`) by default; `application.properties` only when chosen, with the same keys.
- Four-space indentation in every build file; no Lombok; no bare `latest` image tag.
- The scaffold ends only after a real `./mvnw clean package` / `./gradlew build` — or an explicit statement that it was not verified, and why.
