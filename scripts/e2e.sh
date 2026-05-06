#!/usr/bin/env bash
set -euo pipefail
npm pack >/dev/null
TGZ=$(ls -1 agent-md-polish-*.tgz | head -n1)
TMP_PREFIX=$(mktemp -d)
npm install -g --prefix "$TMP_PREFIX" "./$TGZ" >/dev/null
PATH="$TMP_PREFIX/bin:$PATH" agent-md-polish version >/dev/null
TMP_REPO=$(mktemp -d)
cd "$TMP_REPO"
git init >/dev/null
PATH="$TMP_PREFIX/bin:$PATH" agent-md-polish init --tools claude,codex --scope project --delivery both --create-agents --bridge --yes >/dev/null
test -f AGENTS.md && test -f CLAUDE.md && test -f .agent-md-polish/config.json && test -f .claude/skills/agent-md-polish/SKILL.md && test -f .claude/commands/agent-md-polish/author.md && test -f .agents/skills/agent-md-polish/SKILL.md
PATH="$TMP_PREFIX/bin:$PATH" agent-md-polish doctor >/dev/null
PATH="$TMP_PREFIX/bin:$PATH" agent-md-polish audit AGENTS.md >/dev/null
TMP_REPO_PLUGIN=$(mktemp -d)
cd "$TMP_REPO_PLUGIN"
git init >/dev/null
PATH="$TMP_PREFIX/bin:$PATH" agent-md-polish init --tools claude,codex --scope project --delivery plugin --yes >/dev/null
PATH="$TMP_PREFIX/bin:$PATH" agent-md-polish doctor --delivery plugin >/dev/null
test -f plugins/agent-md-polish/.codex-plugin/plugin.json && test -f plugins/agent-md-polish/.claude-plugin/plugin.json && test -f .agents/plugins/marketplace.json && test -f .claude-plugin/marketplace.json
