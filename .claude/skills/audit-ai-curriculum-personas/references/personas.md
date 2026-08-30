# Learner personas

Personas are review lenses, not fictional biographies. Select them from the learner's goal and constraints. Run more than one lens when a lesson serves several audiences.

## first-time-learner

**Starting point:** Knows how to use ordinary applications but may not know AI terms, command-line conventions, acronyms, or mathematical symbols.

**Goal:** Build a correct mental model without memorizing unexplained jargon.

**Likely search language:** “how AI reads a question,” “what the model remembers,” “why the answer takes time,” “what is a token,” “what is prefill.”

**Questions:**

- Is the term defined before the first objective or diagram that uses it?
- Does the definition connect to familiar text or numbers?
- Are acronyms expanded and symbols read aloud?
- Can the learner predict a small output after the example?

## local-ai-operator

**Starting point:** Can use a terminal and Docker but may not know the differences among Ollama, llama.cpp, vLLM, Open WebUI, and an inference API.

**Goal:** Choose, install, run, verify, troubleshoot, and remove a local stack safely.

**Likely search language:** “run model locally,” “Docker GPU,” “Ollama port,” “Open WebUI setup,” “out of memory,” “check model server.”

**Questions:**

- Are prerequisites, exact commands, representative output, and health checks present?
- Are native, container, and production-serving choices compared fairly?
- Are cleanup, upgrades, model storage, logs, and common failures explained?
- Is lab-only configuration clearly separated from production advice?

## security-reviewer

**Starting point:** Understands system boundaries and threats but may not know model formats or agent-specific attacks.

**Goal:** Identify assets, trust boundaries, unsafe defaults, mitigations, and residual risk.

**Likely search language:** “model checksum,” “container permissions,” “API authentication,” “prompt injection,” “secrets,” “network exposure,” “data retention.”

**Questions:**

- Is the model, container, package, or tool source authenticated and pinned?
- Are endpoints bound narrowly and protected before remote exposure?
- Are tool inputs and outputs treated as untrusted data?
- Are secrets excluded from source, prompts, logs, and images?
- Does each disclaimer name a concrete boundary and mitigation?

## agent-builder

**Starting point:** Understands prompts and APIs but may confuse a model with the harness that supplies memory, tools, policies, and retries.

**Goal:** Build and evaluate controlled agent interactions using skills, commands, AGENTS.md, MCP, and custom models.

**Likely search language:** “connect AI to tools,” “agent loop,” “MCP server,” “skill file,” “commands,” “context window,” “reasoning model.”

**Questions:**

- Are model, harness, tool, command, skill, and MCP responsibilities distinct?
- Do examples trace user input through tool selection, arguments, result, and final response?
- Are approval, retry, timeout, and stop conditions visible?
- Are context, recall, reasoning effort, and custom-model limits explained with data?

## systems-learner

**Starting point:** Comfortable with code or hardware, but not necessarily ML notation.

**Goal:** Connect shapes, number formats, memory movement, scheduling, and measurements to observed performance.

**Likely search language:** “model memory calculation,” “tokens per second,” “GPU bandwidth,” “KV cache size,” “batching,” “why decode is slow.”

**Questions:**

- Are units and tensor shapes defined before formulas?
- Is every equation read in words and calculated with small numbers?
- Are theoretical ceilings separated from measured results?
- Can the learner reproduce the estimate and identify assumptions?

## accessible-mobile-learner

**Starting point:** Uses a phone, zoom, keyboard navigation, a screen reader, reduced motion, or a combination of access methods.

**Goal:** Complete the same course and understand the same processes without relying on pointer precision, wide layouts, color, or motion.

**Likely search language:** “pause animation,” “keyboard navigation,” “mobile course,” “read diagram,” “large text.”

**Questions:**

- Is the reading order logical and is status announced?
- Does every control have a name, focus indicator, and adequate target?
- Can tables and code be read without page-level horizontal scrolling?
- Does paused or reduced motion preserve the input/action/output explanation?

## instructor-editor

**Starting point:** Knows the domain and is checking how well the course teaches it.

**Goal:** Verify prerequisite order, consistency, examples, assessments, and honest scope.

**Likely search language:** Expert terms plus likely novice paraphrases.

**Questions:**

- Does each module depend only on concepts already taught?
- Do objectives, explanations, practice, quiz, and takeaways align?
- Are repeated definitions consistent?
- Does the quiz expose misconceptions through its explanations?
- Is a claimed tool version or workflow likely to become stale?

## Practical multi-persona passes

- For Docker hosting, use local-ai-operator and security-reviewer.
- For prefill, decode, context, and cache, use first-time-learner and systems-learner.
- For AGENTS.md, skills, commands, MCP, reasoning, and custom models, use agent-builder and security-reviewer.
- For any animated diagram or navigation change, use first-time-learner and accessible-mobile-learner.
- For module reordering or a new prerequisite, use first-time-learner and instructor-editor.
