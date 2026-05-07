import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const README = resolve(__dirname, '..', 'README.md');

async function readme() {
  return readFile(README, 'utf8');
}

function indexOfOrThrow(text, needle) {
  const index = text.indexOf(needle);
  assert.notEqual(index, -1, `README should contain: ${needle}`);
  return index;
}

function indexOfAfterOrThrow(text, needle, fromIndex) {
  const index = text.indexOf(needle, fromIndex);
  assert.notEqual(index, -1, `README should contain after index ${fromIndex}: ${needle}`);
  return index;
}

test('README documents explicit agent triggers before natural-language triggers', async () => {
  const text = await readme();

  const installIntro = indexOfOrThrow(text, 'This installs the explicit agent triggers:');
  const installClaudeSlash = indexOfOrThrow(text, '- A `/agents-md-polish` slash command for Claude Code');
  const installCodexDollar = indexOfOrThrow(text, '- A `$agents-md-polish` skill command for Codex');
  const starterExplanation = indexOfOrThrow(text, 'This is a short starter guidance file with');
  const claudeHeading = indexOfOrThrow(text, '### Claude Code');
  const claudeSlash = indexOfOrThrow(text, '/agents-md-polish audit');
  const claudeNatural = indexOfOrThrow(text, '> audit CLAUDE.md and suggest a shorter version');
  const codexHeading = indexOfOrThrow(text, '### Codex');
  const codexExplicit = indexOfAfterOrThrow(text, 'Explicit skill trigger:', codexHeading);
  const codexDollar = indexOfAfterOrThrow(text, '> $agents-md-polish audit AGENTS.md and summarize the risks', codexHeading);
  const codexNatural = indexOfAfterOrThrow(text, 'Natural-language trigger:', codexDollar);
  const codexNaturalExample = indexOfAfterOrThrow(text, '> polish my AGENTS.md', codexNatural);

  assert.ok(installIntro < installClaudeSlash, 'README should introduce installed explicit triggers first');
  assert.ok(installClaudeSlash < installCodexDollar, 'README should list Codex $ trigger alongside Claude slash command');
  assert.ok(installCodexDollar < starterExplanation, 'README should explain optional starter AGENTS.md after trigger installs');
  assert.ok(claudeHeading < claudeSlash, 'Claude slash command examples should appear under the Claude Code heading');
  assert.ok(claudeSlash < claudeNatural, 'Claude slash command examples should appear before natural-language examples');
  assert.ok(claudeNatural < codexHeading, 'Claude natural-language examples should appear before the Codex section');
  assert.ok(codexHeading < codexExplicit, 'Codex section should introduce explicit skill triggering first');
  assert.ok(codexExplicit < codexDollar, 'Codex explicit trigger label should precede $agents-md-polish examples');
  assert.ok(codexDollar < codexNatural, 'Codex $agents-md-polish examples should precede natural-language trigger docs');
  assert.ok(codexNatural < codexNaturalExample, 'Codex natural-language label should precede natural-language examples');
});

test('README entry-point table lists Codex explicit trigger before natural language', async () => {
  const text = await readme();

  const tableHeading = indexOfOrThrow(text, '## Choosing an entry point');
  const claudeSlashRow = indexOfOrThrow(
    text,
    '| Claude slash command | Interactive Claude Code cleanup | `/agents-md-polish polish` |',
  );
  const claudeNaturalRow = indexOfOrThrow(
    text,
    '| Claude natural language | Normal Claude Code sessions where intent is clear | `polish my AGENTS.md` |',
  );
  const codexExplicitRow = indexOfOrThrow(
    text,
    '| Codex `$agents-md-polish` | Forcing this exact skill to load | `$agents-md-polish audit AGENTS.md` |',
  );
  const codexNaturalRow = indexOfOrThrow(
    text,
    '| Codex natural language | Normal Codex sessions where intent is clear | `polish my AGENTS.md` |',
  );

  assert.ok(tableHeading < claudeSlashRow, 'Claude slash row should be in the entry-point table');
  assert.ok(claudeSlashRow < claudeNaturalRow, 'Claude slash row should precede natural language');
  assert.ok(tableHeading < codexExplicitRow, 'Codex explicit row should be in the entry-point table');
  assert.ok(codexExplicitRow < codexNaturalRow, 'Codex explicit trigger row should precede natural language');
});
