import { beforeEach, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '@main/db/database';
import {
  listProviderRecords,
  insertProvider,
  findProviderRecord,
  updateProviderRecord,
  deleteProviderRecord,
} from '@main/db/repositories/providers.repository';
import {
  listCachedModels,
  replaceCachedModels,
  clearCachedModels,
} from '@main/db/repositories/provider-models.repository';
import { maskApiKey } from '@main/providers/key-mask';
import { normalizeBaseUrl, parseModelPayload } from '@main/providers/model-parser';

function createDatabase(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db);
  return db;
}

describe('api key masking', () => {
  it('keeps a readable prefix and suffix for long keys', () => {
    expect(maskApiKey('example-key-1234567890')).toBe('exampl...7890');
  });

  it('hides short keys completely', () => {
    expect(maskApiKey('short')).toBe('*****');
  });
});

describe('model list parsing', () => {
  it('reads the OpenAI envelope and normalizes names', () => {
    const models = parseModelPayload({
      data: [
        { id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash 1017', context_window: 200000 },
        { id: 'limit-model', limit: { context: 1000000 } },
        { id: 'plain-model' },
        { id: 'limit-model', limit: { context: 1000000 } },
        { id: 'plain-model' },
        { nonsense: true },
      ],
    });
    expect(models).toHaveLength(3);
    expect(models[0]).toEqual({ id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash 1017', contextWindow: 200000 });
    expect(models[1]).toEqual({ id: 'limit-model', name: 'limit-model', contextWindow: 1000000 });
    expect(models[2]).toEqual({ id: 'plain-model', name: 'plain-model' });
  });

  it('accepts a bare array and rejects invalid payloads', () => {
    expect(parseModelPayload([{ id: 'a' }])).toHaveLength(1);
    expect(() => parseModelPayload({ nope: true })).toThrowError(/invalid model list/);
  });

  it('normalizes trailing slashes in base urls', () => {
    expect(normalizeBaseUrl('https://opencode.ai/inference/go/openai/v1/')).toBe(
      'https://opencode.ai/inference/go/openai/v1',
    );
  });
});

describe('provider repository', () => {
  let db: DatabaseSync;
  beforeEach(() => {
    db = createDatabase();
  });

  it('creates, updates, and deletes a provider', () => {
    const created = insertProvider(db, {
      name: 'Local',
      baseUrl: 'https://example.com/v1',
      apiKeyCipher: 'os:abc',
      apiKeyHint: 'abc...def',
      extraHeaders: { 'X-Test': '1' },
      presetKey: null,
    });
    expect(listProviderRecords(db)).toHaveLength(1);

    const updated = updateProviderRecord(db, created.id, { name: 'Local renamed' });
    expect(updated?.name).toBe('Local renamed');
    expect(updated?.extraHeaders).toEqual({ 'X-Test': '1' });

    deleteProviderRecord(db, created.id);
    expect(findProviderRecord(db, created.id)).toBeNull();
  });

  it('caches and clears model rows', () => {
    const provider = insertProvider(db, {
      name: 'Cache',
      baseUrl: 'https://example.com/v1',
      apiKeyCipher: 'os:abc',
      apiKeyHint: null,
      extraHeaders: {},
      presetKey: null,
    });
    replaceCachedModels(db, provider.id, [
      { id: 'b-model', name: 'B' },
      { id: 'a-model', name: 'A', contextWindow: 128000 },
    ]);
    const cached = listCachedModels(db, provider.id);
    expect(cached.map((model) => model.id)).toEqual(['a-model', 'b-model']);
    expect(cached[0]?.contextWindow).toBe(128000);

    clearCachedModels(db, provider.id);
    expect(listCachedModels(db, provider.id)).toHaveLength(0);
  });
});
