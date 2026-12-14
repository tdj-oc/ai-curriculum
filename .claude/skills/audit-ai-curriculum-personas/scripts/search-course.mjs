#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { courseFiles, personaFile, findRepositoryRoot, loadCourse } from '../../../../scripts/lib/load-course.mjs';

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
    searchGroups: catalog.searchGroups,
    rankSections: catalog.rankSections,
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

function search(course, persona, query, limit, catalog) {
  // Ranking lives in data/persona-data.js (rankSections) so the browser search box and this script agree.
  const queryTerms = catalog.searchGroups(query).map((group) => group.label);
  const entries = [];
  const sources = [];
  for (const module of course.modules) {
    for (const section of module.sections) {
      const sectionGroup = (module.sectionGroups || []).find((group) => (group.sections || []).includes(section.id));
      const context = plainText({ moduleTitle: module.title, summary: module.summary, objectives: module.objectives, takeaways: module.takeaways });
      const text = plainText({ sectionGroup, section, resources: module.resources });
      const table = section.table || {};
      entries.push({
        moduleId: module.id,
        title: (section.title + ' ' + ((sectionGroup && sectionGroup.title) || '')).toLocaleLowerCase('en'),
        context: context.toLocaleLowerCase('en'),
        terms: [...(table.headers || []), ...(table.rows || []).flat()].map((cell) => plainText(cell).toLocaleLowerCase('en')),
        text: text.toLocaleLowerCase('en'),
        // Same companion text as the browser search (course.plainCompanionText in data/course-data-plain-companion.js).
        // The selected lens's own worked example for this lesson (course.lensExampleText in
        // data/course-data-lens-examples.js) joins the same field, as in the browser; other lenses and no lens are unchanged.
        plain: [course.plainCompanionText ? course.plainCompanionText(module.id, section.id) : '', persona && course.lensExampleText ? course.lensExampleText(persona.id, module.id, section.id) : ''].filter(Boolean).join(' ').toLocaleLowerCase('en')
      });
      sources.push({ module, section, text: context + ' ' + text });
    }
  }
  return catalog.rankSections(entries, query, persona).slice(0, limit).map((hit) => {
    const { module, section, text } = sources[hit.index];
    const needles = queryTerms.length ? hit.matched : persona.signals.map(normalize);
    return {
      moduleNumber: module.number,
      moduleId: module.id,
      moduleTitle: module.title,
      sectionId: section.id,
      sectionTitle: section.title,
      score: Math.round(hit.score * 10) / 10,
      matchedTerms: hit.matched,
      personaSignals: hit.signals.slice(0, 6),
      excerpt: excerpt(text, needles.length ? needles : queryTerms)
    };
  });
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
    matches: search(loadCourse(repositoryRoot), profile, query, limit, catalog)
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
