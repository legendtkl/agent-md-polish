#!/usr/bin/env node
// generated-by: agents-md-polish@{{version}}
//
// Bundled audit helper. Prefers `npx agents-md-polish audit <file>` for the
// full rule set; falls back to a minimal line/byte report when the CLI is
// not on PATH. Use --json for machine-readable output.

import { spawn } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { argv, exit, stdout, stderr } from 'node:process';

async function main() {
  const file = argv[2];
  if (!file || file === '--help' || file === '-h') {
    stderr.write('Usage: audit_agents_md.mjs <file> [--json]\n');
    exit(file ? 0 : 2);
  }
  const json = argv.includes('--json');

  // Prefer the full CLI when available
  const code = await tryCli(file, json);
  if (code !== null) exit(code);

  // Fallback: minimal stat-based report
  let content;
  try {
    content = await readFile(file, 'utf8');
  } catch {
    stderr.write(`File not found: ${file}\n`);
    exit(2);
  }
  const lines = content.split('\n').length;
  const bytes = (await stat(file)).size;
  if (json) {
    stdout.write(
      JSON.stringify(
        {
          file,
          lineCount: lines,
          byteSize: bytes,
          issues: [],
          note: 'fallback: full audit unavailable (install agents-md-polish for the complete rule set)',
        },
        null,
        2,
      ) + '\n',
    );
  } else {
    stdout.write(
      `audit fallback (install agents-md-polish for full rules):\n  ${file}\n  ${lines} lines, ${bytes} bytes\n`,
    );
  }
  exit(0);
}

function tryCli(file, json) {
  return new Promise((resolve) => {
    const args = ['agents-md-polish', 'audit', file];
    if (json) args.push('--json');
    const child = spawn('npx', ['--no-install', ...args], { stdio: 'inherit' });
    child.on('error', () => resolve(null));
    child.on('exit', (code) => resolve(code ?? null));
  });
}

main().catch((err) => {
  stderr.write(`${err?.message ?? err}\n`);
  exit(2);
});
