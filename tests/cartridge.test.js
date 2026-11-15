// Tests for scripts/export-common-cartridge.mjs (IMS Common Cartridge 1.3) and scripts/export-badge.mjs
// (Open Badges 3.0). CommonJS, like the other test files; both target scripts are ESM, so their pure
// exports are reached with a dynamic import() of a file:// URL, following tests/qti.test.js's pattern.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const node = process.execPath;
const cartridgeScript = path.join(root, 'scripts', 'export-common-cartridge.mjs');
const badgeScript = path.join(root, 'scripts', 'export-badge.mjs');

function run(scriptPath, args, opts) {
  return spawnSync(node, [scriptPath, ...args], Object.assign({ encoding: 'utf8' }, opts));
}

function mkTmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function loadCartridgeModule() {
  return import(pathToFileURL(cartridgeScript).href);
}
function loadBadgeModule() {
  return import(pathToFileURL(badgeScript).href);
}
function loadCourseLib() {
  return import(pathToFileURL(path.join(root, 'scripts', 'lib', 'load-course.mjs')).href);
}
function loadScormModule() {
  return import(pathToFileURL(path.join(root, 'scripts', 'build-scorm.mjs')).href);
}

// --- Dependency-free well-formedness check (same shape as scorm.test.js / qti.test.js: every start
// tag has a matching end tag or is self-closing, tags nest, no stray unescaped '&', one root element).
function assertWellFormedXml(xmlText, label) {
  const body = xmlText.replace(/^<\?xml[^?]*\?>\s*/, '');
  const strayAmpersand = /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/;
  assert.doesNotMatch(body, strayAmpersand, `${label}: unescaped '&' makes the XML invalid`);
  const stack = [];
  const tagPattern = /<(\/?)([A-Za-z_][\w:.-]*)(?:\s+[^<>]*?)?(\/?)>/g;
  let match;
  let rootCount = 0;
  while ((match = tagPattern.exec(body))) {
    const closing = match[1];
    const name = match[2];
    const selfClosing = match[3];
    if (closing) {
      const top = stack.pop();
      assert.equal(top, name, `${label}: mismatched closing tag </${name}>`);
    } else if (selfClosing) {
      if (stack.length === 0) rootCount += 1;
    } else {
      if (stack.length === 0) rootCount += 1;
      stack.push(name);
    }
  }
  assert.equal(stack.length, 0, `${label}: unclosed tag(s): ${stack.join(', ')}`);
  assert.equal(rootCount, 1, `${label}: expected exactly one root element, found ${rootCount}`);
}

// Reads a store-only (uncompressed) zip via its central directory (same shape as scorm.test.js), and
// verifies every entry's declared CRC-32 and size against its actual bytes. `crc32` is the real
// dependency-free implementation from scripts/build-scorm.mjs (imported, not reimplemented — the same
// house rule this task's own instructions state for the scripts themselves).
function readStoredZip(buffer, crc32) {
  const eocdSignature = 0x06054b50;
  let eocdOffset = -1;
  for (let index = buffer.length - 22; index >= 0; index -= 1) {
    if (buffer.readUInt32LE(index) === eocdSignature) { eocdOffset = index; break; }
  }
  assert.ok(eocdOffset >= 0, 'zip is missing its end-of-central-directory record');
  const entryCount = buffer.readUInt16LE(eocdOffset + 10);
  const centralOffset = buffer.readUInt32LE(eocdOffset + 16);
  const entries = new Map();
  let cursor = centralOffset;
  for (let index = 0; index < entryCount; index += 1) {
    assert.equal(buffer.readUInt32LE(cursor), 0x02014b50, 'central directory record has a bad signature');
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const declaredCrc = buffer.readUInt32LE(cursor + 16);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.toString('utf8', cursor + 46, cursor + 46 + nameLength);
    assert.equal(buffer.readUInt32LE(localOffset), 0x04034b50, `local header for ${name} has a bad signature`);
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const data = buffer.subarray(dataStart, dataStart + compressedSize);
    assert.equal(compressedSize, uncompressedSize, `${name} must be stored, not compressed`);
    assert.equal(data.length, uncompressedSize, `${name} has the wrong size in the zip`);
    assert.equal(crc32(data), declaredCrc, `${name} has the wrong CRC-32 in the zip`);
    entries.set(name, data);
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function fileHrefsIn(manifestXml) {
  return [...manifestXml.matchAll(/<file href="([^"]*)"\/>/g)].map((match) =>
    match[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  );
}

// Extracts, in document order, every module organization item's number/title pair, e.g.
// "<item identifier=... identifierref="res-module-x"><title>3. Transformer blocks...</title></item>"
// becomes {number: 3, title: "Transformer blocks..."}. Only items with an identifierref (module leaf
// items) count; the wrapping root course item (no identifierref) is excluded.
function organizationEntries(manifestXml) {
  const entries = [];
  const pattern = /<item identifier="[^"]*" identifierref="res-module-[^"]*"><title>([^<]*)<\/title><\/item>/g;
  let match;
  while ((match = pattern.exec(manifestXml))) {
    const title = match[1];
    const dot = title.indexOf('. ');
    assert.ok(dot > 0, `organization item title "${title}" must start with "<number>. "`);
    entries.push({ number: Number(title.slice(0, dot)), title: title.slice(dot + 2) });
  }
  return entries;
}

// --- Common Cartridge -----------------------------------------------------------

test('Common Cartridge CLI prints usage on --help (exit 0) and rejects an unknown flag (exit 2)', () => {
  const help = run(cartridgeScript, ['--help']);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Common Cartridge/);
  assert.match(help.stdout, /--out/);

  const bad = run(cartridgeScript, ['--bogus']);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /Unknown argument/);
});

test('Common Cartridge CLI requires --out (exit 2) and prints what it wrote and left out on success', () => {
  const missing = run(cartridgeScript, []);
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /Missing required --out/);

  const tmp = mkTmp('cc-cli-');
  try {
    const outFile = path.join(tmp, 'course.imscc');
    const ok = run(cartridgeScript, ['--out', outFile]);
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /Wrote an IMS Common Cartridge/);
    assert.match(ok.stdout, /Deliberately left out/);
    assert.match(ok.stdout, /QTI/);
    assert.ok(fs.existsSync(outFile));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('the Common Cartridge manifest is well-formed, declares the CC 1.3 namespace, and lists exactly the files present in the zip', async () => {
  const { exportCommonCartridge } = await loadCartridgeModule();
  const { crc32 } = await loadScormModule();
  const tmp = mkTmp('cc-manifest-');
  try {
    const outFile = path.join(tmp, 'course.imscc');
    const result = exportCommonCartridge({ root, outPath: outFile });
    assert.equal(result.path, outFile);

    const buffer = fs.readFileSync(outFile);
    const entries = readStoredZip(buffer, crc32);
    assert.ok(entries.has('imsmanifest.xml'), 'zip must contain imsmanifest.xml');
    const manifestXml = entries.get('imsmanifest.xml').toString('utf8');
    assertWellFormedXml(manifestXml, 'Common Cartridge manifest');

    assert.match(manifestXml, /xmlns="http:\/\/www\.imsglobal\.org\/xsd\/imsccv1p3\/imscp_v1p1"/, 'must declare the CC 1.3 IMS Content Packaging namespace');
    assert.match(manifestXml, /<schemaversion>1\.3\.0<\/schemaversion>/);

    const hrefs = fileHrefsIn(manifestXml);
    assert.ok(hrefs.length > 0, 'manifest must reference at least one file');
    const zipNames = new Set(entries.keys());
    for (const href of hrefs) {
      assert.ok(zipNames.has(href), `manifest references ${href}, which is missing from the zip`);
    }
    // No file in the zip (other than the manifest itself) may be absent from the manifest's own file list.
    for (const name of zipNames) {
      if (name === 'imsmanifest.xml') continue;
      assert.ok(hrefs.includes(name), `${name} is in the zip but not referenced by any <file> in imsmanifest.xml`);
    }

    // Every zip entry's declared size and CRC-32 must match its actual bytes (readStoredZip already
    // asserts this while parsing); re-assert sizes explicitly against the source files on disk.
    for (const name of hrefs) {
      if (name === 'index.html') {
        assert.doesNotMatch(entries.get(name).toString('utf8'), /Content-Security-Policy/i, 'cartridge index.html drops the CSP meta');
      } else if (fs.existsSync(path.join(root, name))) {
        assert.equal(entries.get(name).length, fs.statSync(path.join(root, name)).size, `${name} size mismatch`);
      }
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('the Common Cartridge organization lists all 34 modules, in course order, each exactly once', async () => {
  const { manifestXml } = await loadCartridgeModule();
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  assert.equal(course.modules.length, 34, 'expected the real course to have 34 modules for this test to mean anything');

  const xml = manifestXml(course);
  assertWellFormedXml(xml, 'manifestXml() output');
  const entries = organizationEntries(xml);
  assert.equal(entries.length, course.modules.length, 'organization must list exactly one item per module');
  entries.forEach((entry, index) => {
    const module = course.modules[index];
    assert.equal(entry.number, module.number, `module at position ${index} must keep its course-order number`);
    assert.equal(entry.title, module.title, `module at position ${index} must use its real title`);
  });
});

test('a Common Cartridge module resource depends on the shared webcontent resource, not a copy of it', async () => {
  const { manifestXml } = await loadCartridgeModule();
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const xml = manifestXml(course);
  const dependencyCount = (xml.match(/<dependency identifierref="res-shared"\/>/g) || []).length;
  assert.equal(dependencyCount, course.modules.length, 'every module resource must depend on res-shared exactly once');
  assert.equal((xml.match(/<resource identifier="res-shared"/g) || []).length, 1, 'the shared resource must be declared exactly once');
});

// --- Open Badges ------------------------------------------------------------------

test('badge CLI prints usage on --help (exit 0) and rejects an unknown flag (exit 2)', () => {
  const help = run(badgeScript, ['--help']);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Open Badges 3\.0/);

  const bad = run(badgeScript, ['--bogus']);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /Unknown argument/);
});

test('badge CLI writes achievement.json and an unsigned credential template, reporting what an issuer must still supply', () => {
  const tmp = mkTmp('badge-cli-');
  try {
    const result = run(badgeScript, ['--out', tmp]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /achievement\.json/);
    assert.match(result.stdout, /UNSIGNED/);
    assert.match(result.stdout, /issuer/i);
    assert.ok(fs.existsSync(path.join(tmp, 'achievement.json')));
    assert.ok(fs.existsSync(path.join(tmp, 'credential-template.unsigned.json')));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('the Achievement JSON parses and carries the required Open Badges 3.0 achievement fields', async () => {
  const { buildAchievement, totalGuidedMinutes } = await loadBadgeModule();
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));

  const achievement = buildAchievement(course);
  const text = JSON.stringify(achievement);
  const parsed = JSON.parse(text); // proves it round-trips as valid JSON
  assert.equal(typeof parsed.id, 'string');
  assert.ok(parsed.id.length > 0);
  assert.deepEqual(parsed.type, ['Achievement']);
  assert.equal(typeof parsed.name, 'string');
  assert.ok(parsed.name.length > 0);
  assert.equal(typeof parsed.description, 'string');
  assert.ok(parsed.description.length > 0);
  assert.equal(typeof parsed.criteria, 'object');
  assert.equal(typeof parsed.criteria.narrative, 'string');
  assert.ok(parsed.criteria.narrative.length > 0);
  assert.ok(Array.isArray(parsed.alignment) && parsed.alignment.length === course.modules.length, 'one alignment entry per module');
  for (const entry of parsed.alignment) {
    assert.equal(typeof entry.targetName, 'string');
    assert.ok(entry.targetName.length > 0, 'AlignmentObject requires targetName');
  }

  // Real course facts, not marketing copy: module count and total duration must be computed from the
  // live course data, matching this repository's documented totals (docs/WORKLOAD.md: 34 modules, 68h54m).
  assert.equal(course.modules.length, 34);
  assert.equal(totalGuidedMinutes(course), 4134);
  assert.match(parsed.description, /34 modules/);
  assert.match(parsed.description, /68h 54m/);
});

test('the credential template is explicitly marked unsigned, carries no fabricated proof/issuer/subject, and embeds the achievement', async () => {
  const { buildAchievement, buildCredentialTemplate } = await loadBadgeModule();
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const achievement = buildAchievement(course);
  const credential = buildCredentialTemplate(achievement);
  const parsed = JSON.parse(JSON.stringify(credential));

  assert.deepEqual(parsed.type, ['VerifiableCredential', 'OpenBadgeCredential']);
  assert.ok(!('proof' in parsed), 'an unsigned template must not carry a proof object');
  assert.equal(typeof parsed.credentialTemplateNotice, 'string');
  assert.match(parsed.credentialTemplateNotice, /UNSIGNED/);
  assert.match(parsed.credentialTemplateNotice, /issuer/i);
  assert.match(parsed.credentialTemplateNotice, /proof/i);

  // Issuer and subject identifiers must be visibly placeholders, not something that could pass as real.
  assert.match(parsed.issuer.id, /issuer\.example/, 'issuer.id must use the reserved documentation domain, not a real host');
  assert.match(parsed.credentialSubject.id, /^did:example:/, 'credentialSubject.id must use the DID method reserved for illustrative examples');
  assert.match(parsed.validFrom, /REPLACE/i, 'validFrom must be a visible placeholder, not a fabricated timestamp');

  assert.equal(parsed.credentialSubject.type[0] || parsed.credentialSubject.type, 'AchievementSubject');
  assert.deepEqual(parsed.credentialSubject.achievement.id, achievement.id);
  assert.equal(parsed.credentialSubject.achievement.name, achievement.name);
});

// A subset of docs/CLAIMS.md's prohibited claim patterns, mirrored from tests/claims.test.js (not
// imported, since that file is CommonJS test code rather than an exported module; kept in sync by
// hand because docs/CLAIMS.md is the single source of truth both files implement). These are the
// patterns most likely to be tripped by badge/credential prose: unlike lesson copy, this text is
// generated once from a small template, so a narrow, high-confidence set is enough to catch a real
// regression without re-deriving the full policy here.
const PROHIBITED_PATTERNS = [
  { name: 'certification-conferral', re: /\b(?:become|becomes|becoming|get|gets|getting|obtain|obtains|obtaining|earn|earns|earning|award|awards|awarded|awarding|grant|grants|granted|granting|receive|receives|receiving|hold|holds|holding)\s+(?:you\s+|your\s+)?(?:a\s+|an\s+)?(?:industry[- ]recognized\s+|official\s+|professional\s+)?certif(?:ied|ication)\b/i },
  { name: 'copular-certification-claim', re: /\b(?:you|learners?|students?|graduates?|modules?|lessons?|quiz(?:zes)?|knowledge checks?|this course|the course|our course|curriculum|programme|program)\b[^.!?]{0,40}\b(?:is|are|was|were|get|gets|got)\s+(?:now\s+|fully\s+|officially\s+)?certified\b/i },
  { name: 'certifies-the-learner', re: /\bcertif(?:y|ies|ied)\s+(?:you|your|the learner|learners|the student|students|the graduate|graduates)\b/i },
  { name: 'course-is-certified', re: /\b(?:this|the|our)\s+(?:course|curriculum|program)\b[^.!?]{0,80}\bcertif(?:y|ies|ied|ication)\b/i },
  { name: 'accreditation-claim', re: /\baccredit(?:ed|ation|ing)\b/i },
  { name: 'ceu-claim', re: /\bCEUs?\b|\bcontinuing[- ]education\s+(?:unit|credit)s?\b/i },
  { name: 'cpd-cpe-claim', re: /\bCPDs?\b|\bCPEs?\s+(?:points?|credits?|hours?)\b/i },
  { name: 'credential-conferral', re: /\b(?:earn|earns|earning|award|awards|awarded|awarding|grant|grants|granted|granting|receive|receives|receiving|hold|holds|holding|become|becomes|becoming)\s+(?:you\s+|your\s+)?(?:a\s+|an\s+)?(?:professional\s+|industry[- ]recognized\s+|official\s+)?credential\b(?!s)/i },
  { name: 'credentialed-person', re: /\bcredentialed\s+(?:learner|professional|graduate|student)s?\b/i },
  { name: 'qualification-conferral', re: /\b(?:earn|earns|earning|award|awards|awarded|grant|grants|granted|receive|receives|confer|confers|conferred|conferring)\s+(?:you\s+|your\s+)?(?:a\s+|an\s+)?(?:professional\s+|formal\s+)?qualificat(?:ion|ions)\b/i },
  { name: 'licensure-claim', re: /\blicensure\b|\blicensed\s+(?:learner|professional|graduate|student|user)s?\b/i },
  { name: 'proctoring-claim', re: /\bproctor(?:ed|ing)?\b|\binvigilat(?:ed|ion|ing)\b|\bidentity[- ]verified\b/i },
  { name: 'external-endorsement-claim', re: /\bindustry[- ]recognized\b|\bendorsed\b|\bendorsement\b/i }
];

// Every proof-of-concept pattern above must actually fire on a sample built to trip it — otherwise a
// typo'd regex could silently go inert and this test suite would stop meaning anything, exactly the
// failure mode tests/claims.test.js guards against for the canonical pattern list.
test('every prohibited-claim pattern mirrored from docs/CLAIMS.md fires on a sample built to trip it', () => {
  const samples = {
    'certification-conferral': 'Complete this course and become a certified AI engineer.',
    'copular-certification-claim': '3 of 28 modules are certified at the full-course standard.',
    'certifies-the-learner': 'This achievement certifies the learner as an expert.',
    'course-is-certified': 'This program is a certification recognized nationwide.',
    'accreditation-claim': 'Our course is accredited by a leading industry body.',
    'ceu-claim': 'Earn 3 continuing education units (CEUs) for finishing this module.',
    'cpd-cpe-claim': 'Claim your CPD credit after the final quiz.',
    'credential-conferral': 'Finishing the capstone awards you a professional credential.',
    'credentialed-person': 'Graduates of this program are credentialed professionals.',
    'qualification-conferral': 'Completing this module confers a formal qualification recognized by employers.',
    'licensure-claim': 'Passing the capstone makes you a licensed professional under this program.',
    'proctoring-claim': 'The final exam is fully proctored and identity-verified.',
    'external-endorsement-claim': 'This industry-recognized certificate is endorsed by employers nationwide.'
  };
  for (const pattern of PROHIBITED_PATTERNS) {
    const sample = samples[pattern.name];
    assert.ok(sample, `pattern "${pattern.name}" needs a sample string in this test`);
    assert.match(sample, pattern.re, `pattern "${pattern.name}" does not fire on its own sample: "${sample}"`);
  }
});

// Strings a viewer of the badge (or an issuer reading the unsigned credential template) would actually
// read: names, descriptions, criteria narrative, per-module alignment text, and the credential
// template's own issuer name and unsigned-template notice. Deliberately excludes structural/spec
// vocabulary (@context URLs, type arrays, property names like credentialSubject) which legitimately
// contains regulated-looking substrings as normal JSON-LD/VC terms, not as a claim about the learner.
function proseStringsIn(achievement, credential) {
  const strings = [achievement.name, achievement.description, achievement.criteria.narrative];
  for (const entry of achievement.alignment) {
    strings.push(entry.targetName, entry.targetDescription, entry.targetFramework);
  }
  if (credential) strings.push(credential.credentialTemplateNotice, credential.issuer && credential.issuer.name);
  return strings.filter((text) => typeof text === 'string' && text.length > 0);
}

test('the achievement and credential-template wording contains no term docs/CLAIMS.md prohibits', async () => {
  const { buildAchievement, buildCredentialTemplate } = await loadBadgeModule();
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const achievement = buildAchievement(course);
  const credential = buildCredentialTemplate(achievement);

  const violations = [];
  for (const text of proseStringsIn(achievement, credential)) {
    for (const pattern of PROHIBITED_PATTERNS) {
      if (pattern.re.test(text)) violations.push(`[${pattern.name}] "${text.slice(0, 160)}"`);
    }
  }
  assert.deepEqual(violations, [], `docs/CLAIMS.md prohibits these phrasings in the badge:\n${violations.join('\n')}`);
});

test('achievementType uses the plain "Certificate" vocabulary term, not the stricter "Certification" term', async () => {
  const { buildAchievement } = await loadBadgeModule();
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  const achievement = buildAchievement(course);
  assert.equal(achievement.achievementType, 'Certificate');
});
