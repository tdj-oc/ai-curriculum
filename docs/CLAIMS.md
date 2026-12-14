# Claims policy: certification, accreditation, and credit language

This is the standing policy for what this course may say about itself and about
a learner who completes it. It exists because the vocabulary below is regulated
by convention in corporate learning and development and in university
procurement. Using the wrong word is not a style problem. It is a claim we
cannot back up, and a buyer can ask us to prove it.

`tests/claims.test.js` enforces this policy against every shipped lesson body,
module summary, objective, takeaway, and quiz question. Keep the rules below
unambiguous so that test stays meaningful.

## Terms we may use today

- **Course** or **curriculum**. What this product is.
- **Module**, **lesson**, **section**. The units of the course.
- **Knowledge check** or **quiz**. The in-module, machine-graded questions.
- **Capstone**. The final project module and its rubric.
- **Certificate of completion**. A statement that a named learner finished the
  course, with a date. This makes no claim about a third party's judgment of
  skill.
- **Assessment-based certificate**. A certificate tied to passing this
  course's own end-of-course assessment against this course's own stated
  outcomes. It still names no external body and implies no renewal.
- **Self-assessed** or **self-graded**. How the capstone rubric is scored:
  the learner submits evidence and scores it against the published rubric.
  No proctor or reviewer confirms it today.

## Terms we may not use, and why

| Term | Why it is off-limits today |
| --- | --- |
| Certification / certified / certify (about a learner or the course) | Under ISO/IEC 17024, "certification" and "certified" describe an independent, accredited body issuing a renewable credential with ongoing surveillance. We are the course vendor, not an accredited certification body, and nothing here renews or is monitored. |
| Accredited / accreditation | Accreditation is a status a recognized accrediting body grants to a program or institution after review. No such body has reviewed this course. |
| Credential (as something the course confers) | A "credential" in this regulated sense implies third-party-recognized proof of a qualification. We hand a learner a completion record, not a recognized credential. |
| Qualification (as something the course confers) | Implies an external body has judged the learner fit for a role or standard. We have not made that judgment and no one has reviewed our judgment. |
| Licensed / licensure (of a person) | Implies a regulatory body has licensed the learner to practice. This course does not touch professional licensure at all. |
| CEU / continuing education unit | Defined by ANSI/IACET 1-2018 as ten contact hours awarded by an approved provider under that standard's requirements for design, assessment, and record-keeping. We do not meet those provider requirements. |
| CPD / CPE (continuing professional development / education) points or credits | Same problem as CEUs: these are awarded under a named scheme's provider rules, which we do not meet. |
| "Accredited by," "industry-recognized," "endorsed" or "endorsement," or similar phrasing tying the course or its completion record to outside endorsement | No outside body endorses this course. A generic phrase like "recognized by teams that..." is not automatically a violation; read it in context and flag it only if it implies outside endorsement of the course or the learner, not simply that something (a file format, a GPU, a config) was recognized by software. |
| Proctored, identity-verified, or invigilated (about the knowledge checks or capstone) | Nothing in this product checks who is answering. Do not imply otherwise. |

This bans the claim-shaped use of these words: a sentence that says the course
or completion of it makes a learner "certified," "accredited," "credentialed,"
or holder of a "qualification," CEU, CPD, or CPE. It does not ban the same
words used for their ordinary technical meaning elsewhere in the course, for
example a model's software **license**, an API **credential**, or a TLS
**certificate**. It also does not ban the engineering verb "certify" used
about a model artifact rather than a person, for example "certify a
quantized model against its FP16 reference": that is a claim about validating
a file's behavior, not a claim that a person or the course holds an ISO/IEC
17024 certification. Those describe an unrelated technical object or process,
not a claim about the learner or the course. `docs/CLAIMS.md` and its test
judge phrasing, not the bare presence of a word.

## What would have to change before a forbidden term became available

- **Certified / certification**: we (or a partner) become accredited to
  ISO/IEC 17024 as a certification body for this subject, and set up an
  independent exam, renewal, and surveillance process separate from this
  course's own materials.
- **Accredited / accreditation**: a recognized accrediting body (for example
  a regional or programmatic higher-education accreditor, or a relevant
  industry accreditation scheme) reviews this course against its published
  standards and grants that status in writing, and we keep meeting its
  ongoing requirements.
- **CEU / CPD / CPE**: we register as an approved provider under the naming
  scheme in question (for CEUs, ANSI/IACET 1-2018) and meet its requirements
  for instructional design, assessment, and record-keeping, then issue units
  only through that provider relationship.
- **Credential / qualification (as something the course confers)**: any of
  the above is in place, or a named third party (employer, licensing board,
  university registrar) has agreed in writing to recognize our completion
  record as satisfying one of its own requirements.
- **Proctored / identity-verified**: we add an actual identity-verification or
  proctoring step to the knowledge checks or capstone, and can describe how it
  works.

Until one of these is true, do not use the corresponding term about this
course or its learners, in lesson copy, quiz text, marketing copy, or
anywhere else.

## How to describe the knowledge checks and the capstone honestly

- A knowledge check is machine-graded against a fixed answer key. Say that. Do
  not call passing one a certification or a credential.
- The answer key, explanations and hints ship to the browser in
  `data/course-data-quiz-bank.js` and in SCORM packages, so the knowledge checks are
  self-check practice, not tamper-resistant assessment. The text export omits
  the keys only so that agents and readers of the text tree do not see them; it
  is not an access control.
- The capstone rubric is self-assessed: the learner submits evidence for each
  deliverable and scores it against the published rubric. Say that a learner
  "produced and can defend" the artifacts, not that a third party verified
  them. The existing rubric text in `data/course-data-practical.js` ("this rubric is
  self-assessed evidence for a portfolio, not a certification") is the model
  to follow; keep that wording pattern for any similar disclaimer.
- It is accurate to say a learner "passed" a knowledge check or "met the
  rubric's threshold" on the capstone. It is not accurate to say either one
  was "certified," "verified by us," or "accredited."

## How to describe what a learner walks away with today

Say what is true and no more:

- A completion record: which modules were finished and when, stored locally
  in the learner's own browser.
- A certificate of completion or assessment-based certificate naming the
  course and the date, if we choose to generate one. This states only that
  the learner finished the course and passed its own assessment; it names no
  accrediting body and grants no renewal, unit count, or professional status.
- A portfolio of self-assessed capstone artifacts the learner can show and
  explain to someone else.
- Practical, transferable skills in running, evaluating, and securing local
  and agentic AI systems, demonstrated by what the learner built, not
  guaranteed by anyone's outside review.

## The plain-language companion for ages 13 to 15

Every lesson has a short companion entry (`data/course-data-plain-companion.js`):
plain paragraphs, an everyday analogy with a mapping and a note on where the
analogy breaks, something to try, and sometimes words to know and an
"ask an adult first" note. When a lesson changes, its companion entry and any
per-lens worked example anchored to that lesson (`data/course-data-lens-examples.js`,
`node scripts/lens-examples.mjs stale`) are re-read together and stamped by name. It exists to help a young reader get into the
lesson, so describe it as exactly that.

**What may be said.**

- It is a plain-language reading aid written for readers aged 13 to 15, with
  one entry per lesson, shown above the lesson (open in the teenager lens,
  in a closed disclosure everywhere else).
- Its text was reviewed against the final lesson text for accuracy: each
  entry was re-read by a reviewer other than its writer, and the repository
  ties every entry to the exact lesson text it was written against, so a
  changed lesson fails a test until its entry is re-read and re-stamped.
- It keeps the lesson's safety boundaries (ask the owner of the computer or
  account first, keep labs on this machine, a local model has no content
  filter, hosted services set their own age rules).

**What may not be said.**

- That it is an age rating, an age-appropriateness certification, or a
  statement that the course or any lab is suitable or safe for a particular
  age. Nobody has rated the course for any age group.
- That it is a child-safety assurance or a parental-control feature. It does
  not stop a young learner from running commands, creating accounts or
  spending money; the "ask first" notes are advice, not enforcement.
- That it has been tested with young learners. It has not: no one aged 13 to
  15 has used it in a trial, and its readability limits (average sentence
  length and a longest-sentence cap) are measured by a script, not by
  learners.
- That it makes the course simpler to pass. The knowledge checks, answer key
  and progress records are the canonical ones; the companion adds no
  questions and changes no scoring.
- That hosted providers allow young users. Each provider's own terms set the
  minimum age and the rules for its services, and those terms vary and
  change. The companion says only that providers set their own age rules and
  that the learner should read the provider's terms with an adult; it states
  no specific age.

**Per-lens worked examples.** On 2026-11-16 the course gained
`data/course-data-lens-examples.js`: 208 worked examples, one per module on the
recommended path of nine learning lenses, shown in the "Practical example for
this learning lens" block of the anchored lesson. Nine of the eleven lenses have
them; the teenager lens has the companion and the accessible-mobile-learner lens
is an access lens, not an audience. The same register applies.

- What may be said: one worked example per module for nine audiences, written
  from that audience's point of view and checked against the lesson. Reviewers
  other than the writers checked each example against the lesson text, and the
  repository ties each one to the lesson fingerprint it was written against.
- What may not be said: that the course is "tailored to" an audience, that it is
  "personalised", or that the examples were tested with members of those
  audiences. They were not. A lens example adds one block on one lesson per
  module; the lesson body, the quiz and the progress records are the same for
  every lens.

| Say this | Not that |
| --- | --- |
| A plain-language companion written for ages 13 to 15 | An age-rated or age-appropriate course |
| Reviewed for accuracy against the lessons | Approved for children / child-safe |
| Includes "ask an adult first" notes where a lesson installs or runs something | Parental controls / safe for unsupervised use |
| Written for a young reader; not yet tested with learners | Proven to work for teenagers |
| One worked example per module for nine audiences, checked against the lesson | A course tailored to, or personalised for, each audience |
| Examples reviewed against the lessons; not tested with those audiences | Proven to work for each audience |

## Say this, not that

| Say this | Not that |
| --- | --- |
| Certificate of completion | Certification |
| Completed the course | Became certified |
| Passed the knowledge check | Was certified on this module |
| Met the capstone rubric threshold (self-assessed) | Earned a credential |
| Course-issued completion record | Accredited qualification |
| Practical, hands-on skills demonstrated in the capstone | Industry-recognized credential |
| Self-assessed portfolio evidence | Certified deliverable / verified by us |
| Guided study hours | Continuing education units (CEUs), CPD points, or CPE credits |
