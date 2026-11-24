import { randomUUID } from 'node:crypto';
import type { Project } from '@shared/contracts/project.contract';
import type { Database } from '../database';

type ProjectRow = {
  id: string;
  name: string;
  path: string;
  created_at: string;
  last_opened_at: string;
};

function toProject(row: ProjectRow): Project {
  return {
    id: row.id,
    name: row.name,
    path: row.path,
    createdAt: row.created_at,
    lastOpenedAt: row.last_opened_at,
  };
}

export function listProjects(db: Database): Project[] {
  const rows = db
    .prepare('SELECT * FROM projects ORDER BY last_opened_at DESC')
    .all() as unknown as ProjectRow[];
  return rows.map(toProject);
}

export function findProject(db: Database, id: string): Project | null {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as unknown as ProjectRow | undefined;
  return row ? toProject(row) : null;
}

export function findProjectByPath(db: Database, path: string): Project | null {
  const row = db.prepare('SELECT * FROM projects WHERE path = ?').get(path) as unknown as ProjectRow | undefined;
  return row ? toProject(row) : null;
}

export function upsertProject(db: Database, name: string, path: string): Project {
  const now = new Date().toISOString();
  const existing = findProjectByPath(db, path);
  if (existing) {
    db.prepare('UPDATE projects SET last_opened_at = ?, name = ? WHERE id = ?').run(now, name, existing.id);
    return { ...existing, name, lastOpenedAt: now };
  }
  const project: Project = {
    id: randomUUID(),
    name,
    path,
    createdAt: now,
    lastOpenedAt: now,
  };
  db.prepare('INSERT INTO projects (id, name, path, created_at, last_opened_at) VALUES (?, ?, ?, ?, ?)').run(
    project.id,
    project.name,
    project.path,
    project.createdAt,
    project.lastOpenedAt,
  );
  return project;
}

export function touchProject(db: Database, id: string): Project | null {
  const now = new Date().toISOString();
  db.prepare('UPDATE projects SET last_opened_at = ? WHERE id = ?').run(now, id);
  return findProject(db, id);
}

export function deleteProject(db: Database, id: string): void {
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
}
