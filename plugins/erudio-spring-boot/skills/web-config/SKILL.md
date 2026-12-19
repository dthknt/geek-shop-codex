---
name: web-config
description: WebConfig (CORS + content negotiation), the Spring Boot 4 / Jackson 3 way to add a YAML message converter (JacksonConfig + ServerHttpMessageConvertersCustomizer), XML without JAXB on production DTOs, the media types declared on every endpoint, CORS with Spring Security, and the Jackson 3 wire format.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the base package layout and the code style conventions.

# WebConfig & Content Negotiation — erudio style

Single `WebConfig` class handles CORS and content negotiation. Media types are configurable per project — see the question below before writing any code.

---

## Before configuring content negotiation — ask which content types to support

This same decision is reused by every other skill that touches controllers, DTOs or tests (`code-organization`, `pagination`, `swagger`, `hateoas`, `authentication`, `testing`, etc.) — settle it once per project, here. Ask the developer before writing `WebConfig`, any controller, or any DTO:

**"Should this API support multiple content types (JSON + XML and/or YAML), or just the default, JSON only?"**

- **JSON is always supported** — it's the default and every project needs it.
- If the developer wants more than JSON, ask **which ones** — XML, YAML, or both. Don't add the `jackson-dataformat-xml`/`jackson-dataformat-yaml` dependencies (see `maven-config`) or the YAML converter speculatively — only for the formats actually chosen.
- If the developer has no preference, default to **JSON only**.

Everything below shows the full JSON + XML + YAML setup for reference; when the answer is JSON only, skip the XML/YAML lines in `configureContentNegotiation` and skip the `JacksonConfig` class.

---

## Package structure

```
br.com.erudio/
└── config/
    ├── WebConfig.java
    └── JacksonConfig.java        # only when YAML was chosen
```

---

## application.yml

```yaml
cors:
  originPatterns: http://localhost:8080,http://localhost:3000
```

Comma-separated list of exact origins. Read via `@Value` in `WebConfig`. Add the real front-end origins per project.

---

## WebConfig

Implements `WebMvcConfigurer`. Two responsibilities: CORS and content negotiation.

```java
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Value("${cors.originPatterns:default}")
    private String corsOriginPatterns = "";

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        var allowedOrigins = corsOriginPatterns.split(",");
        registry.addMapping("/**")
                .allowedOrigins(allowedOrigins)
                .allowedMethods("*")
                .allowCredentials(true);
    }

    @Override
    public void configureContentNegotiation(ContentNegotiationConfigurer configurer) {
        configurer.favorParameter(false)
                .ignoreAcceptHeader(false)
                .useRegisteredExtensionsOnly(false)
                .defaultContentType(MediaType.APPLICATION_JSON)
                    .mediaType("json", MediaType.APPLICATION_JSON)
                    .mediaType("xml", MediaType.APPLICATION_XML)
                    .mediaType("yaml", MediaType.APPLICATION_YAML);
    }
}
```

Shown above with XML and YAML both registered, for reference. If the project is JSON-only, the method body is just:
```java
configurer.favorParameter(false)
        .ignoreAcceptHeader(false)
        .useRegisteredExtensionsOnly(false)
        .defaultContentType(MediaType.APPLICATION_JSON)
            .mediaType("json", MediaType.APPLICATION_JSON);
```
Register only the `.mediaType(...)` calls for the formats actually chosen.

**CORS rules:**
- `addMapping("/**")` — applies to all routes.
- `.allowedMethods("*")` — all HTTP methods allowed. Can be narrowed to `"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"` if needed.
- `.allowCredentials(true)` — required for cookie/credentialed requests from browser clients; it cannot be combined with a wildcard origin, which is why the origins are explicit. For wildcard subdomains use `allowedOriginPatterns(...)` instead of `allowedOrigins(...)`.
- Origins come from `cors.originPatterns` in `application.yml` — never hardcoded.
- A request from an origin that is not in the list is answered `403` with the body `Invalid CORS request`.

**CORS with Spring Security.** When the project uses Spring Security (see `authentication`), the security filter chain runs before MVC and rejects preflight requests unless CORS is enabled there too. Add `.cors(cors -> {})` (equivalent to `Customizer.withDefaults()`) to the `HttpSecurity` chain so it picks up the MVC CORS configuration above.

**Content negotiation rules:**
- `favorParameter(false)` — format not selected via URL param (e.g. `?format=json`).
- `ignoreAcceptHeader(false)` — format selected via `Accept` header.
- `defaultContentType(APPLICATION_JSON)` — fallback when no `Accept` header is sent.
- `json` is always registered. `xml`/`yaml` are registered only when the developer chose them in the question above.

---

## XML (Jackson 3, no JAXB on production DTOs)

Add `tools.jackson.dataformat:jackson-dataformat-xml` (see `maven-config`) and Spring Boot 4 auto-configures the XML message converter — nothing else in code. Jackson writes the XML from the class name and the property names, so **production DTOs carry no `@XmlRootElement`** and the project needs no JAXB dependency.

`@XmlRootElement` and the other `jakarta.xml.bind` annotations belong only on the **test mirror DTOs**: REST Assured serializes request bodies with JAXB when the content type is XML. A mirror DTO with a `LocalDate` field also needs an adapter, because JAXB cannot marshal `java.time` types by itself (without it, the request carries `<launchDate/>` and the API answers 500):
```java
public class LocalDateXmlAdapter extends XmlAdapter<String, LocalDate> {

    @Override
    public LocalDate unmarshal(String value) {
        return value == null ? null : LocalDate.parse(value);
    }

    @Override
    public String marshal(LocalDate value) {
        return value == null ? null : value.toString();
    }
}
```
JAXB reads properties through the public getters by default, so the adapter goes on the **getter**, not on the field:
```java
@XmlJavaTypeAdapter(LocalDateXmlAdapter.class)
public LocalDate getLaunchDate() {
    return launchDate;
}
```
See the testing skills for the full test-side setup.

---

## YAML (Jackson 3)

Only needed when the developer chose YAML support in the question above. Spring Boot 4 configures the JSON and XML message converters itself but **not** YAML, and the Boot 3 pattern (a custom `AbstractJackson2HttpMessageConverter` subclass around `new YAMLMapper()`) no longer exists in Jackson 3 / Spring 7. Without a YAML converter, `application/yaml` requests fail with 406.

Add `tools.jackson.dataformat:jackson-dataformat-yaml` (see `maven-config`) and register a `ServerHttpMessageConvertersCustomizer`, which plugs a Spring `JacksonYamlHttpMessageConverter` into Boot's converter list:

```java
@Configuration
public class JacksonConfig {

    @Bean
    ServerHttpMessageConvertersCustomizer yamlMessageConverterCustomizer() {
        return builder -> builder.withYamlConverter(
            new JacksonYamlHttpMessageConverter(YAMLMapper.builder()));
    }
}
```
Imports: `org.springframework.boot.http.converter.autoconfigure.ServerHttpMessageConvertersCustomizer`, `org.springframework.http.converter.yaml.JacksonYamlHttpMessageConverter`, `tools.jackson.dataformat.yaml.YAMLMapper`.

**With HATEOAS**, YAML lists repeat an empty `links: []` after each item's real `links:` — a duplicate key that SnakeYAML warns about and some parsers resolve to the empty list. A mix-in on `EntityModel` that omits empty links removes it:
```java
@Configuration
public class JacksonConfig {

    @Bean
    ServerHttpMessageConvertersCustomizer yamlMessageConverterCustomizer() {
        return builder -> builder.withYamlConverter(new JacksonYamlHttpMessageConverter(
            YAMLMapper.builder().addMixIn(EntityModel.class, EntityModelYamlMixin.class)));
    }

    private abstract static class EntityModelYamlMixin {

        @JsonInclude(JsonInclude.Include.NON_EMPTY)
        abstract Links getLinks();
    }
}
```
(`JsonInclude` is still `com.fasterxml.jackson.annotation.JsonInclude`; `EntityModel` and `Links` are `org.springframework.hateoas`.) JSON (HAL `_links`) and XML never had the duplicate.

---

## Controller — declaring the chosen media types

Every endpoint that serves data declares the project's chosen formats in `produces`. Endpoints that receive a body also declare them in `consumes`. JSON is always one of them; add `MediaType.APPLICATION_XML_VALUE`/`MediaType.APPLICATION_YAML_VALUE` only for the formats chosen in the question above.

Read — produces only (JSON only):
```java
@GetMapping(value = "/{id}", produces = {MediaType.APPLICATION_JSON_VALUE})
public PersonDTO findById(@PathVariable("id") Long id) { ... }
```

Read — produces only (JSON + XML + YAML, if all three were chosen):
```java
@GetMapping(
    value = "/{id}",
    produces = {
        MediaType.APPLICATION_JSON_VALUE,
        MediaType.APPLICATION_XML_VALUE,
        MediaType.APPLICATION_YAML_VALUE})
public PersonDTO findById(@PathVariable("id") Long id) { ... }
```

Write — consumes + produces (JSON + XML + YAML, if all three were chosen):
```java
@PostMapping(
    consumes = {
        MediaType.APPLICATION_JSON_VALUE,
        MediaType.APPLICATION_XML_VALUE,
        MediaType.APPLICATION_YAML_VALUE},
    produces = {
        MediaType.APPLICATION_JSON_VALUE,
        MediaType.APPLICATION_XML_VALUE,
        MediaType.APPLICATION_YAML_VALUE})
public PersonDTO create(@RequestBody PersonDTO person) { ... }
```

---

## DTO — HATEOAS collection relation

When the project uses HATEOAS (see `hateoas`), production DTOs use `@Relation` to set the HAL collection key used in `_embedded`. This is what determines the key name when `PagedResourcesAssembler` serializes the list.

```java
@Relation(collectionRelation = "books")
public class BookDTO extends RepresentationModel<BookDTO> implements Serializable { ... }
```

The collection relation name must match the `@JsonProperty` key in the `*EmbeddedDTO` wrapper used in JSON integration tests.

---

## The Jackson 3 wire format

Spring Boot 4 uses Jackson 3 defaults and the output differs from Boot 3 in ways clients can notice. Do not "fix" them with compatibility switches unless the developer must keep an existing contract:
- **Property order:** properties are written in alphabetical order (a record such as `ExceptionResponse` keeps its declared order). In a HATEOAS item, HAL `_links` therefore comes first, and XML/YAML `links` sits among the other fields.
- **Dates:** `java.util.Date` values end in `Z` (`2024-01-15T10:30:00.000Z`), not `+00:00`; `LocalDate` is `"2024-01-15"`.
- **YAML dates** are ISO strings, not epoch milliseconds.
- **XML nulls** are written as `<field xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:nil="true"/>` instead of `<field/>`.
- **Unknown properties are ignored** on input by default (Jackson 2 rejected them); enable `FAIL_ON_UNKNOWN_PROPERTIES` explicitly where rejecting is the intended behavior.
- **Imports:** `tools.jackson.core`, `tools.jackson.databind`, `tools.jackson.dataformat.*`; the annotations remain in `com.fasterxml.jackson.annotation`. Mappers are immutable and built with `JsonMapper.builder()...build()`.

---

## Key rules

- Ask which content types to support *before* writing `WebConfig`, controllers, or DTOs — JSON always; XML and/or YAML only when the developer asks for them. Never wire up XML/YAML support speculatively.
- `cors.originPatterns` always in `application.yml` — never hardcoded in `WebConfig`.
- With Spring Security, also enable `.cors(cors -> {})` in the filter chain.
- `allowedMethods("*")` is the default — narrow only when security requires it.
- `favorParameter(false)` always — format never selected via URL query param.
- `ignoreAcceptHeader(false)` always — format selected via `Accept` header.
- YAML needs the `ServerHttpMessageConvertersCustomizer` bean in `JacksonConfig` — otherwise YAML endpoints return 406. XML needs only the dependency.
- Every endpoint declares the project's chosen formats in `produces` (and `consumes` for write operations) — JSON always included.
- No `@XmlRootElement` on production DTOs; JAXB annotations only on test mirror DTOs (with `LocalDateXmlAdapter` for `LocalDate`).
- `@Relation(collectionRelation = "...")` on every DTO used in paged responses — must match the `@JsonProperty` key in the JSON wrapper.
