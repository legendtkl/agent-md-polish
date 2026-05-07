<!-- generated-by: agents-md-polish@{{version}} -->

# Canonical AGENTS.md structure

A good AGENTS.md is **short, executable, and project-specific**. The structure
below is distilled from 9 well-regarded open-source projects (openai/codex,
sst/opencode, JuliaLang/julia, langfuse, selenium, cypress, quarkus, etc.) and
matches the patterns Anthropic and OpenAI publish.

Target length: **under 200 lines** ([Anthropic memory docs](https://code.claude.com/docs/en/memory)).
Files over 200 lines reduce adherence; over 500 lines reliably get ignored.

## Section order (recommended)

```
# AGENTS.md

## Invariants            ← lead with constraints, not orientation
## Project map           ← where things live, with file:line pointers
## Commands              ← point at package.json / Makefile, don't paste
## Verification matrix   ← change-scope → required checks
## Done definition       ← exit criteria
```

This order matters: agents read top-down, and constraints loaded first survive
later context dilution. Selenium's `## Invariants (don't violate unless
explicitly asked)` is the strongest opener pattern in the survey set.

## Why each section

### Invariants
1-3 hard-stop rules. Each pairs with a one-line *why*. Resist the urge to grow
this list — caps-lock urgency on every rule means the agent ignores all of them.
The 9-repo sample's median count is **0**; max is 4.

### Project map
The agent doesn't have your mental model of the repo. Give it path pointers
to the files newcomers always touch wrong. Use `path:line` form so the agent
can jump directly. **Update this in the same PR as any rename** — stale
references actively mislead.

### Commands
Reference scripts, don't duplicate them:
```
- Test: `npm test`            ✅ stable, single source of truth
- Test: `npx jest -c jest.config.js --runInBand`   ❌ goes stale, wastes lines
```

### Verification matrix
Maps "what kind of change am I making?" to "which checks do I run?" Lets the
agent skip irrelevant checks on docs-only changes and ensures it never skips
the migration check on schema changes. Pattern from langfuse.

### Done definition
A short checklist the agent can self-evaluate. Keep it generic — specific
checks belong in the verification matrix.

## What does NOT belong

| Don't put here | Where it goes instead |
|---|---|
| Style / lint rules ("use 2 spaces") | prettier / eslint / ruff config + pre-commit |
| Long architecture docs | `docs/architecture.md`, referenced by relative path |
| API specs | OpenAPI / Protobuf / source of truth |
| Generated-file rules ("don't edit dist/") | `.gitignore`, `.claudeignore` |
| Secrets, env values | secret store; reference by NAME only |
| Personal preferences (editor, OS) | `~/.claude/CLAUDE.md` (your global file) |
| Aspirational patterns | nowhere — only document what is true today |

## The AWS test

For every line you consider keeping, ask:

> **"If I remove this line, will an agent make a mistake?"**

If the answer is no, delete it. Most AGENTS.md bloat is content that *feels*
helpful but doesn't change agent behavior. From an [augmentcode case study](https://www.augmentcode.com/blog/how-to-write-good-agents-dot-md-files):
removing an "Architecture" section produced equivalent agent behavior at lower
token cost.

## Sources

- [Anthropic memory docs](https://code.claude.com/docs/en/memory) — official length recommendations
- [Anthropic Claude Code best practices](https://code.claude.com/docs/en/best-practices) — what to include vs exclude
- [agents.md spec](https://agents.md/) — universal format
- [Codex AGENTS.md guide](https://developers.openai.com/codex/guides/agents-md) — multi-file precedence
- [GitHub blog: 2,500-repo study](https://github.blog/ai-and-ml/github-copilot/how-to-write-a-great-agents-md-lessons-from-over-2500-repositories/) — auto-generated AGENTS.md hurts (3% fewer successes, 20% more cost)
- [HumanLayer: writing a good CLAUDE.md](https://www.humanlayer.dev/blog/writing-a-good-claude-md) — instruction budget
