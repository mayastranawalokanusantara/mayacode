type Op = {
  kind: 'context' | 'added' | 'removed';
  text: string;
  oldLine: number;
  newLine: number;
};

const MAX_LCS_CELLS = 4_000_000;
const MAX_DIFF_CHARS = 60_000;

function splitLines(text: string): string[] {
  if (text.length === 0) {
    return [];
  }
  const normalized = text.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  if (lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

function buildOps(oldLines: string[], newLines: string[]): Op[] {
  if (oldLines.length * newLines.length > MAX_LCS_CELLS) {
    return buildPrefixSuffixOps(oldLines, newLines);
  }
  const rows = oldLines.length;
  const cols = newLines.length;
  const lcs: Uint32Array[] = Array.from({ length: rows + 1 }, () => new Uint32Array(cols + 1));
  for (let row = rows - 1; row >= 0; row -= 1) {
    for (let col = cols - 1; col >= 0; col -= 1) {
      lcs[row]![col] =
        oldLines[row] === newLines[col]
          ? 1 + lcs[row + 1]![col + 1]!
          : Math.max(lcs[row + 1]![col]!, lcs[row]![col + 1]!);
    }
  }

  const ops: Op[] = [];
  let oldIndex = 0;
  let newIndex = 0;
  let oldNo = 1;
  let newNo = 1;
  while (oldIndex < rows && newIndex < cols) {
    if (oldLines[oldIndex] === newLines[newIndex]) {
      ops.push({ kind: 'context', text: oldLines[oldIndex]!, oldLine: oldNo, newLine: newNo });
      oldIndex += 1;
      newIndex += 1;
      oldNo += 1;
      newNo += 1;
      continue;
    }
    if (lcs[oldIndex + 1]![newIndex]! >= lcs[oldIndex]![newIndex + 1]!) {
      ops.push({ kind: 'removed', text: oldLines[oldIndex]!, oldLine: oldNo, newLine: newNo });
      oldIndex += 1;
      oldNo += 1;
    } else {
      ops.push({ kind: 'added', text: newLines[newIndex]!, oldLine: oldNo, newLine: newNo });
      newIndex += 1;
      newNo += 1;
    }
  }
  while (oldIndex < rows) {
    ops.push({ kind: 'removed', text: oldLines[oldIndex]!, oldLine: oldNo, newLine: newNo });
    oldIndex += 1;
    oldNo += 1;
  }
  while (newIndex < cols) {
    ops.push({ kind: 'added', text: newLines[newIndex]!, oldLine: oldNo, newLine: newNo });
    newIndex += 1;
    newNo += 1;
  }
  return ops;
}

function buildPrefixSuffixOps(oldLines: string[], newLines: string[]): Op[] {
  let prefix = 0;
  while (prefix < oldLines.length && prefix < newLines.length && oldLines[prefix] === newLines[prefix]) {
    prefix += 1;
  }
  let suffix = 0;
  while (
    suffix < oldLines.length - prefix &&
    suffix < newLines.length - prefix &&
    oldLines[oldLines.length - 1 - suffix] === newLines[newLines.length - 1 - suffix]
  ) {
    suffix += 1;
  }
  const ops: Op[] = [];
  let oldNo = 1;
  let newNo = 1;
  for (let index = 0; index < prefix; index += 1) {
    ops.push({ kind: 'context', text: oldLines[index]!, oldLine: oldNo, newLine: newNo });
    oldNo += 1;
    newNo += 1;
  }
  for (let index = prefix; index < oldLines.length - suffix; index += 1) {
    ops.push({ kind: 'removed', text: oldLines[index]!, oldLine: oldNo, newLine: newNo });
    oldNo += 1;
  }
  for (let index = prefix; index < newLines.length - suffix; index += 1) {
    ops.push({ kind: 'added', text: newLines[index]!, oldLine: oldNo, newLine: newNo });
    newNo += 1;
  }
  for (let index = oldLines.length - suffix; index < oldLines.length; index += 1) {
    ops.push({ kind: 'context', text: oldLines[index]!, oldLine: oldNo, newLine: newNo });
    oldNo += 1;
    newNo += 1;
  }
  return ops;
}

function hunkRanges(ops: Op[], context: number): Array<{ start: number; end: number }> {
  const changes: number[] = [];
  ops.forEach((op, index) => {
    if (op.kind !== 'context') {
      changes.push(index);
    }
  });
  if (changes.length === 0) {
    return [];
  }
  const ranges: Array<{ start: number; end: number }> = [];
  for (const index of changes) {
    const start = Math.max(0, index - context);
    const end = Math.min(ops.length, index + context + 1);
    const previous = ranges[ranges.length - 1];
    if (previous && start <= previous.end) {
      previous.end = Math.max(previous.end, end);
    } else {
      ranges.push({ start, end });
    }
  }
  return ranges;
}

function formatHunk(range: { start: number; end: number }, ops: Op[]): string {
  const slice = ops.slice(range.start, range.end);
  const first = slice[0]!;
  const oldCount = slice.filter((op) => op.kind !== 'added').length;
  const newCount = slice.filter((op) => op.kind !== 'removed').length;
  const oldStart = oldCount === 0 ? 0 : first.oldLine;
  const newStart = newCount === 0 ? 0 : first.newLine;
  const header = `@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`;
  const body = slice.map((op) => {
    const prefix = op.kind === 'added' ? '+' : op.kind === 'removed' ? '-' : ' ';
    return `${prefix}${op.text}`;
  });
  return [header, ...body].join('\n');
}

export function buildUnifiedDiff(oldText: string, newText: string, filePath: string): string {
  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);
  const header = `--- a/${filePath}\n+++ b/${filePath}`;
  const ops = buildOps(oldLines, newLines);
  const ranges = hunkRanges(ops, 3);
  if (ranges.length === 0) {
    return `${header}\n(no changes)`;
  }

  const chunks: string[] = [header];
  let size = header.length;
  for (const range of ranges) {
    const chunk = formatHunk(range, ops);
    if (size + chunk.length > MAX_DIFF_CHARS) {
      chunks.push('[... diff truncated ...]');
      break;
    }
    chunks.push(chunk);
    size += chunk.length + 1;
  }
  return chunks.join('\n');
}
