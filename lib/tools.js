import { join } from 'node:path';

export const TOOLS = {
  claude: {
    name: 'claude',
    label: 'Claude Code',
    skillDir: (root) => join(root, '.claude', 'skills', 'agents-md-polish'),
    commandPath: (root) => join(root, '.claude', 'commands', 'agents-md-polish.md'),
    supportsCommand: true,
  },
  codex: {
    name: 'codex',
    label: 'OpenAI Codex',
    skillDir: (root) => join(root, '.agents', 'skills', 'agents-md-polish'),
    commandPath: null,
    supportsCommand: false,
    commandSkipReason:
      'Codex custom prompts are deprecated upstream; the skill alone is sufficient.',
  },
};

export const TOOL_NAMES = Object.keys(TOOLS);

export function normalizeTools(input) {
  const items = Array.isArray(input)
    ? input
    : String(input)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  if (items.length === 0) {
    throw new Error('No tools specified. Use --tools claude,codex or --tools all.');
  }

  if (items.includes('all')) {
    return TOOL_NAMES.map((n) => TOOLS[n]);
  }

  const seen = new Set();
  const result = [];
  for (const item of items) {
    if (!TOOLS[item]) {
      throw new Error(
        `Unknown tool: "${item}". Supported: ${TOOL_NAMES.join(', ')}, all.`,
      );
    }
    if (seen.has(item)) continue;
    seen.add(item);
    result.push(TOOLS[item]);
  }
  return result;
}
