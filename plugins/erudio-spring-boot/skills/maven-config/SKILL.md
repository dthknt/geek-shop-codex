---
name: maven-config
description: pom.xml for Spring Boot 4 / Java 25 — parent and properties, which dependencies the BOM manages and which need an explicit version, Jackson 3 data formats, modular Boot 4 starters, surefire argLine with the Mockito agent, Flyway plugin, how to resolve the latest versions (Context7), common Maven commands, and the complete Gradle equivalents (dependency mapping, Flyway plugin, commands).
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences (database, build tool), the base package layout and the code style conventions.

# Maven Configuration — erudio style

Parent is always `spring-boot-starter-parent` — it inherits plugin management, dependency versions and defaults. Versions are **not** pinned in these skills: resolve the latest stable at project creation time and never copy versions from another project.

---

## Resolving the latest versions

Do not guess versions from memory — Spring Boot moves fast and several libraries here have a major line per Boot generation (springdoc 3.x targets Boot 4; the 2.x line targets Boot 3).

1. **Use a documentation MCP server when available.** Context7 is the recommended one: it returns current, version-specific docs and release information. If the developer does not have it (or an equivalent) configured, recommend installing it before continuing — follow the current Context7 instructions for adding its MCP server to Codex.
2. **Spring Boot itself:** read `https://repo.maven.apache.org/maven2/org/springframework/boot/spring-boot-starter-parent/maven-metadata.xml` and take the newest non-milestone, non-RC release.
3. **Libraries the BOM manages** (see below) need no version at all — the parent decides.
4. **Libraries the BOM does not manage** get a named property with the latest stable from Maven Central (or from Context7 when the library documents a Boot-4-specific line).
5. **Java:** the latest LTS the machine and CI runner have (`java.version`); `scaffold` asks for it and warns about non-LTS versions. Build and run tests with `JAVA_HOME` pointing at that JDK.

---

## pom.xml skeleton

```xml
<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>

    <parent>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-parent</artifactId>
        <version>{latest}</version>
        <relativePath/>
    </parent>

    <groupId>br.com.erudio</groupId>
    <artifactId>rest-with-spring-boot-and-java-erudio</artifactId>
    <version>0.0.1-SNAPSHOT</version>
    <name>rest-with-spring-boot-and-java-erudio</name>

    <properties>
        <java.version>{latest LTS}</java.version>
        <dozer.version>{latest}</dozer.version>
        <springdoc.version>{latest 3.x}</springdoc.version>
        <rest-assured.version>{latest}</rest-assured.version>
        <greenmail.version>{latest}</greenmail.version>
        <apache.poi.version>{latest}</apache.poi.version>
        <commons-csv.version>{latest}</commons-csv.version>
        <jasperreports.version>{latest}</jasperreports.version>
        <zxing.version>{latest}</zxing.version>
        <java-jwt.version>{latest}</java-jwt.version>
    </properties>
```

Only libraries **not** managed by the Spring Boot BOM get a property. Add a property only when the feature that needs the library is in the project.

---

## Dependencies

Add only what the project's features need. The tables say which skill introduces each dependency.

### Spring Boot 4 starters are modular

Boot 4 split its auto-configuration into modules, so the raw library no longer configures itself. Use the starters below, not the bare libraries:

| Need | Artifact (no version) | Notes |
|---|---|---|
| REST API | `spring-boot-starter-webmvc` | Not `spring-boot-starter-web` |
| JPA / Hibernate | `spring-boot-starter-data-jpa` | |
| Flyway migrations | `spring-boot-starter-flyway` + `flyway-mysql` | Plain `flyway-core` no longer runs migrations. The database module (`flyway-mysql`) follows the database chosen in Step 0 of `code-organization` |
| HATEOAS | `spring-boot-starter-hateoas` | Only when the API uses HATEOAS types (springdoc itself starts without it) |
| Security | `spring-boot-starter-security` | |
| Mail | `spring-boot-starter-mail` | |
| Bean Validation | `spring-boot-starter-validation` | See `bean-validation` |
| Actuator | `spring-boot-starter-actuator` | See `observability` / `kubernetes` |

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-webmvc</artifactId>
</dependency>
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-data-jpa</artifactId>
</dependency>
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-flyway</artifactId>
</dependency>
<dependency>
    <groupId>org.flywaydb</groupId>
    <artifactId>flyway-mysql</artifactId>
</dependency>
<dependency>
    <groupId>com.mysql</groupId>
    <artifactId>mysql-connector-j</artifactId>
    <scope>runtime</scope>
</dependency>
```

### The five supported databases

MySQL is the default. For another of the five chosen in Step 0 of `code-organization`, swap the driver, the Flyway module and the Testcontainers module — everything else in the pom is the same. All drivers, Flyway modules and the Testcontainers version are managed by the Boot BOM (no `<version>`):

| Database | JDBC driver (`runtime`) | Flyway module | Testcontainers module (`test`) | Image used by tests/compose | JDBC URL |
|---|---|---|---|---|---|
| **MySQL** | `com.mysql:mysql-connector-j` | `flyway-mysql` | `testcontainers-mysql` | `mysql:9` | `jdbc:mysql://localhost:3306/db?useTimezone=true&serverTimezone=UTC` |
| **PostgreSQL** | `org.postgresql:postgresql` | `flyway-database-postgresql` | `testcontainers-postgresql` | `postgres:17` | `jdbc:postgresql://localhost:5432/db` |
| **SQL Server** | `com.microsoft.sqlserver:mssql-jdbc` | `flyway-sqlserver` | `testcontainers-mssqlserver` | `mcr.microsoft.com/mssql/server:2022-latest` (requires accepting the EULA) | `jdbc:sqlserver://localhost:1433;databaseName=db;encrypt=false` |
| **Oracle** | `com.oracle.database.jdbc:ojdbc11` | `flyway-database-oracle` | `testcontainers-oracle-free` | `gvenzl/oracle-free:23-slim-faststart` | `jdbc:oracle:thin:@//localhost:1521/FREEPDB1` |
| **MariaDB** | `org.mariadb.jdbc:mariadb-java-client` | `flyway-mysql` (shared with MySQL) | `testcontainers-mariadb` | `mariadb:11` | `jdbc:mariadb://localhost:3306/db` |

Notes:
- The `driver-class-name` in `application.yml` is optional — Spring detects the driver from the URL. Drop the MySQL `useTimezone`/`serverTimezone` flags on other databases.
- Testcontainers 2 container classes: `org.testcontainers.mysql.MySQLContainer`, `org.testcontainers.postgresql.PostgreSQLContainer`, `org.testcontainers.mssqlserver.MSSQLServerContainer` (call `.acceptLicense()`), `org.testcontainers.oracle.OracleContainer`, `org.testcontainers.mariadb.MariaDBContainer`. The `.withConfigurationOverride("mysql-default-conf")` call is MySQL-only.
- The Flyway Maven plugin's own driver dependency (below) follows the same table, and its version property comes from the BOM: `${mysql.version}`, `${postgresql.version}`, `${mssql-jdbc.version}`, `${oracle-database.version}`, `${mariadb.version}`.
- SQL syntax in the migrations differs per database — see `flyway-migrations`.
- Any other database is outside this list: keep the architecture, resolve the equivalent artifacts from current documentation, and tell the developer it is not covered.

### Jackson 3 data formats

Spring Boot 4 uses Jackson 3. The XML and YAML modules moved to the `tools.jackson.dataformat` group — same artifact ids, versions managed by the BOM. Add them only if the project chose XML/YAML (see `web-config`):
```xml
<dependency>
    <groupId>tools.jackson.dataformat</groupId>
    <artifactId>jackson-dataformat-xml</artifactId>
</dependency>
<dependency>
    <groupId>tools.jackson.dataformat</groupId>
    <artifactId>jackson-dataformat-yaml</artifactId>
</dependency>
```
Jackson 2 can still appear transitively (java-jwt, Dozer). Only the packages `core`, `databind` and `dataformat` changed to `tools.jackson.*`; the annotations (`@JsonProperty`, `@JsonIgnore`, `@JsonInclude`) are still `com.fasterxml.jackson.annotation`.

### Test dependencies

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-test</artifactId>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-data-jpa-test</artifactId>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.testcontainers</groupId>
    <artifactId>testcontainers-mysql</artifactId>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>io.rest-assured</groupId>
    <artifactId>rest-assured</artifactId>
    <version>${rest-assured.version}</version>
    <scope>test</scope>
</dependency>
```
- `spring-boot-starter-data-jpa-test` provides `@DataJpaTest` and `@AutoConfigureTestDatabase` (new packages under `org.springframework.boot.data.jpa.test.autoconfigure` and `org.springframework.boot.jdbc.test.autoconfigure`).
- Testcontainers artifacts are named `testcontainers-<module>` and their versions come from the Testcontainers BOM that Boot imports — no property. Use the module for the chosen database.
- **REST Assured is not managed by the Boot 4 BOM** — it needs an explicit version property.
- GreenMail (fake SMTP for e-mail tests) is not managed either; when the project sends e-mail:
```xml
<dependency>
    <groupId>com.icegreen</groupId>
    <artifactId>greenmail</artifactId>
    <version>${greenmail.version}</version>
    <scope>test</scope>
    <exclusions>
        <exclusion>
            <groupId>org.eclipse.angus</groupId>
            <artifactId>jakarta.mail</artifactId>
        </exclusion>
    </exclusions>
</dependency>
```

### Dev tools
```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-devtools</artifactId>
    <scope>runtime</scope>
    <optional>true</optional>
</dependency>
```

### Libraries that need an explicit version (not in the BOM)

| Library | Coordinates | Introduced by |
|---|---|---|
| Swagger / OpenAPI | `org.springdoc:springdoc-openapi-starter-webmvc-ui` (`${springdoc.version}`, 3.x for Boot 4) | `swagger` |
| JWT | `com.auth0:java-jwt` | `authentication` |
| Entity ↔ DTO mapping | `com.github.dozermapper:dozer-core` | `spring-data-jpa` (Dozer preference) |
| Excel | `org.apache.poi:poi-ooxml` | `file-import-export` |
| CSV | `org.apache.commons:commons-csv` | `file-import-export` |
| PDF reports | `net.sf.jasperreports:jasperreports`, `jasperreports-fonts`, `jasperreports-pdf`, `jasperreports-jdt` (all `${jasperreports.version}`) | `pdf-reports` |
| QR Code | `com.google.zxing:core`, `com.google.zxing:javase` | `pdf-reports` |

With the MapStruct preference, replace Dozer with `org.mapstruct:mapstruct` (a `<mapstruct.version>` property) plus the `mapstruct-processor` annotation processor declared in `maven-compiler-plugin` — the processor must **not** be a normal dependency:
```xml
<dependency>
    <groupId>org.mapstruct</groupId>
    <artifactId>mapstruct</artifactId>
    <version>${mapstruct.version}</version>
</dependency>
```
```xml
<plugin>
    <groupId>org.apache.maven.plugins</groupId>
    <artifactId>maven-compiler-plugin</artifactId>
    <configuration>
        <annotationProcessorPaths>
            <path>
                <groupId>org.mapstruct</groupId>
                <artifactId>mapstruct-processor</artifactId>
                <version>${mapstruct.version}</version>
            </path>
        </annotationProcessorPaths>
    </configuration>
</plugin>
```
Declaring `annotationProcessorPaths` replaces the compiler's default processor discovery, so add any other annotation processor the project uses (for example the Spring configuration processor) to the same list.

Each entry is declared like this (the version always through its property):
```xml
<dependency>
    <groupId>org.springdoc</groupId>
    <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
    <version>${springdoc.version}</version>
</dependency>
```

---

## Build plugins

### spring-boot-maven-plugin (always present)
Minimal — no extra configuration needed unless building Docker images via Buildpacks.
```xml
<plugin>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-maven-plugin</artifactId>
</plugin>
```

### maven-surefire-plugin with the Mockito agent
JDK 21+ warns when Mockito attaches itself at runtime, and Testcontainers loads JNA, which needs native access. Load Mockito as a `-javaagent` and enable native access. The `maven-dependency-plugin` `properties` goal exposes the Mockito jar path as `${org.mockito:mockito-core:jar}`:
```xml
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
```
There is deliberately no `@{argLine}` token in it. If JaCoCo is added later, add `@{argLine}` at the start so both agents load.

### flyway-maven-plugin (always present)
Used to run migrations manually against the local database. The driver dependency is explicit because the plugin runs outside the Spring Boot classloader; its version comes from the Boot BOM property (`${mysql.version}` for MySQL). Exclude `slf4j-api` to avoid classpath conflicts.
```xml
<plugin>
    <groupId>org.flywaydb</groupId>
    <artifactId>flyway-maven-plugin</artifactId>
    <configuration>
        <url>jdbc:mysql://localhost:3306/{db_name}?useTimezone=true&amp;serverTimezone=UTC</url>
        <user>root</user>
        <password>admin123</password>
    </configuration>
    <dependencies>
        <dependency>
            <groupId>com.mysql</groupId>
            <artifactId>mysql-connector-j</artifactId>
            <version>${mysql.version}</version>
            <exclusions>
                <exclusion>
                    <groupId>org.slf4j</groupId>
                    <artifactId>slf4j-api</artifactId>
                </exclusion>
            </exclusions>
        </dependency>
    </dependencies>
</plugin>
```
The URL, user and password are local-development values — never point this plugin at a shared or production database.

---

## Common Maven commands

Projects created by `scaffold` carry the Maven wrapper: run `./mvnw` (Windows `mvnw.cmd`) wherever a command below says `mvn` — the arguments are the same. Without the wrapper, use the system `mvn` with `JAVA_HOME` set to the project's JDK.

```bash
mvn clean package
mvn clean package -DskipTests
mvn test
mvn test -Dtest=PersonServicesTest
mvn flyway:migrate
mvn spring-boot:run
```

- `mvn clean package` compiles and runs **all** tests, including the integration tests, so Docker must be running (Testcontainers).
- `mvn test` also runs everything — there is no unit/integration split (no Failsafe, no `*IT` naming). Use `-Dtest=ClassName` for one class.
- `-DskipTests` is for CI steps where the tests already ran.
- `mvn spring-boot:run` needs the database from `application.yml` reachable.

---

## Gradle (if chosen in Step 0)

Both build tools are supported. `scaffold` generates the Gradle project (Groovy or Kotlin DSL) and it was built, tested and started for real — its build file is the base. What other skills add later maps from Maven as below; every mapping in this section was compiled in a real Gradle build. **Every `<dependency>` block in these skills is written in Maven XML — with Gradle, write its equivalent by these rules.**

### Maven to Gradle

| Maven | Gradle, Groovy DSL | Gradle, Kotlin DSL |
|---|---|---|
| compile-scope `<dependency>` | `implementation 'group:artifact'` | `implementation("group:artifact")` |
| `<scope>runtime</scope>` (JDBC driver) | `runtimeOnly '…'` | `runtimeOnly("…")` |
| `<scope>test</scope>` | `testImplementation '…'` | `testImplementation("…")` |
| devtools (`runtime` + `optional`) | `developmentOnly '…'` | `developmentOnly("…")` |
| version in `<properties>` (`${x.version}`) | `ext { set('xVersion', '1.2.3') }` and `"group:artifact:${xVersion}"` | `val xVersion = "1.2.3"` and `"group:artifact:$xVersion"` |
| no `<version>` (managed by the Boot BOM) | no version — the `io.spring.dependency-management` plugin decides | the same |
| `<exclusions>` | `testImplementation('…') { exclude group: 'g', module: 'a' }` | `testImplementation("…") { exclude(group = "g", module = "a") }` |
| `annotationProcessorPaths` (MapStruct) | `annotationProcessor 'org.mapstruct:mapstruct-processor:…'` | `annotationProcessor("…")` |
| `<java.version>` | `java { toolchain { languageVersion = JavaLanguageVersion.of(N) } }` | the same |
| `spring-boot-maven-plugin` | the `org.springframework.boot` plugin, already in `plugins` | the same |
| surefire `argLine` (Mockito agent) | the `mockitoAgent` configuration and `jvmArgs` that `scaffold` writes | the same |
| `flyway-maven-plugin` | the `org.flywaydb.flyway` plugin (below) | the same |

The dependency tables of this skill give the coordinates; only the declaration syntax changes. A few libraries, declared the Gradle way:

```groovy
ext {
    set('springdocVersion', '{latest 3.x}')
    set('restAssuredVersion', '{latest}')
    set('greenmailVersion', '{latest}')
}

dependencies {
    implementation "org.springdoc:springdoc-openapi-starter-webmvc-ui:${springdocVersion}"
    implementation 'tools.jackson.dataformat:jackson-dataformat-yaml'
    testImplementation "io.rest-assured:rest-assured:${restAssuredVersion}"
    testImplementation("com.icegreen:greenmail:${greenmailVersion}") {
        exclude group: 'org.eclipse.angus', module: 'jakarta.mail'
    }
}
```
```kotlin
val springdocVersion = "{latest 3.x}"
val restAssuredVersion = "{latest}"
val greenmailVersion = "{latest}"

dependencies {
    implementation("org.springdoc:springdoc-openapi-starter-webmvc-ui:$springdocVersion")
    implementation("tools.jackson.dataformat:jackson-dataformat-yaml")
    testImplementation("io.rest-assured:rest-assured:$restAssuredVersion")
    testImplementation("com.icegreen:greenmail:$greenmailVersion") {
        exclude(group = "org.eclipse.angus", module = "jakarta.mail")
    }
}
```

### What is different in Gradle

- **Gradle ignores the repositories that a dependency's own POM declares; Maven follows them.** `jasperreports-pdf` needs OpenPDF from Jaspersoft's repository, so with Gradle the build stops with `Could not find com.github.librepdf:openpdf:…jaspersoft…` until the repository is added next to `mavenCentral()` (see `pdf-reports`):
```groovy
repositories {
    mavenCentral()
    maven { url 'https://jaspersoft.jfrog.io/jaspersoft/third-party-ce-artifacts/' }
}
```
In the Kotlin DSL: `maven("https://jaspersoft.jfrog.io/jaspersoft/third-party-ce-artifacts/")`.
- **Annotation processors are not discovered from the classpath** — MapStruct's processor (and any other, such as `spring-boot-configuration-processor`) must be declared with `annotationProcessor`.
- **Two jars are built**: `bootJar` writes `build/libs/<name>-<version>.jar` (the runnable one) and `jar` writes `<name>-<version>-plain.jar`. Anything that copies "the jar" (a Dockerfile, a CI step) must not pick the plain one — see `docker-and-docker-compose`.
- **Tests are skipped when nothing changed** (`:test UP-TO-DATE`). To force them, run `cleanTest test`.
- **The Flyway plugin runs outside the application classpath**, so the database module and the JDBC driver go in `buildscript`, with explicit versions (the Boot BOM does not reach `buildscript`). Use the versions the BOM resolves: `./gradlew dependencies --configuration runtimeClasspath` lists `flyway-core` and the driver. The plugin version equals the Flyway version. Local-development values only — never point it at a shared or production database:
```groovy
buildscript {
    dependencies {
        classpath 'org.flywaydb:flyway-mysql:{flyway version of the BOM}'
        classpath 'com.mysql:mysql-connector-j:{driver version of the BOM}'
    }
}

plugins {
    id 'org.flywaydb.flyway' version '{flyway version of the BOM}'
}

flyway {
    url = 'jdbc:mysql://localhost:3306/{db_name}?useTimezone=true&serverTimezone=UTC'
    user = 'root'
    password = 'admin123'
}
```
`buildscript` comes first in the file, before `plugins`. The Flyway module and the driver follow the database chosen in Step 0 (the table above). In the Kotlin DSL the syntax is `classpath("…")`, `id("org.flywaydb.flyway") version "…"` and `url = "…"`.

### Commands

| Task | Maven (`./mvnw`, or `mvn`) | Gradle (`./gradlew`) |
|---|---|---|
| build and run every test | `mvn clean package` | `./gradlew clean build` |
| build, skip the tests | `mvn clean package -DskipTests` | `./gradlew clean build -x test` |
| every test | `mvn test` | `./gradlew cleanTest test` |
| one test class | `mvn test -Dtest=PersonServicesTest` | `./gradlew cleanTest test --tests PersonServicesTest` |
| run the application | `mvn spring-boot:run` | `./gradlew bootRun` |
| apply the migrations | `mvn flyway:migrate` | `./gradlew flywayMigrate` |
| dependency tree | `mvn dependency:tree` | `./gradlew dependencies --configuration runtimeClasspath` |
| the runnable jar | `target/<name>-<version>.jar` | `build/libs/<name>-<version>.jar` |

On Windows the wrapper is `mvnw.cmd` / `gradlew.bat`. Dockerfile and CI steps change accordingly (see `docker-and-docker-compose` and `github-actions`).

---

## Key rules

- Parent is always `spring-boot-starter-parent` — never manage Spring dependency versions manually.
- All third-party versions are declared in `<properties>` with a named property — never inline in `<dependency>`.
- Dependencies managed by the BOM never declare a `<version>` — let the BOM win. Never assume a library is managed: REST Assured, springdoc, GreenMail, java-jwt, Dozer, POI, commons-csv, JasperReports and ZXing are **not**.
- Boot 4 starters are modular: `spring-boot-starter-webmvc`, `-flyway`, `-hateoas`, `-validation`, `-data-jpa-test`. A bare library usually stops auto-configuring.
- Jackson 3: `tools.jackson.dataformat` for XML/YAML; annotations stay in `com.fasterxml.jackson.annotation`.
- The database driver is `<scope>runtime</scope>` — not needed at compile time.
- `spring-boot-devtools` is `<scope>runtime</scope>` + `<optional>true</optional>` — never bundled in the final jar.
- **No Lombok** — never add `lombok` to this project. This is a deliberate choice.
- `flyway-maven-plugin` always carries its own driver dependency with the `slf4j-api` exclusion.
- Always `mvn clean package` in CI — never `mvn install` (avoids polluting the local repo cache on the runner). With Gradle: `./gradlew clean build`.
- Maven and Gradle are both supported: every `<dependency>` in these skills maps to Gradle by the table in the Gradle section.
