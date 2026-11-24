import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gitCommit, gitDiff, gitLog, gitStatus, isGitRepository } from '@main/projects/git.service';

let directory = '';

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'mayacode-git-'));
  execFileSync('git', ['init', '-q'], { cwd: directory });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: directory });
  execFileSync('git', ['config', 'user.name', 'Test'], { cwd: directory });
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

describe('git service', () => {
  it('detects a repository and reports status', async () => {
    expect(await isGitRepository(directory)).toBe(true);
    await writeFile(join(directory, 'a.txt'), 'hello');
    const status = await gitStatus(directory);
    expect(status).toContain('a.txt');
  });

  it('shows diff and creates a commit', async () => {
    await writeFile(join(directory, 'a.txt'), 'hello\n');
    execFileSync('git', ['add', 'a.txt'], { cwd: directory });
    const diff = await gitDiff(directory, { staged: true });
    expect(diff).toContain('a.txt');
    const commit = await gitCommit(directory, 'add a', []);
    expect(commit.ok).toBe(true);
    const log = await gitLog(directory);
    expect(log).toContain('add a');
  });

  it('reports when a directory is not a repository', async () => {
    const other = await mkdtemp(join(tmpdir(), 'mayacode-nogit-'));
    try {
      expect(await isGitRepository(other)).toBe(false);
      expect(await gitStatus(other)).toContain('not a git repository');
    } finally {
      await rm(other, { recursive: true, force: true });
    }
  });
});
