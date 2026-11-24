import type { AgentInputItem, Session } from '@openai/agents';
import type { Database } from '../db/database';
import {
  appendMessage,
  latestCompactionSequence,
  listMessagePayloadsFrom,
  popLastPayload,
} from '../db/repositories/messages.repository';
import type { MessageRole, TokenUsage, ToolCallSummary } from '@shared/contracts/chat.contract';

function contentText(content: unknown): string {
  if (typeof content === 'string') {
    return content;
  }
  if (!Array.isArray(content)) {
    return '';
  }
  return content
    .map((part) => {
      if (part && typeof part === 'object' && 'text' in part) {
        const text = (part as { text?: unknown }).text;
        return typeof text === 'string' ? text : '';
      }
      return '';
    })
    .join('');
}

function resultText(output: unknown): string {
  if (typeof output === 'string') {
    return output;
  }
  if (output && typeof output === 'object' && 'text' in output) {
    const text = (output as { text?: unknown }).text;
    return typeof text === 'string' ? text : '';
  }
  try {
    return JSON.stringify(output);
  } catch {
    return '';
  }
}

type DisplayItem = {
  role: MessageRole;
  text: string;
  toolCalls?: ToolCallSummary[];
  toolCallId?: string;
};

export function describeItem(item: AgentInputItem): DisplayItem {
  const type = (item as { type?: string }).type;
  if (type === 'message') {
    const role = (item as { role?: string }).role;
    const text = contentText((item as { content?: unknown }).content);
    if (role === 'user') {
      return { role: 'user', text };
    }
    if (role === 'assistant') {
      return { role: 'assistant', text };
    }
    return { role: 'system', text };
  }
  if (type === 'function_call') {
    const call = item as unknown as { callId?: string; name?: string; arguments?: string };
    return {
      role: 'tool',
      text: '',
      toolCalls: [
        {
          id: call.callId ?? '',
          name: call.name ?? 'tool',
          arguments: call.arguments ?? '{}',
        },
      ],
    };
  }
  if (type === 'function_call_result') {
    const result = item as unknown as { callId?: string; output?: unknown };
    return {
      role: 'tool',
      text: resultText(result.output),
      toolCallId: result.callId ?? '',
    };
  }
  return { role: 'system', text: '' };
}

function stripDisplayFields(item: AgentInputItem): AgentInputItem {
  const record = { ...(item as unknown as Record<string, unknown>) };
  delete record['displayToolCalls'];
  delete record['displayToolCallId'];
  delete record['displayUsage'];
  delete record['displayImages'];
  return record as unknown as AgentInputItem;
}

export class SqliteAgentSession implements Session {
  private pendingUsage: TokenUsage | null = null;

  constructor(
    private readonly db: Database,
    private readonly sessionId: string,
  ) {}

  setPendingUsage(usage: TokenUsage): void {
    this.pendingUsage = usage;
  }

  async getSessionId(): Promise<string> {
    return this.sessionId;
  }

  async getItems(limit?: number): Promise<AgentInputItem[]> {
    const compactionSequence = latestCompactionSequence(this.db, this.sessionId);
    const payloads = listMessagePayloadsFrom(this.db, this.sessionId, compactionSequence, limit);
    return payloads
      .filter((item): item is AgentInputItem => Boolean(item) && typeof item === 'object')
      .map(stripDisplayFields);
  }

  async addItems(items: AgentInputItem[]): Promise<void> {
    const pending = this.pendingUsage;
    this.pendingUsage = null;
    let usageAttached = false;
    for (const item of items) {
      const display = describeItem(item);
      const usage =
        !usageAttached && pending && (display.role === 'assistant' || display.role === 'tool')
          ? pending
          : undefined;
      if (usage) {
        usageAttached = true;
      }
      appendMessage(this.db, {
        sessionId: this.sessionId,
        role: display.role,
        payload: item,
        text: display.text,
        ...(display.toolCalls ? { toolCalls: display.toolCalls } : {}),
        ...(display.toolCallId ? { toolCallId: display.toolCallId } : {}),
        ...(usage ? { usage } : {}),
      });
    }
  }

  async popItem(): Promise<AgentInputItem | undefined> {
    const payload = popLastPayload(this.db, this.sessionId);
    if (!payload || typeof payload !== 'object') {
      return undefined;
    }
    return payload as AgentInputItem;
  }

  async clearSession(): Promise<void> {
    this.db.prepare('DELETE FROM messages WHERE session_id = ?').run(this.sessionId);
  }
}
