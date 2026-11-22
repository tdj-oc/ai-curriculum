// Added probe, not in the lesson: scores without the required prefixes, and the un-rescaled cut.
import { readFileSync } from 'node:fs';
const vec = (file) => JSON.parse(readFileSync(file, 'utf8')).data[0].embedding;
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const norm = (a) => Math.sqrt(dot(a, a));
const cos = (a, b) => dot(a, b) / (norm(a) * norm(b));
const [q, d1, d2, qn, d1n, d2n] = ['q.json', 'd1.json', 'd2.json', 'qn.json', 'd1n.json', 'd2n.json'].map(vec);
console.log('with prefixes     leave', cos(q, d1).toFixed(3), 'expense', cos(q, d2).toFixed(3));
console.log('question no prefix, chunks prefixed: leave', cos(qn, d1).toFixed(3), 'expense', cos(qn, d2).toFixed(3));
console.log('nothing prefixed  leave', cos(qn, d1n).toFixed(3), 'expense', cos(qn, d2n).toFixed(3));
const raw = q.slice(0, 256);
console.log('cut to 256 without re-scaling: norm', norm(raw).toFixed(4), 'dot with cut chunk', dot(raw, d1.slice(0, 256)).toFixed(3));
