# AGENTS.md

## Invariants

- **No runtime npm dependencies.** v0.1 is built from Node built-ins only;
  adding a dep needs a separate justification PR. Why: keeps install
  footprint tiny and removes the supply-chain surface for a tool that
  writes into your `.claude/` and `.agents/` directories.
- **Audit thresholds live in `lib/audit.js` `RULES`** (not inline in rule
  functions). New rules add a key there with cited rationale.
- **Templates ship in `lib/templates/`** and are copied verbatim at install
  time, with `{{version}}` substitution. Don't add other template
  variables — keep the format trivial.

## Project map

- CLI entry: `bin/agents-md-polish.js`
- Command dispatch: `lib/cli.js`
- Install logic: `lib/init.js`
- Lint rules: `lib/audit.js`
- Asset inventory: `lib/doctor.js`
- Tool adapters (claude, codex): `lib/tools.js`
- Generated-by marker handling: `lib/marker.js`
- Skill + starter templates: `lib/templates/`
- Tests: `test/*.test.js` (zero-dep `node:test`)

## Commands

- Test: `npm test`
- Self-audit: `npm run self-audit`
- Run CLI locally: `node bin/agents-md-polish.js <args>`

## Verification matrix

| Change scope | Required checks |
|---|---|
| `lib/` or `bin/` | `npm test` |
| `lib/templates/` | `npm test && npm run self-audit` |
| Adding a tool adapter | also extend `test/tools.test.js` |
| Adding an audit rule | also extend `test/audit.test.js` and update README rule table |

## Done definition

- [ ] `npm test` passes
- [ ] `npm run self-audit` passes
- [ ] Working tree clean
- [ ] Commit message explains *why*

<!--
What does NOT belong here:
- Style/lint rules (we have no formatter; if added, it goes in pre-commit)
- Long architecture docs (this codebase is small; if it grows, add docs/)
- API specs (the CLI surface is documented in README.md)
- Personal preferences (those go in your global ~/.claude/CLAUDE.md)
-->
