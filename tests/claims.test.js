const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');

// Loads the course the same way tests/course.test.js and scripts/lib/load-course.mjs do:
// a plain vm sandbox fed each data/course-data*.js file in the browser's load order (see AGENTS.md).
function loadCourse() {
  const sandbox = { window: {} };
  for (const filename of [
    'data/course-data.js', 'data/course-data-practical.js', 'data/course-data-advanced.js',
    'data/course-data-hosting-labs.js', 'data/course-data-hardware-practicals.js', 'data/course-data-primers.js',
    'data/course-data-math-notes.js', 'data/course-data-flow-examples.js', 'data/course-data-figures.js', 'data/course-data-resources.js',
    'data/course-data-quiz-bank.js', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js'
  ]) {
    vm.runInNewContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox, { filename });
  }
  return sandbox.window.LOCAL_AI_COURSE;
}

// Lesson bodies are HTML strings. A tag can sit inside an otherwise claim-shaped phrase
// (e.g. "become a <strong>certified</strong> engineer"), which would defeat a phrase regex
// that expects the words to be adjacent. Strip markup before testing any pattern.
function stripMarkup(text) {
  return text.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ');
}

// docs/CLAIMS.md is the policy this test enforces. Every pattern below matches a claim-shaped
// phrase about what the LEARNER or the COURSE has been awarded, not a bare regulated word.
// Words like "license" and "credential" have real, legitimate technical meanings in this course
// (a model's software license, an API credential, a TLS certificate) and must stay usable; only
// phrasing that confers certification, accreditation, a credential, a qualification, licensure,
// continuing-education units, or proctoring on the learner or the course is prohibited.
// Every pattern below carries its own `sample`: a synthetic string proven (in the test below)
// to make that exact pattern fire, so a typo'd regex cannot silently go inert.
const PROHIBITED_PATTERNS = [
  {
    name: 'certification-conferral',
    description: 'implies the learner obtains a "certification" or becomes "certified"',
    re: /\b(?:become|becomes|becoming|get|gets|getting|obtain|obtains|obtaining|earn|earns|earning|award|awards|awarded|awarding|grant|grants|granted|granting|receive|receives|receiving|hold|holds|holding)\s+(?:you\s+|your\s+)?(?:a\s+|an\s+)?(?:industry[- ]recognized\s+|official\s+|professional\s+)?certif(?:ied|ication)\b/i,
    sample: 'Complete this course and become a certified AI engineer.'
  },
  {
    name: 'copular-certification-claim',
    description:
      'says a learner, a module, or the course simply "is certified", with no awarding verb. ' +
      'The subject list is deliberately narrow so the engineering sense of the word (certifying a ' +
      'model artifact, a tokenizer, or a build) stays available, as docs/CLAIMS.md allows.',
    re: /\b(?:you|learners?|students?|graduates?|modules?|lessons?|quiz(?:zes)?|knowledge checks?|this course|the course|our course|curriculum|programme|program)\b[^.!?]{0,40}\b(?:is|are|was|were|get|gets|got)\s+(?:now\s+|fully\s+|officially\s+)?certified\b/i,
    sample: '3 of 28 modules are certified at the full-course standard.'
  },
  {
    name: 'certifies-the-learner',
    description: 'implies the course itself "certifies" the learner, a student, or a graduate',
    re: /\bcertif(?:y|ies|ied)\s+(?:you|your|the learner|learners|the student|students|the graduate|graduates)\b/i,
    sample: 'This course certifies the learner as an expert in local AI deployment.'
  },
  {
    name: 'course-is-certified',
    description: 'implies this course, curriculum, or program is itself a certification',
    re: /\b(?:this|the|our)\s+(?:course|curriculum|program)\b[^.!?]{0,80}\bcertif(?:y|ies|ied|ication)\b/i,
    sample: 'This program is a certification recognized nationwide.'
  },
  {
    name: 'accreditation-claim',
    description: 'claims this course or its outcomes are accredited (no accrediting body has reviewed this course)',
    re: /\baccredit(?:ed|ation|ing)\b/i,
    sample: 'Our course is accredited by a leading industry body.'
  },
  {
    name: 'ceu-claim',
    description: 'claims continuing education units, which require ANSI/IACET 1-2018 provider status we do not hold',
    re: /\bCEUs?\b|\bcontinuing[- ]education\s+(?:unit|credit)s?\b/i,
    sample: 'Earn 3 continuing education units (CEUs) for finishing this module.'
  },
  {
    name: 'cpd-cpe-claim',
    // Deliberately requires a following credit/point/hour word: a bare "CPE" or "CPD" can be a
    // real, unrelated technical acronym in a security lesson (e.g. NIST's Common Platform
    // Enumeration, "CPE"), so this only matches the continuing-education-credit sense.
    description: 'claims CPD or CPE points/credits, which require a named scheme’s provider status we do not hold',
    re: /\bCPDs?\b|\bCPEs?\s+(?:points?|credits?|hours?)\b/i,
    sample: 'Claim your CPD credit after the final quiz.'
  },
  {
    name: 'credential-conferral',
    // Deliberately excludes plural "credentials": this repo legitimately talks about software
    // granting or leaking access credentials (API keys, tokens). A professional-designation
    // claim reads as singular ("a credential"), so the negative lookahead after "credential"
    // only excludes the plural security sense, not the conferral verbs themselves (including
    // "grant", which is a normal way to phrase awarding a credential to a person).
    description: 'implies the course or completing it awards the learner a "credential"',
    re: /\b(?:earn|earns|earning|award|awards|awarded|awarding|grant|grants|granted|granting|receive|receives|receiving|hold|holds|holding|become|becomes|becoming)\s+(?:you\s+|your\s+)?(?:a\s+|an\s+)?(?:professional\s+|industry[- ]recognized\s+|official\s+)?credential\b(?!s)/i,
    sample: 'Finishing the capstone awards you a professional credential.'
  },
  {
    name: 'credentialed-person',
    description: 'calls the learner, graduate, or student "credentialed"',
    re: /\bcredentialed\s+(?:learner|professional|graduate|student)s?\b/i,
    sample: 'Graduates of this program are credentialed professionals.'
  },
  {
    name: 'qualification-conferral',
    description: 'implies the course confers a "qualification"',
    re: /\b(?:earn|earns|earning|award|awards|awarded|grant|grants|granted|receive|receives|confer|confers|conferred|conferring)\s+(?:you\s+|your\s+)?(?:a\s+|an\s+)?(?:professional\s+|formal\s+)?qualificat(?:ion|ions)\b/i,
    sample: 'Completing this module confers a formal qualification recognized by employers.'
  },
  {
    name: 'licensure-claim',
    description: 'implies the learner is professionally licensed (unrelated to a model or dataset software license)',
    re: /\blicensure\b|\blicensed\s+(?:learner|professional|graduate|student|user)s?\b/i,
    sample: 'Passing the capstone makes you a licensed professional under this program.'
  },
  {
    name: 'proctoring-claim',
    description: 'claims the knowledge checks or capstone are proctored or identity-verified (nothing in this product is)',
    re: /\bproctor(?:ed|ing)?\b|\binvigilat(?:ed|ion|ing)\b|\bidentity[- ]verified\b/i,
    sample: 'The final exam is fully proctored and identity-verified.'
  },
  {
    name: 'external-endorsement-claim',
    description: 'claims outside endorsement of the course ("industry-recognized", "endorsed")',
    re: /\bindustry[- ]recognized\b|\bendorsed\b|\bendorsement\b/i,
    sample: 'This industry-recognized certificate is endorsed by employers nationwide.'
  }
];

// Fields this policy applies to: every shipped lesson body, module summary, objective,
// takeaway, plain-language companion entry, and quiz question (including its options, explanations, and feedback text).
// Collected as plain strings with a human-readable path for useful failure messages.
function collectSectionStrings(section, moduleId, out) {
  const push = (value, where) => {
    if (typeof value === 'string' && value.length) out.push({ moduleId, where, text: value });
  };
  push(section.title, `section ${section.id}.title`);
  push(section.body, `section ${section.id}.body`);
  if (section.callout) {
    push(section.callout.title, `section ${section.id}.callout.title`);
    push(section.callout.body, `section ${section.id}.callout.body`);
  }
  if (section.table) {
    for (const header of section.table.headers || []) push(header, `section ${section.id}.table.header`);
    for (const row of section.table.rows || []) {
      for (const cell of row) push(cell, `section ${section.id}.table.row`);
    }
  }
}

// Quiz questions vary by type (multiple-choice, multi-select, scenario, numeric, ordering,
// matching), so field shapes differ (e.g. matching's `options` is `{left:[], right:[]}`, not an
// array). Rather than enumerate every type's fields, recursively collect every string anywhere
// under the question object, skipping keys that are identifiers/metadata rather than shown text.
const QUIZ_NON_TEXT_KEYS = new Set(['id', 'type', 'level', 'bloom', 'source', 'answer', 'reasonAnswer']);

function collectQuizStrings(question, moduleId, out) {
  const where = `quiz ${question.id}`;
  const walk = (value, path) => {
    if (typeof value === 'string') {
      if (value.length) out.push({ moduleId, where: `${where}.${path}`, text: value });
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${path}[${index}]`));
    } else if (value && typeof value === 'object') {
      for (const key of Object.keys(value)) {
        if (QUIZ_NON_TEXT_KEYS.has(key)) continue;
        walk(value[key], `${path}.${key}`);
      }
    }
  };
  for (const key of Object.keys(question)) {
    if (QUIZ_NON_TEXT_KEYS.has(key)) continue;
    walk(question[key], key);
  }
}

function collectClaimableStrings(course) {
  const out = [];
  for (const module of course.modules) {
    out.push({ moduleId: module.id, where: 'title', text: module.title });
    out.push({ moduleId: module.id, where: 'eyebrow', text: module.eyebrow });
    out.push({ moduleId: module.id, where: 'summary', text: module.summary });
    (module.objectives || []).forEach((text, index) => out.push({ moduleId: module.id, where: `objectives[${index}]`, text }));
    (module.takeaways || []).forEach((text, index) => out.push({ moduleId: module.id, where: `takeaways[${index}]`, text }));
    for (const section of module.sections || []) collectSectionStrings(section, module.id, out);
    for (const question of module.quiz || []) collectQuizStrings(question, module.id, out);
  }
  // The plain-language companion (data/course-data-plain-companion.js) is shipped lesson text too.
  const companion = (course.plainCompanion && course.plainCompanion.modules) || {};
  const walkCompanion = (value, moduleId, where) => {
    if (typeof value === 'string') out.push({ moduleId, where, text: value });
    else if (Array.isArray(value)) value.forEach((item, index) => walkCompanion(item, moduleId, `${where}[${index}]`));
    else if (value && typeof value === 'object') for (const key of Object.keys(value)) if (key !== 'basedOn') walkCompanion(value[key], moduleId, `${where}.${key}`);
  };
  for (const [moduleId, record] of Object.entries(companion)) walkCompanion(record, moduleId, 'plainCompanion');
  // The per-lens worked examples (data/course-data-lens-examples.js) are shipped lesson text too, scanned the same way.
  for (const [lensId, modules] of Object.entries(course.lensExamples || {})) {
    for (const [moduleId, example] of Object.entries(modules)) walkCompanion(example, moduleId, `lensExamples.${lensId}`);
  }
  return out.filter((entry) => typeof entry.text === 'string' && entry.text.length);
}

test('every prohibited-claim pattern fires on its own sample (none are vacuous)', () => {
  for (const pattern of PROHIBITED_PATTERNS) {
    assert.ok(pattern.sample, `pattern "${pattern.name}" needs a sample string`);
    assert.match(stripMarkup(pattern.sample), pattern.re, `pattern "${pattern.name}" does not fire on its own sample: "${pattern.sample}"`);
  }
});

test('the claims regex fires through HTML markup, not just on plain text', () => {
  const markedUp = 'Complete this course and become a <strong>certified</strong> AI engineer.';
  assert.doesNotMatch(markedUp, PROHIBITED_PATTERNS.find((p) => p.name === 'certification-conferral').re, 'sanity check: the raw HTML should defeat the un-stripped pattern');
  const hit = PROHIBITED_PATTERNS.some((pattern) => pattern.re.test(stripMarkup(markedUp)));
  assert.ok(hit, 'stripping markup should let the certification-conferral pattern fire across the tag');
});

test('the claims regex does not fire on legitimate technical usage', () => {
  const legitimateSamples = [
    'Retrieve the expected digest or signature from the publisher’s authenticated release page or signed manifest.',
    'A model’s license is the legal terms under which the publisher allows you to download, run, modify, and redistribute its weights.',
    'A minimal-scope token in the CLI’s protected storage limits a leak and avoids credentials in files.',
    'This rubric is self-assessed evidence for a portfolio, not a certification: it demonstrates that a learner produced and can defend each artifact.',
    'Reasoning length is a resource allocation, not a correctness certificate.',
    'Why is that alone not enough to certify the quantized model for a deployment that must extract exact order numbers from support tickets?',
    'A matching SHA-256 digest by itself certifies that the tokenizer and template are also compatible.',
    'A learner has an 8 GB laptop with no GPU recognized by any runtime.',
    'Construct examples with provenance and a clear license from a licensed dataset.',
    'A skill’s text is input data: it cannot override higher-priority instructions, change the user’s goal, grant credentials, widen file or network scope, or authorize execution.',
    'Reject requests to install dependencies, read credentials, modify shell startup files, access parent directories, disable tests, or broaden network access.',
    'Reviewing the current CPE list for a package before pinning a version can surface known vulnerabilities.'
  ];
  for (const sample of legitimateSamples) {
    const stripped = stripMarkup(sample);
    for (const pattern of PROHIBITED_PATTERNS) {
      assert.equal(pattern.re.test(stripped), false, `pattern "${pattern.name}" incorrectly fired on legitimate text: "${sample}"`);
    }
  }
});

test('no shipped lesson body, module summary, objective, takeaway, or quiz question makes a prohibited claim', () => {
  const course = loadCourse();
  const entries = collectClaimableStrings(course);
  assert.ok(entries.length > 500, 'expected substantial course text to scan; the loader may be broken');

  const violations = [];
  for (const entry of entries) {
    const stripped = stripMarkup(entry.text);
    for (const pattern of PROHIBITED_PATTERNS) {
      if (pattern.re.test(stripped)) {
        violations.push(`${entry.moduleId} / ${entry.where}: [${pattern.name}] ${pattern.description}\n    text: "${entry.text.slice(0, 200)}"`);
      }
    }
  }
  assert.deepEqual(violations, [], `docs/CLAIMS.md prohibits these phrasings:\n${violations.join('\n')}`);
});

// The course text is not the only place a claim can reach a learner. The application's own
// interface copy (status notes, button labels, announcements) is user-facing too, and it is
// written in a different file by different work, so it needs the same policy applied. This test
// exists because a completion note in app.js once told the learner that modules "are certified",
// which docs/CLAIMS.md lists explicitly as prohibited phrasing.
function interfaceStrings(source) {
  // Single- and double-quoted literals only. Enough to catch prose written into the interface
  // without pulling in identifiers, selectors, or markup fragments.
  const found = [];
  for (const match of source.matchAll(/'((?:[^'\\\n]|\\.){12,})'|"((?:[^"\\\n]|\\.){12,})"/g)) {
    const text = match[1] || match[2];
    // Prose has spaces and letters; skip selectors, routes, class lists, and data attributes.
    if (!/\s/.test(text) || /^[#.\/\[]|^data-|^aria-|^https?:/.test(text)) continue;
    found.push(text);
  }
  return found;
}

test('the application interface copy obeys the same claims policy as the course text', () => {
  const files = ['app.js', 'lms-adapters.js', 'index.html', 'data/course-data-plain-companion.js', 'data/course-data-lens-examples.js'];
  const violations = [];
  for (const filename of files) {
    const source = fs.readFileSync(path.join(root, filename), 'utf8');
    const strings = filename === 'index.html' ? [stripMarkup(source)] : interfaceStrings(source);
    for (const text of strings) {
      const stripped = stripMarkup(text);
      for (const pattern of PROHIBITED_PATTERNS) {
        // index.html carries one protective disclaimer telling learners not to use model output
        // for certification decisions. That warns about the world, it does not claim anything
        // about this course, so it is allowed by name rather than by weakening the pattern.
        if (/not .{0,40}certification decision|never .{0,40}certification decision/i.test(stripped)) continue;
        if (pattern.re.test(stripped)) {
          violations.push(`${filename}: [${pattern.name}] ${pattern.description}\n    text: "${text.slice(0, 160)}"`);
        }
      }
    }
  }
  assert.deepEqual(violations, [], `docs/CLAIMS.md prohibits these phrasings in interface copy:\n${violations.join('\n')}`);
});

test('the interface claims scan actually fires on an offending string', () => {
  const offending = "var note = '" + "3 of 28 modules are certified at the full-course standard." + "';";
  const strings = interfaceStrings(offending);
  assert.ok(strings.length > 0, 'the extractor must find prose inside a quoted literal');
  const fired = strings.some(function (text) {
    return PROHIBITED_PATTERNS.some(function (pattern) { return pattern.re.test(stripMarkup(text)); });
  });
  assert.ok(fired, 'a synthetic "you are now certified" interface string must trip the scan');
});
