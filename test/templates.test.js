import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TEMPLATES = join(__dirname, '..', 'lib', 'templates');

test('skill template root contains only supported entries', async () => {
  const allowed = new Set(['SKILL.md', 'assets', 'references', 'scripts']);
  const entries = await readdir(TEMPLATES);
  assert.deepEqual(entries.filter((entry) => !allowed.has(entry)), []);
});

test('long reference templates include a table of contents', async () => {
  const references = join(TEMPLATES, 'references');
  const entries = await readdir(references);
  for (const entry of entries) {
    const content = await readFile(join(references, entry), 'utf8');
    if (content.split('\n').length <= 100) continue;
    assert.match(content, /^## Table of Contents$/m, `${entry} is missing a TOC`);
  }
});

test('reference templates are mentioned from SKILL.md', async () => {
  const skill = await readFile(join(TEMPLATES, 'SKILL.md'), 'utf8');
  const references = join(TEMPLATES, 'references');
  const entries = await readdir(references);
  for (const entry of entries) {
    const ref = relative(TEMPLATES, join(references, entry));
    assert.match(skill, new RegExp(ref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `${ref} is not referenced`);
  }
});
