import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { run as runInit } from '../lib/init.js';
import { makeTmpRepo } from './_helpers.js';

const silent = (fn) => async () => {
  const origOut = process.stdout.write.bind(process.stdout);
  const origErr = process.stderr.write.bind(process.stderr);
  process.stdout.write = () => true;
  process.stderr.write = () => true;
  try {
    return await fn();
  } finally {
    process.stdout.write = origOut;
    process.stderr.write = origErr;
  }
};

async function exists(p) {
  try { await stat(p); return true; } catch { return false; }
}

test('init writes claude skill + command + codex skill in delivery=both', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const code = await runInit(['--tools', 'claude,codex', '--project-dir', dir, '--yes']);
    assert.equal(code, 0);
    assert.equal(await exists(join(dir, '.claude/skills/agents-md-polish/SKILL.md')), true);
    assert.equal(await exists(join(dir, '.claude/commands/agents-md-polish.md')), true);
    assert.equal(await exists(join(dir, '.agents/skills/agents-md-polish/SKILL.md')), true);
    assert.equal(await exists(join(dir, '.agents-md-polish/config.json')), true);
  } finally { await cleanup(); }
}));

test('init delivery=skills skips command files', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    await runInit(['--tools', 'claude', '--delivery', 'skills', '--project-dir', dir, '--yes']);
    assert.equal(await exists(join(dir, '.claude/skills/agents-md-polish/SKILL.md')), true);
    assert.equal(await exists(join(dir, '.claude/commands/agents-md-polish.md')), false);
  } finally { await cleanup(); }
}));

test('init substitutes {{version}} in templates', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    await runInit(['--tools', 'claude', '--delivery', 'skills', '--project-dir', dir, '--yes']);
    const skill = await readFile(join(dir, '.claude/skills/agents-md-polish/SKILL.md'), 'utf8');
    assert.match(skill, /generated-by: agents-md-polish@\d+\.\d+\.\d+/);
    assert.doesNotMatch(skill, /\{\{version\}\}/);
  } finally { await cleanup(); }
}));

test('init writes config with tools and delivery', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    await runInit(['--tools', 'claude,codex', '--delivery', 'both', '--project-dir', dir, '--yes']);
    const cfg = JSON.parse(await readFile(join(dir, '.agents-md-polish/config.json'), 'utf8'));
    assert.equal(cfg.name, 'agents-md-polish');
    assert.deepEqual(cfg.tools, ['claude', 'codex']);
    assert.equal(cfg.delivery, 'both');
    assert.equal(cfg.scope, 'project');
    assert.ok(cfg.version);
  } finally { await cleanup(); }
}));

test('init --create-agents writes starter AGENTS.md when missing', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    await runInit(['--tools', 'claude', '--create-agents', '--project-dir', dir, '--yes']);
    const agents = await readFile(join(dir, 'AGENTS.md'), 'utf8');
    assert.match(agents, /^# AGENTS\.md$/m);
    assert.match(agents, /## Invariants/);
    assert.match(agents, /## Verification matrix/);
    assert.match(agents, /Run `\/agents-md-polish` in Claude Code or `\$agents-md-polish` in Codex/);
  } finally { await cleanup(); }
}));

test('init --bridge writes CLAUDE.md as @AGENTS.md import', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    await runInit(['--tools', 'claude', '--bridge', '--project-dir', dir, '--yes']);
    const claude = await readFile(join(dir, 'CLAUDE.md'), 'utf8');
    assert.match(claude, /^@AGENTS\.md$/m);
  } finally { await cleanup(); }
}));

test('init does not overwrite user-edited AGENTS.md without --force', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    await writeFile(join(dir, 'AGENTS.md'), 'my custom content', 'utf8');
    await runInit(['--tools', 'claude', '--create-agents', '--project-dir', dir, '--yes']);
    const agents = await readFile(join(dir, 'AGENTS.md'), 'utf8');
    assert.equal(agents, 'my custom content');
  } finally { await cleanup(); }
}));

test('init --force overwrites user file', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    await writeFile(join(dir, 'AGENTS.md'), 'my custom content', 'utf8');
    await runInit(['--tools', 'claude', '--create-agents', '--force', '--project-dir', dir, '--yes']);
    const agents = await readFile(join(dir, 'AGENTS.md'), 'utf8');
    assert.match(agents, /## Invariants/);
  } finally { await cleanup(); }
}));

test('init does not overwrite user-edited skill (marker stripped)', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    await runInit(['--tools', 'claude', '--delivery', 'skills', '--project-dir', dir, '--yes']);
    const skillPath = join(dir, '.claude/skills/agents-md-polish/SKILL.md');
    await writeFile(skillPath, '# user-modified, no marker', 'utf8');
    await runInit(['--tools', 'claude', '--delivery', 'skills', '--project-dir', dir, '--yes']);
    const after = await readFile(skillPath, 'utf8');
    assert.equal(after, '# user-modified, no marker');
  } finally { await cleanup(); }
}));

test('init --dry-run writes nothing', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    await runInit(['--tools', 'claude', '--project-dir', dir, '--dry-run', '--yes']);
    assert.equal(await exists(join(dir, '.claude/skills/agents-md-polish/SKILL.md')), false);
    assert.equal(await exists(join(dir, '.agents-md-polish/config.json')), false);
  } finally { await cleanup(); }
}));

test('init rejects unknown tool', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const code = await runInit(['--tools', 'cursor', '--project-dir', dir, '--yes']);
    assert.equal(code, 1);
  } finally { await cleanup(); }
}));

test('init rejects unknown delivery', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const code = await runInit(['--tools', 'claude', '--delivery', 'bogus', '--project-dir', dir, '--yes']);
    assert.equal(code, 1);
  } finally { await cleanup(); }
}));

test('init requires --tools', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const code = await runInit(['--project-dir', dir, '--yes']);
    assert.equal(code, 1);
  } finally { await cleanup(); }
}));
