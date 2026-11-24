import { describe, expect, it } from 'vitest';
import { buildUnifiedDiff } from '@main/projects/diff.service';

describe('unified diff', () => {
  it('renders a new file as additions only', () => {
    const diff = buildUnifiedDiff('', 'alpha\nbeta\n', 'notes.txt');
    expect(diff).toContain('--- a/notes.txt');
    expect(diff).toContain('+++ b/notes.txt');
    expect(diff).toContain('@@ -0,0 +1,2 @@');
    expect(diff).toContain('+alpha');
    expect(diff).toContain('+beta');
    expect(diff).not.toContain('\n-alpha');
  });

  it('renders edited lines with removals and additions', () => {
    const diff = buildUnifiedDiff('one\ntwo\nthree\n', 'one\nTWO\nthree\n', 'src/app.ts');
    expect(diff).toContain('-two');
    expect(diff).toContain('+TWO');
    expect(diff).toContain(' one');
    expect(diff).toContain(' three');
  });

  it('reports no changes for identical content', () => {
    expect(buildUnifiedDiff('same\n', 'same\n', 'file.txt')).toContain('(no changes)');
  });

  it('handles append and delete operations', () => {
    const appended = buildUnifiedDiff('a\n', 'a\nb\n', 'f.txt');
    expect(appended).toContain('+b');
    const deleted = buildUnifiedDiff('a\nb\n', 'a\n', 'f.txt');
    expect(deleted).toContain('-b');
  });
});
