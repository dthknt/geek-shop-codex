---
name: bean-validation
description: Input validation with Jakarta Bean Validation on Spring Boot 4 — spring-boot-starter-validation, constraints on DTOs, @Valid on request bodies, constraints on @RequestParam/@PathVariable, a ControllerAdvice that turns validation failures into a 400 with per-field messages, and writing those messages in the project's saved user-facing text language (English default).
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the base package layout and the code style conventions.

# Bean Validation — erudio style

Reject bad input at the edge of the API with a `400` and a message per field, instead of letting a `null` reach the database and come back as a `500`. Constraints live on the **DTOs** (what clients send) and on controller parameters; entities keep `@Column(nullable = false)` plus `hibernate.check_nullability: true` as the last line of defense (see `spring-data-jpa`).

---

## Message language

Field names, class names and every other identifier stay in English regardless of the constraint's `message`. The **message text itself** — what the client actually reads in the `errors` map below — follows the "user-facing text language" preference from `code-organization`/`scaffold` (default English; the developer may ask for Portuguese, Spanish, or any other language).

**With English** (the default), no extra work is needed: Hibernate Validator's own built-in messages (`must not be blank`, `must be greater than 0`…) are already English, so the constraints in this skill's examples need no explicit `message`.

**With any other language**, do **not** rely on Hibernate Validator's default message bundle — it is English-only, and erudio style prefers an explicit `message = "..."` over a `ValidationMessages.properties` resource bundle plus locale negotiation (more moving parts for the same result, and this project style does not otherwise negotiate a response locale). Give every constraint its own translated `message`:

```java
public class BookDTO implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long id;

    @NotBlank(message = "não pode estar em branco")
    @Size(max = 180, message = "deve ter no máximo 180 caracteres")
    private String author;

    @NotNull(message = "não pode ser nulo")
    @PastOrPresent(message = "deve ser uma data no passado ou no presente")
    private LocalDate launchDate;

    @NotNull(message = "não pode ser nulo")
    @Positive(message = "deve ser maior que zero")
    private Double price;

    @NotBlank(message = "não pode estar em branco")
    @Size(max = 250, message = "deve ter no máximo 250 caracteres")
    private String title;

    public BookDTO() {}

    // getters, setters, equals, hashCode
}
```
The same `BookDTO` shown throughout the rest of this skill keeps the English, message-free form — swap in explicit messages like the ones above whenever the saved preference is not English.

---

## Dependency

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-validation</artifactId>
</dependency>
```
No version (managed by the Boot BOM — see `maven-config`). It brings Hibernate Validator and the `jakarta.validation` API. Nothing else to configure.

---

## Constraints on the DTO

Annotate the fields of the DTO with `jakarta.validation.constraints` annotations. The DTO keeps its explicit getters/setters (no Lombok):

```java
public class BookDTO implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long id;

    @NotBlank
    @Size(max = 180)
    private String author;

    @NotNull
    @PastOrPresent
    private LocalDate launchDate;

    @NotNull
    @Positive
    private Double price;

    @NotBlank
    @Size(max = 250)
    private String title;

    public BookDTO() {}

    // getters, setters, equals, hashCode
}
```

Common constraints: `@NotNull` (any type), `@NotBlank` (text: not null, not empty, not only spaces), `@NotEmpty` (collections), `@Size(min, max)`, `@Min`/`@Max`, `@Positive`/`@PositiveOrZero`, `@Email`, `@Pattern(regexp = ...)`, `@Past`/`@PastOrPresent`/`@Future`. Give a `message = "..."` when the default text is not good enough for the client.

Match the constraints to the migration: `@Size(max = 250)` on a field whose column is `varchar(250)` turns a database error into a clear 400.

Nested objects and collections are validated only when the field is annotated with `@Valid` (`@Valid private Address address;`, `private List<@Valid Item> items;`).

`springdoc` reads these annotations and documents them in the OpenAPI schema (`required`, `maxLength`, `exclusiveMinimum`) with no extra work.

---

## Validating the request

### Request body
Add `@Valid` to the `@RequestBody` parameter. Validation runs after the body is parsed, so it works the same for JSON, XML and YAML:

```java
@PostMapping
@Override
public BookDTO create(@Valid @RequestBody BookDTO book) {
    return service.create(book);
}
```
On failure Spring throws `MethodArgumentNotValidException`.

### Path variables and query parameters
Put the constraint on the parameter. Spring Framework 6.1+ validates controller method parameters itself — **no `@Validated` on the class is needed** — and throws `HandlerMethodValidationException`:

```java
@GetMapping
public String findAll(
        @RequestParam(value = "page", defaultValue = "0") @Min(0) Integer page,
        @RequestParam(value = "size", defaultValue = "12") @Min(1) @Max(100) Integer size) {
    ...
}
```

### With the `*ControllerDocs` interface: declare validation on the interface, not on the override

*This is the trade-off of choosing the interface in the Swagger question: the interface and Bean Validation only coexist if the validation annotations live in the interface. Remind the developer of it if they chose the interface and are now adding validation, and if they are undecided, offer annotations directly on the controller as the alternative.*

Hibernate Validator forbids an overriding method from redefining the parameter constraints of the method it overrides. If the controller implements a `*ControllerDocs` interface, put **every** parameter-level validation annotation — `@Valid`, `@Min`, `@Max`, `@NotBlank` … — on the **interface** method, and leave the controller's override without them. Declaring them on the controller method fails at request time with a `500` (`HV000151: A method overriding another method must not redefine the parameter constraint configuration`) — and it fails for the whole controller, not only the offending method. Spring MVC picks up the annotations from the interface.

```java
public interface BookControllerDocs {

    BookDTO create(@Valid @RequestBody BookDTO book);

    String findAll(
        @RequestParam(value = "page", defaultValue = "0") @Min(0) Integer page,
        @RequestParam(value = "size", defaultValue = "12") @Min(1) @Max(100) Integer size);
}
```
```java
@Override
public BookDTO create(@RequestBody BookDTO book) {
    return service.create(book);
}
```
When the project keeps the Swagger annotations on the controller (no interface), the validation annotations stay on the controller method, as in the previous examples.

---

## Turning failures into a useful 400

`ResponseEntityExceptionHandler` (already the base of the global handler — see `exception-handling`) answers both exceptions with a generic `ProblemDetail` (`detail: "Invalid request content."`) that does not say *which* field failed. Override the two hooks to add the field messages as an `errors` property. `"Validation failed"` is itself user-facing text — translate it too when the saved language is not English (`"Falha na validação"` below):

```java
@Override
protected ResponseEntity<Object> handleMethodArgumentNotValid(
        MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
    Map<String, String> errors = new LinkedHashMap<>();
    ex.getBindingResult().getFieldErrors()
            .forEach(error -> errors.putIfAbsent(error.getField(), error.getDefaultMessage()));
    var problem = ProblemDetail.forStatusAndDetail(status, "Validation failed");
    problem.setProperty("errors", errors);
    return handleExceptionInternal(ex, problem, headers, status, request);
}

@Override
protected ResponseEntity<Object> handleHandlerMethodValidationException(
        HandlerMethodValidationException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
    Map<String, String> errors = new LinkedHashMap<>();
    ex.getParameterValidationResults().forEach(result -> {
        var name = result.getMethodParameter().getParameterName();
        result.getResolvableErrors().forEach(error -> errors.putIfAbsent(name, error.getDefaultMessage()));
    });
    var problem = ProblemDetail.forStatusAndDetail(status, "Validation failed");
    problem.setProperty("errors", errors);
    return handleExceptionInternal(ex, problem, headers, status, request);
}
```
Imports: `org.springframework.web.bind.MethodArgumentNotValidException`, `org.springframework.web.method.annotation.HandlerMethodValidationException`, `org.springframework.http.ProblemDetail`, `org.springframework.http.HttpHeaders`, `org.springframework.http.HttpStatusCode`, `org.springframework.web.context.request.WebRequest`, `java.util.LinkedHashMap`, `java.util.Map`. Both methods go in the existing `CustomEntityResponseHandler`, next to the `createResponseEntity` override that restores `type: about:blank`.

Resulting responses (`application/problem+json`):
```json
{
  "detail": "Validation failed",
  "instance": "/api/book/v1",
  "status": 400,
  "title": "Bad Request",
  "type": "about:blank",
  "errors": {
    "title": "must not be blank",
    "price": "must be greater than 0",
    "launchDate": "must be a date in the past or in the present",
    "author": "must not be blank"
  }
}
```
```json
{
  "detail": "Validation failed",
  "instance": "/api/book/v1",
  "status": 400,
  "title": "Bad Request",
  "type": "about:blank",
  "errors": {
    "size": "must be less than or equal to 100"
  }
}
```
The order of the fields inside `errors` is not guaranteed by Hibernate Validator; clients and tests must look messages up by field name. The standard `ProblemDetail` properties are written in alphabetical order (Jackson 3 default), extension properties after them.

Same response with the language preference set to Portuguese — `detail` and every value inside `errors` are translated, `title` and `type` are Spring's own framework text and stay as-is:
```json
{
  "detail": "Falha na validação",
  "instance": "/api/book/v1",
  "status": 400,
  "title": "Bad Request",
  "type": "about:blank",
  "errors": {
    "title": "não pode estar em branco",
    "price": "deve ser maior que zero",
    "launchDate": "deve ser uma data no passado ou no presente",
    "author": "não pode estar em branco"
  }
}
```

---

## Where validation stops

- Constraints check **shape** (null, size, range, format). Business rules that need data — "title already exists", "insufficient stock" — belong in the service, thrown as domain exceptions (`BadRequestException`, see `exception-handling`).
- Do not validate entities returned from the repository; validate what enters the API.
- A `PUT`/`PATCH` DTO usually needs looser constraints than a `POST` DTO (an `id` is required on update, absent on create). Either use validation groups or separate request DTOs — do not weaken the constraints for both.

---

## Key rules

- `spring-boot-starter-validation` — never rely on a validator that only happens to be on the classpath through another library.
- Constraints on DTOs and controller parameters; entities keep `@Column(nullable = false)` and `check_nullability: true`.
- Constraint `message`s (and the handler's `"Validation failed"` text) follow the saved user-facing text language — English needs no explicit `message` (Hibernate Validator's defaults are already English); any other language needs one on every constraint.
- `@Valid` on every `@RequestBody`; constraints directly on `@RequestParam`/`@PathVariable` parameters (no class-level `@Validated`).
- With a `*ControllerDocs` interface, `@Valid` and parameter constraints go on the **interface** method only — on the override they cause a 500 (`HV000151`).
- Override `handleMethodArgumentNotValid` **and** `handleHandlerMethodValidationException` — the first covers bodies, the second covers parameters.
- Client input errors are 400, never 500.
- Look messages up by field name; never depend on their order.
- **No Lombok** — deliberate choice.
