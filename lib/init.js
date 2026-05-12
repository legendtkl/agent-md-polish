import { parseArgs } from 'node:util';
import { readFile, writeFile, mkdir, cp, stat } from 'node:fs/promises';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeTools } from './tools.js';
import { hasMarker } from './marker.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = resolve(__dirname, 'templates');
const TEMPLATE_ASSETS_DIR = join(TEMPLATES_DIR, 'assets');

const HELP = `agents-md-polish init — install skill + slash command into a project

Usage:
  agents-md-polish init [options]

Options:
  --tools <list>           Comma-separated: claude, codex, all (required)
  --delivery <mode>        skills | commands | both (default: both)
  --create-agents          Generate a starter AGENTS.md if none exists
  --bridge                 Generate CLAUDE.md as a bridge to AGENTS.md
  --force                  Overwrite user-modified files
  --dry-run                Print what would be written, don't touch disk
  --yes                    Non-interactive (currently a no-op; v0.1 has no prompts)
  --project-dir <path>     Target directory (default: cwd)
  --help                   Show this message
`;

export async function run(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        tools: { type: 'string' },
        delivery: { type: 'string', default: 'both' },
        'create-agents': { type: 'boolean' },
        bridge: { type: 'boolean' },
        force: { type: 'boolean' },
        'dry-run': { type: 'boolean' },
        yes: { type: 'boolean' },
        'project-dir': { type: 'string' },
        help: { type: 'boolean' },
      },
      strict: true,
    });
  } catch (err) {
    process.stderr.write(`${err.message}\n\n${HELP}`);
    return 1;
  }

  const opts = parsed.values;

  if (opts.help) {
    process.stdout.write(HELP);
    return 0;
  }

  if (!opts.tools) {
    process.stderr.write(`Missing --tools.\n\n${HELP}`);
    return 1;
  }

  const validDelivery = ['skills', 'commands', 'both'];
  if (!validDelivery.includes(opts.delivery)) {
    process.stderr.write(
      `Invalid --delivery: "${opts.delivery}". Must be one of: ${validDelivery.join(', ')}\n`,
    );
    return 1;
  }

  let tools;
  try {
    tools = normalizeTools(opts.tools);
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    return 1;
  }

  const root = resolve(opts['project-dir'] ?? process.cwd());
  const dryRun = !!opts['dry-run'];
  const force = !!opts.force;

  const version = await readPackageVersion();
  const ctx = { root, dryRun, force, version, opts };
  const report = [];

  for (const tool of tools) {
    if (opts.delivery === 'skills' || opts.delivery === 'both') {
      const r = await installSkill(tool, ctx);
      report.push(...r);
    }
    if (opts.delivery === 'commands' || opts.delivery === 'both') {
      if (tool.supportsCommand) {
        const r = await installCommand(tool, ctx);
        report.push(...r);
      } else {
        report.push({
          tool: tool.name,
          kind: 'command',
          status: 'skipped',
          path: '(not supported)',
          note: tool.commandSkipReason ?? 'tool does not support project commands',
        });
      }
    }
  }

  if (opts['create-agents']) {
    report.push(await maybeWriteStarter(ctx, 'AGENTS.md', 'starter-AGENTS.md'));
  }

  if (opts.bridge) {
    report.push(await maybeWriteStarter(ctx, 'CLAUDE.md', 'bridge-CLAUDE.md'));
  }

  await writeConfig(ctx, tools);
  report.push({
    tool: '-',
    kind: 'config',
    status: dryRun ? 'dry-run' : 'wrote',
    path: relative(root, join(root, '.agents-md-polish', 'config.json')),
  });

  printReport(report, ctx);
  return 0;
}

async function installSkill(tool, ctx) {
  const dest = tool.skillDir(ctx.root);
  const items = [];

  // Recursive copy of the templates dir into the skill folder, with
  // {{version}} substitution for .md / .js files. The script is the only
  // template, so we render it inline.
  await mkdirP(dest, ctx.dryRun);
  const written = await copyDirRendered(TEMPLATES_DIR, dest, ctx, ['SKILL.md', 'references', 'scripts']);
  for (const w of written) {
    items.push({
      tool: tool.name,
      kind: 'skill',
      status: w.status,
      path: relative(ctx.root, w.dest),
    });
  }
  return items;
}

async function installCommand(tool, ctx) {
  const dest = tool.commandPath(ctx.root);
  const src = join(TEMPLATE_ASSETS_DIR, 'claude-command.md');
  const r = await renderAndWrite(src, dest, ctx);
  return [{ tool: tool.name, kind: 'command', status: r.status, path: relative(ctx.root, dest) }];
}

async function maybeWriteStarter(ctx, fileName, templateName) {
  const dest = join(ctx.root, fileName);
  const src = join(TEMPLATE_ASSETS_DIR, templateName);

  // Starter files: never overwrite without --force. They have no marker
  // because users are expected to edit them freely.
  if (await fileExists(dest) && !ctx.force) {
    return {
      tool: '-',
      kind: 'starter',
      status: 'kept',
      path: relative(ctx.root, dest),
      note: `${fileName} already exists; use --force to overwrite`,
    };
  }

  const r = await renderAndWrite(src, dest, ctx, { skipMarkerCheck: true });
  return { tool: '-', kind: 'starter', status: r.status, path: relative(ctx.root, dest) };
}

async function writeConfig(ctx, tools) {
  const dir = join(ctx.root, '.agents-md-polish');
  await mkdirP(dir, ctx.dryRun);
  const cfg = {
    name: 'agents-md-polish',
    version: ctx.version,
    scope: 'project',
    tools: tools.map((t) => t.name),
    delivery: ctx.opts.delivery,
    createdAt: new Date().toISOString(),
    generatedBy: 'agents-md-polish',
  };
  if (!ctx.dryRun) {
    await writeFile(join(dir, 'config.json'), JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  }
}

async function copyDirRendered(srcDir, destDir, ctx, allowList) {
  // Only include allow-listed top-level entries (SKILL.md, references/, scripts/)
  // so we don't copy packaging assets like starter-AGENTS.md into the skill.
  const { readdir } = await import('node:fs/promises');
  const entries = await readdir(srcDir, { withFileTypes: true });
  const written = [];
  for (const ent of entries) {
    if (!allowList.includes(ent.name)) continue;
    const srcPath = join(srcDir, ent.name);
    const destPath = join(destDir, ent.name);
    if (ent.isDirectory()) {
      await mkdirP(destPath, ctx.dryRun);
      const sub = await copyDirRecursive(srcPath, destPath, ctx);
      written.push(...sub);
    } else {
      const r = await renderAndWrite(srcPath, destPath, ctx);
      written.push({ status: r.status, dest: destPath });
    }
  }
  return written;
}

async function copyDirRecursive(srcDir, destDir, ctx) {
  const { readdir } = await import('node:fs/promises');
  const entries = await readdir(srcDir, { withFileTypes: true });
  const written = [];
  for (const ent of entries) {
    const srcPath = join(srcDir, ent.name);
    const destPath = join(destDir, ent.name);
    if (ent.isDirectory()) {
      await mkdirP(destPath, ctx.dryRun);
      const sub = await copyDirRecursive(srcPath, destPath, ctx);
      written.push(...sub);
    } else {
      const r = await renderAndWrite(srcPath, destPath, ctx);
      written.push({ status: r.status, dest: destPath });
    }
  }
  return written;
}

async function renderAndWrite(src, dest, ctx, opts = {}) {
  const raw = await readFile(src, 'utf8');
  const rendered = raw.replaceAll('{{version}}', ctx.version);

  await mkdirP(dirname(dest), ctx.dryRun);

  if (await fileExists(dest)) {
    const existing = await readFile(dest, 'utf8');
    if (!opts.skipMarkerCheck && !hasMarker(existing) && !ctx.force) {
      return { status: 'kept-user-modified' };
    }
  }

  if (ctx.dryRun) return { status: 'dry-run' };

  await writeFile(dest, rendered, 'utf8');
  return { status: 'wrote' };
}

async function mkdirP(dir, dryRun) {
  if (dryRun) return;
  await mkdir(dir, { recursive: true });
}

async function fileExists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

async function readPackageVersion() {
  const pkgPath = resolve(__dirname, '..', 'package.json');
  return JSON.parse(await readFile(pkgPath, 'utf8')).version;
}

function printReport(report, ctx) {
  const head = ctx.dryRun
    ? 'agents-md-polish init (dry run):'
    : 'agents-md-polish init:';
  process.stdout.write(`${head}\n`);
  for (const r of report) {
    const tag = r.status.padEnd(20);
    process.stdout.write(`  ${tag} ${r.path}`);
    if (r.tool && r.tool !== '-') process.stdout.write(`  [${r.tool}/${r.kind}]`);
    else if (r.kind) process.stdout.write(`  [${r.kind}]`);
    process.stdout.write('\n');
    if (r.note) process.stdout.write(`    ${r.note}\n`);
  }
}
