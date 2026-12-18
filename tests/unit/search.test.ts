import { createServer, type Server } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { migrate } from '@main/db/database';
import { readPreference } from '@main/db/repositories/settings.repository';
import { decryptSecret } from '@main/providers/key-vault';
import { maskApiKey } from '@main/providers/key-mask';
import { SlidingWindowRateLimiter } from '@main/search/rate-limiter';
import { SearchService } from '@main/search/search.service';
import { getSearchConfigView, seedSearchConfig, updateSearchConfig } from '@main/search/search-config.service';
import { searchTinyFish } from '@main/search/tinyfish-client';
import {
  DEFAULT_SEARCH_BASE_URL,
  SEARCH_RATE_LIMIT_PER_MINUTE,
  SEARCH_RATE_WINDOW_SECONDS,
} from '@shared/contracts/search.contract';

vi.mock('@main/providers/key-vault', () => ({
  encryptSecret: (plain: string) => `test:${Buffer.from(plain, 'utf8').toString('base64')}`,
  decryptSecret: (payload: string) => {
    if (!payload.startsWith('test:')) {
      throw new Error('unexpected cipher');
    }
    return Buffer.from(payload.slice(5), 'base64').toString('utf8');
  },
}));

const servers: Server[] = [];

function createDatabase(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db);
  return db;
}

function serve(handler: Parameters<typeof createServer>[1]): Promise<string> {
  return new Promise((resolve) => {
    const server = createServer(handler);
    servers.push(server);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        throw new Error('search test server did not bind');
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

describe('search configuration', () => {
  it('seeds the TinyFish default base URL and keeps custom URLs', () => {
    const db = createDatabase();
    seedSearchConfig(db);
    const view = getSearchConfigView(db);
    expect(view.baseUrl).toBe(DEFAULT_SEARCH_BASE_URL);
    expect(view.defaultBaseUrl).toBe(DEFAULT_SEARCH_BASE_URL);
    expect(view.hasKey).toBe(false);
    expect(view.maskedKey).toBeNull();
    expect(view.rateLimitPerMinute).toBe(SEARCH_RATE_LIMIT_PER_MINUTE);
    expect(view.rateWindowSeconds).toBe(SEARCH_RATE_WINDOW_SECONDS);

    updateSearchConfig(db, { baseUrl: 'https://search.example.com/api/' });
    seedSearchConfig(db);
    expect(getSearchConfigView(db).baseUrl).toBe('https://search.example.com/api');
    db.close();
  });

  it('validates custom URLs and stores encrypted API keys with masked hints', () => {
    const db = createDatabase();
    seedSearchConfig(db);
    expect(() => updateSearchConfig(db, { baseUrl: 'ftp://search.example.com' })).toThrow(/http or https/);
    expect(() => updateSearchConfig(db, { baseUrl: 'https://user:pass@search.example.com' })).toThrow(/credentials/);
    expect(() => updateSearchConfig(db, { baseUrl: 'https://search.example.com?x=1' })).toThrow(/query string/);

    const key = 'sk-test-search-key-1234567890';
    const updated = updateSearchConfig(db, { baseUrl: 'http://127.0.0.1:4567/custom/search/', apiKey: ` ${key} ` });
    expect(updated.baseUrl).toBe('http://127.0.0.1:4567/custom/search');
    expect(updated.hasKey).toBe(true);
    expect(updated.maskedKey).toBe(maskApiKey(key));
    const stored = readPreference(db, 'search.apiKeyCipher');
    expect(stored).toBeTruthy();
    expect(stored).not.toContain(key);
    expect(decryptSecret(stored ?? '')).toBe(key);

    const cleared = updateSearchConfig(db, { apiKey: null });
    expect(cleared.hasKey).toBe(false);
    expect(cleared.maskedKey).toBeNull();
    db.close();
  });
});

describe('search rate limiter', () => {
  it('allows 30 searches per minute and waits for the sliding window to open', async () => {
    let now = 0;
    const waits: number[] = [];
    const limiter = new SlidingWindowRateLimiter(
      SEARCH_RATE_LIMIT_PER_MINUTE,
      SEARCH_RATE_WINDOW_SECONDS * 1000,
      {
        now: () => now,
        sleep: async (ms) => {
          waits.push(ms);
          now += ms;
        },
      },
    );
    for (let index = 0; index < SEARCH_RATE_LIMIT_PER_MINUTE; index += 1) {
      await limiter.acquire();
    }
    expect(waits).toEqual([]);
    await limiter.acquire();
    expect(waits).toEqual([SEARCH_RATE_WINDOW_SECONDS * 1000]);
    await limiter.acquire();
    expect(waits).toEqual([SEARCH_RATE_WINDOW_SECONDS * 1000]);
  });

  it('rejects when the request is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const limiter = new SlidingWindowRateLimiter(SEARCH_RATE_LIMIT_PER_MINUTE, SEARCH_RATE_WINDOW_SECONDS * 1000);
    await expect(limiter.acquire(controller.signal)).rejects.toMatchObject({ code: 'RUN_ABORTED' });
  });
});

describe('TinyFish search client', () => {
  it('sends query filters and X-API-Key to a custom base URL path', async () => {
    let captured: { method?: string; url?: URL; apiKey?: string | string[] } = {};
    const baseUrl = await serve((request, response) => {
      captured = {
        method: request.method,
        url: new URL(request.url ?? '/', 'http://127.0.0.1'),
        apiKey: request.headers['x-api-key'],
      };
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(
        JSON.stringify({
          query: 'tinyfish search',
          results: [
            {
              position: 1,
              site_name: 'docs.tinyfish.ai',
              title: 'TinySearch API Reference',
              snippet: 'Ranked results with titles and URLs.',
              url: 'https://docs.tinyfish.ai/tinysearch/api/search',
            },
            {
              position: 2,
              title: 'Second result',
              url: 'https://example.com/second',
              snippet: '',
            },
          ],
          total_results: 2,
          page: 1,
        }),
      );
    });

    const result = await searchTinyFish(`${baseUrl}/custom/search`, 'sk-secret', {
      query: 'tinyfish search',
      purpose: 'Find documentation',
      domainType: 'news',
      recencyMinutes: 60,
      includeDomains: 'docs.tinyfish.ai',
      excludeDomains: 'spam.example',
      location: 'id',
      language: 'ID',
      page: 1,
    });

    expect(captured.method).toBe('GET');
    expect(captured.url?.pathname).toBe('/custom/search');
    expect(captured.apiKey).toBe('sk-secret');
    expect(captured.url?.searchParams.get('query')).toBe('tinyfish search');
    expect(captured.url?.searchParams.get('purpose')).toBe('Find documentation');
    expect(captured.url?.searchParams.get('domain_type')).toBe('news');
    expect(captured.url?.searchParams.get('recency_minutes')).toBe('60');
    expect(captured.url?.searchParams.get('include_domains')).toBe('docs.tinyfish.ai');
    expect(captured.url?.searchParams.get('exclude_domains')).toBe('spam.example');
    expect(captured.url?.searchParams.get('location')).toBe('ID');
    expect(captured.url?.searchParams.get('language')).toBe('id');
    expect(captured.url?.searchParams.get('page')).toBe('1');
    expect(result.totalResults).toBe(2);
    expect(result.results[0]).toMatchObject({
      position: 1,
      siteName: 'docs.tinyfish.ai',
      title: 'TinySearch API Reference',
      url: 'https://docs.tinyfish.ai/tinysearch/api/search',
      snippet: 'Ranked results with titles and URLs.',
    });
    expect(result.results[1]).toMatchObject({ position: 2, siteName: '', snippet: '' });
  });

  it('maps upstream rate limits and auth failures to clear search errors', async () => {
    const rateLimited = await serve((_request, response) => {
      response.writeHead(429, { 'content-type': 'application/json', 'retry-after': '12' });
      response.end(
        JSON.stringify({
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Rate limit exceeded',
            details: { limit: 30, unit: 'requests', window_seconds: 60 },
          },
        }),
      );
    });
    await expect(searchTinyFish(rateLimited, 'sk-secret', { query: 'test' })).rejects.toMatchObject({
      code: 'SEARCH_RATE_LIMITED',
      message: expect.stringContaining('12 seconds'),
    });

    const unauthorized = await serve((_request, response) => {
      response.writeHead(401, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: { code: 'INVALID_API_KEY', message: 'Invalid key' } }));
    });
    await expect(searchTinyFish(unauthorized, 'sk-secret', { query: 'test' })).rejects.toMatchObject({
      code: 'SEARCH_ERROR',
      message: expect.stringContaining('Settings > Search'),
    });

    const daily = await serve((_request, response) => {
      response.writeHead(429, { 'content-type': 'application/json' });
      response.end(
        JSON.stringify({
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            details: { reason: 'free_allowance_exhausted', window_seconds: 86400 },
          },
        }),
      );
    });
    await expect(searchTinyFish(daily, 'sk-secret', { query: 'test' })).rejects.toMatchObject({
      code: 'SEARCH_RATE_LIMITED',
      message: expect.stringContaining('00:00 UTC'),
    });

    const invalid = await serve((_request, response) => {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ unexpected: true }));
    });
    await expect(searchTinyFish(invalid, 'sk-secret', { query: 'test' })).rejects.toMatchObject({
      code: 'SEARCH_ERROR',
      message: expect.stringContaining('missing results'),
    });
  });
});

describe('search service', () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = createDatabase();
  });

  it('requires a key, decrypts the stored key, and runs connection tests', async () => {
    const service = new SearchService(db);
    await expect(service.search({ query: 'test' })).rejects.toMatchObject({ code: 'SEARCH_NOT_CONFIGURED' });

    let seenKey = '';
    const baseUrl = await serve((request, response) => {
      seenKey = String(request.headers['x-api-key'] ?? '');
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(
        JSON.stringify({
          query: 'TinyFish search API',
          results: [
            {
              position: 1,
              site_name: 'docs.tinyfish.ai',
              title: 'TinySearch API Reference',
              snippet: 'Search API docs',
              url: 'https://docs.tinyfish.ai/tinysearch/api/search',
            },
          ],
          total_results: 1,
          page: 0,
        }),
      );
    });
    service.updateConfig({ baseUrl, apiKey: 'sk-service-key' });
    const result = await service.search({ query: 'TinyFish search API' });
    expect(seenKey).toBe('sk-service-key');
    expect(result.results).toHaveLength(1);

    const tested = await service.testConnection();
    expect(tested.ok).toBe(true);
    expect(tested.resultCount).toBe(1);

    service.updateConfig({ apiKey: null });
    const missing = await service.testConnection();
    expect(missing.ok).toBe(false);
    expect(missing.error).toContain('Settings > Search');
    db.close();
  });
});
