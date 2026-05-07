# AGENTS.md

<!-- generated-by: agents-md-polish@{{version}} -->
<!--
Starter template. Edit freely — agents-md-polish will not overwrite without --force.
Target length: under 200 lines (Anthropic recommendation; longer reduces adherence).
Run `/agents-md-polish` in Claude Code or `$agents-md-polish` in Codex to audit and improve this file.
-->

## Invariants

> 1-3 hard-stop rules the agent must never violate. Keep this list short —
> when every rule is "important," none of them are. Pair each with a one-line
> rationale so the agent (and future-you) understand the constraint.

- TODO: e.g. "Never modify files in `vendor/` or `dist/` — they are generated."

## Project map

> Where the important code lives. Use `path:line` pointers when the entry
> point is non-obvious. Update this section in the same PR that renames or
> moves any referenced file.

- TODO: Backend entry point: `src/server/index.ts:1`
- TODO: Build config: `package.json:1`
- TODO: ...

## Commands

> Point at scripts in `package.json` / `Makefile` / `pyproject.toml` rather
> than spelling out every command. Distinguish fast checks (run on every
> change) from comprehensive ones (run before merge).

- Install: `TODO`
- Lint:    `TODO`
- Test:    `TODO`
- Build:   `TODO`

## Verification matrix

> Map the kind of change to the checks that must pass. Lets the agent pick
> the right verification step without re-reading the full doc.

| Change scope | Required checks |
|---|---|
| Source code  | `TODO: lint && test` |
| Schema       | `TODO: db:check` |
| Docs only    | `TODO: spell-check` |

## Done definition

- [ ] Required checks from the verification matrix passed
- [ ] User-facing behavior is documented
- [ ] Working tree is clean unless the task says otherwise

<!--
What does NOT belong here:
- Style / lint rules (let prettier / ruff / eslint enforce these)
- Long architecture docs (move to docs/ and reference by path)
- API specs (link to OpenAPI / source of truth)
- Secrets or env values (reference by name only)
- Personal preferences (those go in your global ~/.claude/CLAUDE.md)

Anti-pattern check: if removing a line would not cause an agent to make a
mistake, delete it.
-->
