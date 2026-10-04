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
   (`api_base: os.environ/OLLAMA_API_BASE`), `--add-host
   host.docker.internal:host-gateway`, and a throwaway master key passed only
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
    present, this lab proves a single 24 GB card OOMs, records load time
    (justifies the overlay's `start_period`), and repeats the split/order
    matrix where it changes the outcome.
12. `lab vllm` — pulls `vllm/vllm-openai:<pinned tag>` (~10 GB) and
    `Qwen/Qwen2.5-0.5B-Instruct`, runs on the second card with
    `--gpu-memory-utilization 0.25 --max-model-len 2048`, and sends the
    lesson's request.
13. `lab mixed-arch` — brings `server-cuda` up on both cards together (one
    Ada/Ampere-class card, one Blackwell-class card) to test whether one
    image ships kernels for both architectures. The outcome decides the
    wording of the mixed-architecture comment in the two-GPU overlay.

## Manual steps (the driver never does these)

- **Stopping / restoring other VRAM consumers** — see Tier 2 above. Always a
  human decision, always logged, always reversed.
- **The 32B download** — the driver only checks for the file and prints the
  `curl`/`hf download` command; a human runs it (or supplies an existing
  file).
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
- `ollama ps` columns (current releases may add a `CONTEXT` column);
- the `/health` 503 body while a model is still loading;
- `usage`/`timings` field names actually present in chat vs. completion
  responses;
- `docker compose ps` column layout;
- the `run-eval` summary line's exact wording;
- the symptoms table's `ss -ltnp` shape (and whether `docker ps` should be
  added there as an owner-lookup source);
- any `--n-gpu-layers` / `--parallel` default claims the lessons make.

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
