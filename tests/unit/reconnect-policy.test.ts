import { describe, expect, it } from 'vitest';
import {
  RECONNECT_WINDOW_MS,
  isRetryableProviderError,
  reconnectDelayMs,
  reconnectWindowExceeded,
  sleepWithAbort,
} from '@main/agent/reconnect-policy';
import { ServiceError } from '@main/errors';

function statusError(status: number): Error {
  const error = new Error(`HTTP ${status}`);
  (error as { status?: number }).status = status;
  return error;
}

describe('provider reconnect policy', () => {
  it('retries transient network, timeout, rate limit, and server failures', () => {
    expect(isRetryableProviderError(statusError(408))).toBe(true);
    expect(isRetryableProviderError(statusError(429))).toBe(true);
    expect(isRetryableProviderError(statusError(500))).toBe(true);
    expect(isRetryableProviderError(statusError(502))).toBe(true);
    expect(isRetryableProviderError(statusError(503))).toBe(true);
    expect(isRetryableProviderError(statusError(504))).toBe(true);
    expect(isRetryableProviderError(statusError(529))).toBe(true);
    expect(
      isRetryableProviderError(Object.assign(new Error('Connection error.'), { name: 'APIConnectionError' })),
    ).toBe(true);
    expect(isRetryableProviderError(new Error('fetch failed'))).toBe(true);
    expect(isRetryableProviderError(new Error('socket hang up'))).toBe(true);
    expect(isRetryableProviderError(new Error('read ECONNRESET'))).toBe(true);
    expect(isRetryableProviderError(new Error('connect ECONNREFUSED'))).toBe(true);
    expect(isRetryableProviderError(new Error('provider connection interrupted'))).toBe(true);
  });

  it('fails fast for auth, validation, aborts, and application errors', () => {
    expect(isRetryableProviderError(statusError(400))).toBe(false);
    expect(isRetryableProviderError(statusError(401))).toBe(false);
    expect(isRetryableProviderError(statusError(403))).toBe(false);
    expect(isRetryableProviderError(statusError(404))).toBe(false);
    expect(isRetryableProviderError(statusError(422))).toBe(false);
    expect(isRetryableProviderError(Object.assign(new Error('aborted'), { name: 'AbortError' }))).toBe(false);
    expect(isRetryableProviderError(new ServiceError('PREMIUM_REQUIRED', 'Locked skill'))).toBe(false);
    expect(isRetryableProviderError('not an error')).toBe(false);
  });

  it('backs off exponentially and caps at thirty seconds', () => {
    expect(reconnectDelayMs(1)).toBe(2_000);
    expect(reconnectDelayMs(2)).toBe(4_000);
    expect(reconnectDelayMs(3)).toBe(8_000);
    expect(reconnectDelayMs(4)).toBe(16_000);
    expect(reconnectDelayMs(5)).toBe(30_000);
    expect(reconnectDelayMs(100)).toBe(30_000);
  });

  it('caps the reconnect window at sixty minutes', () => {
    const startedAt = 1_000_000;
    expect(RECONNECT_WINDOW_MS).toBe(60 * 60 * 1000);
    expect(reconnectWindowExceeded(startedAt, startedAt + 59 * 60 * 1000, 1_000)).toBe(false);
    expect(reconnectWindowExceeded(startedAt, startedAt + 60 * 60 * 1000, 1_000)).toBe(true);
  });

  it('wakes a pending retry immediately when the run is stopped', async () => {
    const controller = new AbortController();
    const pending = sleepWithAbort(60_000, controller.signal);
    controller.abort();
    await expect(pending).resolves.toBe(false);
  });
});
