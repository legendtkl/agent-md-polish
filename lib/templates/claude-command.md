---
description: Audit and polish AGENTS.md / CLAUDE.md guidance for this project
argument-hint: "[audit|polish|create]"
---

<!-- generated-by: agents-md-polish@{{version}} -->

Run the `agents-md-polish` skill on this project.

Default action: **polish** the existing AGENTS.md and CLAUDE.md (and any
nested ones). If neither exists, offer to **create** a starter AGENTS.md
based on a brief repo scan.

The skill will:
1. Discover guidance files
2. Audit them against documented thresholds
3. Diagnose issues with cited reasons
4. Propose specific edits as diffs
5. Apply only what you confirm

User intent (optional): $ARGUMENTS
