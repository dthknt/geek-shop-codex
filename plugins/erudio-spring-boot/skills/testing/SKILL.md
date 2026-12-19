---
name: testing
description: Unit tests for Spring Boot 4 / JUnit 6 / Mockito — services with @InjectMocks, mock data builders, the Dozer/ObjectMapper wrapper, fluent builders with RETURNS_SELF, ReflectionTestUtils for field injection, @TempDir, @Nested and @ParameterizedTest, and what is deliberately not unit-tested.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the base package layout and the code style conventions. Tests that start the application and a database live in [`../integration-testing/SKILL.md`](../integration-testing/SKILL.md).

# Unit Testing — erudio style

Fast tests with **no Spring context**: JUnit 6 + Mockito, `@ExtendWith(MockitoExtension.class)` only — never `@SpringBootTest` in a unit test. JUnit 6 is bundled by Spring Boot 4's `spring-boot-starter-test` (Java 17+ floor). The Jupiter API the tests use is unchanged from JUnit 5: package `org.junit.jupiter.api.*`, `@Test`, `@BeforeEach`, `@ExtendWith`, `Assertions`, `@TestMethodOrder`. Old JUnit 4 leftovers (`org.junit.Assert`, `junit.framework.TestCase`) do not exist any more — `assertTrue(condition, message)` takes the condition **first**.

Mockito runs as a `-javaagent` configured in the surefire `argLine` (see `maven-config`); without it JDK 21+ prints a self-attach warning on every run.

---

## Structure

```
src/test/java/br/com/erudio/
└── unittests/
    ├── services/
    │   └── BookServicesTest.java
    ├── mapper/
    │   ├── ObjectMapperTests.java
    │   └── mocks/
    │       └── MockBook.java
    ├── mail/                       # when the project sends e-mail — see email
    └── file/                       # exporters/importers/factories — see file-import-export
```

---

## Mock data builders

One small class per entity builds entities and DTOs with predictable values, so tests assert on data they know:

```java
public class MockBook {

    public Book mockEntity(Integer number) {
        Book book = new Book();
        book.setId(number.longValue());
        book.setAuthor("Some Author" + number);
        book.setLaunchDate(LocalDate.now());
        book.setPrice(25D);
        book.setTitle("Some Title" + number);
        return book;
    }

    public BookDTO mockDTO(Integer number) {
        BookDTO book = new BookDTO();
        book.setId(number.longValue());
        book.setAuthor("Some Author" + number);
        book.setLaunchDate(LocalDate.now());
        book.setPrice(25D);
        book.setTitle("Some Title" + number);
        return book;
    }

    public List<Book> mockEntityList() {
        List<Book> books = new ArrayList<>();
        for (int i = 0; i < 14; i++) {
            books.add(mockEntity(i));
        }
        return books;
    }
}
```
Dates without a time part are `LocalDate`, exactly like the entity and the DTO.

---

## Service unit test

`@InjectMocks` on the service (it works with field injection as well as constructor injection), `@Mock` on every dependency. Cover: the happy path of each operation, `ResourceNotFoundException` when the entity is missing, `RequiredObjectIsNullException` on null input.

```java
@ExtendWith(MockitoExtension.class)
class BookServicesTest {

    private MockBook input;

    @InjectMocks
    private BookService service;

    @Mock
    private BookRepository repository;

    @BeforeEach
    void setUp() {
        input = new MockBook();
    }

    @Test
    void findById() {
        Book book = input.mockEntity(1);
        when(repository.findById(1L)).thenReturn(Optional.of(book));

        var result = service.findById(1L);

        assertNotNull(result);
        assertEquals(1L, result.getId());
        assertEquals("Some Author1", result.getAuthor());
        assertEquals("Some Title1", result.getTitle());
        assertEquals(25D, result.getPrice());
    }

    @Test
    void create() {
        Book book = input.mockEntity(1);
        when(repository.save(any(Book.class))).thenReturn(book);

        var result = service.create(input.mockDTO(1));

        assertNotNull(result);
        assertEquals("Some Title1", result.getTitle());
        verify(repository, times(1)).save(any(Book.class));
    }

    @Test
    void update() {
        Book book = input.mockEntity(1);
        when(repository.findById(1L)).thenReturn(Optional.of(book));
        when(repository.save(any(Book.class))).thenReturn(book);

        var dto = input.mockDTO(1);
        dto.setTitle("Updated");
        var result = service.update(dto);

        assertEquals("Updated", result.getTitle());
    }

    @Test
    void delete() {
        Book book = input.mockEntity(1);
        when(repository.findById(1L)).thenReturn(Optional.of(book));

        assertDoesNotThrow(() -> service.delete(1L));
        verify(repository, times(1)).delete(book);
    }

    @Test
    void findByIdThrowsWhenTheBookDoesNotExist() {
        when(repository.findById(anyLong())).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> service.findById(99L));
    }

    @Test
    void createThrowsOnNullInput() {
        assertThrows(RequiredObjectIsNullException.class, () -> service.create(null));
    }

    @Test
    void updateThrowsOnNullInput() {
        assertThrows(RequiredObjectIsNullException.class, () -> service.update(null));
    }
}
```
- Only `MockitoExtension` initializes the mocks — do not also call `MockitoAnnotations.openMocks(this)`.
- Services that add HATEOAS links are also asserted on their links (see `hateoas`), and paged methods mock `PagedResourcesAssembler` (see `pagination`).
- Under strict stubs, Mockito fails a test that stubs something it never uses (`UnnecessaryStubbingException`); stub only what the test needs, or use `lenient()` for setup shared across tests.

---

## Mapper test

The entity ↔ DTO wrapper deserves a few direct tests, since every service relies on it:

```java
class ObjectMapperTests {

    private final MockBook input = new MockBook();

    @Test
    void parseEntityToDTO() {
        BookDTO output = ObjectMapper.parseObject(input.mockEntity(1), BookDTO.class);

        assertEquals(1L, output.getId());
        assertEquals("Some Title1", output.getTitle());
        assertEquals(LocalDate.now(), output.getLaunchDate());
    }

    @Test
    void parseEntityListToDTOList() {
        List<BookDTO> output = ObjectMapper.parseListObjects(input.mockEntityList(), BookDTO.class);

        assertEquals(14, output.size());
        assertEquals("Some Title7", output.get(7).getTitle());
    }

    @Test
    void parseDTOToEntity() {
        Book output = ObjectMapper.parseObject(input.mockDTO(1), Book.class);

        assertEquals(1L, output.getId());
        assertEquals("Some Author1", output.getAuthor());
    }
}
```
(`ObjectMapper` here is the project's `mapper.ObjectMapper` Dozer wrapper, not Jackson's. With the MapStruct preference, test the generated mapper the same way.)

---

## Other unit-test idioms

- **Fluent builders** (`EmailSender`, builders that return `this`): `mock(EmailSender.class, RETURNS_SELF)` makes every chained call return the mock, so the code under test can chain without stubbing each step.
- **Field injection the mocks cannot reach** (a factory that looks up beans through an `ApplicationContext`): set it explicitly with `ReflectionTestUtils.setField(factory, "context", applicationContext)`. The field name is part of the test, so renaming the field breaks the test.
- **File I/O:** `@TempDir Path tempDir` gives an isolated directory that JUnit deletes; use `MockMultipartFile` for uploads.
- **Argument checks:** `ArgumentCaptor<T>` when the assertion is about what was passed to a collaborator.
- **Many inputs, one behavior:** `@ParameterizedTest` with `@ValueSource`/`@CsvSource`; group related cases with `@Nested` classes.
- **Thread-safety of a shared cache:** run the call from an `ExecutorService` in the test and assert every result is valid.
- **Test doubles for time or randomness:** inject a `Clock` instead of calling `LocalDate.now()` inside the class under test when the test must pin the date.

---

## What is deliberately not unit-tested

- **Controllers.** No `@WebMvcTest`/`MockMvc` slice tests: a controller is thin, and its status codes, media types, security and error bodies are covered by the integration tests, which run the real filters and handlers (see `integration-testing`).
- **The global exception handler** — same reason: verify it through real requests (the `404`/`400` responses of the CRUD tests, invalid-token tests).
- **Standard Spring Data methods** (`findById`, `save`, `delete`). Only custom `@Query` methods get a repository test, on a real database (see `spring-data-jpa`).

---

## Key rules

- Unit tests: `@ExtendWith(MockitoExtension.class)` only — no Spring context, no database, no network.
- `@InjectMocks` on the class under test, `@Mock` on its dependencies.
- Use the mock builders (`MockBook`…) for predictable data; dates are `LocalDate`.
- Assert links with `assertTrue(stream.anyMatch(...))`, never `assertNotNull(stream.anyMatch(...))` (a `boolean` is never null).
- `assertTrue(condition, message)` — condition first.
- No controller slice tests; controllers and the exception handler are covered by integration tests.
- Repository tests only for custom `@Query` methods, against a real database.
- Never use `application.properties` — always `application.yml`.
