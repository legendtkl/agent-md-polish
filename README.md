# agent-md-polish

`agent-md-polish` is an npm CLI package and multi-agent installer that creates, audits, and maintains concise `AGENTS.md` and `CLAUDE.md` guidance.

## Why short and executable AGENTS.md
Keep root guidance compact, project-specific, and testable. Move long workflows into Skills and references.

## Architecture model

AGENTS.md / CLAUDE.md
      |
      +-- project route map
      +-- commands
      +-- boundaries
      +-- validation

Skills
      +-- repeatable workflows

References
      +-- long docs loaded on demand

Hooks / scripts
      +-- deterministic checks

MCP / CLIs
      +-- live external systems

## Install

```bash
npm install -g agent-md-polish
```

## Commands
- `agent-md-polish init`
- `agent-md-polish audit AGENTS.md`
- `agent-md-polish doctor`
- `agent-md-polish update`
- `agent-md-polish version`

## Examples
```bash
agent-md-polish init --tools claude,codex --scope project --delivery both --create-agents --bridge --yes
agent-md-polish init --tools all --scope project --delivery skills --yes
agent-md-polish init --tools claude,codex --scope user --delivery skills --yes
agent-md-polish init --tools claude,codex --scope project --delivery plugin --yes
```

## Development
```bash
npm install
npm run lint
npm test
npm run test:e2e
```
