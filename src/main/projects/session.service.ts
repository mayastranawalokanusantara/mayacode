import type { ChatMessage, Session } from '@shared/contracts/chat.contract';
import type { Database } from '../db/database';
import { findProject } from '../db/repositories/projects.repository';
import {
  createSession,
  deleteSession,
  findSession,
  listSessions,
  maybeSetInitialTitle,
  renameSession,
} from '../db/repositories/sessions.repository';
import { listMessages } from '../db/repositories/messages.repository';
import { updatePreferences } from '../settings/settings.service';
import { ServiceError } from '../errors';

export function listProjectSessions(db: Database, projectId: string): Session[] {
  return listSessions(db, projectId);
}

export function createProjectSession(
  db: Database,
  input: { projectId: string; providerId: string | null; model: string | null },
): Session {
  if (!findProject(db, input.projectId)) {
    throw new ServiceError('NOT_FOUND', 'Project not found', input.projectId);
  }
  const session = createSession(db, input);
  updatePreferences(db, { lastSessionId: session.id });
  return session;
}

export function renameChatSession(db: Database, sessionId: string, title: string): Session {
  const clean = title.trim();
  if (clean.length === 0) {
    throw new ServiceError('INVALID_INPUT', 'Session title cannot be empty');
  }
  if (clean.length > 120) {
    throw new ServiceError('INVALID_INPUT', 'Session title must be 120 characters or fewer');
  }
  const session = renameSession(db, sessionId, clean);
  if (!session) {
    throw new ServiceError('NOT_FOUND', 'Session not found', sessionId);
  }
  return session;
}

export function deleteChatSession(db: Database, sessionId: string): void {
  if (!findSession(db, sessionId)) {
    throw new ServiceError('NOT_FOUND', 'Session not found', sessionId);
  }
  deleteSession(db, sessionId);
}

export function listSessionMessages(db: Database, sessionId: string): ChatMessage[] {
  if (!findSession(db, sessionId)) {
    throw new ServiceError('NOT_FOUND', 'Session not found', sessionId);
  }
  return listMessages(db, sessionId);
}

export function suggestSessionTitle(db: Database, sessionId: string, text: string): void {
  maybeSetInitialTitle(db, sessionId, text);
}
