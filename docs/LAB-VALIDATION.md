# Lab validation runbook

Source of truth for stage D of the bulletproof-labs plan: running every hosting
and hardware lab in this course on real hardware, capturing what actually
happened, and reconciling the lesson text against it. The driver is
`scripts/validate-labs.mjs`; it does nothing unless `LAB_VALIDATE=1` is set, so
`pnpm check` and CI never pull an image, download a model, or touch a GPU.

## Hard constraints

- **The sibling audit project on this machine is never named** — not in code,
  not in this document, not in any captured output. Its ports and its
  container/image/project names must never appear in a lesson, a script, or
  committed evidence (the owner has the exact list; it is deliberately not
  repeated here). The driver redacts by construction (it only keeps lines
  that mention an `ai-curriculum-lab-*` resource in a listing), not by naming
  what to strip.
- **Only `ai-curriculum-lab-*` resources are created.** Compose project name
  is `ai-curriculum-lab`; every container, volume, and network the driver
  creates carries the `ai-curriculum-lab-` prefix. `clean` refuses (exit 2) if
  it is ever asked to remove anything else.
- **Ask before stopping anything you do not own.** Tier 2 labs may need other
  GPU workloads on this machine stopped. The driver never does this itself:
  it prints the manual step and exits 3. A person lists the other processes,
  asks the owner which may be stopped, records that list somewhere durable
  (this session's scratchpad, not this repo), stops them, and restarts the
  same list afterwards — whether tier 2 finished or was aborted.
- GPU UUIDs are redacted to `GPU-<a>`, `GPU-<b>`, `GPU-<c>` (first-seen order)
  in every capture that leaves `raw/`.

## Prerequisites

- Docker with the NVIDIA Container Toolkit (`nvidia-smi` works, `docker run
  --gpus all` works).
- `docker compose` v2 (`docker compose version`).
- Node >= 22 (see `package.json` engines).
- Enough free disk under `LAB_MODELS_DIR` for the 7B Q4_K_M model
  (~4.7 GB) and, only if tier 2 is approved, the 32B Q8_0 model (~34.8 GB).
- The images this course already assumes are present locally: `ollama/ollama`,
  `ghcr.io/open-webui/open-webui`, `ghcr.io/berriai/litellm`. The driver's
  `pull` step only records their digests (`docker image ls`); it never pulls
  them. If none is present, pull a reviewed tag yourself first and re-run
  `pull`.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `LAB_VALIDATE` | unset | must be `1` or the driver only prints a pointer to this file |
| `LAB_MODELS_DIR` | `/mnt/nvme/ai-curriculum-lab/models` | where the pinned GGUF lives |
| `LAB_EVIDENCE_DIR` | `output/lab-validation/<YYYY-MM-DD>/` under the repo root | where captures, results, and the report go |
| `LAB_GPU_A` / `LAB_GPU_B` | unset (falls back to matching `"5090"` / `"3090"` in `nvidia-smi` names) | pin which physical GPU plays which role; set explicitly if the name match is ambiguous |
| `LAB_TIER2_STOPPED` | unset | set to `1` only after you have manually stopped and recorded the other VRAM consumers |
| `LAB_MODEL_32B_PATH` | unset | path to a locally supplied 32B Q8_0 GGUF, if the owner declines the download |
| `LAB_LARGE_CELLS` | unset (all six cells) | comma-separated subset of the `llama-2gpu-large` cells, run in canonical order: `single-3090ti`, `7,4`, `6,5`, `1,1`, `4,3`, `7,4-reversed`; an unknown name fails the lab before anything runs |
| `LAB_LARGE_SINGLE_TIMEOUT_S` | 420 | seconds the single-card cell may take to become healthy before it is recorded as not loaded |
| `LAB_LARGE_LOAD_TIMEOUT_S` | 600 | seconds each two-card cell may take to become healthy |

The driver reads ports from `exercises/.env` (written by `node
exercises/ports.mjs --write-env`, run as part of `preflight`). It never writes
a secret into that file; throwaway secrets (`WEBUI_SECRET_KEY`,
`LITELLM_MASTER_KEY`) are generated per run and passed only as process
environment variables to the container that needs them.

## Subcommands

```
LAB_VALIDATE=1 node scripts/validate-labs.mjs preflight
LAB_VALIDATE=1 node scripts/validate-labs.mjs model
LAB_VALIDATE=1 node scripts/validate-labs.mjs pull
LAB_VALIDATE=1 node scripts/validate-labs.mjs lab <name>
LAB_VALIDATE=1 node scripts/validate-labs.mjs all
LAB_VALIDATE=1 node scripts/validate-labs.mjs evidence
LAB_VALIDATE=1 node scripts/validate-labs.mjs clean [--volumes]
```

Exit codes: `0` ok, `1` a lab failed, `2` usage error or a safety refusal, `3`
a step needs an owner decision the driver will not make for you.

## Tier 1 (no stopping anything; 7B Q4_K_M ≈ 5 GB VRAM)

Run with `lab <name>`, or all at once with `all` (stops at the first
failure). Order matters because later labs reuse the Ollama container and the
ports recorded by `preflight`:

1. `preflight` — tool versions; `node exercises/ports.mjs --json` and
   `--write-env exercises/.env` (every canonical port is expected to be busy
   on this machine, which is exactly the "moved" path the env-file lesson
   teaches); `nvidia-smi --query-gpu=...`.
2. `model` — confirms `qwen2.5-coder-7b-instruct-q4_k_m.gguf` on disk matches
   the pinned size (4,683,073,536 bytes) and sha256
   (`509287f7…894d3c`) via streaming `node:crypto`; queries
   `https://huggingface.co/api/models/Qwen/Qwen2.5-Coder-7B-Instruct-GGUF/tree/13fb94bfda8c8cf22497dc57b78f391a9acb426a`
   and confirms the `*q4_k_m*.gguf` include pattern matches three files. That
   result was recorded when the lesson downloaded with `hf download --include`;
   the lessons have since changed to download by exact filename (one file, named
   in the command), so the recorded pattern check is historical evidence about
   the repository listing, not a description of the current download command.
   Never downloads the
   model; if it is missing, prints the exact `curl` command.
3. `pull` — `docker pull ghcr.io/ggml-org/llama.cpp:server-cuda@sha256:6ac921528d613deb0fd142c654735e594a446a1c37a069eeab08d8fd974d4bec`
   (build b10920, CUDA 12.8.1), records its RepoDigest and CUDA label via
   `docker image inspect`; records the digests already on this machine for
   `ollama/ollama`, `ghcr.io/open-webui/open-webui`,
   `ghcr.io/berriai/litellm` via `docker image ls` (no pull). Both
   `exercises/compose.llama-1gpu.yaml` and `compose.llama-2gpu.yaml` carry
   this same digest; re-pin all three together (both overlays and the
   `LLAMA_IMAGE` constant in `scripts/validate-labs.mjs`) whenever the image
   changes.
4. `lab ollama` — `docker compose -p ai-curriculum-lab --env-file
   exercises/.env -f exercises/compose.yaml -f <generated overlay> up -d
   --wait ollama`, creates a model alias from a generated `Modelfile`, sends
   the lesson's `19.50 + 4.25` request to `/api/chat`, captures `ollama ps`
   and the response's `eval_count`/`eval_duration`.
5. `lab llama-1gpu` — same base file plus
   `exercises/compose.llama-1gpu.yaml` on the GPU matched by `LAB_GPU_A`
   (default: the card whose `nvidia-smi` name contains `5090`); polls
   `/health` until it turns healthy, captures `nvidia-smi
   --query-compute-apps`, sends "Name two colours" to
   `/v1/chat/completions`.
6. `lab llama-2gpu` — adds `exercises/compose.llama-2gpu.yaml` on both
   `LAB_GPU_A` and `LAB_GPU_B`; runs the measurement matrix: tensor-split
   `7,4`, `6,5`, `1,1`, and `7,4` with the device order reversed. Each cell
   recreates the container with the new split, builds a deterministic
   ~1,500-token prompt from a repeated neutral sentence
   (`buildMeasurementPrompt`), and prepends a unique nonce (`Measurement run
   <label>-<run>-<uuid>. `) to every request's prompt, including the warm-up,
   so no request can be answered from a previous request's cached prefix.
   It sends one warm-up request (discarded) then three timed requests to
   `/completion` with `n_predict: 256, temperature: 0, seed: 42,
   cache_prompt: false`. Each run records, from the response's own
   `timings` object (not a client-side clock): `prompt_n`, `prompt_ms`,
   `prompt_per_second` (prefill), `predicted_n`, `predicted_ms`,
   `predicted_per_second` (decode), and `cache_n`; it also records the
   top-level `tokens_cached`, but only for the record, since in current
   builds that field is the KV-cache size at the end of the request, not a
   reuse count. The cell reports the median prefill and decode
   tokens/second separately (`prefillTokensPerSecondMedian`,
   `decodeTokensPerSecondMedian`) alongside `promptNMedian` and
   `predictedNMedian`, and asserts no cache hit happened: every run's
   `prompt_n` must stay within 5% of the largest run's (a cache hit would
   collapse it to roughly the nonce's few tokens), and `timings.cache_n`
   must be 0 when the server reports it. The result is `cacheCheck`: `pass`,
   `fail`, or `unverifiable` (never a silent pass), and the cell's `ok` is
   false whenever `cacheCheck` is `fail`.
7. `lab webui-ollama` / `lab webui-llama` — brings up Open WebUI against each
   backend, checks `/health`, and checks the in-network path with `docker
   compose exec open-webui curl http://<backend>:<port>/health`. Listing
   models through the web API needs the first-account signup, which is a
   manual, judgement step (see below); the driver records this as
   `manual-pending` rather than failing the whole run.
8. `lab litellm` — runs LiteLLM with a generated local-only config
   (alias `lab-model`, `api_base: os.environ/OLLAMA_API_BASE` set to
   `http://ollama:11434`), joined to the lab's Compose network (the
   `host.docker.internal:host-gateway` route is refused when Ollama publishes
   on host loopback only; see the 2026-11-21 run), and a throwaway master key passed only
   as an environment variable; checks `/v1/models` and one `/v1/chat/completions`
   call.
9. `lab run-eval` — runs `exercises/eval-skeleton/run-eval.mjs` against the
   running llama.cpp container with `LLAMA_PORT` set from `exercises/.env`;
   captures the `n/n passed (…%)` summary line.
10. `lab serve-sh` — there is no native `llama-server` binary on this host, so
    `exercises/serve.sh` is exercised **inside** the llama.cpp image (mounted
    read-only, `--entrypoint bash`) rather than natively; readiness is
    checked with `docker exec ... curl 127.0.0.1:<port>/health`, not a
    published port, because `serve.sh` refuses to bind to anything but
    loopback. This substitution is recorded in the evidence, not hidden.

## Run of 2026-11-21 (tier one, steps A to F)

Hardware: an RTX 5090 (the first card, `LAB_GPU_A`) and an RTX 3090 Ti (`LAB_GPU_B`), driver 621.24.
Images: the pinned llama.cpp server image (digest above, build b10920, CUDA 12.8.1), Ollama 0.34.4,
Open WebUI v0.11.4, LiteLLM v1.100.3 (the three already on the machine). Model: the pinned
`qwen2.5-coder-7b-instruct-q4_k_m.gguf`, 4,683,073,536 bytes.

*Update 2026-11-30:* the course's LiteLLM pin moved to v1.100.5
(`sha256:4ccf5b803be3d8d3b932a21d41230b5e9713962e567a5562a66cc75af545801a`) because v1.100.3 is affected by
GHSA-7hp6-4w63-5g45 (fixed in 1.100.4). The record above stays true for the run that used v1.100.3; the
course lab steps have not been re-run on v1.100.5, so lesson output is representative until re-run.

**What ran.**

- Tier one, all eight labs: `ollama`, `llama-1gpu`, `llama-2gpu` (with the four-cell split matrix),
  `webui-ollama`, `webui-llama`, `litellm`, `run-eval`, `serve-sh`. All eight ended `ok`. (The first
  pass reported `ollama` and `litellm` as failed; the driver changes below fixed the causes and the
  labs were re-run.)
- Steps A to F of the 2026-11-15 list below, run by hand against the same pinned image, one at a
  time, published on loopback only. The method: one small shell script per step started the container
  (`--host 0.0.0.0` inside, `127.0.0.1` on the host), ran the lesson's commands, wrote one
  `PASS`/`FAIL`/`INFO` line per check plus every command, status, stdout and stderr to a per-step
  folder under `raw/`, and scrubbed the throwaway keys it generated. Nothing from `raw/` was copied
  into a lesson without removing real paths. The scripts live outside this repository.

- The agent lab, run with the lesson's exact commands (`captures/agent-lab/run-as-written.log`): the
  first-lab oversized request (12,035 tokens refused with a 400), the structured-tool-call probe on
  Qwen2.5-Coder-7B Q4_K_M (0 of 10) and on Qwen2.5-7B-Instruct Q4_K_M (10 of 10), `sha256sum -c` of both
  model parts, the OpenCode v2.3.0 download checks, and runs 1 to 4 of the agent lesson. The server ran
  from the pinned container image on its default port 8080. Run 4 left a 51-byte file (a line-number
  prefix written into the text, two lines dropped); an earlier run the same day with a slightly different
  prompt left 22 bytes. Results differ from run to run.

**What did not run.**

- The vLLM lab and the vLLM key check (the image is not on this machine and the roughly 10 GB pull
  was not done); the vLLM statements in the lessons are the vendor page's claims, labelled so.
- Open WebUI first-account signup and the model list (a manual browser step); the driver's in-network
  health check passed for both backends.
- The Pi harness against the local model (run on 2026-11-22: see "Run of 2026-11-22" below).
- `hf download` commands (the tool is not installed on the capture machine; the files were already on disk and `sha256sum -c` was run as written).

**Five driver changes made during the run, and why.**

1. Public product names are not treated as foreign. `learnForeignContainers` ignores the names of
   the products the course teaches (`ollama`, `open-webui`, `llama-server`, `litellm`, `vllm`);
   replacing those words turned the Ollama image name into a placeholder throughout a capture.
2. Filtered image listing. `pull` lists each course image with `--filter reference=<repo>` instead of
   one unfiltered `docker image ls`, which copied every image name on the machine into the evidence.
3. The generated overlay mounts the models directory read-only into the Ollama service, because the
   `ollama` lab imports the pinned GGUF from disk with a generated Modelfile.
4. LiteLLM: the generated config uses the alias `lab-model` (the name the Modelfile creates), and the
   container joins the lab's Compose network and reaches Ollama as `http://ollama:11434`. The first
   attempt through `host.docker.internal:host-gateway` was refused (see the facts below); that capture
   is kept as `litellm-host-gateway-refused`.
5. The split matrix survives a bad cell: each cell waits for `/health` after the container is
   recreated, catches a failed request and records `error`, and the lab is `fail` if any cell failed.
   A request on a connection pooled before the container was recreated would otherwise fail inside the warm-up.

**New facts, now in the lessons** (each lesson that states one is dated 2026-11-21):

- The build the course pins defaults to port 8080 (its `--help` says so, and a start with no `--port`
  listened on 8080 and not on 9931). The current llama.cpp README documents 9931. The default differs
  by build, which is why the course always passes `--port`.
- `/health` while the model loads: status 503, body `{"error":{"message":"Loading model","type":"unavailable_error","code":503}}`; ready: `{"status":"ok"}`.
- Keys: `GET /health` and `GET /v1/health` are open without a key; every other route probed needs it
  (401 body `{"error":{"message":"Invalid API Key","type":"authentication_error","code":401}}`). Several
  keys in a key file, and two comma-separated keys on `--api-key`, both work; a `#` line is not a key;
  the joined string is refused. CORS: the server reflects any `Origin` with credentials, answers a
  preflight 200 even when a key is set, and `--cors-origins localhost` stops the reflection.
- Two cards, one image: the pinned image ran on a Blackwell-class and an Ampere-class card together.
  Split matrix (7B model that fits one card, prompt of about 1,244 tokens, 256 generated, median of 3,
  cache check passed in every cell): `7,4` with the 5090 first 13,558 prefill and 174.0 decode tokens/s;
  `6,5` 11,506 and 167.3; `1,1` 10,929 and 164.1; `7,4` with the 3090 Ti first 7,551 and 159.3. The slower
  card first cost 44% of prefill and about 8% of decode.
- Sweep (`-np 8`): one-token requests are too short to queue; the 64-token sweep shows latency doubling
  past eight at once (p50 1.16, 2.43, 4.85 s at 8, 16, 32) with `requests_deferred` 0, 8, 24 mid-run
  (needs `--metrics`). `llama-batched-bench` is not in the pinned server image.
- Embedding lab: file at commit `0188c9bf…46104c` is 146,146,432 bytes; scores 0.895 and 0.526
  (0.907 and 0.559 cut to 256 and re-scaled); the 501 and 400 failure bodies are in the lesson.
- Front door against a real server: every status in the capstone lesson confirmed; the shipped file
  does no retrieval, so the lesson's cited `[S1]` reply was wrong (fixed in the lesson, and the comment in
  `exercises/front-door.mjs` now says the file does no retrieval).
- Ollama 0.34.4 `ollama ps` has a `CONTEXT` column and showed 12 GB for the 4.7 GB file because the
  whole 131,072-token window was allocated. The run-eval summary line is
  `gate: pass rate 100.0% >= threshold 100% -> PASS`.
- Bits per weight 4.919 measured; the 4.85 planning figure is 1.4% below the real file size.
  Without `-c` the context is 131,072 with 4 slots; context shift is off by default; `--jinja` and
  prompt caching are on by default (identical second request reused 785 of 786 prompt tokens).

## Run of 2026-11-21, later: the 32B two-card lab

The 34.8 GB file `qwen2.5-coder-32b-instruct-q8_0.gguf` (34,820,884,672 bytes, SHA-256 matching the
publisher's) was supplied through `LAB_MODEL_32B_PATH`. Same machine, pinned llama.cpp image (build
b10920), context 8,192, an RTX 5090 (32 GB, first card) and an RTX 3090 Ti (24 GB). Evidence:
`captures/llama-2gpu-large/` (`cells.json` and one folder of files per cell) and `captures/manual-32b/`.
The driver ended `ok` for all six cells.

Two-card matrix (the 7B matrix's prompt, about 1,244 prompt tokens and 256 generated, median of three,
prompt-cache check passed in every cell; MiB used on the 5090 / the 3090 Ti):

| `--tensor-split` | first card | VRAM (MiB) | prefill tok/s | decode tok/s |
|---|---|---|---|---|
| 7,4 | 5090 | 22,926 / 12,930 | 3,493 | 33.9 |
| 4,3 | 5090 | 20,822 / 15,036 | 3,116 | 32.8 |
| 6,5 | 5090 | 19,768 / 16,088 | 2,962 | 32.3 |
| 1,1 | 5090 | 18,188 / 17,666 | 2,748 | 31.5 |
| 7,4 reversed | 3090 Ti | 13,188 / 22,666 | 2,139 | 29.0 |

- Every ratio fit, including the reversed 7,4 (22,666 of 24,564 MiB). At `1,1` the total is 35,854 MiB
  (about 37.6 GB), against the lesson's estimate of about 38 GB. This is a mixed 32 GB + 24 GB pair, so it
  does not test the lesson's two-3090 figures (the 27 tokens per second ceiling).
- Load time to first healthy response: 9.2 to 12.3 s per two-card cell with the file in the operating
  system's cache; 42.8 s for the first load of the run (the single-card cell), read from an NVMe drive.
- One card alone (3090 Ti, `--n-gpu-layers all`): the load did **not** fail. Healthy after 42.8 s,
  24,270 of 24,564 MiB used, then 14.0 prefill tok/s and 0.33 decode tok/s (64 tokens took 191 s), about
  100 times slower than two cards. The server log has `common_fit_params: failed to fit params to free
  device memory: n_gpu_layers already set by user to -2, abort`. Interpretation, not observed directly:
  under WSL2 the Windows NVIDIA driver can place what does not fit in VRAM in system memory instead of
  refusing; a native Linux install is expected to give an out-of-memory error, which was not tested.
  Without `--n-gpu-layers all` the card used 22,458 MiB and decoded at 2.36 tok/s on one short request
  (10-token prompt, 64 generated, single run).
- Ollama 0.34.4 with `OLLAMA_SCHED_SPREAD=1` on both cards, the model imported from the same local file
  with a Modelfile (not pulled from hf.co). With no context setting the log showed
  `default_num_ctx=262144` from `total_vram="55.8 GiB"`, the model capped it at 131,072, the KV cache alone
  was 32,768 MiB, `ollama ps` showed `70 GB`, `22%/78% CPU/GPU`, 51 of 65 layers offloaded, 30,412 /
  22,532 MiB used, and a short coding request generated at 3.76 tok/s. With `PARAMETER num_ctx 8192`:
  `37 GB`, `100% GPU`, context 8192, 65 of 65 layers, KV cache 2,048 MiB, 21,090 / 15,304 MiB, 30.93 tok/s.
  The lesson's prompt returned `dual-gpu-ready` in the default-context run. The `OLLAMA_CONTEXT_LENGTH`
  variable was not tested.
- Driver note: the `cold` flag in `cells.json` sits on the first two-card cell (`7,4`), but the genuinely
  cold load was the single-card cell that ran first. The captured evidence was not edited; the driver now
  marks the first cell run.

The lessons were updated from this (the two-card lane in the hardware-lanes module).

## Steps added on 2026-11-15 (run by hand on 2026-11-21)

The 2026-11-15 release added lab steps that the driver does not cover: `scripts/validate-labs.mjs`
has no subcommand for any of them. They were run by hand on 2026-11-21 (results in the section above;
vLLM and the Open WebUI browser step excepted). The original instructions follow so the
steps can be repeated: run them by hand after tier one has passed, on
the same pinned 7B model, bound to loopback, one at a time, and capture each into `captures/` with the
usual redaction. These need no GPU beyond what the tier-one llama.cpp lab already uses, except where
noted. Reconcile each output against its lesson; replace its "representative" label only with captured
output.

A. **First-lab smoke test** (`first-local-program/first-lab`). With a loaded llama.cpp server on
   `127.0.0.1:8080` and `--ctx-size 8192`: `curl /v1/models` (copy the model id), one short chat request
   with `max_tokens: 8` and `-w` timing, one oversized request (built with the lesson's `make-big.mjs`)
   and the readable refusal, a JSON-format request whose reply is parsed, then stop the server and
   confirm the port is closed. Check: the `usage` numbers add up (the lesson shows 17 + 2 = 19), the
   oversized-request body and status match the lesson's (`exceed_context_size_error`, 400), and the
   failure-mode lines (connection refused, 401 with a key, `finish_reason: length`) match what you see
   when you cause each.

B. **Concurrency sweep with curl** (`operations/sweep-lab`). A llama-server started with `-np 8`, the
   alias `local-7b`, then `one.sh` and `seq 1 64 | xargs -P N -I{} ./one.sh` at `-P 1`, `-P 8` and
   `-P 16`, reading n, p50, p95, max and non-200 with the lesson's `awk` line. Check: the lesson's
   figures (p95 0.030, 0.060, 0.120 s) are labelled illustrative and will differ; confirm the shape
   (p95 roughly doubles once concurrency exceeds the slot count) or reword the lesson to what is
   measured. Also run `llama-batched-bench -npl 1,2,4,8,16` and note its column names.

C. **`--api-key` steps** (`serving/auth-and-keys`, the llama.cpp hosting lab, the first-lab note, and the
   capstone). Create a key file with `openssl rand -hex 24 > keys.txt; chmod 600 keys.txt`, start
   `llama-server --host 127.0.0.1 --api-key-file ./keys.txt`, and confirm: no key gives 401, a wrong key
   gives 401, the right key gives 200, and `/health` answers without a key. Repeat with `--api-key` and
   two comma-separated keys. Check each claim the lessons make about what the key does not cover, and
   confirm the lessons' statement that a browser page on another origin can still reach a loopback
   server (the default CORS behaviour) matches the build you pinned. For vLLM, repeat with `--api-key`
   and confirm which routes it leaves open.

D. **Embedding lab** (`rag-ingestion-grounded-answer/embedding-lab`). Download
   `nomic-embed-text-v1.5.Q8_0.gguf` from `nomic-ai/nomic-embed-text-v1.5-GGUF` at a commit you record
   and checksum it (the lesson says about 140 MiB), serve it with `llama-server --embedding --host
   127.0.0.1 --port 8081`, poll `/health`, then run the three `/v1/embeddings` requests and `cos.mjs`.
   Check: vector length 768, norm 1.0000, the ranking (leave chunk above expense chunk; the lesson's
   0.742 and 0.436 are placeholders), the effect of dropping the `search_query:` prefix, the truncated
   and re-scaled comparison at 256, and the two failure messages (not an embedding model, pooling none).
   Note the default pooling the model file selects, which the lesson leaves to the model.

E. **Capstone front door** (`local-service-capstone/auth-and-limits`, `exercises/front-door.mjs`). Start
   the pinned model on `127.0.0.1:8080`, export two client keys, run
   `CLIENT_KEYS=alice:$KEY_ALICE,bob:$KEY_BOB node exercises/front-door.mjs`, and run the lesson's three
   probes: a valid key (200, reply capped at 128 tokens although 500 was asked), no key (401), and eight
   at once (four 200 and four 429, the `MAX_INFLIGHT` of 4). Also: a body over 8,192 bytes (413), a body
   that is not a JSON object (400), the upstream stopped (502), and a revoked key (remove it, restart,
   401, other client unaffected). The repository's `tests/front-door.test.js` already checks each status
   against a stand-in server on ephemeral ports; this step checks the same against a real llama-server.

F. **Quantities the new lessons assert and that need a real run**: the 4.85-bit nominal and 4.92-bit
   measured bits per weight for the lab model (found by searching the course data for `4.85` and `4.92`; they appear in the quantization, hardware and architecture lessons), the `--context-shift`
   default (the lessons state it as disabled, per the llama.cpp README read on 2026-11-15), the default
   port (resolved 2026-11-21: the pinned build defaults to 8080 while the current README says 9931; the lessons say so and still pass `--port`), and
   the prefix-cache behaviour described in the serving lessons.

## Run of 2026-11-22: the module 25 live path and the module 24 Pi lessons

Setup: one NVIDIA card under WSL2, the pinned llama.cpp image (build b10920), an 8,192-token window, one
slot, `--jinja`, Pi 0.84.4. The evidence is held outside this repository and has not been added to it.

**Module 25 live path.**

- Qwen2.5-Coder-7B Q4_K_M made no structured tool call in 5 of 5 lesson runs and in 0 of 20 probe
  requests, and the agent still printed `status: final` and exited 0.
- Qwen2.5-7B-Instruct Q4_K_M made structured calls in 5 of 5 runs (`list_files` then `read_file`, 3 turns)
  and in 20 of 20 probes.
- Across the two days the probe sent 30 requests to each model (10 on 2026-11-21, recorded under "Run of
  2026-11-21" above, and 20 on 2026-11-22): the Coder model returned no structured call in any of the 30,
  and the Instruct model returned one in all 30. The lessons that say "30 probe requests" mean these.
- `run_tests` was refused when denied and ran when approved.
- In the injection drill the model requested the injected path, the harness refused it, and the fake secret
  did not appear.
- Without `--jinja` the server answered HTTP 500 `tools param requires --jinja flag`.
- Router mode needs the `model` field.

**Module 24 Pi.**

- Pi's built-in llama.cpp provider did not resolve the model in a non-interactive offline run, and a custom
  provider entry was used. The interactive `/login`, `/llama`, `/model` flow was not run.
- The Coder model made no tool call in the read-only lab or the capstone.
- The Instruct model passed the read-only lab (it used `read`; a create-file attempt produced no file).
- The Instruct capstone run failed: the edit did not match and the file was unchanged; the model ran
  `node --test src/summarize.js`, saw 1 pass and claimed success; the independent test still showed 1 failing.
- Every Pi run was wrapped in a read-only filesystem sandbox except the lab folder. One run per cell.
- Not run: the Pi install command, Open WebUI, Oh My Pi against a model, and the no-network container steps.
  Oh My Pi was not run against any model; the help output of an installed copy listed the same four approval
  modes as its documentation (`always-ask`, `always-ask-cached`, `write`, `yolo`).

### Corrections of 2026-11-22 that were not executed

The corrections of 2026-11-22 (the tools-and-route lesson, the image pins, the Modelfile import route, the
macOS forms and the pinned package versions) were written from vendor documentation and were not executed,
on any operating system.

### Not run on 2026-11-30

The following lesson steps were written or changed on 2026-11-30 and were not executed. Where a lesson shows
output for them, that output is representative, not recorded.

- The local-wheel install.
- The `merge.py` tokenizer line.
- The needle test with the 2,040 and 8,040 counts.
- The `run-eval.mjs --threshold 0` procedure, which uses two ports.
- The zsh `setopt interactivecomments` lines (macOS).
- The two-line regex.

## Run of 2026-12-14: the front door and the llama-server flags

Setup: one NVIDIA card under WSL2, shared with other work (nothing was stopped), the pinned llama.cpp image
(the server reports build b10920), `qwen2.5-coder-7b-instruct-q4_k_m.gguf` mounted read-only, one container
published on loopback at a free port. One run used `--n-gpu-layers 0 --threads 4` (CPU only). The flags
were passed with `docker run`; the one-GPU Compose overlay was started separately (see below), the two-GPU overlay and
the full stack were not. The evidence is held outside this
repository and has not been added to it.

- With `--ctx-size 8192 --parallel 4`, `/props` reports `n_ctx: 2048` and `total_slots: 4`, and `/slots`
  reports `n_ctx: 2048` for each of the four slots. A 3,035-token request returned HTTP 400
  `exceed_context_size_error` ("request (3035 tokens) exceeds the available context size (2048 tokens)"); a
  1,535-token request returned 200. On this build the window is divided across the slots: each request
  gets 2,048 tokens.
- The container started and served with `--security-opt no-new-privileges --cap-drop ALL`.
- Model server with and without its own key (2026-12-14, llama.cpp server build b10920 in the pinned container, one GPU, loopback only, removed afterwards; all requests made with `curl`, none from a browser). Without a key: a chat request carrying `Origin: https://evil.example` returned 200 with `Access-Control-Allow-Origin: https://evil.example`; an `OPTIONS` preflight returned 200 allowing `GET, POST, DELETE, OPTIONS` and any header; a `text/plain` chat request returned 200. With `--api-key-file`: `/health` 200 without a key; chat with no key or a wrong key 401, with the key 200; `/v1/models`, `/props`, `/slots` and `/metrics` 401 without a key; `GET /` 415 without a key (not investigated). Front door with `UPSTREAM_API_KEY` set: 200 for a client key, 401 without one; front door without `UPSTREAM_API_KEY` against the keyed server: 401 even for a valid client key; the upstream key did not appear in the front door's log. Limits of this run: the key file was made readable to all users (mode 644) so the container could read the mounted file, which a learner's native run with `umask 077` does not need; the capstone's command block (`API_KEY_FILE=llama.key ... ./exercises/serve.sh`) was not run end to end, only checked with a stand-in program that printed the arguments (`--api-key-file llama.key` was passed).
- `MODELS_DIR` fails closed (2026-12-14; `docker compose config`, and afterwards the `llama` service of the one-GPU overlay was started alone once more: refused with the message when `MODELS_DIR` was unset, healthy after 5 s when it was set, then removed; nothing pulled): with `MODELS_DIR` unset, `WEBUI_SECRET_KEY=x docker compose -f compose.yaml config` and both llama overlays (with `GPU_A=x GPU_B=y MODEL_FILE=m.gguf`) exit 1 with `required variable MODELS_DIR is missing a value: set MODELS_DIR to the full path of the folder that holds the model file, for example export MODELS_DIR=/path/to/models`; with `MODELS_DIR=/mnt/nvme/ai-curriculum-lab/models` all three render and exit 0. Before the change an unset variable rendered `./models` relative to `exercises/`.
- With `--api-key-file`, a request without the key got 401; a request whose header came from a file
  (`curl -H @file`, the file holding `Authorization: Bearer <key>`, written under `umask 077` with `printf`) got 200.
- `exercises/front-door.mjs` in front of the real server with `UPSTREAM_API_KEY` set: a wrong client key
  got 401; `{"messages":"hi"}` got 400 `messages must be a list`; a 5-character key in `CLIENT_KEYS` was
  refused at start with the 24-character message; a long-story request with `max_tokens: 9999`, `n_predict: 4000`,
  `max_completion_tokens: 4000` and `n: 3` returned 200 with one choice, `completion_tokens: 128` and
  `finish_reason: length` (the cap held and the extra fields were dropped; the same body sent straight to
  llama-server returned 3 choices and 1,206 completion tokens); a body announced as 9,000 bytes got 413; `UPSTREAM_TIMEOUT_MS=60` returned 504 `model server too slow`.
- Client disconnect through the front door (CPU run, where the full 128-token answer takes 14.4 s): the
  client left at 1.5 s, the slot was still busy 0.5 s later and idle 1 s later; the server log showed
  `cancel task` and `stop processing: n_tokens = 69` (49 prompt tokens, so about 20 generated instead of
  128). Cancellation lags by up to about a second. Direct to llama-server (GPU run): the client left at
  0.5 s of a 6.2 s generation, the slot was idle within about 1.3 s, and the log showed `cancel task`.
- One run of each case; times are single measurements.

Also run that day: the `llama` service of `exercises/compose.llama-1gpu.yaml`, started alone with Compose
(`up -d --no-deps llama`, a separate project name) with `no-new-privileges` and `cap_drop: ALL`: it answered
`/health` with 200 and `docker inspect` showed both settings and a loopback-only published port.

Not run: the two-GPU overlay, the full Compose stack, Open WebUI, Ollama, LiteLLM, the LoRA lab, anything on a
second GPU, and Windows or macOS. None of the items in "Not run on 2026-11-30" was covered by this run.

## Tier 2 (ask before stopping; restore after)

These labs need VRAM that other processes on this machine are currently
using. The driver's `tier2Gate` refuses to proceed until `LAB_TIER2_STOPPED=1`
is set, and prints the same manual step every time:

> List other GPU workloads, ask the owner which may be stopped, `docker stop`
> that recorded list, set `LAB_TIER2_STOPPED=1`, then re-run. Restore the same
> list with `docker start` when this tier ends or is aborted.

11. `lab llama-2gpu-large` — the lesson's own model,
    `Qwen2.5-Coder-32B-Instruct-GGUF` Q8_0 (~34.8 GB). Downloading it is
    itself an owner decision (bandwidth, disk, time), so the driver never
    downloads it: set `LAB_MODEL_32B_PATH` to a file you already have, or
    read the printed instruction and fetch it yourself, then re-run. Once
    present, this lab loads it on the single 24 GB card, records load time
    (compare it with the overlay's `start_period`), and runs a five-cell
    split/order matrix on both cards. **Run on 2026-11-21** (see the 32B
    section above): the single-card load did not end in an out-of-memory error
    on this machine; it loaded and then crawled.
12. `lab vllm` — pulls `vllm/vllm-openai:<pinned tag>` (~10 GB) and
    `Qwen/Qwen2.5-0.5B-Instruct`, runs on the second card with
    `--gpu-memory-utilization 0.25 --max-model-len 2048`, and sends the
    lesson's request.
13. `lab mixed-arch` — brings `server-cuda` up on both cards together (one
    Ada/Ampere-class card, one Blackwell-class card) to test whether one
    image ships kernels for both architectures. **Answered on 2026-11-21 by
    the tier-one `llama-2gpu` lab**, which runs the pinned image on an
    RTX 5090 (Blackwell) and an RTX 3090 Ti (Ampere) together: it worked, and
    the two-GPU overlay comment says so. It is no longer needed as a
    separate step; the vLLM lab above remains not run (the 32B lab was run, see
    item 11).

## Manual steps (the driver never does these)

- **Stopping / restoring other VRAM consumers** — see Tier 2 above. Always a
  human decision, always logged, always reversed.
- **The 32B download** — the driver only checks for the file and prints the
  `curl`/`hf download` command; a human runs it (or supplies an existing
  file). On 2026-11-21 the file was supplied locally through
  `LAB_MODEL_32B_PATH` and its SHA-256 was checked against the publisher's.
- **Open WebUI first-account signup** — the first browser visit to a fresh
  Open WebUI instance creates the admin account interactively. There is no
  API for this. Do it once per evidence run (or reuse the same
  `open-webui-data` volume across runs to skip it), then re-run `lab
  webui-ollama` / `lab webui-llama` if you want the model-list check to move
  from `manual-pending` to `ok`.
- **Restarting anyone else's containers** is never automated by the driver,
  tier 1 or tier 2.

## Evidence layout

```
output/lab-validation/<date>/
  results.json          one appended object per subcommand/lab run
  report.md             written by `evidence`: one section per lab
  raw/<lab>/...          real stdout, stderr, timing, HTTP bodies (gitignored via raw/.gitignore; never commit)
  raw/.redaction-state.json   the UUID→letter map, so letters stay stable across runs
  captures/<lab>/...      the same files after redact()
  generated/              overlay compose file, generated litellm config, Ollama Modelfile
```

`raw/` holds real GPU UUIDs, real paths, and unredacted command output. A
`raw/.gitignore` containing `*` is created the first time anything is written
there. Only `report.md` and `captures/` are meant to be reviewed or archived;
never copy from `raw/` directly into a commit or a lesson.

## Redaction rules

Applied by the exported `redact(text, state)` function to everything copied
from `raw/` into `captures/`, and to `report.md`:

- GPU UUIDs (`GPU-[0-9a-f-]{36}`) become `GPU-<a>`, `GPU-<b>`, `GPU-<c>`, … in
  first-seen order, tracked in `state.uuidMap` and persisted to
  `raw/.redaction-state.json` so the same physical card keeps the same letter
  across separate subcommand invocations.
- In anything that looks like a container/process listing (a `docker ps`,
  `docker compose ps`, or `ss -ltnp` capture), every data row that does not
  mention an `ai-curriculum-lab-*` name is dropped; header rows are kept.
  This redacts the sibling project by construction — the code never contains
  its name.
- `WEBUI_SECRET_KEY`, `LITELLM_MASTER_KEY`, and `OPENROUTER_API_KEY` values,
  and any `sk-...`-shaped token, are replaced with `<redacted>` /
  `<redacted-key>`.
- The models directory path becomes `./models`; the repository's absolute
  path becomes `.`; the home directory becomes `~`. Substitutions run
  longest-match-first so a models directory nested under the repo (or vice
  versa) redacts correctly.

Before treating any capture as safe to share, grep it for the sibling
project's names and ports and for any GPU UUID prefix that survived — the
same check stage E's verification runs against the full diff.

## Lesson outputs to reconcile with reality

The `evidence` report should call out every place a captured output differs
from what a lesson currently claims, at minimum:

- the download command shape (the lessons now name the exact filename; the earlier `--include` pattern check recorded three matching files);
- the exact `nvidia-smi --query-gpu` column shape on this driver version;
- `ollama ps` columns (resolved 2026-11-21: 0.34.4 prints `NAME ID SIZE PROCESSOR CONTEXT UNTIL`);
- the `/health` 503 body while a model is still loading (resolved: `{"error":{"message":"Loading model","type":"unavailable_error","code":503}}`);
- `usage`/`timings` field names actually present in chat vs. completion
  responses;
- `docker compose ps` column layout;
- the `run-eval` summary line's exact wording (resolved: `gate: pass rate 100.0% >= threshold 100% -> PASS`);
- the symptoms table's `ss -ltnp` shape (and whether `docker ps` should be
  added there as an owner-lookup source);
- any `--n-gpu-layers` / `--parallel` default claims the lessons make (partly resolved: with no `-c` the context is the model's 131,072 and there are 4 slots).
- the 2026-11-15 steps A to F above: the oversized-request error body, the `-np 8` sweep shape, the key behaviour (401 versus 200, public `/health`, what a key does not cover), the embedding length, norm and ranking, and the front door's 200, 400, 401, 413, 429 and 502 outcomes (resolved 2026-11-21 for everything that ran: see "Run of 2026-11-21"; vLLM's key scope is still unverified).

## Run of 2026-12-14: the LiteLLM gateway under container hardening flags

Owner-approved single use of the already-present image
`ghcr.io/berriai/litellm:v1.100.5@sha256:4ccf5b803be3d8d3b932a21d41230b5e9713962e567a5562a66cc75af545801a`
(`--pull never`; nothing pulled; it is inside four High advisories fixed in 1.103.0 to 1.111.0, see the lesson note).
`docker image inspect` showed the image runs as `root` with entrypoint `docker/prod_entrypoint.sh`, command `--port 4000`.
Setup: loopback publish on a random free port (4000 was taken by an unrelated container), a throwaway generated master key
passed with `--env LITELLM_MASTER_KEY`, `OPENROUTER_API_KEY=dummy-not-a-key`, the checked-in `exercises/litellm_config.yaml`
(mode 644) mounted read-only, `OLLAMA_API_BASE=http://127.0.0.1:9` (nothing listens, so the chat request must fail upstream),
no Compose network and no real model server (the one Ollama on this machine is a container published on loopback only,
which a container cannot reach without changing it). Four runs, each removed afterwards (none left):

| Run | Extra flags | Ready after | Log lines | Permission errors | `/v1/models` no key / key | Chat to `local-general` |
|---|---|---|---|---|---|---|
| baseline | none (the lesson as it was) | 11.5 s | 120 | none | 401 / 200, both aliases | 500, connection refused at 127.0.0.1:9 |
| caps | `--cap-drop ALL --security-opt no-new-privileges` | 10.6 s | 120 | none | 401 / 200 | same 500 |
| ro | caps + `--read-only --tmpfs /tmp` | 10.4 s | 120 | none | 401 / 200 | same 500 |
| user | ro + `--user 65534:65534` (`id` showed `nobody`) | 9.7 s | 120 | none | 401 / 200 | same 500 |

`/health/readiness` returned `{"status":"healthy","db":"Not connected"}` and `/health/liveliness` 200 in every run. The logs
differed only in timestamps, memory addresses and a random banner line. All four options were then put in the lesson's two
`docker run` blocks. Not run: a live Ollama or any real model answer, the hosted OpenRouter route, the cache and reasoning
labs (they need the gateway to answer or to write nothing more, but were not exercised under the flags), the Compose network
route, the macOS form and Docker Desktop, `--user` with a mode 600 config file, any longer soak, and the exercise driver
`scripts/validate-labs.mjs`, whose own `docker run` for LiteLLM does not carry the flags. Transcript with keys removed: kept
outside the repository by the reviewer; the figures above are copied from it.

## Run of 2026-12-14: Open WebUI administrator created from environment variables

Owner-approved use of the already-present image `ghcr.io/open-webui/open-webui:v0.11.4@sha256:9591b13f13843c7721c2b8eaf7382846c81b3ffe126526d1888d1fed50c6a33f`
(nothing pulled; the two Medium advisories noted in the lesson apply; a throwaway account and volume on loopback only). Compose project
`ai-curriculum-lab-webui`, Open WebUI alone (`up --no-deps open-webui`, no model backend), port 3917, secret key and admin password generated in the shell,
all requests with `curl` against `/health`, `/api/config` and `/api/v1/auths/...`, none from a browser. Full transcript: the owner's review folder, `lab/webui/RESULTS.md`.

- Without `WEBUI_ADMIN_PASSWORD`, `docker compose config` stops with `required variable WEBUI_ADMIN_PASSWORD is missing a value: set WEBUI_ADMIN_PASSWORD in your shell, never in this file`.
- First start with both variables: `/api/config` reports version 0.11.4 and `enable_signup: false`; sign-in with the email and password 200 (role admin, name "Admin"); a wrong password 400; a sign-up for a second account 403.
- After `docker compose restart`: sign-in 200, sign-up 403.
- A second `up` with a different password in the shell and the same volume: the original password still signs in (200), the new one 400, sign-up 403 (the variables apply only while no account exists).
- With `ENABLE_PERSISTENT_CONFIG=False` and nothing else: on a fresh volume the first start closed sign-ups (403), but after a restart `enable_signup` was true and a sign-up returned 200 (role pending); on the volume of the earlier test the admin still signed in (200) and a sign-up returned 200. With `ENABLE_SIGNUP: "False"` added, a fresh volume stayed closed after a restart (sign-up 403, admin sign-in 200). The overlays now set it.
- Cleanup: `down -v` for the one project; no `ai-curriculum-lab-webui` container, network or volume remained.
- Not run: the browser sign-in page, the Ollama connection and model list in the browser, the web-page (cross-origin) claim of the first account, the llama overlays as complete Compose stacks with these variables (only their rendered configuration is tested), and a Mac run.

## Cleanup

```
LAB_VALIDATE=1 node scripts/validate-labs.mjs clean            # containers + project, volumes kept
LAB_VALIDATE=1 node scripts/validate-labs.mjs clean --volumes   # also drops ai-curriculum-lab-* volumes
```

`clean` runs `docker compose -p ai-curriculum-lab down` (with `-v` only when
`--volumes` is passed), then `docker rm -f` on every remaining container whose
name starts with `ai-curriculum-lab-`. If `docker ps` ever returns a name that
does not carry that prefix, `clean` refuses (exit 2) instead of removing it.
It prints what it removed, then re-runs `node exercises/ports.mjs` so you can
confirm the ports are free again. Restart whatever you stopped for tier 2
yourself — `clean` does not track or restore other people's containers.
