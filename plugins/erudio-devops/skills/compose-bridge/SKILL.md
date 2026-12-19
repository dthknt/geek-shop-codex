---
name: compose-bridge
description: Converting a docker-compose.yml into Kubernetes manifests with Docker Desktop's Compose Bridge (docker compose bridge convert) — the Deployment/Service/"-expose" Service split it generates per compose service, the base+overlays Kustomize layout, patching a Service to NodePort for a local cluster, and the real gap — its own generated output flags ports it isn't sure about, so the result always needs a manual review pass, never a blind `kubectl apply`.
---

Before applying this pattern, also read [`../docker-compose-fundamentals/SKILL.md`](../docker-compose-fundamentals/SKILL.md) and [`../kubernetes-fundamentals/SKILL.md`](../kubernetes-fundamentals/SKILL.md) — this skill assumes both.

# Compose Bridge — converting Docker Compose to Kubernetes

---

## What it is, and what it isn't

Compose Bridge (`docker compose bridge convert`, a Docker Desktop feature) reads a `docker-compose.yml` and generates a working set of Kubernetes manifests plus a Kustomize layout. It is a **starting point generator**, not a migration tool you run and trust blindly — its own generated output literally comments on cases it isn't sure about (see "What it gets wrong" below), and the course this skill is drawn from has an entire lecture dedicated to the manual fixes needed afterward. Treat every conversion as a draft to review, never as a final deploy artifact.

---

## A real example

Input (`docker-compose.yml`, a WordPress + MySQL stack):

```yaml
services:
  db:
    image: mysql:9.7
    restart: always
    environment:
      TZ: America/Sao_Paulo
      MYSQL_ROOT_PASSWORD: docker
      MYSQL_USER: docker
      MYSQL_PASSWORD: docker
      MYSQL_DATABASE: wordpress
    ports:
      - 3308:3306
    networks:
      - wordpress-network

  wordpress:
    image: wordpress:6.9.4-php8.3-apache
    restart: always
    ports:
      - 80:80
    volumes:
      - ./config/php.conf.uploads.ini:/usr/local/etc/php/conf.d/uploads.ini
      - ./wp-app:/var/www/html
    environment:
      TZ: America/Sao_Paulo
      WORDPRESS_DB_HOST: db
      WORDPRESS_DB_NAME: wordpress
      WORDPRESS_DB_USER: root
      WORDPRESS_DB_PASSWORD: docker
    depends_on:
      - db
    networks:
      - wordpress-network

networks:
  wordpress-network:
    driver: bridge
```

Running `docker compose bridge convert` on this produces a `base/` folder with **one `Namespace`, one `Deployment` per service, two `Service`s per service, one `ConfigMap` per bind-mounted file, and one `PersistentVolumeClaim` per bind-mounted directory** — plus an `overlays/<environment>/` folder with Kustomize patches.

---

## The two Services per compose service — `-service.yaml` vs `-expose.yaml`

This is the single most important thing to understand about the output, and it's not obvious from the file names alone:

- **`<service>-expose.yaml`** — a `Service` named exactly `<service>` (e.g. `db`, `wordpress` — no suffix), on the **container** port. This exists purely so the compose service name keeps resolving as a DNS name *inside the cluster*, the same way it did as a Docker Compose network alias — `WORDPRESS_DB_HOST: db` still works unchanged.
- **`<service>-service.yaml`** — a *second*, separate `Service` named `<service>-published` (e.g. `wordpress-published`), representing the port the compose file published to the **host**. This is the one meant to be overridden per environment (see the overlay below) — it has no `type` set in `base/` (defaults to `ClusterIP`, not externally reachable on its own).

```yaml
# base/wordpress-expose.yaml — internal DNS name, unchanged from Compose
apiVersion: v1
kind: Service
metadata:
  name: wordpress
  namespace: stack-wordpress
spec:
  selector: { com.docker.compose.project: stack-wordpress, com.docker.compose.service: wordpress }
  ports:
    - { name: wordpress-80, port: 80, targetPort: wordpress-80 }
```

```yaml
# base/wordpress-service.yaml — the "published" one, patched per environment
apiVersion: v1
kind: Service
metadata:
  name: wordpress-published
  namespace: stack-wordpress
spec:
  selector: { com.docker.compose.project: stack-wordpress, com.docker.compose.service: wordpress }
  ports:
    - { name: wordpress-80, port: 80, protocol: TCP, targetPort: wordpress-80 }
```

Bind mounts and volumes convert too: a bind-mounted file (`./config/php.conf.uploads.ini`) becomes a `ConfigMap` mounted via `subPath` (its `data` key comes out **empty** in the generated output — Compose Bridge does not read the file's contents, only its existence; filling in the real `data:` value is a manual step); a bind-mounted directory (`./wp-app`) becomes a `PersistentVolumeClaim` (`ReadWriteOnce`, a flat `5Gi` default with no sizing logic behind it — review before trusting that number for anything beyond a local demo).

---

## The Kustomize layout — base + an environment overlay

```
out/
├── base/                         # the full manifest set above, environment-agnostic
│   └── kustomization.yaml        # lists every file in base/ as a resource
└── overlays/
    └── desktop/
        └── kustomization.yaml    # resources: [../../base], patches: the two "-service.yaml" files
```

The overlay's job is exactly to turn the unreachable `ClusterIP` "-published" Services into something actually reachable for the target environment — here, Docker Desktop's local Kubernetes, via `NodePort`:

```yaml
# overlays/desktop/wordpress-service.yaml (a patch, replaces base's version wholesale)
apiVersion: v1
kind: Service
metadata:
  name: wordpress-published
  namespace: stack-wordpress
spec:
  type: NodePort
  selector: { com.docker.compose.project: stack-wordpress, com.docker.compose.service: wordpress }
  ports:
    - { name: wordpress-80, port: 80, protocol: TCP, targetPort: wordpress-80, nodePort: 30080 }
```

Deploy with `kubectl apply -k out/overlays/desktop` — never `-k out/base` directly, since base's Services are `ClusterIP` and nothing outside the cluster can reach them.

---

## What it gets wrong — always review before applying

The generated `db-service.yaml` in this real conversion carries a literal comment **the tool itself emits**:

```yaml
# check if there is at least one published port
#! db-service.yaml
# Generated code, do not edit
...
```

That line is Compose Bridge flagging its own uncertainty about a port mapping — and in this exact conversion, the generated `db-expose.yaml`/`db-deployment.yaml` ended up with **two** container ports (`3306` and an unexplained `30336`) even though the source compose only published one (`3308:3306`). This is exactly the kind of output "Generated code, do not edit" headers notwithstanding — you edit it anyway, because the generator's own heuristic for "is this port actually published" is not reliable. Always diff the generated manifests against what the compose file actually declares before deploying, especially the port numbers on every `-service.yaml`/`-expose.yaml`/`-deployment.yaml` triplet.

---

## Key rules

- `docker compose bridge convert` is a **first draft**, never a final artifact — review every generated file, not just the ones you expect to need changes.
- Two Services per compose service is intentional, not a duplication bug: `<service>` (unsuffixed, internal DNS) vs. `<service>-published` (the one the overlay patches for external access).
- A bind-mounted file's `ConfigMap` comes out with empty `data` — you still have to paste the real file content in yourself.
- A bind-mounted directory becomes a `PersistentVolumeClaim` with a generic size — resize it for anything beyond a local demo.
- Deploy the overlay (`kubectl apply -k out/overlays/<env>`), never `base/` directly — `base/`'s Services are `ClusterIP`, unreachable from outside the cluster.
- A `# check if there is at least one published port` (or similarly hedged) comment in the generated output is the tool telling you to verify that specific Service/port by hand.
