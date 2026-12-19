---
name: github-actions
description: GitHub Actions CI/CD for a Java/Kotlin Spring Boot 4 project — asks how far the pipeline should go (build, tests, Docker image, Docker Hub push, container/API tests) and whether to run it as one job end-to-end or split into separate build/image/publish jobs, then generates the workflow with setup-java, mvn clean package, docker compose build, an optional start-wait-test stage (Postman/newman), and a push that only happens after everything passed.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences (build tool, database), the base package layout and the code style conventions. It builds on [`../docker-and-docker-compose/SKILL.md`](../docker-and-docker-compose/SKILL.md) (the image and the compose file the workflow builds and starts).

# GitHub Actions CI/CD — erudio style

One workflow, `push` to `main`, on `ubuntu-latest`. The base target is always Docker Hub. Pushing to a private/cloud registry and deploying to a cloud are a separate concern (the `github-actions-cloud` skill, when the project has it).

Action versions evolve — resolve the latest stable major of each action when you write the workflow (Context7 or the action's releases page) and pin the **major** (`@v7`), not a patch.

---

## Before writing the workflow — ask how far it should go

Ask once (skip when the project's `AGENTS.md` already records the answer):

**"Which stages should the pipeline run?"** — each stage includes the ones above it:

1. **Build only** — checkout, setup Java, `mvn clean package -DskipTests` (Gradle: `./gradlew clean build -x test`).
2. **Build + tests** — `mvn clean package` (Gradle: `./gradlew clean build`; runs all the tests).
3. **+ Docker image** — `docker compose build` (or `docker build`).
4. **+ Push to Docker Hub** — login, tags, push.
5. **+ Test the container before pushing** *(optional)* — start the image and its database, wait for the API, run an API test suite (for example a Postman collection with newman), always stop the containers; the push only happens if this passed.

Registry other than Docker Hub, and deploys to a cloud (GKE, AKS, EKS, ECS, App Service…), are outside this skill: mention them and point to `github-actions-cloud` if the developer has it.

**If stage 3 or later was chosen, ask a second question before writing any YAML** — this changes what the pipeline actually guarantees, not just how the file looks:

**"Should this run as one job end-to-end, or split into separate jobs per concern (build+test / image+test / publish)?"**

| | One job (default below) | Multiple jobs |
|---|---|---|
| Shape | Everything in a single `build:` job, top to bottom | `build-test`, `image-test`, `publish` — each on its own fresh runner, wired with `needs:` |
| What gets pushed | The **exact same jar and image** that were just tested — one runner, one Docker daemon, nothing rebuilt | A **second (and third) independent rebuild** of the same jar/image — presumed equivalent because the build is deterministic given the same commit, never verified byte-for-byte |
| Job-level view in the GitHub UI | One green/red job; only step-level granularity | Clear per-concern separation (`build-test` ✓, `image-test` ✓, `publish` ✓) |
| Extra cost | None | `mvn clean package -DskipTests` (cheap: no Testcontainers) reruns in every later job just to regenerate the jar, and `docker compose build` reruns with it |

Default to **one job** (this is what every example below shows) unless the developer specifically wants that per-concern separation in the Actions UI — see [Multi-job variant](#multi-job-variant--split-into-build-test--image-test--publish) near the end for that case.

---

## Required GitHub secrets

| Secret | Purpose | Needed from stage |
|---|---|---|
| `DOCKER_USERNAME` | Docker Hub username | 4 |
| `DOCKER_ACCESS_TOKEN` | Docker Hub access token (never the password) | 4 |

---

## Workflow skeleton

```yaml
name: Continuous Integration and Delivery with GitHub Actions

on:
  push:
    branches: [ "main" ]

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
    - uses: actions/checkout@v7
```

## Stage 1–2 — Java setup, build and tests

Use the `temurin` distribution (or the one the project's Dockerfile uses) and the same JDK as the project's `java.version`:

```yaml
    - name: Setup Java
      uses: actions/setup-java@v6
      with:
        java-version: '25'
        distribution: 'temurin'
        cache: 'maven'

    - name: Build Application
      run: mvn clean package
```
With **Gradle** the same stage reads (`cache: 'gradle'`, and the wrapper script needs its executable bit — a project committed from Windows does not have it, so either commit it with `git add --chmod=+x gradlew` or keep the `chmod` step):

```yaml
    - name: Setup Java
      uses: actions/setup-java@v6
      with:
        java-version: '25'
        distribution: 'temurin'
        cache: 'gradle'

    - name: Make the wrapper executable
      run: chmod +x gradlew

    - name: Build Application
      run: ./gradlew clean build
```
`./gradlew clean build -x test` is the stage-1 (build only) form. For richer caching, `gradle/actions/setup-gradle@v6` may be added after `setup-java`. The same applies to the Maven wrapper: `./mvnw` needs `git add --chmod=+x mvnw` (the workflow may also just call `mvn`, which the runner has).

Kotlin projects use the same steps on either tool.

**What `mvn clean package` needs on the runner** (it runs every test):
- **Docker**, for the Testcontainers integration tests — present on `ubuntu-latest`; no extra setup.
- **Outbound network** if any test reaches an external host; such tests should skip themselves when it is unreachable (see `integration-testing`, `pdf-reports`).
- **Fonts**: a report template asking for a font the Linux runner lacks fails the PDF tests unless `jasperreports.properties` is on the classpath (see `pdf-reports`).
- For stage 1 use `mvn clean package -DskipTests` (Gradle: `-x test`) only when the tests run in another job.

---

## Stage 3–4 — Docker image and Docker Hub

```yaml
    - name: Login to Docker Hub
      uses: docker/login-action@v4
      with:
        username: ${{ secrets.DOCKER_USERNAME }}
        password: ${{ secrets.DOCKER_ACCESS_TOKEN }}

    - name: Docker Compose Build
      run: docker compose build
```
Place the login before the build only if the Dockerfile pulls from a private repository; otherwise it can sit right before the push.

The push, **last step of the job**, with two tags — `latest` and `${{ github.run_id }}` (the run id enables rollback to any build):
```yaml
    - name: Push to Docker Hub
      run: |
        docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest \
                   ${{ secrets.DOCKER_USERNAME }}/my-app:${{ github.run_id }}

        docker push ${{ secrets.DOCKER_USERNAME }}/my-app:latest
        docker push ${{ secrets.DOCKER_USERNAME }}/my-app:${{ github.run_id }}
```
`docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest` silently requires the compose file's `image:` (`<user>/my-app:latest`) to use the same Docker Hub user as the secret — keep the two in step.

---

## Stage 5 — Test the container before pushing (optional)

Insert these steps between `Docker Compose Build` and `Push to Docker Hub`. The API and its database start from the compose file (the database is health-gated there — see `docker-and-docker-compose`), the workflow waits for the API, runs the suite, and **always** stops the containers:

```yaml
    - name: Start the API and the database
      run: docker compose up -d

    - name: Wait for the API
      run: |
        for _ in $(seq 1 40); do
          if curl -fsS -o /dev/null http://localhost:8080/swagger-ui/index.html; then
            echo "API is up"
            exit 0
          fi
          sleep 3
        done
        echo "API did not start in time"
        docker compose logs
        exit 1

    - name: Postman tests with Newman
      run: |
        npx --yes newman@6.2.2 run Collections/*.postman_collection.json \
          -e Collections/MY_API.postman_environment.json \
          --working-dir Collections

    - name: Show the logs of the containers
      if: failure()
      run: docker compose logs

    - name: Stop the API and the database
      if: always()
      run: docker compose down -v
```
- The readiness URL is `/swagger-ui/index.html` because it is public and needs no Actuator; a project with Actuator waits on `/actuator/health/readiness` instead (see `observability`, `kubernetes`).
- Node ships with the runner, so newman runs through `npx`. **Pin the newman version** (`newman@6.2.2` here): a collection that uses newer script APIs (for example `pm.execution.skipRequest()`) needs a version that has them, and an unpinned `npx` drifts.
- A failing API test fails the job **before** the push — a broken image is never published. `docker compose down -v` runs in every case (`if: always()`); the logs are printed only on failure.
- Any other suite (REST Assured against the running container, k6, Karate) fits the same slot.
- If the API cannot use port 8080 on the runner, publish another port in the compose file and use it in the wait loop.

---

## Runner: `ubuntu-latest` and its next migration

`ubuntu-latest` is deliberate. GitHub moves that label from Ubuntu 24.04 to **26.04 between 2026-10-19 and 2026-11-19** (Node 22 → 24, Docker 28 → 29, Docker Compose 2 → 5). A build that starts failing in that window with no code change is the image: pin `runs-on: ubuntu-24.04` while you investigate, or move to `ubuntu-26.04` once a run is green there.

---

## Complete example — build, test, image, container test, Docker Hub

The example is written for Maven. With Gradle, swap the `cache`, add the `chmod` step and use `./gradlew clean build` exactly as in stages 1–2.

```yaml
name: Continuous Integration and Delivery with GitHub Actions

on:
  push:
    branches: [ "main" ]

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
    - uses: actions/checkout@v7

    - name: Login to Docker Hub
      uses: docker/login-action@v4
      with:
        username: ${{ secrets.DOCKER_USERNAME }}
        password: ${{ secrets.DOCKER_ACCESS_TOKEN }}

    - name: Setup Java
      uses: actions/setup-java@v6
      with:
        java-version: '25'
        distribution: 'temurin'
        cache: 'maven'

    - name: Build Application
      run: mvn clean package

    - name: Docker Compose Build
      run: docker compose build

    - name: Start the API and the database
      run: docker compose up -d

    - name: Wait for the API
      run: |
        for _ in $(seq 1 40); do
          if curl -fsS -o /dev/null http://localhost:8080/swagger-ui/index.html; then
            echo "API is up"
            exit 0
          fi
          sleep 3
        done
        echo "API did not start in time"
        docker compose logs
        exit 1

    - name: Postman tests with Newman
      run: |
        npx --yes newman@6.2.2 run Collections/*.postman_collection.json \
          -e Collections/MY_API.postman_environment.json \
          --working-dir Collections

    - name: Show the logs of the containers
      if: failure()
      run: docker compose logs

    - name: Stop the API and the database
      if: always()
      run: docker compose down -v

    - name: Push to Docker Hub
      run: |
        docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest \
                   ${{ secrets.DOCKER_USERNAME }}/my-app:${{ github.run_id }}

        docker push ${{ secrets.DOCKER_USERNAME }}/my-app:latest
        docker push ${{ secrets.DOCKER_USERNAME }}/my-app:${{ github.run_id }}
```
Drop the four container-test steps for a pipeline without stage 5; drop the login/push for stage 1–3.

**Validate the workflow before pushing** with `actionlint`: `docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint` (it reads `.github/workflows/*.yml`).

---

## Multi-job variant — split into build-test / image-test / publish

Answering "multiple jobs" to the question above splits the one `build:` job into three, each on its own runner, wired with `needs:`:

```yaml
name: Continuous Integration and Delivery with GitHub Actions

on:
  push:
    branches: [ "main" ]

jobs:
  build-test:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v7

    - name: Setup Java
      uses: actions/setup-java@v6
      with:
        java-version: '25'
        distribution: 'temurin'
        cache: 'maven'

    - name: Build and test
      run: mvn clean package

  image-test:
    runs-on: ubuntu-latest
    needs: build-test
    steps:
    - uses: actions/checkout@v7

    - name: Setup Java
      uses: actions/setup-java@v6
      with:
        java-version: '25'
        distribution: 'temurin'
        cache: 'maven'

    - name: Rebuild the jar (tests already ran in build-test)
      run: mvn clean package -DskipTests

    - name: Docker Compose Build
      run: docker compose build

    - name: Start the API and the database
      run: docker compose up -d

    - name: Wait for the API
      run: |
        for _ in $(seq 1 40); do
          if curl -fsS -o /dev/null http://localhost:8080/swagger-ui/index.html; then
            echo "API is up"
            exit 0
          fi
          sleep 3
        done
        echo "API did not start in time"
        docker compose logs
        exit 1

    - name: Postman tests with Newman
      run: |
        npx --yes newman@6.2.2 run Collections/*.postman_collection.json \
          -e Collections/MY_API.postman_environment.json \
          --working-dir Collections

    - name: Show the logs of the containers
      if: failure()
      run: docker compose logs

    - name: Stop the API and the database
      if: always()
      run: docker compose down -v

  publish:
    runs-on: ubuntu-latest
    needs: [build-test, image-test]
    steps:
    - uses: actions/checkout@v7

    - name: Setup Java
      uses: actions/setup-java@v6
      with:
        java-version: '25'
        distribution: 'temurin'
        cache: 'maven'

    - name: Rebuild the jar (tests already ran in build-test)
      run: mvn clean package -DskipTests

    - name: Login to Docker Hub
      uses: docker/login-action@v4
      with:
        username: ${{ secrets.DOCKER_USERNAME }}
        password: ${{ secrets.DOCKER_ACCESS_TOKEN }}

    - name: Docker Compose Build
      run: docker compose build

    - name: Push to Docker Hub
      run: |
        docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest \
                   ${{ secrets.DOCKER_USERNAME }}/my-app:${{ github.run_id }}

        docker push ${{ secrets.DOCKER_USERNAME }}/my-app:latest
        docker push ${{ secrets.DOCKER_USERNAME }}/my-app:${{ github.run_id }}
```
- **Each job is a fresh runner** — nothing built in `build-test` survives into `image-test` or `publish` automatically, so both later jobs run `mvn clean package -DskipTests` (recompile + repackage the jar; cheap, no Testcontainers, tests already ran) before their own `docker compose build`. The jar and image `publish` ends up pushing are therefore **independent rebuilds**, presumed equivalent to what `image-test` already exercised only because the build is deterministic given the same commit — never because anything was literally carried over between jobs. This is the same trade-off `erudio-python`'s `github-actions` skill documents for its own default multi-job shape.
- **A tighter version** uploads the jar as a workflow artifact from `build-test` (`actions/upload-artifact@v4`) and downloads it in the other two jobs (`actions/download-artifact@v4`) instead of rerunning Maven — this removes the Maven-rebuild duplication, but `docker compose build` still runs fresh in each job that needs the image, since the image itself was never uploaded anywhere.
- With **Gradle**, replace `mvn clean package` / `mvn clean package -DskipTests` with `./gradlew clean build` / `./gradlew clean build -x test`, `cache: 'gradle'`, and the wrapper-executable-bit step from Stage 1–2 above — in every job that runs it, since the wrapper bit doesn't survive between runners either.

---

## Key rules

- **Ask first** how far the pipeline should go, and — if pushing an image — whether it should be one job or split into several; generate only those stages/jobs.
- **Trigger**: `push` to `main` only — never trigger CD workflows on PRs.
- **Runner**: `ubuntu-latest` (see the migration note); Java distribution `temurin` — not `adopt`.
- **Docker Hub auth**: `DOCKER_ACCESS_TOKEN` (an access token), never the account password.
- **Order**: build → test → image → (start, wait, API suite, stop) → push. The push is last and only runs if everything before it passed.
- **One job (default) vs. multiple jobs**: one job means the jar and image that get pushed are literally the ones just tested — nothing rebuilt; multiple jobs means clearer per-concern separation in the UI at the cost of an independent (presumed-equivalent, not proven-identical) rebuild in every job after the first.
- **Tags**: always both `latest` and `${{ github.run_id }}`.
- **`docker compose down -v`** with `if: always()`; container logs with `if: failure()`.
- **Pin** newman (or any tool run through `npx`) and pin actions to their latest **major**.
- **Testcontainers** needs no setup on `ubuntu-latest` (Docker is preinstalled).
- **Secrets**: never hardcode credentials — always `${{ secrets.SECRET_NAME }}`.
- Registries other than Docker Hub and cloud deploys: `github-actions-cloud`.
