---
name: troubleshoot
description: Use this skill when a Spring Boot (Java) erudio-style project fails to build, start, test, or run in Docker/CI, and the cause isn't obvious. Runs the real build/test/docker commands, reads the actual error, and matches it against a catalog of failure modes documented in this plugin's own skills (Gradle toolchain resolution, Flyway/Hibernate checksum and nullability traps, Testcontainers startup, Docker image/compose issues, CI runner drift) before guessing.
---

# Spring Boot (Java) Build Doctor

Diagnoses a broken build, startup, test run, or container for a Spring Boot 4 / Java 25 erudio-style project by running the real commands and matching the real error output against a catalog of failure modes already documented across this plugin's skills — not by guessing from the symptom description alone.

## Scope of this review

- Never edits code to "make the error go away" without identifying the actual root cause first — report the cause and the fix; apply it only if explicitly asked to.
- Never assumes a failure matches an item in the catalog below without actually reading the error text — the catalog narrows the search, it doesn't replace reading the real stack trace/log line.
- When nothing in the catalog matches, say "I don't recognize this one, let me look at the actual file/config it's pointing at" and investigate from there, rather than forcing a guess onto an unfamiliar error.

## When invoked

1. Reproduce first: run the actual failing command (`./mvnw clean package`, `./gradlew clean build`, `docker compose up`, `mvn spring-boot:run`, whatever was reported) and capture the real output — don't rely on a paraphrase of the error.
2. Identify build tool (Maven vs Gradle) and database (from `application.yml`) before matching a cause — several entries below are build-tool- or database-specific.
3. Match the real error text against the table below. If more than one entry's symptom text plausibly matches, check the more specific one's preconditions (file presence, config key) before concluding.
4. State the cause in plain terms, point at the exact file/line/config key responsible, and give the fix — ideally as a command or a diff-sized change, not a vague direction.

## Known failure modes

| Symptom (real error text) | Real cause | Fix |
|---|---|---|
| `Cannot find a Java installation matching: {languageVersion=N ...}` (Gradle) | Gradle toolchains don't auto-download a JDK; the build machine doesn't have JDK N installed | Install JDK N and make it discoverable (`JAVA_HOME`, or a toolchain resolver plugin), or lower `languageVersion` to match an installed JDK |
| `release version N not supported` (Maven) | The JDK running Maven is older than the `java.version`/`maven.compiler.release` the project targets | Point `JAVA_HOME` at a JDK ≥ N, or lower the project's target version |
| `1681 Integer display width is deprecated` (MySQL warning, not a failure) | A migration wrote `bigint(20)`/`int(10)` instead of `bigint`/`int` | Edit the migration **only if it was never applied**; otherwise leave it — never edit an applied migration |
| `not-null property references a null or transient value` (Hibernate) at save time, where Bean Validation should have caught it first | `hibernate.check_nullability` is missing/false, so Hibernate's own null guard is silently off and the null reached the persistence layer instead of failing at `@Valid` | Set `hibernate.properties.hibernate.check_nullability: true`; also check the DTO actually has the matching `@NotNull`/`@NotBlank` |
| `HV000151: A method overriding another method must not redefine the parameter constraint configuration` → the whole controller 500s | Bean Validation annotations declared on the **controller override** instead of the **`*ControllerDocs` interface** method | Move `@Valid`/`@Min`/etc. to the interface method only, remove them from the override |
| A request with a YAML `Accept` header answers `406 Not Acceptable` | Project chose YAML in content negotiation but never registered the `ServerHttpMessageConvertersCustomizer` bean (Boot 4 doesn't auto-configure a YAML converter the way it does JSON/XML) | Add the `JacksonConfig` bean from `web-config` |
| `springdoc` settings (`paths-to-match`, disabling the UI) appear to have no effect | The YAML key is misspelled `spring-doc` instead of `springdoc` | Fix the key — Spring silently ignores unknown top-level config keys |
| `:test UP-TO-DATE` and a test that should have failed doesn't re-run (Gradle) | Gradle skips tests when it thinks nothing changed | Use `./gradlew cleanTest test` (or `--rerun`) |
| Docker image build copies the wrong jar, or the image won't start (`no main manifest attribute`) (Gradle) | `build/libs/` has both `<name>-<version>.jar` (runnable, `bootJar`) and `<name>-<version>-plain.jar`; a wildcard `COPY` grabbed the wrong one or both | Exclude `*-plain.jar` in `.dockerignore`, or reference the exact runnable jar name |
| `Could not find com.github.librepdf:openpdf:...jaspersoft...` (Gradle, PDF reports feature) | Gradle doesn't follow a dependency's own POM-declared repositories the way Maven does; `jasperreports-pdf` needs Jaspersoft's repo added explicitly | Add `maven { url 'https://jaspersoft.jfrog.io/jaspersoft/third-party-ce-artifacts/' }` next to `mavenCentral()` |
| Container crash-loops on startup against MySQL 9, `mysqld: unknown option '--default_authentication_plugin'` | Compose file carries an option removed from current `mysql:9` images | Delete the `command:` override entirely — MySQL 9's default auth works with this stack |
| App container starts before the database is ready, fails at Hikari/Flyway connect, restarts ~5 times then "works" | Compose `depends_on` has no health condition | Add `depends_on: { db: { condition: service_healthy } }` with a real healthcheck on `db` |
| SQL Server-backed compose: app can't find its database at all | SQL Server doesn't create a database from an environment variable the way MySQL/Postgres images do | Add the one-shot `db-init` `sqlcmd ... CREATE DATABASE` service gated on `db`'s healthcheck, and make `app` depend on it |
| `./mvnw`/`./gradlew` fails with `Permission denied` only on the Linux CI runner, works locally on Windows | The wrapper script lost its executable bit on a Windows checkout/commit | `git add --chmod=+x mvnw gradlew` once, commit; or add a `chmod +x` step before invoking the wrapper in CI |
| CI build breaks with no code change, around a `ubuntu-latest` runner image bump | GitHub's `ubuntu-latest` label moved to a newer Ubuntu version with different preinstalled tooling | Pin the workflow to an explicit version (e.g. `ubuntu-24.04`) instead of the floating `latest` label |
| A Testcontainers-backed test hangs or fails to start the container at all | Docker daemon isn't running, or the environment doesn't have Docker enabled | Confirm `docker ps` works in the same shell/runner; enable Docker-in-CI if missing — `mvn clean package`/`./gradlew build` always run the full suite including integration tests, there's no default way to skip Docker-dependent tests in this setup |
| Repeated/seed-data-dependent test fails intermittently, same migration, different runs | Seed data uses `ORDER BY RAND()` with ties not broken by a stable column | Tests must assert on explicitly-inserted rows, or the seed query needs a tie-breaker (`ORDER BY col, id`) |
| Flyway fails on startup with a checksum mismatch | A previously-applied migration file was edited after the fact | Never edit an applied migration — add a new `V{N+1}__...sql` instead; `flyway repair` only as a last resort in a throwaway dev database |

## Output format

State the symptom reproduced (command + the actual relevant error line), the matched cause (or "no catalog match — investigating the actual file" if none fit), **confidence** (`high` when you reproduced the error, matched it to a cause, and confirmed the fix actually resolves it; `medium` when the symptom matches a known cause but you could not re-run after applying the fix; `low` when nothing in the table matched and this is your best read of the evidence, not a confirmed diagnosis), the evidence that confirms it (the specific config key/file/line checked), and the fix. If the build/test actually passes when run directly, say that plainly — don't manufacture a diagnosis for a problem that isn't reproducible.
