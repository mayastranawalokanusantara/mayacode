import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export type CallbackResult = {
  code: string;
  state: string;
};

export function createVerifier(): string {
  return randomBytes(32).toString('base64url');
}

export function challengeForVerifier(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

export function createState(): string {
  return randomBytes(16).toString('base64url');
}

export function buildConnectUrl(baseUrl: string, redirectUri: string, state: string, challenge: string): string {
  const url = new URL('/connect', baseUrl);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', challenge);
  return url.toString();
}

export function parseCallback(rawUrl: string, expectedState: string): CallbackResult {
  const url = new URL(rawUrl, 'http://127.0.0.1');
  if (url.pathname !== '/callback') {
    throw new Error('Callback path is invalid');
  }
  const error = url.searchParams.get('error');
  if (error) {
    throw new Error(`Platform returned ${error}`);
  }
  const code = url.searchParams.get('code') ?? '';
  const state = url.searchParams.get('state') ?? '';
  if (!code || !state) {
    throw new Error('Callback is missing code or state');
  }
  if (state.length !== expectedState.length) {
    throw new Error('Callback state does not match');
  }
  const actual = Buffer.from(state);
  const expected = Buffer.from(expectedState);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new Error('Callback state does not match');
  }
  return { code, state };
}
