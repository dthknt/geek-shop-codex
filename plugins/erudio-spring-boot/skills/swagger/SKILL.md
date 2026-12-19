---
name: swagger
description: Swagger / OpenAPI with springdoc 3 on Spring Boot 4 — asks whether annotations go in a *ControllerDocs interface or on the controller, springdoc YAML configuration (OpenAPI 3.1), OpenApiConfig, public Swagger routes in SecurityConfig, the standard @ApiResponse set (403 without body for missing/invalid tokens), the canonical Swagger UI URL, and writing every summary/description in the project's saved user-facing text language (English default).
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the base package layout and the code style conventions.

# Swagger / OpenAPI — erudio style

springdoc OpenAPI 3 (springdoc **3.x** is the line for Spring Boot 4; springdoc 2.x is for Boot 3). Swagger UI is served at `/swagger-ui/index.html`.

---

## Before writing any annotation — where do they live?

If `## Erudio preferences` in the project's `AGENTS.md` (or Step 0 of `code-organization`) already answered this, use it. Otherwise ask once:

**"Should the Swagger/OpenAPI annotations live in a separate `*ControllerDocs` interface that the controller implements (keeps controllers clean), or directly on the controller methods?"**

- **Interface (default, erudio style):** every `@Operation`, `@ApiResponse` and `@Parameter` lives in `*ControllerDocs`; the controller implements it and has no Swagger annotations on its methods. **Trade-off to tell the developer before they choose:** Bean Validation and the interface do not mix freely. Hibernate Validator forbids an overriding method from redefining parameter constraints, so with the interface every `@Valid`, `@Min`, `@NotBlank`… on a controller parameter must be declared **on the interface method** and **not on the controller's override** — put it on the override and the whole controller answers 500 (`HV000151`). It works, but the validation annotations live in the docs interface, away from the controller code (see `bean-validation`).
- **Directly on the controller:** the same annotations sit on the controller methods; no `*ControllerDocs` interface. Bean Validation annotations stay on the controller parameters, with no restriction. Everything else in this skill (config, response set, security routes) is identical.

Save the answer with the other preferences when the developer agrees.

---

## Text language in the documentation

`summary`, `description` (on `@Operation` and every `@ApiResponse`), and `OpenApiConfig`'s `Info` (`title`, `description`) are text a client reads in Swagger UI — write them in the "user-facing text language" preference from `code-organization`/`scaffold` (default English, shown throughout this skill). `tags` stay in English regardless: they double as a stable grouping key across every controller for the same resource, the same role an identifier plays, not prose the client is meant to read as a sentence.

The `findById` operation from the pattern below, with the preference set to Portuguese:
```java
@Operation(summary = "Busca um Book",
    description = "Busca um Book específico pelo seu ID",
    tags = {"Book"},
    responses = {
        @ApiResponse(description = "Sucesso", responseCode = "200",
            content = @Content(schema = @Schema(implementation = BookDTO.class))),
        @ApiResponse(description = "Requisição Inválida",  responseCode = "400", content = @Content),
        @ApiResponse(description = "Acesso Proibido",      responseCode = "403", content = @Content),
        @ApiResponse(description = "Não Encontrado",       responseCode = "404", content = @Content),
        @ApiResponse(description = "Erro Interno do Servidor", responseCode = "500", content = @Content)
    })
BookDTO findById(@PathVariable("id") Long id);
```
Every other operation in this skill's examples translates the same way — `summary`/`description`/`@ApiResponse(description = ...)` change, `tags`, parameter names and everything else stay as shown.

---

## Dependency

```xml
<dependency>
    <groupId>org.springdoc</groupId>
    <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
    <version>${springdoc.version}</version>
</dependency>
```

Version not managed by the Spring Boot BOM — always declare it in `<properties>` and use the 3.x line for Boot 4 (see `maven-config`). If the API also exposes HATEOAS types, the project needs `spring-boot-starter-hateoas` for those types, not for springdoc itself.

---

## application.yml

```yaml
springdoc:
  api-docs:
    enabled: true
  paths-to-match:
    - /auth/**
    - /api/**/v1/**
  swagger-ui:
    enabled: true
```

- `api-docs.enabled` and `swagger-ui.enabled` are set to `true` (their default) only because springdoc 3 logs a startup warning when they are left implicit.
- `paths-to-match` — only exposes auth and versioned API endpoints. Excludes internal paths. It is honored only under the correct key: `springdoc`, **not** `spring-doc` (a wrong key is silently ignored, so everything gets exposed).
- **Swagger UI URL:** `/swagger-ui/index.html`. The older `/swagger-ui.html` redirects there. `swagger-ui.use-root-path: true` moves the UI to `/`, but `/` must then also be public in `SecurityConfig` or it answers 403 — prefer the default path, which is also what tests, CI readiness checks and READMEs should use.
- `/v3/api-docs` is an **OpenAPI 3.1** document with springdoc 3 (it was 3.0 with springdoc 2). Consumers that only understand 3.0 can be served with `springdoc.api-docs.version: openapi_3_0`; do not add it unless one exists.

---

## OpenApiConfig

```java
@Configuration
public class OpenApiConfig {

    @Bean
    OpenAPI customOpenAPI() {
        return new OpenAPI()
            .info(new Info()
                .title("My API")
                .version("v1")
                .description("What the API does, in one sentence")
                .termsOfService("https://example.com/terms")
                .license(new License()
                    .name("Apache 2.0")
                    .url("https://example.com/license")
                )
            );
    }
}
```
Imports come from `io.swagger.v3.oas.models` (`OpenAPI`, `info.Info`, `info.License`). Use the real project name, description and URLs — `title` and `description` follow the user-facing text language preference, same as every `@Operation`/`@ApiResponse` text (see "Text language in the documentation" above).

---

## SecurityConfig — public Swagger routes

When the project uses Spring Security, add these to `permitAll()` so Swagger UI is accessible without authentication. Anything not matched by an explicit rule is denied:

```java
.requestMatchers(
    "/auth/signin",
    "/auth/refresh/**",
    "/auth/createUser",
    "/swagger-ui/**",
    "/v3/api-docs/**"
).permitAll()
```
Without Spring Security nothing needs to be configured.

---

## Annotations in the `*ControllerDocs` interface (default)

All `@Operation`, `@ApiResponse`, `@Parameter` and `@Tag` annotations live here. The controller implements the interface and stays clean.

> The examples below declare JSON, XML or YAML — that's the case only when the project chose all three (see [`../web-config/SKILL.md`](../web-config/SKILL.md)). If the project is JSON-only, drop the XML/YAML mentions from the `@Operation` descriptions and the XML/YAML entries from `produces`/`consumes`.

### Standard CRUD pattern

```java
public interface BookControllerDocs {

    @Operation(summary = "Find All Books",
        description = "Finds All Books",
        tags = {"Book"},
        responses = {
            @ApiResponse(description = "Success", responseCode = "200",
                content = @Content(
                    mediaType = MediaType.APPLICATION_JSON_VALUE,
                    array = @ArraySchema(schema = @Schema(implementation = BookDTO.class)))),
            @ApiResponse(description = "Bad Request",           responseCode = "400", content = @Content),
            @ApiResponse(description = "Forbidden",             responseCode = "403", content = @Content),
            @ApiResponse(description = "Internal Server Error", responseCode = "500", content = @Content)
        })
    ResponseEntity<PagedModel<EntityModel<BookDTO>>> findAll(
        @RequestParam(value = "page",      defaultValue = "0")   Integer page,
        @RequestParam(value = "size",      defaultValue = "12")  Integer size,
        @RequestParam(value = "direction", defaultValue = "asc") String direction);

    @Operation(summary = "Finds a Book",
        description = "Find a specific Book by its ID",
        tags = {"Book"},
        responses = {
            @ApiResponse(description = "Success", responseCode = "200",
                content = @Content(schema = @Schema(implementation = BookDTO.class))),
            @ApiResponse(description = "Bad Request",           responseCode = "400", content = @Content),
            @ApiResponse(description = "Forbidden",             responseCode = "403", content = @Content),
            @ApiResponse(description = "Not Found",             responseCode = "404", content = @Content),
            @ApiResponse(description = "Internal Server Error", responseCode = "500", content = @Content)
        })
    BookDTO findById(@PathVariable("id") Long id);

    @Operation(summary = "Create a Book",
        description = "Creates a new Book by passing in a JSON, XML or YAML representation",
        tags = {"Book"},
        responses = {
            @ApiResponse(description = "Success", responseCode = "200",
                content = @Content(schema = @Schema(implementation = BookDTO.class))),
            @ApiResponse(description = "Bad Request",           responseCode = "400", content = @Content),
            @ApiResponse(description = "Forbidden",             responseCode = "403", content = @Content),
            @ApiResponse(description = "Internal Server Error", responseCode = "500", content = @Content)
        })
    BookDTO create(@RequestBody BookDTO book);

    @Operation(summary = "Update a Book",
        description = "Updates a Book by passing in a JSON, XML or YAML representation",
        tags = {"Book"},
        responses = {
            @ApiResponse(description = "Success", responseCode = "200",
                content = @Content(schema = @Schema(implementation = BookDTO.class))),
            @ApiResponse(description = "Bad Request",           responseCode = "400", content = @Content),
            @ApiResponse(description = "Forbidden",             responseCode = "403", content = @Content),
            @ApiResponse(description = "Not Found",             responseCode = "404", content = @Content),
            @ApiResponse(description = "Internal Server Error", responseCode = "500", content = @Content)
        })
    BookDTO update(@RequestBody BookDTO book);

    @Operation(summary = "Delete a Book",
        description = "Deletes a Book by its ID",
        tags = {"Book"},
        responses = {
            @ApiResponse(description = "No Content",            responseCode = "204", content = @Content),
            @ApiResponse(description = "Bad Request",           responseCode = "400", content = @Content),
            @ApiResponse(description = "Forbidden",             responseCode = "403", content = @Content),
            @ApiResponse(description = "Not Found",             responseCode = "404", content = @Content),
            @ApiResponse(description = "Internal Server Error", responseCode = "500", content = @Content)
        })
    ResponseEntity<?> delete(@PathVariable("id") Long id);
}
```

Document the status the controller **really** returns: this API's `create` answers `200`, so its response is `200`, not `201`. If you change a controller to return `201`, change its documentation too.

### File endpoints (when the project has file import/export)

```java
@Operation(summary = "Export Books",
    description = "Export a Page of Books in XLSX, CSV or PDF format",
    tags = {"Book"},
    responses = {
        @ApiResponse(description = "Success", responseCode = "200",
            content = {
                @Content(mediaType = MediaTypes.APPLICATION_XLSX_VALUE),
                @Content(mediaType = MediaTypes.APPLICATION_CSV_VALUE),
                @Content(mediaType = MediaTypes.APPLICATION_PDF_VALUE)
            }),
        @ApiResponse(description = "Forbidden",             responseCode = "403", content = @Content),
        @ApiResponse(description = "Internal Server Error", responseCode = "500", content = @Content)
    })
ResponseEntity<Resource> exportPage(
    @RequestParam(value = "page",      defaultValue = "0")   Integer page,
    @RequestParam(value = "size",      defaultValue = "12")  Integer size,
    @RequestParam(value = "direction", defaultValue = "asc") String direction,
    HttpServletRequest request);
```

```java
@Operation(summary = "Massive Creation",
    description = "Massive Creation by uploading a XLSX or CSV file",
    tags = {"Book"},
    responses = {
        @ApiResponse(description = "Success", responseCode = "200",
            content = @Content(schema = @Schema(implementation = BookDTO.class))),
        @ApiResponse(description = "Bad Request",           responseCode = "400", content = @Content),
        @ApiResponse(description = "Forbidden",             responseCode = "403", content = @Content),
        @ApiResponse(description = "Internal Server Error", responseCode = "500", content = @Content)
    })
List<BookDTO> massCreation(@RequestParam("file") MultipartFile file);
```

### Controller — class-level `@Tag` only

The controller declares `@Tag` at class level (once — not repeated on the interface) and implements the docs interface. No `@Operation` or `@ApiResponse` on methods.

```java
@RestController
@RequestMapping("/api/book/v1")
@Tag(name = "Book", description = "Endpoints for Managing Books")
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
}
```
The `produces` above assumes JSON + XML + YAML were all chosen; use only `MediaType.APPLICATION_JSON_VALUE` when the project is JSON-only.

---

## Annotations directly on the controller (alternative)

Same annotations, on the method, and no interface:

```java
@RestController
@RequestMapping("/api/book/v1")
@Tag(name = "Book", description = "Endpoints for Managing Books")
public class BookController {

    @Autowired
    private BookService service;

    @Operation(summary = "Finds a Book",
        description = "Find a specific Book by its ID",
        responses = {
            @ApiResponse(description = "Success", responseCode = "200",
                content = @Content(schema = @Schema(implementation = BookDTO.class))),
            @ApiResponse(description = "Not Found", responseCode = "404", content = @Content),
            @ApiResponse(description = "Internal Server Error", responseCode = "500", content = @Content)
        })
    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public BookDTO findById(@PathVariable("id") Long id) {
        return service.findById(id);
    }
}
```
Skip `tags = {...}` inside `@Operation` when `@Tag` is on the class. Keep methods readable: when a controller has more than a handful of operations, the interface variant scales better.

---

## Standard @ApiResponse set

Every endpoint uses this set — add or remove codes as appropriate per operation:

| Code | Description       | Has body |
|------|-------------------|----------|
| 200  | Success           | Yes      |
| 204  | No Content        | No       |
| 400  | Bad Request       | Framework errors: `ProblemDetail`; domain errors: `ExceptionResponse` (see `exception-handling`) |
| 403  | Forbidden         | **No** — empty body |
| 404  | Not Found         | `ExceptionResponse` |
| 500  | Internal Server Error | `ExceptionResponse` |

**403, not 401.** With the JWT filter described in `authentication`, a request with a missing, malformed, expired or wrongly signed token is answered with an **empty-body 403** on protected paths; Spring Security's default does not produce 401 here. Document what the API really returns: use `403` on secured endpoints, and leave it out on public ones. A project that adds an `AuthenticationEntryPoint` returning 401 should document 401 instead.

`content = @Content` with no arguments means the response has no body (springdoc otherwise infers one).
`content = @Content(schema = @Schema(implementation = SomeDTO.class))` for single-object responses.
`content = @Content(mediaType = ..., array = @ArraySchema(...))` for list responses.

---

## Key rules

- Ask (or read from the saved preferences) whether annotations go in a `*ControllerDocs` interface or on the controller — then be consistent for the whole project.
- Interface variant: zero Swagger annotations on the controller methods; `@Tag` declared once, on the controller class.
- `summary`/`description`/`@ApiResponse(description = ...)`/`Info.title`/`Info.description` follow the saved user-facing text language; `tags` stay English — they are a grouping key, not prose.
- springdoc **3.x** for Spring Boot 4; `springdoc` (not `spring-doc`) in `application.yml` — the wrong key is silently ignored.
- `api-docs.enabled: true` and `swagger-ui.enabled: true` explicit; the UI lives at `/swagger-ui/index.html`.
- `/v3/api-docs` is OpenAPI 3.1 by default.
- `/swagger-ui/**` and `/v3/api-docs/**` always in `SecurityConfig.permitAll()` when Spring Security is present.
- `springdoc.paths-to-match` limits exposed paths to `/auth/**` and `/api/**/v1/**`.
- Document real status codes: 403 without body for missing/invalid tokens; the status the controller actually returns.
- Export endpoints reference `MediaTypes.APPLICATION_XLSX_VALUE` etc. from your `MediaTypes` interface — not hardcoded strings.
- `content = @Content` (no args) = no response body. Never omit it on error responses.
