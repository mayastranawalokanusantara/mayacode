import type { ModelInfo, ProviderInput, ProviderTestResult, ProviderUpdate, ProviderView } from '@shared/contracts/provider.contract';
import type { Database } from '../db/database';
import {
  deleteProviderRecord,
  findProviderByPreset,
  findProviderRecord,
  insertProvider,
  listProviderRecords,
  updateProviderRecord,
  type ProviderRecord,
} from '../db/repositories/providers.repository';
import { clearCachedModels, listCachedModels, replaceCachedModels } from '../db/repositories/provider-models.repository';
import { readPreference, writePreference } from '../db/repositories/settings.repository';
import { ServiceError } from '../errors';
import { encryptSecret } from './key-vault';
import { maskApiKey } from './key-mask';
import { fetchProviderModels } from './model-catalog.service';
import { normalizeBaseUrl } from './model-parser';

const PRESETS: Array<{
  presetKey: string;
  name: string;
  baseUrl: string;
}> = [
  { presetKey: 'opencode-go', name: 'OpenCode Go', baseUrl: 'https://opencode.ai/inference/go/openai/v1' },
  { presetKey: 'deepseek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1' },
  { presetKey: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
];

export function seedPresetProviders(db: Database): void {
  if (readPreference(db, 'providers.seeded') === '1') {
    return;
  }
  for (const preset of PRESETS) {
    if (findProviderByPreset(db, preset.presetKey)) {
      continue;
    }
    insertProvider(db, {
      name: preset.name,
      baseUrl: preset.baseUrl,
      apiKeyCipher: null,
      apiKeyHint: null,
      extraHeaders: {},
      presetKey: preset.presetKey,
    });
  }
  writePreference(db, 'providers.seeded', '1');
}

function toView(record: ProviderRecord): ProviderView {
  return {
    id: record.id,
    name: record.name,
    baseUrl: record.baseUrl,
    hasKey: Boolean(record.apiKeyCipher),
    maskedKey: record.apiKeyHint,
    extraHeaders: record.extraHeaders,
    presetKey: record.presetKey,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function validateBaseUrl(baseUrl: string): string {
  const normalized = normalizeBaseUrl(baseUrl);
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new ServiceError('INVALID_INPUT', 'Base URL must be a valid URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ServiceError('INVALID_INPUT', 'Base URL must use http or https');
  }
  return normalized;
}

function sanitizeHeaders(headers: Record<string, string> | undefined): Record<string, string> {
  if (!headers) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    const cleanKey = key.trim();
    if (cleanKey.length === 0 || cleanKey.length > 80) {
      continue;
    }
    if (/^(authorization|api-key|x-api-key)$/i.test(cleanKey)) {
      continue;
    }
    result[cleanKey] = String(value).slice(0, 400);
  }
  return result;
}

export function listProviderViews(db: Database): ProviderView[] {
  return listProviderRecords(db).map(toView);
}

export function createProvider(db: Database, input: ProviderInput): ProviderView {
  const name = input.name.trim();
  if (name.length === 0 || name.length > 80) {
    throw new ServiceError('INVALID_INPUT', 'Provider name must be 1 to 80 characters');
  }
  const baseUrl = validateBaseUrl(input.baseUrl);
  const apiKey = input.apiKey?.trim();
  const record = insertProvider(db, {
    name,
    baseUrl,
    apiKeyCipher: apiKey ? encryptSecret(apiKey) : null,
    apiKeyHint: apiKey ? maskApiKey(apiKey) : null,
    extraHeaders: sanitizeHeaders(input.extraHeaders),
    presetKey: input.presetKey ?? null,
  });
  return toView(record);
}

export function updateProvider(db: Database, id: string, patch: ProviderUpdate): ProviderView {
  const existing = findProviderRecord(db, id);
  if (!existing) {
    throw new ServiceError('NOT_FOUND', 'Provider not found', id);
  }
  let apiKeyCipher: string | null | undefined;
  let apiKeyHint: string | null | undefined;
  if (patch.apiKey === null) {
    apiKeyCipher = null;
    apiKeyHint = null;
  } else if (typeof patch.apiKey === 'string' && patch.apiKey.trim().length > 0) {
    const key = patch.apiKey.trim();
    apiKeyCipher = encryptSecret(key);
    apiKeyHint = maskApiKey(key);
  }

  const name = patch.name?.trim();
  if (name !== undefined && (name.length === 0 || name.length > 80)) {
    throw new ServiceError('INVALID_INPUT', 'Provider name must be 1 to 80 characters');
  }

  const record = updateProviderRecord(db, id, {
    ...(name !== undefined ? { name } : {}),
    ...(patch.baseUrl !== undefined ? { baseUrl: validateBaseUrl(patch.baseUrl) } : {}),
    ...(apiKeyCipher !== undefined ? { apiKeyCipher, apiKeyHint } : {}),
    ...(patch.extraHeaders !== undefined ? { extraHeaders: sanitizeHeaders(patch.extraHeaders) } : {}),
  });
  if (!record) {
    throw new ServiceError('NOT_FOUND', 'Provider not found', id);
  }
  return toView(record);
}

export function removeProvider(db: Database, id: string): void {
  if (!findProviderRecord(db, id)) {
    throw new ServiceError('NOT_FOUND', 'Provider not found', id);
  }
  deleteProviderRecord(db, id);
}

export async function testProvider(db: Database, id: string): Promise<ProviderTestResult> {
  const record = findProviderRecord(db, id);
  if (!record) {
    throw new ServiceError('NOT_FOUND', 'Provider not found', id);
  }
  if (!record.apiKeyCipher) {
    return { ok: false, error: 'No API key stored for this provider' };
  }
  try {
    const models = await fetchProviderModels(record);
    replaceCachedModels(db, id, models);
    return { ok: true, modelCount: models.length };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Connection test failed' };
  }
}

export async function listProviderModels(db: Database, id: string, refresh: boolean): Promise<ModelInfo[]> {
  const record = findProviderRecord(db, id);
  if (!record) {
    throw new ServiceError('NOT_FOUND', 'Provider not found', id);
  }
  if (!refresh) {
    const cached = listCachedModels(db, id);
    if (cached.length > 0 && cached.some((model) => model.contextWindow)) {
      return cached;
    }
  }
  const models = await fetchProviderModels(record);
  replaceCachedModels(db, id, models);
  return models;
}

export function clearProviderModels(db: Database, id: string): void {
  clearCachedModels(db, id);
}
