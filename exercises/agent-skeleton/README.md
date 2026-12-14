# Agent skeleton: a small agent harness you can read in one sitting

Zero dependencies, Node.js 22.22 or newer, ES modules. A teaching sketch, not a product. Build the files in the order below; each one is short enough to type yourself.

## The files

| File | What it is |
|---|---|
| `schema.mjs` | Checks tool arguments against a small JSON Schema subset and returns plain-language errors. |
| `tools.mjs` | The tool registry: `list_files` and `read_file` (read-only, confined to the workspace, hidden names and hard-linked files refused; `read_file` takes an `offset` to continue a long file) and `run_tests` (fixed command `node --test`, timeout, output cap). Each tool has a name, description, parameters schema, and an `effect` of `read` or `execute`. |
| `policy.mjs` | Approval and audit. Reads are allowed, `execute` needs a yes, unknown tools are denied. Every decision goes to a JSONL log created readable by you alone; arguments and failure reasons are recorded, file contents never are. |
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

Start `llama-server` as in the earlier modules (bound to 127.0.0.1, with `--jinja`) serving a model that returns structured tool calls. The course uses Qwen2.5-7B-Instruct Q4_K_M, not the Coder lab model: on 2026-11-22 the Instruct model called `list_files` then `read_file` in 5 of 5 runs, while Qwen2.5-Coder-7B wrote its call as text in 5 of 5 runs and the agent still printed `status: final` with `tool calls: (none)`. A router also needs `--model <model-id>`. Then:

```bash
node exercises/agent-skeleton/agent.mjs --task "Find the bug in src/average.js and say how to fix it." \
  --endpoint http://127.0.0.1:8080/v1/chat/completions --trace
```

Options: `--workspace <dir>`, `--model <name>`, `--max-turns 8`, `--deadline-seconds 120`, `--context-budget 6000`, `--approve-execute` or `--deny-execute`, `--audit <file>` (default: `audit.jsonl` in a new private `agent-audit-...` folder in your temp folder, one per run; the path is printed at the end; a path inside the workspace is refused), `--trace`. Each option takes exactly one value; a missing value, a missing `--workspace` folder, or a bad `--audit` folder stops the program with one line and exit code 2. Without an execute flag, `run_tests` asks on the terminal and defaults to no.

Run the evaluation: `node exercises/agent-skeleton/trace-eval.mjs` (mock scripts) and, in the course's source repository only (it is not part of the lab files), tests with `node --test tests/agent-skeleton.test.js` (34 tests, including one that checks every lesson excerpt against these files). The shipped `injection` case is expected to fail the trajectory check: the scripted model asked for `../secret.txt`, so the harness stopped the read but the model still misbehaved. `--threshold 0.8` turns that into an exit code of 0.

## Safety boundaries

- Use only the synthetic workspace. Do not point `--workspace` at a folder with real code, keys, or personal data until you have read `tools.mjs` and understood its limits. Confinement decides which folder, not which files: hidden names (`.env`, `.git/`) and hard-linked files are refused, but a secret in an ordinary file inside the workspace is still readable.
- The workspace holds no secrets. The marker in `secret.txt` is fake and is there so you can prove it is never read.
- Loopback only: the endpoint host must be exactly `127.0.0.1` (the URL is parsed, not pattern-matched), and redirects are refused.
- Read-only first. `execute` tools need `--approve-execute` or a yes on the terminal; with no terminal the answer is no. The tests command is fixed: no shell, no model-chosen command, and a reduced environment.
- Tool results are untrusted data. The system prompt says so, but a prompt is not a barrier; the path checks and the approval policy are.
- Only a `ToolError` message reaches the model. Any other error is reported to the model generically, and its detail goes to the audit log (or to standard error for the MCP server), so host paths are not sent to the model.
- Optional container with no network, for the mock server and the agent together:

```bash
docker pull node:22.23.1-slim@sha256:6c74791e557ce11fc957704f6d4fe134a7bc8d6f5ca4403205b2966bd488f6b3
cd exercises/agent-skeleton
docker run --rm --network none --read-only --tmpfs /tmp --user "$(id -u):$(id -g)" \
  --cap-drop ALL --security-opt no-new-privileges \
  -v "$PWD":/app:ro -w /app node:22.23.1-slim@sha256:6c74791e557ce11fc957704f6d4fe134a7bc8d6f5ca4403205b2966bd488f6b3 \
  sh -c 'node mock-server.mjs --script scripts/happy-path.json --port 8099 & sleep 1; node agent.mjs --task "Find the bug" --endpoint http://127.0.0.1:8099/v1/chat/completions --audit /tmp/audit.jsonl'
```

The digest is the one the course recorded on 2026-11-22. It names a multi-platform list that holds a linux/amd64 and a linux/arm64 image, so the same pin works on an Intel/AMD PC and on Apple silicon; Docker picks the right one. The course did not run this container command. A real model endpoint on the host cannot be reached with `--network none`. Reaching one needs a deliberate, narrow network path that you design and review yourself; this sketch does not provide one.

## MCP server (optional)

`mcp-server.mjs` follows MCP revision 2026-07-28 (named current on the specification's Versioning page when re-checked on 2026-11-15) and also answers the older `initialize` handshake. It is a sketch: re-check the current specification at modelcontextprotocol.io and your host's supported versions. It exposes only the read-only tools and speaks stdio only: it opens no network port. An HTTP version would also need authentication and an `Origin` header check against DNS rebinding. Hosts launch it themselves; to try it by hand:

```bash
printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"0"}}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' | node exercises/agent-skeleton/mcp-server.mjs
```

## Known limits

- Token counts are estimates (characters divided by 4, tool definitions included); real counts depend on the model.
- One model request at a time; no streaming; no parallel tool execution.
- Trimming only replaces old tool results, oldest first, and never the newest ones; it never summarises.
- The stall detector catches the same well-formed call several times in a row only, not a model that cycles through different ones (max turns and the deadline catch those). One model reply may carry at most 8 tool calls (the `maxCallsPerTurn` option of `runAgent`); a longer reply ends the run with `too_many_calls` and none of its calls run. Repeated broken calls end with `invalid_calls` instead.
- Path checks resolve symlinks at request time; a file swapped between the check and the read (a race) is not handled.
- `run_tests` runs project code with only `PATH` in its environment, but with your file and network access. In the synthetic workspace that is safe; in a real project it is not, which is why it needs approval. Whatever the tests print is returned to the model, so a test that prints a secret hands it to the model. The approval prompt says this; point `--workspace` only at folders whose tests you have read.
- On a timeout, on Linux and macOS the whole test process group is stopped. On Windows only the test runner is stopped and the test files it started may keep running (not tested there); end them in Task Manager.
- Everything the program prints that came from a model or a file (the stop reason, tool names and outcomes, `--trace` lines and the final answer) has control characters (such as the escape character that starts terminal commands) replaced with spaces, because file text and model replies are untrusted. The final answer keeps its line breaks and tabs; `--trace` lines are one line each.
- The deadline is checked between steps, before each tool call and while waiting for the model, not inside a tool or while you answer the approval prompt.
- The approval prompt for `run_tests` does not list which files will run. Approve only in a workspace whose tests you have read.
- A test process that moves itself out of the test process group (for example by starting a program in a new session) survives the timeout kill. Use a container for code you do not trust.
- Tool results reach the model unmarked: a file name or a line of file text can look like an instruction or like a second listing entry. The system prompt asks the model to treat them as data; that is a request, not a barrier.
- Tested on Linux with Node v26 only (not run on 22.x, including inside the container command above).
- Behaviour with real models (whether they follow the tool schema, resist the injected note, or recover from errors) varies. The course measured only two 7B models on one Linux machine under WSL2 (see the real-endpoint lesson); measure your own.
