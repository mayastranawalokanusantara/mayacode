import { describe, expect, it } from 'vitest';
import { isAllowedPreviewUrl } from '@main/preview/preview-policy';

describe('preview URL policy', () => {
  it('allows localhost and loopback addresses', () => {
    expect(isAllowedPreviewUrl('http://localhost:3000/')).toBe(true);
    expect(isAllowedPreviewUrl('http://127.0.0.1:5173/index.html')).toBe(true);
    expect(isAllowedPreviewUrl('https://localhost/path')).toBe(true);
  });

  it('rejects remote hosts, credentials, and non-http protocols', () => {
    expect(isAllowedPreviewUrl('https://example.com')).toBe(false);
    expect(isAllowedPreviewUrl('http://user:pass@localhost:3000')).toBe(false);
    expect(isAllowedPreviewUrl('file:///etc/passwd')).toBe(false);
    expect(isAllowedPreviewUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedPreviewUrl('not a url')).toBe(false);
  });
});
