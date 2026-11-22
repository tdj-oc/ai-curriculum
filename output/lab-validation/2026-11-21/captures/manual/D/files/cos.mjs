// cos.mjs: node cos.mjs   (plain Node, no packages)
import { readFileSync } from 'node:fs';
const vec = (file) => JSON.parse(readFileSync(file, 'utf8')).data[0].embedding;
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const norm = (a) => Math.sqrt(dot(a, a));
const cos = (a, b) => dot(a, b) / (norm(a) * norm(b));
const cut = (v, n) => { const s = v.slice(0, n); const len = norm(s); return s.map((x) => x / len); };

const [q, d1, d2] = ['q.json', 'd1.json', 'd2.json'].map(vec);
console.log('length', q.length, ' norm', norm(q).toFixed(4));
console.log('question vs leave chunk  ', cos(q, d1).toFixed(3));
console.log('question vs expense chunk', cos(q, d2).toFixed(3));
console.log('cut to 256, re-scaled:   ', cos(cut(q, 256), cut(d1, 256)).toFixed(3), cos(cut(q, 256), cut(d2, 256)).toFixed(3));
