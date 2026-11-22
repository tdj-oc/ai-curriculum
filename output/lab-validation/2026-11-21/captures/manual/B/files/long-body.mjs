// Added probe (not in the lesson): build a ~2000-token body by calibrating tokens per repeat.
import fs from "node:fs";
const unit = "lorem ipsum dolor ";
const send = async (n) => {
  const body = { model: "local-7b", messages: [{ role: "user", content: unit.repeat(n) + "Reply with one word: ready" }], max_tokens: 1 };
  const r = await fetch("http://127.0.0.1:8080/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { body, json: await r.json() };
};
const probe = await send(100);
const per = probe.json.usage.prompt_tokens / 100;
const n = Math.max(1, Math.round(1950 / per));
const real = await send(n);
fs.writeFileSync("long.json", JSON.stringify(real.body));
console.log("repeats", n, "prompt_tokens", real.json.usage.prompt_tokens, "timings", JSON.stringify(real.json.timings));
