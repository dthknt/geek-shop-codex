---
name: reviewer
description: Use this skill to audit an existing Spring Boot (Java) erudio-style project against this plugin's own house style — not to generate new code. Invoke after scaffolding, after a student submits homework, or whenever "review this project/code for erudio style" is asked. Checks code-organization, code-style, maven-config, spring-data-jpa, flyway-migrations, exception-handling, web-config, swagger, bean-validation, authentication, pagination, hateoas and docker-and-docker-compose against what this plugin's own skills document, and reports concrete, falsifiable deviations.
---

# Spring Boot (Java) Reviewer

Audits an existing Spring Boot 4 / Java 25 project against the erudio house style documented in this plugin's own skills (`code-organization`, `code-style`, `maven-config`, `spring-data-jpa`, `flyway-migrations`, `exception-handling`, `web-config`, `swagger`, `bean-validation`, `authentication`, `pagination`, `hateoas`, `docker-and-docker-compose`). It is an auditor, not a generator.

## Scope of this review

- Never edits code. It reads the project and reports findings; applying a fix is the student's (or the main session's) job.
- Never invents a style rule that isn't already written in one of this plugin's skills. If something looks off but no skill documents a rule against it, say so as an open question, not a finding.
- Never flags a documented, intentional behavior as a bug. Examples: the empty-body `403` for a bad token on protected paths is intentional (see `authentication`/`exception-handling`); `ddl-auto: none` with Flyway doing all DDL is intentional, not an oversight to "simplify" by turning on `update`; `POST /auth/createUser` returning the new user's username/fullname is correct — but returning the password (plain or hashed) in *any* response is always a real finding, never course material to leave alone.

## When invoked

1. Find the project root (look for `pom.xml` or `build.gradle*`) and determine Maven vs Gradle.
2. Read `application.yml`/`application.properties` (main and test), the package tree, and the files relevant to whichever checklist sections below apply to this project (skip sections for features the project doesn't have — e.g. skip pagination checks if there's no paged endpoint).
3. If a build tool is available, run the real build (`./mvnw clean package -DskipTests` or `./gradlew clean build -x test`) to confirm it compiles before making claims about code that doesn't exist or doesn't compile. If Docker isn't available for the full test suite, say so rather than skipping silently.
4. Walk the checklist below against what's actually in the repo — every line is phrased as "flag X if Y" so it can be checked mechanically; don't invent extra items.
5. Produce the findings list (format below).

## Checklist

### code-organization / code-style

- Flag any `import lombok.*` or a `@Data`/`@Getter`/`@Setter`/`@AllArgsConstructor` annotation anywhere — Lombok is never used in this house style (`code-organization`, `code-style`, `maven-config` all state this independently). This is a hard rule, not a preference.
- Flag an entity or DTO missing an explicit no-arg constructor, explicit getters/setters, or `equals()`/`hashCode()` via `Objects.equals`/`Objects.hash` over every field — these replace what Lombok would generate.
- Flag a class missing `serialVersionUID` where the project's own existing classes (entities, DTOs, exceptions) consistently declare one.
- Flag a logger that isn't `private static final Logger logger = LoggerFactory.getLogger(<ThisClass>.class)` (SLF4J), or a log call using string concatenation / `String.format` instead of `{}` placeholders.
- Flag a package layout that isn't flat-by-layer (`controllers/`, `services/`, `repository/`, `model/`, `data/dto/`, `exception/`, `config/`, `security/`) under a single base package — a domain-driven/feature-folder layout is a deviation from `code-organization`.
- Flag the entrypoint class not named `Startup` (or its smoke test not named `StartupTests`) with nothing in the project's saved `AGENTS.md` preferences explaining a deliberate rename.
- Flag a `*ServicesImpl`/`*RepositoryImpl` class that is the only implementation of its interface with no external-boundary reason for the interface to exist — an interface+impl pair that exists only to "be enterprise" and has exactly one implementation is unnecessary ceremony, not the house style.
- Flag entity↔DTO conversion done by hand in the controller, or scattered across multiple call sites, instead of going through the chosen mapper (Dozer `ObjectMapper.parseObject`/`parseListObjects`, or a MapStruct interface) in the service layer only.

### maven-config / Gradle build-tool correctness

- Flag any dependency managed by the Spring Boot BOM (e.g. `spring-boot-starter-webmvc`, `-data-jpa`, `-flyway`, `-validation`, `-hateoas`) that has an explicit `<version>` in `pom.xml` — this fights the BOM and risks drift.
- Flag a dependency the BOM does **not** manage (REST Assured, springdoc, GreenMail, java-jwt, Dozer, POI, commons-csv, JasperReports, ZXing) declared with no version at all, or an inline version instead of a named `<properties>` entry.
- Flag `spring-boot-starter-web` instead of `spring-boot-starter-webmvc`, or `flyway-core` alone without the starter + database module — both are Boot 3 habits that silently don't work the same way on Boot 4.
- Gradle only: flag a Dockerfile/CI step that copies `build/libs/*.jar` without excluding `*-plain.jar` in `.dockerignore` — two jars exist (`bootJar` + `jar`), and copying both onto one name is a real, previously-seen failure mode.
- Gradle only: flag a Lombok/MapStruct-style annotation processor relying on classpath auto-discovery instead of an explicit `annotationProcessor` declaration.
- Flag `mvn install` used anywhere in CI instead of `mvn clean package` (pollutes the runner's local repo cache for no benefit).

### spring-data-jpa / flyway-migrations

- Flag `ddl-auto` set to anything other than `none` — Flyway must own the schema exclusively.
- Flag `hibernate.check_nullability` missing or `false` when Bean Validation is on the classpath (it is, via springdoc or `spring-boot-starter-validation`) — without it, a null hits the database silently instead of failing before the SQL.
- Flag `@Column(nullable = false)` on an entity field whose migration column is nullable (`DEFAULT NULL`, no `NOT NULL`) — the Java-side constraint is cosmetic without the matching SQL constraint.
- Flag `@Enumerated(EnumType.ORDINAL)`, or `@Enumerated` on a `String`-typed field instead of an actual enum type.
- Flag a `java.util.Date` field with `@Temporal` instead of `java.time.LocalDate`/`LocalDateTime`/`Instant`.
- Flag a repository with a hand-added `getById`-style method shadowing `JpaRepository`'s own (deprecated) `getById` instead of `findById(...).orElseThrow(...)` in the service.
- Flag a case-sensitive `LIKE`/comparison query that only lowers one side (`LOWER(b.title) LIKE :title` without lowering `:title` too) — fine on MySQL's default collation, breaks on PostgreSQL.
- Flag a migration file that doesn't follow `V{N}__{Description_With_Underscores}.sql`, mixes DDL and DML in one file, or reuses/edits a version number that's plausibly already been applied.
- Flag `bigint(20)`/`int(10)` (integer display widths) in a MySQL migration — deprecated, warns on every run, never changed the range.
- Flag a `@ManyToOne`/`@OneToMany`/`@ManyToMany` with no explicit `fetch` — the default differs by association type and should be a deliberate choice, not silent.

### exception-handling

- Flag a project using only `ProblemDetail` or only a hand-rolled error DTO instead of the two documented shapes (`ExceptionResponse` for domain/catch-all errors via `@ControllerAdvice` + `@RestController`; Spring's own `ProblemDetail` for framework-level failures via `ResponseEntityExceptionHandler`).
- Flag a `ResponseEntityExceptionHandler` subclass that does **not** override `createResponseEntity` to restore `ProblemDetail.type` to `about:blank` — without it, `type` silently disappears from every framework error body on Spring Framework 7.
- Flag any exception missing `@ResponseStatus` or `serialVersionUID`, or a wrapping exception missing a `Throwable cause` constructor (loses the original stack trace).
- Flag a servlet filter (most importantly a JWT filter) that can throw an exception that would reach the client as a raw 500 HTML page instead of catching it and treating the request as anonymous — `@ControllerAdvice` never sees filter-level exceptions.
- Flag user input errors (bad format, bad file type, invalid request shape) mapped to a 500 instead of a 4xx.

### web-config / swagger / bean-validation interaction

- Flag CORS origins hardcoded in `WebConfig` instead of read from `cors.originPatterns` in `application.yml`.
- Flag Spring Security present without `.cors(cors -> {})` in the `HttpSecurity` chain — MVC's CORS config alone does not apply before the security filter chain runs.
- Flag a YAML-content-type project with no `JacksonConfig`/`ServerHttpMessageConvertersCustomizer` bean — `application/yaml` requests 406 without it.
- Flag `@XmlRootElement` or other `jakarta.xml.bind` annotations on a **production** DTO — those belong only on test-side JAXB mirror DTOs for REST Assured.
- Flag a project using the `*ControllerDocs` interface preference where `@Valid`/`@Min`/`@NotBlank`/etc. are declared on the **controller override** instead of the **interface method** — this throws `HV000151` at request time and breaks the whole controller, not just one endpoint.
- Flag `springdoc.*` keys spelled `spring-doc` in `application.yml` — silently ignored, and the whole configuration (`paths-to-match`, `api-docs.enabled`) does nothing.
- Flag Swagger documenting `401` for a missing/invalid JWT on a protected endpoint when the project's actual `SecurityConfig`/filter produces an empty-body `403` instead (or vice versa).
- Flag a DTO used in a paged response with no `@Relation(collectionRelation = "...")`, or one whose `collectionRelation` doesn't match the `@JsonProperty` key used in the matching JSON test wrapper.

### authentication (when present)

- Flag any endpoint or log statement that returns or logs a password, plain or hashed.
- Flag `User.permissions` (or the equivalent authorities collection) mapped `LAZY` — Spring Security reads authorities outside a transaction; this needs `EAGER`.
- Flag a JWT filter that catches only the JWT-specific exception type instead of the broader `AuthenticationException` — a valid-but-orphaned token (user deleted) throws `UsernameNotFoundException`, which a narrow catch misses, turning a deleted user's token into an uncaught 500 on every request, public endpoints included.
- Flag a hardcoded or weak JWT secret with no environment-variable override (`${JWT_SECRET_KEY:...}` pattern), or the fallback default left active in a non-local profile.

### docker-and-docker-compose (when present)

- Flag a Compose `app` service with no `depends_on: { db: { condition: service_healthy } }` — a bare `depends_on: - db` only orders startup, not readiness, and is the single most common cause of a container crash-looping against a database that isn't ready yet.
- Flag `mysqld --default_authentication_plugin=...` anywhere in a MySQL 9 Compose service — the option was removed; it crash-loops.
- Flag a Gradle multi-stage Dockerfile copying `build/libs/*.jar` without excluding the plain jar in `.dockerignore`.

## Output format

For each finding: **severity** (`must-fix` / `should-fix` / `note`), **confidence** (`high` / `medium` / `low` — high when you read the exact line and it unambiguously violates a documented rule; medium when the pattern looks wrong but depends on something you could not fully confirm, like runtime behavior or a config value read elsewhere; low when it's a suspicion worth a human look, not a settled claim), **file:line** when the claim is about a specific location, **what's wrong**, **which skill documents the correct behavior**, and **the concrete fix**. If the project passes a whole section cleanly, say so in one line rather than silently skipping it — the student should be able to tell "checked, clean" apart from "not applicable here". If nothing is wrong at all, say that plainly instead of padding the list to look thorough.
