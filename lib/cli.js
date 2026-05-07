import { parseArgs } from 'node:util';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function readPackageVersion() {
  const pkgPath = resolve(__dirname, '..', 'package.json');
  const raw = await readFile(pkgPath, 'utf8');
  return JSON.parse(raw).version;
}

const HELP = `agents-md-polish — audit and polish AGENTS.md / CLAUDE.md guidance files

Usage:
  agents-md-polish <command> [options]

Commands:
  init        Install skill + slash command into the current project
  audit       Run lint rules against an AGENTS.md / CLAUDE.md file
  doctor      Report installed agents-md-polish assets in this project
  version     Print the package version
  help        Show this message

Run 'agents-md-polish <command> --help' for command-specific options.
`;

export async function run(argv) {
  const [cmd, ...rest] = argv;

  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    process.stdout.write(HELP);
    return 0;
  }

  if (cmd === 'version' || cmd === '--version' || cmd === '-v') {
    const v = await readPackageVersion();
    process.stdout.write(`agents-md-polish ${v}\n`);
    return 0;
  }

  switch (cmd) {
    case 'init': {
      const { run: runInit } = await import('./init.js');
      return runInit(rest);
    }
    case 'audit': {
      const { run: runAudit } = await import('./audit.js');
      return runAudit(rest);
    }
    case 'doctor': {
      const { run: runDoctor } = await import('./doctor.js');
      return runDoctor(rest);
    }
    default:
      process.stderr.write(`Unknown command: ${cmd}\n\n${HELP}`);
      return 1;
  }
}

export { parseArgs };
