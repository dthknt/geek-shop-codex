---
name: flyway-migrations
description: Flyway migrations on Spring Boot 4 — dependencies (spring-boot-starter-flyway + database module), migration file naming (V{N}__{Description}.sql), MySQL DDL/DML patterns and data types (bigint, bit(1), no integer display widths), the SQL differences for MySQL, MariaDB, PostgreSQL, SQL Server and Oracle, non-deterministic seed data, and migration sequencing rules.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences (database), the base package layout and the code style conventions.

# Flyway Migrations — erudio style

Schema is owned exclusively by Flyway — Hibernate never touches DDL (`ddl-auto: none`). Migration files are plain SQL, no Java-based migrations. The examples use MySQL (the database chosen by default in Step 0 of `code-organization`); see "The five supported databases" below when the developer chose another one.

---

## Dependencies (Spring Boot 4)

Boot 4 split auto-configuration into modules: `flyway-core` on its own **no longer runs migrations at startup**. Use the starter plus the database module (versions come from the Boot BOM — see `maven-config`):
```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-flyway</artifactId>
</dependency>
<dependency>
    <groupId>org.flywaydb</groupId>
    <artifactId>flyway-mysql</artifactId>
</dependency>
```
No `spring.flyway.*` configuration is needed for the default location `classpath:db/migration`; Flyway runs when the application starts, against the configured datasource.

---

## File location and naming

```
src/main/resources/db/migration/
├── V1__Create_Table_Person.sql
├── V2__Populate_Table_Person.sql
├── V3__Create_Table_Books.sql
├── V4__Insert_Data_In_Books.sql
├── V5__Alter_Table_Person.sql
...
```

**Naming pattern:** `V{version}__{Description_With_Underscores}.sql`
- Two underscores between version number and description.
- Description uses `Title_Case_With_Underscores`.
- Operation type always leads the description: `Create_Table_`, `Alter_Table_`, `Insert_Data_In_`, `Populate_`, `Add_Column_`, `Drop_Column_`.
- Version numbers are sequential integers — never reuse, never edit an applied migration.

---

## MySQL DDL patterns

**No integer display widths.** Write `bigint` and `int`, never `bigint(20)` or `int(10)`: MySQL 8+ deprecates display widths and logs warning `1681 Integer display width is deprecated` on every run. The width never changed the range anyway.

### Create table
```sql
CREATE TABLE IF NOT EXISTS `person` (
  `id`         bigint       NOT NULL AUTO_INCREMENT,
  `first_name` varchar(80)  NOT NULL,
  `last_name`  varchar(80)  NOT NULL,
  `address`    varchar(100) NOT NULL,
  `gender`     varchar(6)   NOT NULL,
  PRIMARY KEY (`id`)
);
```

### Create table with UNIQUE KEY
```sql
CREATE TABLE IF NOT EXISTS `users` (
  `id`                      bigint       NOT NULL AUTO_INCREMENT,
  `user_name`               varchar(255) DEFAULT NULL,
  `full_name`               varchar(255) DEFAULT NULL,
  `password`                varchar(255) DEFAULT NULL,
  `account_non_expired`     bit(1)       DEFAULT NULL,
  `account_non_locked`      bit(1)       DEFAULT NULL,
  `credentials_non_expired` bit(1)       DEFAULT NULL,
  `enabled`                 bit(1)       DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_user_name` (`user_name`)
);
```
`ENGINE=InnoDB` is the default storage engine of MySQL 8+/9 and is what foreign keys require; writing it explicitly is optional.

### Create join table (ManyToMany)
```sql
CREATE TABLE IF NOT EXISTS `user_permission` (
  `id_user`       bigint NOT NULL,
  `id_permission` bigint NOT NULL,
  PRIMARY KEY (`id_user`, `id_permission`),
  KEY `fk_user_permission_permission` (`id_permission`),
  CONSTRAINT `fk_user_permission`
    FOREIGN KEY (`id_user`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_user_permission_permission`
    FOREIGN KEY (`id_permission`) REFERENCES `permission` (`id`)
);
```

Foreign keys with `ON DELETE CASCADE` (when child records should die with the parent):
```sql
CREATE TABLE IF NOT EXISTS `person_books` (
  `person_id` bigint NOT NULL,
  `book_id`   int    NOT NULL,
  PRIMARY KEY (`person_id`, `book_id`),
  FOREIGN KEY (`person_id`) REFERENCES `person`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`book_id`)   REFERENCES `books`(`id`)  ON DELETE CASCADE
);
```
A foreign key column must have exactly the type of the column it references (`int` → `int`, `bigint` → `bigint`).

### Add column
```sql
ALTER TABLE `person`
  ADD COLUMN `enabled` BIT(1) NOT NULL DEFAULT b'1' AFTER `gender`;
```

Multiple columns in one `ALTER`:
```sql
ALTER TABLE person
  ADD COLUMN wikipedia_profile_url VARCHAR(255) DEFAULT 'https://example.com',
  ADD COLUMN photo_url             VARCHAR(255) DEFAULT 'https://example.com/default.jpg';
```

---

## MySQL data type conventions

| Use case | Type |
|---|---|
| Primary key | `bigint NOT NULL AUTO_INCREMENT` |
| FK reference to `bigint` PK | `bigint NOT NULL` |
| FK reference to `int` PK | `int NOT NULL` |
| Short strings (name, gender) | `varchar(N)` with explicit length |
| Long strings (URL, description) | `varchar(255)` |
| Boolean / flag | `bit(1)` — values `b'1'` / `b'0'` |
| Decimal money/price | `decimal(65,2)` |
| Date + time | `datetime(6)` |
| Date only | `DATE` |
| Free text (legacy) | `longtext` — prefer `varchar(255)` in new tables |

Mind the link with the entity: a JPA `@Column(nullable = false)` does not make the database column `NOT NULL`. If the migration leaves the column nullable (`longtext`, `DEFAULT NULL`), only Hibernate's `check_nullability` (see `spring-data-jpa`) stops a null from being saved — declare `NOT NULL` in the migration for every column the entity requires.

A `LocalDate` field maps to a `DATE` **or** a `datetime` column; the column type is the migration's decision, and an existing `datetime(6)` column keeps working when the entity moves from `java.util.Date` to `LocalDate`.

---

## DML patterns

### INSERT — explicit columns, backtick-quoted
```sql
INSERT INTO `books` (`author`, `launch_date`, `price`, `title`) VALUES
    ('Robert C. Martin', '2009-01-10 00:00:00.000000', 77.00, 'Clean Code'),
    ('Eric Evans',       '2017-11-07 15:09:01.674000', 92.00, 'Domain Driven Design');
```

### INSERT with BIT values (users/flags)
```sql
INSERT INTO `users` (`user_name`, `full_name`, `password`,
                     `account_non_expired`, `account_non_locked`,
                     `credentials_non_expired`, `enabled`) VALUES
    ('leandro', 'Leandro Costa', '{hashed_password}', b'1', b'1', b'1', b'1');
```

### INSERT into join table
```sql
INSERT INTO `user_permission` (`id_user`, `id_permission`) VALUES
    (1, 1),
    (1, 2),
    (2, 1);
```

### Bulk INSERT via SELECT + CROSS JOIN (seed data)
Use when associating many records programmatically:
```sql
INSERT INTO person_books (person_id, book_id)
SELECT p.id, b.id
FROM (SELECT id FROM person WHERE id <= 12) p
CROSS JOIN (SELECT id FROM books ORDER BY RAND() LIMIT 20) b;
```

### UPDATE with CASE (bulk conditional update)
Use when populating a new column with distinct values per row. The `ELSE` branch keeps the existing value for rows that do not match:
```sql
UPDATE person
SET photo_url = CASE
    WHEN id = 1 THEN 'https://example.com/photos/01.jpg'
    WHEN id = 2 THEN 'https://example.com/photos/02.jpg'
    ELSE photo_url
END
WHERE id <= 18;
```

---

## Non-deterministic seed data

`ORDER BY RAND()` in a seed script runs once, but it makes **two fresh databases different** — every developer, container and CI run gets another set of associations. That is fine for demo data and a trap for tests:
- never assert on which rows the random seed associated; assert on rows the migration inserts explicitly;
- when seed data has repeated values (for example several books with the same title), a query sorted by that column has ties, and the order among tied rows can change between runs. Sort by a tie-breaker too (`ORDER BY title, id`) or avoid repeated values in fixtures the tests read;
- Testcontainers' MySQL container must be created with `.withConfigurationOverride("mysql-default-conf")` so it keeps the low-memory server configuration the older container class applied implicitly (see `spring-data-jpa` and `integration-testing`).

---

## Migration sequencing convention

Group related operations into separate files — one concern per file:

| File | Kind |
|---|---|
| `V1__Create_Table_Person.sql` | DDL — table structure |
| `V2__Populate_Table_Person.sql` | DML — seed data |
| `V3__Create_Table_Books.sql` | DDL — next table |
| `V4__Insert_Data_In_Books.sql` | DML — seed data |
| `V5__Alter_Table_Person.sql` | DDL — incremental change |
| `V6__Populate_Person_With_Many.sql` | DML — bulk seed |
| `V8__Alter_Table_Person_Adding_Photo_And_Wiki.sql` | DDL — add columns |
| `V9__Inserting_Wikipedia_Url.sql` | DML — populate new column |
| `V11__Create_Join_Table_Person_Books.sql` | DDL — relationship table |
| `V12__Insert_Data_In_Join_Table_Person_Books.sql` | DML — relationship data |
| `V13`…`V18` | Permission, users and user_permission: each table's DDL followed by its seed DML |

Pattern: always DDL first, then the DML that depends on it. Never mix DDL and DML in the same file.

---

## The five supported databases

MySQL is the default; PostgreSQL, SQL Server, Oracle and MariaDB are supported. The architecture does not change (Flyway, plain SQL, sequential versions, DDL/DML separation) — the SQL does. Every row below was executed with Flyway against the real database (MySQL 9.1, MariaDB 11, PostgreSQL 17, SQL Server 2022, Oracle Free 23) with tables, identity columns, a boolean default, a join table with `ON DELETE CASCADE`, seeds, an `ALTER TABLE` and a random `INSERT ... SELECT`. Type mappings and the JPA side (`GenerationType.IDENTITY`, `Boolean`, `LocalDate`/`LocalDateTime`) do not change.

| Concern | MySQL | MariaDB | PostgreSQL | SQL Server | Oracle |
|---|---|---|---|---|---|
| Auto-increment key | `bigint NOT NULL AUTO_INCREMENT` + `PRIMARY KEY (id)` | same as MySQL | `bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY` | `bigint IDENTITY(1,1) PRIMARY KEY` | `NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY` |
| Boolean | `bit(1)`, `b'1'` | same as MySQL | `boolean`, `true` | `bit`, `1` | `NUMBER(1)`, `1` |
| Short text | `varchar(n)` | `varchar(n)` | `varchar(n)` | `varchar(n)` | `VARCHAR2(n)` |
| Timestamp | `datetime(6)` | `datetime(6)` | `timestamp(6)` | `datetime2(6)` | `TIMESTAMP(6)` |
| Money / price | `decimal(65,2)` (MySQL's maximum) | same | `decimal(19,2)` | `decimal(19,2)` (max precision 38) | `NUMBER(19,2)` (max precision 38) |
| Identifier quoting | backticks | backticks | none (lower-case names) | none | none |
| `CREATE TABLE IF NOT EXISTS` | yes | yes | yes | no — plain `CREATE TABLE` | no — plain `CREATE TABLE` |
| Add a column | `ADD COLUMN c ... [AFTER x]` | same as MySQL | `ADD COLUMN c ...` | `ADD c ...` (no `COLUMN`) | `ADD (c ...)` |
| Timestamp literal in seeds | `'2009-01-10 00:00:00'` | same | `'2009-01-10 00:00:00'` | `'2009-01-10T00:00:00'` (ISO with `T`) | `TIMESTAMP '2009-01-10 00:00:00'` |
| Several rows in one `INSERT` | `VALUES (...), (...)` | same | same | same | one `INSERT` per row |
| Random rows for seeds | `ORDER BY RAND() LIMIT n` | same | `ORDER BY random() LIMIT n` | `SELECT TOP (n) ... ORDER BY NEWID()` | `ORDER BY DBMS_RANDOM.VALUE FETCH FIRST n ROWS ONLY` |
| Flyway database module | `flyway-mysql` | `flyway-mysql` | `flyway-database-postgresql` | `flyway-sqlserver` | `flyway-database-oracle` |

Rules that follow from it:
- Use `decimal(19,2)` (or `NUMBER(19,2)`) for money outside MySQL/MariaDB: `decimal(65,2)` does not exist on SQL Server or Oracle.
- Prefer `GENERATED BY DEFAULT AS IDENTITY` over `GENERATED ALWAYS` on PostgreSQL and Oracle so seed scripts can still insert explicit ids.
- Where `IF NOT EXISTS` is unavailable, omit it: Flyway already runs each version once.
- Do not quote identifiers outside MySQL/MariaDB; use `lower_snake_case` names and avoid reserved words (`user`, `order`, `group`…) — that is why the users table is called `users`.
- `UNIQUE (title, author)` inside `CONSTRAINT name UNIQUE (...)` is the portable form; `UNIQUE KEY name (...)` is MySQL/MariaDB only.
- Repeating a `NOT NULL` from the entity works the same everywhere.
- Both `VARCHAR2` (Oracle) and `varchar` (others) are written with an explicit length.
- The Oracle Free and SQL Server images are large (several GB) and slow to start — see `integration-testing` for container startup timeouts. A database outside these five is not covered: keep the architecture and translate with the database's own documentation.

---

## Key rules

- Never edit a migration that has already been applied — Flyway checksums will break. Always create a new version.
- `CREATE TABLE IF NOT EXISTS` on MySQL, MariaDB and PostgreSQL — prevents failure on re-run in edge cases; omit it on SQL Server and Oracle, where the syntax is not available.
- Backtick all identifiers on MySQL: `` `table_name` ``, `` `column_name` ``.
- No integer display widths: `bigint`, `int` — never `bigint(20)`, `int(10)`.
- `DEFAULT CHARSET=latin1` only when joining legacy tables that already use it; prefer omitting charset (defaults to server charset) on new tables.
- Boolean flags: always `BIT(1)` in MySQL, mapped to `Boolean` in Java.
- Passwords in seed data are always pre-hashed — never plain text.
- Separate DDL and DML into distinct files — one concern per migration.
- `NOT NULL` in the migration for every column an entity marks `nullable = false`.
- Use `spring-boot-starter-flyway` + the database module — never `flyway-core` alone on Boot 4.
- Seeds may be random (`ORDER BY RAND()`), tests must not depend on the random part.
