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
  'course-data-hardware-practicals.js',
  'course-data-primers.js',
  'course-data-math-notes.js',
  'course-data-flow-examples.js',
  'course-data-resources.js'
];
const personaFile = 'persona-data.js';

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

function parseArgs(argv, catalog) {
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
  options.persona = catalog.aliases[options.persona] || options.persona;
  if (!catalog.personas[options.persona]) {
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

function loadPersonaCatalog(root) {
  const sandbox = { window: {} };
  const source = fs.readFileSync(path.join(root, personaFile), 'utf8');
  vm.runInNewContext(source, sandbox, { filename: personaFile });
  const catalog = sandbox.window.AI_CURRICULUM_PERSONAS;
  if (!catalog || !Array.isArray(catalog.profiles)) {
    throw new Error(personaFile + ' did not define window.AI_CURRICULUM_PERSONAS.profiles.');
  }
  return {
    aliases: { ...(catalog.aliases || {}) },
    personas: Object.fromEntries(catalog.profiles.map((profile) => [profile.id, profile]))
  };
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

function search(course, persona, query, limit) {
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
        takeaways: module.takeaways,
        resources: module.resources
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
  const repositoryRoot = root ? path.resolve(root) : findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
  const catalog = loadPersonaCatalog(repositoryRoot);
  const personaId = catalog.aliases[persona] || persona;
  const profile = catalog.personas[personaId];
  if (!profile) throw new Error('Unknown persona: ' + persona + '. Use --list-personas.');
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new Error('limit must be an integer from 1 to 50');
  return {
    persona: { id: personaId, name: profile.name, lens: profile.lens },
    query,
    searchedFiles: [personaFile, ...courseFiles],
    matches: search(loadCourse(repositoryRoot), profile, query, limit)
  };
}

const isMain = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  try {
    const repositoryRoot = findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
    const catalog = loadPersonaCatalog(repositoryRoot);
    const options = parseArgs(process.argv.slice(2), catalog);
    if (options.help) {
      console.log(usage());
      process.exit(0);
    }
    if (options.listPersonas) {
      for (const [id, persona] of Object.entries(catalog.personas)) {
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
