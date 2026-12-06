# Repository Guidelines

## Project Structure

- `geek-shopping-api/` contains the Java 25 Spring Boot product API. Application code lives under `src/main/java/br/com/erudio/`, tests under `src/test/java/`, and Flyway migrations under `src/main/resources/db/migration/`.
- `geek-shopping-front/` contains the Next.js TypeScript storefront. Routes live in `app/(dashboard)/`, API clients in `app/core/`, state in `app/store/`, and UI in `components/feature/` and `components/ui/`. Shared hooks, design tokens, and static assets live in `hooks/`, `styles/tokens/`, and `public/`.
- `MultiShop/` is the static design reference. Read each project's `AGENTS.md` before editing it.

## Build, Test, and Run

Run commands from the corresponding project directory.

- **API.** Set `JAVA_HOME` to JDK 25. Use `.\mvnw.cmd test` for tests, `.\mvnw.cmd clean package` to build the JAR, and `.\mvnw.cmd spring-boot:run` to start the API on port 8080. Create the local MySQL database `geek-shopping` and set `DB_PASSWORD` before starting the API.
- **Storefront.** Use Node.js 24 LTS. Run `npm ci` to install dependencies and `npm run dev` to start on port 3000. The storefront forwards `/api` to port 8080 by default. Override the destination with `API_BACKEND_ORIGIN` in `.env.local`. Run `npm run build` for the production build.

## Coding Style

Use English identifiers and Portuguese user-facing text. In Java, follow the existing layer packages, use constructor injection, and keep Swagger annotations on `*ControllerDocs` interfaces. Add new Flyway changes as sequential `V<number>__<description>.sql` files and leave applied migrations intact. In the storefront, use PascalCase component names, colocate CSS modules with components, and follow Prettier's two-space indentation and single quotes. Run `npm run lint` and `npm run typecheck` before submitting storefront changes.

## Testing

Use JUnit for API tests and follow names such as `ProductServiceTest`. Keep Docker running to include the MySQL Testcontainers startup test. Storefront tests use Vitest and Testing Library. Place `*.test.ts` or `*.test.tsx` files in `__test__/`. Run `npm test` or generate a coverage report with `npm run test:coverage`.

## Commits and Pull Requests

Git history is unavailable in this checkout. Use short, descriptive commit subjects. In pull requests, describe the change, list verification commands, link related issues when available, and include screenshots for visible UI changes.
