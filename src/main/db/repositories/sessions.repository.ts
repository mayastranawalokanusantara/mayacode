import { randomUUID } from 'node:crypto';
import type { Session } from '@shared/contracts/chat.contract';
import type { Database } from '../database';

type SessionRow = {
  id: string;
  project_id: string;
  title: string;
  provider_id: string | null;
  model: string | null;
  created_at: string;
  updated_at: string;
};

function toSession(row: SessionRow): Session {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    providerId: row.provider_id,
    model: row.model,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listSessions(db: Database, projectId: string): Session[] {
  const rows = db
    .prepare('SELECT * FROM sessions WHERE project_id = ? ORDER BY updated_at DESC')
    .all(projectId) as unknown as SessionRow[];
  return rows.map(toSession);
}

export function findSession(db: Database, id: string): Session | null {
  const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id) as unknown as SessionRow | undefined;
  return row ? toSession(row) : null;
}

export function createSession(
  db: Database,
  input: { projectId: string; providerId: string | null; model: string | null },
): Session {
  const now = new Date().toISOString();
  const session: Session = {
    id: randomUUID(),
    projectId: input.projectId,
    title: 'New chat',
    providerId: input.providerId,
    model: input.model,
    createdAt: now,
    updatedAt: now,
  };
  db.prepare(
    'INSERT INTO sessions (id, project_id, title, provider_id, model, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(
    session.id,
    session.projectId,
    session.title,
    session.providerId,
    session.model,
    session.createdAt,
    session.updatedAt,
  );
  return session;
}

export function renameSession(db: Database, id: string, title: string): Session | null {
  const now = new Date().toISOString();
  db.prepare('UPDATE sessions SET title = ?, updated_at = ? WHERE id = ?').run(title, now, id);
  return findSession(db, id);
}

export function updateSessionSelection(
  db: Database,
  id: string,
  providerId: string | null,
  model: string | null,
): Session | null {
  const now = new Date().toISOString();
  db.prepare('UPDATE sessions SET provider_id = ?, model = ?, updated_at = ? WHERE id = ?').run(
    providerId,
    model,
    now,
    id,
  );
  return findSession(db, id);
}

export function touchSession(db: Database, id: string): void {
  db.prepare('UPDATE sessions SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), id);
}

export function maybeSetInitialTitle(db: Database, id: string, candidate: string): void {
  const session = findSession(db, id);
  if (!session || session.title !== 'New chat') {
    return;
  }
  const title = candidate.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (title.length > 0) {
    renameSession(db, id, title);
  }
}

export function deleteSession(db: Database, id: string): void {
  db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
}
