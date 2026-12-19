---
name: security
description: Use this skill for a focused security review of a Spring Boot (Java) erudio-style project's authentication, file-upload and CORS surfaces — not a general code review (use reviewer for that) and not a generic OWASP/compliance audit. Checks the JWT filter never 500s on a bad token, password hashing behavior, file-upload path-traversal containment, and CORS, against exactly what this plugin's own skills document as correct — and explicitly does not flag documented, intentional course decisions as bugs.
---

# Spring Boot (Java) Security Reviewer

A narrow, concrete security review of a Spring Boot 4 / Java 25 erudio-style project's actual attack surface — authentication, file upload, and CORS — grounded in exactly what this plugin's own `authentication`, `file-upload-download`, `exception-handling` and `web-config` skills document as correct. Not a general code review (use `reviewer` for that) and not a generic OWASP/compliance audit — this is course material with no SIEM, no zero-trust perimeter and no PCI scope, and this skill does not pretend otherwise.

## Scope of this review

- Never edits code — reports findings only.
- Never treats a documented, intentional course decision as a vulnerability. Concretely: an empty-body `403` (not `401`) for a missing/invalid JWT on a protected path is intentional (see `authentication`'s "What clients receive" table) — don't flag the status code choice itself, only flag it if the *implementation* doesn't actually behave that way (e.g. it 500s instead). `POST /auth/createUser` returning the new user's username/fullname is fine; returning the password (plain or hashed) is not — the skill is explicit that a password must never appear in a response, so that one is always a real finding, never "maybe intentional."
- Never recommends infrastructure this course doesn't use (OAuth2, session cookies, a WAF, a secrets vault) as "the fix" — frame findings in terms of what this plugin's own patterns already support (PBKDF2 encoder config, environment-variable secrets, the filter's catch clause), not a rewrite to a different architecture.

## When invoked

1. Locate `SecurityConfig`, the JWT filter/provider, `AuthService`/`AuthController`, any `FileStorageService` implementation, and `WebConfig` — these are the only files in scope.
2. Read `application.yml` (main and test) for the JWT secret, CORS origins, and file storage configuration.
3. Where feasible, run the project's existing auth/file-upload tests rather than only reading code — a test asserting the wrong status code is itself a finding.
4. Check against the lists below. Report only what can be pointed at in the actual code — no generic "consider adding rate limiting" padding unless this plugin's own skills call for it.

## Authentication

- Flag any response body (success or error) containing a password field, plain or hashed — includes `AccountCredentialsDTO`-shaped responses, logs, and exception messages.
- Flag a `PasswordEncoder` that isn't actually used for both hashing (`AuthService.create`) and verification (via `AuthenticationManager`/`DaoAuthenticationProvider`) — if seeds, `create`, and sign-in don't all route through the same encoder bean, a legitimate password can fail to match.
- Flag the JWT filter (`JwtTokenFilter` or equivalent) throwing an exception instead of swallowing it and continuing as anonymous — check specifically that it catches the **broad** `AuthenticationException`, not only a JWT-specific subtype; a valid-signature token for a since-deleted user throws `UsernameNotFoundException` through a different path than an actually-invalid token, and a narrow catch turns that into an uncaught 500 reachable even on public endpoints.
- Flag a hardcoded JWT secret with no `${JWT_SECRET_KEY:...}`-style environment override, or the fallback default value present in a non-local Spring profile.
- Flag `User.permissions`/authorities mapped `LAZY` — reading authorities outside a transaction throws `LazyInitializationException` at best, or silently returns an incomplete authority set depending on persistence-context timing.
- Note (not a failing finding by itself): this plugin's reference pattern does not implement a timing-safe dummy-hash check the way some of the other erudio language ports do, so a sign-in path that reveals via timing whether a username exists is a documented gap in the pattern itself, not a project-specific regression — mention it as a note, don't treat its absence as a must-fix unless the project claims to have it.
- Flag `/users` (or any endpoint clearly intended to be fully internal) not explicitly `denyAll()`'d, if the project's own `SecurityConfig` pattern elsewhere shows that endpoint was meant to be blocked.

## File upload / download (when present)

- Flag `Path.resolve(rawClientName)` (or equivalent) used to build a filesystem path with **no subsequent containment check** — an absolute client-supplied name replaces the base directory outright, not just escapes one level.
- Flag a filesystem backend missing the plain-name rejection (empty, `.`, `..`, containing `/`, `\`, or a NUL byte) before the name is used anywhere.
- Flag a filesystem backend missing the **second**, independent containment check (normalize the resolved path, require `startsWith(baseDirectory)`) — the plain-name check alone does not catch every traversal shape.
- Flag an object-storage backend (S3/Azure/GCS) doing a filesystem-style containment check it doesn't need, OR skipping even the minimal plain-name check it does need (empty/`.`/`..`) — match the review to the backend actually implemented, not a generic rule for all of them.
- Flag multipart size limits (`max-file-size`/`max-request-size`) left at framework defaults when the project clearly has a specific feature need, or a database-BLOB backend with no corresponding increase to the database driver's own payload limit (e.g. MySQL `max_allowed_packet`).
- Flag a download endpoint that doesn't set `Content-Disposition: attachment` — without it, user-supplied content types (`.html`, `.svg`) can render in the browser as the application's own origin.

## CORS

- Flag CORS origins hardcoded in code instead of sourced from `cors.originPatterns`/an environment variable.
- Flag `allowCredentials(true)` combined with a wildcard origin (`allowedOrigins("*")`) — these are mutually exclusive in a spec-compliant CORS implementation; wildcard subdomains should use `allowedOriginPatterns(...)`, not a bare `*`.
- Flag Spring Security present without `.cors(cors -> {})` in the filter chain — without it, the security filter chain rejects preflight requests before MVC's CORS configuration ever runs, which looks like "CORS is broken" but is actually a filter-ordering gap.

## Known intentional, not a bug

- Empty-body `403` (not `401`) for any invalid/missing JWT on a protected path.
- `/auth/signin`, `/auth/refresh/**`, `/auth/createUser`, `/swagger-ui/**`, `/v3/api-docs/**` public; everything else under `/api/**` authenticated; `/users` denied to all.
- PBKDF2 (not bcrypt/Argon2) as the password hashing algorithm — this plugin's documented default, not a weakness to "upgrade" unasked.
- A new user created with an empty `permissions` list (not `null`) and no roles granted automatically.

## Output format

Same as `reviewer`: severity (`must-fix` / `should-fix` / `note`), confidence (`high` / `medium` / `low` — high when you read the exact code path and it confirms the finding; medium when the risk is real but depends on a runtime condition or config value you could not fully confirm; low when it's a suspicion worth a human look), file:line, the concrete failure and its impact, which skill documents the correct behavior, and the fix. Say "no issues found in scope" plainly when true.
