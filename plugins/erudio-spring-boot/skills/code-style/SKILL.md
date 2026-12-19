---
name: code-style
description: Java coding style for Spring Boot 4 / Java 25 projects — the comments preference (default none), var usage, guard clauses, multi-line conditions, annotation formatting, equals()/hashCode() style, SLF4J logger declaration, modern Java idioms, REST Assured chain formatting in tests, and constructor call line breaks. No Lombok, ever.
---

# Java Code Style — erudio style

Low-ceremony, explicit, readable. No Lombok. No magic. Indentation is 4 spaces, never tabs.

Read `code-organization` first: its **Step 0** collects the project preferences (comments, database, Swagger placement, build tool, mapper, injection). If this skill is the first one opened in the conversation and no `## Erudio preferences` section exists in the project's `AGENTS.md`, run that Step 0 now — at minimum the comments question below.

---

## Comments in generated code

**Default: no comments** — in Java, XML, YAML, SQL, Dockerfiles and ignore files. Names, small methods and the surrounding skill text carry the explanation; anything that must be explained goes in the chat answer or in the project's `AGENTS.md`, not in the code.

The developer can opt in during Step 0 ("Comments in generated code: yes"). When they do, write short comments that explain *why* (a constraint, a workaround, a non-obvious decision), never comments that restate what the line does, and never commented-out code, `//@formatter:off` markers or TODO leftovers.

The snippets in these skills are written without comments so they can be copied as they are. Apply the saved preference to every file you generate, in every skill of the family, for the rest of the conversation.

---

## Variable declaration

Always `var` for local variables when the type is obvious from the right-hand side. Never `var` when the type would be ambiguous without context.

Use `var`:
```java
var user = repository.findByUsername(username);
var token = tokenProvider.createAccessToken(username, user.getRoles());
var sortDirection = "desc".equalsIgnoreCase(direction) ? Sort.Direction.DESC : Sort.Direction.ASC;
var content = given(specification).when().post().then().extract().body().asString();
```

Explicit type when the RHS does not make it obvious, or when it helps at the call site:
```java
TokenDTO token;
Pageable pageable = PageRequest.of(page, size, sort);
```

When a variable is declared before a conditional branch and assigned inside it, use the explicit type:
```java
TokenDTO token;
if (user != null) {
    token = tokenProvider.refreshToken(refreshToken);
} else {
    throw new UsernameNotFoundException("Username " + username + " not found!");
}
return ResponseEntity.ok(token);
```

---

## if statements

**Single-line guard clauses** — `if` + `throw` or `if` + `return` with no braces, on the same line:
```java
if (user == null) throw new RequiredObjectIsNullException();
if (book == null) throw new RequiredObjectIsNullException();
```

**Single-line guard in controllers** — `if` + `return` on the same line, no braces:
```java
if (credentialsIsInvalid(credentials)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Invalid client request!");
if (parametersAreInvalid(username, refreshToken)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Invalid client request!");
```

**Multi-line if/else** — always braces, body on next line:
```java
if (user != null) {
    token = tokenProvider.refreshToken(refreshToken);
} else {
    throw new UsernameNotFoundException("Username " + username + " not found!");
}
```

**Boolean conditions that span multiple lines** — `||` and `&&` at the end of each line, aligned under the first condition:
```java
private static boolean credentialsIsInvalid(AccountCredentialsDTO credentials) {
    return credentials == null ||
            StringUtils.isBlank(credentials.getPassword()) ||
            StringUtils.isBlank(credentials.getUsername());
}
```

**Pattern matching for `instanceof`** — bind the variable in the condition instead of casting on the next line:
```java
if (body instanceof ProblemDetail problem && problem.getType() == null) {
    problem.setType(URI.create("about:blank"));
}
```

---

## Method calls with multiple arguments

When arguments don't fit on one line, each argument on its own line indented one level:
```java
authenticationManager.authenticate(
    new UsernamePasswordAuthenticationToken(
        credentials.getUsername(),
        credentials.getPassword()
    )
);

var token = tokenProvider.createAccessToken(
        credentials.getUsername(),
        user.getRoles()
);
```

---

## Annotation formatting

**Single annotation, short** — same line as declaration:
```java
@Service
public class AuthService { ... }
```

**Multiple annotation arguments** — each on its own line, indented:
```java
@Operation(
        summary = "Authenticates a user and returns a token",
        description = "Validates user credentials and generates an access token.",
        tags = {"Authentication"},
        responses = {
                @ApiResponse(description = "Success", responseCode = "200", content = @Content),
                @ApiResponse(description = "Bad Request", responseCode = "400", content = @Content)
        }
)
```

**Mapping annotations with multiple media types** — applies only on projects that chose more than JSON (see the `web-config` skill's question); each media type then goes on its own line:
```java
@PostMapping(
        consumes = {
                MediaType.APPLICATION_JSON_VALUE,
                MediaType.APPLICATION_XML_VALUE,
                MediaType.APPLICATION_YAML_VALUE},
        produces = {
                MediaType.APPLICATION_JSON_VALUE,
                MediaType.APPLICATION_XML_VALUE,
                MediaType.APPLICATION_YAML_VALUE}
)
```

When `produces` only (no `consumes`), can stay on one line if it fits:
```java
@GetMapping(produces = {
        MediaType.APPLICATION_JSON_VALUE,
        MediaType.APPLICATION_XML_VALUE,
        MediaType.APPLICATION_YAML_VALUE})
```

---

## equals() and hashCode()

Over every field, using getters, single-line when all fields fit — never broken into multiple lines:
```java
@Override
public boolean equals(Object o) {
    if (o == null || getClass() != o.getClass()) return false;
    Book book = (Book) o;
    return Objects.equals(getId(), book.getId()) && Objects.equals(getAuthor(), book.getAuthor()) && Objects.equals(getLaunchDate(), book.getLaunchDate()) && Objects.equals(getPrice(), book.getPrice()) && Objects.equals(getTitle(), book.getTitle());
}

@Override
public int hashCode() {
    return Objects.hash(getId(), getAuthor(), getLaunchDate(), getPrice(), getTitle());
}
```

The guard clause `if (o == null || getClass() != o.getClass()) return false;` always on one line.

---

## Getters and setters

Each getter and setter on its own lines — never inlined as one-liners:
```java
public Long getId() {
    return id;
}

public void setId(Long id) {
    this.id = id;
}
```

---

## Logger declaration

SLF4J everywhere — services, factories, components — declared `private static final`, built from the class:
```java
private static final Logger logger = LoggerFactory.getLogger(BookService.class);
```

Imports are `org.slf4j.Logger` and `org.slf4j.LoggerFactory` (Spring Boot ships SLF4J through its logging starter; no extra dependency). Log with `{}` placeholders, never string concatenation or `String.format` patterns — SLF4J does not interpret `%s`/`%n`:
```java
logger.info("Email sent to {}", recipient);
```

---

## Modern Java idioms

Java 17+ features the codebase uses where they fit. None is required for a feature to work.

- **Records** for immutable, serialize-only payloads with no framework needing setters, such as the error body: `public record ExceptionResponse(Date timestamp, String message, String details) {}`. Entities and DTOs that Dozer, Hibernate or Jackson must populate stay classes with a no-arg constructor.
- **`instanceof` pattern matching** (see above) instead of a cast on the next line.
- **`Stream.toList()`** instead of `collect(Collectors.toList())` when the result is only read.
- **Text blocks** for multi-line fixtures in tests (CSV content, JSON bodies).
- **Private records inside a test class** for small test fixtures.

---

## Jackson 3 in tests and helpers

Spring Boot 4 uses Jackson 3: the packages are `tools.jackson.core`, `tools.jackson.databind` and `tools.jackson.dataformat.*`. The annotation package did **not** move — `@JsonProperty`, `@JsonIgnore` and `@JsonInclude` are still imported from `com.fasterxml.jackson.annotation`.

- Mappers are immutable: build them, do not mutate them.
```java
var objectMapper = JsonMapper.builder()
        .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
        .build();
```
- `JacksonException` is unchecked, so test methods and helpers no longer declare `throws JsonProcessingException`.
- Jackson 3 ignores unknown properties by default; enable `DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES` explicitly where rejecting them is the intended behavior.

---

## REST Assured chain formatting

Each method in its own line, indented to show logical grouping: setup → body → when → then → extract:

```java
tokenDto = given()
        .basePath("/auth/signin")
        .port(TestConfigs.SERVER_PORT)
        .contentType(MediaType.APPLICATION_JSON_VALUE)
        .body(credentials)
        .when()
        .post()
        .then()
        .statusCode(200)
        .extract()
        .body()
        .as(TokenDTO.class);
```

---

## Variable assignment after REST Assured

Always assign to a typed variable first, then to the shared static field:
```java
BookDTO createdBook = objectMapper.readValue(content, BookDTO.class);
book = createdBook;
```

Not:
```java
book = objectMapper.readValue(content, BookDTO.class);
```
(loses the intermediate reference).

---

## Constructor call line break

When a constructor call with two or more arguments is assigned to a variable, break after `=`:
```java
AccountCredentialsDTO credentials =
    new AccountCredentialsDTO("leandro", "admin123");
```

---

## Empty lines

- One blank line between fields and the first constructor.
- One blank line between methods.
- No blank line between `@Override` and the method signature.
- No blank line between the class annotation(s) and `public class`.
- One blank line after the opening brace of a method that has more than two statements.

---

## Key rules

- **No comments in generated code** unless the developer opted in during Step 0.
- `var` for locals when type is obvious — explicit type when declared before a branch.
- Single-line guard clauses (`if (x == null) throw ...`) — no braces, no new line.
- Multi-line `if/else` always uses braces.
- Multi-condition boolean returns: `||` / `&&` at end of line, next condition indented.
- `equals()` return on a single line regardless of length.
- Logger: SLF4J, `private static final`, `{}` placeholders.
- REST Assured chains: one method per line, full chain.
- Intermediate variable before assigning to static field in tests.
- 4-space indentation.
- **No Lombok** — ever. This is a deliberate choice.
