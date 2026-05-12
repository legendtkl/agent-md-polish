import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { audit } from '../lib/audit.js';
import { makeTmpRepo } from './_helpers.js';

async function writeFixture(dir, name, content) {
  const p = join(dir, name);
  await writeFile(p, content, 'utf8');
  return p;
}

function ruleSet(report) {
  return new Set(report.issues.map((i) => i.rule));
}

test('audit returns no issues on a small healthy file', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md\n\n## Commands\n- Test: \`npm test\`\n`);
    const r = await audit(p);
    assert.equal(r.issues.length, 0);
  } finally { await cleanup(); }
});

test('audit fires ROOT_LINE_COUNT on >200 lines', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const body = ['# AGENTS.md', '', '## Notes'].concat(Array.from({ length: 250 }, (_, i) => `line ${i}`)).join('\n');
    const p = await writeFixture(dir, 'AGENTS.md', body);
    const r = await audit(p);
    assert.ok(ruleSet(r).has('ROOT_LINE_COUNT'));
  } finally { await cleanup(); }
});

test('audit fires ROOT_LINE_COUNT as error on >500 lines', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const body = Array.from({ length: 600 }, (_, i) => `line ${i}`).join('\n');
    const p = await writeFixture(dir, 'AGENTS.md', body);
    const r = await audit(p);
    const issue = r.issues.find((i) => i.rule === 'ROOT_LINE_COUNT');
    assert.equal(issue?.severity, 'error');
  } finally { await cleanup(); }
});

test('audit fires SECTION_COUNT_H1_H2 on >17 sections', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const sections = Array.from({ length: 20 }, (_, i) => `## Section ${i}\nbody`).join('\n\n');
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md\n${sections}`);
    const r = await audit(p);
    assert.ok(ruleSet(r).has('SECTION_COUNT_H1_H2'));
  } finally { await cleanup(); }
});

test('audit fires MAX_BULLETS_PER_SECTION on >18 bullets in one section', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const bullets = Array.from({ length: 25 }, (_, i) => `- bullet ${i}`).join('\n');
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md\n## Big\n${bullets}\n`);
    const r = await audit(p);
    assert.ok(ruleSet(r).has('MAX_BULLETS_PER_SECTION'));
  } finally { await cleanup(); }
});

test('audit fires INLINE_CODE_BLOCK_LINES on >15-line block', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const inner = Array.from({ length: 20 }, () => 'foo').join('\n');
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md\n\n\`\`\`\n${inner}\n\`\`\`\n`);
    const r = await audit(p);
    assert.ok(ruleSet(r).has('INLINE_CODE_BLOCK_LINES'));
  } finally { await cleanup(); }
});

test('audit fires LINT_RULES_DETECTED on style/format rules', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md\n## Style\n- Use 2 spaces for indentation.\n- Prefer single quotes.\n`);
    const r = await audit(p);
    assert.ok(ruleSet(r).has('LINT_RULES_DETECTED'));
  } finally { await cleanup(); }
});

test('audit fires VAGUE_DIRECTIVE on "write clean code"', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md\n## Rules\n- Write clean code and follow best practices.\n`);
    const r = await audit(p);
    assert.ok(ruleSet(r).has('VAGUE_DIRECTIVE'));
  } finally { await cleanup(); }
});

test('audit fires CAPS_IMPERATIVE_COUNT on heavy MUST/ALWAYS', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const lines = Array.from({ length: 10 }, (_, i) => `- MUST ALWAYS NEVER do ${i}`).join('\n');
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md\n## Rules\n${lines}\n`);
    const r = await audit(p);
    assert.ok(ruleSet(r).has('CAPS_IMPERATIVE_COUNT'));
  } finally { await cleanup(); }
});

test('audit fires CAPS_IMPERATIVE_RATIO when caps dominate bullets', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md\n## Rules\n- MUST do this\n- Keep context small\n`);
    const r = await audit(p);
    const issue = r.issues.find((i) => i.rule === 'CAPS_IMPERATIVE_RATIO');
    assert.equal(issue?.severity, 'warn');
  } finally { await cleanup(); }
});

test('audit fires NESTED_SPLIT_SUGGEST when byte threshold is exceeded', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const body = `# AGENTS.md\n\n## Notes\n${'a'.repeat(21 * 1024)}`;
    const p = await writeFixture(dir, 'AGENTS.md', body);
    const r = await audit(p);
    const issue = r.issues.find((i) => i.rule === 'NESTED_SPLIT_SUGGEST');
    assert.equal(issue?.severity, 'info');
  } finally { await cleanup(); }
});

test('audit fires PROCEDURAL_SECTION_BLOAT on long runbook sections', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const steps = Array.from({ length: 20 }, (_, i) => `step-${i}`).join('\n');
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md\n## Local deploy\n\n\`\`\`bash\n${steps}\n\`\`\`\n`);
    const r = await audit(p);
    const issue = r.issues.find((i) => i.rule === 'PROCEDURAL_SECTION_BLOAT');
    assert.equal(issue?.severity, 'warn');
  } finally { await cleanup(); }
});

test('audit fires REFERENCE_INVENTORY_BLOAT on long link catalogs', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    for (let i = 0; i < 9; i++) await writeFixture(dir, `doc-${i}.md`, 'ok');
    const links = Array.from({ length: 16 }, (_, i) => `- Topic ${i}: [doc-${i % 9}](doc-${i % 9}.md)`).join('\n');
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md\n## Documentation catalog\n\n${links}\n\nUse these docs when relevant.\n`);
    const r = await audit(p);
    const issue = r.issues.find((i) => i.rule === 'REFERENCE_INVENTORY_BLOAT');
    assert.equal(issue?.severity, 'warn');
  } finally { await cleanup(); }
});

test('audit fires SIMILAR_SECTION_CONTENT on duplicated guidance sections', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md
## Read order
- Frontend tasks: read \`web/AGENTS.md\` first.
- Backend tasks: read \`api/AGENTS.md\` first.
- Full-stack tasks: read \`docs/integration.md\` and \`docs/strategy.md\`.

## Required startup actions
- For frontend work, read \`web/AGENTS.md\` first.
- For backend work, read \`api/AGENTS.md\` first.
- For full-stack work, read \`docs/integration.md\` and \`docs/strategy.md\`.
`);
    const r = await audit(p);
    const issue = r.issues.find((i) => i.rule === 'SIMILAR_SECTION_CONTENT');
    assert.equal(issue?.severity, 'warn');
  } finally { await cleanup(); }
});

test('audit fires BROKEN_FILE_REFERENCE on missing markdown link', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md\n[link](does-not-exist.md)\n`);
    const r = await audit(p);
    const issue = r.issues.find((i) => i.rule === 'BROKEN_FILE_REFERENCE');
    assert.equal(issue?.severity, 'error');
  } finally { await cleanup(); }
});

test('audit ignores external URLs', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md\n[link](https://example.com)\n`);
    const r = await audit(p);
    assert.equal(r.issues.length, 0);
  } finally { await cleanup(); }
});

test('audit accepts existing referenced file', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    await writeFixture(dir, 'docs.md', 'hi');
    const p = await writeFixture(dir, 'AGENTS.md', `# AGENTS.md\n[link](docs.md)\n`);
    const r = await audit(p);
    assert.ok(!ruleSet(r).has('BROKEN_FILE_REFERENCE'));
  } finally { await cleanup(); }
});

test('audit fires AGENTS_CLAUDE_DUPLICATION on identical files', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const body = `# Project\n## Commands\n- Test: npm test\n- Build: npm run build\n## Conventions\n- TypeScript strict mode\n`;
    const a = await writeFixture(dir, 'AGENTS.md', body);
    await writeFixture(dir, 'CLAUDE.md', body);
    const r = await audit(a);
    assert.ok(ruleSet(r).has('AGENTS_CLAUDE_DUPLICATION'));
  } finally { await cleanup(); }
});

test('audit does not fire AGENTS_CLAUDE_DUPLICATION when CLAUDE.md is a bridge', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const a = await writeFixture(dir, 'AGENTS.md', `# Project\n## Commands\n- Test: npm test\n`);
    await writeFixture(dir, 'CLAUDE.md', `@AGENTS.md\n`);
    const r = await audit(a);
    assert.ok(!ruleSet(r).has('AGENTS_CLAUDE_DUPLICATION'));
  } finally { await cleanup(); }
});

test('audit returns sorted issues (errors first)', async () => {
  const { dir, cleanup } = await makeTmpRepo();
  try {
    const lines = ['# AGENTS.md'];
    lines.push('[broken](nope.md)');
    for (let i = 0; i < 10; i++) lines.push(`- MUST ALWAYS NEVER ${i}`);
    const p = await writeFixture(dir, 'AGENTS.md', lines.join('\n'));
    const r = await audit(p);
    if (r.issues.length >= 2) {
      const sevOrder = { error: 0, warn: 1, info: 2 };
      for (let i = 1; i < r.issues.length; i++) {
        assert.ok(sevOrder[r.issues[i - 1].severity] <= sevOrder[r.issues[i].severity]);
      }
    }
  } finally { await cleanup(); }
});

test('audit throws on missing file', async () => {
  await assert.rejects(audit('/nonexistent/path/AGENTS.md'), /ENOENT/);
});
