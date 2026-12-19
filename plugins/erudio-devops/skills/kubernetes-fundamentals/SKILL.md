---
name: kubernetes-fundamentals
description: Kubernetes core concepts (Pods, ReplicaSets, Deployments, Services) and the erudio manifest pattern — one YAML per service with Deployment + Service + ConfigMap, RollingUpdate strategy, imagePullPolicy, health probes, and the common kubectl commands. Stack-agnostic; the exact health-probe path and connection-string format come from the relevant stack-specific docker skill.
---

Before applying this pattern, also read [`../docker-fundamentals/SKILL.md`](../docker-fundamentals/SKILL.md) — Kubernetes runs the same container images Docker builds; it doesn't replace that layer, it orchestrates it.

# Kubernetes Fundamentals — erudio style

---

## Core concepts

| Concept | What it is |
|---|---|
| **Pod** | The smallest deployable unit — one or more containers that always run together, on the same node, sharing network and storage. Almost always exactly one container per Pod in this style — multi-container Pods are an advanced pattern, not the default. |
| **ReplicaSet** | Ensures a specified number of identical Pod replicas are running at all times — replaces a Pod automatically if it dies. You rarely create one directly; a Deployment manages it for you. |
| **Deployment** | Declares the *desired state* of an application (image, replica count, update strategy) and manages the underlying ReplicaSet to get there — including rolling out new versions without downtime. This is the resource you actually create and update. |
| **Service** | A stable network identity (a name + IP) in front of a set of Pods, since individual Pods are ephemeral and get new IPs when recreated. Other Pods (and, depending on `type`, the outside world) reach the application through the Service, never through a Pod's own IP directly. |
| **ConfigMap** | Externalized, non-secret configuration (env vars, config files) — injected into a Pod at runtime, decoupled from the container image so the same image can run with different config in different environments. |

```
Deployment (desired state: image X, replicas: 2)
      │  manages
      ▼
ReplicaSet (ensures 2 Pods exist)
      │  owns
      ▼
Pod ──────── Pod            ← ephemeral, recreated on failure
   ▲              ▲
   └────┬─────────┘
        │ stable entry point
     Service                ← other Pods / external traffic connect here
```

---

## Manifest pattern — one YAML per service

Each service gets a single file with three resources, in this order, separated by `---`: **Deployment → Service → ConfigMap**. Always omit runtime-generated fields (`creationTimestamp`, `resourceVersion`, `uid`, `status`, `clusterIP`, etc.) — Kubernetes manages those; committing them causes conflicts on re-apply.

### Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  labels:
    app: my-service
  name: my-service
  namespace: default
spec:
  replicas: 2
  selector:
    matchLabels:
      app: my-service
  strategy:
    rollingUpdate:
      maxSurge: 25%
      maxUnavailable: 25%
    type: RollingUpdate
  template:
    metadata:
      labels:
        app: my-service
    spec:
      containers:
      - name: my-service
        image: leandrocgsi/my-service:latest
        imagePullPolicy: IfNotPresent
        envFrom:
          - configMapRef:
              name: my-service
        readinessProbe:
          httpGet:
            port: 8080
            path: /health   # exact path is stack-specific — see below
        livenessProbe:
          httpGet:
            port: 8080
            path: /health
      restartPolicy: Always
```

- `replicas: 2` as the default starting point.
- `strategy.type: RollingUpdate` always — never `Recreate`. `maxSurge`/`maxUnavailable` at `25%` each is the balanced default (some capacity added, some allowed unavailable, during a rollout).
- `imagePullPolicy: IfNotPresent` — skips re-pulling an image already cached on the node; combine with an explicit new tag (not `latest`) when you need to force a pull.
- `envFrom.configMapRef` for two or more env vars; a plain inline `env:` list for just one or two.
- **Health probe path is stack-specific** — Spring Boot uses Actuator (`/actuator/health/readiness`), ASP.NET uses a manually registered `/health` endpoint (`app.MapHealthChecks("/health")` — omit the probes entirely if that's not registered), Node.js/Express needs an explicit route you write yourself. Check the relevant `docker-*` skill for the exact path, or omit `readinessProbe`/`livenessProbe` entirely if the service doesn't expose one — Kubernetes falls back to a TCP socket check.

### Service

```yaml
apiVersion: v1
kind: Service
metadata:
  labels:
    app: my-service
  name: my-service
  namespace: default
spec:
  allocateLoadBalancerNodePorts: true
  externalTrafficPolicy: Cluster
  internalTrafficPolicy: Cluster
  ipFamilies:
    - IPv4
  ipFamilyPolicy: SingleStack
  ports:
    - nodePort: 32100   # omit for auto-assignment
      port: 8080
      protocol: TCP
      targetPort: 8080
  selector:
    app: my-service
  sessionAffinity: None
  type: LoadBalancer
```
`type: LoadBalancer` always. `selector.app` must match the Deployment's Pod template labels exactly — that's the only thing connecting a Service to its Pods. Expose only the plain application port (HTTP) here; TLS termination is an ingress/load-balancer concern, not something a Pod's Service manifest needs to handle.

### ConfigMap

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: my-service
  namespace: default
data:
  OTHER_SERVICE_URI: http://other-service   # service name as hostname
  DB_URL: "<connection string — format is stack-specific, see docker-* skill>"
```
Reference it from the Deployment via `envFrom.configMapRef.name`. **Inter-service communication always uses the Kubernetes Service name as hostname** — never a Pod IP, never `localhost`. A database on the host machine (not containerized) is reached via `host.docker.internal`; a database running as its own Kubernetes Service is reached via that Service's name — same principle as Docker Compose.

---

## Useful `kubectl` commands

```bash
kubectl apply -f deployment.yml                          # create/update from a manifest
kubectl get pods                                          # list pods
kubectl get services                                      # list services + external IPs/ports
kubectl describe pod {pod-name}                           # detailed status of one pod — first stop when debugging
kubectl logs -f deployment/my-service                     # stream logs
kubectl exec -it {pod-name} -- env                        # verify env vars injected from a ConfigMap
kubectl rollout status deployment my-service              # watch a rollout complete
kubectl rollout restart deployment my-service              # force re-pull + recreate pods
kubectl set image deployment/my-service my-service=leandrocgsi/my-service:{tag}   # update the running image — the core of a CI/CD deploy step
```
`kubectl set image` is the command a GitHub Actions CD step actually runs — the manifest committed to the repo can keep `latest` or a stable baseline tag; the real version in production is whatever the last `set image` call pushed.

---

## Key rules

- One file per service: `Deployment` + `Service` + `ConfigMap`, in that order, separated by `---`.
- Always `namespace: default` unless the project has a reason for something else.
- `RollingUpdate` always — never `Recreate`.
- `imagePullPolicy: IfNotPresent` always.
- `envFrom.configMapRef` for 2+ env vars; inline `env` only for exactly one.
- Health probe path and the config-key naming convention (flat vs. a `__`-style separator) are **stack-specific** — confirm against the matching `docker-*` skill before writing one, never assume Spring Boot's Actuator path applies to a different stack.
- Inter-service calls always use the Kubernetes Service name as hostname.
- Never commit runtime-generated fields (`uid`, `resourceVersion`, `clusterIP`, `status`, `creationTimestamp`).
- The image tag in the committed manifest is a baseline — the actual deployed version is set by `kubectl set image` in the CD pipeline, not by editing the YAML on every release.
