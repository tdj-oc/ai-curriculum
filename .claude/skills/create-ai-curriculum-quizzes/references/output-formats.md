# Custom quiz output formats

Use the smallest format that fits the learner's request. These formats are for generated practice material; they do not replace the browser course's canonical quiz schema.

## Markdown handout

Include:

1. title, learner lens, scope, difficulty, and question count;
2. short instructions and any calculator or open-book rule;
3. numbered questions without answers;
4. a clearly separated answer key;
5. a source map listing each canonical module, lesson, and hash route;
6. a note that the generated quiz is practice material and should be checked against the cited lesson.

Keep practical data inside the question. For example: “A BF16 value near 1 has adjacent steps 0.0078125 apart. What happens to input 1.003?” is testable; “Explain BF16” is too broad for a scored item.

## JSON export

Use this dependency-free shape unless the user names another import format:

```json
{
  "title": "Numeric formats practice",
  "persona": "first-time-learner",
  "scope": ["tensors/dtype"],
  "questions": [
    {
      "type": "multiple-choice",
      "prompt": "Which floating-point part chiefly controls nearby-value precision?",
      "options": ["Sign", "Exponent", "Significand", "Byte order"],
      "answer": 2,
      "explanation": "Significand digits distinguish nearby values; exponent bits chiefly control range.",
      "misconception": "The exponent changes scale, not the number of detail bits available at one scale.",
      "source": {
        "moduleId": "tensors",
        "sectionId": "dtype",
        "route": "#/module/tensors/lesson/dtype",
        "kind": "course-teaching"
      }
    }
  ]
}
```

Rules:

- `answer` is a zero-based option index for `multiple-choice` questions.
- Use stable canonical IDs, not copied question text, as source identifiers.
- Do not add names, emails, prompts from a learner, access tokens, scores, or telemetry fields unless the user explicitly requests a local format and understands its privacy impact.
- Validate JSON syntax before delivery.

## Canonical website integration (quiz schema version 2)

The website expects `id`, `question`, `explanation`, and a type-specific answer; `type` defaults to `multiple-choice`, which uses `options` and a zero-based option index in `answer`. Only convert generated questions into that shape when the user explicitly asks to edit the course. Use the repository management skill, run `node scripts/validate-quiz-bank.mjs` (add `--strict` for the full content standard), and run the complete checks.

Every canonical question carries:

- `id` — kebab-case, unique within the module, and **minted anew whenever options or the answer change** (saved answers are keyed by id, so a changed question must not keep an old id);
- `type` — one of `multiple-choice`, `multi-select`, `numeric`, `ordering`, `matching`, `scenario`; every type is machine-graded, and there is deliberately no self-graded free-text type;
- `level` — `core`, `stretch`, or `expert` (learning lenses select levels; every module keeps at least three `core` items);
- `bloom` — `remember`, `understand`, `apply`, `analyze`, or `evaluate`;
- `source` — `{ moduleId, sectionId, objective }` where `objective` is the index into the module’s objectives list;
- `misconception` (multiple choice) and optional `hint`.

Optional per-option feedback: `optionNotes` is an array aligned one-to-one with `options` (and, for `scenario` questions, `reasonNotes` aligned with `reasons`). Each entry is a string that starts with `Correct:` for the correct index and `Not this:` for every other index — for example `["Not this: this drops precision without checking the tolerance.", "Correct: this stays inside the tolerance and matches the stated unit."]`. The site renders one under every option once the question is graded, and the learner's chosen wrong option's note also opens the feedback paragraph. `scripts/lib/quiz-invariants.mjs` checks this shape leniently (only when the field is present) — it is not yet a required field.

Type-specific answer shapes:

```json
{ "type": "multiple-choice", "options": ["…", "…", "…", "…"], "answer": 2 }
{ "type": "multi-select", "options": ["…", "…", "…", "…", "…"], "answer": [0, 2, 4] }
{ "type": "numeric", "answer": { "value": 5.0, "tolerance": 0.05, "unit": "GiB" } }
{ "type": "ordering", "options": ["shown first", "shown second", "shown third"], "answer": [2, 0, 1] }
{ "type": "matching", "options": { "left": ["…", "…"], "right": ["…", "…", "…"] }, "answer": [0, 2] }
{ "type": "scenario", "scenario": "…", "scenarioCode": "optional command", "options": ["…"], "answer": 0, "reasons": ["…"], "reasonAnswer": 2 }
```

Stored learner values are numbers, integer arrays, or `{ value }` / `{ answer, reason }` objects; never text. `scripts/export-quiz-bank.mjs --format json|gift|markdown` exports the canonical bank for review or import.
