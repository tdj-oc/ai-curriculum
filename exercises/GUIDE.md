# Exercise files

Downloadable, parameterized versions of the lab commands used in the hosting and hardware modules. Every file binds to loopback, pins nothing you have not reviewed, and contains placeholders in angle brackets that you must replace after reading the lesson that introduces them.

| File | Used by | Replace before use |
|---|---|---|
| `serve.sh` | llama.cpp labs in the hardware lanes, hosting labs, and first-program modules | `MODEL`, `CTX`, `NGL`, `DEVICES`, `PORT` environment variables |
| `compose.yaml` | Open WebUI + Ollama Compose lab | both image tags or digests, `WEBUI_SECRET_KEY` in the shell |
| `compose.llama-1gpu.yaml` | Single-GPU llama.cpp lane (overlay on `compose.yaml`) | the llama.cpp image tag or digest, `GPU_A`, `MODEL_FILE`, `MODELS_DIR` |
| `compose.llama-2gpu.yaml` | Dual-GPU llama.cpp lane, layer split (overlay on `compose.yaml`) | the llama.cpp image tag or digest, `GPU_A`, `GPU_B`, `MODEL_FILE`, `MODELS_DIR`, `TENSOR_SPLIT` |
| `litellm_config.yaml` | LiteLLM gateway lab | the Ollama model tag and, optionally, the hosted model id |
| `eval-skeleton/` | Evaluation-that-catches-regressions module | the prompts and expected answers in `cases.json` |
| `ports.mjs` | Every lab above, when a canonical port is already busy | nothing to edit; run it and load the `.env` it writes |

These files are learning artifacts, not production deployments. Review the security contract in the hosting module before running any of them.

## When a port is already busy

Every lab in this course defaults to a canonical port (Ollama 11434, llama.cpp 8080, Open WebUI 3000, LiteLLM 4000, vLLM 8000, the dev server 4173). If something else on your machine already holds one of those, run `node exercises/ports.mjs --write-env` from the repository root. It never binds to anything long-lived and never stops a process for you: it probes each port with a throwaway loopback and wildcard bind, reports who a best-effort lookup (`docker ps`, `ss`, `lsof`, or PowerShell's `Get-NetTCPConnection`) thinks owns a busy one, and writes `exercises/.env` with the next free port per service plus `OLLAMA_API_BASE` for containers that need to reach Ollama through the Docker bridge. Load it before a lab with `set -a; . exercises/.env; set +a`, or pass it straight to Compose with `docker compose --env-file exercises/.env ...`. The rule either way: only stop a process you recognise and own; otherwise just move the lab to the free port the tool suggested.
