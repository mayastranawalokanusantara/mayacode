import { randomUUID } from 'node:crypto';
import type { Database } from '../database';

export type ProviderRecord = {
  id: string;
  name: string;
  baseUrl: string;
  apiKeyCipher: string | null;
  apiKeyHint: string | null;
  extraHeaders: Record<string, string>;
  presetKey: string | null;
  createdAt: string;
  updatedAt: string;
};

type ProviderRow = {
  id: string;
  name: string;
  base_url: string;
  api_key_cipher: string | null;
  api_key_hint: string | null;
  extra_headers: string;
  preset_key: string | null;
  created_at: string;
  updated_at: string;
};

function parseHeaders(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const headers: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof value === 'string') {
          headers[key] = value;
        }
      }
      return headers;
    }
  } catch {
    return {};
  }
  return {};
}

function toRecord(row: ProviderRow): ProviderRecord {
  return {
    id: row.id,
    name: row.name,
    baseUrl: row.base_url,
    apiKeyCipher: row.api_key_cipher,
    apiKeyHint: row.api_key_hint,
    extraHeaders: parseHeaders(row.extra_headers),
    presetKey: row.preset_key,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listProviderRecords(db: Database): ProviderRecord[] {
  const rows = db.prepare('SELECT * FROM providers ORDER BY created_at ASC').all() as unknown as ProviderRow[];
  return rows.map(toRecord);
}

export function findProviderRecord(db: Database, id: string): ProviderRecord | null {
  const row = db.prepare('SELECT * FROM providers WHERE id = ?').get(id) as unknown as ProviderRow | undefined;
  return row ? toRecord(row) : null;
}

export function findProviderByPreset(db: Database, presetKey: string): ProviderRecord | null {
  const row = db.prepare('SELECT * FROM providers WHERE preset_key = ?').get(presetKey) as unknown as
    | ProviderRow
    | undefined;
  return row ? toRecord(row) : null;
}

export function insertProvider(
  db: Database,
  input: {
    name: string;
    baseUrl: string;
    apiKeyCipher: string | null;
    apiKeyHint: string | null;
    extraHeaders: Record<string, string>;
    presetKey: string | null;
  },
): ProviderRecord {
  const now = new Date().toISOString();
  const id = randomUUID();
  db.prepare(
    `INSERT INTO providers (id, name, base_url, api_key_cipher, api_key_hint, extra_headers, preset_key, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.name,
    input.baseUrl,
    input.apiKeyCipher,
    input.apiKeyHint,
    JSON.stringify(input.extraHeaders),
    input.presetKey,
    now,
    now,
  );
  return {
    id,
    name: input.name,
    baseUrl: input.baseUrl,
    apiKeyCipher: input.apiKeyCipher,
    apiKeyHint: input.apiKeyHint,
    extraHeaders: input.extraHeaders,
    presetKey: input.presetKey,
    createdAt: now,
    updatedAt: now,
  };
}

export function updateProviderRecord(
  db: Database,
  id: string,
  patch: {
    name?: string;
    baseUrl?: string;
    apiKeyCipher?: string | null;
    apiKeyHint?: string | null;
    extraHeaders?: Record<string, string>;
  },
): ProviderRecord | null {
  const current = findProviderRecord(db, id);
  if (!current) {
    return null;
  }
  const next = {
    name: patch.name ?? current.name,
    baseUrl: patch.baseUrl ?? current.baseUrl,
    apiKeyCipher: patch.apiKeyCipher === undefined ? current.apiKeyCipher : patch.apiKeyCipher,
    apiKeyHint: patch.apiKeyHint === undefined ? current.apiKeyHint : patch.apiKeyHint,
    extraHeaders: patch.extraHeaders ?? current.extraHeaders,
  };
  db.prepare(
    'UPDATE providers SET name = ?, base_url = ?, api_key_cipher = ?, api_key_hint = ?, extra_headers = ?, updated_at = ? WHERE id = ?',
  ).run(
    next.name,
    next.baseUrl,
    next.apiKeyCipher,
    next.apiKeyHint,
    JSON.stringify(next.extraHeaders),
    new Date().toISOString(),
    id,
  );
  return findProviderRecord(db, id);
}

export function deleteProviderRecord(db: Database, id: string): void {
  db.prepare('DELETE FROM providers WHERE id = ?').run(id);
}
