---
name: authentication
description: Stateless JWT authentication with Spring Security 7 — JwtTokenProvider, a JwtTokenFilter that never fails a request because of its token (invalid, expired or deleted-user tokens are treated as anonymous), SecurityConfig, User and Permission entities, AuthService, AuthController, the status codes clients receive, password hashing, auth migrations and auth tests.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the base package layout and the code style conventions. Related: [`../exception-handling/SKILL.md`](../exception-handling/SKILL.md) (the handler extended below), [`../flyway-migrations/SKILL.md`](../flyway-migrations/SKILL.md) (auth tables) and [`../integration-testing/SKILL.md`](../integration-testing/SKILL.md) (`AuthenticatedIntegrationTest`).

# Authentication — erudio style

Stateless JWT authentication with Spring Security. Two tokens per session: `accessToken` (short-lived) and `refreshToken` (long-lived). Password hashing via PBKDF2WithHmacSHA256. No OAuth2, no session, no cookies.

---

## Dependencies

`spring-boot-starter-security` (managed by the BOM) and `com.auth0:java-jwt` (not managed — explicit version property, see `maven-config`). java-jwt brings Jackson 2 transitively; it is independent of the Jackson 3 the application uses and needs nothing from you.

---

## Package structure

```
br.com.erudio/
├── config/
│   └── SecurityConfig.java            # filter chain, password encoder, public routes
├── security/
│   └── jwt/
│       ├── JwtTokenProvider.java      # token creation, validation, extraction
│       └── JwtTokenFilter.java        # servlet filter — turns a valid token into an authentication
├── model/
│   ├── User.java                      # @Entity — implements UserDetails
│   └── Permission.java                # @Entity — implements GrantedAuthority
├── repository/
│   └── UserRepository.java
├── services/
│   ├── UserService.java               # implements UserDetailsService
│   └── AuthService.java               # signin, refreshToken, createUser
├── controllers/
│   ├── AuthController.java
│   └── docs/
│       └── AuthControllerDocs.java    # when the Swagger preference is the interface
└── data/dto/security/
    ├── AccountCredentialsDTO.java     # request: username + password + fullname
    └── TokenDTO.java                  # response: tokens + metadata
```

---

## application.yml

```yaml
security:
  jwt:
    token:
      secret-key: ${JWT_SECRET_KEY:53cr37}
      expire-length: 3600000
```

`expire-length` is in milliseconds (1 hour) and is spelled exactly like that — the same name is read by `@Value` in `JwtTokenProvider`, and a misspelled key silently falls back to the default. The `53cr37` fallback is for local development only: production sets `JWT_SECRET_KEY` to a long random value (at least 32 bytes) and never commits it. The test `application.yml` carries the same block (see `code-organization`: it is a full copy).

---

## Domain models

### Permission
Implements `GrantedAuthority` — used directly by Spring Security.

```java
@Entity
@Table(name = "permission")
public class Permission implements GrantedAuthority, Serializable {

    private static final long serialVersionUID = 1L;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column
    private String description;

    public Permission() {}

    @Override
    public String getAuthority() {
        return this.description;
    }

    // getters, setters

    @Override
    public boolean equals(Object o) {
        if (o == null || getClass() != o.getClass()) return false;
        Permission that = (Permission) o;
        return Objects.equals(getId(), that.getId()) && Objects.equals(getDescription(), that.getDescription());
    }

    @Override
    public int hashCode() {
        return Objects.hash(getId(), getDescription());
    }
}
```

### User
Implements `UserDetails`. All boolean flags map to `Boolean` (not primitive). `permissions` uses `FetchType.EAGER`: Spring Security reads the authorities outside any transaction (see the fetch-type rule in `spring-data-jpa`).

```java
@Entity
@Table(name = "users")
public class User implements UserDetails, Serializable {

    private static final long serialVersionUID = 1L;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_name", unique = true)
    private String userName;

    @Column(name = "full_name")
    private String fullName;

    @Column
    private String password;

    @Column(name = "account_non_expired")
    private Boolean accountNonExpired;

    @Column(name = "account_non_locked")
    private Boolean accountNonLocked;

    @Column(name = "credentials_non_expired")
    private Boolean credentialsNonExpired;

    @Column
    private Boolean enabled;

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(name = "user_permission",
        joinColumns = {@JoinColumn(name = "id_user")},
        inverseJoinColumns = {@JoinColumn(name = "id_permission")}
    )
    private List<Permission> permissions;

    public User() {}

    public List<String> getRoles() {
        List<String> roles = new ArrayList<>();
        for (Permission permission : permissions) {
            roles.add(permission.getDescription());
        }
        return roles;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return this.permissions;
    }

    @Override
    public String getPassword() {
        return this.password;
    }

    @Override
    public String getUsername() {
        return this.userName;
    }

    @Override
    public boolean isAccountNonExpired() {
        return this.accountNonExpired;
    }

    @Override
    public boolean isAccountNonLocked() {
        return this.accountNonLocked;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return this.credentialsNonExpired;
    }

    @Override
    public boolean isEnabled() {
        return this.enabled;
    }

    // getters, setters, equals, hashCode
}
```

---

## DTOs (`data/dto/security/`)

### AccountCredentialsDTO
```java
public class AccountCredentialsDTO implements Serializable {

    private static final long serialVersionUID = 1L;

    private String username;
    private String password;
    private String fullname;

    public AccountCredentialsDTO() {}

    public AccountCredentialsDTO(String username, String password) {
        this.username = username;
        this.password = password;
    }

    public AccountCredentialsDTO(String username, String password, String fullname) {
        this.username = username;
        this.password = password;
        this.fullname = fullname;
    }

    // getters, setters, equals, hashCode
}
```

> The test mirror in `integrationtests/dto/` adds `@XmlRootElement` when XML integration tests are in scope (see the `integration-testing` skill) — the production DTO does not need it.

### TokenDTO
`created` and `expiration` are `java.util.Date`: Jackson 3 writes them as ISO-8601 UTC ending in `Z`.
```java
public class TokenDTO implements Serializable {

    private static final long serialVersionUID = 1L;

    private String username;
    private Boolean authenticated;
    private Date created;
    private Date expiration;
    private String accessToken;
    private String refreshToken;

    public TokenDTO() {}

    public TokenDTO(String username, Boolean authenticated,
                    Date created, Date expiration,
                    String accessToken, String refreshToken) {
        this.username = username;
        this.authenticated = authenticated;
        this.created = created;
        this.expiration = expiration;
        this.accessToken = accessToken;
        this.refreshToken = refreshToken;
    }

    // getters, setters, equals, hashCode
}
```
Never put a password in a response DTO — not even a hashed one.

---

## Repository

```java
public interface UserRepository extends JpaRepository<User, Long> {

    @Query("SELECT u FROM User u WHERE u.userName =:userName")
    User findByUsername(@Param("userName") String userName);
}
```

---

## UserService

Implements `UserDetailsService` — bridge between Spring Security and `UserRepository`.

```java
@Service
public class UserService implements UserDetailsService {

    @Autowired
    private UserRepository repository;

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        var user = repository.findByUsername(username);
        if (user != null) return user;
        else throw new UsernameNotFoundException("Username " + username + " not found!");
    }
}
```

---

## JwtTokenProvider

Handles token creation, validation and claim extraction using `com.auth0:java-jwt`. The verifier is built once from the algorithm.

```java
@Service
public class JwtTokenProvider {

    @Value("${security.jwt.token.secret-key:secret}")
    private String secretKey;

    @Value("${security.jwt.token.expire-length:3600000}")
    private long validityInMilliseconds;

    @Autowired
    private UserDetailsService userDetailsService;

    private Algorithm algorithm;

    private JWTVerifier verifier;

    @PostConstruct
    protected void init() {
        secretKey = Base64.getEncoder().encodeToString(secretKey.getBytes());
        algorithm = Algorithm.HMAC256(secretKey.getBytes());
        verifier = JWT.require(algorithm).build();
    }

    public TokenDTO createAccessToken(String username, List<String> roles) {
        Date now = new Date();
        Date validity = new Date(now.getTime() + validityInMilliseconds);
        var accessToken = getAccessToken(username, roles, now, validity);
        var refreshToken = getRefreshToken(username, roles, now);
        return new TokenDTO(username, true, now, validity, accessToken, refreshToken);
    }

    public TokenDTO refreshToken(String refreshToken) {
        if (!hasBearerPrefix(refreshToken)) throw new InvalidJwtAuthenticationException("Expired or Invalid JWT Token!");
        DecodedJWT decodedJWT;
        try {
            decodedJWT = verifier.verify(refreshToken.substring("Bearer ".length()));
        } catch (JWTVerificationException e) {
            throw new InvalidJwtAuthenticationException("Expired or Invalid JWT Token!");
        }
        String username = decodedJWT.getSubject();
        List<String> roles = decodedJWT.getClaim("roles").asList(String.class);
        return createAccessToken(username, roles);
    }

    private String getAccessToken(String username, List<String> roles, Date now, Date validity) {
        String issuerUrl = ServletUriComponentsBuilder.fromCurrentContextPath().build().toUriString();
        return JWT.create()
            .withClaim("roles", roles)
            .withIssuedAt(now)
            .withExpiresAt(validity)
            .withSubject(username)
            .withIssuer(issuerUrl)
            .sign(algorithm);
    }

    private String getRefreshToken(String username, List<String> roles, Date now) {
        Date validityRefresh = new Date(now.getTime() + (validityInMilliseconds * 3));
        return JWT.create()
            .withClaim("roles", roles)
            .withIssuedAt(now)
            .withExpiresAt(validityRefresh)
            .withSubject(username)
            .sign(algorithm);
    }

    public Authentication getAuthentication(String token) {
        DecodedJWT decodedJWT = verifier.verify(token);
        UserDetails userDetails = userDetailsService.loadUserByUsername(decodedJWT.getSubject());
        return new UsernamePasswordAuthenticationToken(userDetails, "", userDetails.getAuthorities());
    }

    public String resolveToken(HttpServletRequest request) {
        String bearerToken = request.getHeader("Authorization");
        if (hasBearerPrefix(bearerToken)) return bearerToken.substring("Bearer ".length());
        return null;
    }

    public boolean validateToken(String token) {
        try {
            DecodedJWT decodedJWT = verifier.verify(token);
            return !decodedJWT.getExpiresAt().before(new Date());
        } catch (Exception e) {
            throw new InvalidJwtAuthenticationException("Expired or Invalid JWT Token!");
        }
    }

    private static boolean hasBearerPrefix(String value) {
        return StringUtils.hasText(value) && value.startsWith("Bearer ");
    }
}
```
`StringUtils` here is Spring's `org.springframework.util.StringUtils` (in `spring-core`) — no extra library is needed. `verify` already rejects an expired token; `validateToken` keeps the explicit expiry check and turns every failure into `InvalidJwtAuthenticationException`.

`refreshToken` needs the refresh token in an `Authorization: Bearer <token>` header; a token without the `Bearer ` prefix is rejected like an invalid one.

---

## JwtTokenFilter

**The filter never fails a request because of its token.** A missing, malformed, expired, wrongly signed or orphaned (valid signature, but the user no longer exists) token is simply ignored: the request continues **unauthenticated**, and the rest of Spring Security decides — a protected path answers `403` with no body, a public path (`/auth/signin`, Swagger, `/v3/api-docs`) keeps working.

Why it must not throw: a servlet filter runs before `ExceptionTranslationFilter` and before MVC, so `@ControllerAdvice` and `@ResponseStatus` never see its exceptions and the client would get a `500` with the container's HTML error page.

```java
public class JwtTokenFilter extends GenericFilterBean {

    private static final Logger logger = LoggerFactory.getLogger(JwtTokenFilter.class);

    private final JwtTokenProvider tokenProvider;

    public JwtTokenFilter(JwtTokenProvider tokenProvider) {
        this.tokenProvider = tokenProvider;
    }

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        var token = tokenProvider.resolveToken((HttpServletRequest) request);
        if (StringUtils.hasText(token)) {
            var authentication = authenticate(token);
            if (authentication != null) {
                SecurityContextHolder.getContext().setAuthentication(authentication);
            }
        }
        chain.doFilter(request, response);
    }

    private Authentication authenticate(String token) {
        try {
            return tokenProvider.validateToken(token) ? tokenProvider.getAuthentication(token) : null;
        } catch (AuthenticationException e) {
            logger.debug("Ignoring the JWT of this request: {}", e.getMessage());
            return null;
        }
    }
}
```
`AuthenticationException` covers both `InvalidJwtAuthenticationException` (bad or expired token) and `UsernameNotFoundException` (a still-valid token whose user was deleted, thrown by `getAuthentication` through `UserService`). Catching only the first leaves the second as a 500, on public endpoints too. The filter is created in `SecurityConfig`, not registered as a bean.

---

## SecurityConfig

PBKDF2 password encoder. Stateless session. Public routes: the auth endpoints, `/swagger-ui/**`, `/v3/api-docs/**`. All `/api/**` routes require authentication. `/users` denied to all. Anything not matched is denied by default. `.cors(cors -> {})` lets the MVC CORS configuration (see `web-config`) apply before authentication.

```java
@EnableWebSecurity
@Configuration
public class SecurityConfig {

    private final JwtTokenProvider tokenProvider;

    public SecurityConfig(JwtTokenProvider tokenProvider) {
        this.tokenProvider = tokenProvider;
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        PasswordEncoder pbkdf2Encoder = new Pbkdf2PasswordEncoder(
            "", 8, 185000,
            Pbkdf2PasswordEncoder.SecretKeyFactoryAlgorithm.PBKDF2WithHmacSHA256);

        Map<String, PasswordEncoder> encoders = new HashMap<>();
        encoders.put("pbkdf2", pbkdf2Encoder);
        DelegatingPasswordEncoder passwordEncoder = new DelegatingPasswordEncoder("pbkdf2", encoders);
        passwordEncoder.setDefaultPasswordEncoderForMatches(pbkdf2Encoder);
        return passwordEncoder;
    }

    @Bean
    AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        JwtTokenFilter filter = new JwtTokenFilter(tokenProvider);
        return http
            .httpBasic(AbstractHttpConfigurer::disable)
            .csrf(AbstractHttpConfigurer::disable)
            .addFilterBefore(filter, UsernamePasswordAuthenticationFilter.class)
            .sessionManagement(session ->
                session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(
                    "/auth/signin",
                    "/auth/refresh/**",
                    "/auth/createUser",
                    "/swagger-ui/**",
                    "/v3/api-docs/**"
                ).permitAll()
                .requestMatchers("/api/**").authenticated()
                .requestMatchers("/users").denyAll()
            )
            .cors(cors -> {})
            .build();
    }
}
```

The PBKDF2 parameters (`""`, 8, 185000, SHA-256) are part of the stored hashes: changing them, or switching to `Pbkdf2PasswordEncoder.defaultsForSpringSecurity_v5_8()` (16-byte salt, 310000 iterations), makes every hash already in the database stop matching. The four-argument constructor used here is not deprecated in Spring Security 7.

---

## AuthService

```java
@Service
public class AuthService {

    private static final Logger logger = LoggerFactory.getLogger(AuthService.class);

    @Autowired
    private AuthenticationManager authenticationManager;

    @Autowired
    private JwtTokenProvider tokenProvider;

    @Autowired
    private UserRepository repository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    public ResponseEntity<TokenDTO> signIn(AccountCredentialsDTO credentials) {
        authenticationManager.authenticate(
            new UsernamePasswordAuthenticationToken(
                credentials.getUsername(),
                credentials.getPassword()
            )
        );
        var user = repository.findByUsername(credentials.getUsername());
        if (user == null) throw new UsernameNotFoundException("Username " + credentials.getUsername() + " not found!");
        var token = tokenProvider.createAccessToken(credentials.getUsername(), user.getRoles());
        return ResponseEntity.ok(token);
    }

    public ResponseEntity<TokenDTO> refreshToken(String username, String refreshToken) {
        var user = repository.findByUsername(username);
        if (user == null) throw new UsernameNotFoundException("Username " + username + " not found!");
        return ResponseEntity.ok(tokenProvider.refreshToken(refreshToken));
    }

    public AccountCredentialsDTO create(AccountCredentialsDTO credentials) {
        if (credentials == null) throw new RequiredObjectIsNullException();
        logger.info("Creating one new User!");
        var entity = new User();
        entity.setFullName(credentials.getFullname());
        entity.setUserName(credentials.getUsername());
        entity.setPassword(passwordEncoder.encode(credentials.getPassword()));
        entity.setAccountNonExpired(true);
        entity.setAccountNonLocked(true);
        entity.setCredentialsNonExpired(true);
        entity.setEnabled(true);
        entity.setPermissions(new ArrayList<>());
        var saved = repository.save(entity);
        return new AccountCredentialsDTO(saved.getUsername(), null, saved.getFullName());
    }
}
```
- `signIn` does not catch and re-wrap: a wrong password surfaces as Spring Security's `BadCredentialsException` and is answered by the handler below.
- `create` returns the username and full name only — **never the password**, plain or hashed. A new user starts with no permissions (an empty list, never `null`); grant them explicitly when the project has role-based rules.
- The encoder is the `PasswordEncoder` bean, so seeds, `create` and `authenticate` always agree.

---

## AuthController

Input validated via private methods before delegating to the service. `StringUtils.hasText` is Spring's (`org.springframework.util.StringUtils`) — null-safe, false for empty and whitespace-only strings. Every guard **returns** the response.

```java
@Tag(name = "Authentication Endpoint!")
@RestController
@RequestMapping("/auth")
public class AuthController implements AuthControllerDocs {

    @Autowired
    private AuthService service;

    @PostMapping("/signin")
    @Override
    public ResponseEntity<?> signin(@RequestBody AccountCredentialsDTO credentials) {
        if (credentialsIsInvalid(credentials)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Invalid client request!");
        var token = service.signIn(credentials);
        if (token == null) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Invalid client request!");
        return token;
    }

    @PutMapping("/refresh/{username}")
    @Override
    public ResponseEntity<?> refreshToken(
            @PathVariable("username") String username,
            @RequestHeader("Authorization") String refreshToken) {
        if (parametersAreInvalid(username, refreshToken)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Invalid client request!");
        var token = service.refreshToken(username, refreshToken);
        if (token == null) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Invalid client request!");
        return token;
    }

    @PostMapping(value = "/createUser",
        consumes = {MediaType.APPLICATION_JSON_VALUE, MediaType.APPLICATION_XML_VALUE, MediaType.APPLICATION_YAML_VALUE},
        produces = {MediaType.APPLICATION_JSON_VALUE, MediaType.APPLICATION_XML_VALUE, MediaType.APPLICATION_YAML_VALUE})
    @Override
    public AccountCredentialsDTO create(@RequestBody AccountCredentialsDTO credentials) {
        return service.create(credentials);
    }

    private boolean parametersAreInvalid(String username, String refreshToken) {
        return !StringUtils.hasText(username) || !StringUtils.hasText(refreshToken);
    }

    private static boolean credentialsIsInvalid(AccountCredentialsDTO credentials) {
        return credentials == null ||
            !StringUtils.hasText(credentials.getPassword()) ||
            !StringUtils.hasText(credentials.getUsername());
    }
}
```
The `consumes`/`produces` above assume JSON + XML + YAML were all chosen; use only `MediaType.APPLICATION_JSON_VALUE` when the project is JSON-only (see `web-config`).

---

## Handler additions

Add one handler to the global handler of `exception-handling`, so a wrong password (and an unknown user on refresh) is a `401` with `ExceptionResponse` instead of the catch-all `500`:

```java
@ExceptionHandler(AuthenticationException.class)
public final ResponseEntity<ExceptionResponse> handleAuthenticationExceptions(Exception ex, WebRequest request) {
    ExceptionResponse response = new ExceptionResponse(
            new Date(),
            ex.getMessage(),
            request.getDescription(false));
    return new ResponseEntity<>(response, HttpStatus.UNAUTHORIZED);
}
```
`InvalidJwtAuthenticationException` also extends `AuthenticationException`, but its own handler (`403`) is more specific and wins.

---

## What clients receive

| Situation | Response |
|---|---|
| Protected path, no token / malformed / expired / wrong signature / deleted user | `403`, **empty body** |
| Public path, any invalid token | Works normally — the token is ignored |
| `POST /auth/signin` with blank fields | `403`, text `Invalid client request!` |
| `POST /auth/signin` with a wrong password | `401`, `ExceptionResponse` (`message: Bad credentials`) |
| `PUT /auth/refresh/{username}` with an invalid, expired or prefix-less token | `403`, `ExceptionResponse` (`message: Expired or Invalid JWT Token!`) — it runs inside the controller, so the handler applies |
| `PUT /auth/refresh/{username}` for an unknown user | `401`, `ExceptionResponse` |

Document exactly this in Swagger (see `swagger`: 403 without body on secured endpoints).

---

## Generating hashed passwords

Uncomment in `Startup.java` when you need to generate hashed passwords for Flyway seed migrations, or run it from a throwaway test. Never leave it running in production.

```java
private static void generateHashedPassword() {
    PasswordEncoder pbkdf2Encoder = new Pbkdf2PasswordEncoder(
        "", 8, 185000,
        Pbkdf2PasswordEncoder.SecretKeyFactoryAlgorithm.PBKDF2WithHmacSHA256);

    Map<String, PasswordEncoder> encoders = new HashMap<>();
    encoders.put("pbkdf2", pbkdf2Encoder);
    DelegatingPasswordEncoder passwordEncoder = new DelegatingPasswordEncoder("pbkdf2", encoders);
    passwordEncoder.setDefaultPasswordEncoderForMatches(pbkdf2Encoder);

    System.out.println(passwordEncoder.encode("admin123"));
    System.out.println(passwordEncoder.encode("admin234"));
}
```

Paste the output into your Flyway migration `V__Insert_Data_In_Users.sql`. Passwords in migrations are **always pre-hashed** — never plain text. The `{pbkdf2}` prefix in front of a hash is optional: the encoder is configured to match unprefixed hashes too.

---

## Database schema (Flyway)

See [`../flyway-migrations/SKILL.md`](../flyway-migrations/SKILL.md) for the DDL conventions and the per-database syntax. The MySQL versions of the four auth migrations:

`V13__Create_Table_Permission.sql`
```sql
CREATE TABLE IF NOT EXISTS `permission` (
  `id`          bigint       NOT NULL AUTO_INCREMENT,
  `description` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
);
```
`V14__Insert_Data_In_Permission.sql`
```sql
INSERT INTO `permission` (`description`) VALUES ('ADMIN'), ('MANAGER'), ('COMMON_USER');
```
`V15__Create_Table_Users.sql`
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
`V16__Insert_Data_In_Users.sql`
```sql
INSERT INTO `users` (`user_name`, `full_name`, `password`,
                     `account_non_expired`, `account_non_locked`,
                     `credentials_non_expired`, `enabled`) VALUES
  ('leandro', 'Leandro Costa', '{pbkdf2}...hashed...', b'1', b'1', b'1', b'1');
```
`V17__Create_Table_User_Permission.sql`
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
`V18__Insert_Data_In_User_Permission.sql`
```sql
INSERT INTO `user_permission` (`id_user`, `id_permission`) VALUES (1, 1), (1, 2);
```

Migration order is mandatory: `permission` → `users` → `user_permission`. Never create `user_permission` before both parent tables exist. Make the columns the entity relies on `NOT NULL` when the project needs that guarantee (see `flyway-migrations`).

---

## Integration tests — auth

All auth tests are integration tests (real database via Testcontainers). The base classes and the container setup live in [`../integration-testing/SKILL.md`](../integration-testing/SKILL.md); in short, `AbstractIntegrationTest` starts the database and points the datasource at it, and `AuthenticatedIntegrationTest` signs in once and offers `authenticated()` / `anonymous()` request specifications.

### signin and refresh

```java
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class AuthControllerJsonTest extends AbstractIntegrationTest {

    private static TokenDTO tokenDto;

    @BeforeAll
    static void setUp() {
        tokenDto = new TokenDTO();
    }

    @Test
    @Order(1)
    void signin() {
        AccountCredentialsDTO credentials =
            new AccountCredentialsDTO("leandro", "admin123");

        tokenDto = given()
                .basePath("/auth/signin")
                .port(TestConfigs.SERVER_PORT)
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .body(credentials)
                .when()
                .post()
                .then()
                .statusCode(200)
                .extract()
                .body()
                .as(TokenDTO.class);

        assertNotNull(tokenDto.getAccessToken());
        assertNotNull(tokenDto.getRefreshToken());
    }

    @Test
    @Order(2)
    void refreshToken() {
        tokenDto = given()
                .basePath("/auth/refresh")
                .port(TestConfigs.SERVER_PORT)
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .pathParam("username", tokenDto.getUsername())
                .header(TestConfigs.HEADER_PARAM_AUTHORIZATION, "Bearer " + tokenDto.getRefreshToken())
                .when()
                .put("{username}")
                .then()
                .statusCode(200)
                .extract()
                .body()
                .as(TokenDTO.class);

        assertNotNull(tokenDto.getAccessToken());
        assertNotNull(tokenDto.getRefreshToken());
    }
}
```
`TestConfigs` only carries the server port and the header names (`HEADER_PARAM_AUTHORIZATION`, `HEADER_PARAM_ORIGIN`) — use `MediaType.APPLICATION_JSON_VALUE` for content types. Tests that are not about signin itself should extend `AuthenticatedIntegrationTest` instead of repeating this signin in every class.

### Invalid tokens

Forge tokens with `JWT.create()` and the configured secret (the provider Base64-encodes the secret before signing, so the test does too):

```java
class InvalidTokenTest extends AuthenticatedIntegrationTest {

    @Value("${security.jwt.token.secret-key}")
    private String secretKey;

    @Autowired
    private UserRepository userRepository;

    private String token(String secret, Date expiresAt) {
        String key = Base64.getEncoder().encodeToString(secret.getBytes());
        return JWT.create()
            .withSubject("leandro")
            .withClaim("roles", List.of("ADMIN"))
            .withIssuedAt(new Date(expiresAt.getTime() - 3_600_000))
            .withExpiresAt(expiresAt)
            .sign(Algorithm.HMAC256(key.getBytes()));
    }

    private void assertRejected(String bearer) {
        given().spec(anonymous())
            .header(TestConfigs.HEADER_PARAM_AUTHORIZATION, "Bearer " + bearer)
        .when()
            .get("/api/person/v1")
        .then()
            .statusCode(403)
            .body(emptyString());
    }

    @Test
    void anExpiredTokenIsRejectedLikeAMissingOne() {
        assertRejected(token(secretKey, new Date(System.currentTimeMillis() - 60_000)));
    }

    @Test
    void aTokenSignedWithAnotherKeyIsRejected() {
        assertRejected(token("another-secret", new Date(System.currentTimeMillis() + 60_000)));
    }

    @Test
    void aMalformedTokenIsRejected() {
        assertRejected("not-a-jwt");
    }

    @Test
    void anInvalidTokenDoesNotBlockSignin() {
        given().spec(anonymous())
            .header(TestConfigs.HEADER_PARAM_AUTHORIZATION, "Bearer not-a-jwt")
            .contentType(MediaType.APPLICATION_JSON_VALUE)
            .body(new AccountCredentialsDTO("leandro", "admin123"))
        .when()
            .post("/auth/signin")
        .then()
            .statusCode(200)
            .body("accessToken", notNullValue());
    }

    @Test
    void aValidTokenOfADeletedUserIsRejectedLikeAMissingOne() {
        var credentials = new AccountCredentialsDTO("temp-user", "temp-pass");
        given().spec(anonymous())
            .contentType(MediaType.APPLICATION_JSON_VALUE)
            .body(credentials)
        .when()
            .post("/auth/createUser")
        .then()
            .statusCode(200);
        String token = given().spec(anonymous())
            .contentType(MediaType.APPLICATION_JSON_VALUE)
            .body(credentials)
        .when()
            .post("/auth/signin")
        .then()
            .statusCode(200)
        .extract()
            .path("accessToken");
        userRepository.delete(userRepository.findByUsername("temp-user"));

        assertRejected(token);
    }

    @Test
    void aWrongPasswordIsAnUnauthorizedRequest() {
        given().spec(anonymous())
            .contentType(MediaType.APPLICATION_JSON_VALUE)
            .body(new AccountCredentialsDTO("leandro", "wrong-password"))
        .when()
            .post("/auth/signin")
        .then()
            .statusCode(401)
            .body("message", equalTo("Bad credentials"));
    }
}
```
Add the refresh-token variants the same way: an expired or malformed `Bearer …` refresh token, and a valid refresh token sent **without** the `Bearer ` prefix, must answer `403` with `message: Expired or Invalid JWT Token!` (send `Accept: application/json` so the error body can be rendered).

---

## Key rules

- Never store plain-text passwords — always PBKDF2 through the `PasswordEncoder` bean; seeds are pre-hashed.
- Never return a password (plain or hashed) in a response.
- `FetchType.EAGER` on `User.permissions` — Spring Security reads authorities outside a transaction.
- `User` uses `userName` (camelCase) internally; `getUsername()` (Spring Security contract) returns `this.userName`.
- Token secret comes from `${JWT_SECRET_KEY}` — the fallback is for local development only.
- The JWT filter never throws: it catches `AuthenticationException` (invalid/expired token **and** deleted user) and continues unauthenticated.
- `refreshToken` expiry = `accessToken` expiry × 3; the refresh token travels as `Authorization: Bearer …`.
- Public routes in `SecurityConfig`: `/auth/signin`, `/auth/refresh/**`, `/auth/createUser`, `/swagger-ui/**`, `/v3/api-docs/**`.
- `/users` endpoint is `denyAll()` — intentional, prevents direct user listing.
- Input validation in `AuthController` uses Spring's `StringUtils.hasText`, and every guard `return`s.
- Wrong password → `401` through the `AuthenticationException` handler, never a `500`.
- Migration order is mandatory: `permission` before `users` before `user_permission`.
- **No Lombok** — explicit getters, setters, `equals()`, `hashCode()`. This is a deliberate choice.
