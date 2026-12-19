---
name: ci-gitlab
description: GitLab CI (.gitlab-ci.yml) — the same checkout(implicit)→setup→build→test→docker build→push→deploy shape as every other platform, for both Java/Kotlin and .NET, with the required CI/CD variables, a note on this platform's native "artifacts" mechanism vs. collapsing everything into one job, and both a generic kubectl (Kubernetes) and an SSH/docker-run (non-Kubernetes) deploy target.
---

Before applying this pattern, also read [`../ci-fundamentals/SKILL.md`](../ci-fundamentals/SKILL.md) and, if you also have the `erudio-devops` plugin installed, its `docker-fundamentals` skill — this skill is that same pipeline shape expressed as `.gitlab-ci.yml`.

**Before generating anything below, run `ci-fundamentals`'s "Before writing any pipeline — ask how far it should go" step** — which stages this pipeline actually needs (build only, +image, +push, +deploy, and to where) is a question to ask the developer, not an assumption to make. End the output with that skill's "next steps" checklist too.

# CI/CD with GitLab CI — erudio style

GitLab CI organizes work into **stages**, each containing one or more **jobs** that run in parallel; jobs in a later stage wait for every job in the stage before it. The pipeline shape is the same as everywhere else: **checkout (implicit) → setup/build → test → docker build → push → deploy (optional)**.

Docker-based jobs need `docker:dind` (Docker-in-Docker) as a service — GitLab runners don't have a Docker daemon available by default the way GitHub/Azure hosted runners do.

---

## Required CI/CD variables

Create these under **Settings → CI/CD → Variables**. Mark anything secret as **Masked** (hides the value in job logs) and **Protected** (only exposed to pipelines running on protected branches/tags — always protect deploy credentials):

| Variable | Purpose |
|---|---|
| `DOCKERHUB_USERNAME` | Docker Hub username |
| `DOCKERHUB_TOKEN` (masked, protected) | Docker Hub access token |
| `KUBE_CONFIG` (masked, protected, File type) | Kubeconfig for `kubectl` access, when deploying to Kubernetes |
| `DEPLOY_SSH_KEY` (masked, protected, File type) | SSH private key, when deploying without Kubernetes |
| `DEPLOY_HOST` | Target host for the SSH deploy |

---

## Pipeline skeleton

```yaml
stages:
  - build
  - test
  - package
  - deploy

variables:
  DOCKER_TLS_CERTDIR: "/certs"

default:
  image: docker:24
  services:
    - docker:24-dind
```
`workflow:rules` (or the simpler `only`/`except`, on older syntax) controls which branches actually run — the CD equivalent of GitHub's `on: push: branches: [main]`:
```yaml
deploy:
  stage: deploy
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'
  # ...
```
Jobs with no `rules`/`only` restriction run on every push and every merge request — exactly the CI-only behavior wanted for build/test stages.

---

## Language setup

### Java / Kotlin / Spring Boot
```yaml
build:
  stage: build
  image: maven:3.9-eclipse-temurin-25
  cache:
    key: maven-cache
    paths:
      - .m2/repository
  script:
    - mvn -Dmaven.repo.local=.m2/repository clean package
```
The job's `image:` **is** the toolchain, same principle as Cloud Build — no separate "setup Java" step, just pick an image that already has the JDK **and Maven** (`maven:3.9-eclipse-temurin-25`; the plain `eclipse-temurin` images have no `mvn`).

### .NET
```yaml
build:
  stage: build
  image: mcr.microsoft.com/dotnet/sdk:10.0
  script:
    - dotnet restore YourSolution.sln
    - dotnet build YourSolution.sln --configuration Release --no-restore
    - dotnet test YourSolution.sln --configuration Release --no-build
```

**Integration tests needing SQL Server** — declare it as a `services:` entry for the job (GitLab starts it as a linked container, reachable by its service name as hostname) and still wait for readiness before testing — a linked service being scheduled isn't the same as it accepting connections yet:
```yaml
test:
  stage: test
  image: mcr.microsoft.com/dotnet/sdk:10.0
  services:
    - name: mcr.microsoft.com/mssql/server:2022-latest
      alias: sqlserver
      variables:
        ACCEPT_EULA: "Y"
        MSSQL_SA_PASSWORD: "@Admin123"
  script:
    - apt-get update && apt-get install -y mssql-tools18 --no-install-recommends
    - timeout 90 bash -c 'until sqlcmd -S sqlserver -U SA -P "@Admin123" -Q "SELECT 1" -C; do sleep 5; done'
    - sqlcmd -S sqlserver -U SA -P "@Admin123" -C -Q "IF DB_ID('my_db') IS NULL CREATE DATABASE [my_db]"
    - dotnet test YourSolution.sln --configuration Release --no-build
```

---

## Docker build + push (Docker Hub)

```yaml
package:
  stage: package
  script:
    - echo "$DOCKERHUB_TOKEN" | docker login -u "$DOCKERHUB_USERNAME" --password-stdin
    - docker build -t $DOCKERHUB_USERNAME/my-app:latest -t $DOCKERHUB_USERNAME/my-app:$CI_PIPELINE_IID .
    - docker push $DOCKERHUB_USERNAME/my-app:latest
    - docker push $DOCKERHUB_USERNAME/my-app:$CI_PIPELINE_IID
```
`$CI_PIPELINE_IID` — a per-project incrementing pipeline number, this platform's unique build identifier (`$CI_COMMIT_SHORT_SHA` is the alternative when a commit-traceable tag matters more).

---

## Where it runs

### Kubernetes target — generic `kubectl`

Works against any cluster (GKE, AKS, EKS, OKE, self-managed):
```yaml
deploy-k8s:
  stage: deploy
  image: bitnami/kubectl:latest
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'
  script:
    - kubectl set image deployment/my-app my-app=$DOCKERHUB_USERNAME/my-app:$CI_PIPELINE_IID --kubeconfig $KUBE_CONFIG
    - kubectl rollout status deployment/my-app --kubeconfig $KUBE_CONFIG
```
`$KUBE_CONFIG` is a **File-type** variable — GitLab writes its content to a temp path and exposes that path as the variable's value, so `--kubeconfig $KUBE_CONFIG` points `kubectl` straight at it. GitLab also has a native **Kubernetes agent** integration for a more managed connection; the plain kubeconfig approach above works identically regardless of which cloud's cluster it is.

### Without Kubernetes — SSH + `docker run`

```yaml
deploy-ssh:
  stage: deploy
  image: alpine:latest
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'
  before_script:
    - apk add --no-cache openssh-client
    - eval $(ssh-agent -s)
    - echo "$DEPLOY_SSH_KEY" | ssh-add -
    - mkdir -p ~/.ssh && chmod 700 ~/.ssh
  script:
    - ssh -o StrictHostKeyChecking=no deploy@$DEPLOY_HOST "
        docker pull $DOCKERHUB_USERNAME/my-app:$CI_PIPELINE_IID &&
        docker stop my-app || true &&
        docker rm my-app || true &&
        docker run -d --name my-app -p 8080:8080 --restart always $DOCKERHUB_USERNAME/my-app:$CI_PIPELINE_IID
      "
```

---

## One job vs. several jobs

The skeleton above already uses **several jobs** across four stages (`build`/`test`/`package`/`deploy`) — GitLab's own model always groups jobs into stages, so this is the platform-native shape, not an extra choice layered on top the way it is on GitHub Actions/Azure. What matters, per `ci-fundamentals`'s "one execution unit vs. several": **jobs are still isolated, fresh runners** with nothing shared automatically — the `package` job's `docker build .` above works without needing the `build` job's jar only because the project's Dockerfile is itself multi-stage (it rebuilds from source inside `docker build`, see `docker-and-docker-compose`). A project using the *simple* (`COPY target/*.jar`) Dockerfile instead needs the jar to physically exist in `package`'s job — GitLab's native mechanism for that is `artifacts:`, not a rebuild:

```yaml
build:
  stage: build
  script:
    - mvn -Dmaven.repo.local=.m2/repository clean package
  artifacts:
    paths:
      - target/*.jar
    expire_in: 1 hour

package:
  stage: package
  script:
    - docker build -t $DOCKERHUB_USERNAME/my-app:latest .   # target/*.jar is already there, passed from build
```
`artifacts:` uploads the listed paths to GitLab after the job and makes them available in the working directory of every job in a later stage automatically — no `download`/explicit fetch step needed, unlike Azure's `download:` or GitHub's `download-artifact`. `expire_in` keeps them from accumulating in GitLab's artifact storage forever.

For the developer who wants the simplest possible file instead, collapse `build`/`test`/`package` into one job under one stage — nothing to pass between jobs because nothing left the one runner:
```yaml
stages:
  - build
  - deploy

build:
  stage: build
  script:
    - mvn -Dmaven.repo.local=.m2/repository clean package
    - echo "$DOCKERHUB_TOKEN" | docker login -u "$DOCKERHUB_USERNAME" --password-stdin
    - docker build -t $DOCKERHUB_USERNAME/my-app:latest -t $DOCKERHUB_USERNAME/my-app:$CI_PIPELINE_IID .
    - docker push $DOCKERHUB_USERNAME/my-app:latest
    - docker push $DOCKERHUB_USERNAME/my-app:$CI_PIPELINE_IID
```
Either way, the Docker image itself is only ever built once per job that needs it — `artifacts:` carries the *jar* forward when using the simple Dockerfile, it never carries a built image between jobs (there is no GitLab-native mechanism for that; a scratch registry push-and-repull is the only way to make two jobs share one literal image, and is worth it only when that byte-for-byte guarantee actually matters).

---

## Key rules

- `rules: - if: '$CI_COMMIT_BRANCH == "main"'` on the deploy job only — build/test jobs run unrestricted, deploy doesn't.
- `docker:dind` as a `services:` entry on every job that runs `docker` commands — the runner has no daemon of its own otherwise.
- Deploy credentials (`KUBE_CONFIG`, `DEPLOY_SSH_KEY`) always **Masked** and **Protected** — protected keeps them out of pipelines on non-protected branches entirely, not just hidden from logs.
- `$CI_PIPELINE_IID` (or `$CI_COMMIT_SHORT_SHA`) is the unique tag — always what a deploy job references, never `latest`.
- A `services:` container (like the SQL Server example) is reachable by its `alias` as hostname — but still needs an explicit readiness wait, same as `depends_on` elsewhere.
- Kubernetes deploys are cluster-agnostic here — the only cloud-specific part is generating the `KUBE_CONFIG` variable once.
- **Stages are the platform-native default here** (unlike GitHub Actions/Azure, which default to one job) — jobs are still isolated runners, so use `artifacts:` to carry a jar forward to a later stage when using the simple Dockerfile, and know that the Docker image itself always gets built fresh in whichever job builds it (see [One job vs. several jobs](#one-job-vs-several-jobs)).
