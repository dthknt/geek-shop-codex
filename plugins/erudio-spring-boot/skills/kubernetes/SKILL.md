---
name: kubernetes
description: Per-service Kubernetes manifests for a Spring Boot 4 service (Deployment with startup/readiness/liveness probes via Actuator, Service, ConfigMap/Secret), how to enable the Actuator probes and keep them reachable through Spring Security, database-specific settings, and common kubectl commands.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences (database), the base package layout and the code style conventions.

# Kubernetes Deployments — erudio style

Each service gets a single YAML file with three resources in order: `Deployment` → `Service` → `ConfigMap` (when env vars are externalized). Resources separated by `---`.

Always omit runtime-generated fields (`creationTimestamp`, `resourceVersion`, `uid`, `status`, `clusterIP`, etc.) — those are managed by Kubernetes, not by you.

---

## Deployment

- `replicas: 2` as default.
- `RollingUpdate` strategy with `maxSurge: 25%` / `maxUnavailable: 25%`.
- `imagePullPolicy: IfNotPresent` — avoids unnecessary pulls when the image is already cached.
- `restartPolicy: Always`.
- Env vars via `envFrom.configMapRef` when there are multiple variables; inline `env` block for one or two vars.
- Health probes via Spring Actuator: `startupProbe`, `readinessProbe` on `/actuator/health/readiness` and `livenessProbe` on `/actuator/health/liveness` — three different questions, so the liveness probe must **not** reuse the readiness path. See "Enabling the probes in the application".
- Strip all auto-generated fields from `metadata` — keep only `annotations`, `labels`, `name`, `namespace`.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  annotations:
    deployment.kubernetes.io/revision: "1"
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
        startupProbe:
          httpGet:
            port: 8080
            path: /actuator/health/liveness
          periodSeconds: 5
          failureThreshold: 30
        readinessProbe:
          httpGet:
            port: 8080
            path: /actuator/health/readiness
        livenessProbe:
          httpGet:
            port: 8080
            path: /actuator/health/liveness
      restartPolicy: Always
```

---

## Enabling the probes in the application

The manifests above only work if the application exposes the probe endpoints. Nothing in a plain Spring Boot web project does — add Actuator (see also `observability`, if you have it):

1. **Dependency** (managed by the BOM): `org.springframework.boot:spring-boot-starter-actuator`.
2. **Configuration** — turn the probe groups on and expose only health:
```yaml
management:
  endpoint:
    health:
      probes:
        enabled: true
  endpoints:
    web:
      exposure:
        include: health
```
   (Kubernetes enables the probe groups automatically when it detects the platform; setting `probes.enabled: true` makes them available on a local machine, in Docker and in CI too.)
3. **Spring Security** (when the project uses it — see `authentication`): anything not matched is denied, so add the health endpoints to the public routes:
```java
.requestMatchers(
    "/auth/signin",
    "/auth/refresh/**",
    "/auth/createUser",
    "/swagger-ui/**",
    "/v3/api-docs/**",
    "/actuator/health/**"
).permitAll()
```
   Every other Actuator endpoint (`/actuator/metrics`, `/actuator/info`…) stays denied (403) unless you permit it deliberately.

What the endpoints answer (checked on a running application): `/actuator/health/liveness` → `200 {"status":"UP"}`, `/actuator/health/readiness` → `200 {"status":"UP"}`.

**Probe the groups, not `/actuator/health`.** The root `/actuator/health` aggregates **every** health indicator on the classpath — database, disk space, **mail** (`spring-boot-starter-mail` opens an SMTP connection), and so on. With invalid mail credentials the root endpoint answers `503 DOWN` while the liveness and readiness groups still say `UP`. A probe on the root would restart a healthy pod (liveness) or pull it out of the load balancer (readiness) because of an optional dependency. If you do need an indicator in readiness, add it deliberately (`management.endpoint.health.group.readiness.include: readinessState,db`); switch an unnecessary one off with `management.health.mail.enabled: false`.

---

## Service

Always `type: LoadBalancer`. Explicit `nodePort` when a fixed external port is needed; omit it to let Kubernetes assign one automatically.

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

---

## ConfigMap

Use when a service has two or more environment variables. Reference it in the Deployment via `envFrom.configMapRef`. Inter-service communication uses the Kubernetes service name as hostname (e.g. `http://exchange-service`). Database connections that point to the host machine use `host.docker.internal`.

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: my-service
  namespace: default
data:
  SPRING_DATASOURCE_URL: jdbc:mysql://host.docker.internal:3306/my_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC&enabledTLSProtocols=TLSv1.2
  OTHER_SERVICE_URI: http://other-service
```

Database credentials and other secrets do **not** belong in a ConfigMap: put `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`, `JWT_SECRET_KEY`… in a `Secret` and reference it with a second `envFrom` entry (`secretRef`). The JDBC URL follows the database chosen in Step 0 of `code-organization` — see the table in `docker-and-docker-compose` (`jdbc:postgresql://…`, `jdbc:sqlserver://…;databaseName=…;encrypt=false`, `jdbc:oracle:thin:@//…/FREEPDB1`, `jdbc:mariadb://…`); the MySQL-only flags (`useSSL`, `serverTimezone`…) are dropped on the other databases.

**The application fails fast when its database is not reachable yet** (a first start can restart a few times while the database initializes). The `startupProbe` gives the pod a generous window before liveness starts counting; for a database that is slow to become ready, an init container that waits for the database port is the alternative.

---

## Complete example — one microservice (exchange-service)

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  annotations:
    deployment.kubernetes.io/revision: "1"
  labels:
    app: exchange-service
  name: exchange-service
  namespace: default
spec:
  replicas: 2
  selector:
    matchLabels:
      app: exchange-service
  strategy:
    rollingUpdate:
      maxSurge: 25%
      maxUnavailable: 25%
    type: RollingUpdate
  template:
    metadata:
      labels:
        app: exchange-service
    spec:
      containers:
      - name: exchange-service
        image: leandrocgsi/exchange-service:latest
        imagePullPolicy: IfNotPresent
        envFrom:
          - configMapRef:
              name: exchange-service
        startupProbe:
          httpGet:
            port: 8000
            path: /actuator/health/liveness
          periodSeconds: 5
          failureThreshold: 30
        readinessProbe:
          httpGet:
            port: 8000
            path: /actuator/health/readiness
        livenessProbe:
          httpGet:
            port: 8000
            path: /actuator/health/liveness
      restartPolicy: Always
---
apiVersion: v1
kind: Service
metadata:
  labels:
    app: exchange-service
  name: exchange-service
  namespace: default
spec:
  allocateLoadBalancerNodePorts: true
  externalTrafficPolicy: Cluster
  internalTrafficPolicy: Cluster
  ipFamilies:
    - IPv4
  ipFamilyPolicy: SingleStack
  ports:
    - nodePort: 30327
      port: 8000
      protocol: TCP
      targetPort: 8000
  selector:
    app: exchange-service
  sessionAffinity: None
  type: LoadBalancer
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: exchange-service
  namespace: default
data:
  SPRING_DATASOURCE_URL: jdbc:mysql://host.docker.internal:3306/exchange_service?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC&enabledTLSProtocols=TLSv1.2
```

---

## Useful kubectl commands

```bash
# Apply a manifest
kubectl apply -f deployment.yml

# Check rollout status
kubectl rollout status deployment my-service

# Update image (used in GitHub Actions CD step)
kubectl set image deployment/my-service my-service=leandrocgsi/my-service:{run_id}

# Restart all pods (force re-pull on IfNotPresent with new tag)
kubectl rollout restart deployment my-service

# Check pods
kubectl get pods

# Check services and external IPs/ports
kubectl get services

# Describe a failing pod
kubectl describe pod {pod-name}

# Stream logs
kubectl logs -f deployment/my-service
```

---

## Key rules

- One file per service, three resources: `Deployment` + `Service` + `ConfigMap`.
- Always `namespace: default`.
- Always `RollingUpdate` — never `Recreate`.
- Always `imagePullPolicy: IfNotPresent`.
- Use `envFrom.configMapRef` for multiple env vars; inline `env` only for a single variable.
- Inter-service calls use the Kubernetes service name as hostname: `http://other-service`.
- DB on host machine: use `host.docker.internal` in the JDBC URL.
- Three probes: `startupProbe` and `livenessProbe` on `/actuator/health/liveness`, `readinessProbe` on `/actuator/health/readiness` — never the same path for liveness and readiness, and never the root `/actuator/health`.
- The application needs `spring-boot-starter-actuator`, `management.endpoint.health.probes.enabled: true`, and `/actuator/health/**` public in the security configuration.
- Credentials go in a `Secret`, not in the ConfigMap.
- Never commit runtime-generated fields (`uid`, `resourceVersion`, `clusterIP`, `status`, `creationTimestamp`) — they are informational only and cause conflicts on re-apply.
- Image tag in the manifest is overridden at deploy time by `kubectl set image` in the GitHub Actions CD step — the YAML itself can keep `latest` or a stable tag as baseline.
