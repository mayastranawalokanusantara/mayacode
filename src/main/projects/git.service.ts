import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { sanitizedEnvironment } from '../terminal/terminal-runner';

const exec = promisify(execFile);
const MAX_CHARS = 100_000;

type GitResult = {
  ok: boolean;
  code: number;
  stdout: string;
  stderr: string;
};

async function runGit(
  root: string,
  args: string[],
  options: { timeoutMs?: number } = {},
): Promise<GitResult> {
  try {
    const { stdout, stderr } = await exec('git', args, {
      cwd: root,
      timeout: options.timeoutMs ?? 20_000,
      maxBuffer: 4 * 1024 * 1024,
      env: {
        ...sanitizedEnvironment(),
        GIT_PAGER: 'cat',
        GIT_TERMINAL_PROMPT: '0',
      },
    });
    return { ok: true, code: 0, stdout: stdout.slice(0, MAX_CHARS), stderr: stderr.slice(0, MAX_CHARS) };
  } catch (error) {
    const record = error as { code?: number; stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      code: typeof record.code === 'number' ? record.code : 1,
      stdout: String(record.stdout ?? '').slice(0, MAX_CHARS),
      stderr: String(record.stderr ?? record.message ?? '').slice(0, MAX_CHARS),
    };
  }
}

export async function isGitRepository(root: string): Promise<boolean> {
  const result = await runGit(root, ['rev-parse', '--is-inside-work-tree']);
  return result.ok && result.stdout.trim() === 'true';
}

export async function gitStatus(root: string): Promise<string> {
  if (!(await isGitRepository(root))) {
    return 'This project is not a git repository.';
  }
  const result = await runGit(root, ['status', '--porcelain=v1', '--branch']);
  return (result.stdout.trim() || 'Working tree clean.').slice(0, MAX_CHARS);
}

export async function gitDiff(
  root: string,
  options: { staged?: boolean; path?: string } = {},
): Promise<string> {
  if (!(await isGitRepository(root))) {
    return 'This project is not a git repository.';
  }
  const args = ['diff', '--no-color', '--stat'];
  if (options.staged) {
    args.push('--cached');
  }
  if (options.path) {
    args.push('--', options.path);
  }
  const stat = await runGit(root, args);
  const patchArgs = ['diff', '--no-color'];
  if (options.staged) {
    patchArgs.push('--cached');
  }
  if (options.path) {
    patchArgs.push('--', options.path);
  }
  const patch = await runGit(root, patchArgs);
  const body = [stat.stdout.trim(), patch.stdout.trim()].filter((part) => part.length > 0).join('\n\n');
  return (body || 'No changes.').slice(0, MAX_CHARS);
}

export async function gitLog(root: string, limit = 20): Promise<string> {
  if (!(await isGitRepository(root))) {
    return 'This project is not a git repository.';
  }
  const result = await runGit(root, ['log', `-n${Math.min(Math.max(limit, 1), 50)}`, '--oneline', '--decorate']);
  return (result.stdout.trim() || 'No commits yet.').slice(0, MAX_CHARS);
}

export async function gitCommit(
  root: string,
  message: string,
  files: string[],
): Promise<{ ok: boolean; output: string }> {
  if (!(await isGitRepository(root))) {
    return { ok: false, output: 'This project is not a git repository.' };
  }
  const addArgs = files.length > 0 ? ['add', '--', ...files] : ['add', '-A'];
  const add = await runGit(root, addArgs);
  if (!add.ok) {
    return { ok: false, output: add.stderr || 'git add failed' };
  }
  const commit = await runGit(root, ['-c', 'commit.gpgsign=false', 'commit', '-m', message]);
  if (!commit.ok) {
    return { ok: false, output: [commit.stdout, commit.stderr].filter(Boolean).join('\n') || 'git commit failed' };
  }
  const summary = await runGit(root, ['show', '--stat', '--oneline', '--no-color', 'HEAD']);
  return {
    ok: true,
    output: [commit.stdout, summary.stdout].filter((part) => part.trim().length > 0).join('\n'),
  };
}
