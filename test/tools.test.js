import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOOLS, TOOL_NAMES, normalizeTools } from '../lib/tools.js';

test('TOOLS exposes claude and codex only in v0.1', () => {
  assert.deepEqual(TOOL_NAMES.sort(), ['claude', 'codex']);
});

test('claude paths land in .claude/', () => {
  const root = '/tmp/x';
  assert.equal(TOOLS.claude.skillDir(root), '/tmp/x/.claude/skills/agents-md-polish');
  assert.equal(TOOLS.claude.commandPath(root), '/tmp/x/.claude/commands/agents-md-polish.md');
  assert.equal(TOOLS.claude.supportsCommand, true);
});

test('codex paths land in .agents/ (cross-tool convention)', () => {
  const root = '/tmp/x';
  assert.equal(TOOLS.codex.skillDir(root), '/tmp/x/.agents/skills/agents-md-polish');
  assert.equal(TOOLS.codex.commandPath, null);
  assert.equal(TOOLS.codex.supportsCommand, false);
});

test('normalizeTools accepts comma string', () => {
  const r = normalizeTools('claude,codex');
  assert.deepEqual(r.map((t) => t.name), ['claude', 'codex']);
});

test('normalizeTools accepts array', () => {
  const r = normalizeTools(['codex']);
  assert.deepEqual(r.map((t) => t.name), ['codex']);
});

test('normalizeTools expands "all"', () => {
  const r = normalizeTools('all');
  assert.deepEqual(r.map((t) => t.name).sort(), ['claude', 'codex']);
});

test('normalizeTools dedupes', () => {
  const r = normalizeTools('claude,claude,codex');
  assert.deepEqual(r.map((t) => t.name), ['claude', 'codex']);
});

test('normalizeTools rejects unknown tool', () => {
  assert.throws(() => normalizeTools('cursor'), /Unknown tool/);
});

test('normalizeTools rejects empty input', () => {
  assert.throws(() => normalizeTools(''), /No tools specified/);
});
