#!/usr/bin/env node
// Build a course glossary from every module primer's term table.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { findRepositoryRoot, loadCourse } from './lib/load-course.mjs';

export function glossaryEntries(course, { dedupe = false } = {}) {
  const entries = [];
  for (const module of course.modules) {
    const primer = (module.sections || [])[0];
    const table = primer && primer.table;
    if (!table || !Array.isArray(table.rows)) continue;
    for (const row of table.rows) {
      if (!Array.isArray(row) || row.length < 2) continue;
      entries.push({ term: String(row[0]), meaning: String(row[1]), example: String(row[2] || ''), moduleId: module.id, moduleNumber: module.number, moduleTitle: module.title, route: `#/module/${encodeURIComponent(module.id)}/lesson/primer` });
    }
  }
  if (!dedupe) return entries.sort((left, right) => left.term.localeCompare(right.term, 'en', { sensitivity: 'base' }) || left.moduleNumber - right.moduleNumber);
  const merged = new Map();
  for (const entry of entries) {
    const key = entry.term.toLowerCase().trim();
    if (!merged.has(key)) merged.set(key, { ...entry, modules: [entry.moduleId] });
    else merged.get(key).modules.push(entry.moduleId);
  }
  return [...merged.values()].sort((left, right) => left.term.localeCompare(right.term, 'en', { sensitivity: 'base' }));
}

function csvCell(value) { return '"' + String(value).replace(/"/g, '""') + '"'; }

export function renderGlossary(entries, format) {
  if (format === 'json') return JSON.stringify(entries, null, 2) + '\n';
  if (format === 'csv') return ['term,meaning,example,module,route', ...entries.map((entry) => [entry.term, entry.meaning, entry.example, entry.moduleId, entry.route].map(csvCell).join(','))].join('\n') + '\n';
  const lines = ['# AI Curriculum glossary', '', `${entries.length} terms defined in module primers. Each entry links to the primer where the term is first taught.`, ''];
  let letter = '';
  for (const entry of entries) {
    const initial = entry.term.charAt(0).toUpperCase();
    if (initial !== letter) { letter = initial; lines.push(`## ${letter}`, ''); }
    const where = entry.modules ? entry.modules.join(', ') : `${entry.moduleId}`;
    lines.push(`- **${entry.term}** — ${entry.meaning}${entry.example ? ' _Example:_ ' + entry.example : ''} (${where}; ${entry.route})`);
  }
  return lines.join('\n') + '\n';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log('Usage: node scripts/export-glossary.mjs [--format markdown|json|csv] [--dedupe] [--out <file>]');
    process.exit(0);
  }
  // Reject an unknown flag rather than silently ignoring it and printing the default output, which
  // hides a typo. Every other export command in scripts/ exits 2 on a bad flag; this one matches now.
  const takesValue = new Set(['--format', '--out']);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (takesValue.has(arg)) { index += 1; continue; }
    if (arg === '--dedupe') continue;
    console.error(`Unknown argument: ${arg}`);
    console.error('Usage: node scripts/export-glossary.mjs [--format markdown|json|csv] [--dedupe] [--out <file>]');
    process.exit(2);
  }
  const format = args.includes('--format') ? args[args.indexOf('--format') + 1] : 'markdown';
  const dedupe = args.includes('--dedupe');
  const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : '';
  if (!['markdown', 'json', 'csv'].includes(format)) { console.error('--format must be markdown, json, or csv'); process.exit(2); }
  const root = findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
  const output = renderGlossary(glossaryEntries(loadCourse(root), { dedupe }), format);
  if (out) { fs.writeFileSync(out, output); console.error(`Wrote ${out}`); } else process.stdout.write(output);
}
