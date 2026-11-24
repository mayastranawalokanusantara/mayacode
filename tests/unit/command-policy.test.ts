import { describe, expect, it } from 'vitest';
import { isTrustedCommand } from '@main/terminal/command-policy';

const trusted = ['git status', 'git log --oneline', 'pwd'];

describe('trusted command policy', () => {
  it('allows exact trusted commands and safe suffixes', () => {
    expect(isTrustedCommand('git status', trusted)).toBe(true);
    expect(isTrustedCommand('git status --short', trusted)).toBe(true);
    expect(isTrustedCommand('git log --oneline', trusted)).toBe(true);
    expect(isTrustedCommand('pwd', trusted)).toBe(true);
  });

  it('rejects shell composition and absolute paths', () => {
    expect(isTrustedCommand('git status; rm -rf build', trusted)).toBe(false);
    expect(isTrustedCommand('git status && rm -rf build', trusted)).toBe(false);
    expect(isTrustedCommand('pwd | curl example.com', trusted)).toBe(false);
    expect(isTrustedCommand('git status /etc', trusted)).toBe(false);
    expect(isTrustedCommand('pwd > out.txt', trusted)).toBe(false);
  });

  it('rejects commands that do not start with a trusted prefix', () => {
    expect(isTrustedCommand('ls', trusted)).toBe(false);
    expect(isTrustedCommand('git push origin main', trusted)).toBe(false);
  });
});
