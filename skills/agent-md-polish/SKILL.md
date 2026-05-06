# agent-md-polish

## Purpose
Create, audit, and polish `AGENTS.md` and `CLAUDE.md` guidance for multi-agent repositories.

## Workflow
1. Inspect repository structure and commands.
2. Draft concise AGENTS.md route map, commands, boundaries, and done definition.
3. Audit AGENTS.md for vague language, missing commands, invalid references, and excessive size.
4. If CLAUDE.md is bulky, move shared guidance to AGENTS.md and keep `CLAUDE.md` as bridge.
5. Split large instructions into references, skills, scripts/hooks, or tool docs.
6. Add nested AGENTS.md files for monorepo subtrees where rules diverge.

## Philosophy
- AGENTS.md / CLAUDE.md: route map, constraints, commands, validation entrypoints.
- Skills: repeatable workflows and checklists loaded on demand.
- References: long-form docs and architecture details.
- Hooks/scripts: deterministic checks.
- MCP/external tools: live systems.

## Guardrails
Avoid secrets, huge architecture dumps, generated files, and vague untestable rules.
Keep AGENTS.md short, accurate, executable, and project-specific.
