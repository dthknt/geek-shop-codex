---
name: pagination
description: The paged controller/service pattern (Pageable, PagedResourcesAssembler, PagedModel), Wrapper DTOs for JSON test deserialization, JAXB PagedModel classes for XML/YAML tests, pagination metadata and HAL link assertions in JSON, XML and YAML, and unit test mocking of PagedResourcesAssembler.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the base package layout and the code style conventions. It builds on [`../hateoas/SKILL.md`](../hateoas/SKILL.md) (`addHateoasLinks`, `@Relation`).

# Pagination — erudio style

Pagination via Spring Data `Pageable` + `PagedResourcesAssembler`. Paged endpoints return `PagedModel<EntityModel<DTO>>`. Integration tests always deserialize paged JSON responses via `Wrapper*DTO` + `*EmbeddedDTO`; XML/YAML use `PagedModel*` classes instead, only when those content types are in scope.

### Content types — ask before generating

This follows the same content-type decision as [`../web-config/SKILL.md`](../web-config/SKILL.md) — if it's already been settled for this project, apply that answer here instead of asking again. Otherwise, ask: **"Should paginated endpoints support XML/YAML in addition to JSON, or just JSON?"** JSON is always generated; the `PagedModel*` XML/YAML wrapper classes and their integration tests further below are added only when XML and/or YAML were chosen — don't generate them speculatively.

---

## Controller — paged endpoint

Standard query params: `page` (0-based), `size` (default 12), `direction` (`asc`/`desc`). Sort field hardcoded per endpoint — not exposed as a query param. Constraints on `size` (`@Max`) belong in `bean-validation`.

```java
@GetMapping(produces = {
        MediaType.APPLICATION_JSON_VALUE,
        MediaType.APPLICATION_XML_VALUE,
        MediaType.APPLICATION_YAML_VALUE})
public ResponseEntity<PagedModel<EntityModel<PersonDTO>>> findAll(
        @RequestParam(value = "page",      defaultValue = "0")   Integer page,
        @RequestParam(value = "size",      defaultValue = "12")  Integer size,
        @RequestParam(value = "direction", defaultValue = "asc") String direction) {

    var sortDirection = "desc".equalsIgnoreCase(direction)
            ? Sort.Direction.DESC : Sort.Direction.ASC;

    Pageable pageable = PageRequest.of(page, size, Sort.by(sortDirection, "firstName"));
    return ResponseEntity.ok(service.findAll(pageable));
}
```
The `produces` above assumes JSON + XML + YAML were all chosen — use only `MediaType.APPLICATION_JSON_VALUE` if the project is JSON-only.

Search with an additional parameter — same pagination pattern, and the path names the repository method it calls:
```java
@GetMapping(value = "/findPeopleByName/{firstName}", produces = {...})
public ResponseEntity<PagedModel<EntityModel<PersonDTO>>> findByName(
        @PathVariable("firstName") String firstName,
        @RequestParam(value = "page",      defaultValue = "0")   Integer page,
        @RequestParam(value = "size",      defaultValue = "12")  Integer size,
        @RequestParam(value = "direction", defaultValue = "asc") String direction) {

    var sortDirection = "desc".equalsIgnoreCase(direction)
            ? Sort.Direction.DESC : Sort.Direction.ASC;

    Pageable pageable = PageRequest.of(page, size, Sort.by(sortDirection, "firstName"));
    return ResponseEntity.ok(service.findByName(firstName, pageable));
}
```

---

## Service — paged response

`PagedResourcesAssembler<DTO>` injected via `@Autowired`. `buildPagedModel()` is always a private method — never inlined.

```java
@Service
public class PersonService {

    private static final Logger logger = LoggerFactory.getLogger(PersonService.class);

    @Autowired
    private PagedResourcesAssembler<PersonDTO> assembler;

    @Autowired
    private PersonRepository repository;

    public PagedModel<EntityModel<PersonDTO>> findAll(Pageable pageable) {
        logger.info("Finding all People!");
        var people = repository.findAll(pageable);
        return buildPagedModel(pageable, people);
    }

    public PagedModel<EntityModel<PersonDTO>> findByName(String firstName, Pageable pageable) {
        logger.info("Finding People by name!");
        var people = repository.findPeopleByName(firstName, pageable);
        return buildPagedModel(pageable, people);
    }

    private PagedModel<EntityModel<PersonDTO>> buildPagedModel(
            Pageable pageable, Page<Person> people) {

        var peopleWithLinks = people.map(person -> {
            var dto = parseObject(person, PersonDTO.class);
            addHateoasLinks(dto);
            return dto;
        });

        Link findAllLink = linkTo(methodOn(PersonController.class)
                .findAll(
                    pageable.getPageNumber(),
                    pageable.getPageSize(),
                    directionOf(pageable)))
            .withSelfRel();

        return assembler.toModel(peopleWithLinks, findAllLink);
    }

    private String directionOf(Pageable pageable) {
        return pageable.getSort().stream().findFirst()
            .map(order -> order.getDirection().name().toLowerCase())
            .orElse("asc");
    }
}
```
The self link's `direction` is `asc`/`desc`, the values the endpoint accepts — not the raw `Sort` text.

---

## DTO — `@Relation` annotation

Required on every DTO used in paged responses. Sets the HAL `_embedded` key name. No `@XmlRootElement` on production DTOs.

```java
@Relation(collectionRelation = "people")
public class PersonDTO extends RepresentationModel<PersonDTO> implements Serializable { ... }

@Relation(collectionRelation = "books")
public class BookDTO extends RepresentationModel<BookDTO> implements Serializable { ... }
```

---

## Integration test deserialization wrappers

Two separate wrapper structures: one for JSON (always generated), one for XML and YAML (only when chosen — see the question above). Both live in `integrationtests/dto/wrappers/`.

### JSON wrappers

HAL JSON paged responses have the shape:
```json
{
  "_embedded": { "people": [...] },
  "_links": { ... },
  "page": { "size": 12, "totalElements": 100, "totalPages": 9, "number": 0 }
}
```

Two classes needed: `Wrapper*DTO` (top level) and `*EmbeddedDTO` (holds the list). `@JsonProperty` is still `com.fasterxml.jackson.annotation.JsonProperty` on Jackson 3.

```java
public class WrapperPersonDTO implements Serializable {

    private static final long serialVersionUID = 1L;

    @JsonProperty("_embedded")
    private PersonEmbeddedDTO embedded;

    public WrapperPersonDTO() {}

    public PersonEmbeddedDTO getEmbedded() {
        return embedded;
    }

    public void setEmbedded(PersonEmbeddedDTO embedded) {
        this.embedded = embedded;
    }
}
```
```java
public class PersonEmbeddedDTO implements Serializable {

    private static final long serialVersionUID = 1L;

    @JsonProperty("people")
    private List<PersonDTO> people;

    public PersonEmbeddedDTO() {}

    public List<PersonDTO> getPeople() {
        return people;
    }

    public void setPeople(List<PersonDTO> people) {
        this.people = people;
    }
}
```
The `@JsonProperty("people")` key must match `@Relation(collectionRelation = "people")`.

Usage in test (the mapper is a Jackson 3 `JsonMapper` built with `FAIL_ON_UNKNOWN_PROPERTIES` disabled — see `code-style`; `readValue` throws the unchecked `JacksonException`):
```java
var content = given(specification)
        .accept(MediaType.APPLICATION_JSON_VALUE)
        .queryParams("page", 3, "size", 12, "direction", "asc")
        .when()
        .get()
        .then()
        .statusCode(200)
        .extract()
        .body()
        .asString();

WrapperPersonDTO wrapper = objectMapper.readValue(content, WrapperPersonDTO.class);
var people = wrapper.getEmbedded().getPeople();
```

### XML and YAML wrappers (only if chosen)

XML and YAML paged responses have no `_embedded`: the items are a `content` list next to `links` and `page`. Deserialize them with a `PagedModel*` class. It uses **JAXB** annotations (test scope, `jakarta.xml.bind`): REST Assured reads XML with JAXB, and the same class works for YAML through the YAML mapper.

```java
@XmlRootElement
public class PagedModelPerson implements Serializable {

    private static final long serialVersionUID = 1L;

    @XmlElement(name = "content")
    public List<PersonDTO> content;

    public PagedModelPerson() {}

    public List<PersonDTO> getContent() {
        return content;
    }

    public void setContent(List<PersonDTO> content) {
        this.content = content;
    }
}
```
(The Jackson XML annotations `@JacksonXmlRootElement`/`@JacksonXmlProperty` are not used here.)

Usage in an XML test:
```java
var content = given(specification)
        .accept(MediaType.APPLICATION_XML_VALUE)
        .queryParams("page", 3, "size", 12, "direction", "asc")
        .when()
        .get()
        .then()
        .statusCode(200)
        .extract()
        .body()
        .asString();

PagedModelPerson wrapper = xmlMapper.readValue(content, PagedModelPerson.class);
List<PersonDTO> people = wrapper.getContent();
```

Usage in a YAML test (`objectMapper` is the project's REST Assured `ObjectMapper` wrapper around a Jackson 3 `YAMLMapper` — see `integration-testing`):
```java
var response = given(specification)
        .accept(MediaType.APPLICATION_YAML_VALUE)
        .queryParams("page", 3, "size", 12, "direction", "asc")
        .when()
        .get()
        .then()
        .statusCode(200)
        .extract()
        .body()
        .as(PagedModelPerson.class, objectMapper);

List<PersonDTO> people = response.getContent();
```

---

## Asserting pagination metadata in integration tests

Page 3, size 12 is the canonical request in the tests. `assertTrue` takes the condition first and the message last (JUnit 5); use Hamcrest's `assertThat(reason, actual, matcher)` for the rest.

### JSON — via `jsonPath()`
```java
Map<String, Object> pageAttributes = response.jsonPath().getMap("page");
assertThat(pageAttributes.get("size"),   is(12));
assertThat(pageAttributes.get("number"), is(3));
assertTrue((Integer) pageAttributes.get("totalElements") > 0, "totalElements should be > 0");
assertTrue((Integer) pageAttributes.get("totalPages") > 0,    "totalPages should be > 0");
```

### JSON — page navigation links via `jsonPath()`
```java
Map<String, Object> pageLinks = response.jsonPath().getMap("_links");
assertThat("Page link 'self' is missing",  pageLinks, hasKey("self"));
assertThat("Page link 'first' is missing", pageLinks, hasKey("first"));
assertThat("Page link 'prev' is missing",  pageLinks, hasKey("prev"));
assertThat("Page link 'next' is missing",  pageLinks, hasKey("next"));
assertThat("Page link 'last' is missing",  pageLinks, hasKey("last"));
```

### JSON — item links
Every item under `_embedded` carries a `_links` **map**; assert each link has an `href` matching the API and a `type`:
```java
for (Map<String, Object> person : people) {
    Map<String, Map<String, String>> links = (Map<String, Map<String, String>>) person.get("_links");
    links.forEach((rel, link) -> {
        assertThat("Link " + rel + " has no href", link, hasKey("href"));
        assertThat("Link " + rel + " has no type", link, hasKey("type"));
        assertThat(link.get("href"), matchesPattern("https?://.+/api/person/v1.*"));
    });
}
```
The full set: item links (`self`, `findAll`, `findByName`, `create`, `massCreation`, `update`, `disable`, `delete`, `exportPage` — whatever `addHateoasLinks` adds) and page links (`self`, `first`, `prev`, `next`, `last`; `prev` is absent on the first page and `next` on the last).

### XML — via `XmlPath`
```java
String xml = response.getBody().asString();
XmlPath xmlPath = new XmlPath(xml);

String size          = xmlPath.getString("PagedModel.page.size");
String totalElements = xmlPath.getString("PagedModel.page.totalElements");
String totalPages    = xmlPath.getString("PagedModel.page.totalPages");
String number        = xmlPath.getString("PagedModel.page.number");

assertThat(Integer.parseInt(size),   is(12));
assertThat(Integer.parseInt(number), is(3));
assertTrue(Integer.parseInt(totalElements) > 0, "totalElements should be > 0");
assertTrue(Integer.parseInt(totalPages) > 0,    "totalPages should be > 0");
```
Item links in XML are a **list**: `PagedModel.content.content.links.href` (every item's hrefs) and page links `PagedModel.links.href`; each `links` element has `rel`, `href` and `type` children.

### YAML — via SnakeYAML
Parse the body with `new Yaml().load(yaml)` (SnakeYAML, available through Spring Boot) and assert on the maps. Item links are a **list of maps** with `rel`, `href`, `type`; page metadata is under `page`; page links are the top-level `links` list:
```java
Map<String, Object> parsedYaml = new Yaml().load(response.getBody().asString());

List<Map<String, Object>> content = (List<Map<String, Object>>) parsedYaml.get("content");
for (Map<String, Object> person : content) {
    List<Map<String, String>> links = (List<Map<String, String>>) person.get("links");
    for (Map<String, String> link : links) {
        assertThat("link rel is missing", link, hasKey("rel"));
        assertThat("link href is missing", link, hasKey("href"));
        assertThat("link type is missing", link, hasKey("type"));
        assertThat(link.get("href"), matchesPattern("https?://.+/api/person/v1.*"));
    }
}

Map<String, Object> page = (Map<String, Object>) parsedYaml.get("page");
assertThat(page.get("number"), is(3));
assertThat(page.get("size"), is(12));
assertTrue(Integer.parseInt(page.get("totalElements").toString()) > 0, "totalElements should be > 0");
assertTrue(Integer.parseInt(page.get("totalPages").toString()) > 0, "totalPages should be > 0");

List<Map<String, String>> pageLinks = (List<Map<String, String>>) parsedYaml.get("links");
```
The `content` items must not repeat an empty `links: []` — that is the `EntityModel` mix-in in `web-config`.

Export endpoints compare against the listing: an export of page 3/size 12 must contain the same rows, in the same order, as `GET` of that page.

---

## Unit test — mocking PagedResourcesAssembler

```java
@Mock
PagedResourcesAssembler<PersonDTO> assembler;

@Test
void findAll() {
    List<Person> mockEntityList = input.mockEntityList();
    Page<Person> mockPage = new PageImpl<>(mockEntityList);
    when(repository.findAll(any(Pageable.class))).thenReturn(mockPage);

    List<EntityModel<PersonDTO>> entityModels = input.mockDTOList().stream()
            .map(EntityModel::of)
            .toList();

    PagedModel.PageMetadata pageMetadata = new PagedModel.PageMetadata(
            mockPage.getSize(),
            mockPage.getNumber(),
            mockPage.getTotalElements(),
            mockPage.getTotalPages());

    PagedModel<EntityModel<PersonDTO>> mockPagedModel =
            PagedModel.of(entityModels, pageMetadata);

    when(assembler.toModel(any(Page.class), any(Link.class))).thenReturn(mockPagedModel);

    PagedModel<EntityModel<PersonDTO>> result = service.findAll(PageRequest.of(0, 14));

    List<PersonDTO> people = result.getContent().stream()
            .map(EntityModel::getContent)
            .toList();

    assertNotNull(people);
    assertEquals(14, people.size());

    validateIndividualPerson(people.get(1), 1);
    validateIndividualPerson(people.get(4), 4);
}
```

Extract item validation to a `private static void validateIndividual*(DTO dto, int i)` method — avoids repeating assertions across `findAll`, `findByName` etc.

---

## Key rules

- Ask (or check what `web-config` already decided) whether XML/YAML are in scope before generating anything beyond the JSON path — never generate `PagedModel*` wrapper classes or XML/YAML pagination tests speculatively.
- Query params always: `page` (default `"0"`), `size` (default `"12"`), `direction` (default `"asc"`).
- Sort field is hardcoded per endpoint — not a query param.
- `Sort.Direction` resolved from `direction` string: `"desc".equalsIgnoreCase(direction)` — all other values treated as `ASC`.
- `PagedResourcesAssembler<DTO>` injected via `@Autowired` in the service.
- `buildPagedModel()` always private in the service — never inlined; the self link's `direction` is `asc`/`desc`.
- `@Relation(collectionRelation = "...")` required on every DTO used in paged responses.
- JSON tests use `Wrapper*DTO` + `*EmbeddedDTO` — two classes per entity.
- XML/YAML tests (only if chosen) use a JAXB `PagedModel*` class — one class per entity, `@XmlRootElement` + `@XmlElement(name = "content")`.
- `@JsonProperty("_embedded")` in the wrapper must match the HAL key; `@JsonProperty("people")` in the embedded class must match `@Relation(collectionRelation = "people")`.
- JSON item links are a `_links` map; XML/YAML item links are a `links` list of `{rel, href, type}`.
- `assertTrue(condition, message)` — condition first (JUnit 5).
- Unit tests: mock assembler with `@Mock`, stub `assembler.toModel(any(Page.class), any(Link.class))`.
- Extract item assertions to a `validateIndividual*()` static helper to avoid duplication.
