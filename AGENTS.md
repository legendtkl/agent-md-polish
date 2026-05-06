# AGENTS.md

## Project map
- `bin/agent-md-polish.js`: CLI entrypoint.
- `lib/agent-md-polish.js`: core logic.
- `skills/agent-md-polish/`: reusable skill + references/scripts.
- `test/`: unit tests.
- `scripts/e2e.sh`: end-to-end validation.

## Commands
- Install: `npm install`
- Lint: `npm run lint`
- Test: `npm test`
- Build/pack: `npm pack`

## Testing instructions
Run unit and e2e tests before release.

## Code style
Use Node built-ins, avoid heavy dependencies, and keep CLI thin.

## Boundaries
Do not add secrets or generated artifacts to tracked files.

## Done definition
Required checks pass, docs updated, and working tree clean.
