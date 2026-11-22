import fs from "node:fs";
const model = process.argv[2];
const filler = "lorem ipsum dolor ".repeat(2500);
const body = { model, messages: [{ role: "user", content: filler + "Reply with only: ok" }], max_tokens: 8 };
fs.writeFileSync("big.json", JSON.stringify(body));
console.log("wrote big.json,", JSON.stringify(body).length, "characters");
