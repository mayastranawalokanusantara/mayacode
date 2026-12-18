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

  it('keeps premium skills and premium features in separate catalog arrays', async () => {
    const baseUrl = await serve((request, response) => {
      response.writeHead(200, { 'content-type': 'application/json' });
      if (request.url === '/api/app/catalog') {
        response.end(
          JSON.stringify({
            skills: [
              {
                id: 'skl_skill',
                slug: 'e2e-premium',
                name: 'E2E Premium',
                summary: 'Agent skill',
                description: 'Agent skill fixture',
                priceIdr: 49000,
                trialDays: 7,
                version: '1.0.0',
                access: {
                  skillId: 'skl_skill',
                  active: true,
                  source: 'paid',
                  endsAt: new Date(Date.now() + 60_000).toISOString(),
                  trialAvailable: false,
                  trialDays: 7,
                },
              },
            ],
            features: [
              {
                id: 'skl_feature',
                slug: 'document-media-workspace',
                name: 'Document and Media Workspace',
                summary: 'Workspace feature',
                description: 'Workspace feature fixture',
                priceIdr: 99000,
                trialDays: 7,
                version: '1.0.0',
                access: {
                  skillId: 'skl_feature',
                  active: true,
                  source: 'paid',
                  endsAt: new Date(Date.now() + 60_000).toISOString(),
                  trialAvailable: false,
                  trialDays: 7,
                },
              },
            ],
          }),
        );
        return;
      }
      if (request.url === '/api/public/skills') {
        response.end(
          JSON.stringify({
            skills: [
              {
                id: 'skl_skill',
                slug: 'e2e-premium',
                name: 'E2E Premium',
                kind: 'skill',
                summary: 'Agent skill',
                description: 'Agent skill fixture',
                priceIdr: 49000,
                trialDays: 7,
                version: '1.0.0',
                updatedAt: new Date().toISOString(),
              },
            ],
            features: [
              {
                id: 'skl_feature',
                slug: 'document-media-workspace',
                name: 'Document and Media Workspace',
                kind: 'feature',
                summary: 'Workspace feature',
                description: 'Workspace feature fixture',
                priceIdr: 99000,
                trialDays: 7,
                version: '1.0.0',
                updatedAt: new Date().toISOString(),
              },
            ],
          }),
        );
        return;
      }
      response.end(JSON.stringify({}));
    });
    const client = new PlatformClient(baseUrl);
    const signedIn = await client.catalog('token');
    expect(signedIn.skills.map((item) => [item.slug, item.kind])).toEqual([['e2e-premium', 'skill']]);
    expect(signedIn.features.map((item) => [item.slug, item.kind])).toEqual([['document-media-workspace', 'feature']]);
    const publicCatalog = await client.publicCatalog();
    expect(publicCatalog.skills.map((item) => [item.slug, item.kind])).toEqual([['e2e-premium', 'skill']]);
    expect(publicCatalog.features.map((item) => [item.slug, item.kind])).toEqual([['document-media-workspace', 'feature']]);
    expect(publicCatalog.features[0]?.access.active).toBe(false);
  });
});
