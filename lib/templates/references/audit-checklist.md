<!-- generated-by: agents-md-polish@{{version}} -->

# Audit checklist

The deterministic rules live in the bundled `scripts/audit_agents_md.mjs`
script (which delegates to `agents-md-polish audit` when the CLI is
installed). This document is the *agent-facing* reference: when the
skill is running the polish workflow, look up each issue here for the
*why* and the recommended fix.

## Table of Contents

- [Severity scale](#severity-scale)
- [Rules](#rules)
  - [`ROOT_LINE_COUNT` — file length](#root_line_count--file-length)
  - [`ROOT_BYTE_SIZE` — file size](#root_byte_size--file-size)
  - [`NESTED_SPLIT_SUGGEST` — monorepo split](#nested_split_suggest--monorepo-split)
  - [`SECTION_COUNT_H1_H2` — section sprawl](#section_count_h1_h2--section-sprawl)
  - [`MAX_BULLETS_PER_SECTION` — section density](#max_bullets_per_section--section-density)
  - [`INLINE_CODE_BLOCK_LINES` — embedded code blocks](#inline_code_block_lines--embedded-code-blocks)
  - [`CAPS_IMPERATIVE_COUNT` and `CAPS_IMPERATIVE_RATIO` — emphasis abuse](#caps_imperative_count-and-caps_imperative_ratio--emphasis-abuse)
  - [`BROKEN_FILE_REFERENCE` — error](#broken_file_reference--error)
  - [`LINT_RULES_DETECTED` — warn](#lint_rules_detected--warn)
  - [`VAGUE_DIRECTIVE` — warn](#vague_directive--warn)
  - [`AGENTS_CLAUDE_DUPLICATION` — warn](#agents_claude_duplication--warn)
- [What we don't lint (and why)](#what-we-dont-lint-and-why)
- [The AWS test (manual gate)](#the-aws-test-manual-gate)

## Severity scale

- **error** — high confidence the file actively misleads agents (broken
  references, hard-cap violations). Block merge / require fix.
- **warn** — strongly suspected bloat or anti-pattern. Propose a fix;
  user can accept or override.
- **info** — sample-derived heuristic, often subjective. Mention but
  don't push.

## Rules

### `ROOT_LINE_COUNT` — file length

| Severity | Threshold |
|---|---|
| warn | >200 lines |
| error | >500 lines |

**Why:** Anthropic's memory docs recommend "target under 200 lines per
CLAUDE.md file. Longer files consume more context and reduce adherence."
At >500 lines, real-world files reliably get ignored ([source](https://code.claude.com/docs/en/memory)).

**Fix:** Delete content. Splitting into `@imports` does NOT save tokens —
imported files load in full. The only real reduction is deleting lines.
Apply the AWS test on every kept line: *"if I remove this, will an agent
make a mistake?"*

### `ROOT_BYTE_SIZE` — file size

| Severity | Threshold |
|---|---|
| warn | >12 KB |
| error | >25 KB |

**Why:** p75 of healthy AGENTS.md sample is 13.6 KB. 25 KB is Anthropic's
hard cutoff for `MEMORY.md` auto-loading.

### `NESTED_SPLIT_SUGGEST` — monorepo split

Triggers info at >400 lines or >20 KB. Suggests adopting nested
`AGENTS.md` files per package. Per agents.md spec: "place another
AGENTS.md inside each package… the closest file takes precedence."

### `SECTION_COUNT_H1_H2` — section sprawl

| Severity | Threshold |
|---|---|
| warn | >17 H1/H2 sections |
| error | >30 |

**Fix:** Collapse related sections; promote H3 detail into a separate
referenced file.

### `MAX_BULLETS_PER_SECTION` — section density

| Severity | Threshold |
|---|---|
| warn | >18 bullets in any one section |
| error | >40 |

**Fix:** Break into multiple sections, or move detail to a referenced
file. Long lists indicate accreted patches without pruning.

### `INLINE_CODE_BLOCK_LINES` — embedded code blocks

| Severity | Threshold |
|---|---|
| warn | >15 lines |
| error | >30 lines |

**Fix:** Move to a script under `scripts/` or `docs/` and reference by
path. Long inline blocks rarely earn their context cost.

### `CAPS_IMPERATIVE_COUNT` and `CAPS_IMPERATIVE_RATIO` — emphasis abuse

- info if >5 occurrences of MUST/ALWAYS/NEVER/SHALL/REQUIRED
- warn if >10% of bullets use them

**Why:** "Bare ALL-CAPS imperatives are less effective than rules with
reasoning — LLMs rationalize around bare imperatives under pressure"
([HumanLayer](https://www.humanlayer.dev/blog/writing-a-good-claude-md)).
Sample p75 is 1; max observed is 4.

**Fix:** Reserve caps for ≤3 hard-stop rules, each paired with a
one-sentence rationale. Anthropic's own examples use this sparingly.

### `BROKEN_FILE_REFERENCE` — error

Checks `@path` imports and `[text](path)` markdown links. External URLs
and anchor-only links (`#section`) are skipped.

**Why:** Stale references actively mislead agents — "if AGENTS.md says
authentication logic lives in `src/auth/handlers.ts` and that file gets
renamed, the agent confidently looks in the wrong place"
([0xfauzi gist](https://gist.github.com/0xfauzi/7c8f65572930a21efa62623557d83f6e)).

**Fix:** Use `path:line` form where possible; update references in the
same PR as any rename.

### `LINT_RULES_DETECTED` — warn

Detects phrases like "Use 2 spaces", "Prefer single quotes",
"camelCase only", "max line length", "no console.log".

**Why:** "Never send an LLM to do a linter's job" — formatters are
deterministic, fast, free; agents are slow, expensive, and inconsistent.
Style rules in AGENTS.md also dilute attention on unrelated tasks.

**Fix:** Move to ESLint / Prettier / Ruff / pre-commit configuration.

### `VAGUE_DIRECTIVE` — warn

Detects: "write clean code", "follow best practices", "be careful",
"use common sense", "do the right thing", "keep it simple".

**Why:** "Instructions without verification commands are suggestions,
not rules" ([blakecrosley](https://blakecrosley.com/blog/agents-md-patterns)).
Agents skip them because there's no exit code or threshold to satisfy.

**Fix:** Pair every rule with a verifiable command + a done criterion.

### `AGENTS_CLAUDE_DUPLICATION` — warn

Triggers when AGENTS.md and CLAUDE.md exist in the same directory and
their non-empty lines overlap >50% (Jaccard). Skipped if CLAUDE.md is
already a `@AGENTS.md` bridge.

**Why:** Anthropic explicitly recommends the bridge pattern: "If your
repository already uses AGENTS.md… create a CLAUDE.md that imports it"
([memory docs](https://code.claude.com/docs/en/memory)).

**Fix:** Replace CLAUDE.md with a single line: `@AGENTS.md`. Add
Claude-specific addenda below only if they are useless to other agents.

## What we don't lint (and why)

- **`ARCHITECTURE_DUMP`**: hard to reliably distinguish a useful project
  map from a bloated architecture overview without false positives.
  Defer to the agent's judgment when reading the file.
- **`IMPORT_BUDGET_NOTE`**: info-only, low signal.

## The AWS test (manual gate)

Before applying any change, ask of every line you would *keep*:

> **"If I remove this line, will an agent make a mistake?"**

If the answer is *no*, propose deletion. Bias toward shorter files.
