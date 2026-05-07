import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { run as runInit } from '../lib/init.js';
import { inspect } from '../lib/doctor.js';
import { makeTmpRepo } from './_helpers.js';

const silent = (fn) => async () => {
  const origOut = process.stdout.write.bind(process.stdout);
  const origErr = process.stderr.write.bind(process.stderr);
  process.stdout.write = () => true;
  process.stderr.write = () => true;
  try { return await fn(); }
  finally {
    process.stdout.write = origOut;
    process.stderr.write = origErr;
  }
};

function pickCheck(report, predicate) {
  return report.checks.find(predicate);
}

test('doctor reports nothing installed in empty dir', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const r = await inspect(dir);
    const present = r.checks.filter((c) => c.status === 'present');
    assert.equal(present.length, 0);
  } finally { await cleanup(); }
});

test('doctor reports installed assets after init', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    await runInit(['--tools', 'claude,codex', '--create-agents', '--bridge', '--project-dir', dir, '--yes']);
    const r = await inspect(dir);
    assert.equal(pickCheck(r, (c) => c.kind === 'guidance' && c.name === 'AGENTS.md').status, 'present');
    assert.equal(pickCheck(r, (c) => c.kind === 'guidance' && c.name === 'CLAUDE.md').bridge, true);
    assert.equal(pickCheck(r, (c) => c.kind === 'config').status, 'present');
    assert.equal(pickCheck(r, (c) => c.kind === 'skill' && c.tool === 'claude').status, 'present');
    assert.equal(pickCheck(r, (c) => c.kind === 'skill' && c.tool === 'codex').status, 'present');
    assert.equal(pickCheck(r, (c) => c.kind === 'command' && c.tool === 'claude').status, 'present');
  } finally { await cleanup(); }
}));

test('doctor flags user-modified skill files', silent(async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    await runInit(['--tools', 'claude', '--delivery', 'skills', '--project-dir', dir, '--yes']);
    const skillPath = join(dir, '.claude/skills/agents-md-polish/SKILL.md');
    await writeFile(skillPath, '# I have rewritten this skill', 'utf8');
    const r = await inspect(dir);
    const skill = pickCheck(r, (c) => c.kind === 'skill' && c.tool === 'claude');
    assert.equal(skill.userModified, true);
    assert.equal(skill.markerVersion, null);
  } finally { await cleanup(); }
}));
