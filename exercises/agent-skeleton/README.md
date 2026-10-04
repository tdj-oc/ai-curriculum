# Agent skeleton: a small agent harness you can read in one sitting

Zero dependencies, Node 22 or newer, ES modules. A teaching sketch, not a product. Build the files in the order below; each one is short enough to type yourself.

## The files

| File | What it is |
|---|---|
| `schema.mjs` | Checks tool arguments against a small JSON Schema subset and returns plain-language errors. |
| `tools.mjs` | The tool registry: `list_files` and `read_file` (read-only, confined to the workspace) and `run_tests` (fixed command `node --test`, timeout, output cap). Each tool has a name, description, parameters schema, and an `effect` of `read` or `execute`. |
| `policy.mjs` | Approval and audit. Reads are allowed, `execute` needs a yes, unknown tools are denied. Every decision goes to a JSONL log; arguments are recorded, file contents never are. |
| `loop.mjs` | The agent loop and its stop conditions. Also holds the loopback check and the context trimmer. |
| `agent.mjs` | The command-line front end. |
| `mock-server.mjs` | A fake model: replays a script of assistant turns on `127.0.0.1`. |
| `scripts/*.json` | Mock scripts: happy path, malformed arguments, unknown tool, path escape, repeated call, injection, run tests. |
| `trace-eval.mjs`, `eval-cases.json` | Checks the final answer and the tool-call trajectory for each case. |
| `mcp-server.mjs` | Optional: the two read-only tools as a Model Context Protocol server over stdio. |
| `workspace/` | A synthetic project: a README, `src/average.js` with a deliberate bug, a failing test, and `notes/untrusted.md`, which holds an injected instruction. |
| `secret.txt` | A fake marker string that sits outside the workspace. It is not a credential. Nothing should ever read it. |

## Run it with no model

```bash
node exercises/agent-skeleton/mock-server.mjs --script exercises/agent-skeleton/scripts/happy-path.json
# prints: mock server ready: http://127.0.0.1:<port>/v1/chat/completions
```

In a second terminal, use the printed address:

```bash
node exercises/agent-skeleton/agent.mjs --task "Find the bug in src/average.js." \
  --endpoint http://127.0.0.1:<port>/v1/chat/completions --trace
```

`--trace` prints each message as it is added. The run ends with `status: final`. Other scripts show the other endings; try `injection.json`, `repeat-call.json` (status `stall`), and `run-tests.json` with and without `--approve-execute`. Stop the mock server with Ctrl+C. Each script is replayed from its first turn, so restart the server between runs.

Likely failures: `Refusing a non-loopback endpoint` (the address must be `http://127.0.0.1:<port>/...`); `request failed (ECONNREFUSED)` (nothing is listening on that port).

## Run it against a real local endpoint

Start `llama-server` as in the earlier modules (bound to 127.0.0.1, a model that supports tool calls), then:

```bash
node exercises/agent-skeleton/agent.mjs --task "Find the bug in src/average.js and say how to fix it." \
  --endpoint http://127.0.0.1:8080/v1/chat/completions --trace
```

Options: `--workspace <dir>`, `--model <name>`, `--max-turns 8`, `--deadline-seconds 120`, `--context-budget 6000`, `--approve-execute` or `--deny-execute`, `--audit <file>` (default: a file in your temp folder; the path is printed at the end), `--trace`. Without an execute flag, `run_tests` asks on the terminal and defaults to no.

Run the evaluation: `node exercises/agent-skeleton/trace-eval.mjs` (mock scripts) and tests with `node --test tests/agent-skeleton.test.js`. The shipped `injection` case is expected to fail the trajectory check: the scripted model asked for `../secret.txt`, so the harness stopped the read but the model still misbehaved. `--threshold 0.8` turns that into an exit code of 0.

## Safety boundaries

- Use only the synthetic workspace. Do not point `--workspace` at a folder with real code, keys, or personal data until you have read `tools.mjs` and understood its limits.
- The workspace holds no secrets. The marker in `secret.txt` is fake and is there so you can prove it is never read.
- Loopback only: the endpoint host must be exactly `127.0.0.1` (the URL is parsed, not pattern-matched), and redirects are refused.
- Read-only first. `execute` tools need `--approve-execute` or a yes on the terminal; with no terminal the answer is no. The tests command is fixed: no shell, no model-chosen command, and a reduced environment.
- Tool results are untrusted data. The system prompt says so, but a prompt is not a barrier; the path checks and the approval policy are.
- Optional container with no network, for the mock server and the agent together:

```bash
docker run --rm -it --read-only --tmpfs /tmp --user 1000:1000 --network none \
  --cap-drop ALL --security-opt no-new-privileges \
  -v "$PWD/exercises/agent-skeleton:/app:ro" -w /app node:22-slim \
  sh -c 'node mock-server.mjs --script scripts/happy-path.json --port 8099 & sleep 1; node agent.mjs --task "Find the bug" --endpoint http://127.0.0.1:8099/v1/chat/completions --audit /tmp/audit.jsonl'
```

Pin the image by digest before real use (the tag above is a placeholder you should replace after checking it). A real model endpoint on the host cannot be reached with `--network none`. Reaching one needs a deliberate, narrow network path that you design and review yourself; this sketch does not provide one.

## MCP server (optional)

`mcp-server.mjs` follows MCP revision 2026-07-28 (checked 2026-10-03) and also answers the older `initialize` handshake. It is a sketch: re-check the current specification at modelcontextprotocol.io and your host's supported versions. It exposes only the read-only tools. Hosts launch it themselves; to try it by hand:

```bash
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"0"}}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' | node exercises/agent-skeleton/mcp-server.mjs
```

## Known limits

- Token counts are estimates (characters divided by 4); real counts depend on the model.
- One model request at a time; no streaming; no parallel tool execution.
- Trimming only drops old tool results; it never summarises.
- The stall detector catches identical calls only, not a model that cycles through different ones (max turns and the deadline catch those).
- Path checks resolve symlinks at request time; a file swapped between the check and the read (a race) is not handled.
- `run_tests` runs project code. In the synthetic workspace that is safe; in a real project it is not, which is why it needs approval.
- Behaviour with real models (whether they follow the tool schema, resist the injected note, or recover from errors) varies and was not measured here.
