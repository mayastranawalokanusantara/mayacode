export type PatchEdit = {
  oldText: string;
  newText: string;
  replaceAll?: boolean;
};

export type PatchResult =
  | { ok: true; content: string; applied: number }
  | { ok: false; error: string };

function countOccurrences(source: string, needle: string): number {
  let count = 0;
  let index = source.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = source.indexOf(needle, index + needle.length);
  }
  return count;
}

export function applyEdits(source: string, edits: PatchEdit[]): PatchResult {
  let content = source;
  let applied = 0;
  for (let index = 0; index < edits.length; index += 1) {
    const edit = edits[index]!;
    if (edit.oldText.length === 0) {
      return { ok: false, error: `Edit ${index + 1}: oldText cannot be empty` };
    }
    const occurrences = countOccurrences(content, edit.oldText);
    if (occurrences === 0) {
      return { ok: false, error: `Edit ${index + 1}: oldText was not found in the file` };
    }
    if (occurrences > 1 && !edit.replaceAll) {
      return {
        ok: false,
        error: `Edit ${index + 1}: oldText matches ${occurrences} places. Add more context or set replaceAll.`,
      };
    }
    content = edit.replaceAll
      ? content.split(edit.oldText).join(edit.newText)
      : content.replace(edit.oldText, edit.newText);
    applied += 1;
  }
  if (content === source) {
    return { ok: false, error: 'Patch produced no changes' };
  }
  return { ok: true, content, applied };
}
