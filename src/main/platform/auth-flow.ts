import { createServer, type Server } from 'node:http';
import { shell } from 'electron';
import { ServiceError } from '../errors';
import { logger } from '../logging/logger';
import { buildConnectUrl, challengeForVerifier, createState, createVerifier, parseCallback } from './auth-pkce';
import { PlatformClient } from './platform-client';

const LOGIN_TIMEOUT_MS = 5 * 60 * 1000;

export async function loginWithBrowser(baseUrl: string, client: PlatformClient): Promise<{ token: string }> {
  const verifier = createVerifier();
  const challenge = challengeForVerifier(verifier);
  const state = createState();

  const callback = await createCallbackServer(state, verifier, client);
  const connectUrl = buildConnectUrl(baseUrl, callback.redirectUri, state, challenge);
  try {
    await shell.openExternal(connectUrl);
  } catch (error) {
    callback.close();
    throw new ServiceError(
      'PLATFORM_UNREACHABLE',
      'The system browser could not be opened',
      error instanceof Error ? error.message : undefined,
    );
  }
  return callback.result;
}

type CallbackHandle = {
  redirectUri: string;
  result: Promise<{ token: string }>;
  close: () => void;
};

function createCallbackServer(expectedState: string, verifier: string, client: PlatformClient): Promise<CallbackHandle> {
  return new Promise((resolve, reject) => {
    let outerSettled = false;
    let resultSettled = false;
    let server: Server | null = null;
    let resolveLogin: (value: { token: string }) => void = () => undefined;
    let rejectLogin: (error: unknown) => void = () => undefined;

    const result = new Promise<{ token: string }>((resolveResult, rejectResult) => {
      resolveLogin = resolveResult;
      rejectLogin = rejectResult;
    });

    const fail = (error: unknown): void => {
      if (resultSettled) {
        return;
      }
      resultSettled = true;
      clearTimeout(timer);
      server?.close();
      const normalized = error instanceof ServiceError ? error : new ServiceError('PLATFORM_UNAUTHORIZED', messageOf(error));
      rejectLogin(normalized);
      if (!outerSettled) {
        outerSettled = true;
        reject(normalized);
      }
    };

    const timer = setTimeout(() => {
      fail(new ServiceError('PLATFORM_LOGIN_TIMEOUT', 'Platform login timed out'));
    }, LOGIN_TIMEOUT_MS);

    server = createServer((request, response) => {
      try {
        const address = server?.address();
        const port = address && typeof address !== 'string' ? address.port : 0;
        const requestUrl = new URL(request.url ?? '/', `http://127.0.0.1:${port}`);
        if (requestUrl.pathname !== '/callback') {
          response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
          response.end('Not found');
          return;
        }
        const parsed = parseCallback(requestUrl.toString(), expectedState);
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        response.end(
          '<!doctype html><html><body style="font-family:system-ui;background:#fafafa;color:#111;display:grid;place-items:center;height:100vh;margin:0"><main style="text-align:center"><h1 style="font-size:18px">Mayacode is connected</h1><p style="color:#71717a;font-size:13px">You can close this window and return to the app.</p></main></body></html>',
        );
        if (resultSettled) {
          return;
        }
        clearTimeout(timer);
        client
          .exchange(parsed.code, verifier)
          .then((token) => {
            if (resultSettled) return;
            resultSettled = true;
            resolveLogin({ token: token.token });
            server?.close();
          })
          .catch((error) => {
            fail(error);
          });
      } catch (error) {
        response.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
        response.end('The login callback is invalid. Return to Mayacode and try again.');
        fail(error);
      }
    });

    server.on('error', (error) => {
      fail(new ServiceError('PLATFORM_UNREACHABLE', 'The login callback server could not start', messageOf(error)));
    });

    server.listen(0, '127.0.0.1', () => {
      const address = server?.address();
      if (!address || typeof address === 'string') {
        fail(new ServiceError('INTERNAL', 'The login callback port is unavailable'));
        return;
      }
      const redirectUri = `http://127.0.0.1:${address.port}/callback`;
      logger.info('platform login callback listening', { port: address.port });
      outerSettled = true;
      resolve({
        redirectUri,
        result,
        close: () => {
          clearTimeout(timer);
          server?.close();
          if (!resultSettled) {
            resultSettled = true;
            rejectLogin(new ServiceError('PLATFORM_LOGIN_TIMEOUT', 'Platform login was cancelled'));
          }
        },
      });
    });
  });
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Unexpected login failure';
}
