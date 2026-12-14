#!/usr/bin/env node
// Package the static course as an IMS Common Cartridge (CC) web-content package: a zip with an
// imsmanifest.xml a university LMS (Canvas, Moodle, Blackboard, D2L Brightspace, ...) can import to
// get the course's module organization and files.
//
// Target: Common Cartridge v1.3 (the "1.3 Final Specification", published by IMS Global/1EdTech in
// July 2013). Researched 2026-09-13 against imsglobal.org's CC index and the CC v1.3 implementation
// guide (imscc_Implementation-v1p3.html), fetched live and summarized by an automated tool, not
// hand-verified against the raw XSDs — the same caveat scripts/export-qti.mjs states for QTI 3.0.
// CC 1.3 (2013) is still, as far as this research could establish, the newest full Common Cartridge
// content-package profile 1EdTech has published; later 1EdTech work in this family (e.g. "Thin Common
// Cartridge") only profiles LTI tool/web links, not a richer content package, so it is not a better
// target for a course-organization export like this one.
//
// THE QTI VERSION MISMATCH, AND WHY THIS EXPORTER DOES NOT EMBED AN ASSESSMENT:
// Common Cartridge's assessment resource type (`imsqti_xmlv1p2/imsqti_item_xmlv1p2`, per the CC 1.1-1.3
// profile's own XSD list, e.g. ccv1p3_qtiasiv1p2p1_v1p0.xsd) is QTI **1.2**, an item and interaction
// model from 2005 with no equivalent for several of this course's six quiz question types (in
// particular `qti-match-interaction` "matching" and `qti-order-interaction` "ordering" have no clean
// QTI 1.2 counterpart, and QTI 1.2's response processing cannot express this course's per-attempt
// draw-and-shuffle selection the way scripts/export-qti.mjs's QTI 3.0 `qti-selection` does). This
// course's assessment bank is authored once and exported as QTI 3.0 (scripts/export-qti.mjs). Writing
// a *second*, lossy QTI 1.2 re-encoding of the same six question types, with no schema validator
// available to check it (package policy forbids adding one) and no way to test it against a real CC
// assessment import, would be exactly the kind of package "worth far more" *not* built: one that claims
// an assessment profile it has not actually been shown to satisfy.
//
// So this script deliberately ships a **web-content-only cartridge**: one organization item per module,
// in course order, plus the course's own static files (index.html, styles.css, the bundled fonts, app.js, the data/course-data
// files, etc.) as a shared webcontent resource every module item's launcher page depends on — the same
// "one small launcher page per module, one shared asset resource" shape scripts/build-scorm.mjs already
// uses for SCORM, reused here via its exported `launcherHtml`/`launcherFileName`/`moduleRoute`/
// `moduleItemId`/`moduleResourceId`/`publicFiles`/`safeToken` rather than re-implemented. It leaves the
// quiz bank out of the cartridge entirely; run `node scripts/export-qti.mjs --out <dir>` separately and
// import the QTI 3.0 package into whatever the target LMS actually accepts for assessments (or use
// `node scripts/build-scorm.mjs` if the target wants per-module SCORM completion/score tracking instead).
//
// Reuses scripts/build-scorm.mjs's dependency-free `zipStore` for the zip container (do not add a
// second ZIP implementation) and scripts/export-qti.mjs's `xmlEscape` for XML text/attribute escaping.
//
// Not verified: this manifest has never been imported into a real Canvas/Moodle/Blackboard instance,
// and there is no schema validator in this repository to check it against the official CC v1.3 XSDs.
// The tests here prove the XML is well formed and lists exactly the files present in the zip; that is
// not the same as a passing LMS import. Import once into a real target platform before relying on it.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { findRepositoryRoot, loadCourse } from './lib/load-course.mjs';
import { xmlEscape } from './export-qti.mjs';
import {
  zipStore,
  publicFiles,
  exportFileData,
  launcherHtml,
  launcherFileName,
  moduleRoute,
  moduleItemId,
  moduleResourceId
} from './build-scorm.mjs';

// Namespaces and schema locations quoted from the CC v1.3 implementation guide's own example
// imsmanifest.xml (section 4.3, fetched 2026-09-13). Only the base IMS Content Packaging namespace is
// declared: this manifest carries no IEEE LOM metadata elements, so the CC v1.3 LOM namespaces (used
// to describe manifest- or resource-level metadata) are deliberately left out rather than declared and
// unused.
const CC_NS = 'http://www.imsglobal.org/xsd/imsccv1p3/imscp_v1p1';
const XSI_NS = 'http://www.w3.org/2001/XMLSchema-instance';
const CC_XSD = 'https://www.imsglobal.org/profile/cc/ccv1p3/ccv1p3_imscp_v1p1_v1p0.xsd';

const OUTPUT_FILENAME = 'ai-curriculum-common-cartridge.imscc';

// --- CLI --------------------------------------------------------------------

export function parseArgs(argv) {
  const options = { out: '' };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === '--out') options.out = argv[++index];
    else if (value === '--help' || value === '-h') options.help = true;
    else throw new Error('Unknown argument: ' + value);
  }
  return options;
}

export function usage() {
  return [
    'Export the AI Curriculum as an IMS Common Cartridge 1.3 web-content package.',
    '',
    'Usage: node scripts/export-common-cartridge.mjs --out <file-or-dir> [--help]',
    '',
    'Writes a zip (.imscc) containing imsmanifest.xml, one organization item per module in course',
    'order, a small per-module launcher page, and the course\'s shared static files. If --out ends in',
    `.imscc or .zip it is written exactly there; otherwise --out is treated as a directory and the`,
    `package is written inside it as ${OUTPUT_FILENAME}.`,
    '',
    'This package intentionally carries no assessment: Common Cartridge 1.1-1.3 expects QTI 1.2 for',
    'assessments, and this course\'s quiz bank is authored and exported as QTI 3.0 (scripts/export-qti.mjs)',
    'instead of re-encoded lossily into an older item model. Export the quiz bank separately.'
  ].join('\n');
}

function resolveOutputPath(outArg) {
  const ext = path.extname(outArg).toLowerCase();
  if (ext === '.imscc' || ext === '.zip') return outArg;
  return path.join(outArg, OUTPUT_FILENAME);
}

// --- Manifest -----------------------------------------------------------------

export function manifestXml(course) {
  const sharedFiles = publicFiles
    .map((name) => `      <file href="${xmlEscape(name)}"/>`)
    .join('\n');

  const items = course.modules
    .map((module) => {
      const title = xmlEscape(module.number + '. ' + module.title);
      return `        <item identifier="${moduleItemId(module)}" identifierref="${moduleResourceId(module)}"><title>${title}</title></item>`;
    })
    .join('\n');

  const moduleResources = course.modules
    .map((module) => {
      const href = launcherFileName(module);
      return [
        `    <resource identifier="${moduleResourceId(module)}" type="webcontent" href="${xmlEscape(href)}">`,
        `      <file href="${xmlEscape(href)}"/>`,
        '      <dependency identifierref="res-shared"/>',
        '    </resource>'
      ].join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<manifest identifier="ai-curriculum-common-cartridge" xmlns="${CC_NS}" xmlns:xsi="${XSI_NS}" xsi:schemaLocation="${CC_NS} ${CC_XSD}">`,
    '  <metadata>',
    '    <schema>IMS Common Cartridge</schema>',
    '    <schemaversion>1.3.0</schemaversion>',
    '  </metadata>',
    '  <organizations>',
    '    <organization identifier="org-course" structure="rooted-hierarchy">',
    '      <item identifier="root-course">',
    '        <title>AI Curriculum</title>',
    items,
    '      </item>',
    '    </organization>',
    '  </organizations>',
    '  <resources>',
    '    <resource identifier="res-shared" type="webcontent">',
    sharedFiles,
    '    </resource>',
    moduleResources,
    '  </resources>',
    '</manifest>',
    ''
  ].join('\n');
}

// --- Orchestration -------------------------------------------------------------

export function exportCommonCartridge({ root, outPath }) {
  const course = loadCourse(root);
  const entries = [{ name: 'imsmanifest.xml', data: Buffer.from(manifestXml(course), 'utf8') }];
  for (const name of publicFiles) entries.push({ name, data: exportFileData(root, name) });
  for (const module of course.modules) entries.push({ name: launcherFileName(module), data: Buffer.from(launcherHtml(module), 'utf8') });

  const finalPath = resolveOutputPath(outPath);
  fs.mkdirSync(path.dirname(path.resolve(finalPath)), { recursive: true });
  fs.writeFileSync(finalPath, zipStore(entries));

  return { path: finalPath, moduleCount: course.modules.length, fileCount: entries.length };
}

// --- CLI entry -----------------------------------------------------------------

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let options;
  try { options = parseArgs(process.argv.slice(2)); } catch (error) { console.error(error.message); console.error(usage()); process.exit(2); }
  if (options.help) { console.log(usage()); process.exit(0); }
  if (!options.out) { console.error('Missing required --out <file-or-dir>'); console.error(usage()); process.exit(2); }
  const root = findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
  try {
    const result = exportCommonCartridge({ root, outPath: options.out });
    console.log(`Wrote an IMS Common Cartridge 1.3 web-content package to ${result.path} (${result.moduleCount} module items in course order, ${result.fileCount} files zipped, imsmanifest.xml included).`);
    console.log('Deliberately left out: any embedded assessment. Common Cartridge 1.1-1.3 expects QTI 1.2 for assessments; this course\'s quiz bank is QTI 3.0. Export it separately with `node scripts/export-qti.mjs --out <dir>` and import it into your platform as its own package, or use `node scripts/build-scorm.mjs` for per-module SCORM completion/score tracking instead.');
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}
