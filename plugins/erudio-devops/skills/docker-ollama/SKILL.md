---
name: docker-ollama
description: Running Ollama locally in Docker, with an Open WebUI frontend wired to it via Compose — the GPU resource reservation syntax (and the one-line change to run CPU-only), the OLLAMA_BASE_URL wiring between the two services, and pulling an actual model into the running container.
---

Before applying this pattern, also read [`../docker-compose-fundamentals/SKILL.md`](../docker-compose-fundamentals/SKILL.md).

# Ollama on-premise, in Docker — erudio style

---

## The compose file

```yaml
services:
  ollama:
    image: ollama/ollama:latest
    container_name: ollama
    ports:
      - 11434:11434
    volumes:
      - ollama_data:/root/.ollama
    restart: unless-stopped
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]

  open-webui:
    image: ghcr.io/open-webui/open-webui:main
    container_name: open-webui
    ports:
      - 3000:8080
    volumes:
      - open_webui_data:/app/backend/data
    environment:
      OLLAMA_BASE_URL: http://ollama:11434
    depends_on:
      - ollama
    restart: unless-stopped

volumes:
  ollama_data:
  open_webui_data:
```

Two services, two independent named volumes: `ollama_data` persists every model you pull (otherwise re-pulling a multi-gigabyte model on every container recreation); `open_webui_data` persists Open WebUI's own state (chat history, settings) separately.

## GPU reservation — and the CPU-only fallback

`deploy.resources.reservations.devices` with `driver: nvidia` is how Compose hands an NVIDIA GPU to a container (requires the NVIDIA Container Toolkit installed on the host — this block alone does not install drivers, it only requests access to a GPU the host already exposes to Docker). `count: all` takes every GPU the host has; a specific number limits it. **On a machine with no GPU, or if you just want to try it on CPU first**, delete the whole `deploy:` block — Ollama runs on CPU by default, just slower per token.

## Wiring Open WebUI to Ollama

`OLLAMA_BASE_URL: http://ollama:11434` is the entire integration — Open WebUI talks to Ollama's own REST API over the Compose network, by service name, on Ollama's default port (`11434`). `depends_on: [ollama]` only orders container *startup*, not readiness — Open WebUI retries its connection on its own if Ollama isn't accepting requests yet.

## Actually getting a model in

The compose file brings up an empty Ollama with no model pulled — that's a separate, deliberate step, run against the already-running container:

```bash
docker exec -it ollama ollama pull llama3.2
docker exec -it ollama ollama run llama3.2   # pulls if missing, then opens an interactive chat
```

Any model name from Ollama's own library works the same way. Open WebUI also exposes a model-pull UI once you're logged into it at `http://localhost:3000`, if you'd rather not touch the CLI.

## Key rules

- Two named volumes, not one — `ollama_data` (models) and the UI's own data directory are independent and both need to survive a `docker compose down` (without `-v`).
- `deploy.resources.reservations.devices` is additive — remove the block entirely for CPU-only, don't try to set `count: 0` or similar.
- `OLLAMA_BASE_URL` points at the Compose service name (`ollama`), never `localhost` — from inside the `open-webui` container, `localhost` is itself, not the Ollama container.
- Pulling a model is a separate, explicit step (`docker exec ... ollama pull <model>`) — the compose file intentionally does not bake in a specific model.
