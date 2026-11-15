# Exercise files

Downloadable, parameterized versions of the lab commands used in the hosting and hardware modules. Every file binds to loopback, pins nothing you have not reviewed, and contains placeholders in angle brackets that you must replace after reading the lesson that introduces them.

| File | Used by | Replace before use |
|---|---|---|
| `serve.sh` | single-model llama.cpp labs in the hardware lanes and hosting labs (the first-program module starts llama-server in router mode directly, so it does not use this script) | `MODEL`, `CTX`, `NGL`, `PARALLEL` (slots, default 1), `DEVICES`, `SPLIT`, `PORT` (defaults to `LLAMA_PORT` from `exercises/.env`, then 8080), and `LLAMA_SERVER` (path to the `llama-server` binary when it is not in the current folder) environment variables |
| `compose.yaml` | Open WebUI + Ollama Compose lab | both image tags or digests, `WEBUI_SECRET_KEY` in the shell |
| `compose.llama-1gpu.yaml` | Single-GPU llama.cpp lane (overlay on `compose.yaml`) | the llama.cpp image tag or digest, `GPU_A`, `MODEL_FILE`, `MODELS_DIR` |
| `compose.llama-2gpu.yaml` | Dual-GPU llama.cpp lane, layer split (overlay on `compose.yaml`) | the llama.cpp image tag or digest, `GPU_A`, `GPU_B`, `MODEL_FILE`, `MODELS_DIR`, `TENSOR_SPLIT` |
| `litellm_config.yaml` | LiteLLM gateway lab (gateway labs module, "Gateway lab 1") | the Ollama model tag and, optionally, the hosted model id |
| `eval-skeleton/` | Evaluation-that-catches-regressions module | the prompts and expected answers in `cases.json` (expectation types equals, contains, regex, and json; `--help` lists them); run it as `node run-eval.mjs --threshold <percent>` to set the minimum pass rate (a percent from 0 to 100, default 100) that gives exit code 0, and decide the threshold before you see the score |
| `agent-skeleton/` | Build-a-small-agent-harness module | the endpoint port (and, for a real model, the model name); everything else runs against the bundled mock server |
| `front-door.mjs` | Local service capstone, "Who may ask, and how much" (run as `CLIENT_KEYS=... node exercises/front-door.mjs`; plain Node, no packages; tested by `tests/front-door.test.js` against a stand-in model server on ephemeral ports) | `CLIENT_KEYS` (required, `name:key` pairs separated by commas, set in the shell and never stored in a file you share); optional `FRONT_DOOR_PORT` (default 8090), `UPSTREAM_HOST` (default 127.0.0.1), `UPSTREAM_PORT` (default 8080). It listens on 127.0.0.1 only and refuses to start otherwise. |
| `ports.mjs` | Every lab above, when a canonical port is already busy | nothing to edit; run it and load the `.env` it writes |

The llama.cpp image digest that both overlays pin (build b10920, CUDA 12.8.1, pulled 2026-09-12) is recorded in the hosting module, "Lab B: serve one GGUF with llama.cpp", and the overlays are taught in "Lab C". Run `serve.sh` from the repository root as `./exercises/serve.sh`; set `NGL=0` for a CPU-only run with a Small-rung model. To choose which model file to put in `MODEL` or `MODEL_FILE` for your memory, use "Choose your model size from your hardware" in the hardware module.

These files are learning artifacts, not production deployments. Review the security contract in the hosting module before running any of them.

## When a port is already busy

Every lab in this course defaults to a canonical port (Ollama 11434, llama.cpp 8080, Open WebUI 3000, LiteLLM 4000, vLLM 8000, the dev server 4173). If something else on your machine already holds one of those, run `node exercises/ports.mjs --write-env` from the repository root. It never keeps a port open (it listens for an instant and releases it) and never stops a process for you: it probes each port with a throwaway loopback and wildcard bind, reports who a best-effort lookup (`docker ps`, `ss`, `lsof`, or PowerShell's `Get-NetTCPConnection`) thinks owns a busy one, and writes `exercises/.env` with the next free port per service (IPv4 only; IPv6 is not tested) plus `OLLAMA_API_BASE` for containers that need to reach Ollama through the Docker bridge. Load it before a lab with `set -a; . exercises/.env; set +a`, or pass it straight to Compose with `docker compose --env-file exercises/.env ...`. On Windows or macOS the system may ask whether Node may accept incoming network connections during that instant; choose Deny or Cancel and the check still works. The rule either way: only stop a process you recognise and own; otherwise just move the lab to the free port the tool suggested.
