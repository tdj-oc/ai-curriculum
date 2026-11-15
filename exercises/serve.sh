#!/usr/bin/env bash
# Start llama-server for one reviewed GGUF with loopback-only binding.
# Usage (from the repository root): set -a; . exercises/.env; set +a; MODEL=./models/<file>.gguf CTX=8192 NGL=all ./exercises/serve.sh
# If you are inside exercises/, run ./serve.sh instead.
# CPU-only or small-GPU lane: NGL=0 (no layers on a GPU) with a Small-rung model.
# One conversation at a time by default (PARALLEL=1, as in the lane commands); raise PARALLEL deliberately.
# This script starts ONE model with --model. The first-program module starts llama-server in router mode directly instead.
# Dual-GPU lane: DEVICES=CUDA0,CUDA1 SPLIT="--split-mode layer --tensor-split 1,1" ./exercises/serve.sh
set -euo pipefail
[ -n "${MODEL:-}" ] || { echo "Set MODEL to the reviewed GGUF path." >&2; exit 2; }
CTX="${CTX:-8192}"
NGL="${NGL:-all}"
PORT="${PORT:-${LLAMA_PORT:-8080}}"
HOST="${HOST:-127.0.0.1}"
DEVICES="${DEVICES:-}"
SPLIT="${SPLIT:-}"
PARALLEL="${PARALLEL:-1}"
LLAMA_SERVER="${LLAMA_SERVER:-./llama-server}"
if [ "$HOST" != "127.0.0.1" ]; then echo "Refusing to bind to $HOST: this learning server is loopback-only." >&2; exit 2; fi
[ -f "$MODEL" ] || { echo "Model file not found: $MODEL (download and verify it first)" >&2; exit 2; }
set -- --model "$MODEL" --ctx-size "$CTX" --n-gpu-layers "$NGL" --host "$HOST" --port "$PORT" --parallel "$PARALLEL"
[ -n "$DEVICES" ] && set -- "$@" --device "$DEVICES"
# shellcheck disable=SC2086
exec "$LLAMA_SERVER" "$@" $SPLIT
