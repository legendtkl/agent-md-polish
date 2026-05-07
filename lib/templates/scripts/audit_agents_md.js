#!/usr/bin/env node
// generated-by: agents-md-polish@{{version}}
//
// Deterministic checks for AGENTS.md / CLAUDE.md files. The full rule set
// is filled in by milestone M4. For now this is a stub that reports file
// existence and line count.

import { readFile, stat } from 'node:fs/promises';
import { argv, exit, stdout, stderr } from 'node:process';

async function main() {
  const file = argv[2];
  if (!file) {
    stderr.write('Usage: audit_agents_md.js <file> [--json]\n');
    exit(2);
  }
  let content;
  try {
    content = await readFile(file, 'utf8');
  } catch {
    stderr.write(`File not found: ${file}\n`);
    exit(2);
  }
  const lines = content.split('\n').length;
  const bytes = (await stat(file)).size;
  const json = argv.includes('--json');
  if (json) {
    stdout.write(JSON.stringify({ file, lines, bytes }, null, 2) + '\n');
  } else {
    stdout.write(`File: ${file}\nLines: ${lines}\nBytes: ${bytes}\n`);
  }
  exit(0);
}

main().catch((err) => {
  stderr.write(`${err?.message ?? err}\n`);
  exit(2);
});
