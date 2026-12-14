#!/usr/bin/env node
// Package the static course as SCORM 1.2 and SCORM 2004 (4th edition) zips without any dependency.
//
// Each module is packaged as its own SCO (shareable content object) with its own completion and score,
// so an LMS gradebook can show per-module marks and a course score instead of every quiz overwriting one
// SCO-level result. Because the course is a single-page app routed by URL fragment, each SCO's real entry
// point is a small generated launcher HTML file that redirects into that module's canonical route
// (#/module/<id>/lesson/primer); the shared course files (index.html, the stylesheet, app.js, the course
// data files, the service worker, etc.) live in one separate 'asset' resource every SCO depends on, so
// they are only listed once and are not duplicated per module.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { findRepositoryRoot, loadCourse, courseFiles, personaFile } from './lib/load-course.mjs';

// The bundled Figtree and Geist Mono fonts (and their licences) live in fonts/; styles.css loads them by relative path.
export const fontFiles = ['fonts/figtree-var.woff2', 'fonts/geist-mono-var.woff2', 'fonts/Figtree-OFL.txt', 'fonts/GeistMono-OFL.txt'];
// LICENSE and LICENSES/ travel with every package so the content carries its CC BY-SA 4.0 notice and the code its MIT notice.
export const licenceFiles = ['LICENSE', 'LICENSES/CC-BY-SA-4.0.txt', 'LICENSES/MIT.txt'];
export const publicFiles = ['index.html', 'styles.css', ...fontFiles, 'favicon.svg', 'manifest.webmanifest', 'sw.js', 'app.js', 'lms-adapters.js', personaFile, ...courseFiles, ...licenceFiles];

// index.html carries a Content-Security-Policy meta tag with connect-src 'self'. Inside an LMS the course
// is served from the LMS origin, and lms-adapters.js may POST xAPI statements to a learner-configured
// record store on another origin, which that policy would block. The simplest correct option is to strip
// the meta tag from exported copies: an LMS or cartridge host sets its own policy, and the public site
// keeps the strict one. Shared by the SCORM and Common Cartridge exports.
export function exportFileData(root, name) {
  const data = fs.readFileSync(path.join(root, name));
  if (name !== 'index.html') return data;
  return Buffer.from(data.toString('utf8').replace(/[ \t]*<meta http-equiv="Content-Security-Policy"[^>]*>\r?\n?/i, ''), 'utf8');
}

function xml(text) { return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

// A deterministic, XML-NCName-safe, filesystem-safe token for a module id: every character outside
// [A-Za-z0-9_.-] is escaped as _xHEX_, and a token that would not start with a letter or underscore
// (for example one starting with a digit) gets a leading underscore. This keeps SCORM identifiers (which
// must be usable as XML ID/NCName tokens) and generated filenames well-formed even when a module id
// contains spaces, punctuation, or non-ASCII characters that need escaping.
export function safeToken(id) {
  let token = String(id).replace(/[^A-Za-z0-9_.-]/g, (ch) => '_x' + ch.charCodeAt(0).toString(16) + '_');
  if (!/^[A-Za-z_]/.test(token)) token = '_' + token;
  return token;
}

export function moduleItemId(module) { return 'item-' + safeToken(module.id); }
export function moduleResourceId(module) { return 'res-module-' + safeToken(module.id); }
export function launcherFileName(module) { return 'launch-' + safeToken(module.id) + '.html'; }
export function moduleRoute(module) { return '#/module/' + encodeURIComponent(module.id) + '/lesson/primer'; }

// A minimal launcher page: it is the file the LMS actually opens for a module's SCO. It carries no
// course logic of its own — it only redirects into index.html at the module's canonical lesson route,
// so the single-page app takes over from there exactly as it does on the public site. A <meta
// http-equiv="refresh"> covers a learner or LMS preview pane with scripting disabled or delayed; the
// inline script redirects immediately when scripting is available; the link is a manual fallback.
export function launcherHtml(module) {
  const route = moduleRoute(module);
  const target = 'index.html' + route;
  const title = xml(module.number + '. ' + module.title);
  return `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta http-equiv="refresh" content="0; url=${xml(target)}"><title>${title}</title></head>
<body>
<script>location.replace(${JSON.stringify(target)});</script>
<p>Opening &ldquo;${title}&rdquo;&hellip; If this page does not continue automatically, <a href="${xml(target)}">open the module</a>.</p>
</body></html>
`;
}

export function manifestFor(course, version) {
  const is2004 = version !== '1.2';
  const scormTypeAttr = is2004 ? 'adlcp:scormType' : 'adlcp:scormtype';
  const sharedFiles = publicFiles.map((name) => `        <file href="${xml(name)}"/>`).join('\n');
  const items = course.modules.map((module) => `      <item identifier="${moduleItemId(module)}" identifierref="${moduleResourceId(module)}"><title>${xml(module.number + '. ' + module.title)}</title></item>`).join('\n');
  const moduleResources = course.modules.map((module) => {
    const href = launcherFileName(module);
    return `    <resource identifier="${moduleResourceId(module)}" type="webcontent" ${scormTypeAttr}="sco" href="${xml(href)}">
      <file href="${xml(href)}"/>
      <dependency identifierref="res-shared"/>
    </resource>`;
  }).join('\n');
  if (!is2004) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="ai-curriculum-scorm12" version="1.0" xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2" xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd http://www.imsglobal.org/xsd/imsmd_rootv1p2p1 imsmd_rootv1p2p1.xsd http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
  <metadata><schema>ADL SCORM</schema><schemaversion>1.2</schemaversion></metadata>
  <organizations default="org-course">
    <organization identifier="org-course"><title>AI Curriculum</title>
${items}
    </organization>
  </organizations>
  <resources>
    <resource identifier="res-shared" type="webcontent">
${sharedFiles}
    </resource>
${moduleResources}
  </resources>
</manifest>
`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="ai-curriculum-scorm2004" version="1.0" xmlns="http://www.imsglobal.org/xsd/imscp_v1p1" xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_v1p3" xmlns:adlseq="http://www.adlnet.org/xsd/adlseq_v1p3" xmlns:adlnav="http://www.adlnet.org/xsd/adlnav_v1p3" xmlns:imsss="http://www.imsglobal.org/xsd/imsss">
  <metadata><schema>ADL SCORM</schema><schemaversion>2004 4th Edition</schemaversion></metadata>
  <organizations default="org-course">
    <organization identifier="org-course"><title>AI Curriculum</title>
${items}
    </organization>
  </organizations>
  <resources>
    <resource identifier="res-shared" type="webcontent">
${sharedFiles}
    </resource>
${moduleResources}
  </resources>
</manifest>
`;
}

// Store-only ZIP writer (no compression) so the package needs no dependency.
const crcTable = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function crc32(buffer) { let crc = 0xffffffff; for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8); return (crc ^ 0xffffffff) >>> 0; }
export function zipStore(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBytes = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(0, 8); local.writeUInt16LE(0, 10); local.writeUInt16LE(0x21, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nameBytes.length, 26); local.writeUInt16LE(0, 28);
    locals.push(local, nameBytes, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x0800, 8); central.writeUInt16LE(0, 10); central.writeUInt16LE(0, 12); central.writeUInt16LE(0x21, 14);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(nameBytes.length, 28); central.writeUInt16LE(0, 30); central.writeUInt16LE(0, 32); central.writeUInt16LE(0, 34); central.writeUInt16LE(0, 36); central.writeUInt32LE(0, 38); central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBytes);
    offset += local.length + nameBytes.length + data.length;
  }
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(0, 4); end.writeUInt16LE(0, 6); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(centralSize, 12); end.writeUInt32LE(offset, 16); end.writeUInt16LE(0, 20);
  return Buffer.concat([...locals, ...centrals, end]);
}

export function buildScormPackages(root, outDir) {
  const course = loadCourse(root);
  fs.mkdirSync(outDir, { recursive: true });
  const written = [];
  for (const version of ['1.2', '2004']) {
    const entries = [{ name: 'imsmanifest.xml', data: Buffer.from(manifestFor(course, version), 'utf8') }];
    for (const name of publicFiles) entries.push({ name, data: exportFileData(root, name) });
    for (const module of course.modules) entries.push({ name: launcherFileName(module), data: Buffer.from(launcherHtml(module), 'utf8') });
    const target = path.join(outDir, `ai-curriculum-scorm${version.replace('.', '')}.zip`);
    fs.writeFileSync(target, zipStore(entries));
    written.push(target);
  }
  return written;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'dist/scorm';
  const root = findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
  for (const file of buildScormPackages(root, path.resolve(root, out))) console.log('Wrote ' + file);
}
