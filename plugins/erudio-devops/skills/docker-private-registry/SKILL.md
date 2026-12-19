---
name: docker-private-registry
description: Running a private Docker registry with TLS and basic-auth via Docker Compose — the registry:2 image, generating the htpasswd file with a one-shot container gated by service_completed_successfully, the REGISTRY_HTTP_TLS_*/REGISTRY_AUTH_* environment variables, the certificate this doesn't generate for you, and how a client has to trust it before push/pull works.
---

Before applying this pattern, also read [`../docker-fundamentals/SKILL.md`](../docker-fundamentals/SKILL.md) and [`../docker-compose-fundamentals/SKILL.md`](../docker-compose-fundamentals/SKILL.md).

# A private Docker registry with TLS — erudio style

---

## The compose file

```yaml
services:
  htpasswd:
    image: httpd:2
    entrypoint: htpasswd
    command: -Bbn myuser mypass > /auth/htpasswd
    volumes:
      - /docker_data/auth/:/auth
    working_dir: /auth
    restart: "no"
    user: root

  registry:
    image: registry:2
    container_name: myregistry
    ports:
      - 5000:5000
    volumes:
      - /docker_data/images:/var/lib/registry
      - /docker_data/certs:/certs
      - /docker_data/auth:/auth
    environment:
      REGISTRY_HTTP_TLS_CERTIFICATE: /certs/domain.crt
      REGISTRY_HTTP_TLS_KEY: /certs/domain.key
      REGISTRY_AUTH: htpasswd
      REGISTRY_AUTH_HTPASSWD_REALM: "Registry Realm"
      REGISTRY_AUTH_HTPASSWD_PATH: /auth/htpasswd
    restart: on-failure
    depends_on:
      htpasswd:
        condition: service_completed_successfully
```

## The non-obvious part — a one-shot container as a setup step

`htpasswd` isn't a long-running service — it's the Apache `httpd` image's own `htpasswd` binary, run once to write a Bcrypt-hashed credentials file (`-B` = bcrypt, `-b` = read the password from the command line, `-n` = print to stdout instead of writing in place, redirected to the shared `/auth` volume) and then exit. `restart: "no"` is what keeps Compose from treating that exit as a crash to restart. The real pattern worth reusing elsewhere: `registry`'s `depends_on.htpasswd.condition: service_completed_successfully` — not `service_started`, which would race the registry's startup against the htpasswd file actually existing — this is Compose's native way to gate a long-running service on a one-shot setup container finishing successfully, not just starting.

All three bind-mounted host paths (`/docker_data/images`, `/docker_data/certs`, `/docker_data/auth`) are shared between the two services — `htpasswd` writes into the same `/auth` directory `registry` reads `REGISTRY_AUTH_HTPASSWD_PATH` from.

## What this compose file does NOT do — you still need a real certificate

`REGISTRY_HTTP_TLS_CERTIFICATE`/`_KEY` point at `/certs/domain.crt`/`domain.key` — but nothing in this stack generates them. For a real certificate (trusted by a CA) just drop it in that path; for a local/self-signed one, generate it yourself before starting the stack:

```bash
mkdir -p /docker_data/certs
openssl req -newkey rsa:4096 -nodes -sha256 \
  -keyout /docker_data/certs/domain.key \
  -x509 -days 365 \
  -out /docker_data/certs/domain.crt \
  -subj "/CN=myregistry.local"
```

## Making a Docker client trust it

A self-signed cert isn't trusted by any client's default CA bundle — `docker pull`/`push` against this registry fails with an `x509: certificate signed by unknown authority` error until the client either:

- trusts the CA globally (copy `domain.crt` into the Docker daemon's `/etc/docker/certs.d/<registry-host>:5000/ca.crt` on every machine that needs to push/pull), or
- is explicitly told to skip verification for this one registry (`"insecure-registries": ["<registry-host>:5000"]` in the daemon's `daemon.json`) — acceptable for a local/throwaway lab registry, never for anything resembling production.

## Key rules

- `depends_on` with `condition: service_completed_successfully` is the correct gate for "run this setup container to completion before starting that other one" — `service_started` is not enough when the dependency is "a file exists," not "a process is listening."
- `restart: "no"` on the one-shot container — otherwise Compose treats its (expected) exit as a failure and loops trying to restart it.
- The registry's `REGISTRY_HTTP_TLS_*` variables only point at certificate files — generating (or supplying) `domain.crt`/`domain.key` is always a separate, manual step.
- A self-signed cert needs explicit client-side trust (`certs.d/.../ca.crt`) or an `insecure-registries` daemon override — without one of those two, every push/pull against it fails on TLS verification, not on auth.
