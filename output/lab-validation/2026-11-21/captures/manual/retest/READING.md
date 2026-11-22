## Step A: first-local-program/first-lab
1. `usage` for "Reply with only: ok": observed `prompt_tokens 34, completion_tokens 2, total_tokens 36` (lesson shows 17 + 2 = 19). The Qwen chat template adds a default system message. Replace with 34 + 2 = 36.
2. Timing: first request 0.93 s, repeat 0.019 s (lesson 0.84 s). Response top-level keys: choices, created, model, system_fingerprint, object, usage, id, timings.
3. `/v1/models` body keys: `models`, `object`, `data`; entry keys id, aliases, tags, object, created, owned_by, meta. Without `--alias` the id is the model file path as given to `-m`.
4. BUG in `make-big.mjs`: `.repeat(2500)` writes 45,133 characters (lesson says 47,200) which is only 7,535 tokens, so it FITS an 8,192 window and the server answers 200. With `.repeat(4000)` (about 72,100 characters) the server refuses: status 400, body `{"error":{"code":400,"message":"request (12070 tokens) exceeds the available context size (8192 tokens), try increasing it","type":"exceed_context_size_error","n_prompt_tokens":12070,"n_ctx":8192}}`. Change the script to 4000, the prose to "about 72,000 characters", "about 12,000 tokens" stays true. (Exact character count is re-captured in the final verification run.)
5. Wrong model name: the single-model server answers 200 and ignores the name (lesson: "a 400-class error naming the model"). Reword: a single-model llama-server answers whatever name you send; the router mode and other servers reject an unknown name.
6. JSON step: with the lesson's request the 7B coder model replies inside a ```json fence, so `check-json.mjs` throws `SyntaxError: Unexpected token '`'`. Tested fixes on this build: (a) `"response_format":{"type":"json_object"}` does NOT help (still fenced); (b) `"response_format":{"type":"json_schema","json_schema":{"name":"r","schema":{"type":"object","properties":{"sessions":{"type":"integer"},"totalMinutes":{"type":"integer"}},"required":["sessions","totalMinutes"]}}}` gives pure `{"sessions":3,"totalMinutes":75}` and parses; (c) adding "with no code fence and no other text" to the prompt also gives pure JSON. Teach: run the plain request first and SEE the fence failure (that is the lesson's own listed failure mode, now the expected first result), then add the schema constraint and pass. Captured success line: `sessions,totalMinutes number number`.
7. `finish_reason: "length"` case confirmed. With `--api-key`, `/v1/models` without a key gives 401 (lesson correct). Port closed after stop: `curl: (7) Failed to connect to 127.0.0.1 port 8080 ... Could not connect to server`.

## Step B: operations/sweep-lab (64 requests per run, `-np 8`, 5090)
`one.sh` runs: 0.667, 0.260, 0.013, 0.010 s (lesson 0.021). Three repeats of the `max_tokens: 1` sweep:
| -P | p50 (3 runs) | p95 (3 runs) |
| 1 | 0.010, 0.010, 0.014 | 0.010, 0.011, 0.015 |
| 8 | 0.030, 0.028, 0.038 | 0.053, 0.033, 0.040 |
| 16 | 0.027, 0.036, 0.043 | 0.039, 0.044, 0.075 |
| 32 | 0.059, 0.070, 0.088 | 0.082, 0.090, 0.108 |
| 64 | 0.072, 0.079, 0.113 | 0.123, 0.138, 0.176 |
non200 = 0 everywhere. With one-token requests each finishes in about 10 ms, so 16 clients barely queue behind 8 slots and run-to-run noise is as large as the effect; the lesson's "p95 doubles from 8 to 16" is NOT what this shows, and "barely moves the p50" from 1 to 8 is wrong (p50 roughly triples, 0.010 to 0.030).
A second sweep with a longer answer (`max_tokens: 64`, prompt "Count from one to forty in words."), with `/metrics` read mid-run (needs `--metrics`):
| -P | p50 | p95 | requests_processing / requests_deferred mid-run |
| 1 | 0.47 | 0.65 | 1 / 0 |
| 8 | 1.16 | 1.25 | 8 / 0 |
| 16 | 2.43 | 2.46 | 8 / 8 |
| 32 | 4.85 | 4.87 | 8 / 24 |
Here the shape is plain: past the slot count, latency doubles each time concurrency doubles, and the extra requests are counted as deferred. Rewrite the lesson's table and "Read it" paragraph around these captured numbers: keep the one-token sweep (short), add the 64-token sweep as the one that shows queueing, show the `/metrics` line. Also: per-request time rises from 1 to 8 even with free slots, because the slots share one GPU.
`llama-batched-bench` is NOT in the pinned server image (`ls /app` lists no such file); say it ships with a full llama.cpp build, not with the server image.
2,000-token prompt probe: prompt_n 1,451 evaluated in 167 ms = 8,692 tok/s on this card (lesson's 4,000 tok/s arithmetic is an example; say so).

## Step C: keys and CORS (serving/auth-and-keys, hosting lab, first-lab note, capstone)
- Key file and `--api-key`: no key 401, wrong key 401, right key 200, empty variable 401, several keys work, a comment line is not a key, two comma-separated keys both work and the joined string is refused. 401 body: `{"error":{"message":"Invalid API Key","type":"authentication_error","code":401}}`.
- Routes open WITHOUT a key on this build: `GET /health` and `GET /v1/health` (both 200). Everything else probed needs the key: /v1/models, /models, /props, /slots, /metrics, /api/tags, /tokenize, /v1/chat/completions (401). Lesson says only `/health` is open: add `/v1/health`.
- CORS default: the server reflects any Origin (`Access-Control-Allow-Origin: https://example.invalid`, `Access-Control-Allow-Credentials: true`), and a preflight (OPTIONS) is answered 200 even when a key is set. `--cors-origins localhost` stops the reflection for other origins. The lessons' statement that a page on another origin can reach a loopback server by default is CONFIRMED.
- vLLM not run (image not on this machine).

## Step D: rag-ingestion-grounded-answer/embedding-lab
- File: nomic-embed-text-v1.5.Q8_0.gguf at commit 0188c9bf409793f810680a5a431e7b899c46104c, 146,146,432 bytes (139.4 MiB; lesson "about 140 MiB" fine), sha256 3e24342164b3d94991ba9692fdc0dd08e3fd7362e0aacc396a9a5c54a544c3b7. GGUF metadata: pooling_type 1 (mean), embedding_length 768, context_length 2048.
- Vector length 768, norm 1.0000. Scores WITH prefixes: leave chunk 0.895, expense chunk 0.526 (lesson placeholders 0.742 and 0.436). Cut to 256 and re-scaled: 0.907 and 0.559 (placeholders 0.731, 0.452). Question without prefix, chunks prefixed: 0.874 / 0.491. Nothing prefixed: 0.801 / 0.493. Cut to 256 WITHOUT re-scaling: norm 0.5987.
- Failure bodies: not started with the embedding flag: status 501 `{"error":{"code":501,"message":"This server does not support embeddings. Start it with `--embeddings`","type":"not_supported_error"}}`; `--pooling none`: status 400 `{"error":{"code":400,"message":"Pooling type 'none' is not OAI compatible. Please use a different pooling type","type":"invalid_request_error"}}`.
- First reply starts `{"model":"nomic","object":"list","usage":{"prompt_tokens":14,"total_tokens":14},"data":[{"embedding":[0.0432…`.

## Step E: local-service-capstone/auth-and-limits (exercises/front-door.mjs against a real server)
All statuses confirmed: 200 with key; 401 `{"error":"missing or wrong key"}`; eight at once = four 200 + four 429; reply capped at 128 completion tokens with finish_reason length when 500 asked; 413 `{"error":"request too large"}` over 8,192 BYTES (2,800 multi-byte characters refused); 400 `{"error":"body is not JSON"}` / `{"error":"body must be a JSON object"}`; revoked key 401 while the other client stays 200; upstream stopped 502 `{"error":"model server unavailable"}`; log lines hold client name, status, ms and no key or prompt.
- Lesson's representative reply "The refund window is 30 days [S1]." cannot come from this probe: front-door.mjs does no retrieval, and the real model answered with a general explanation of refund windows. Fix the representative reply or the comment that says the retrieval step runs here.

## Step F: asserted quantities
- Default port: `llama-server --help` in the pinned build b10920 says `--port PORT  port to listen (default: 8080)`, and a server started with no `--port` listened on 8080; nothing on 9931. The llama.cpp master README read on 2026-11-21 says `(default: 9931)`. So the default DIFFERS BY BUILD. Every lesson that says "the built-in default is 9931" (llama.cpp hosting lab, runtimes, conversation: search for 9931) must say: the build this course pins defaults to 8080, the current README documents 9931, which is exactly why the course always passes `--port`.
- Default host 127.0.0.1; context shift "default: disabled" in --help and behaviourally (generation stopped at 494 of 900 tokens with `-c 512`, `truncated: true`; with `--context-shift` it reached 900); `--jinja` default enabled; `--cache-prompt` default enabled.
- Default context: with no `-c`, n_ctx = 131,072 (the model file's context_length), 4 slots by default on this build (`total_slots: 4`).
- Bits per weight: 7,615,616,512 parameters, 4,683,073,536 bytes, measured 4.919 (lesson 4.92 correct). Nominal 4.85 gives 4.617 GB against 4.683 GB real: a 1.4% gap (lesson says "about 1%": change to "about 1.4%").
- Prefix cache: identical second request reused 785 of 786 prompt tokens (`timings.cache_n: 785`, `prompt_n: 1`); a request sharing the prefix reused 780 and recomputed 6; `cache_prompt: false` gives cache_n 0; omitting the field reuses (on by default).

## Not run
vLLM lab and the vLLM key check (image not present; about 10 GB pull not done). The 32B two-card lab (file not on disk; the runbook makes that download an owner decision). Open WebUI first-account signup and model list (manual browser step). Pi harness against the local model.
