import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { PlatformClient } from '@main/platform/platform-client';

const servers: Array<ReturnType<typeof createServer>> = [];

function serve(handler: Parameters<typeof createServer>[1]): Promise<string> {
  return new Promise((resolve) => {
    const server = createServer(handler);
    servers.push(server);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        throw new Error('server did not bind');
      }
      resolve(`http://127.0.0.1:${address.port}`);
    });
  });
}

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve());
        }),
    ),
  );
});

describe('platform client', () => {
  it('verifies the download hash and size', async () => {
    const body = Buffer.from('zip-body');
    const digest = createHash('sha256').update(body).digest('hex');
    const baseUrl = await serve((request, response) => {
      if (request.url === '/api/app/skills/skl_test/download') {
        response.writeHead(200, {
          'content-type': 'application/zip',
          'x-skill-sha256': digest,
          'x-skill-version': '1.0.0',
          'x-skill-bytes': String(body.length),
        });
        response.end(body);
        return;
      }
      response.writeHead(404).end();
    });
    const client = new PlatformClient(baseUrl);
    const download = await client.download('token', 'skl_test');
    expect(download.version).toBe('1.0.0');
    expect(download.data.toString()).toBe('zip-body');
  });

  it('rejects a hash mismatch', async () => {
    const body = Buffer.from('zip-body');
    const baseUrl = await serve((_request, response) => {
      response.writeHead(200, {
        'content-type': 'application/zip',
        'x-skill-sha256': 'a'.repeat(64),
        'x-skill-version': '1.0.0',
        'x-skill-bytes': String(body.length),
      });
      response.end(body);
    });
    const client = new PlatformClient(baseUrl);
    await expect(client.download('token', 'skl_test')).rejects.toThrow(/SHA-256/);
  });

  it('maps unauthorized responses to a platform error', async () => {
    const baseUrl = await serve((_request, response) => {
      response.writeHead(401, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: 'unauthorized', message: 'Token expired' }));
    });
    const client = new PlatformClient(baseUrl);
    await expect(client.catalog('token')).rejects.toMatchObject({ code: 'PLATFORM_UNAUTHORIZED' });
  });
});
