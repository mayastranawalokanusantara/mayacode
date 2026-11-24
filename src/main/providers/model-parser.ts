import type { ModelInfo } from '@shared/contracts/provider.contract';
import { ServiceError } from '../errors';

type ModelPayload = {
  id?: unknown;
  name?: unknown;
  display_name?: unknown;
  context_window?: unknown;
  context_length?: unknown;
  limit?: { context?: unknown };
  top_provider?: { context_length?: unknown };
};

export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '');
}

function modelName(entry: ModelPayload, id: string): string {
  if (typeof entry.name === 'string' && entry.name.trim().length > 0) {
    return entry.name;
  }
  if (typeof entry.display_name === 'string' && entry.display_name.trim().length > 0) {
    return entry.display_name;
  }
  return id;
}

export function parseModelPayload(payload: unknown): ModelInfo[] {
  const list = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as { data?: unknown }).data)
      ? (payload as { data: unknown[] }).data
      : null;
  if (!list) {
    throw new ServiceError('PROVIDER_ERROR', 'Provider returned an invalid model list');
  }

  const models: ModelInfo[] = [];
  const seen = new Set<string>();
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') {
      continue;
    }
    const entry = raw as ModelPayload;
    if (typeof entry.id !== 'string' || entry.id.length === 0 || seen.has(entry.id)) {
      continue;
    }
    seen.add(entry.id);
    const context =
      entry.context_window ??
      entry.context_length ??
      entry.limit?.context ??
      entry.top_provider?.context_length;
    models.push({
      id: entry.id,
      name: modelName(entry, entry.id),
      ...(typeof context === 'number' && Number.isFinite(context) && context > 0 ? { contextWindow: context } : {}),
    });
  }
  models.sort((a, b) => a.id.localeCompare(b.id));
  return models;
}
