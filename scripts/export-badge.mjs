#!/usr/bin/env node
// Emit an Open Badges 3.0 Achievement definition and an unsigned AchievementCredential template for
// the AI Curriculum course. Open Badges 3.0 (1EdTech, https://www.imsglobal.org/spec/ob/v3p0/) builds
// its credential shape on the W3C Verifiable Credentials (VC) Data Model; research done 2026-09-13
// (live fetches against imsglobal.org, summarized by an automated fetch/summarize tool and not
// hand-verified against the raw JSON Schema — the same caveat scripts/export-qti.mjs and
// scripts/export-common-cartridge.mjs state for their own specs) found the OB 3.0 spec aligns with
// **VC Data Model 2.0** (`validFrom`/`validUntil`, not the 1.1-era `issuanceDate`/`expirationDate`),
// using the JSON-LD context at https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json alongside
// the VC 2.0 context https://www.w3.org/ns/credentials/v2. Treat exact property completeness against
// the normative JSON Schema as unverified; import/validate once against a real Open Badges 3.0
// conformance tool before relying on this shape.
//
// TWO ARTIFACTS, BOTH WRITTEN:
//  - achievement.json: the Achievement definition — the durable, reusable description of what this
//    badge represents (name, description, criteria, alignment to this course's own module learning
//    objectives). This is real content: it does not depend on any issuer or learner and is not marked
//    as a template.
//  - credential-template.unsigned.json: the AchievementCredential *shape* an issuer would sign per
//    learner, wrapping the Achievement above in a credentialSubject. This file is a template, not a
//    valid credential: it has no issuer, no learner identity, and no proof, because we have none of
//    those things. It is explicitly marked unsigned (see `credentialTemplateNotice` below, and every
//    placeholder value), and:
//      - `issuer.id` uses the reserved documentation domain `issuer.example` (RFC 2606) as a visible
//        placeholder. An issuer must replace it with their own real issuer identifier (typically a URL
//        they control, or a DID) before this is usable.
//      - `credentialSubject.id` uses the `did:example:` method, the DID method W3C's own specs reserve
//        for illustrative examples. An issuer must replace it with the actual learner's identifier
//        (their real DID or another subject identifier the issuer's system uses) at issuance time.
//      - `proof` is omitted entirely. Per the VC data model, a credential is not verifiable until a
//        proof (or an equivalent secured envelope, e.g. a signed JWT) is added; we hold no issuer key,
//        so we do not fabricate one. An issuer must add a real proof by actually signing this document
//        (or its JWT-secured equivalent) with their own key before treating it as a valid credential.
//      - the top-level `id` is the nil UUID (`urn:uuid:0000...`), which is not unique and must never
//        be issued twice. An issuer must mint a fresh, unique id for every credential it actually issues.
//      - `credentialTemplateNotice` is not part of the Open Badges/VC vocabulary. It exists only so this
//        template is unmistakably a template; an issuer must delete this property before signing, since
//        1EdTech's own conformance guidance treats JSON-LD "safe mode" validation (undefined terms are
//        rejected) as part of what makes a badge valid, and a signed document still carrying this key
//        would fail that check.
//
// Wording policy: docs/CLAIMS.md governs what this course may claim a learner receives. This script
// therefore describes the achievement only as a **certificate of completion** (an allowed term), never
// as a "certification", "credential" (in the conferred-professional-designation sense), "accreditation",
// "qualification", or similar regulated term; achievementType uses the OB3 AchievementType enum value
// "Certificate" (a plain vocabulary term, not the stricter "Certification" enum value the same
// specification also defines) to match. All facts below (module count, total duration, the pass
// threshold) are read from the live course data via scripts/lib/load-course.mjs, not hardcoded, so this
// stays correct if the course changes.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { findRepositoryRoot, loadCourse } from './lib/load-course.mjs';

const VC_CONTEXT = 'https://www.w3.org/ns/credentials/v2';
const OB_CONTEXT = 'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json';

// The AI Curriculum's own documented remote (see AGENTS.md "Git and publishing"). Used only as a
// stable identifier namespace for the achievement id and its alignment entries; this script does not
// fetch it and does not claim any page at this URL has been verified to exist or resolve.
const REPO_URL = 'https://github.com/tdj-oc/ai-curriculum';

const DEFAULT_OUT_DIR = 'dist/open-badges';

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
    'Export an Open Badges 3.0 achievement for the AI Curriculum course.',
    '',
    'Usage: node scripts/export-badge.mjs [--out <dir>] [--help]',
    '',
    `Writes achievement.json (the Achievement definition) and credential-template.unsigned.json (an`,
    'UNSIGNED AchievementCredential template) into --out (default: ' + DEFAULT_OUT_DIR + '). The',
    'template has no real issuer, no real learner identity, and no proof; see the header comment in',
    'scripts/export-badge.mjs for exactly what an issuer must supply before signing it.'
  ].join('\n');
}

// --- Course facts --------------------------------------------------------------

function parseMinutes(duration) {
  const match = /(\d+)/.exec(String(duration || ''));
  return match ? Number(match[1]) : 0;
}

export function totalGuidedMinutes(course) {
  return course.modules.reduce((sum, module) => sum + parseMinutes(module.duration), 0);
}

function formatHoursMinutes(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${minutes}m`;
}

// --- Achievement ----------------------------------------------------------------

export function buildAlignment(course) {
  return course.modules.map((module) => ({
    type: ['Alignment'],
    targetName: `${module.number}. ${module.title}`,
    targetUrl: REPO_URL,
    targetDescription: (module.objectives || []).join('; '),
    targetFramework: 'AI Curriculum module learning objectives'
  }));
}

export function buildAchievement(course) {
  const moduleCount = course.modules.length;
  const totalMinutes = totalGuidedMinutes(course);
  const hoursMinutes = formatHoursMinutes(totalMinutes);

  return {
    '@context': [VC_CONTEXT, OB_CONTEXT],
    id: `${REPO_URL}#achievement/course-completion`,
    type: ['Achievement'],
    achievementType: 'Certificate',
    name: 'AI Curriculum Certificate of Completion',
    description:
      `A certificate of completion for the AI Curriculum course: ${moduleCount} modules and ` +
      `${hoursMinutes} of guided study on running and securing local and agentic AI systems, from ` +
      `first principles through a capstone deployment. It records that a learner finished the course ` +
      `and passed the machine-graded knowledge check built into every module, plus a self-assessed ` +
      `review of the capstone module's rubric deliverables. It names no outside reviewing ` +
      `organization and grants no renewal, unit count, or professional status.`,
    criteria: {
      narrative:
        `To earn this achievement, a learner: (1) completes all ${moduleCount} modules of the AI ` +
        `Curriculum course, totaling ${totalMinutes} minutes (${hoursMinutes}) of guided study; ` +
        `(2) passes every module's own knowledge check at 80% or better in one attempt; and ` +
        `(3) completes the capstone module's self-assessed deliverable review against its published ` +
        `rubric, scoring 80 of 100 points or more with no deliverable scored zero. Each knowledge ` +
        `check is machine-graded against a fixed answer key; the capstone rubric is self-assessed by ` +
        `the learner against the published rubric, not verified by a third party.`
    },
    alignment: buildAlignment(course)
  };
}

// --- Unsigned credential template -------------------------------------------------

export function buildCredentialTemplate(achievement) {
  return {
    '@context': [VC_CONTEXT, OB_CONTEXT],
    id: 'urn:uuid:00000000-0000-0000-0000-000000000000',
    type: ['VerifiableCredential', 'OpenBadgeCredential'],
    issuer: {
      id: 'https://issuer.example/REPLACE-WITH-REAL-ISSUER-ID',
      type: ['Profile'],
      name: 'REPLACE WITH THE ISSUING ORGANIZATION NAME'
    },
    validFrom: 'REPLACE-WITH-ISO-8601-ISSUANCE-TIMESTAMP',
    credentialSubject: {
      id: 'did:example:REPLACE-WITH-LEARNER-IDENTIFIER',
      type: ['AchievementSubject'],
      achievement
    },
    credentialTemplateNotice:
      'UNSIGNED TEMPLATE. This is not a valid Open Badges 3.0 AchievementCredential. Before treating ' +
      'it as one, an issuer must: (1) replace issuer.id and issuer.name with the real issuing ' +
      "organization's identifier and name; (2) replace credentialSubject.id with the actual learner's " +
      'subject identifier; (3) set validFrom to the real issuance timestamp; (4) replace the top-level ' +
      'id with a freshly minted, unique credential id (the nil UUID here must never be issued twice); ' +
      '(5) add a proof (or an equivalent secured envelope, such as a signed JWT) by signing this ' +
      "document with the issuer's own key; and (6) delete this credentialTemplateNotice property " +
      'entirely before signing — it is not part of the Open Badges/VC vocabulary, and 1EdTech\'s own ' +
      'conformance guidance validates a badge in JSON-LD "safe mode," which rejects undefined terms. ' +
      'This template deliberately omits `proof` and uses placeholder identifiers (the `issuer.example` ' +
      'documentation domain and the `did:example:` method reserved for illustrative examples) so it ' +
      'cannot be mistaken for a real, signed credential.'
  };
}

// --- Orchestration -------------------------------------------------------------

export function exportBadge({ root, outDir }) {
  const course = loadCourse(root);
  const achievement = buildAchievement(course);
  const credential = buildCredentialTemplate(achievement);

  fs.mkdirSync(outDir, { recursive: true });
  const achievementPath = path.join(outDir, 'achievement.json');
  const credentialPath = path.join(outDir, 'credential-template.unsigned.json');
  fs.writeFileSync(achievementPath, JSON.stringify(achievement, null, 2) + '\n');
  fs.writeFileSync(credentialPath, JSON.stringify(credential, null, 2) + '\n');

  return { achievementPath, credentialPath, moduleCount: course.modules.length };
}

// --- CLI entry -----------------------------------------------------------------

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let options;
  try { options = parseArgs(process.argv.slice(2)); } catch (error) { console.error(error.message); console.error(usage()); process.exit(2); }
  if (options.help) { console.log(usage()); process.exit(0); }
  const root = findRepositoryRoot(path.dirname(fileURLToPath(import.meta.url)));
  const outDir = path.resolve(root, options.out || DEFAULT_OUT_DIR);
  try {
    const result = exportBadge({ root, outDir });
    console.log(`Wrote an Open Badges 3.0 achievement for ${result.moduleCount} modules to ${result.achievementPath}.`);
    console.log(`Wrote an UNSIGNED AchievementCredential template to ${result.credentialPath}.`);
    console.log('Before this template is a valid credential, an issuer must: set a real issuer.id and issuer.name, set credentialSubject.id to the real learner identifier, set a real validFrom timestamp, mint a fresh unique credential id (replacing the nil UUID), add a proof by signing the document with their own key, and delete the credentialTemplateNotice property. No proof, issuer identity, decentralized identifier, or learner identity has been fabricated.');
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
}
