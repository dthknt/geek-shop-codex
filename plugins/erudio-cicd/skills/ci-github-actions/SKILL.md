---
name: ci-github-actions
description: CI/CD workflow skeleton (checkout, build/test, Docker build/push, optional cloud deploy) with per-language setup blocks (Java/Kotlin, .NET, Node.js, Python), a one-job-vs-several-jobs choice once an image is built, and deploy recipes for GKE (Kubernetes), Azure (AKS/Kubernetes, and Container Registry + App Service or Container Apps/non-Kubernetes), AWS (both EKS/Kubernetes and ECS/non-Kubernetes, ECS by a new task definition revision per build), and DigitalOcean (App Platform or DOKS).
---

Before applying this pattern, also read [`../ci-fundamentals/SKILL.md`](../ci-fundamentals/SKILL.md) and, if you also have the `erudio-devops` plugin installed, its `docker-fundamentals` skill — this skill is that same pipeline shape expressed as a GitHub Actions workflow.

**Before generating anything below, run `ci-fundamentals`'s "Before writing any pipeline — ask how far it should go" step** — which stages this pipeline actually needs (build only, +image, +push, +deploy, and to where) is a question to ask the developer, not an assumption to make; if an image is being built, that step's third question (one job vs. several) applies here too — this skill defaults to one job (see [One job vs. several jobs](#one-job-vs-several-jobs)). End the output with that skill's "next steps" checklist too.

# GitHub Actions CI/CD — erudio style

Every workflow follows the same skeleton: **checkout → setup language → build → test → docker build → push to registry → deploy (optional)**. The base target is always Docker Hub. Cloud registry and deploy steps are added on demand per project.

Action versions evolve — always use the latest stable version of each action at the time of writing.

---

## Required GitHub Secrets

| Secret | Purpose |
|---|---|
| `DOCKER_USERNAME` | Docker Hub username |
| `DOCKER_ACCESS_TOKEN` | Docker Hub access token (not password) |
| `GOOGLE_CREDENTIALS` | GCP service account JSON (GKE or Cloud Run) |
| `PROJECT_ID` | GCP project ID (GKE or Cloud Run) |
| `REGISTRY_INFO` | Full GCP Artifact Registry path, e.g. `us-central1-docker.pkg.dev/my-project/my-repo` (GKE or Cloud Run) |
| `AZURE_CREDENTIALS` | Azure service principal JSON (Azure only) |
| `AZURE_REGISTRY` | Azure Container Registry login server, e.g. `myregistry.azurecr.io` (Azure only) |
| `AWS_ACCESS_KEY_ID` | AWS access key (AWS only) |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key (AWS only) |
| `AWS_REGION` | AWS region, e.g. `us-east-1` (AWS only) |
| `ECR_REGISTRY` | Full ECR registry URI (AWS only) |
| `DIGITALOCEAN_ACCESS_TOKEN` | DigitalOcean API token with custom scopes (registry push + app update or cluster read; no delete rights) (DigitalOcean only) |
| `DO_REGISTRY` / `DO_APP_ID` / `DO_CLUSTER_NAME` | DigitalOcean registry name; App Platform app ID, or DOKS cluster name (DigitalOcean only) |

---

## Workflow skeleton

All workflows trigger on push to `main` and run on `ubuntu-latest`.

```yaml
on:
  push:
    branches: [ "main" ]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      # ... steps below
```

---

## Step 1 — Language setup

Pick the block for your language. Use `temurin` distribution for Java — it's the current standard replacing `adopt`.

### Java / Spring Boot
```yaml
- name: Setup Java
  uses: actions/setup-java@v6
  with:
    java-version: '25'
    distribution: 'temurin'
    cache: 'maven'

- name: Build and Test
  run: mvn clean package
  working-directory: ./path/to/project
```

> For integration tests that need a running database (Testcontainers), no extra setup is needed — Testcontainers starts its own container inside the runner. Just make sure Docker is available (it is on `ubuntu-latest` by default).

### Kotlin / Spring Boot
Same as Java — the Kotlin projects of this course build with Maven, so the `mvn clean package` step above applies unchanged (with Gradle, use `./gradlew build` and `cache: 'gradle'`).

### .NET
```yaml
- name: Setup .NET
  uses: actions/setup-dotnet@v6
  with:
    dotnet-version: '10.0.x'

- name: Restore Dependencies
  run: dotnet restore YourSolution.sln
  working-directory: ./path/to/project

- name: Build
  run: dotnet build YourSolution.sln --configuration Release --no-restore
  working-directory: ./path/to/project

- name: Test
  run: dotnet test YourSolution.sln --configuration Release --no-build --logger "console;verbosity=detailed"
  working-directory: ./path/to/project
```

**Integration tests in .NET that need SQL Server** — spin up the container manually before checkout, wait for it to be ready, then create the database:
```yaml
- name: Start SQL Server Container
  run: |
    docker run -d --name sqlserver_test \
      -e "ACCEPT_EULA=Y" \
      -e "MSSQL_SA_PASSWORD=@Admin123" \
      -p 1433:1433 \
      mcr.microsoft.com/mssql/server:2022-latest
    timeout 90s bash -c "until docker exec sqlserver_test /opt/mssql-tools18/bin/sqlcmd \
      -S localhost -U SA -P '@Admin123' -Q 'SELECT 1' -C; do sleep 5; done"

- name: Create Database
  run: |
    docker exec sqlserver_test /opt/mssql-tools18/bin/sqlcmd \
      -S localhost -U SA -P '@Admin123' -C \
      -Q "IF DB_ID('my_db') IS NULL CREATE DATABASE [my_db]"

- name: Checkout Repository Code   # checkout AFTER container is ready
  uses: actions/checkout@v7
```

### Node.js
```yaml
- name: Setup Node.js
  uses: actions/setup-node@v7
  with:
    node-version: 'lts/*'

- name: Install Dependencies
  run: npm install
  working-directory: ./path/to/project

- name: Build and Test
  run: npm run build && npm test
  working-directory: ./path/to/project
```

### Python

If the project is FastAPI + `uv` in the erudio style (check for a `uv.lock`/`pyproject.toml` before assuming `pip`), use `uv` directly rather than `pip install -r requirements.txt` — and prefer the `erudio-python` plugin's own `github-actions` skill instead of this block when that plugin is installed, since it already wires the full quality/api/publish pipeline (lint, types, coverage gate, the real Compose stack, Postman/schemathesis) this generic block does not attempt to replicate:
```yaml
- name: Setup uv
  uses: astral-sh/setup-uv@v9.0.0
  with:
    enable-cache: true
    prune-cache: true

- name: Install Dependencies
  run: uv sync --locked
  working-directory: ./path/to/project

- name: Lint, types, tests
  run: |
    uv run ruff check
    uv run mypy
    uv run pytest --cov --cov-report=term-missing
  working-directory: ./path/to/project
```
A plain `pip`-based project (no `uv`) instead uses:
```yaml
- name: Setup Python
  uses: actions/setup-python@v7
  with:
    python-version: '3.x'

- name: Install Dependencies
  run: pip install -r requirements.txt
  working-directory: ./path/to/project

- name: Test
  run: pytest
  working-directory: ./path/to/project
```

---

## Step 2 — Docker Hub login + build + push (always)

```yaml
- name: Login to Docker Hub
  uses: docker/login-action@v4
  with:
    username: ${{ secrets.DOCKER_USERNAME }}
    password: ${{ secrets.DOCKER_ACCESS_TOKEN }}

- name: Docker Compose Build
  run: docker compose build
  working-directory: ./path/to/project

- name: Push to Docker Hub
  run: |
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest \
               ${{ secrets.DOCKER_USERNAME }}/my-app:${{ github.run_id }}

    docker push ${{ secrets.DOCKER_USERNAME }}/my-app:latest
    docker push ${{ secrets.DOCKER_USERNAME }}/my-app:${{ github.run_id }}
```

Always push two tags: `latest` + `${{ github.run_id }}` for traceability.

---

## Optional stage — test the container before pushing

When the project has an API test suite (for example a Postman collection run with newman), run it against the built image **before** the push, so a broken image is never published. Insert between the image build and the push:

```yaml
- name: Start the API and the database
  run: docker compose up -d

- name: Wait for the API
  run: |
    for _ in $(seq 1 40); do
      if curl -fsS -o /dev/null http://localhost:8080/swagger-ui/index.html; then exit 0; fi
      sleep 3
    done
    docker compose logs
    exit 1

- name: API tests with Newman
  run: npx --yes newman@6.2.2 run Collections/*.postman_collection.json -e Collections/env.postman_environment.json --working-dir Collections

- name: Show the logs of the containers
  if: failure()
  run: docker compose logs

- name: Stop the API and the database
  if: always()
  run: docker compose down -v
```
Pin newman (`npx` drifts), wait on a health endpoint rather than sleeping, print the logs only on failure, and tear the containers down with `if: always()`. The pipeline order is build → test → image → container test → push.

**Runner note:** `ubuntu-latest` moves from Ubuntu 24.04 to 26.04 between 2026-10-19 and 2026-11-19 (Node 22 → 24, Docker 28 → 29, Docker Compose 2 → 5). A build that starts failing in that window without a code change is the image: pin `ubuntu-24.04` while you investigate, or move to `ubuntu-26.04` once a run is green there.

---

## One job vs. several jobs

Everything above lives in one `build:` job — the image the "container test" step tests is the exact same one the push step pushes, because they share one runner's Docker daemon. Splitting into `build-test` / `image-test` / `publish` jobs (GitHub Actions jobs are always fresh, isolated runners — nothing carries over automatically) gives a clearer per-concern view in the Checks UI, but every job after the first must reobtain what it needs:

```yaml
jobs:
  build-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      # ... language setup + build + test (Step 1 above)

  image-test:
    runs-on: ubuntu-latest
    needs: build-test
    steps:
      - uses: actions/checkout@v7
      # ... re-run only what's needed to reproduce the build artifact
      #     (e.g. mvn clean package -DskipTests / dotnet build --no-restore / npm ci) — tests already ran
      - name: Docker Compose Build
        run: docker compose build
      # ... optional container-test steps (above)

  publish:
    runs-on: ubuntu-latest
    needs: [build-test, image-test]
    steps:
      - uses: actions/checkout@v7
      # ... rebuild the same way image-test did
      - uses: docker/login-action@v4
        with: { username: "${{ secrets.DOCKER_USERNAME }}", password: "${{ secrets.DOCKER_ACCESS_TOKEN }}" }
      - name: Docker Compose Build
        run: docker compose build
      # ... push (Step 2 above)
```
- **What gets pushed is a second (and third) independent rebuild**, presumed equivalent to what `image-test` already tested only because the build is deterministic given the same commit — never because anything literally carried over between jobs. This is the trade-off `ci-fundamentals`'s "one execution unit vs. several" section describes generically; here it means every later job repeats whatever the language section above needs to regenerate its build output (skipping the test run itself, since that already happened in `build-test`).
- **A tighter version** uploads the build output as a workflow artifact from `build-test` (`actions/upload-artifact@v4`) and downloads it in the other two jobs (`actions/download-artifact@v4`) instead of rerunning the language build — this removes that duplication, but `docker compose build` still runs fresh in each job that needs the image, since the image itself was never uploaded anywhere.
- Default to **one job** unless the developer specifically wants that per-concern separation — every example in this skill assumes one job unless stated otherwise.

---

## Step 3 — Where it runs (add on demand)

### GKE — Google Kubernetes Engine (Kubernetes)

Add after Docker Hub push. Requires `GOOGLE_CREDENTIALS`, `PROJECT_ID`, `REGISTRY_INFO` secrets.

```yaml
- name: Login to Google Cloud
  uses: google-github-actions/auth@v2
  with:
    credentials_json: ${{ secrets.GOOGLE_CREDENTIALS }}

- name: Install GKE Auth Plugin
  run: |
    sudo apt-get update
    sudo apt-get install -y apt-transport-https ca-certificates gnupg curl
    curl -fsSL https://packages.cloud.google.com/apt/doc/apt-key.gpg \
      | gpg --dearmor > /usr/share/keyrings/cloud.google.gpg
    echo "deb [signed-by=/usr/share/keyrings/cloud.google.gpg] \
      https://packages.cloud.google.com/apt cloud-sdk main" \
      | sudo tee /etc/apt/sources.list.d/google-cloud-sdk.list > /dev/null
    sudo apt-get update
    sudo apt-get install -y google-cloud-sdk-gke-gcloud-auth-plugin

- name: Configure GKE Cluster Access
  run: |
    echo "export USE_GKE_GCLOUD_AUTH_PLUGIN=True" >> $GITHUB_ENV
    gcloud container clusters get-credentials erudio-cluster \
      --region us-central1 --project ${{ secrets.PROJECT_ID }}

- name: Configure Artifact Registry Auth
  run: gcloud auth configure-docker us-central1-docker.pkg.dev

- name: Push to Google Artifact Registry
  run: |
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest \
               ${{ secrets.REGISTRY_INFO }}/my-app:latest
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest \
               ${{ secrets.REGISTRY_INFO }}/my-app:${{ github.run_id }}

    docker push ${{ secrets.REGISTRY_INFO }}/my-app:latest
    docker push ${{ secrets.REGISTRY_INFO }}/my-app:${{ github.run_id }}

- name: Deploy to GKE
  run: |
    kubectl set image deployment/my-app \
      my-app=${{ secrets.REGISTRY_INFO }}/my-app:${{ github.run_id }}
    kubectl rollout status deployment my-app
```

**Without Kubernetes (Cloud Run)** — same three secrets as GKE (`GOOGLE_CREDENTIALS`, `PROJECT_ID`, `REGISTRY_INFO`); the service already exists and runs as its own runtime service account, so the pipeline only pushes the image and points the service at the new tag:
```yaml
- name: Login to Google Cloud
  uses: google-github-actions/auth@v2
  with:
    credentials_json: ${{ secrets.GOOGLE_CREDENTIALS }}

- name: Set up gcloud
  uses: google-github-actions/setup-gcloud@v2

- name: Push to Google Artifact Registry
  run: |
    gcloud auth configure-docker us-central1-docker.pkg.dev
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest ${{ secrets.REGISTRY_INFO }}/my-app:latest
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest ${{ secrets.REGISTRY_INFO }}/my-app:${{ github.run_id }}
    docker push ${{ secrets.REGISTRY_INFO }}/my-app:latest
    docker push ${{ secrets.REGISTRY_INFO }}/my-app:${{ github.run_id }}

- name: Deploy to Cloud Run
  run: |
    gcloud run deploy my-app \
      --image ${{ secrets.REGISTRY_INFO }}/my-app:${{ github.run_id }} \
      --region us-central1 \
      --project ${{ secrets.PROJECT_ID }}
```
Add `--no-traffic --tag candidate` to that command to deploy a revision that serves no traffic yet and test it at its own tag URL; a later step (or a person) then moves traffic with `gcloud run services update-traffic my-app --to-tags candidate=100` (or a smaller percentage for a canary). The identity behind `GOOGLE_CREDENTIALS` needs `roles/artifactregistry.writer` on the repository, a Cloud Run deploy role (`roles/run.developer`), `roles/iam.serviceAccountUser` on the service's runtime service account **and** `roles/artifactregistry.reader` on the image repository (Cloud Run requires explicit image access from whoever deploys). Prefer Workload Identity Federation to a downloaded key when the organization blocks key creation: `auth@v2` then takes `workload_identity_provider` and `service_account` instead of `credentials_json`, and the job needs `permissions: { id-token: write, contents: read }`. If you also have the `erudio-infra` plugin, its `/erudio-infra:gcp` skill plans the project, the registry, the service, its runtime identity and that federation.

### Azure

**Kubernetes (AKS)** — same `kubectl set image` shape as GKE, once `az aks get-credentials` has configured the runner's kubeconfig:
```yaml
- name: Login to Azure
  uses: azure/login@v2
  with:
    creds: ${{ secrets.AZURE_CREDENTIALS }}

- name: Get AKS Credentials
  run: az aks get-credentials --resource-group my-rg --name my-aks-cluster

- name: Push to Azure Container Registry
  run: |
    az acr login --name ${{ secrets.AZURE_REGISTRY }}
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest ${{ secrets.AZURE_REGISTRY }}/my-app:${{ github.run_id }}
    docker push ${{ secrets.AZURE_REGISTRY }}/my-app:${{ github.run_id }}

- name: Deploy to AKS
  run: |
    kubectl set image deployment/my-app my-app=${{ secrets.AZURE_REGISTRY }}/my-app:${{ github.run_id }}
    kubectl rollout status deployment/my-app
```

**Without Kubernetes (Container Registry + App Service)** — no cluster, App Service pulls the tag directly:
```yaml
- name: Login to Azure
  uses: azure/login@v2
  with:
    creds: ${{ secrets.AZURE_CREDENTIALS }}

- name: Login to Azure Container Registry
  run: az acr login --name ${{ secrets.AZURE_REGISTRY }}

- name: Push to Azure Container Registry
  run: |
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest \
               ${{ secrets.AZURE_REGISTRY }}/my-app:latest
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest \
               ${{ secrets.AZURE_REGISTRY }}/my-app:${{ github.run_id }}

    docker push ${{ secrets.AZURE_REGISTRY }}/my-app:latest
    docker push ${{ secrets.AZURE_REGISTRY }}/my-app:${{ github.run_id }}

- name: Deploy to Azure
  run: |
    az webapp config container set \
      --name my-app \
      --resource-group my-rg \
      --container-image-name ${{ secrets.AZURE_REGISTRY }}/my-app:${{ github.run_id }}
```

**Without Kubernetes (Azure Container Apps)** — the app pulls from the registry with its own managed identity (granted `AcrPull` when the infrastructure was set up), so the pipeline only pushes the image and points the app at the new tag:
```yaml
- name: Login to Azure
  uses: azure/login@v2
  with:
    creds: ${{ secrets.AZURE_CREDENTIALS }}

- name: Push to Azure Container Registry
  run: |
    az acr login --name ${{ secrets.AZURE_REGISTRY }}
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest ${{ secrets.AZURE_REGISTRY }}/my-app:latest
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest ${{ secrets.AZURE_REGISTRY }}/my-app:${{ github.run_id }}
    docker push ${{ secrets.AZURE_REGISTRY }}/my-app:latest
    docker push ${{ secrets.AZURE_REGISTRY }}/my-app:${{ github.run_id }}

- name: Deploy to Azure Container Apps
  run: |
    az extension add --name containerapp --upgrade
    az containerapp update \
      --name my-app \
      --resource-group my-rg \
      --image ${{ secrets.AZURE_REGISTRY }}/my-app:${{ github.run_id }} \
      --revision-suffix run${{ github.run_id }}
```
`--revision-suffix` gives every deploy a predictable revision name (`my-app--run123456789`), which is what a canary or blue/green split (`az containerapp ingress traffic set --revision-weight …`) refers to afterwards — in **single-revision mode** (the default) the new revision simply replaces the old one once it is healthy, in **multiple-revision** (or **labels**) mode the old one keeps its traffic until you move it. The service principal behind `AZURE_CREDENTIALS` needs a role that can update the Container App (for example `Contributor` on its resource group) in addition to `AcrPush` on the registry. Which mode the app is in, and the `AcrPull` identity, are set when the infrastructure is provisioned — if you also have the `erudio-infra` plugin, its `/erudio-infra:azure` skill plans exactly that.

### AWS

**Kubernetes (EKS)** — same `kubectl set image` shape, once `aws eks update-kubeconfig` has configured the runner's kubeconfig:
```yaml
- name: Configure AWS Credentials
  uses: aws-actions/configure-aws-credentials@v4
  with:
    aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
    aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
    aws-region: ${{ secrets.AWS_REGION }}

- name: Update kubeconfig for EKS
  run: aws eks update-kubeconfig --name my-cluster --region ${{ secrets.AWS_REGION }}

- name: Login to Amazon ECR
  uses: aws-actions/amazon-ecr-login@v2

- name: Push to Amazon ECR
  run: |
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest ${{ secrets.ECR_REGISTRY }}/my-app:${{ github.run_id }}
    docker push ${{ secrets.ECR_REGISTRY }}/my-app:${{ github.run_id }}

- name: Deploy to EKS
  run: |
    kubectl set image deployment/my-app my-app=${{ secrets.ECR_REGISTRY }}/my-app:${{ github.run_id }}
    kubectl rollout status deployment/my-app
```

**Without Kubernetes (ECS)** — no cluster manifest, a managed service instead:
```yaml
- name: Configure AWS Credentials
  uses: aws-actions/configure-aws-credentials@v4
  with:
    aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
    aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
    aws-region: ${{ secrets.AWS_REGION }}

- name: Login to Amazon ECR
  id: login-ecr
  uses: aws-actions/amazon-ecr-login@v2

- name: Push to Amazon ECR
  run: |
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest \
               ${{ steps.login-ecr.outputs.registry }}/my-app:latest
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest \
               ${{ steps.login-ecr.outputs.registry }}/my-app:${{ github.run_id }}

    docker push ${{ steps.login-ecr.outputs.registry }}/my-app:latest
    docker push ${{ steps.login-ecr.outputs.registry }}/my-app:${{ github.run_id }}

- name: Render the task definition with this build's image
  id: render
  uses: aws-actions/amazon-ecs-render-task-definition@v1
  with:
    task-definition: task-definition.json
    container-name: my-app
    image: ${{ steps.login-ecr.outputs.registry }}/my-app:${{ github.run_id }}

- name: Deploy to ECS (new task definition revision)
  uses: aws-actions/amazon-ecs-deploy-task-definition@v2
  with:
    task-definition: ${{ steps.render.outputs.task-definition }}
    cluster: my-cluster
    service: my-service
    wait-for-service-stability: true
```
**Every build registers a new task definition revision that points at that build's unique tag (`${{ github.run_id }}`), never at `latest`** — so the deployed version is traceable, a rollback is "deploy the previous revision", and ECR repositories with immutable tags (`IMMUTABLE_WITH_EXCLUSION`, filter `latest`) work. `task-definition.json` is committed to the repository; produce it once with `aws ecs describe-task-definition --task-definition my-app --query taskDefinition > task-definition.json` (the render action drops the read-only fields itself). The deploy action only registers the revision and updates the service: the **service's own deployment strategy** — rolling with the circuit breaker, or the ECS-native blue/green, canary or linear strategy configured when the service was created — performs the rollout, and `wait-for-service-stability` makes the job wait for it (raise `wait-for-minutes`, default 30, when a strategy's bake time is long). The `latest` push above stays for people browsing the registry; the deploy no longer depends on it. Prefer a short-lived OIDC role (`role-to-assume` with `permissions: { id-token: write, contents: read }`) to stored access keys when the account allows it. If you also have the `erudio-infra` plugin, its `/erudio-infra:aws` skill plans the ECS or EKS target, the IAM roles (including `iam:PassRole` and the GitHub OIDC role) and the registry, and ends with the values this workflow needs.

### DigitalOcean

Same pipeline shape; the registry is DigitalOcean Container Registry and the deploy is **App Platform** (a managed container) or **DOKS** (Kubernetes). `digitalocean/action-doctl@v2` installs `doctl` and authenticates it with the token.
```yaml
- name: Install doctl
  uses: digitalocean/action-doctl@v2
  with:
    token: ${{ secrets.DIGITALOCEAN_ACCESS_TOKEN }}

- name: Log in to DigitalOcean Container Registry
  run: doctl registry login --expiry-seconds 1200

- name: Push to DigitalOcean Container Registry
  run: |
    IMAGE=registry.digitalocean.com/${{ secrets.DO_REGISTRY }}/my-app
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest $IMAGE:latest
    docker tag ${{ secrets.DOCKER_USERNAME }}/my-app:latest $IMAGE:${{ github.run_id }}
    docker push $IMAGE:latest
    docker push $IMAGE:${{ github.run_id }}
```
**App Platform** — the app's spec lives in the repository (`.do/app.yaml`); a release writes the unique tag into it and updates the app. Keep the tag **quoted** in the YAML (`tag: "42"`): a run ID is all digits, YAML would read it as a number and `doctl apps` rejects that.
```yaml
- name: Deploy to App Platform
  run: |
    sed -i -E "s|^( *tag: )\"[^\"]*\"|\1\"${{ github.run_id }}\"|" .do/app.yaml
    doctl apps update ${{ secrets.DO_APP_ID }} --spec .do/app.yaml --wait
```
A deployment whose health check never passes rolls back to the last healthy one on its own, and `--wait` makes the job report the outcome. **DOKS** — same `kubectl set image` shape as every other cluster, once `doctl` has saved the kubeconfig:
```yaml
- name: Deploy to DOKS
  run: |
    doctl kubernetes cluster kubeconfig save ${{ secrets.DO_CLUSTER_NAME }}
    kubectl set image deployment/my-app my-app=registry.digitalocean.com/${{ secrets.DO_REGISTRY }}/my-app:${{ github.run_id }}
    kubectl rollout status deployment/my-app
```
(The cluster must have been integrated with the registry once, `doctl kubernetes cluster registry add <cluster>`, so its nodes can pull the private image.) The token is a long-lived API token, not an OIDC credential — create it with custom scopes and no delete rights, store it only as the secret, and rotate it on a schedule. If you also have the `erudio-infra` plugin, its `/erudio-infra:digitalocean` skill plans the registry, the app or cluster, the database and that token's scopes, and ends with the values this workflow needs.

---

## Complete example — Java + Docker Hub only

The minimal, most common workflow.

```yaml
name: CI/CD with GitHub Actions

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
      working-directory: ./rest-with-spring-boot-and-java-erudio

    - name: Docker Compose Build
      run: docker compose build
      working-directory: .

    - name: Push to Docker Hub
      run: |
        docker tag ${{ secrets.DOCKER_USERNAME }}/rest-with-spring-boot-erudio:latest \
                   ${{ secrets.DOCKER_USERNAME }}/rest-with-spring-boot-erudio:${{ github.run_id }}

        docker push ${{ secrets.DOCKER_USERNAME }}/rest-with-spring-boot-erudio:latest
        docker push ${{ secrets.DOCKER_USERNAME }}/rest-with-spring-boot-erudio:${{ github.run_id }}
```

---

## Key rules

- **Trigger**: always `push` to `main` only — never trigger on PRs in CD workflows.
- **Runner**: always `ubuntu-latest`.
- **Java distribution**: always `temurin` — not `adopt` (deprecated alias).
- **Docker Hub auth**: always `DOCKER_ACCESS_TOKEN` (personal access token), never the account password.
- **Tags**: always push both `latest` and `${{ github.run_id }}` — `run_id` enables rollback to any specific build.
- **`working-directory`**: set explicitly on every `run` step that isn't at the repo root.
- **Testcontainers (Java)**: no extra setup needed — Docker is available on `ubuntu-latest` by default.
- **.NET integration tests**: start the DB container manually *before* `actions/checkout`, wait for readiness with `timeout + bash -c`, then create the database — only then check out the code.
- **Kubernetes vs. not**: GKE/AKS/EKS all end in the same `kubectl set image` + `kubectl rollout status` pair — the cloud-specific part is only how the runner's kubeconfig gets configured. App Service/ECS skip that entirely and let the managed service pull the new tag itself.
- **Cloud deploy steps**: append after the Docker Hub push block. Never replace Docker Hub — always push to both.
- **Secrets**: never hardcode credentials — always `${{ secrets.SECRET_NAME }}`.
- **Action versions**: use the latest stable at the time of writing — pin to major version (`@v7`), not to a specific patch.
- **One job (default) vs. several**: ask once an image is being built — one job means nothing is rebuilt; several jobs means clearer separation at the cost of an independent, presumed-equivalent rebuild in every job after the first (see [One job vs. several jobs](#one-job-vs-several-jobs)).
