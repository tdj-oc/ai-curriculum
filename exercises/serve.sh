#!/usr/bin/env bash
# Start llama-server for one reviewed GGUF with loopback-only binding.
# Usage (from your course folder, the one that holds exercises/ and models/):
#   set -a; . exercises/.env; set +a; MODEL=./models/<file>.gguf CTX=8192 NGL=all ./exercises/serve.sh
# If the file lost its executable mode, run it as: bash exercises/serve.sh
# If you are inside exercises/, run ./serve.sh instead.
# CPU-only or small-GPU lane: NGL=0 (no layers on a GPU) with a Small-rung model.
# One conversation at a time by default (PARALLEL=1, as in the lane commands); raise PARALLEL deliberately.
# This script starts ONE model with --model. The first-program module does not use it: its first lesson starts
# a router directly, and its last lesson starts one model with --alias directly.
# On Linux and WSL2 the course's llama-server is the CPU archive: use NGL=0 there (a GPU needs the CUDA container).
# Dual-GPU lane: DEVICES=CUDA0,CUDA1 SPLIT="--split-mode layer --tensor-split 1,1" ./exercises/serve.sh
# Loopback is not a login: any program on this machine, and any other account on a shared computer, can reach the port.
# To require a key, put it in a private file and add API_KEY_FILE (llama-server's --api-key-file; see hosting-labs Lab B):
#   (umask 077; openssl rand -hex 24 > llama.key); API_KEY_FILE=llama.key MODEL=... ./exercises/serve.sh
set -euo pipefail
[ -n "${MODEL:-}" ] || { echo "Set MODEL to the reviewed GGUF path." >&2; exit 2; }
CTX="${CTX:-8192}"
NGL="${NGL:-all}"
PORT="${PORT:-${LLAMA_PORT:-8080}}"
HOST="${HOST:-127.0.0.1}"
DEVICES="${DEVICES:-}"
SPLIT="${SPLIT:-}"
PARALLEL="${PARALLEL:-1}"
# llama-server: LLAMA_SERVER if set, else ./llama-server in the current folder, else the one on your PATH.
if [ -z "${LLAMA_SERVER:-}" ]; then
  if [ -x ./llama-server ]; then LLAMA_SERVER=./llama-server; else LLAMA_SERVER=llama-server; fi
fi
if [ "$HOST" != "127.0.0.1" ]; then echo "Refusing to bind to $HOST: this learning server is loopback-only." >&2; exit 2; fi
[ -f "$MODEL" ] || { echo "Model file not found: $MODEL (download and verify it first)" >&2; exit 2; }
set -- --model "$MODEL" --ctx-size "$CTX" --n-gpu-layers "$NGL" --host "$HOST" --port "$PORT" --parallel "$PARALLEL"
[ -n "$DEVICES" ] && set -- "$@" --device "$DEVICES"
if [ -n "${API_KEY_FILE:-}" ]; then
  [ -f "$API_KEY_FILE" ] || { echo "Key file not found: $API_KEY_FILE" >&2; exit 2; }
  set -- "$@" --api-key-file "$API_KEY_FILE"
fi
# shellcheck disable=SC2086
exec "$LLAMA_SERVER" "$@" $SPLIT
