import { readdir, readFile, stat } from 'node:fs/promises';
import { relative } from 'node:path';
import { resolveReadPath } from './path-guard';

export type SymbolMatch = {
  path: string;
  line: number;
  kind: string;
  name: string;
  preview: string;
};

const MAX_FILES = 3000;
const MAX_FILE_BYTES = 512 * 1024;
const MAX_RESULTS = 100;
const SKIPPED = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  'out',
  '.next',
  'target',
  '.venv',
  'venv',
  '__pycache__',
  '.cache',
  'coverage',
  'test-results',
]);
const SOURCE_EXTENSIONS = /\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|php|java|kt|kts|cs|rb|swift|lua)$/i;

const PATTERNS: Array<{ kind: string; regex: RegExp }> = [
  { kind: 'function', regex: /\b(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/g },
  { kind: 'class', regex: /\b(?:export\s+)?(?:default\s+)?class\s+([A-Za-z_$][\w$]*)/g },
  { kind: 'interface', regex: /\b(?:export\s+)?interface\s+([A-Za-z_$][\w$]*)/g },
  { kind: 'type', regex: /\b(?:export\s+)?type\s+([A-Za-z_$][\w$]*)/g },
  { kind: 'enum', regex: /\b(?:export\s+)?enum\s+([A-Za-z_$][\w$]*)/g },
  { kind: 'const', regex: /\b(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=/g },
  { kind: 'def', regex: /^\s*def\s+([A-Za-z_][\w]*)/g },
  { kind: 'go', regex: /^\s*(?:func|type)\s+(?:\([^)]*\)\s*)?([A-Za-z_][\w]*)/g },
  { kind: 'rust', regex: /^\s*(?:pub\s+)?(?:fn|struct|enum|trait)\s+([A-Za-z_][\w]*)/g },
  { kind: 'php', regex: /\b(?:function|class)\s+([A-Za-z_][\w]*)/g },
  { kind: 'java', regex: /\b(?:class|interface|enum|record)\s+([A-Za-z_][\w]*)/g },
];

export async function searchSymbols(rootReal: string, query: string, maxResults = 60): Promise<SymbolMatch[]> {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) {
    throw new Error('Symbol query must contain at least two characters');
  }
  const root = await resolveReadPath(rootReal, '');
  const limit = Math.min(Math.max(maxResults, 1), MAX_RESULTS);
  const results: SymbolMatch[] = [];
  let scanned = 0;

  async function walk(directory: string, depth: number): Promise<void> {
    if (results.length >= limit || scanned >= MAX_FILES || depth > 20) {
      return;
    }
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (results.length >= limit || scanned >= MAX_FILES) {
        return;
      }
      if (entry.isSymbolicLink()) {
        continue;
      }
      const absolute = `${directory}/${entry.name}`;
      if (entry.isDirectory()) {
        if (!SKIPPED.has(entry.name)) {
          await walk(absolute, depth + 1);
        }
        continue;
      }
      if (!entry.isFile() || !SOURCE_EXTENSIONS.test(entry.name)) {
        continue;
      }
      const info = await stat(absolute);
      if (info.size > MAX_FILE_BYTES) {
        continue;
      }
      scanned += 1;
      let source: string;
      try {
        source = await readFile(absolute, 'utf8');
      } catch {
        continue;
      }
      if (source.includes('\0')) {
        continue;
      }
      const lines = source.split('\n');
      for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index] ?? '';
        for (const pattern of PATTERNS) {
          pattern.regex.lastIndex = 0;
          let match: RegExpExecArray | null;
          while ((match = pattern.regex.exec(line)) !== null) {
            const name = match[1];
            if (name && name.toLowerCase().includes(needle)) {
              results.push({
                path: relative(rootReal, absolute).split('\\').join('/'),
                line: index + 1,
                kind: pattern.kind,
                name,
                preview: line.trim().slice(0, 180),
              });
              if (results.length >= limit) {
                return;
              }
            }
          }
        }
      }
    }
  }

  await walk(root, 0);
  return results.sort((a, b) => a.path.localeCompare(b.path) || a.line - b.line);
}
