---
name: mcp-server-spring-ai
description: Building and dockerizing an MCP (Model Context Protocol) server with Spring AI for Codex or the Docker MCP Toolkit/Catalog — the spring-ai-starter-mcp-server dependency, exposing a service's methods as tools with @Tool, the STDIO transport gotcha (the console banner and logs MUST be disabled or they corrupt the protocol stream), and the minimal Dockerfile.
---

Before applying this pattern, also read [`../docker-fundamentals/SKILL.md`](../docker-fundamentals/SKILL.md) for the underlying Docker concepts this skill builds on.

# Building and dockerizing an MCP server with Spring AI — erudio style

---

## What this actually is, in one paragraph

An MCP (Model Context Protocol) server exposes a set of "tools" — plain Java methods — that an MCP client (Codex or another MCP-aware assistant) can call. Docker's **MCP Toolkit/Catalog** is a distribution and discovery mechanism for these servers: the catalog hosts ready-made ones (e.g. `mcp/filesystem`, which runs a filesystem-access server over STDIO against a bind-mounted folder — useful on its own if you just need an existing tool, no code to write), and the Toolkit is how Docker Desktop wires a server (catalog-hosted or your own) into an MCP client. This skill is about the other half: **building your own** MCP server with Spring AI and packaging it so it can be run the same way.

---

## Building the server

### Dependencies (`pom.xml`)

Only one starter is needed, pinned via the Spring AI BOM:

```xml
<properties>
    <java.version>21</java.version>
    <spring-ai.version>1.0.0-M8</spring-ai.version>
</properties>

<dependencies>
    <dependency>
        <groupId>org.springframework.ai</groupId>
        <artifactId>spring-ai-starter-mcp-server</artifactId>
    </dependency>
</dependencies>

<dependencyManagement>
    <dependencies>
        <dependency>
            <groupId>org.springframework.ai</groupId>
            <artifactId>spring-ai-bom</artifactId>
            <version>${spring-ai.version}</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>
```

### Exposing tools — `@Tool` on a plain `@Service`

Any method can become a tool — no special base class or interface, just the annotation with a name and a description the MCP client sees:

```java
@Service
public class CourseService {

    private final List<Course> courses = new ArrayList<>();

    @Tool(name = "get_erudio_courses", description = "Get a List of courses from Leandro Costa!")
    public List<Course> getCourses() {
        return courses;
    }

    @Tool(name = "get_erudio_course", description = "Get a single course from Leandro Costa by title!")
    public Course getCourse(String title) {
        return courses.stream().filter(c -> c.title().equals(title)).findFirst().orElse(null);
    }

    @PostConstruct
    public void init() {
        courses.addAll(List.of(/* ... */));
    }
}
```

`Course` here is a plain record (`record Course(String title, String url, String accessType) {}`) — tool parameters/return types just need to be serializable, no MCP-specific annotation on the data itself.

### Registering the tools — one `@Bean`

Spring AI needs an explicit `List<ToolCallback>` bean that wraps the annotated service:

```java
@Configuration
public class ToolConfig {

    @Bean
    public List<ToolCallback> erudioTools(CourseService service) {
        return List.of(ToolCallbacks.from(service));
    }
}
```

`ToolCallbacks.from(service)` scans `service` for every `@Tool`-annotated method and wraps each as a `ToolCallback` — this bean is the only wiring step; nothing in `Startup`'s `main()` changes.

---

## The STDIO gotcha — disable the banner and console logging

This is the one mistake that silently breaks everything: Spring AI's default MCP transport here is **STDIO** — the client launches the server as a subprocess and talks to it over its stdin/stdout. If anything else writes to stdout (Spring Boot's startup banner, a console log line), it corrupts the protocol stream and the client can't parse the server's responses. `application.yml` must disable both:

```yaml
spring:
  application:
    name: spring-ai-erudio-claude-mcp
  ai:
    mcp:
      server:
        name: spring-ai-erudio-claude-mcp
        version: 0.0.1
  main:
    web-application-type: none
    # NOTE: You must disable the banner and the console logging
    # to allow the STDIO transport to work !!!
    banner-mode: off
logging:
  pattern:
    console:
```

`web-application-type: none` also matters beyond tidiness — this server has no HTTP endpoint to serve; a web application type would start a server that never gets used and that still competes for stdout/stderr noise at startup. Setting `logging.pattern.console:` to empty is what actually silences the console appender (an empty pattern, not just a log-level change) — a log-level-only fix (e.g. `logging.level.root: OFF`) is not reliably enough on its own if any library logs before that level takes effect; clearing the pattern is the belt-and-suspenders fix used here.

---

## Dockerizing it

Once the jar is built (`./mvnw clean package`), the image is as plain as it gets — no JDK needed at runtime, no entrypoint script, nothing STDIO-specific to configure in the image itself (the transport is a Spring AI runtime concern, not a container one):

```dockerfile
FROM eclipse-temurin:21-jre-alpine-3.21
COPY target/*.jar app.jar
ENTRYPOINT ["java", "-jar", "/app.jar"]
```

Publish it to Docker Hub (or any registry) the same way as any other image with `docker build` and `docker push`. The image also works with Docker Desktop's MCP Toolkit.

To connect Codex directly to the STDIO server, replace `your-registry/spring-ai-erudio-mcp:0.0.1` with your built image tag and run:

```sh
codex mcp add spring-ai-erudio -- docker run --rm -i your-registry/spring-ai-erudio-mcp:0.0.1
```

Use `-i` to keep stdin open for the protocol. Start a new Codex session to use the server.

---

## Key rules

- `spring-ai-starter-mcp-server` + the `spring-ai-bom` import is the only dependency — no web starter, no extra MCP-specific library.
- `@Tool(name=..., description=...)` on a plain `@Service` method is the entire tool-exposure API — the name and description are what the MCP client (and the LLM behind it) sees, make them descriptive.
- The `List<ToolCallback>` bean via `ToolCallbacks.from(service)` is mandatory — an `@Tool`-annotated method with no such bean is never discovered.
- `web-application-type: none` + `banner-mode: off` + an emptied `logging.pattern.console` are not optional polish — skip any one of them and the STDIO transport breaks, because the server's own stdout noise corrupts the JSON-RPC stream the client is trying to read.
- The Dockerfile itself has nothing special in it — all the real gotchas are in the Spring Boot configuration, not the container.
