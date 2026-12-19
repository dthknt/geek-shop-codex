---
name: docker-fundamentals
description: Docker core concepts — images vs containers, layers, the Dockerfile instruction set (FROM/WORKDIR/COPY/RUN/ENV/EXPOSE/CMD/ENTRYPOINT/ARG), building and running images, container lifecycle management, and Registry/Repository/Tag concepts including Docker Hub and private registries.
---

# Docker Fundamentals — erudio style

Stack-agnostic. This is the base every stack-specific dockerization skill (`docker-spring-boot`, `docker-aspnet`, etc.) assumes — read this one first if any of the concepts below are unfamiliar.

---

## Image vs container

An **image** is a read-only template — a stack of layers, each one the filesystem diff produced by one Dockerfile instruction. A **container** is a running instance of an image, with one extra writable layer on top. Many containers can run from the same image simultaneously; each gets its own writable layer, and none of them mutate the underlying image.

```
Image (read-only, shared)          Container (per-instance)
┌─────────────────────┐            ┌─────────────────────┐
│ Layer N: CMD         │            │ Writable layer        │ ← changes made
│ Layer 3: COPY app     │  ───►      │ (container-specific)  │   while running
│ Layer 2: RUN install  │            ├─────────────────────┤   live here only
│ Layer 1: FROM base    │            │ Image layers (shared)│
└─────────────────────┘            └─────────────────────┘
```

Stopping a container does not delete it — it just stops the process; the writable layer and its state persist until the container is removed (`docker rm`). Deleting a container discards that writable layer; the image it was built from is unaffected.

---

## The Dockerfile

Each instruction produces one layer. Docker caches layers — if an instruction and everything before it are unchanged since the last build, that layer is reused instead of rebuilt. This is why instructions that change rarely (installing dependencies) should come *before* instructions that change often (copying source code).

| Instruction | Purpose |
|---|---|
| `FROM <image>` | Base image — always the first instruction (except `ARG` before it, for base-image parameterization). |
| `WORKDIR <path>` | Sets the working directory for every instruction after it, and for the container's default shell. Creates the directory if it doesn't exist. |
| `COPY <src> <dest>` | Copies files from the build context (the directory passed to `docker build`) into the image. |
| `RUN <command>` | Executes a command **at build time**, its result baked into a layer (e.g. installing packages, compiling code). |
| `ENV <key>=<value>` | Sets an environment variable available at build time and at container runtime. |
| `EXPOSE <port>` | Documents which port the container listens on — **does not** publish it; that's `docker run -p`. Purely informational/metadata. |
| `CMD [...]` | The default command run **when the container starts** — overridable by appending a command to `docker run`. |
| `ENTRYPOINT [...]` | Like `CMD`, but *not* overridden by an appended `docker run` command — that command becomes an argument to the entrypoint instead. Use `ENTRYPOINT` for "this container always runs this program"; use `CMD` for a default that a caller might reasonably want to replace. |
| `ARG <key>=<default>` | A build-time-only variable, passed via `docker build --build-arg key=value`. Unlike `ENV`, not available inside the running container unless also assigned to an `ENV`. |

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "server.js"]
```
`COPY package*.json ./` + `RUN npm ci` *before* `COPY . .` is the single most important layer-ordering trick: dependency installation is only re-run when the package manifest changes, not on every source-code edit.

---

## Building an image

```bash
docker build -t my-app:1.0 .
```
`-t my-app:1.0` — tag in `name:tag` form (see "Registry, Repository, Tag" below). The trailing `.` is the **build context** — the directory whose contents are sent to the Docker daemon and become available to `COPY`/`ADD`. Everything under it is sent, including files you don't want in the image — that's what `.dockerignore` is for:

```
# .dockerignore
node_modules
.git
*.log
```

---

## Running a container

```bash
docker run -d --name my-app -p 8080:3000 -e NODE_ENV=production my-app:1.0
```

| Flag | Meaning |
|---|---|
| `-d` | Detached — runs in the background, returns the terminal immediately. |
| `--name <name>` | A human-readable container name instead of a random one. |
| `-p <host>:<container>` | Publishes a port — maps a host port to the container's `EXPOSE`d port. Without this, the container's port is unreachable from outside Docker's internal network. |
| `-e <KEY>=<value>` | Sets an environment variable inside the container — overrides an `ENV` from the Dockerfile. |
| `-v <host-path>:<container-path>` | Mounts a volume — persists data outside the container's writable layer, or shares files between host and container. |
| `--rm` | Automatically removes the container when it stops — useful for one-off/throwaway runs, never for anything you need logs from afterward. |
| `-it` | Interactive + TTY — combine with a shell command to get an interactive session (`docker run -it my-app:1.0 sh`). |

---

## Managing containers

```bash
docker ps                      # running containers
docker ps -a                   # all containers, including stopped ones
docker stop my-app             # graceful stop (SIGTERM, then SIGKILL after a timeout)
docker start my-app            # restart a stopped container
docker restart my-app          # stop + start
docker rm my-app               # remove a stopped container
docker rm -f my-app            # force-stop and remove in one step
docker logs my-app             # view stdout/stderr
docker logs -f my-app          # follow logs (like tail -f)
docker exec -it my-app sh      # open a shell inside a running container
docker inspect my-app          # full JSON metadata (IP, mounts, env, etc.)
docker stats                   # live CPU/memory/network usage per container
```

`docker exec` requires the container to already be running — it does not start one. Use it to debug/inspect a live container, never to "fix" a container permanently (any change made this way is lost when the container is removed — fix the Dockerfile instead).

---

## Managing images

```bash
docker images                  # list local images
docker rmi my-app:1.0          # remove an image (fails if a container still uses it)
docker image prune             # remove all dangling (untagged) images
docker system prune -a         # remove all unused images, containers, networks — aggressive, frees the most space
```

---

## Registry, Repository, Tag

- A **registry** is a server that stores images — Docker Hub is the default public one; a company may also run a private registry.
- A **repository** is a named collection of related images inside a registry — e.g. `leandrocgsi/my-app`.
- A **tag** identifies a specific version within a repository — e.g. `my-app:1.0`, `my-app:latest`. `latest` is just a conventional tag name, not automatically "the newest" — it only means whatever was last pushed without an explicit tag.

```
docker.io / leandrocgsi / my-app : 1.0
   ↑            ↑           ↑       ↑
registry    namespace   repository  tag
(implicit for Docker Hub)
```

### Docker Hub — publishing an image

```bash
docker login
docker tag my-app:1.0 leandrocgsi/my-app:1.0
docker push leandrocgsi/my-app:1.0
docker pull leandrocgsi/my-app:1.0
```
`docker tag` doesn't rename — it adds a second tag pointing at the same image, one that includes your Docker Hub username as the namespace. `docker push` always pushes to whichever registry the tag's namespace implies; Docker Hub is the default when no registry hostname is present.

### Private registry

Same commands, but the tag includes the registry's hostname:

```bash
docker tag my-app:1.0 registry.mycompany.com/my-app:1.0
docker push registry.mycompany.com/my-app:1.0
```
Requires `docker login registry.mycompany.com` first, with credentials for that registry.

---

## Key rules

- An image is immutable and shared across containers; a container's writable layer is private and disposable — never rely on state written inside a container surviving `docker rm`.
- Order Dockerfile instructions from least-to-most frequently changing — dependency installation before source code copy, always.
- `EXPOSE` is documentation only — it never publishes a port by itself; `-p`/`ports:` does that.
- `CMD` is a replaceable default; `ENTRYPOINT` is not — pick based on whether a caller should be able to override the container's main command.
- `ARG` is build-time only; promote it to `ENV` explicitly if the running container needs to see it too.
- `docker exec` is for inspecting/debugging a running container — never for permanent fixes; those belong in the Dockerfile.
- `latest` is a plain tag, not a guarantee of recency — never rely on it in a production deploy pipeline; pin an explicit version/tag instead.
- Always ship a `.dockerignore` — without one, the entire build context (including `.git`, `node_modules`, build output) is sent to the daemon on every build.
