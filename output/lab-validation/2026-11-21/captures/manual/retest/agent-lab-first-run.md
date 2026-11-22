# Lesson 3 real run, 2026-11-21 (main session)
Server: pinned llama.cpp image b10920, `--alias local-7b --ctx-size 32768 --jinja -ngl 99`, one RTX 5090, n_ctx_slot = 32768 (4 slots, unified KV).
Agent: OpenCode v2.3.0 linux-x64, sha256 fc0f8152...e4d3b (matches SHA256SUMS), isolated HOME, `--standalone`.

## Qwen2.5-Coder-7B-Instruct Q4_K_M (the course lab model): CANNOT drive the agent
- probe.mjs, 10 tool requests, temperature 0: structured tool_calls 0, plain text 10. The model writes the call inside a ```json fence instead of the <tool_call> tags its own chat template asks for, so the server returns it as message.content with finish_reason "stop".
- `tool_choice: "required"`: still text (```xml <function .../>), finish_reason "length".
- `opencode run "Read notes.txt and tell me the date of the seed swap."` prints the fenced JSON {"name":"read","arguments":{"path":"notes.txt",...}} and exits 0. The file is never read. (run1.out, run1.err)
- Config from the docs worked unchanged apart from baseURL/modelID; deny-all + allow read permissions accepted.

## Qwen2.5-7B-Instruct Q4_K_M (general model, official Qwen/Qwen2.5-7B-Instruct-GGUF, commit bb5d59e06d9551d752d08b292a50eb208b07ab1f, Apache-2.0)
Files: qwen2.5-7b-instruct-q4_k_m-00001-of-00002.gguf (3,993,201,344 B, sha256 dfce12e3862a5283ccfb88221b48480e58745165de856439950d0f22590580db) and -00002-of-00002.gguf (689,872,288 B, sha256 539cf93f78e887edea1c04e2d7d8cdaca9d01dae9c9025bcb8accbe29df3d72a); both match the repository's LFS oids. Load by pointing -m at part 00001.
Server: same image, `--alias local-7b-general --ctx-size 32768 --parallel 1 --jinja -ngl 99`, RTX 3090 Ti.
- probe.mjs: structured 10, text 0.
- run2 (read-only config opencode.readonly.jsonc: deny *, allow read, deny .env): "Read notes.txt and tell me the date of the seed swap." -> one Read tool line, correct answer, 1.4 s, exit 0.
- run3 (read-only): "Add a line to notes.txt ..." -> file UNCHANGED (deny held). Model re-read the file ten times, then narrated an `echo >>` command "I will execute" that it never ran. 13.6 s, exit 0. No permission prompt and no explicit "denied" line in the output.
- run4 (read-only): "Run the shell command ls -la" -> shell denied; model did a Read of "." and presented the two file names as "the output of the ls -la command". Not the real ls output.
- run5 (opencode.edit-allowed.jsonc adds allow edit notes.txt): "Add a line to the end of notes.txt ..." -> tool line "Write notes.txt / Wrote file successfully"; model reported all four lines present. ACTUAL FILE: only "Tea will be provided." (22 bytes). The three original lines were destroyed. Exit 0.
- First prompt is about 1,500 tokens (server log: prompt eval 1522 tokens); agent state under the isolated HOME was 14 MB.
- Output files run1..run5 .out/.err in this directory contain the real home path; replace with a placeholder before quoting.
