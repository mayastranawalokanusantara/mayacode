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

function skillNameFromArguments(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { name?: unknown };
    return typeof parsed.name === 'string' ? parsed.name.trim() : '';
  } catch {
    return '';
  }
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

function turnStartIndices(items: AgentInputItem[]): number[] {
  const indices: number[] = [];
  let expectingTurnStart = true;
  items.forEach((item, index) => {
    const type = (item as { type?: string }).type;
    const role = (item as { role?: string }).role;
    if (type === 'function_call_result') {
      expectingTurnStart = true;
      return;
    }
    if (type === 'message' && role === 'assistant') {
      if (expectingTurnStart) {
        indices.push(index);
        expectingTurnStart = false;
      }
      return;
    }
    if (type === 'function_call' && expectingTurnStart) {
      indices.push(index);
      expectingTurnStart = false;
    }
  });
  return indices;
}

function stripDisplayFields(item: AgentInputItem): AgentInputItem {
  const record = { ...(item as unknown as Record<string, unknown>) };
  delete record['displayToolCalls'];
  delete record['displayToolCallId'];
  delete record['displayUsage'];
  delete record['displayImages'];
  delete record['displayPlan'];
  delete record['displayPlanRunId'];
  delete record['displayPlanActivity'];
  delete record['displayInterruptedAt'];
  delete record['displayOnly'];
  return record as unknown as AgentInputItem;
}

export class SqliteAgentSession implements Session {
  private turnUsages: TokenUsage[] = [];
  private readonly toolCalls = new Map<string, { name: string; skillName: string }>();

  constructor(
    private readonly db: Database,
    private readonly sessionId: string,
  ) {}

  pushUsage(usage: TokenUsage): void {
    this.turnUsages.push(usage);
  }

  resetUsage(): void {
    this.turnUsages = [];
  }

  async getSessionId(): Promise<string> {
    return this.sessionId;
  }

  async getItems(limit?: number): Promise<AgentInputItem[]> {
    const compactionSequence = latestCompactionSequence(this.db, this.sessionId);
    const payloads = listMessagePayloadsFrom(this.db, this.sessionId, compactionSequence, limit);
    return payloads
      .filter((item): item is AgentInputItem => Boolean(item) && typeof item === 'object')
      .filter((item) => (item as { displayOnly?: boolean }).displayOnly !== true)
      .map(stripDisplayFields);
  }

  async addItems(items: AgentInputItem[]): Promise<void> {
    for (const item of items) {
      const call = item as unknown as { type?: string; callId?: string; name?: string; arguments?: string };
      if (call.type === 'function_call' && call.callId) {
        this.toolCalls.set(call.callId, {
          name: call.name ?? '',
          skillName: skillNameFromArguments(call.arguments ?? ''),
        });
      }
    }
    const turnStarts = turnStartIndices(items);
    const usageByIndex = new Map<number, TokenUsage>();
    for (const index of turnStarts) {
      const usage = this.turnUsages.shift();
      if (!usage) {
        break;
      }
      usageByIndex.set(index, usage);
    }
    items.forEach((item, index) => {
      const display = describeItem(item);
      const toolCall = display.toolCallId ? this.toolCalls.get(display.toolCallId) : undefined;
      if (
        toolCall?.name === 'load_skill' &&
        display.role === 'tool' &&
        display.text.length > 0 &&
        !display.text.startsWith('Error:') &&
        !display.text.startsWith('Mayaagenticway is not installed')
      ) {
        display.text = toolCall.skillName.length > 0 ? `reading skill ${toolCall.skillName}` : 'reading skill';
      }
      if (display.toolCallId) {
        this.toolCalls.delete(display.toolCallId);
      }
      const usage = usageByIndex.get(index);
      appendMessage(this.db, {
        sessionId: this.sessionId,
        role: display.role,
        payload: item,
        text: display.text,
        ...(display.toolCalls ? { toolCalls: display.toolCalls } : {}),
        ...(display.toolCallId ? { toolCallId: display.toolCallId } : {}),
        ...(usage ? { usage } : {}),
      });
    });
    this.turnUsages = [];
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
