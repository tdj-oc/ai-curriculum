#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const courseFiles = [
  'course-data.js',
  'course-data-practical.js',
  'course-data-advanced.js',
  'course-data-hosting-labs.js',
  'course-data-primers.js',
  'course-data-math-notes.js',
  'course-data-flow-examples.js'
];

const personas = {
  'first-time-learner': {
    name: 'First-time learner',
    lens: 'Find definitions, plain-language explanations, concrete examples, and prerequisites before jargon.',
    signals: ['term', 'meaning', 'concrete example', 'practical example', 'primer', 'in plain language', 'input', 'output']
  },
  'local-ai-operator': {
    name: 'Local AI operator',
    lens: 'Find runnable setup, verification, troubleshooting, cleanup, and framework trade-offs.',
    signals: ['command', 'docker', 'ollama', 'llama.cpp', 'open webui', 'vllm', 'health', 'troubleshooting', 'cleanup']
  },
  'security-reviewer': {
    name: 'Security reviewer',
    lens: 'Find trust boundaries, provenance, network exposure, secrets, least privilege, and concrete mitigations.',
    signals: ['security', 'checksum', 'secret', 'authentication', 'authorization', 'least privilege', 'network', 'read-only', 'prompt injection']
  },
  'agent-builder': {
    name: 'Agent builder',
    lens: 'Find clear boundaries among models, harnesses, tools, skills, commands, MCP, context, and control loops.',
    signals: ['harness', 'tool', 'skill', 'command', 'model context protocol', 'mcp', 'context window', 'reasoning', 'approval']
  },
  'systems-learner': {
    name: 'Systems learner',
    lens: 'Find worked shapes, units, memory calculations, performance measurements, and explicit assumptions.',
    signals: ['shape', 'unit', 'memory', 'bandwidth', 'latency', 'tokens per second', 'worked example', 'measure', 'estimate']
  },
  'accessible-mobile-learner': {
    name: 'Accessible and mobile learner',
    lens: 'Find keyboard, screen-reader, narrow-screen, reduced-motion, and non-visual interaction support.',
    signals: ['mobile', 'keyboard', 'screen reader', 'reduced motion', 'pause', 'focus', 'narrow', 'accessibility']
  },
  'instructor-editor': {
    name: 'Instructor and editor',
    lens: 'Find definitions, prerequisite order, aligned practice, misconceptions, quizzes, and version-sensitive claims.',
    signals: ['objective', 'primer', 'practical example', 'quiz', 'explanation', 'takeaway', 'prerequisite', 'version']
  }
};

const aliases = {
  beginner: 'first-time-learner',
  newcomer: 'first-time-learner',
  operator: 'local-ai-operator',
  security: 'security-reviewer',
  agent: 'agent-builder',
  systems: 'systems-learner',
  mobile: 'accessible-mobile-learner',
  accessibility: 'accessible-mobile-learner',
  instructor: 'instructor-editor',
  editor: 'instructor-editor'
};

function usage() {
  return [
    'Search the complete AI Curriculum through a learner lens.',
    '',
    'Usage:',
    '  node search-course.mjs --persona <id> --query <words> [--limit 8] [--json]',
    '  node search-course.mjs --list-personas',
    '',
    'Example:',
    '  node search-course.mjs --persona security-reviewer --query "Docker network secrets" --limit 5'
  ].join('\n');
}

function parseArgs(argv) {
  const options = { persona: 'first-time-learner', query: '', limit: 8, json: false, listPersonas: false };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--persona') options.persona = argv[++index];
    else if (value === '--query') options.query = argv[++index];
    else if (value === '--limit') options.limit = Number(argv[++index]);
    else if (value === '--json') options.json = true;
    else if (value === '--list-personas') options.listPersonas = true;
    else if (value === '--help' || value === '-h') options.help = true;
    else throw new Error('Unknown argument: ' + value);
  }
  if (!Number.isInteger(options.limit) || options.limit < 1 || options.limit > 50) {
    throw new Error('--limit must be an integer from 1 to 50');
  }
  options.persona = aliases[options.persona] || options.persona;
  if (!personas[options.persona]) {
    throw new Error('Unknown persona: ' + options.persona + '. Use --list-personas.');
  }
  return options;
}

function findRepositoryRoot(start) {
  let current = path.resolve(start);
  while (true) {
    if (courseFiles.every((filename) => fs.existsSync(path.join(current, filename)))) return current;
    const parent = path.dirname(current);
    if (parent === current) throw new Error('Could not find the AI Curriculum repository root.');
    current = parent;
  }
}

function loadCourse(root) {
  const sandbox = { window: {} };
  for (const filename of courseFiles) {
    const source = fs.readFileSync(path.join(root, filename), 'utf8');
    vm.runInNewContext(source, sandbox, { filename });
  }
  return sandbox.window.LOCAL_AI_COURSE;
}

function collectStrings(value, output = []) {
  if (typeof value === 'string') output.push(value);
  else if (Array.isArray(value)) value.forEach((item) => collectStrings(item, output));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => collectStrings(item, output));
  return output;
}

function plainText(value) {
  return collectStrings(value)
    .join(' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|#160);/gi, ' ')
    .replace(/&rarr;|&#8594;/gi, ' → ')
    .replace(/&times;|&#215;/gi, ' × ')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalize(value) {
  return value.toLocaleLowerCase('en').replace(/[^\p{L}\p{N}.+#/-]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

function termsFor(query) {
  return [...new Set(normalize(query).split(' ').filter((term) => term.length > 1))];
}

function occurrences(text, term) {
  if (!term) return 0;
  let count = 0;
  let offset = 0;
  while ((offset = text.indexOf(term, offset)) !== -1) {
    count += 1;
    offset += term.length;
  }
  return count;
}

function excerpt(text, needles) {
  const normalizedText = normalize(text);
  let offset = -1;
  for (const needle of needles) {
    offset = normalizedText.indexOf(needle);
    if (offset !== -1) break;
  }
  if (offset === -1) offset = 0;
  const start = Math.max(0, offset - 120);
  const end = Math.min(text.length, start + 360);
  return (start > 0 ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
}

function search(course, personaId, query, limit) {
  const persona = personas[personaId];
  const queryTerms = termsFor(query);
  const normalizedPhrase = normalize(query);
  const signalTerms = persona.signals.map(normalize);
  const results = [];

  for (const module of course.modules) {
    for (const section of module.sections) {
      const title = module.title + ' ' + section.title;
      const sectionGroup = (module.sectionGroups || []).find((group) => (group.sections || []).includes(section.id));
      const text = plainText({
        moduleTitle: module.title,
        summary: module.summary,
        objectives: module.objectives,
        sectionGroup,
        section,
        takeaways: module.takeaways
      });
      const normalizedTitle = normalize(title);
      const normalizedText = normalize(text);
      const matchedTerms = queryTerms.filter((term) => normalizedText.includes(term));
      if (queryTerms.length && matchedTerms.length === 0) continue;

      let score = 0;
      if (normalizedPhrase && normalizedText.includes(normalizedPhrase)) score += 40;
      for (const term of queryTerms) {
        score += Math.min(occurrences(normalizedText, term), 8) * 5;
        if (normalizedTitle.includes(term)) score += 15;
      }
      const matchedSignals = signalTerms.filter((term) => normalizedText.includes(term));
      score += Math.min(matchedSignals.length, 8);

      if (!queryTerms.length && matchedSignals.length === 0) continue;
      results.push({
        moduleNumber: module.number,
        moduleId: module.id,
        moduleTitle: module.title,
        sectionId: section.id,
        sectionTitle: section.title,
        score,
        matchedTerms,
        personaSignals: matchedSignals.slice(0, 6),
        excerpt: excerpt(text, queryTerms.length ? queryTerms : signalTerms)
      });
    }
  }

  return results
    .sort((left, right) => right.score - left.score || left.moduleNumber - right.moduleNumber)
    .slice(0, limit);
}

function renderText(report) {
  const lines = [
    report.persona.name + ': ' + report.persona.lens,
    'Query: ' + (report.query || '(persona signals only)'),
    'Matches: ' + report.matches.length,
    ''
  ];
  report.matches.forEach((match, index) => {
    lines.push(
      String(index + 1) + '. Module ' + match.moduleNumber + ' — ' + match.moduleTitle,
      '   Section: ' + match.sectionTitle + ' (' + match.sectionId + ')',
      '   Score: ' + match.score + '; terms: ' + (match.matchedTerms.join(', ') || 'persona signals'),
      '   ' + match.excerpt,
      ''
    );
  });
  if (!report.matches.length) {
    lines.push('No matching section was found. Try learner language, an acronym expansion, or a related operational term.');
  }
  return lines.join('\n').trimEnd();
}

export function searchCourse({ root, persona = 'first-time-learner', query = '', limit = 8 } = {}) {
  const personaId = aliases[persona] || persona;
  if (!personas[personaId]) throw new Error('Unknown persona: ' + persona + '. Use --list-personas.');
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new Error('limit must be an integer from 1 to 50');
  const repositoryRoot = root ? path.resolve(root) : findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
  return {
    persona: { id: personaId, name: personas[personaId].name, lens: personas[personaId].lens },
    query,
    searchedFiles: Array.from(courseFiles),
    matches: search(loadCourse(repositoryRoot), personaId, query, limit)
  };
}

const isMain = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) {
      console.log(usage());
      process.exit(0);
    }
    if (options.listPersonas) {
      for (const [id, persona] of Object.entries(personas)) {
        console.log(id + '\t' + persona.name + '\t' + persona.lens);
      }
      process.exit(0);
    }

    const report = searchCourse({ persona: options.persona, query: options.query, limit: options.limit });
    console.log(options.json ? JSON.stringify(report, null, 2) : renderText(report));
  } catch (error) {
    console.error('search-course: ' + error.message);
    console.error(usage());
    process.exit(1);
  }
}
