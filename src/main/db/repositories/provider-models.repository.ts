import type { ModelInfo } from '@shared/contracts/provider.contract';
import type { Database } from '../database';

type ModelRow = {
  provider_id: string;
  model_id: string;
  display_name: string;
  context_window: number | null;
  fetched_at: string;
};

export function listCachedModels(db: Database, providerId: string): ModelInfo[] {
  const rows = db
    .prepare('SELECT * FROM provider_models WHERE provider_id = ? ORDER BY model_id ASC')
    .all(providerId) as unknown as ModelRow[];
  return rows.map((row) => ({
    id: row.model_id,
    name: row.display_name,
    ...(row.context_window ? { contextWindow: Number(row.context_window) } : {}),
  }));
}

export function findCachedModel(db: Database, providerId: string, modelId: string): ModelInfo | null {
  const row = db
    .prepare('SELECT * FROM provider_models WHERE provider_id = ? AND model_id = ?')
    .get(providerId, modelId) as unknown as ModelRow | undefined;
  if (!row) {
    return null;
  }
  return {
    id: row.model_id,
    name: row.display_name,
    ...(row.context_window ? { contextWindow: Number(row.context_window) } : {}),
  };
}

export function replaceCachedModels(db: Database, providerId: string, models: ModelInfo[]): void {
  const fetchedAt = new Date().toISOString();
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM provider_models WHERE provider_id = ?').run(providerId);
    const insert = db.prepare(
      'INSERT INTO provider_models (provider_id, model_id, display_name, context_window, fetched_at) VALUES (?, ?, ?, ?, ?)',
    );
    for (const model of models) {
      insert.run(providerId, model.id, model.name, model.contextWindow ?? null, fetchedAt);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function clearCachedModels(db: Database, providerId: string): void {
  db.prepare('DELETE FROM provider_models WHERE provider_id = ?').run(providerId);
}
