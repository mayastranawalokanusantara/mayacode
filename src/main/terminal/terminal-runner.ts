import { spawn, type ChildProcess } from 'node:child_process';
import { resolveShell, type ShellAdapter } from './shell-adapter';

export type TerminalStream = 'stdout' | 'stderr';

export type TerminalRunResult = {
  command: string;
  cwd: string;
  exitCode: number;
  durationMs: number;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  aborted: boolean;
  truncated: boolean;
  shell: string;
};

export type TerminalRunInput = {
  command: string;
  cwd: string;
  timeoutSeconds: number;
  signal?: AbortSignal;
  onData?: (stream: TerminalStream, chunk: string) => void;
  shell?: ShellAdapter;
};

const MAX_OUTPUT_CHARS = 100_000;
const SENSITIVE_ENV = /(^|_)(TOKEN|SECRET|PASSWORD|PASSWD|KEY|CREDENTIAL|AUTH|COOKIE|SESSION)(_|$)/i;

export function sanitizedEnvironment(source: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined || SENSITIVE_ENV.test(key)) {
      continue;
    }
    environment[key] = value;
  }
  return environment;
}

function killTree(child: ChildProcess, platform: NodeJS.Platform): void {
  if (!child.pid) {
    return;
  }
  if (platform === 'win32') {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
    return;
  }
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    child.kill('SIGTERM');
  }
  setTimeout(() => {
    if (child.exitCode === null) {
      try {
        process.kill(-child.pid!, 'SIGKILL');
      } catch {
        child.kill('SIGKILL');
      }
    }
  }, 800).unref();
}

export async function runTerminalCommand(input: TerminalRunInput): Promise<TerminalRunResult> {
  const command = input.command.trim();
  if (command.length === 0) {
    throw new Error('Command cannot be empty');
  }
  const shell = input.shell ?? resolveShell();
  const timeoutMs = Math.min(Math.max(input.timeoutSeconds, 1), 300) * 1000;
  const startedAt = Date.now();
  let stdout = '';
  let stderr = '';
  let truncated = false;
  let timedOut = false;
  let aborted = false;

  return new Promise<TerminalRunResult>((resolve) => {
    const child = spawn(shell.file, shell.args(command), {
      cwd: input.cwd,
      env: sanitizedEnvironment(),
      detached: process.platform !== 'win32',
      windowsHide: true,
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const append = (stream: TerminalStream, chunk: Buffer): void => {
      const text = chunk.toString('utf8');
      if (stdout.length + stderr.length >= MAX_OUTPUT_CHARS) {
        truncated = true;
        return;
      }
      if (stream === 'stdout') {
        stdout += text;
      } else {
        stderr += text;
      }
      input.onData?.(stream, text);
    };

    child.stdout?.on('data', (chunk: Buffer) => append('stdout', chunk));
    child.stderr?.on('data', (chunk: Buffer) => append('stderr', chunk));

    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child, process.platform);
    }, timeoutMs);

    const abortListener = (): void => {
      aborted = true;
      killTree(child, process.platform);
    };
    input.signal?.addEventListener('abort', abortListener, { once: true });

    const finish = (exitCode: number | null): void => {
      clearTimeout(timer);
      input.signal?.removeEventListener('abort', abortListener);
      resolve({
        command,
        cwd: input.cwd,
        exitCode: exitCode ?? -1,
        durationMs: Date.now() - startedAt,
        stdout,
        stderr,
        timedOut,
        aborted,
        truncated,
        shell: shell.label,
      });
    };

    child.on('error', (error) => {
      stderr += error.message;
      finish(-1);
    });
    child.on('close', (code) => finish(code));
  });
}
