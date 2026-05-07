import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import { makeTmpRepo } from './_helpers.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLI = resolve(__dirname, '..', 'bin', 'agents-md-polish.js');

function runCli(args, opts = {}) {
  return new Promise((resolveP, rejectP) => {
    const child = spawn(process.execPath, [CLI, ...args], {
      cwd: opts.cwd ?? process.cwd(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('error', rejectP);
    child.on('close', (code) => resolveP({ code, stdout, stderr }));
  });
}

async function exists(p) {
  try { await stat(p); return true; } catch { return false; }
}

test('e2e: version, init, doctor, audit happy path', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    // version
    const v = await runCli(['version']);
    assert.equal(v.code, 0);
    assert.match(v.stdout, /^agents-md-polish \d+\.\d+\.\d+\n$/);

    // help
    const h = await runCli(['help']);
    assert.equal(h.code, 0);
    assert.match(h.stdout, /agents-md-polish/);

    // init
    const init = await runCli([
      'init',
      '--tools', 'claude,codex',
      '--delivery', 'both',
      '--create-agents',
      '--bridge',
      '--project-dir', dir,
      '--yes',
    ]);
    assert.equal(init.code, 0, `init failed: ${init.stderr}`);
    assert.equal(await exists(join(dir, 'AGENTS.md')), true);
    assert.equal(await exists(join(dir, 'CLAUDE.md')), true);
    assert.equal(await exists(join(dir, '.claude/skills/agents-md-polish/SKILL.md')), true);
    assert.equal(await exists(join(dir, '.claude/commands/agents-md-polish.md')), true);
    assert.equal(await exists(join(dir, '.agents/skills/agents-md-polish/SKILL.md')), true);
    assert.equal(await exists(join(dir, '.agents-md-polish/config.json')), true);

    // doctor
    const doc = await runCli(['doctor', '--project-dir', dir]);
    assert.equal(doc.code, 0);
    assert.match(doc.stdout, /AGENTS\.md/);
    assert.match(doc.stdout, /bridge to AGENTS\.md/);
    assert.match(doc.stdout, /\[claude\/skill\]/);
    assert.match(doc.stdout, /\[codex\/skill\]/);

    // audit AGENTS.md (the starter, should be clean)
    const aud = await runCli(['audit', join(dir, 'AGENTS.md')]);
    assert.equal(aud.code, 0, `audit failed: ${aud.stdout}\n${aud.stderr}`);

    // audit --json on a fresh problematic file
    const bad = join(dir, 'BAD.md');
    const lines = ['# AGENTS.md'];
    lines.push('[broken](does-not-exist.md)');
    for (let i = 0; i < 30; i++) lines.push(`- MUST ALWAYS NEVER thing ${i}`);
    await import('node:fs').then(({ writeFileSync }) => writeFileSync(bad, lines.join('\n')));
    const audBad = await runCli(['audit', bad, '--json']);
    assert.equal(audBad.code, 1);
    const parsed = JSON.parse(audBad.stdout);
    const rules = new Set(parsed.issues.map((i) => i.rule));
    assert.ok(rules.has('BROKEN_FILE_REFERENCE'));
  } finally { await cleanup(); }
});

test('e2e: unknown command returns nonzero', async () => {
  const r = await runCli(['bogus']);
  assert.equal(r.code, 1);
});

test('e2e: missing audit file returns 2', async () => {
  const r = await runCli(['audit', '/no/such/file.md']);
  assert.equal(r.code, 2);
});
