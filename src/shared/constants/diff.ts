export const DIFF_START = '<<<MAYACODE_DIFF';
export const DIFF_END = 'MAYACODE_DIFF>>>';

export function wrapDiff(diff: string): string {
  return `${DIFF_START}\n${diff}\n${DIFF_END}`;
}

export function extractDiff(text: string | undefined | null): { text: string; diff: string | null } {
  if (!text) {
    return { text: '', diff: null };
  }
  const start = text.indexOf(DIFF_START);
  if (start === -1) {
    return { text, diff: null };
  }
  const end = text.indexOf(DIFF_END, start + DIFF_START.length);
  if (end === -1) {
    return { text, diff: null };
  }
  const before = text.slice(0, start).trimEnd();
  const after = text.slice(end + DIFF_END.length).trimStart();
  const body = text.slice(start + DIFF_START.length, end).trim();
  const remaining = [before, after].filter((part) => part.length > 0).join('\n');
  return { text: remaining, diff: body };
}
