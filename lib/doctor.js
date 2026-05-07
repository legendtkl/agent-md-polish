import { parseArgs } from 'node:util';
import { readFile, stat } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { TOOLS } from './tools.js';
import { hasMarker, getMarkerVersion } from './marker.js';

const HELP = `agents-md-polish doctor — report installed assets in this project

Usage:
  agents-md-polish doctor [options]

Options:
  --project-dir <path>   Target directory (default: cwd)
  --json                 Print machine-readable JSON
  --help                 Show this message
`;

export async function run(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        'project-dir': { type: 'string' },
        json: { type: 'boolean' },
        help: { type: 'boolean' },
      },
      strict: true,
    });
  } catch (err) {
    process.stderr.write(`${err.message}\n\n${HELP}`);
    return 1;
  }
  if (parsed.values.help) {
    process.stdout.write(HELP);
    return 0;
  }

  const root = resolve(parsed.values['project-dir'] ?? process.cwd());
  const report = await inspect(root);

  if (parsed.values.json) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } else {
    printHuman(report, root);
  }
  return 0;
}

export async function inspect(root) {
  const checks = [];

  // Guidance files at root
  for (const name of ['AGENTS.md', 'CLAUDE.md']) {
    const p = join(root, name);
    const s = await readFileOrNull(p);
    if (s === null) {
      checks.push({ kind: 'guidance', name, path: name, status: 'missing' });
    } else {
      checks.push({
        kind: 'guidance',
        name,
        path: name,
        status: 'present',
        lines: s.split('\n').length,
        bytes: Buffer.byteLength(s, 'utf8'),
        bridge: name === 'CLAUDE.md' && /^@AGENTS\.md\b/m.test(s),
      });
    }
  }

  // Config
  const cfgPath = join(root, '.agents-md-polish', 'config.json');
  const cfgRaw = await readFileOrNull(cfgPath);
  if (cfgRaw === null) {
    checks.push({ kind: 'config', path: '.agents-md-polish/config.json', status: 'missing' });
  } else {
    let parsed = null;
    try { parsed = JSON.parse(cfgRaw); } catch { /* ignore */ }
    checks.push({
      kind: 'config',
      path: '.agents-md-polish/config.json',
      status: 'present',
      version: parsed?.version,
      tools: parsed?.tools,
      delivery: parsed?.delivery,
    });
  }

  // Per-tool installed assets
  for (const tool of Object.values(TOOLS)) {
    const skillFile = join(tool.skillDir(root), 'SKILL.md');
    const skillContent = await readFileOrNull(skillFile);
    if (skillContent === null) {
      checks.push({
        kind: 'skill',
        tool: tool.name,
        path: relative(root, skillFile),
        status: 'missing',
      });
    } else {
      checks.push({
        kind: 'skill',
        tool: tool.name,
        path: relative(root, skillFile),
        status: 'present',
        markerVersion: getMarkerVersion(skillContent),
        userModified: !hasMarker(skillContent),
      });
    }
    if (tool.commandPath) {
      const cmdPath = tool.commandPath(root);
      const cmdContent = await readFileOrNull(cmdPath);
      if (cmdContent === null) {
        checks.push({
          kind: 'command',
          tool: tool.name,
          path: relative(root, cmdPath),
          status: 'missing',
        });
      } else {
        checks.push({
          kind: 'command',
          tool: tool.name,
          path: relative(root, cmdPath),
          status: 'present',
          markerVersion: getMarkerVersion(cmdContent),
          userModified: !hasMarker(cmdContent),
        });
      }
    }
  }

  return { root, checks };
}

async function readFileOrNull(p) {
  try {
    return await readFile(p, 'utf8');
  } catch {
    return null;
  }
}

function printHuman(report, root) {
  const out = process.stdout;
  out.write(`agents-md-polish doctor: ${root}\n\n`);
  for (const c of report.checks) {
    const mark = c.status === 'present' ? '✓' : c.status === 'missing' ? '·' : '?';
    let line = `  ${mark} ${c.path}`;
    const extras = [];
    if (c.kind === 'guidance' && c.status === 'present') {
      extras.push(`${c.lines} lines, ${c.bytes} bytes`);
      if (c.name === 'CLAUDE.md' && c.bridge) extras.push('bridge to AGENTS.md');
    }
    if (c.kind === 'config' && c.status === 'present') {
      if (c.version) extras.push(`v${c.version}`);
      if (c.tools) extras.push(`tools: ${c.tools.join('+')}`);
      if (c.delivery) extras.push(c.delivery);
    }
    if ((c.kind === 'skill' || c.kind === 'command') && c.status === 'present') {
      if (c.markerVersion) extras.push(`generated v${c.markerVersion}`);
      if (c.userModified) extras.push('user-modified');
    }
    if (c.kind === 'skill' || c.kind === 'command') {
      extras.push(`[${c.tool}/${c.kind}]`);
    }
    if (extras.length) line += `  (${extras.join(', ')})`;
    out.write(line + '\n');
  }
}
