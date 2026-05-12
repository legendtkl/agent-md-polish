import { parseArgs } from 'node:util';
import { readFile, stat } from 'node:fs/promises';
import { dirname, resolve, isAbsolute, join } from 'node:path';
import { homedir } from 'node:os';

export const RULES = {
  ROOT_LINE_COUNT: { warn: 200, error: 500 },
  ROOT_BYTE_SIZE: { warn: 12 * 1024, error: 25 * 1024 },
  NESTED_SPLIT_SUGGEST: { lines: 400, bytes: 20 * 1024 },
  SECTION_COUNT_H1_H2: { warn: 17, error: 30 },
  MAX_BULLETS_PER_SECTION: { warn: 18, error: 40 },
  INLINE_CODE_BLOCK_LINES: { warn: 15, error: 30 },
  CAPS_IMPERATIVE_COUNT: { info: 5 },
  CAPS_IMPERATIVE_RATIO: { warn: 0.1 },
  PROCEDURAL_SECTION_BLOAT: { warn: 18 },
  REFERENCE_INVENTORY_BLOAT: { links: 8, lines: 15 },
  SIMILAR_SECTION_CONTENT: { warn: 0.5, minChars: 80, maxIssues: 3 },
  AGENTS_CLAUDE_OVERLAP: { warn: 0.5 },
};

const HELP = `agents-md-polish audit — lint an AGENTS.md / CLAUDE.md file

Usage:
  agents-md-polish audit <file> [options]

Options:
  --json        Print machine-readable JSON
  --help        Show this message

Exit codes:
  0   no errors (warnings/info are non-fatal)
  1   one or more errors (broken refs, oversize)
  2   file missing or unreadable
`;

export async function run(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: {
        json: { type: 'boolean' },
        help: { type: 'boolean' },
      },
      allowPositionals: true,
      strict: true,
    });
  } catch (err) {
    process.stderr.write(`${err.message}\n\n${HELP}`);
    return 2;
  }
  if (parsed.values.help) {
    process.stdout.write(HELP);
    return 0;
  }
  const file = parsed.positionals[0];
  if (!file) {
    process.stderr.write(`Missing <file>.\n\n${HELP}`);
    return 2;
  }

  let report;
  try {
    report = await audit(file);
  } catch (err) {
    if (err.code === 'ENOENT') {
      process.stderr.write(`File not found: ${file}\n`);
      return 2;
    }
    process.stderr.write(`${err.message}\n`);
    return 2;
  }

  if (parsed.values.json) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } else {
    printHuman(report);
  }
  return report.issues.some((i) => i.severity === 'error') ? 1 : 0;
}

export async function audit(filePath) {
  const absPath = resolve(filePath);
  const st = await stat(absPath);
  const content = await readFile(absPath, 'utf8');
  const lines = content.split('\n');

  const issues = [];
  const ctx = { file: absPath, content, lines, bytes: st.size, dir: dirname(absPath) };

  for (const rule of [
    ruleRootLineCount,
    ruleRootByteSize,
    ruleNestedSplitSuggest,
    ruleSectionCount,
    ruleMaxBulletsPerSection,
    ruleInlineCodeBlockLines,
    ruleCapsImperative,
    ruleProceduralSectionBloat,
    ruleReferenceInventoryBloat,
    ruleSimilarSectionContent,
    ruleBrokenFileReferences,
    ruleLintRulesDetected,
    ruleVagueDirective,
    ruleAgentsClaudeOverlap,
  ]) {
    const res = await rule(ctx);
    if (Array.isArray(res)) issues.push(...res);
    else if (res) issues.push(res);
  }

  // Sort by severity (error > warn > info), then rule name
  const sevOrder = { error: 0, warn: 1, info: 2 };
  issues.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity] || a.rule.localeCompare(b.rule));

  return {
    file: absPath,
    lineCount: lines.length,
    byteSize: st.size,
    issues,
  };
}

function ruleRootLineCount({ lines }) {
  const n = lines.length;
  const t = RULES.ROOT_LINE_COUNT;
  if (n > t.error) {
    return {
      rule: 'ROOT_LINE_COUNT',
      severity: 'error',
      message: `${n} lines (>${t.error}). Anthropic recommends <200; over 500 reliably reduces adherence.`,
      suggestion: 'Delete lines (don\'t reorganize — @imports do not save tokens). Move long content to docs/ and reference by relative path.',
    };
  }
  if (n > t.warn) {
    return {
      rule: 'ROOT_LINE_COUNT',
      severity: 'warn',
      message: `${n} lines (>${t.warn}). Anthropic recommends <200 lines per CLAUDE.md.`,
      suggestion: 'Aim for under 200 lines. Apply the AWS test: "if I remove this line, will an agent make a mistake?"',
    };
  }
  return null;
}

function ruleRootByteSize({ bytes }) {
  const t = RULES.ROOT_BYTE_SIZE;
  if (bytes > t.error) {
    return {
      rule: 'ROOT_BYTE_SIZE',
      severity: 'error',
      message: `${bytes} bytes (>${t.error}). Above Anthropic's MEMORY.md hard cutoff.`,
      suggestion: 'Delete content. The file is loaded in full every session.',
    };
  }
  if (bytes > t.warn) {
    return {
      rule: 'ROOT_BYTE_SIZE',
      severity: 'warn',
      message: `${bytes} bytes (>${t.warn}). Sample p75 for healthy AGENTS.md is ~12 KB.`,
    };
  }
  return null;
}

function ruleNestedSplitSuggest({ lines, bytes }) {
  const t = RULES.NESTED_SPLIT_SUGGEST;
  if (lines.length > t.lines || bytes > t.bytes) {
    return {
      rule: 'NESTED_SPLIT_SUGGEST',
      severity: 'info',
      message: `File is large (${lines.length} lines / ${bytes} bytes). If this is a monorepo root, consider per-package nested AGENTS.md files.`,
      suggestion: 'agents.md spec: "place another AGENTS.md inside each package; the closest file takes precedence."',
    };
  }
  return null;
}

function ruleSectionCount({ lines }) {
  let count = 0;
  let inFence = false;
  for (const ln of lines) {
    if (/^```/.test(ln)) inFence = !inFence;
    if (!inFence && /^#{1,2}\s+\S/.test(ln)) count++;
  }
  const t = RULES.SECTION_COUNT_H1_H2;
  if (count > t.error) {
    return {
      rule: 'SECTION_COUNT_H1_H2',
      severity: 'error',
      message: `${count} top-level sections (H1/H2). p90 of healthy AGENTS.md is 28.`,
      suggestion: 'Collapse related sections; move detail to references.',
    };
  }
  if (count > t.warn) {
    return {
      rule: 'SECTION_COUNT_H1_H2',
      severity: 'warn',
      message: `${count} top-level sections. p75 is 17.`,
    };
  }
  return null;
}

function ruleMaxBulletsPerSection({ lines }) {
  const t = RULES.MAX_BULLETS_PER_SECTION;
  let inFence = false;
  let currentSection = null;
  let currentSectionLine = 0;
  let count = 0;
  let worst = { count: 0, section: null, line: 0 };

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (/^```/.test(ln)) inFence = !inFence;
    if (inFence) continue;
    if (/^#{1,2}\s+\S/.test(ln)) {
      if (count > worst.count) worst = { count, section: currentSection, line: currentSectionLine };
      currentSection = ln.replace(/^#+\s+/, '').trim();
      currentSectionLine = i + 1;
      count = 0;
    } else if (/^\s*[-*+]\s/.test(ln)) {
      count++;
    }
  }
  if (count > worst.count) worst = { count, section: currentSection, line: currentSectionLine };

  if (worst.count > t.error) {
    return {
      rule: 'MAX_BULLETS_PER_SECTION',
      severity: 'error',
      message: `Section "${worst.section}" has ${worst.count} bullets (line ${worst.line}). p90 is 32.`,
      suggestion: 'Break out into multiple sections or move detail to a referenced file.',
    };
  }
  if (worst.count > t.warn) {
    return {
      rule: 'MAX_BULLETS_PER_SECTION',
      severity: 'warn',
      message: `Section "${worst.section}" has ${worst.count} bullets (line ${worst.line}). p75 is 18.`,
    };
  }
  return null;
}

function ruleInlineCodeBlockLines({ lines }) {
  const t = RULES.INLINE_CODE_BLOCK_LINES;
  const issues = [];
  let inFence = false;
  let blockStart = 0;
  let blockLen = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/^```/.test(lines[i])) {
      if (!inFence) {
        inFence = true;
        blockStart = i + 1;
        blockLen = 0;
      } else {
        inFence = false;
        if (blockLen > t.error) {
          issues.push({
            rule: 'INLINE_CODE_BLOCK_LINES',
            severity: 'error',
            line: blockStart,
            message: `Code block at line ${blockStart} is ${blockLen} lines.`,
            suggestion: 'Extract to a script under docs/ or scripts/ and reference by path.',
          });
        } else if (blockLen > t.warn) {
          issues.push({
            rule: 'INLINE_CODE_BLOCK_LINES',
            severity: 'warn',
            line: blockStart,
            message: `Code block at line ${blockStart} is ${blockLen} lines (>${t.warn}).`,
          });
        }
      }
    } else if (inFence) {
      blockLen++;
    }
  }
  return issues;
}

function ruleCapsImperative({ lines }) {
  let inFence = false;
  let total = 0;
  let bullets = 0;
  let bulletsCaps = 0;
  const re = /\b(MUST|MUST NOT|ALWAYS|NEVER|REQUIRED|SHALL|FORBIDDEN)\b/g;
  for (const ln of lines) {
    if (/^```/.test(ln)) inFence = !inFence;
    if (inFence) continue;
    if (/^\s*[-*+]\s/.test(ln)) {
      bullets++;
      if (re.test(ln)) bulletsCaps++;
    }
    re.lastIndex = 0;
    const m = ln.match(re);
    if (m) total += m.length;
  }
  const ratio = bullets ? bulletsCaps / bullets : 0;
  const issues = [];
  if (total > RULES.CAPS_IMPERATIVE_COUNT.info) {
    issues.push({
      rule: 'CAPS_IMPERATIVE_COUNT',
      severity: 'info',
      message: `${total} caps imperatives (MUST/ALWAYS/NEVER/SHALL/REQUIRED). Sample p75 of healthy files is 1; max observed is 4.`,
      suggestion: 'Reserve caps for ≤3 hard-stop rules with rationale. Past that, "the emphasis becomes invisible" (humanlayer.dev).',
    });
  }
  if (ratio > RULES.CAPS_IMPERATIVE_RATIO.warn) {
    issues.push({
      rule: 'CAPS_IMPERATIVE_RATIO',
      severity: 'warn',
      message: `${(ratio * 100).toFixed(0)}% of bullets use caps imperatives.`,
      suggestion: 'When every rule is "important," none are.',
    });
  }
  return issues;
}

function ruleProceduralSectionBloat({ lines }) {
  const t = RULES.PROCEDURAL_SECTION_BLOAT;
  const issues = [];
  for (const section of extractSections(lines)) {
    const stats = sectionStats(section.lines);
    if (section.level !== 2 || section.lineCount <= t.warn) continue;
    if (!isProceduralTitle(section.title)) continue;
    if (stats.codeLines === 0 && stats.tableRows < 3 && stats.listLines < 3) continue;
    issues.push({
      rule: 'PROCEDURAL_SECTION_BLOAT',
      severity: 'warn',
      line: section.line,
      message: `Section "${section.title}" is ${section.lineCount} lines of runbook-like guidance (line ${section.line}).`,
      suggestion: 'Move the full procedure to docs/ or a skill reference; keep only when-to-use, one canonical command, and the reference path in AGENTS.md.',
    });
  }
  return issues;
}

function ruleReferenceInventoryBloat({ lines }) {
  const t = RULES.REFERENCE_INVENTORY_BLOAT;
  const issues = [];
  for (const section of extractSections(lines)) {
    if (section.level !== 2 || section.lineCount <= t.lines) continue;
    const stats = sectionStats(section.lines);
    if (stats.links < t.links) continue;
    issues.push({
      rule: 'REFERENCE_INVENTORY_BLOAT',
      severity: 'warn',
      line: section.line,
      message: `Section "${section.title}" lists ${stats.links} references across ${section.lineCount} lines (line ${section.line}).`,
      suggestion: 'Replace long inventories with a task-to-source routing table. Move the full catalog to docs/index.md or the relevant skill README.',
    });
  }
  return issues;
}

function ruleSimilarSectionContent({ lines }) {
  const t = RULES.SIMILAR_SECTION_CONTENT;
  const sections = extractSections(lines)
    .filter((s) => s.level === 2)
    .map((s) => ({ ...s, normalized: normalizeSectionText(s.lines.join('\n')) }))
    .filter((s) => s.normalized.length >= t.minChars);

  const hits = [];
  for (let i = 0; i < sections.length; i++) {
    for (let j = i + 1; j < sections.length; j++) {
      const score = jaccardBigrams(sections[i].normalized, sections[j].normalized);
      if (score >= t.warn) hits.push({ a: sections[i], b: sections[j], score });
    }
  }

  return hits
    .sort((x, y) => y.score - x.score)
    .slice(0, t.maxIssues)
    .map(({ a, b, score }) => ({
      rule: 'SIMILAR_SECTION_CONTENT',
      severity: 'warn',
      line: a.line,
      message: `Sections "${a.title}" (line ${a.line}) and "${b.title}" (line ${b.line}) overlap ${(score * 100).toFixed(0)}%.`,
      suggestion: 'Merge duplicated routing/constraint text into a single canonical section; repeated guidance consumes context and drifts over time.',
    }));
}

async function ruleBrokenFileReferences(ctx) {
  const issues = [];
  const refs = extractReferences(ctx.content);
  for (const ref of refs) {
    if (isExternal(ref.path)) continue;
    const resolved = resolveRef(ref.path, ctx.dir);
    if (!resolved) continue; // home/abs paths we can't reasonably check
    let exists = false;
    try {
      await stat(resolved);
      exists = true;
    } catch {
      exists = false;
    }
    if (!exists) {
      issues.push({
        rule: 'BROKEN_FILE_REFERENCE',
        severity: 'error',
        line: ref.line,
        message: `Reference to "${ref.path}" at line ${ref.line} does not resolve to a file.`,
        suggestion: 'Update the path, or remove the reference. Stale references actively mislead agents.',
      });
    }
  }
  return issues;
}

function extractReferences(content) {
  const refs = [];
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];

    // @path imports (Anthropic syntax)
    for (const m of ln.matchAll(/(?:^|\s)@([./~][\w./~+-]+)/g)) {
      refs.push({ path: m[1], line: i + 1 });
    }
    // Markdown links [text](path) — skip URLs and anchors
    for (const m of ln.matchAll(/\]\(([^)\s]+)\)/g)) {
      const p = m[1];
      if (p.startsWith('#')) continue;
      refs.push({ path: p, line: i + 1 });
    }
  }
  return refs;
}

function isExternal(p) {
  return /^https?:\/\//.test(p) || /^mailto:/.test(p);
}

function resolveRef(p, baseDir) {
  // Strip line/anchor suffix: foo.md:42 or foo.md#section
  const cleaned = p.replace(/[:#].*$/, '');
  if (!cleaned) return null;
  if (cleaned.startsWith('~')) {
    return join(homedir(), cleaned.slice(1).replace(/^\//, ''));
  }
  if (isAbsolute(cleaned)) return cleaned;
  return resolve(baseDir, cleaned);
}

function ruleLintRulesDetected({ content, lines }) {
  const patterns = [
    /\b(use|prefer)\s+(2|4|tabs?|spaces?)\s+(spaces?|tabs?|indent)/i,
    /\b(single|double)\s+quotes?\b/i,
    /\bsemi-?colons?\b/i,
    /\bmax(imum)?\s+line\s+length\b/i,
    /\bcamel[\s-]?case|snake[\s-]?case|pascal[\s-]?case\b/i,
    /\bno\s+console\.\w+\b/i,
    /\b(use|prefer)\s+(let|const)\s+(over|instead of|not)\s+(var|let)\b/i,
    /\btrailing\s+comma\b/i,
  ];
  const hits = [];
  for (let i = 0; i < lines.length; i++) {
    for (const re of patterns) {
      if (re.test(lines[i])) {
        hits.push({ line: i + 1, snippet: lines[i].trim().slice(0, 80) });
        break;
      }
    }
  }
  if (hits.length === 0) return null;
  return {
    rule: 'LINT_RULES_DETECTED',
    severity: 'warn',
    message: `${hits.length} possible style/lint rules detected (e.g., line ${hits[0].line}: "${hits[0].snippet}").`,
    suggestion: 'Move to prettier / eslint / ruff / pre-commit. "Never send an LLM to do a linter\'s job" (humanlayer.dev).',
  };
}

function ruleVagueDirective({ lines }) {
  const patterns = [
    /\bwrite\s+clean\s+code\b/i,
    /\bfollow\s+best\s+practices\b/i,
    /\bbe\s+(careful|thoughtful|mindful)\b/i,
    /\buse\s+common\s+sense\b/i,
    /\bwrite\s+(quality|good)\s+code\b/i,
    /\bdo\s+the\s+right\s+thing\b/i,
    /\bkeep\s+it\s+(simple|clean)\b/i,
  ];
  const hits = [];
  for (let i = 0; i < lines.length; i++) {
    for (const re of patterns) {
      if (re.test(lines[i])) {
        hits.push({ line: i + 1, snippet: lines[i].trim().slice(0, 80) });
        break;
      }
    }
  }
  if (hits.length === 0) return null;
  return {
    rule: 'VAGUE_DIRECTIVE',
    severity: 'warn',
    message: `${hits.length} vague directive(s) detected (e.g., line ${hits[0].line}: "${hits[0].snippet}").`,
    suggestion: 'Pair every rule with a verifiable command and a done criterion. "Instructions without verification commands are suggestions, not rules" (blakecrosley.com).',
  };
}

async function ruleAgentsClaudeOverlap(ctx) {
  // When auditing AGENTS.md and CLAUDE.md exists in the same directory (or
  // vice versa), measure overlap to suggest the bridge pattern.
  const baseName = ctx.file.split('/').pop();
  const otherName = baseName === 'AGENTS.md' ? 'CLAUDE.md' : baseName === 'CLAUDE.md' ? 'AGENTS.md' : null;
  if (!otherName) return null;
  const otherPath = join(ctx.dir, otherName);
  let other;
  try {
    other = await readFile(otherPath, 'utf8');
  } catch {
    return null;
  }
  // Skip if the other file is already a bridge
  if (/^@AGENTS\.md\b/m.test(other) || /^@CLAUDE\.md\b/m.test(other)) return null;

  const overlap = jaccardLines(ctx.content, other);
  if (overlap < RULES.AGENTS_CLAUDE_OVERLAP.warn) return null;
  return {
    rule: 'AGENTS_CLAUDE_DUPLICATION',
    severity: 'warn',
    message: `${otherName} overlaps ${(overlap * 100).toFixed(0)}% with this file (Jaccard on non-empty lines).`,
    suggestion: `Replace ${otherName} with a single-line bridge: "@${baseName}". Anthropic's officially recommended pattern (https://code.claude.com/docs/en/memory).`,
  };
}

function jaccardLines(a, b) {
  const setA = new Set(
    a.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('<!--')),
  );
  const setB = new Set(
    b.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('<!--')),
  );
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const x of setA) if (setB.has(x)) inter++;
  const union = setA.size + setB.size - inter;
  return inter / union;
}

function extractSections(lines) {
  const sections = [];
  let inFence = false;
  let current = null;

  function push(endLine) {
    if (!current) return;
    current.endLine = endLine;
    current.lineCount = current.endLine - current.line + 1;
    sections.push(current);
  }

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (/^```/.test(ln)) inFence = !inFence;
    const heading = !inFence ? /^(#{1,2})\s+(.+?)\s*$/.exec(ln) : null;
    if (heading) {
      push(i);
      current = {
        title: heading[2].trim(),
        level: heading[1].length,
        line: i + 1,
        endLine: i + 1,
        lineCount: 1,
        lines: [],
      };
    } else if (current) {
      current.lines.push(ln);
    }
  }
  push(lines.length);
  return sections;
}

function sectionStats(lines) {
  let inFence = false;
  let codeLines = 0;
  let tableRows = 0;
  let listLines = 0;
  let links = 0;

  for (const ln of lines) {
    if (/^```/.test(ln)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) codeLines++;
    if (/^\s*\|.*\|\s*$/.test(ln)) tableRows++;
    if (/^\s*(?:[-*+]|\d+\.)\s+/.test(ln)) listLines++;
    links += Array.from(ln.matchAll(/\[[^\]]+\]\([^)]+\)/g)).length;
  }

  return { codeLines, tableRows, listLines, links };
}

function isProceduralTitle(title) {
  return /\b(worktree|submodule|devflow|deploy|deployment|setup|install|run|start|stop|local|debug|release|publish|onboard|migration|service|server|environment)\b|启动|部署|创建|本地|调试|安装|停止|服务|环境|验收|提交|发布|初始化|权限|授权/i.test(title);
}

function normalizeSectionText(text) {
  return text
    .toLowerCase()
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[`*_#|()[\]{}<>:;,.，。、“”"'!?！？\-=>+\\/$]/g, ' ')
    .replace(/\d+/g, ' ')
    .replace(/\s+/g, '');
}

function jaccardBigrams(a, b) {
  const setA = bigrams(a);
  const setB = bigrams(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const x of setA) if (setB.has(x)) inter++;
  const union = setA.size + setB.size - inter;
  return inter / union;
}

function bigrams(s) {
  const out = new Set();
  for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2));
  return out;
}

function printHuman(report) {
  const out = process.stdout;
  out.write(`agents-md-polish audit: ${report.file}\n`);
  out.write(`  ${report.lineCount} lines, ${report.byteSize} bytes\n`);
  if (report.issues.length === 0) {
    out.write(`  ✓ no issues\n`);
    return;
  }
  const counts = { error: 0, warn: 0, info: 0 };
  for (const i of report.issues) counts[i.severity]++;
  out.write(
    `  ${counts.error} error(s), ${counts.warn} warning(s), ${counts.info} info\n\n`,
  );
  for (const issue of report.issues) {
    const tag = issue.severity.toUpperCase().padEnd(5);
    out.write(`  [${tag}] ${issue.rule}\n`);
    out.write(`         ${issue.message}\n`);
    if (issue.suggestion) out.write(`         → ${issue.suggestion}\n`);
    out.write('\n');
  }
}
