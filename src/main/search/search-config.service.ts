import {
  DEFAULT_SEARCH_BASE_URL,
  SEARCH_RATE_LIMIT_PER_MINUTE,
  SEARCH_RATE_WINDOW_SECONDS,
  type SearchConfigPatch,
  type SearchConfigView,
} from '@shared/contracts/search.contract';
import type { Database } from '../db/database';
import { readPreference, writePreference } from '../db/repositories/settings.repository';
import { ServiceError } from '../errors';
import { maskApiKey } from '../providers/key-mask';
import { encryptSecret } from '../providers/key-vault';

const KEY_BASE_URL = 'search.baseUrl';
const KEY_API_KEY_CIPHER = 'search.apiKeyCipher';
const KEY_API_KEY_HINT = 'search.apiKeyHint';

export type SearchConnection = {
  baseUrl: string;
  apiKeyCipher: string | null;
};

export function seedSearchConfig(db: Database): void {
  const current = readPreference(db, KEY_BASE_URL);
  if (!current || current.trim().length === 0) {
    writePreference(db, KEY_BASE_URL, DEFAULT_SEARCH_BASE_URL);
  }
}

export function normalizeSearchBaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new ServiceError('INVALID_INPUT', 'Search API base URL is required');
  }
  if (trimmed.length > 400) {
    throw new ServiceError('INVALID_INPUT', 'Search API base URL is too long');
  }
  const normalized = trimmed.replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new ServiceError('INVALID_INPUT', 'Search API base URL must be a valid URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ServiceError('INVALID_INPUT', 'Search API base URL must use http or https');
  }
  if (parsed.username || parsed.password) {
    throw new ServiceError('INVALID_INPUT', 'Search API base URL must not include credentials');
  }
  if (parsed.search || parsed.hash) {
    throw new ServiceError('INVALID_INPUT', 'Search API base URL must not include a query string or hash');
  }
  return normalized;
}

export function getSearchConfigView(db: Database): SearchConfigView {
  const seeded = readPreference(db, KEY_BASE_URL);
  const baseUrl = seeded && seeded.trim().length > 0 ? seeded : DEFAULT_SEARCH_BASE_URL;
  const cipher = readPreference(db, KEY_API_KEY_CIPHER);
  const hint = readPreference(db, KEY_API_KEY_HINT);
  return {
    baseUrl,
    defaultBaseUrl: DEFAULT_SEARCH_BASE_URL,
    hasKey: Boolean(cipher),
    maskedKey: cipher ? hint || 'stored' : null,
    rateLimitPerMinute: SEARCH_RATE_LIMIT_PER_MINUTE,
    rateWindowSeconds: SEARCH_RATE_WINDOW_SECONDS,
  };
}

export function getSearchConnection(db: Database): SearchConnection {
  const seeded = readPreference(db, KEY_BASE_URL);
  return {
    baseUrl: seeded && seeded.trim().length > 0 ? seeded : DEFAULT_SEARCH_BASE_URL,
    apiKeyCipher: readPreference(db, KEY_API_KEY_CIPHER) || null,
  };
}

export function updateSearchConfig(db: Database, patch: SearchConfigPatch): SearchConfigView {
  if (patch.baseUrl !== undefined) {
    writePreference(db, KEY_BASE_URL, normalizeSearchBaseUrl(patch.baseUrl));
  }
  if (patch.apiKey === null) {
    writePreference(db, KEY_API_KEY_CIPHER, '');
    writePreference(db, KEY_API_KEY_HINT, '');
  } else if (typeof patch.apiKey === 'string') {
    const key = patch.apiKey.trim();
    if (key.length > 400) {
      throw new ServiceError('INVALID_INPUT', 'Search API key is too long');
    }
    if (key.length > 0) {
      writePreference(db, KEY_API_KEY_CIPHER, encryptSecret(key));
      writePreference(db, KEY_API_KEY_HINT, maskApiKey(key));
    }
  }
  return getSearchConfigView(db);
}
