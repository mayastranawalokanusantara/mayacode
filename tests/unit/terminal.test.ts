import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveShell } from '@main/terminal/shell-adapter';
import { runTerminalCommand, sanitizedEnvironment } from '@main/terminal/terminal-runner';

let directory = '';

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'mayacode-terminal-'));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

describe('shell adapter', () => {
  it('selects the platform shell', () => {
    expect(resolveShell('linux').id).toBe('bash');
    expect(resolveShell('linux').args('echo hi')).toEqual(['-lc', 'echo hi']);
    expect(resolveShell('darwin').id).toBe('zsh');
    expect(resolveShell('win32').id).toBe('powershell');
    expect(resolveShell('win32').file).toBe('powershell.exe');
  });
});

describe('sanitized environment', () => {
  it('removes secret shaped variables and keeps runtime variables', () => {
    const environment = sanitizedEnvironment({
      PATH: '/usr/bin',
      HOME: '/home/user',
      GITHUB_TOKEN: 'secret',
      OPENAI_API_KEY: 'secret',
      NPM_TOKEN: 'secret',
      MAYACODE_SUDO_PASSWORD: 'secret',
      NORMAL_VALUE: 'keep',
    });
    expect(environment['PATH']).toBe('/usr/bin');
    expect(environment['HOME']).toBe('/home/user');
    expect(environment['NORMAL_VALUE']).toBe('keep');
    expect(environment['GITHUB_TOKEN']).toBeUndefined();
    expect(environment['OPENAI_API_KEY']).toBeUndefined();
    expect(environment['NPM_TOKEN']).toBeUndefined();
    expect(environment['MAYACODE_SUDO_PASSWORD']).toBeUndefined();
  });
});

describe('terminal runner', () => {
  it('captures stdout, stderr, and the exit code', async () => {
    const chunks: string[] = [];
    const result = await runTerminalCommand({
      command: 'printf "hello"; printf "warn" >&2; exit 3',
      cwd: directory,
      timeoutSeconds: 10,
      onData: (_stream, chunk) => chunks.push(chunk),
    });
    expect(result.exitCode).toBe(3);
    expect(result.stdout).toBe('hello');
    expect(result.stderr).toBe('warn');
    expect(result.timedOut).toBe(false);
    expect(result.aborted).toBe(false);
    expect(chunks.join('')).toContain('hello');
  });

  it('kills a command that exceeds the timeout', async () => {
    const result = await runTerminalCommand({
      command: 'sleep 5',
      cwd: directory,
      timeoutSeconds: 1,
    });
    expect(result.timedOut).toBe(true);
    expect(result.durationMs).toBeLessThan(4000);
  });

  it('kills a command when the run is aborted', async () => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 200);
    const result = await runTerminalCommand({
      command: 'sleep 5',
      cwd: directory,
      timeoutSeconds: 30,
      signal: controller.signal,
    });
    expect(result.aborted).toBe(true);
  });
});
