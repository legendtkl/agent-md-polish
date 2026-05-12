# agents-md-polish

Audit and polish `AGENTS.md` / `CLAUDE.md` guidance files for code agents
(Claude Code, OpenAI Codex). Zero dependencies, Node ≥ 20.

## Current scope

v0.1 only supports `AGENTS.md` and `CLAUDE.md` as project guidance files.
It can install helper skills/commands for Claude Code and Codex, but it does
not read, create, audit, or update other agent configuration formats such as
`GEMINI.md`, `.cursorrules`, `.cursor/rules/`, `.windsurfrules`, or GitHub
Copilot instruction files.

## Why short and executable?

- Anthropic recommends keeping CLAUDE.md **under 200 lines**: longer files
  "consume more context and reduce adherence."
  ([memory docs](https://code.claude.com/docs/en/memory))
- GitHub's [study of 2,500 repos](https://github.blog/ai-and-ml/github-copilot/how-to-write-a-great-agents-md-lessons-from-over-2500-repositories/)
  found auto-generated AGENTS.md files reduce task success by ~3% and inflate
  inference cost by 20%+.
- Claude reliably follows ~150–200 instructions per session, and Claude
  Code's own system prompt already takes ~50 of those.
  ([HumanLayer](https://www.humanlayer.dev/blog/writing-a-good-claude-md))
- Splitting into `@imports` does **not** save tokens — imported files load
  in full at launch alongside the importer. Real reduction comes from
  *deleting* content, not reorganizing it.

## Install

```bash
npm install -g agents-md-polish
```

Or use it without installing:

```bash
npx agents-md-polish init --tools claude,codex --yes
```

## Use

```bash
cd your-project
agents-md-polish init --tools claude,codex --create-agents --bridge --yes
```

This installs the explicit agent triggers:

- A `/agents-md-polish` slash command for Claude Code
- A `$agents-md-polish` skill command for Codex

It also installs the skill files those triggers load. Because this example
uses `--create-agents` and `--bridge`, it can also create:

- `AGENTS.md`, if none exists. This is a short starter guidance file with
  TODOs for invariants, project map, commands, verification, and done
  criteria. It is meant to be edited into project-specific agent guidance.
- `CLAUDE.md` as a bridge to `AGENTS.md` (`@AGENTS.md`)

### Claude Code

```
/agents-md-polish
```

You can pass a lightweight intent:

```
/agents-md-polish audit
/agents-md-polish polish
/agents-md-polish create
```

Natural-language trigger:

```
> polish my AGENTS.md
> audit CLAUDE.md and suggest a shorter version
> create a starter AGENTS.md for this repo
```

### Codex

Codex can use the installed skill in two ways.

Explicit skill trigger:

```
> $agents-md-polish audit AGENTS.md and summarize the risks
> $agents-md-polish polish this repo's AGENTS.md, then run the audit again
> $agents-md-polish create a starter AGENTS.md for this project
```

Use `$agents-md-polish` when the request is short or ambiguous and you want
Codex to load this exact skill instead of treating the message as a generic
editing task.

Natural-language trigger:

```
> polish my AGENTS.md
> audit our agent guidance and propose edits before changing files
> make CLAUDE.md shorter and bridge it to AGENTS.md if they overlap
```

Natural language works well when the intent is already clear from the words
you use. The explicit trigger is safer for docs, demos, and repeatable team
workflows.

## Usage examples

Install only the Codex skill, which enables `$agents-md-polish`:

```bash
npx agents-md-polish init --tools codex --delivery skills --yes
```

Install Claude Code command + skill, and Codex skill, in one pass:

```bash
npx agents-md-polish init --tools claude,codex --create-agents --bridge --yes
```

Preview what would be installed:

```bash
agents-md-polish init --tools claude,codex --create-agents --bridge --dry-run
```

Audit an existing guidance file:

```bash
agents-md-polish audit AGENTS.md
```

Get machine-readable audit output for CI or a custom script:

```bash
agents-md-polish audit AGENTS.md --json
```

Inspect what this project already has installed:

```bash
agents-md-polish doctor
```

## Choosing an entry point

| Entry point | Best for | Example |
|---|---|---|
| CLI `audit` | Deterministic checks in scripts or CI | `agents-md-polish audit AGENTS.md` |
| CLI `init` | Installing skills, commands, starter files | `agents-md-polish init --tools codex --yes` |
| Claude slash command | Interactive Claude Code cleanup | `/agents-md-polish polish` |
| Claude natural language | Normal Claude Code sessions where intent is clear | `polish my AGENTS.md` |
| Codex `$agents-md-polish` | Forcing this exact skill to load | `$agents-md-polish audit AGENTS.md` |
| Codex natural language | Normal Codex sessions where intent is clear | `polish my AGENTS.md` |

The CLI reports issues; the skill turns those issues into an agent workflow:
discover files, audit them, explain the "why", propose diffs, and apply the
changes you accept.

## Commands

```
agents-md-polish init      Install skill + slash command into a project
agents-md-polish audit     Lint an AGENTS.md / CLAUDE.md file
agents-md-polish doctor    Report installed assets in this project
agents-md-polish version
agents-md-polish help
```

Run `agents-md-polish <command> --help` for the full flag list.

## Generated paths

| Tool | Path |
|---|---|
| Claude Code (skill) | `.claude/skills/agents-md-polish/SKILL.md` |
| Claude Code (command) | `.claude/commands/agents-md-polish.md` |
| OpenAI Codex (skill) | `.agents/skills/agents-md-polish/SKILL.md` |
| Project guidance | `AGENTS.md`, `CLAUDE.md` (with `--create-agents`, `--bridge`) |
| Config | `.agents-md-polish/config.json` |

`.agents/skills/` is the convention this project uses for Codex skill
installation. v0.1 ships install support for **Claude Code and Codex only**,
and project guidance file support is limited to **`AGENTS.md` and
`CLAUDE.md`**.

## Audit rules (v0.1)

Every threshold is backed either by Anthropic's published guidance or by a
sample of 15 well-regarded open-source AGENTS.md files. Run with `--json`
for machine-readable output.

| Rule | Severity | Threshold | Source |
|---|---|---|---|
| `ROOT_LINE_COUNT` | warn / error | >200 / >500 | Anthropic + p90 sample |
| `ROOT_BYTE_SIZE` | warn / error | >12 KB / >25 KB | p75 sample + Anthropic MEMORY.md cutoff |
| `NESTED_SPLIT_SUGGEST` | info | >400 lines or >20 KB | p90 sample |
| `SECTION_COUNT_H1_H2` | warn / error | >17 / >30 | p75 / p90 sample |
| `MAX_BULLETS_PER_SECTION` | warn / error | >18 / >40 | p75 / p90 sample |
| `INLINE_CODE_BLOCK_LINES` | warn / error | >15 / >30 | p75 sample |
| `CAPS_IMPERATIVE_COUNT` | info | >5 | sample max=4 |
| `CAPS_IMPERATIVE_RATIO` | warn | >10% of bullets | HumanLayer |
| `PROCEDURAL_SECTION_BLOAT` | warn | >18-line runbook-like H2 section | OpenAI + Anthropic layering docs |
| `REFERENCE_INVENTORY_BLOAT` | warn | >8 links in >15-line H2 section | OpenAI skills progressive disclosure |
| `SIMILAR_SECTION_CONTENT` | warn | bigram Jaccard >0.5 | minimal-requirements research |
| `BROKEN_FILE_REFERENCE` | error | unresolved `@import` or `[](path)` | always |
| `LINT_RULES_DETECTED` | warn | style/format rules in AGENTS.md | HumanLayer |
| `VAGUE_DIRECTIVE` | warn | "write clean code" etc. | blakecrosley |
| `AGENTS_CLAUDE_DUPLICATION` | warn | Jaccard >0.5 → suggest bridge | Anthropic |

Audit exit codes: `0` ok, `1` errors, `2` missing/unreadable file.

## Layered model: AGENTS.md vs Skills vs References vs Hooks vs MCP

```
AGENTS.md / CLAUDE.md  →  route map, invariants, commands, validation
Skills                 →  repeatable workflows loaded on demand
References             →  long docs (architecture, API specs) loaded by skill
Hooks / pre-commit     →  deterministic checks (lint, format, type)
MCP servers / CLIs     →  live external systems (GitHub, DBs, monitoring)
```

If a piece of guidance fits one of the lower layers, **don't put it in
AGENTS.md**. The most common bloat sources are style rules (belongs in
ESLint/Ruff/Prettier) and architecture overviews (belongs in `docs/`).

## Development

```bash
git clone https://github.com/legendtkl/agents-md-polish
cd agents-md-polish
npm test
npm run self-audit         # lints this repo's own AGENTS.md
node bin/agents-md-polish.js init --tools claude,codex --project-dir /tmp/test --yes
```

## Roadmap

v0.1 (current):

- Claude Code + Codex install
- 15 audit checks
- AGENTS.md / CLAUDE.md generation

v0.2 (planned):

- Additional tool adapters, evaluated separately from guidance-file support
- `--scope user` for global-scope installs
- `agents-md-polish update` (smart-diff vs. just-rerun-init)
- `--delivery plugin` (Claude + Codex marketplace scaffolding)

## License

MIT
