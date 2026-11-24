import { describe, expect, it } from 'vitest';
import { applyEdits } from '@main/projects/patch.service';

describe('apply patch edits', () => {
  it('replaces a unique block and keeps the rest intact', () => {
    const result = applyEdits('a\nb\nc\n', [{ oldText: 'b', newText: 'B' }]);
    expect(result).toEqual({ ok: true, content: 'a\nB\nc\n', applied: 1 });
  });

  it('applies multiple edits in order', () => {
    const result = applyEdits('const a = 1;\nconst b = 2;\n', [
      { oldText: 'const a = 1;', newText: 'const a = 10;' },
      { oldText: 'const b = 2;', newText: 'const b = 20;' },
    ]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.content).toContain('const a = 10;');
      expect(result.content).toContain('const b = 20;');
      expect(result.applied).toBe(2);
    }
  });

  it('rejects missing and ambiguous matches', () => {
    const missing = applyEdits('abc', [{ oldText: 'zzz', newText: 'x' }]);
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error).toContain('not found');

    const ambiguous = applyEdits('x\nx\n', [{ oldText: 'x', newText: 'y' }]);
    expect(ambiguous.ok).toBe(false);
    if (!ambiguous.ok) expect(ambiguous.error).toContain('matches 2 places');
  });

  it('supports replaceAll', () => {
    const result = applyEdits('x\nx\n', [{ oldText: 'x', newText: 'y', replaceAll: true }]);
    expect(result).toEqual({ ok: true, content: 'y\ny\n', applied: 1 });
  });

  it('rejects no-op patches', () => {
    const result = applyEdits('same', [{ oldText: 'same', newText: 'same' }]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('no changes');
  });
});
