---
name: exception-handling
description: Global error handling for Spring Boot 4 / Spring Framework 7 — the ExceptionResponse record, domain exceptions with @ResponseStatus and serialVersionUID, a @ControllerAdvice handler with one @ExceptionHandler per exception, the ProblemDetail type fix (about:blank), the two error shapes clients receive, which errors never reach the handler, and writing exception messages in the project's saved user-facing text language (English default).
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the base package layout and the code style conventions.

# Exception Handling — erudio style

Centralized exception handling via `@ControllerAdvice` + `@RestController`. Domain exceptions use `@ResponseStatus`. Every exception gets its own dedicated `@ExceptionHandler` — no shared handler for domain exceptions, plus one catch-all for anything unexpected.

Clients receive **two** error shapes, and the skill must be honest about it:
- `ExceptionResponse` — for domain exceptions and the catch-all (this skill's handlers);
- Spring's `ProblemDetail` — for errors the framework itself raises before your code runs (malformed JSON body, unsupported media type, missing parameter…), produced by the `ResponseEntityExceptionHandler` the handler extends.

---

## Package structure

```
br.com.erudio/
└── exception/
    ├── ExceptionResponse.java
    ├── ResourceNotFoundException.java
    ├── RequiredObjectIsNullException.java
    ├── BadRequestException.java
    └── handler/
        └── CustomEntityResponseHandler.java
```
Feature-specific exceptions (below) join this package when the feature exists.

---

## ExceptionResponse

Declared as a `record` — three fields: `timestamp`, `message`, `details`. Immutable by definition. Jackson 3 keeps a record's declared property order.

```java
public record ExceptionResponse(Date timestamp, String message, String details) {}
```

---

## Domain exceptions

Each exception declares its HTTP status via `@ResponseStatus`, declares `serialVersionUID` (exceptions are `Serializable`) and delegates to `super(message)`. All extend `RuntimeException` unless a framework base class is required.

**The message text is user-facing** — it ends up verbatim in `ExceptionResponse.message()`, so it follows the "user-facing text language" preference from `code-organization`/`scaffold` (default English; class and field names stay English regardless). The class names, constructor signatures and everything else below are unaffected — only the string literals change:

```java
@ResponseStatus(HttpStatus.NOT_FOUND)
public class ResourceNotFoundException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public ResourceNotFoundException(String message) {
        super(message);
    }
}

@ResponseStatus(HttpStatus.BAD_REQUEST)
public class RequiredObjectIsNullException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public RequiredObjectIsNullException() {
        super("It is not allowed to persist a null object!");
    }

    public RequiredObjectIsNullException(String message) {
        super(message);
    }
}

@ResponseStatus(HttpStatus.BAD_REQUEST)
public class BadRequestException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public BadRequestException(String message) {
        super(message);
    }
}
```
The same three exceptions with the language preference set to Portuguese — only `RequiredObjectIsNullException`'s default constructor message changes here, since the other two always take their message from the call site (see "How exceptions are thrown" below):
```java
public RequiredObjectIsNullException() {
    super("Não é permitido persistir um objeto nulo!");
}
```

### Feature-specific exceptions
Add them only when the project has the feature. Exceptions that wrap another failure also take a `Throwable cause` constructor, so the original stack trace is kept:
```java
@ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR)
public class FileStorageException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public FileStorageException(String message) {
        super(message);
    }

    public FileStorageException(String message, Throwable cause) {
        super(message, cause);
    }
}

@ResponseStatus(HttpStatus.NOT_FOUND)
public class FileNotFoundException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    public FileNotFoundException(String message) {
        super(message);
    }

    public FileNotFoundException(String message, Throwable cause) {
        super(message, cause);
    }
}
```
With JWT authentication, the invalid-token exception extends Spring Security's `AuthenticationException` (itself unchecked) so it can travel through the security layer:
```java
@ResponseStatus(HttpStatus.FORBIDDEN)
public class InvalidJwtAuthenticationException extends AuthenticationException {

    private static final long serialVersionUID = 1L;

    public InvalidJwtAuthenticationException(String message) {
        super(message);
    }
}
```

---

## CustomEntityResponseHandler

Annotated with both `@ControllerAdvice` and `@RestController`. Extends `ResponseEntityExceptionHandler`. Every exception class gets its own `@ExceptionHandler` — the parameter is always `Exception ex` (not the specific type), so the same pattern applies uniformly.

**Spring Framework 7 requires one override.** It no longer defaults `ProblemDetail.type` to `about:blank`, so without `createResponseEntity` the `type` field silently disappears from every framework error body. Set it back:

```java
@ControllerAdvice
@RestController
public class CustomEntityResponseHandler extends ResponseEntityExceptionHandler {

    @Override
    protected ResponseEntity<Object> createResponseEntity(
            Object body, HttpHeaders headers, HttpStatusCode statusCode, WebRequest request) {
        if (body instanceof ProblemDetail problemDetail && problemDetail.getType() == null) {
            problemDetail.setType(URI.create("about:blank"));
        }
        return super.createResponseEntity(body, headers, statusCode, request);
    }

    @ExceptionHandler(Exception.class)
    public final ResponseEntity<ExceptionResponse> handleAllExceptions(Exception ex, WebRequest request) {
        ExceptionResponse response = new ExceptionResponse(
                new Date(),
                ex.getMessage(),
                request.getDescription(false));
        return new ResponseEntity<>(response, HttpStatus.INTERNAL_SERVER_ERROR);
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public final ResponseEntity<ExceptionResponse> handleNotFoundExceptions(Exception ex, WebRequest request) {
        ExceptionResponse response = new ExceptionResponse(
                new Date(),
                ex.getMessage(),
                request.getDescription(false));
        return new ResponseEntity<>(response, HttpStatus.NOT_FOUND);
    }

    @ExceptionHandler(RequiredObjectIsNullException.class)
    public final ResponseEntity<ExceptionResponse> handleRequiredObjectExceptions(Exception ex, WebRequest request) {
        ExceptionResponse response = new ExceptionResponse(
                new Date(),
                ex.getMessage(),
                request.getDescription(false));
        return new ResponseEntity<>(response, HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(BadRequestException.class)
    public final ResponseEntity<ExceptionResponse> handleBadRequestExceptions(Exception ex, WebRequest request) {
        ExceptionResponse response = new ExceptionResponse(
                new Date(),
                ex.getMessage(),
                request.getDescription(false));
        return new ResponseEntity<>(response, HttpStatus.BAD_REQUEST);
    }
}
```

Imports: `org.springframework.http.HttpHeaders`, `HttpStatus`, `HttpStatusCode`, `ProblemDetail`, `ResponseEntity`; `org.springframework.web.context.request.WebRequest`; `org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler`; `java.net.URI`; `java.util.Date`.

For each feature-specific exception, add a handler in the same shape with the status the exception declares (`FileNotFoundException` → 404, `FileStorageException` → 500, `InvalidJwtAuthenticationException` → 403).

Bean Validation failures (`MethodArgumentNotValidException`) also need a handler — see `bean-validation`.

---

## The two error shapes

Domain exception — `ExceptionResponse`:
```json
{
  "timestamp": "2024-01-15T10:30:00.000Z",
  "message": "No records found for this ID!",
  "details": "uri=/api/book/v1/99"
}
```
`request.getDescription(false)` — `false` keeps only the URI, strips client info. Jackson 3 writes `Date` as ISO-8601 UTC ending in `Z` (Boot 3 wrote `+00:00`).

Same response with the language preference set to Portuguese — only `message` changes; `timestamp` and `details` are not language-dependent:
```json
{
  "timestamp": "2024-01-15T10:30:00.000Z",
  "message": "Nenhum registro encontrado para este ID!",
  "details": "uri=/api/book/v1/99"
}
```

Framework exception — `ProblemDetail`, served as `application/problem+json` (for example a malformed JSON body → 400):
```json
{
  "detail": "Failed to read request",
  "instance": "/auth/signin",
  "status": 400,
  "title": "Bad Request",
  "type": "about:blank"
}
```
Properties come in alphabetical order under Jackson 3. The `detail` text depends on the exception. Clients (and tests) must not assume that every error has `message`/`details`; framework errors have `type`/`title`/`status`/`detail`/`instance`.

An unmapped exception thrown by your code falls into the catch-all and returns 500 with `ExceptionResponse` and the raw exception message. Hibernate's not-null failure (see `check_nullability` in `spring-data-jpa`) is such a case — validate input earlier (see `bean-validation`) so clients get a 400 instead.

---

## Errors that never reach the handler

`@ControllerAdvice` only sees exceptions thrown from inside the MVC dispatch. Do not promise more than that:
- **Filter-level failures.** An exception thrown by a servlet filter — for example the JWT filter — runs before `ExceptionTranslationFilter` and the dispatcher, so neither `@ControllerAdvice` nor `@ResponseStatus` applies. A JWT filter must therefore not throw for a bad token; it ignores the token and lets the request continue unauthenticated, and Spring Security answers with an **empty-body 403** on protected paths (see `authentication`). Code that runs inside a controller (for example a refresh-token endpoint) does reach the handler and answers with `ExceptionResponse`.
- **Access denied / unauthenticated** responses come from Spring Security, not from this handler: empty body.
- **Endpoints that can only produce a non-JSON type** (a file download asked with `Accept: application/pdf`, for instance): if such an endpoint fails, the handler cannot render its JSON/XML/YAML error for that `Accept`, the error dispatch is blocked, and the client sees an empty response. Add `application/json` to the `Accept` header to see the real error.

---

## How exceptions are thrown

Always thrown directly in the method body — never wrapped unless changing type. The message passed at the call site is user-facing text too — write it in the language preference from `code-organization`/`scaffold` (`"Nenhum registro encontrado para este ID!"`, `"Formato de arquivo inválido!"`, and so on, with the preference set to Portuguese):

```java
var entity = repository.findById(id)
        .orElseThrow(() -> new ResourceNotFoundException("No records found for this ID!"));
```
```java
if (book == null) throw new RequiredObjectIsNullException();
```
```java
throw new BadRequestException("Invalid File Format!");
```
Rethrow as a domain exception when changing type, always keeping the cause:
```java
catch (IOException e) {
    throw new FileStorageException("Error processing the file!", e);
}
```
Map bad **client** input to a 400 (`BadRequestException`), not to a 500: a wrapper that turns every failure into `FileStorageException` also turns an unsupported file type into a server error.

---

## Key rules

- `ExceptionResponse` is a `record` — immutable, no setters, no boilerplate.
- `@ControllerAdvice` + `@RestController` together on the handler — not `@RestControllerAdvice`.
- Every exception gets its own `@ExceptionHandler` method — no sharing.
- Handler parameter is always `Exception ex` regardless of which exception is caught.
- Override `createResponseEntity` and set `type` to `about:blank` — Spring Framework 7 no longer does.
- Every exception declares `serialVersionUID`; wrapping exceptions also take a `cause`.
- All exceptions are unchecked (`RuntimeException`, or `AuthenticationException` for the JWT one).
- Every exception `message` — the default-constructor ones and the ones passed at the throw site — follows the saved user-facing text language; class/field names stay English regardless.
- Client errors → 4xx (`BadRequestException`, `RequiredObjectIsNullException`), never 500.
- Never throw from a servlet filter to report a bad token.
- **No Lombok** — deliberate choice.
