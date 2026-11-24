import { beforeEach, describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '@main/db/database';
import { MIGRATIONS } from '@main/db/migrations';
import { upsertProject, listProjects, deleteProject, findProject } from '@main/db/repositories/projects.repository';
import { createSession, listSessions, renameSession, findSession } from '@main/db/repositories/sessions.repository';
import {
  appendMessage,
  clearMessages,
  listMessagePayloads,
  listMessages,
  popLastMessage,
} from '@main/db/repositories/messages.repository';
import { readPreference, writePreference } from '@main/db/repositories/settings.repository';
import { getPreferences, resolveTheme, updatePreferences } from '@main/settings/settings.service';

function createDatabase(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db);
  return db;
}

describe('database migrations', () => {
  it('applies migrations once and remains idempotent', () => {
    const db = createDatabase();
    migrate(db);
    const rows = db.prepare('SELECT COUNT(*) AS total FROM schema_migrations').get() as { total: number };
    expect(Number(rows.total)).toBe(MIGRATIONS.length);
    db.close();
  });
});

describe('project repository', () => {
  let db: DatabaseSync;
  beforeEach(() => {
    db = createDatabase();
  });

  it('upserts a project path without duplicating rows', () => {
    const first = upsertProject(db, 'mayacode', '/tmp/mayacode');
    const second = upsertProject(db, 'mayacode renamed', '/tmp/mayacode');
    expect(second.id).toBe(first.id);
    expect(listProjects(db)).toHaveLength(1);
    expect(findProject(db, first.id)?.name).toBe('mayacode renamed');
  });

  it('cascades sessions and messages on project delete', () => {
    const project = upsertProject(db, 'demo', '/tmp/demo');
    const session = createSession(db, { projectId: project.id, providerId: null, model: null });
    appendMessage(db, { sessionId: session.id, role: 'user', payload: { text: 'hello' }, text: 'hello' });
    deleteProject(db, project.id);
    expect(listSessions(db, project.id)).toHaveLength(0);
    expect(listMessages(db, session.id)).toHaveLength(0);
  });
});

describe('session and message repository', () => {
  it('stores messages in sequence and pops the latest', () => {
    const db = createDatabase();
    const project = upsertProject(db, 'demo', '/tmp/demo');
    const session = createSession(db, { projectId: project.id, providerId: null, model: null });

    appendMessage(db, { sessionId: session.id, role: 'user', payload: { text: 'one' }, text: 'one' });
    appendMessage(db, { sessionId: session.id, role: 'assistant', payload: { text: 'two' }, text: 'two' });

    const messages = listMessages(db, session.id);
    expect(messages.map((message) => message.sequence)).toEqual([1, 2]);
    expect(messages[1]?.text).toBe('two');

    const popped = popLastMessage(db, session.id);
    expect(popped?.text).toBe('two');
    expect(listMessages(db, session.id)).toHaveLength(1);

    clearMessages(db, session.id);
    expect(listMessages(db, session.id)).toHaveLength(0);
    db.close();
  });

  it('renames a session and keeps payload order', () => {
    const db = createDatabase();
    const project = upsertProject(db, 'demo', '/tmp/demo');
    const session = createSession(db, { projectId: project.id, providerId: null, model: null });
    appendMessage(db, { sessionId: session.id, role: 'user', payload: { n: 1 }, text: 'first' });
    appendMessage(db, { sessionId: session.id, role: 'assistant', payload: { n: 2 }, text: 'second' });

    const renamed = renameSession(db, session.id, 'Renamed');
    expect(renamed?.title).toBe('Renamed');
    expect(findSession(db, session.id)?.title).toBe('Renamed');
    expect(listMessagePayloads(db, session.id)).toEqual([{ n: 1 }, { n: 2 }]);
    db.close();
  });
});

describe('preferences', () => {
  it('persists known preference keys', () => {
    const db = createDatabase();
    writePreference(db, 'custom', 'value');
    expect(readPreference(db, 'custom')).toBe('value');
    db.close();
  });

  it('returns defaults and persists updates', () => {
    const db = createDatabase();
    const defaults = getPreferences(db);
    expect(defaults.theme).toBe('system');
    expect(defaults.defaultProviderId).toBeNull();

    const updated = updatePreferences(db, { theme: 'dark', defaultProviderId: 'prov-1' });
    expect(updated.theme).toBe('dark');
    expect(getPreferences(db).defaultProviderId).toBe('prov-1');
    db.close();
  });

  it('resolves system theme against the OS preference', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
  });
});
