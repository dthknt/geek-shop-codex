---
name: hateoas
description: Spring HATEOAS 3 on Spring Boot 4 — RepresentationModel DTOs with @Relation, the addHateoasLinks() pattern in the service layer, PagedResourcesAssembler, controller return types, how links look in JSON (HAL), XML and YAML, and unit test assertions for links.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the base package layout and the code style conventions.

# HATEOAS — erudio style

Links added in the **service layer only** — never in the controller. Every DTO that returns from a service method carries its full set of links. DTOs extend `RepresentationModel<T>`. Paged responses use `PagedResourcesAssembler` injected into the service.

---

## Dependency

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-hateoas</artifactId>
</dependency>
```
Spring Boot 4 splits auto-configuration into modules: the bare `spring-hateoas` library no longer configures itself, so use the starter (no version — see `maven-config`).

---

## DTO setup

Extend `RepresentationModel<T>` and declare `@Relation(collectionRelation = "...")`: it sets the key under which a list of these DTOs is written inside `_embedded` (`_embedded.people`). No `@XmlRootElement` — Jackson 3 writes XML without JAXB (see [`../web-config/SKILL.md`](../web-config/SKILL.md)).

```java
@Relation(collectionRelation = "people")
public class PersonDTO extends RepresentationModel<PersonDTO> implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long id;
    private String firstName;

    // other fields, getters, setters, equals, hashCode
}
```
The collection relation must match the `@JsonProperty` key of the `*EmbeddedDTO` wrapper used in the JSON integration tests.

---

## Single entity links — `addHateoasLinks()`

Private method in the service. Called after every operation that returns a DTO: `findById`, `create`, `update`, `disablePerson`. Each link declares both `.withRel(name)` and `.withType(httpMethod)`. The self link uses `.withSelfRel()`.

```java
private void addHateoasLinks(PersonDTO dto) {
    dto.add(linkTo(methodOn(PersonController.class)
        .findAll(1, 12, "asc"))
        .withRel("findAll").withType("GET"));

    dto.add(linkTo(methodOn(PersonController.class)
        .findByName("", 1, 12, "asc"))
        .withRel("findByName").withType("GET"));

    dto.add(linkTo(methodOn(PersonController.class)
        .findById(dto.getId()))
        .withSelfRel().withType("GET"));

    dto.add(linkTo(methodOn(PersonController.class)
        .create(dto))
        .withRel("create").withType("POST"));

    dto.add(linkTo(methodOn(PersonController.class))
        .slash("massCreation")
        .withRel("massCreation").withType("POST"));

    dto.add(linkTo(methodOn(PersonController.class)
        .update(dto))
        .withRel("update").withType("PUT"));

    dto.add(linkTo(methodOn(PersonController.class)
        .disablePerson(dto.getId()))
        .withRel("disable").withType("PATCH"));

    dto.add(linkTo(methodOn(PersonController.class)
        .delete(dto.getId()))
        .withRel("delete").withType("DELETE"));

    dto.add(linkTo(methodOn(PersonController.class)
        .exportPage(1, 12, "asc", null))
        .withRel("exportPage").withType("GET").withTitle("Export People"));
}
```
Endpoints that do not map cleanly to `methodOn()` (multipart uploads) use `.slash("endpoint")`; descriptive export/action links use `.withTitle(...)`.

`methodOn(Controller.class)` builds a proxy of the controller and of the return types of the methods you call on it, so controllers and the DTOs they return must be non-final classes (the default in Java). Adding, renaming or re-parameterising a controller method means updating these links too.

**Static import:**
```java
import static org.springframework.hateoas.server.mvc.WebMvcLinkBuilder.linkTo;
import static org.springframework.hateoas.server.mvc.WebMvcLinkBuilder.methodOn;
```

---

## Paged response — `PagedResourcesAssembler`

Injected into the service as a field. Used to convert `Page<DTO>` into `PagedModel<EntityModel<DTO>>` with pagination metadata and a self link pointing to the current page.

```java
@Service
public class PersonService {

    @Autowired
    private PagedResourcesAssembler<PersonDTO> assembler;

    public PagedModel<EntityModel<PersonDTO>> findAll(Pageable pageable) {
        var people = repository.findAll(pageable);
        return buildPagedModel(pageable, people);
    }

    public PagedModel<EntityModel<PersonDTO>> findByName(String firstName, Pageable pageable) {
        var people = repository.findPeopleByName(firstName, pageable);
        return buildPagedModel(pageable, people);
    }

    private PagedModel<EntityModel<PersonDTO>> buildPagedModel(Pageable pageable, Page<Person> people) {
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
The `direction` request parameter is `asc`/`desc`; passing `String.valueOf(pageable.getSort())` would put text such as `firstName: ASC` into the self link.

---

## Controller return types

Single entity operations return the DTO directly — links are already embedded. Paged operations return `ResponseEntity<PagedModel<EntityModel<DTO>>>`.

Single entity — the DTO carries its links:
```java
@GetMapping(value = "/{id}", produces = {...})
public PersonDTO findById(@PathVariable("id") Long id) {
    return service.findById(id);
}
```

Paged — wraps `PagedModel`:
```java
@GetMapping(produces = {...})
public ResponseEntity<PagedModel<EntityModel<PersonDTO>>> findAll(
        @RequestParam(value = "page", defaultValue = "0") Integer page,
        @RequestParam(value = "size", defaultValue = "12") Integer size,
        @RequestParam(value = "direction", defaultValue = "asc") String direction) {

    var sortDirection = "desc".equalsIgnoreCase(direction)
        ? Sort.Direction.DESC : Sort.Direction.ASC;
    Pageable pageable = PageRequest.of(page, size, Sort.by(sortDirection, "firstName"));
    return ResponseEntity.ok(service.findAll(pageable));
}
```

---

## How the links look on the wire

The same `links` in the model are written differently per media type (Jackson 3 defaults; properties in alphabetical order, so `_links` comes first in HAL):

| Media type | Item links | Page links |
|---|---|---|
| **JSON** (HAL) | `"_links": { "self": { "href": "...", "type": "GET" }, "create": {...} }` — a **map** keyed by `rel` | `_links` at the top (`self`, `first`, `prev`, `next`, `last`), items under `_embedded.<collectionRelation>`, `page` object |
| **XML** | `<links><rel>self</rel><href>...</href><type>GET</type></links>` repeated — a **list** of link objects | `PagedModel` root with `content` and `links`, `page` |
| **YAML** | `links:` — a **list** of `{rel, href, type}` | same shape as XML |

- A list that is **not** a `PagedModel` (for example a bulk-creation endpoint returning `List<PersonDTO>`) has no HAL wrapper: every item carries its links in a plain `links` array, in every media type.
- YAML lists of `EntityModel` used to repeat an empty `links: []` (a duplicate key) after each item's real `links:` — the mix-in in `web-config` removes it.

---

## Unit test — asserting links

Links verified by `rel`, `href` suffix, and `type`. Never assert the full URL — only the suffix. Wrap the `anyMatch` in `assertTrue` — `assertNotNull(stream.anyMatch(...))` is always true (a `boolean` is never null) and checks nothing.

```java
@Test
void findById() {
    when(repository.findById(1L)).thenReturn(Optional.of(input.mockEntity(1)));

    var result = service.findById(1L);

    assertNotNull(result.getLinks());

    assertTrue(result.getLinks().stream().anyMatch(link ->
        link.getRel().value().equals("self")
        && link.getHref().endsWith("/api/person/v1/1")
        && link.getType().equals("GET")));

    assertTrue(result.getLinks().stream().anyMatch(link ->
        link.getRel().value().equals("findAll")
        && link.getHref().endsWith("/api/person/v1")
        && link.getType().equals("GET")));

    assertTrue(result.getLinks().stream().anyMatch(link ->
        link.getRel().value().equals("create")
        && link.getHref().endsWith("/api/person/v1")
        && link.getType().equals("POST")));

    assertTrue(result.getLinks().stream().anyMatch(link ->
        link.getRel().value().equals("update")
        && link.getHref().endsWith("/api/person/v1")
        && link.getType().equals("PUT")));

    assertTrue(result.getLinks().stream().anyMatch(link ->
        link.getRel().value().equals("delete")
        && link.getHref().endsWith("/api/person/v1/1")
        && link.getType().equals("DELETE")));
}
```

Unit test — mocking `PagedResourcesAssembler` for `findAll`:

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

    PagedModel.PageMetadata metadata = new PagedModel.PageMetadata(
        mockPage.getSize(), mockPage.getNumber(),
        mockPage.getTotalElements(), mockPage.getTotalPages());

    PagedModel<EntityModel<PersonDTO>> mockPagedModel =
        PagedModel.of(entityModels, metadata);

    when(assembler.toModel(any(Page.class), any(Link.class))).thenReturn(mockPagedModel);

    PagedModel<EntityModel<PersonDTO>> result = service.findAll(PageRequest.of(0, 14));

    List<PersonDTO> people = result.getContent().stream()
        .map(EntityModel::getContent)
        .toList();

    assertNotNull(people);
    assertEquals(14, people.size());
}
```

Integration tests assert the same links on the wire, per media type (see `pagination` and `integration-testing`): each link key exists, its `href` matches `https?://.+/api/person/v1.*`, and its `type` is not null.

---

## Key rules

- `spring-boot-starter-hateoas` — not the bare `spring-hateoas`.
- Links always added in the **service** via `addHateoasLinks()` — never in the controller.
- Every link declares `.withType(httpMethod)` — `"GET"`, `"POST"`, `"PUT"`, `"PATCH"`, `"DELETE"`.
- Self link uses `.withSelfRel()` — all others use `.withRel("name")`.
- `@Relation(collectionRelation = "...")` on every DTO used in paged responses; no `@XmlRootElement`.
- Use `.slash("endpoint")` when `methodOn()` doesn't resolve cleanly (e.g. `MultipartFile` endpoints).
- Use `.withTitle("...")` for descriptive export or action links.
- `PagedResourcesAssembler<DTO>` injected with `@Autowired` — one per service that has paged endpoints.
- `buildPagedModel()` is always a private method in the service — not inlined; the self link's `direction` is `asc`/`desc`, not the raw `Sort` text.
- In unit tests: assert links by `rel`, `href` suffix, and `type` — with `assertTrue(...anyMatch(...))`.
- In unit tests: mock `PagedResourcesAssembler` with `@Mock` and stub `assembler.toModel(any(Page.class), any(Link.class))`.
