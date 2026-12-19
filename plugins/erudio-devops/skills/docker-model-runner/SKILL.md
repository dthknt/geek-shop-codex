---
name: docker-model-runner
description: Wiring Open WebUI to Docker Model Runner (Docker Desktop's native, host-managed LLM engine) via Compose — the host.docker.internal:12434/engines/llama.cpp/v1 OpenAI-compatible endpoint, why the ignored API key and disabled Ollama API matter, and how this is a structurally different integration shape than running Ollama as its own container.
---

Before applying this pattern, also read [`../docker-ollama/SKILL.md`](../docker-ollama/SKILL.md) for the contrasting, fully-containerized alternative, and [`../docker-compose-fundamentals/SKILL.md`](../docker-compose-fundamentals/SKILL.md).

# Docker Model Runner + Open WebUI — erudio style

---

## The key difference from Ollama

Docker Model Runner (DMR) is a Docker Desktop **host** feature, not a container Compose brings up itself — the model engine (`llama.cpp` under the hood) runs on the host machine, managed by Docker Desktop, and exposes an **OpenAI-compatible** HTTP API on the host. There is no `model-runner` service in the compose file below, because there is nothing for Compose to start — DMR has to already be enabled in Docker Desktop before this stack is useful.

## The compose file

```yaml
services:
  open-webui:
    image: ghcr.io/open-webui/open-webui:main
    container_name: open-webui
    ports:
      - 3000:8080
    volumes:
      - open_webui_dmr_data:/app/backend/data
    environment:
      OPENAI_API_BASE_URL: http://host.docker.internal:12434/engines/llama.cpp/v1
      OPENAI_API_KEY: ignored
      ENABLE_OLLAMA_API: false
    restart: unless-stopped

volumes:
  open_webui_dmr_data:
```

Three environment variables are the entire integration, and each one matters:

- **`OPENAI_API_BASE_URL: http://host.docker.internal:12434/engines/llama.cpp/v1`** — `host.docker.internal` is Docker Desktop's DNS name for "the host machine, from inside a container" (works on Docker Desktop for Windows/Mac out of the box; on Linux you may need `extra_hosts: ["host.docker.internal:host-gateway"]`). Port `12434` and the `/engines/llama.cpp/v1` path are Docker Model Runner's own fixed OpenAI-compatible endpoint — this is the one line that actually matters here, and it's easy to get wrong by pointing at `localhost` (which, from inside the `open-webui` container, means the container itself, not the host).
- **`OPENAI_API_KEY: ignored`** — DMR's endpoint doesn't check this value at all, but Open WebUI's OpenAI-client code path requires the field to be non-empty to even attempt the request, so a literal placeholder string is the correct value, not an oversight.
- **`ENABLE_OLLAMA_API: false`** — turns off Open WebUI's other, Ollama-shaped integration path, so it talks to DMR purely through the OpenAI-compatible one configured above instead of trying both.

## Getting a model into Docker Model Runner

Model Runner has to be enabled in Docker Desktop's settings first (off by default). Once enabled, models are managed the same way Docker manages images — `docker model pull <model>` (or Docker Desktop's own "Model Runner" panel) — and become immediately available at the endpoint above; no separate "run" step is needed the way Ollama's CLI requires one, since the engine itself is already running as part of Docker Desktop.

## Key rules

- No `model-runner` service belongs in this compose file — the engine is a Docker Desktop host feature, not something Compose starts.
- `host.docker.internal`, not `localhost` — this is the single most common mistake porting an Ollama-style compose file to Docker Model Runner.
- The exact path matters: `:12434/engines/llama.cpp/v1`, not just the host/port — DMR's OpenAI-compatible route lives under that specific prefix.
- `OPENAI_API_KEY` must be set to *something* non-empty, even though DMR ignores its value — Open WebUI's client validates the field's presence, not its correctness.
- Set `ENABLE_OLLAMA_API: false` when DMR is the only backend — otherwise Open WebUI's dual integration paths can both be active at once, which is confusing to debug if one of them is misconfigured.
