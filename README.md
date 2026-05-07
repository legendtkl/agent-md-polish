# agents-md-polish

Audit and polish `AGENTS.md` / `CLAUDE.md` guidance files for code agents
(Claude Code, OpenAI Codex).

> Status: **0.1.0 — early development.** Full docs land in M6.

## Install

```bash
npm install -g agents-md-polish
```

## Use

```bash
cd your-project
agents-md-polish init --tools claude,codex --yes
```

Then inside Claude Code or Codex:

```
/agents-md-polish
```

The skill audits your `AGENTS.md` / `CLAUDE.md`, points out issues, and
helps you fix them.

## Commands

```
agents-md-polish init      Install skill + slash command into this project
agents-md-polish audit     Run lint rules against an AGENTS.md / CLAUDE.md
agents-md-polish doctor    Report installed assets in this project
agents-md-polish version
agents-md-polish help
```

See `agents-md-polish <command> --help` for options.

## License

MIT
