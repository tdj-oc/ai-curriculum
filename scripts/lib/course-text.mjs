// Text rendering for the course export (scripts/export-course.mjs).
//
// One small block model feeds two serialisers, so the Markdown and the static HTML of a lesson are
// always spelled out from the same content:
//   block:  { t: 'h', level, inl } | { t: 'p', inl } | { t: 'ul'|'ol', items: [inl] }
//         | { t: 'table', head: [inl], rows: [[inl]] } | { t: 'pre', text, lang }
//         | { t: 'defs', items: [{ term: inl, desc: inl }] }
//         | { t: 'callout', ctype, title, body } | { t: 'figure', caption: inl, blocks }
//         | { t: 'section', cls, blocks }          (wrapper in HTML only; Markdown flattens it)
//   inline: { text } | { tag: 'strong'|'em'|'code'|'a', children, href }
// Lesson bodies arrive as HTML strings; parseHtml reads the known tag set and throws on anything else,
// so a new tag in a future lesson fails the build instead of degrading silently.

const NAMED = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", rsquo: '\u2019', lsquo: '\u2018', ldquo: '\u201c', rdquo: '\u201d', divide: '\u00f7', times: '\u00d7', minus: '\u2212', nbsp: '\u00a0', mdash: '\u2014', ndash: '\u2013', hellip: '\u2026' };
export function decode(s) {
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]*);/g, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    if (e in NAMED) return NAMED[e];
    throw new Error('Unknown entity ' + m);
  });
}

// ---------- inline constructors ----------
export const T = (s) => ({ text: String(s ?? '') });
export const B = (s) => ({ tag: 'strong', children: [T(s)] });
export const C = (s) => ({ tag: 'code', children: [T(s)] });
export const A = (label, href) => ({ tag: 'a', href, children: [T(label)] });
export const P = (...inl) => ({ t: 'p', inl: inl.map((x) => (typeof x === 'string' ? T(x) : x)) });
export const H = (level, text) => ({ t: 'h', level, inl: [T(text)] });
export const Ul = (items) => ({ t: 'ul', items: items.map((i) => (Array.isArray(i) ? i : [T(i)])) });
export const Ol = (items) => ({ t: 'ol', items: items.map((i) => (Array.isArray(i) ? i : [T(i)])) });
export const Pre = (text, lang = '') => ({ t: 'pre', text: String(text), lang });
export const Table = (head, rows) => ({ t: 'table', head: head.map((c) => [T(c)]), rows: rows.map((r) => r.map((c) => [T(c)])) });
export const Section = (cls, blocks) => ({ t: 'section', cls, blocks });

// ---------- HTML parsing (known tags only) ----------
const KNOWN = new Set(['p', 'strong', 'em', 'code', 'pre', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'ul', 'ol', 'li', 'a']);
export function parseHtml(html) {
  const root = { tag: '#root', children: [] };
  const stack = [root];
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s[^<>]*)?)>|([^<]+)/g;
  let last = 0;
  let m;
  while ((m = re.exec(html))) {
    if (m.index !== last) throw new Error('Unparseable markup near: ' + html.slice(last, last + 40));
    last = re.lastIndex;
    if (m[4] !== undefined) { stack.at(-1).children.push({ text: decode(m[4]) }); continue; }
    const [, close, tag, attrs] = m;
    if (!KNOWN.has(tag)) throw new Error('Unknown tag <' + tag + '>');
    if (close) {
      const top = stack.pop();
      if (top.tag !== tag) throw new Error(`Mismatched </${tag}> closing <${top.tag}>`);
    } else {
      const node = { tag, attrs: {}, children: [] };
      for (const a of attrs.matchAll(/([a-zA-Z-]+)="([^"]*)"/g)) node.attrs[a[1]] = decode(a[2]);
      stack.at(-1).children.push(node);
      stack.push(node);
    }
  }
  if (last !== html.length) throw new Error('Trailing unparseable markup: ' + html.slice(last, last + 40));
  if (stack.length !== 1) throw new Error('Unclosed <' + stack.at(-1).tag + '>');
  return root.children;
}
const rawText = (nodes) => nodes.map((n) => (n.text !== undefined ? n.text : rawText(n.children))).join('');

function toInline(nodes) {
  return nodes.map((n) => {
    if (n.text !== undefined) return { text: n.text };
    switch (n.tag) {
      case 'strong': case 'em': return { tag: n.tag, children: toInline(n.children) };
      case 'code': return { tag: 'code', children: [{ text: rawText(n.children) }] };
      case 'a': {
        // A site-relative link (for example exercises/GUIDE.md) is marked here and resolved per output file by resolveRoot().
        const href = n.attrs.href || '';
        return { tag: 'a', href: /^(https?:|mailto:|#)/.test(href) ? href : '@root/' + href, children: toInline(n.children) };
      }
      default: throw new Error('Block <' + n.tag + '> inside inline context');
    }
  });
}
function tableRows(node) {
  const rows = [];
  const walk = (ns) => ns.forEach((x) => {
    if (x.tag === 'tr') rows.push(x.children.filter((c) => c.tag).map((c) => toInline(c.children)));
    else if (x.children) walk(x.children);
  });
  walk(node.children);
  return rows;
}
export function htmlToBlocks(html, counts) {
  const bump = (k) => { if (counts) counts[k] = (counts[k] || 0) + 1; };
  const conv = (nodes) => {
    const out = [];
    for (const n of nodes) {
      if (n.text !== undefined) { if (n.text.trim()) out.push({ t: 'p', inl: [{ text: n.text }] }); continue; }
      switch (n.tag) {
        case 'p': out.push({ t: 'p', inl: toInline(n.children) }); break;
        case 'pre': bump('pre'); out.push({ t: 'pre', text: rawText(n.children), lang: '' }); break;
        case 'figure': {
          bump('figures');
          const cap = n.children.find((c) => c.tag === 'figcaption');
          out.push({ t: 'figure', caption: cap ? toInline(cap.children) : null, blocks: conv(n.children.filter((c) => c !== cap)) });
          break;
        }
        case 'table': {
          bump('inlineTables');
          const rows = tableRows(n);
          if (!rows.length) throw new Error('Empty <table>');
          out.push({ t: 'table', head: rows[0], rows: rows.slice(1) });
          break;
        }
        case 'ul': case 'ol': out.push({ t: n.tag, items: n.children.filter((c) => c.tag === 'li').map((li) => toInline(li.children)) }); break;
        default: throw new Error('Unexpected top-level <' + n.tag + '>');
      }
    }
    return out;
  };
  return conv(parseHtml(html));
}

// Resolves the "@root/" marker to a path relative to the output file, so site-relative links keep working
// wherever the exported tree is merged into the site root.
export function resolveRoot(text, from, posix) {
  const up = posix.relative(posix.dirname(from), '.');
  return text.replaceAll('@root/', up ? up + '/' : '');
}

// ---------- plain text of inline/blocks ----------
export const inlText = (nodes) => nodes.map((n) => (n.text !== undefined ? n.text : inlText(n.children))).join('');
export function blocksPlain(blocks) {
  const out = [];
  for (const b of blocks) {
    switch (b.t) {
      case 'p': case 'h': out.push(inlText(b.inl)); break;
      case 'ul': case 'ol': out.push(b.items.map((i) => '- ' + inlText(i)).join('\n')); break;
      case 'table': out.push([b.head, ...b.rows].map((r) => r.map(inlText).join(' | ')).join('\n')); break;
      case 'pre': out.push(b.text.replace(/\n$/, '')); break;
      case 'figure': out.push(blocksPlain(b.blocks)); break;
      default: break;
    }
  }
  return out.filter(Boolean).join('\n\n');
}

// ---------- Markdown ----------
// Escapes everything a Markdown reader could mistake for syntax: backslash, asterisk, backtick, "<",
// square brackets, entity-like "&x;", and underscores that are not inside a word. Line-leading markers
// (# - + 1. >) are escaped per block by lead().
export function mdEscape(t) {
  return t
    .replace(/\\/g, '\\\\').replace(/\*/g, '\\*').replace(/`/g, '\\`').replace(/</g, '\\<')
    .replace(/\[/g, '\\[').replace(/\]/g, '\\]')
    .replace(/&(?=[#A-Za-z0-9]+;)/g, '\\&')
    .replace(/(?<![A-Za-z0-9])_|_(?![A-Za-z0-9])/g, '\\_');
}
const lead = (s) => s.replace(/^([ \t]*)(#{1,6}(?=\s|$)|[-+](?=\s)|>|\d+[.)](?=\s|$))/gm, (m, sp, mark) => sp + (/^\d/.test(mark) ? mark.slice(0, -1) + '\\' + mark.slice(-1) : '\\' + mark));
function codeSpan(text) {
  const t = text.replace(/\s*\n\s*/g, ' ');
  const runs = [...t.matchAll(/`+/g)].map((r) => r[0].length);
  if (!runs.length) return '`' + t + '`';
  const d = '`'.repeat(Math.max(...runs) + 1);
  return d + ' ' + t + ' ' + d;
}
function wrap(marker, inner) {
  const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return m[2] ? m[1] + marker + m[2] + marker + m[3] : inner;
}
export function mdInline(nodes, inCell = false) {
  return nodes.map((n) => {
    if (n.text !== undefined) return mdEscape(n.text);
    switch (n.tag) {
      case 'strong': return wrap('**', mdInline(n.children, inCell));
      case 'em': return wrap('*', mdInline(n.children, inCell));
      case 'code': return codeSpan(inlText(n.children));
      case 'a': return '[' + mdInline(n.children, inCell) + '](' + (n.href || '').replace(/[()\s]/g, (c) => encodeURIComponent(c)) + ')';
      default: throw new Error('Unknown inline tag ' + n.tag);
    }
  }).join('');
}
const oneLine = (s) => s.replace(/\s*\n\s*/g, ' ').trim();
export function mdFence(text, info = '') {
  const body = text.replace(/\n$/, '');
  const runs = [...body.matchAll(/^\s*(`{3,})/gm)].map((r) => r[1].length);
  const f = '`'.repeat(Math.max(3, ...runs.map((x) => x + 1)));
  return f + info + '\n' + body + '\n' + f;
}
function mdTable(head, rows) {
  const cell = (c) => oneLine(mdInline(c, true)).replace(/\|/g, '\\|') || ' ';
  const w = head.length;
  const line = (r) => '| ' + Array.from({ length: w }, (_, i) => cell(r[i] || [])).join(' | ') + ' |';
  return [line(head), '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map(line)].join('\n');
}
export function mdBlocks(blocks) {
  const out = [];
  for (const b of blocks) {
    switch (b.t) {
      case 'h': out.push('#'.repeat(b.level) + ' ' + oneLine(mdInline(b.inl))); break;
      case 'p': out.push(lead(mdInline(b.inl).trim())); break;
      case 'ul': out.push(b.items.map((i) => '- ' + lead(oneLine(mdInline(i)))).join('\n')); break;
      case 'ol': out.push(b.items.map((i, n) => `${n + 1}. ` + lead(oneLine(mdInline(i)))).join('\n')); break;
      case 'table': out.push(mdTable(b.head, b.rows)); break;
      case 'pre': out.push(mdFence(b.text, b.lang)); break;
      case 'defs': out.push(b.items.map((d) => `- ${oneLine(mdInline(d.term))}: ${oneLine(mdInline(d.desc))}`).join('\n')); break;
      case 'callout': {
        out.push(`> **Callout (${mdEscape(b.ctype || 'note')}): ${oneLine(mdEscape(b.title || 'Note'))}**\n>\n` + lead(mdEscape(b.body || '')).split('\n').map((l) => '> ' + l).join('\n'));
        break;
      }
      case 'figure':
        if (b.caption) out.push('**Command example: ' + oneLine(mdInline(b.caption)) + '**');
        out.push(...mdBlocks(b.blocks));
        break;
      case 'section': out.push(...mdBlocks(b.blocks)); break;
      default: throw new Error('Unknown block ' + b.t);
    }
  }
  return out;
}
export const frontMatter = (o) => {
  const j = JSON.stringify;
  const lines = ['---'];
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'object') { lines.push(k + ':'); for (const [k2, v2] of Object.entries(v)) if (v2 !== undefined && v2 !== null) lines.push('  ' + k2 + ': ' + j(v2)); } else lines.push(k + ': ' + j(v));
  }
  return lines.join('\n') + '\n---\n\n';
};

// ---------- HTML ----------
export const escHtml = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function htmlInline(nodes) {
  return nodes.map((n) => {
    if (n.text !== undefined) return escHtml(n.text);
    switch (n.tag) {
      case 'strong': case 'em': return `<${n.tag}>${htmlInline(n.children)}</${n.tag}>`;
      case 'code': return `<code>${htmlInline(n.children)}</code>`;
      case 'a': return `<a href="${escHtml(n.href || '')}">${htmlInline(n.children)}</a>`;
      default: throw new Error('Unknown inline tag ' + n.tag);
    }
  }).join('');
}
export function htmlBlocks(blocks) {
  return blocks.map((b) => {
    switch (b.t) {
      case 'h': return `<h${b.level}>${htmlInline(b.inl)}</h${b.level}>`;
      case 'p': return `<p>${htmlInline(b.inl)}</p>`;
      case 'ul': case 'ol': return `<${b.t}>` + b.items.map((i) => `<li>${htmlInline(i)}</li>`).join('') + `</${b.t}>`;
      case 'table':
        return `<div class="table-wrap" role="region" tabindex="0" aria-label="${escHtml('Scrollable table with columns: ' + b.head.map((c) => inlText(c)).join(', '))}">` + '<table><thead><tr>' + b.head.map((c) => `<th scope="col">${htmlInline(c)}</th>`).join('') + '</tr></thead><tbody>' +
          b.rows.map((r) => '<tr>' + b.head.map((_, i) => `<td>${htmlInline(r[i] || [])}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>';
      case 'pre': return `<pre${b.lang ? ` data-language="${escHtml(b.lang)}"` : ''}><code${b.lang ? ` class="language-${escHtml(b.lang)}"` : ''}>${escHtml(b.text.replace(/\n$/, ''))}</code></pre>`;
      case 'defs': return '<dl>' + b.items.map((d) => `<div><dt>${htmlInline(d.term)}</dt><dd>${htmlInline(d.desc)}</dd></div>`).join('') + '</dl>';
      case 'callout': return `<aside class="callout ${escHtml(String(b.ctype || 'note').replace(/[^a-z0-9-]/gi, ''))}"><h2>Callout (${escHtml(b.ctype || 'note')}): ${escHtml(b.title || 'Note')}</h2><p>${escHtml(b.body || '').replace(/\n/g, '<br>')}</p></aside>`;
      case 'figure': return '<figure>' + htmlBlocks(b.blocks) + (b.caption ? `<figcaption>${htmlInline(b.caption)}</figcaption>` : '') + '</figure>';
      case 'section': return `<section class="${escHtml(b.cls)}">\n${htmlBlocks(b.blocks)}\n</section>`;
      default: throw new Error('Unknown block ' + b.t);
    }
  }).join('\n');
}
