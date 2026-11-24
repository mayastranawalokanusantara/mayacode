const SECRET_PATTERNS: RegExp[] = [
  /oc_sk_[A-Za-z0-9_-]{8,}/g,
  /sk-[A-Za-z0-9_-]{16,}/g,
  /ghp_[A-Za-z0-9]{20,}/g,
  /github_pat_[A-Za-z0-9_]{20,}/g,
  /Bearer\s+[A-Za-z0-9._-]{8,}/gi,
];

export function redact(input: unknown): string {
  let text: string;
  if (typeof input === 'string') {
    text = input;
  } else {
    try {
      text = JSON.stringify(input);
    } catch {
      text = String(input);
    }
  }
  return SECRET_PATTERNS.reduce((acc, pattern) => acc.replace(pattern, '[redacted]'), text);
}

type LogLevel = 'info' | 'warn' | 'error';

function write(level: LogLevel, message: string, meta?: unknown): void {
  const line = `[mayacode] ${message}`;
  if (level === 'error') {
    console.error(line, meta === undefined ? '' : redact(meta));
    return;
  }
  if (level === 'warn') {
    console.warn(line, meta === undefined ? '' : redact(meta));
    return;
  }
  console.log(line, meta === undefined ? '' : redact(meta));
}

export const logger = {
  info: (message: string, meta?: unknown) => write('info', message, meta),
  warn: (message: string, meta?: unknown) => write('warn', message, meta),
  error: (message: string, meta?: unknown) => write('error', message, meta),
};
