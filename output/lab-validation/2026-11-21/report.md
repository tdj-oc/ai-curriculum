# Lab validation report



Generated 2026-11-21T21:55:22.177Z. Redacted GPU UUIDs use the mapping recorded in this run: GPU-<a>, GPU-<b>, GPU-<c>.



### preflight

- status: ok
- driver: 621.24
621.24
621.24
- portsAvailable: true
- portsJsonStatus: 0
- portsEnvStatus: 0

### model

- status: ok
- includeShapeOk: true
- lfsOid: 509287f78cb4d4cf6b3843734733b914b2c158e43e22a7f4bf5e963800894d3c
- lfsOk: true

### pull

- status: ok
- llamaRepoDigest: ghcr.io/ggml-org/llama.cpp@sha256:6ac921528d613deb0fd142c654735e594a446a1c37a069eeab08d8fd974d4bec

### ollama

- status: fail
- psStdout: NAME    ID    SIZE    PROCESSOR    CONTEXT    UNTIL 


### llama-1gpu

- status: ok
- gpuA: NVIDIA GeForce RTX 5090
- gpuB: NVIDIA GeForce RTX 3090 Ti
- computeAppsStdout: 1, /app//llama-server, [N/A], GPU-<a>


### webui-ollama

- status: ok
- internalCheckStatus: 0
- manualStep: Open WebUI first-account signup required before the model list API works; see docs/LAB-VALIDATION.md.

### webui-llama

- status: ok
- internalCheckStatus: 0
- manualStep: Open WebUI first-account signup required before the model list API works; see docs/LAB-VALIDATION.md.

### litellm

- status: fail
- modelsCount: 1

### run-eval

- status: ok
- summaryLine: gate: pass rate 100.0% >= threshold 100% -> PASS

### serve-sh

- status: ok
- method: ran serve.sh inside the llama.cpp image; checked via docker exec curl, not a published port

### ollama

- status: ok
- evalCount: 6
- evalDuration: 826256000
- psStdout: NAME                ID              SIZE     PROCESSOR    CONTEXT    UNTIL              
lab-model:latest    3d855a63143d    12 GB    100% GPU     131072     4 minutes from now    


### litellm

- status: ok
- modelsCount: 1
- method: gateway joined the lab Compose network and reached Ollama by service name, not through host.docker.internal

### llama-2gpu

- status: ok
- gpuA: NVIDIA GeForce RTX 5090
- gpuB: NVIDIA GeForce RTX 3090 Ti
- computeAppsStdout: 403, /usr/lib/ollama//llama-server, [N/A], GPU-<a>
1, /app//llama-server, [N/A], GPU-<a>
1, /app//llama-server, [N/A], GPU-<a>
1, /app//llama-server, [N/A], GPU-<c>


### pull

- status: ok
- llamaRepoDigest: ghcr.io/ggml-org/llama.cpp@sha256:6ac921528d613deb0fd142c654735e594a446a1c37a069eeab08d8fd974d4bec

### preflight

- status: ok
- driver: 621.24
621.24
621.24
- portsAvailable: true
- portsJsonStatus: 0
- portsEnvStatus: 0

### llama-2gpu-large

- status: ok
