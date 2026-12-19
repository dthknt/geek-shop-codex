---
name: ci-fundamentals
description: CI/CD pipeline concepts shared across every platform — the universal checkout→setup→build→test→package→push→deploy shape, trigger conventions (CI vs. CD), secrets/credentials handling, dependency caching, the dual-tag image convention, and the "wait for readiness, not just started" principle for integration-test infrastructure. Platform-agnostic; each ci-* skill is that same shape expressed in one platform's syntax.
---

If you also have the `erudio-devops` plugin installed, read its `docker-fundamentals` skill too — every pipeline below ends by building and pushing the image that skill describes. This skill doesn't depend on it being installed, though; the CI concepts here stand on their own.

# CI/CD Fundamentals — erudio style

Every CI/CD platform — GitHub Actions, Azure Pipelines, Jenkins, AWS CodeBuild, Google Cloud Build, OCI DevOps, GitLab CI, Bitbucket Pipelines — expresses the **same underlying pipeline** in different syntax. Learn the shape once here; each platform-specific skill (`ci-github-actions`, `ci-azure-pipelines`, `ci-jenkins`, `ci-aws`, `ci-gcp`, `ci-oci`, `ci-gitlab`, `ci-bitbucket`) is that shape translated into one tool's YAML/DSL, for both Java/Kotlin and .NET.

---

## The universal shape

```
checkout → setup runtime → build → test → docker build → push to registry → deploy (optional)
```
Every platform below implements exactly these stages — what differs is *how* each stage is declared (a marketplace action, a shell command in a phase, a Jenkinsfile stage block, a container-based Cloud Build step), never the underlying idea.

---

## Before writing any pipeline — ask how far it should go

Use the decisions the developer has already stated about the pipeline stages, registry, deployment target, and job layout. If an applicable decision is missing, ask in the final response and end the turn. Wait for an explicit reply before doing more work or writing any pipeline files.

1. **"How far should this pipeline go?"**
   - **Build + test only** — pure CI, no Docker step at all. Stop here if that's the answer; don't add a Docker section "just in case."
   - **...+ build the Docker image** — validates the image builds in CI, but doesn't publish it anywhere yet (no registry credentials needed).
   - **...+ push to a registry** — and if so, *which* one: Docker Hub, the platform's own registry (ACR/ECR/Artifact Registry/OCIR — whichever this skill's platform provides), or a third-party/other-cloud registry. This changes which login step and which secrets are needed.
   - **...+ deploy** — and if so, *where* (next question).

2. **If deploying, "where does this run?"**
   - **This platform's own non-Kubernetes compute/container service** — name the concrete option for the platform in question (ECS for AWS, App Service or Container Apps for Azure, Cloud Run for GCP, Container Instances for OCI, or a plain SSH-reachable VM for platforms with no managed container service of their own, like Jenkins/GitLab/Bitbucket).
   - **A Kubernetes cluster** — the platform's own managed one (EKS/AKS/GKE/OKE) or an external/self-managed one reachable via a kubeconfig. Either way the actual deploy command is the same `kubectl set image` + `kubectl rollout status` pair — only how the kubeconfig gets onto the runner differs.

3. **If the Docker image stage or later was chosen, "should this run as one execution unit end-to-end, or split into several per concern?"** — independent of which platform or which language, this is the same real trade-off everywhere: **one unit** builds the image once and reuses that exact image for every later step (test it, then push it — nothing rebuilt, so "tested" and "shipped" are provably the same artifact); **several units** give a clearer per-concern view (one green/red mark per concern instead of one for the whole pipeline) but, because most platforms don't share a filesystem or Docker daemon between execution units, whichever unit needs the image again generally has to rebuild it independently — presumed equivalent to the one already tested because the build is deterministic given the same commit, never proven identical, unless the pipeline explicitly passes the built artifact/image forward (an artifact upload/download, or a push to a scratch/staging tag that a later unit only re-tags and promotes — heavier, and worth doing only when that byte-for-byte guarantee actually matters, e.g. a compliance/audit requirement).

   What "one execution unit" and "several" are actually called differs per platform — the *decision* is what to ask about; the platform-specific skill below spells out the concrete syntax:

   | Platform | One unit | Several units | Shares a filesystem/daemon across units? |
   |---|---|---|---|
   | GitHub Actions | One `job` | Several `jobs` (`needs:`) | No — each job is a fresh runner |
   | GitLab CI | One `stage` with one `job` | Several `stages`/`jobs` | No — each job is a fresh runner unless it explicitly caches/passes artifacts |
   | Bitbucket Pipelines | One `step` | Several `step`s (optionally grouped under `stage`s) | No — each step is a fresh container |
   | Azure Pipelines | One `job` in one `stage` | Several `jobs`/`stages` | No — same as GitHub Actions/GitLab |
   | Jenkins (declarative) | Stages share the pipeline's default `agent` | Stages given their own `agent` | **Yes, by default** — every `stage` runs on the same workspace/agent unless one is given a different `agent` explicitly, so nothing is rebuilt unless you *ask* Jenkins to use separate agents |
   | AWS CodeBuild | `phases:` within one build (there is no native multi-job concept) | Chaining separate CodeBuild projects via CodePipeline | No — a second CodeBuild project is a wholly separate execution with its own fresh environment |
   | Google Cloud Build | `steps:` within one build (already sequential, single execution) | Multiple builds/triggers chained | No — a separate build/trigger is a fresh environment |
   | OCI DevOps | N/A — build and deploy are already two separate Pipeline *resources* by platform design | (this is already the default shape here) | No — separate pipeline resources don't share anything automatically |

   Recommend **one execution unit** for the image build and later stages. If the developer explicitly delegates the job layout to you, use that recommendation. Jenkins stages can share the same workspace and agent, allowing them to reuse the build.

Generate **only** the stages the answers call for — a "build + test only" answer means the resulting pipeline file has no Docker, no registry login, and no deploy section whatsoever, not a fuller pipeline with those steps commented out or left empty.

## After generating — always end with next steps

No generated pipeline is complete on its own — some setup always has to happen outside the repo (creating a secret, granting IAM/RBAC access, configuring a webhook). Every `ci-*` skill ends its output with a short, concrete list covering:

- **Exactly which secrets/variables still need to be created**, by name, in that platform's UI or CLI — quoting straight from that skill's own "Required variables" section, not a generic "configure your secrets" reminder.
- **How to trigger the first run** (push to the branch the trigger watches, or manually run the pipeline if the platform supports that).
- **What to check once it succeeds** — the image actually appears in the target registry with both tags, and, if a deploy stage ran, that `kubectl rollout status` (or the platform's own deploy command) reported success, not just that the pipeline job itself turned green.

- **What to do next, as an option.** If the deploy target (registry, App Service/Container Apps/ECS/Cloud Run, Kubernetes cluster) does not exist yet — or the developer says they don't know the names to put in the secrets — say that the separate `erudio-infra` plugin (when it is visible in the session; otherwise just say a provisioning plugin exists) can plan that infrastructure and will hand back exactly the names this pipeline needs. If the project is not containerized yet, point at the matching `erudio-devops` `docker-*` skill instead. Offer it in one sentence; never start it unasked.

A developer should never be handed a pipeline file with no idea what manual setup it still silently depends on.

---

## Triggers — CI vs. CD

Two different jobs, often confused as one:

- **CI (continuous integration)**: runs on every push/PR to validate the code still builds and passes tests. Safe to run on any branch, any PR — it never touches production.
- **CD (continuous delivery/deployment)**: builds an image, pushes it to a registry, and optionally deploys it. Only runs on push to the main/release branch — **never** on a pull request from an untrusted branch, since CD steps use real credentials.

Every platform has this distinction expressed differently (`on: push: branches: [main]` in GitHub Actions, a branch filter in Azure Pipelines' `trigger:`, a webhook branch filter in Jenkins, a CodeBuild/CodePipeline source trigger, a Cloud Build trigger's branch regex, an OCI DevOps trigger's branch filter) — the *principle* (build+test always, deploy only from a trusted branch) is what to get right first, syntax second.

---

## Secrets and credentials — never hardcode

Every platform has a secure secret store, and every pipeline references credentials through it — never as a literal string in the pipeline file, which would leak in the repo's history and in every log line that happens to print it:

| Platform | Secret mechanism |
|---|---|
| GitHub Actions | Repository/organization **Secrets**, referenced as `${{ secrets.NAME }}` |
| Azure Pipelines | **Variable groups** (optionally backed by Azure Key Vault), referenced as `$(NAME)` |
| Jenkins | **Credentials** store (Credentials Binding plugin), bound with `withCredentials([...])` |
| AWS CodeBuild | **Secrets Manager** / **Parameter Store**, referenced in the `env.secrets-manager`/`parameter-store` section of `buildspec.yml`, or an IAM role with no long-lived keys at all |
| Google Cloud Build | **Secret Manager**, referenced via `availableSecrets` + `secretEnv`, or a service account with no exported keys |
| OCI DevOps | **Vault** secrets, referenced under `env.vaultVariables` in `build_spec.yaml` |

The registry credential and the cloud deploy credential are always two *separate* secrets/roles — a Docker Hub token doesn't grant cloud deploy access, and vice versa.

---

## Dependency caching

Every platform can cache a language's dependency directory between runs, so a rebuild doesn't re-download the same packages every time:

| Stack | What gets cached |
|---|---|
| Java/Kotlin (Maven) | `~/.m2/repository` |
| Java/Kotlin (Gradle) | `~/.gradle/caches` |
| .NET (NuGet) | `~/.nuget/packages` |
| Node.js | `node_modules` (or the npm/yarn cache directory) |
| Python (`uv`) | `uv`'s own wheel cache — `astral-sh/setup-uv`'s `enable-cache: true` handles this on GitHub Actions directly; a plain `pip` project caches `~/.cache/pip` instead |

The mechanism differs per platform (a built-in `cache:` option on a setup action, an explicit cache task/step, a Docker layer cache for container-based systems) — the *effect* (skip re-downloading unchanged dependencies) is identical everywhere.

---

## The dual-tag image convention

Every pipeline pushes **two tags** for the same image: a stable/floating tag (`latest`) for "whatever's current", and a unique, immutable tag tied to *this specific build* for traceability and rollback:

| Platform | Unique build identifier |
|---|---|
| GitHub Actions | `${{ github.run_id }}` |
| Azure Pipelines | `$(Build.BuildId)` |
| Jenkins | `${env.BUILD_NUMBER}` |
| AWS CodeBuild | `$CODEBUILD_BUILD_NUMBER` (or `$CODEBUILD_RESOLVED_SOURCE_VERSION` for the exact commit) |
| Google Cloud Build | `$BUILD_ID` |
| OCI DevOps | `${OCI_BUILD_RUN_ID}` |

A deploy step always references the **unique** tag, never `latest` — `latest` is for humans browsing a registry, not for what a rollback command should point at (you can't roll back to "latest", it keeps moving).

---

## Integration-test infrastructure — wait for *ready*, not just *started*

Same principle as `docker-compose-fundamentals`'s `depends_on` note, and it matters even more in CI: starting a database container takes a moment, and a test suite that connects before it's actually accepting connections fails intermittently — differently on every run, which is the worst kind of flaky. Every platform needs an explicit wait loop (poll a health command until it succeeds, with a timeout) between "container started" and "run the tests" — never a fixed `sleep N` guess, and never skip the wait because "it usually works."

Testcontainers-based test suites (the Java skills in this repo) are the one common exception for the *unit/integration* stage — the test suite starts and waits for its own container itself, so the pipeline doesn't need this step there; it applies when the CI job starts test infrastructure itself, as ASP.NET's SQL Server integration tests do.

It also applies to an **optional "test the built container" stage**: after the image is built, start it with its database (`docker compose up -d`), wait for the API's health endpoint (a public readiness URL, never a fixed `sleep`), run an API suite against it (for example a Postman collection with a **pinned** newman), print the container logs only on failure, always tear the containers down, and only then push — so a broken image is never published. The order becomes build → test → image → container test → push.

---

## Deploy step — same shape everywhere

```
authenticate to the cloud → push the image to the cloud's registry → tell the orchestrator to use the new tag
```
Whether that's `kubectl set image` (Kubernetes/GKE/AKS/OKE), an ECS `update-service --force-new-deployment`, or an App Service/Cloud Run "deploy this image" CLI call, the shape is identical: the image already exists in a registry the target platform can pull from, and the deploy step's only job is to point the running service at the new tag.

---

## Key rules

- Every platform implements the same six stages — learn the shape once, translate the syntax per platform.
- CD steps run only on push to the trusted branch — never on a PR, regardless of platform.
- Credentials always come from the platform's secret store — never hardcoded, never committed, never printed to logs.
- Cache the language's dependency directory — the mechanism differs, the goal (skip redundant downloads) doesn't.
- Always push both a stable tag and a unique build-identifier tag; deploy steps reference the unique one, never `latest`.
- A database (or any stateful dependency) needs an explicit readiness wait before tests run — a fixed `sleep` is a guess, not a check.
- Once an image is being built, ask one execution unit vs. several — every platform answers a different real question with that choice except Jenkins, where stages already share a workspace by default and nothing is rebuilt either way.
