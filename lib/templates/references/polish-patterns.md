<!-- generated-by: agents-md-polish@{{version}} -->

# Polish patterns

Anti-patterns and the recommended fixes, with citations. Use this as the
diagnosis lookup when an audit issue matches a pattern below — give the
user the one-line *why* and propose the fix.

## Table of Contents

- [1. Vague directives](#1-vague-directives)
- [2. Auto-generated dumps](#2-auto-generated-dumps)
- [3. Length bloat](#3-length-bloat)
- [4. Style/lint rules in AGENTS.md](#4-stylelint-rules-in-agentsmd)
- [5. Architecture / directory dumps](#5-architecture--directory-dumps)
- [6. Stale file references](#6-stale-file-references)
- [7. Secrets / credentials](#7-secrets--credentials)
- [8. Aspirational patterns](#8-aspirational-patterns)
- [9. Negative-rule accumulation](#9-negative-rule-accumulation)
- [10. AGENTS.md ⇄ CLAUDE.md duplication](#10-agentsmd--claudemd-duplication)
- [11. Pasting commands instead of pointing at scripts](#11-pasting-commands-instead-of-pointing-at-scripts)
- [12. MUST / ALWAYS / NEVER overuse](#12-must--always--never-overuse)
- [The AWS test](#the-aws-test)

## 1. Vague directives

**Symptom:** "Write clean code", "follow best practices", "be careful".

**Why bad:** No verifiable command means no exit code. Agents skip rules
they can't satisfy. *"Instructions without verification commands are
suggestions, not rules."*

**Fix:** Pair every rule with an exact shell invocation and a done
criterion. `Run lint` → `npx ruff check . --fix && exit 0`.

[Source](https://blakecrosley.com/blog/agents-md-patterns)

## 2. Auto-generated dumps

**Symptom:** AGENTS.md was created by `/init` or a similar one-shot
generator and never edited.

**Why bad:** GitHub's [study of 2,500 repos](https://github.blog/ai-and-ml/github-copilot/how-to-write-a-great-agents-md-lessons-from-over-2500-repositories/)
found auto-generated files reduce task success by ~3% and inflate
inference cost by 20%+.

**Fix:** Hand-write deliberately. Treat AGENTS.md as the harness's
highest-leverage prompt. Aim for ~60–150 lines.

## 3. Length bloat

**Symptom:** AGENTS.md is >200 lines (`ROOT_LINE_COUNT` warn).

**Why bad:** Anthropic: "longer files consume more context and reduce
adherence." HumanLayer: Claude reliably follows ~150–200 instructions,
and Claude Code itself already burns ~50 of those.

**Fix:** Delete. Don't reorganize — `@imports` load in full at launch
and don't save tokens.

[Source: HumanLayer](https://www.humanlayer.dev/blog/writing-a-good-claude-md)

## 4. Style/lint rules in AGENTS.md

**Symptom:** Rules about indentation, quotes, semicolons, naming,
console.log, line length.

**Why bad:** "Never send an LLM to do a linter's job." LLMs are slow
and expensive vs. deterministic formatters; the rules dilute attention
on unrelated tasks.

**Fix:** Move to ESLint / Prettier / Ruff / pre-commit. Reference the
config from AGENTS.md if needed: `Style enforced by .pre-commit-config.yaml`.

## 5. Architecture / directory dumps

**Symptom:** A long `## Architecture` section describing modules,
file layout, design philosophy.

**Why bad:** [augmentcode case study](https://www.augmentcode.com/blog/how-to-write-good-agents-dot-md-files):
removing an "Architecture" section produced equivalent agent behavior at
lower token cost. Worse, the agent gets pulled into reading dozens of
referenced files.

**Fix:** Keep only commands, constraints, and non-standard patterns in
AGENTS.md. Move architecture detail to `docs/architecture.md`,
referenced *only* by name.

## 6. Stale file references

**Symptom:** AGENTS.md mentions paths or symbols that have been renamed
or deleted (`BROKEN_FILE_REFERENCE` error).

**Why bad:** Outdated instructions are *worse than none* — agents
confidently look in the wrong place.

**Fix:** Use `path:line` pointers. Audit references in the same PR that
renames any file. Run `agents-md-polish audit` in CI to catch drift.

## 7. Secrets / credentials

**Symptom:** Env values, API keys, connection strings in AGENTS.md.

**Why bad:** AGENTS.md should be treated as potentially public. 39M
GitHub secrets leaked in 2024, with elevated exposure in
AI-assistant-touched repos.

**Fix:** Reference the secret store name only. Never the value.

## 8. Aspirational patterns

**Symptom:** AGENTS.md describes a pattern that the codebase doesn't
actually use yet (e.g., "we use WebSockets" when the code does REST
polling).

**Why bad:** Real failure case: an AGENTS.md describing "REST + polling"
caused an agent to build polling instead of the requested WebSocket
solution.

**Fix:** Only document patterns that exist in the codebase *today*. Move
plans to `docs/roadmap.md`.

## 9. Negative-rule accumulation

**Symptom:** 30+ "Don't do X" / "Never do Y" rules accreted over time.

**Why bad:** GitHub blog: 30+ negative rules made an agent explore
unrelated code on a simple CRUD task; PR took 2× longer, 20% less
complete.

**Fix:** Prune aggressively. Move edge cases to reference docs. Keep ≤3
hard-stop "never" rules.

## 10. AGENTS.md ⇄ CLAUDE.md duplication

**Symptom:** Both files exist with substantially overlapping content
(`AGENTS_CLAUDE_DUPLICATION` warn).

**Why bad:** Two sources of truth diverge. Different agents read
different files, producing inconsistent behavior.

**Fix:** Make CLAUDE.md a one-line bridge:

```
@AGENTS.md
```

This is the [officially recommended pattern](https://code.claude.com/docs/en/memory).
Alternative: `ln -s AGENTS.md CLAUDE.md` (git tracks symlinks natively).

## 11. Pasting commands instead of pointing at scripts

**Symptom:** "Always run `npm install && npm run build && npm test`"
spelled out in AGENTS.md.

**Why bad:** Goes stale; wastes lines; inconsistent across sessions.

**Fix:** Reference scripts:

```
- Test: `npm test`         (defined in package.json)
- Build: `npm run build`
```

Distinguish fast checks (every change) from comprehensive ones
(pre-merge).

## 12. MUST / ALWAYS / NEVER overuse

**Symptom:** `CAPS_IMPERATIVE_RATIO` >10% or `CAPS_IMPERATIVE_COUNT` >5.

**Why bad:** "Emphasis becomes invisible. If every rule is marked
important, the emphasis becomes invisible." HumanLayer also notes bare
imperatives are less effective than rules with reasoning.

**Fix:** Reserve caps for ≤3 hard-stop rules. Each gets a one-sentence
rationale: `NEVER force-push to main — it rewrites history for everyone.`

## The AWS test

After applying fixes, sanity-gate every kept line:

> **"If I remove this line, will an agent make a mistake?"**

If no, delete it. Most polish work is *removing*, not rephrasing.
