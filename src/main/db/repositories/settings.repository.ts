import type { Database } from '../database';

export function readPreference(db: Database, key: string): string | null {
  const row = db.prepare('SELECT value FROM preferences WHERE key = ?').get(key) as unknown as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

export function writePreference(db: Database, key: string, value: string): void {
  db.prepare(
    'INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, value);
}

export function readAllPreferences(db: Database): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM preferences').all() as unknown as Array<{
    key: string;
    value: string;
  }>;
  const result: Record<string, string> = {};
  for (const row of rows) {
    result[row.key] = row.value;
  }
  return result;
}
