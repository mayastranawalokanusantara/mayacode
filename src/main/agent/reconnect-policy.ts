import { ServiceError } from '../errors';

export const RECONNECT_WINDOW_MS = 60 * 60 * 1000;
export const RECONNECT_BASE_MS = 2_000;
export const RECONNECT_MAX_MS = 30_000;

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504, 529]);
const RETRYABLE_MESSAGE =
  /connection|fetch failed|socket hang up|econnreset|econnrefused|enotfound|eai_again|etimedout|terminated|premature close|other side closed|und_err|interrupted|network|stream error/i;

function errorStatus(error: unknown): number | undefined {
  const status = (error as { status?: unknown }).status;
  if (typeof status === 'number') {
    return status;
  }
  const cause = (error as { cause?: unknown }).cause;
  const causeStatus = (cause as { status?: unknown } | undefined)?.status;
  return typeof causeStatus === 'number' ? causeStatus : undefined;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    const cause = (error as { cause?: unknown }).cause;
    return [error.message, cause instanceof Error ? cause.message : ''].filter(Boolean).join(' ');
  }
  return String(error);
}

export function isRetryableProviderError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  if (error instanceof ServiceError) {
    return false;
  }
  const name = (error as { name?: unknown }).name;
  if (name === 'AbortError') {
    return false;
  }
  const status = errorStatus(error);
  if (status !== undefined) {
    return RETRYABLE_STATUS.has(status);
  }
  if (typeof name === 'string' && name.includes('APIConnection')) {
    return true;
  }
  return RETRYABLE_MESSAGE.test(errorMessage(error));
}

export function reconnectDelayMs(attempt: number): number {
  const exponent = Math.max(1, attempt) - 1;
  return Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** exponent);
}

export function reconnectWindowExceeded(startedAt: number, now: number, nextDelayMs: number): boolean {
  return now - startedAt + nextDelayMs > RECONNECT_WINDOW_MS;
}

export function sleepWithAbort(ms: number, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(true);
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}
