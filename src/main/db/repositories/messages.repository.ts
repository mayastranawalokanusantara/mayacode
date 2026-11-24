import { randomUUID } from 'node:crypto';
import type {
  ChatMessage,
  ImageAttachment,
  MessageRole,
  TokenUsage,
  ToolCallSummary,
} from '@shared/contracts/chat.contract';
import type { Database } from '../database';

type MessageRow = {
  id: string;
  session_id: string;
  sequence: number;
  role: string;
  payload: string;
  text: string;
  created_at: string;
};

export type InsertMessageInput = {
  sessionId: string;
  role: MessageRole;
  payload: unknown;
  text: string;
  toolCalls?: ToolCallSummary[];
  toolCallId?: string;
  usage?: TokenUsage;
  images?: ImageAttachment[];
};

function toChatMessage(row: MessageRow): ChatMessage {
  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(row.payload) as Record<string, unknown>;
  } catch {
    payload = {};
  }
  const message: ChatMessage = {
    id: row.id,
    sessionId: row.session_id,
    sequence: row.sequence,
    role: row.role as MessageRole,
    text: row.text,
    createdAt: row.created_at,
  };
  const toolCalls = payload['displayToolCalls'] as ToolCallSummary[] | undefined;
  if (toolCalls) {
    message.toolCalls = toolCalls;
  }
  const toolCallId = payload['displayToolCallId'] as string | undefined;
  if (toolCallId) {
    message.toolCallId = toolCallId;
  }
  const usage = payload['displayUsage'] as TokenUsage | undefined;
  if (usage) {
    message.usage = usage;
  }
  const images = payload['displayImages'] as ImageAttachment[] | undefined;
  if (images && images.length > 0) {
    message.images = images;
  }
  return message;
}

export function listMessages(db: Database, sessionId: string): ChatMessage[] {
  const rows = db
    .prepare('SELECT * FROM messages WHERE session_id = ? ORDER BY sequence ASC')
    .all(sessionId) as unknown as MessageRow[];
  return rows.map(toChatMessage);
}

export function listMessagePayloads(db: Database, sessionId: string, limit?: number): unknown[] {
  const rows = limit
    ? (db
        .prepare('SELECT payload FROM messages WHERE session_id = ? ORDER BY sequence DESC LIMIT ?')
        .all(sessionId, limit) as unknown as Array<{ payload: string }>)
    : (db
        .prepare('SELECT payload FROM messages WHERE session_id = ? ORDER BY sequence ASC')
        .all(sessionId) as unknown as Array<{ payload: string }>);
  const ordered = limit ? [...rows].reverse() : rows;
  return ordered.map((row) => {
    try {
      return JSON.parse(row.payload) as unknown;
    } catch {
      return null;
    }
  });
}

export function appendMessage(db: Database, input: InsertMessageInput): ChatMessage {
  const now = new Date().toISOString();
  const next = db
    .prepare('SELECT COALESCE(MAX(sequence), 0) + 1 AS next FROM messages WHERE session_id = ?')
    .get(input.sessionId) as unknown as { next: number };
  const payload = {
    ...(typeof input.payload === 'object' && input.payload !== null ? (input.payload as object) : { value: input.payload }),
    displayToolCalls: input.toolCalls,
    displayToolCallId: input.toolCallId,
    displayUsage: input.usage,
    displayImages: input.images,
  };
  const id = randomUUID();
  db.prepare(
    'INSERT INTO messages (id, session_id, sequence, role, payload, text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(id, input.sessionId, next.next, input.role, JSON.stringify(payload), input.text, now);
  return {
    id,
    sessionId: input.sessionId,
    sequence: next.next,
    role: input.role,
    text: input.text,
    createdAt: now,
    ...(input.toolCalls ? { toolCalls: input.toolCalls } : {}),
    ...(input.toolCallId ? { toolCallId: input.toolCallId } : {}),
    ...(input.usage ? { usage: input.usage } : {}),
    ...(input.images && input.images.length > 0 ? { images: input.images } : {}),
  };
}

export function popLastMessage(db: Database, sessionId: string): ChatMessage | null {
  const row = db
    .prepare('SELECT * FROM messages WHERE session_id = ? ORDER BY sequence DESC LIMIT 1')
    .get(sessionId) as unknown as MessageRow | undefined;
  if (!row) {
    return null;
  }
  db.prepare('DELETE FROM messages WHERE id = ?').run(row.id);
  return toChatMessage(row);
}

export function popLastPayload(db: Database, sessionId: string): unknown | null {
  const row = db
    .prepare('SELECT id, payload FROM messages WHERE session_id = ? ORDER BY sequence DESC LIMIT 1')
    .get(sessionId) as unknown as { id: string; payload: string } | undefined;
  if (!row) {
    return null;
  }
  db.prepare('DELETE FROM messages WHERE id = ?').run(row.id);
  try {
    return JSON.parse(row.payload) as unknown;
  } catch {
    return null;
  }
}

export function clearMessages(db: Database, sessionId: string): void {
  db.prepare('DELETE FROM messages WHERE session_id = ?').run(sessionId);
}

export function countMessages(db: Database, sessionId: string): number {
  const row = db.prepare('SELECT COUNT(*) AS total FROM messages WHERE session_id = ?').get(sessionId) as unknown as {
    total: number;
  };
  return Number(row.total);
}
