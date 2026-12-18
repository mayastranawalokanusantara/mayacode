import {
  SEARCH_RATE_LIMIT_PER_MINUTE,
  SEARCH_RATE_WINDOW_SECONDS,
  type SearchConfigPatch,
  type SearchConfigView,
  type SearchTestResult,
  type WebSearchQuery,
  type WebSearchResponse,
} from '@shared/contracts/search.contract';
import type { Database } from '../db/database';
import { ServiceError } from '../errors';
import { decryptSecret } from '../providers/key-vault';
import { SlidingWindowRateLimiter } from './rate-limiter';
import { getSearchConfigView, getSearchConnection, seedSearchConfig, updateSearchConfig } from './search-config.service';
import { searchTinyFish } from './tinyfish-client';

export type SearchExecutionOptions = {
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
};

export class SearchService {
  private readonly limiter: SlidingWindowRateLimiter;

  constructor(
    private readonly db: Database,
    limiter?: SlidingWindowRateLimiter,
  ) {
    seedSearchConfig(db);
    this.limiter =
      limiter ??
      new SlidingWindowRateLimiter(
        SEARCH_RATE_LIMIT_PER_MINUTE,
        SEARCH_RATE_WINDOW_SECONDS * 1000,
      );
  }

  config(): SearchConfigView {
    return getSearchConfigView(this.db);
  }

  updateConfig(patch: SearchConfigPatch): SearchConfigView {
    return updateSearchConfig(this.db, patch);
  }

  async search(input: WebSearchQuery, options: SearchExecutionOptions = {}): Promise<WebSearchResponse> {
    const connection = getSearchConnection(this.db);
    if (!connection.apiKeyCipher) {
      throw new ServiceError('SEARCH_NOT_CONFIGURED', 'Search API key is not configured. Add it in Settings > Search.');
    }
    let apiKey: string;
    try {
      apiKey = decryptSecret(connection.apiKeyCipher);
    } catch {
      throw new ServiceError(
        'SEARCH_ERROR',
        'Stored search API key cannot be decrypted. Re-enter it in Settings > Search.',
      );
    }
    await this.limiter.acquire(options.signal);
    return searchTinyFish(connection.baseUrl, apiKey, input, {
      ...(options.signal ? { signal: options.signal } : {}),
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    });
  }

  async testConnection(options: { fetchImpl?: typeof fetch } = {}): Promise<SearchTestResult> {
    const started = Date.now();
    try {
      const response = await this.search(
        {
          query: 'TinyFish search API',
          purpose: 'Verify the configured Mayacode search connection',
        },
        options,
      );
      return { ok: true, resultCount: response.results.length, latencyMs: Date.now() - started };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Search connection test failed' };
    }
  }
}
