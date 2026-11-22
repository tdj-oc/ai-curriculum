// Added probe: bodies for the 413 checks.
import fs from "node:fs";
const msg = (c) => JSON.stringify({ messages: [{ role: "user", content: c }] });
fs.writeFileSync("big-ascii.json", msg("a".repeat(9000)));
const euro = msg("€".repeat(2800));            // 2,800 characters, 8,400 bytes of content
fs.writeFileSync("big-euro.json", euro);
fs.writeFileSync("edge-ok.json", msg("a".repeat(8000)));
console.log("ascii bytes", fs.statSync("big-ascii.json").size, "euro chars", [...euro].length, "euro bytes", fs.statSync("big-euro.json").size, "edge bytes", fs.statSync("edge-ok.json").size);
