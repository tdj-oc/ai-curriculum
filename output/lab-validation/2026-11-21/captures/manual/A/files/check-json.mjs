import fs from "node:fs";
const reply = JSON.parse(fs.readFileSync("reply.json", "utf8"));
const data = JSON.parse(reply.choices[0].message.content);
console.log(Object.keys(data).join(","), typeof data.sessions, typeof data.totalMinutes);
