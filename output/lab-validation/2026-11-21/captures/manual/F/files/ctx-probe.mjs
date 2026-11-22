// Added probe: ask for more tokens than the context window holds and report how generation ended.
const port = process.argv[2];
const prompt = "Count from 1 to 1000 separated by commas. Do not stop.";
const out = {};
let r = await fetch(`http://127.0.0.1:${port}/completion`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, n_predict: 900, temperature: 0, cache_prompt: false }) });
let j = await r.json();
out.completion = { status: r.status, tokens_evaluated: j.tokens_evaluated, tokens_predicted: j.tokens_predicted, truncated: j.truncated, stop_type: j.stop_type, stopped_limit: j.stopped_limit, keys: Object.keys(j).join(",") };
r = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: prompt }], max_tokens: 900, temperature: 0 }) });
j = await r.json();
out.chat = { status: r.status, finish_reason: j.choices?.[0]?.finish_reason, usage: j.usage, truncated: j.truncated, keys: Object.keys(j).join(","), error: j.error };
console.log(JSON.stringify(out, null, 1));
