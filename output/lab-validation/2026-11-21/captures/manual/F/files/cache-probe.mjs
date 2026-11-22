// Added probe: two identical requests, then same prefix + new tail, then cache_prompt false, then field omitted.
const port = process.argv[2];
const shared = "lorem ipsum dolor ".repeat(250);
const ask = async (tail, extra) => {
  const body = { messages: [{ role: "user", content: shared + tail }], max_tokens: 8, temperature: 0, ...extra };
  const t = Date.now();
  const r = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  return { status: r.status, ms: Date.now() - t, prompt_tokens: j.usage?.prompt_tokens, timings: j.timings };
};
const rows = [];
rows.push(["1 first, cache_prompt true", await ask("Reply with one word: ready", { cache_prompt: true })]);
rows.push(["2 identical, cache_prompt true", await ask("Reply with one word: ready", { cache_prompt: true })]);
rows.push(["3 same prefix, new tail, cache_prompt true", await ask("Reply with one word: done", { cache_prompt: true })]);
rows.push(["4 identical, cache_prompt false", await ask("Reply with one word: done", { cache_prompt: false })]);
rows.push(["5 identical, field omitted", await ask("Reply with one word: done", {})]);
for (const [name, r] of rows) {
  const t = r.timings || {};
  console.log(JSON.stringify({ request: name, status: r.status, wall_ms: r.ms, prompt_tokens: r.prompt_tokens, prompt_n: t.prompt_n, cache_n: t.cache_n, prompt_ms: t.prompt_ms, predicted_n: t.predicted_n, timings_keys: Object.keys(t).join(",") }));
}
