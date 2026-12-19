---
name: swagger-advanced
description: Advanced OpenAPI/springdoc 3 documentation — reusable composite response/parameter annotations, realistic examples per status code for each error shape the API really returns (ExceptionResponse, ProblemDetail, empty 403), documented pagination parameters, multiple named request examples, and a per-operation error-code convention.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the base package layout and the code style conventions. This skill builds directly on top of [`../swagger/SKILL.md`](../swagger/SKILL.md), [`../exception-handling/SKILL.md`](../exception-handling/SKILL.md) and [`../pagination/SKILL.md`](../pagination/SKILL.md) — read those first if you haven't; this file only covers what they don't.

# Swagger / OpenAPI — Advanced Documentation

Everything in the base `swagger` skill (`*ControllerDocs` interfaces, `springdoc` config, the standard status-code set) still applies. This skill adds the techniques that turn a documented API into a genuinely *useful* one: realistic JSON examples on every error response instead of an empty body, reusable annotations instead of copy-pasted `@ApiResponse` blocks, documented pagination parameters, multiple named examples on ambiguous inputs, and an optional per-endpoint error-code convention.

---

## Before writing any code — ask the developer two questions

Every project has its own preference on these two points, and both change every code sample below. **Ask before generating anything:**

1. **"Should Swagger annotations live in a separate `*ControllerDocs` interface (the erudio default — see the base `swagger` skill), or directly on the `@RestController` methods?"**
   Advanced documentation blocks (multiple examples per response, several stacked composite annotations) are long. Some teams prefer them in the interface to keep the controller readable; others prefer them directly on the controller so the method signature and its full contract are visible in one place, without jumping files. Neither is wrong — this skill's examples are written as `*ControllerDocs` interface members by default, but every annotation shown applies identically if placed directly on a controller method instead. If the developer picks "directly on the controller," apply the exact same annotations shown below to the `@RestController` method — nothing about the annotations themselves changes, only where they live.

2. **"Should all text be in English, or should user-facing strings (error messages, `@Operation` summaries/descriptions, parameter descriptions, example values) be localized — e.g. to Portuguese — while code identifiers stay in English?"**
   Java identifiers (class, method, field, annotation, JSON key names) are **always** in English regardless of the answer — they're part of the API contract, not prose. Only string *literal values* change. See [Localizing user-facing text](#localizing-user-facing-text) near the end for a side-by-side example. Default to English-only if the developer has no preference.

---

## Reusable composite response annotations

The base `swagger` skill documents each status code with `content = @Content` and no body. That's fine for a 204, but a 400/403/404/500 without an example body wastes the one thing Swagger UI is best at: showing consumers exactly what they'll receive. Instead of repeating a full `@ApiResponse` block on every endpoint, define each status code **once** as a custom composite annotation, then drop a single annotation on each method that can return it.

Each composite annotation documents **the shape the API really returns for that status** (see "The two error shapes" in `exception-handling`): `ExceptionResponse` (`{ "timestamp": ..., "message": ..., "details": ... }`) for domain errors and the catch-all; Spring's `ProblemDetail` (`application/problem+json`) for framework and validation errors; and **no body** for the `403` a missing or invalid token produces (the JWT filter lets Spring Security answer with an empty response — see `authentication`). Documenting a JSON body where the API sends none misleads every client.

```
br.com.erudio/
└── controllers/
    └── docs/
        ├── BookControllerDocs.java
        └── annotations/
            ├── ApiNotFoundResponse.java
            ├── ApiBadRequestResponse.java
            ├── ApiValidationResponse.java
            ├── ApiForbiddenResponse.java
            ├── ApiInternalServerErrorResponse.java
            └── ApiPageableParameters.java
```

```java
package br.com.erudio.controllers.docs.annotations;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import org.springframework.http.MediaType;
import br.com.erudio.exception.ExceptionResponse;

@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@ApiResponse(
    responseCode = "404",
    description = "Not Found",
    content = @Content(
        mediaType = MediaType.APPLICATION_JSON_VALUE,
        schema = @Schema(implementation = ExceptionResponse.class),
        examples = @ExampleObject(value = """
            {
              "timestamp": "2024-01-15T10:30:00.000Z",
              "message": "No records found for this ID!",
              "details": "uri=/api/book/v1/99"
            }
            """)
    )
)
public @interface ApiNotFoundResponse {
}
```

```java
package br.com.erudio.controllers.docs.annotations;

// ...same imports as above

@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@ApiResponse(
    responseCode = "400",
    description = "Bad Request",
    content = @Content(
        mediaType = MediaType.APPLICATION_JSON_VALUE,
        schema = @Schema(implementation = ExceptionResponse.class),
        examples = @ExampleObject(value = """
            {
              "timestamp": "2024-01-15T10:30:00.000Z",
              "message": "It is not allowed to persist a null object!",
              "details": "uri=/api/book/v1"
            }
            """)
    )
)
public @interface ApiBadRequestResponse {
}
```

```java
package br.com.erudio.controllers.docs.annotations;

// ...same imports as above

@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@ApiResponse(
    responseCode = "403",
    description = "Forbidden: the token is missing, invalid or expired (empty body)",
    content = @Content
)
public @interface ApiForbiddenResponse {
}
```

A bean-validation failure (`@Valid` on the request) is a `ProblemDetail` with an `errors` map (see `bean-validation`), not an `ExceptionResponse`:

```java
package br.com.erudio.controllers.docs.annotations;

// ...same imports as above

@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@ApiResponse(
    responseCode = "400",
    description = "Bad Request: the input failed validation",
    content = @Content(
        mediaType = MediaType.APPLICATION_PROBLEM_JSON_VALUE,
        examples = @ExampleObject(value = """
            {
              "detail": "Validation failed",
              "instance": "/api/book/v1",
              "status": 400,
              "title": "Bad Request",
              "type": "about:blank",
              "errors": { "title": "must not be blank" }
            }
            """)
    )
)
public @interface ApiValidationResponse {
}
```

```java
package br.com.erudio.controllers.docs.annotations;

// ...same imports as above

@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@ApiResponse(
    responseCode = "500",
    description = "Internal Server Error",
    content = @Content(
        mediaType = MediaType.APPLICATION_JSON_VALUE,
        schema = @Schema(implementation = ExceptionResponse.class),
        examples = @ExampleObject(value = """
            {
              "timestamp": "2024-01-15T10:30:00.000Z",
              "message": "Unexpected error. Please contact support.",
              "details": "uri=/api/book/v1"
            }
            """)
    )
)
public @interface ApiInternalServerErrorResponse {
}
```

Each one is a **one-word annotation** at the call site instead of a 10-line `@ApiResponse` block — see [Putting it all together](#putting-it-all-together). With springdoc 3 (OpenAPI 3.1) the composite annotations work on interface methods and on controller methods alike, are merged with the method's own `@ApiResponse`s, and the examples are emitted under the declared media type; `@ApiPageableParameters` below adds `page`, `size` and `direction` to the operation.

---

## Documenting pagination parameters

The `pagination` skill's controllers take `page`/`size`/`direction` as plain `@RequestParam`s with no Swagger metadata at all. Document them once, reuse everywhere:

```java
package br.com.erudio.controllers.docs.annotations;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.Parameters;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.media.Schema;

@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@Parameters({
    @Parameter(name = "page", in = ParameterIn.QUERY,
        description = "Zero-based page index.",
        schema = @Schema(type = "integer", defaultValue = "0")),
    @Parameter(name = "size", in = ParameterIn.QUERY,
        description = "Number of items per page.",
        schema = @Schema(type = "integer", defaultValue = "12")),
    @Parameter(name = "direction", in = ParameterIn.QUERY,
        description = "Sort direction.",
        schema = @Schema(type = "string", allowableValues = {"asc", "desc"}, defaultValue = "asc"))
})
public @interface ApiPageableParameters {
}
```

---

## Multiple named examples on ambiguous parameters

When a single free-text parameter accepts more than one kind of value, show more than one `@ExampleObject` so consumers see every valid shape, not just one:

```java
@Parameter(
    description = "Search term — matches by title or ISBN.",
    examples = {
        @ExampleObject(name = "Search by title", value = "Clean Code"),
        @ExampleObject(name = "Search by ISBN",  value = "9780132350884")
    }
)
@RequestParam(required = false) String search
```

This applies to request *parameters*. Response bodies, by contrast, normally need only one representative example — reserve multiple response examples for an endpoint whose 200 can genuinely return meaningfully different shapes (e.g. a partial vs. a full representation).

---

## Putting it all together

A `*ControllerDocs` interface method combining a composite pagination annotation with reusable error-response annotations — a few short lines of documentation covering multiple fully-described response variants:

```java
public interface BookControllerDocs {

    @Operation(summary = "Find All Books",
        description = "Finds all Books, paginated.",
        tags = {"Book"},
        responses = {
            @ApiResponse(description = "Success", responseCode = "200",
                content = @Content(
                    mediaType = MediaType.APPLICATION_JSON_VALUE,
                    array = @ArraySchema(schema = @Schema(implementation = BookDTO.class))))
        })
    @ApiPageableParameters
    @ApiBadRequestResponse
    @ApiForbiddenResponse
    @ApiInternalServerErrorResponse
    ResponseEntity<PagedModel<EntityModel<BookDTO>>> findAll();

    @Operation(summary = "Find a Book",
        description = "Finds a specific Book by its ID.",
        operationId = "findBookById",
        tags = {"Book"},
        responses = {
            @ApiResponse(description = "Success", responseCode = "200",
                content = @Content(schema = @Schema(implementation = BookDTO.class)))
        })
    @ApiNotFoundResponse
    @ApiBadRequestResponse
    @ApiForbiddenResponse
    @ApiInternalServerErrorResponse
    BookDTO findById(@PathVariable("id") Long id);
}
```

If the developer chose "directly on the controller" in the question above, move this exact block onto the `@RestController`'s methods instead — the annotations themselves don't change. With the **interface**, remember the Bean Validation rule from the base `swagger` skill: `@Valid` and parameter constraints go on the interface method, never on the controller's override.

---

## Optional: per-operation error codes

A stable, sortable error code per endpoint makes life easier for API consumers who need to branch on more than just the HTTP status. This is an **opt-in extension**, not part of the base `exception-handling` skill — it requires adding a `code` field to `ExceptionResponse`:

```java
public record ExceptionResponse(Date timestamp, String message, String details, String code) {}
```

Convention: derive the code from the endpoint's own `operationId` (set via `@Operation(operationId = "...")`, as in `findBookById` above). Schema/validation failures on that endpoint always get the same `.00` suffix; reserve `.01`–`.09` for business-rule-specific error codes you assign by hand on that same endpoint, so every code an API consumer sees is traceable to exactly one operation:

```java
private String validationErrorCode(WebRequest request) {
    var handlerMethod = (HandlerMethod) ((ServletWebRequest) request)
            .getRequest()
            .getAttribute(HandlerMapping.BEST_MATCHING_HANDLER_ATTRIBUTE);
    var operation = handlerMethod.getMethodAnnotation(Operation.class);
    var operationId = (operation != null) ? operation.operationId() : "unknown";
    return operationId + ".00";
}
```

Only add this if the project actually needs machine-readable error codes — most projects don't, and `message` alone is enough.

---

## Optional: bare-status responses for machine-to-machine callers

If some endpoints are consumed only by another system rather than a UI that renders the JSON error body, that specific route may prefer a bare status code with no body, logging the error server-side instead. Keep this as a documented, deliberate exception applied per-endpoint — never as the default response shape, and never mixed silently with the standard `ExceptionResponse` shape on the same endpoint.

---

## Localizing user-facing text

JSON key names, class/method/field names, and annotation names are **always** in English — they're the contract, not prose. Only string *values* change based on the developer's answer to question 2. Same endpoint, two valid outcomes:

**English-only:**
```java
@Operation(summary = "Find a Book", description = "Finds a specific Book by its ID.")
```
```json
{ "timestamp": "2024-01-15T10:30:00.000Z", "message": "No records found for this ID!", "details": "uri=/api/book/v1/99" }
```

**English code, localized (pt-BR) user-facing text:**
```java
@Operation(summary = "Find a Book", description = "Busca um Book específico pelo ID.")
```
```json
{ "timestamp": "2024-01-15T10:30:00.000Z", "message": "Nenhum registro encontrado para este ID!", "details": "uri=/api/book/v1/99" }
```

Note what did *not* change: the field names (`timestamp`/`message`/`details`), the annotation names, the class/method names, the `@Operation`'s `summary`/`description` *parameter names*. Only the string literals passed to them.

---

## Key rules

- Every 4xx/5xx composite annotation documents the shape the API really returns for that status: `ExceptionResponse` (`timestamp`/`message`/`details`) for domain errors, `ProblemDetail` for validation and framework errors, and **no body** for the 403 of a missing/invalid token — never invent a shape.
- One composite annotation per status code, defined once in `controllers/docs/annotations/`, reused across every controller — never hand-write the same `@ApiResponse` block twice.
- Multiple `@ExampleObject`s belong on ambiguous *request* parameters; response bodies usually need only one.
- The per-operation error-code convention is opt-in and requires extending `ExceptionResponse` — don't assume the `code` field exists unless you added it.
- Java identifiers and JSON key names are never localized — only string literal values are, and only when the developer asks for it.
- Always ask the two questions at the top before writing any code — don't assume Controller+Interface or English-only by default without asking.
