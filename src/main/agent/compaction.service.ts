import type { ChatMessage, CompactionInfo, TokenUsage } from '@shared/contracts/chat.contract';
import type { Database } from '../db/database';
import type { ProviderRecord } from '../db/repositories/providers.repository';
import { appendMessage, listMessages } from '../db/repositories/messages.repository';
import { recordContextUsage } from '../projects/session.service';
import { decryptSecret } from '../providers/key-vault';
import { createProviderClient } from '../providers/client.factory';
import { ServiceError } from '../errors';

export const COMPACTION_PROMPT = `You are the Context compactor for Mayacode, a local coding harness. Your job is to replace an aging conversation with a complete, faithful handoff summary so the assistant can continue without losing anything important.

Read the transcript and produce a structured Markdown summary with these sections. Omit a section only when it truly has no content.

# Objective and current state
The user's goal, the current state of the work, and whether it is finished or in progress.

# User requirements and constraints
Every explicit requirement, preference, limit, or prohibition. Quote critical instructions verbatim when exact wording matters.

# Decisions and rationale
Technical and product decisions already made, including rejected alternatives and why.

# Workspace and files
Exact file paths, directories, and their purpose. Note files created, modified, deleted, or still untouched. Include key symbols, function names, API routes, schema fields, and configuration values.

# Commands and tool results
Commands run and their meaningful outcomes. Tool calls that matter, with their relevant output. Keep exact paths, package names, versions, and numbers.

# Errors and fixes
Failures encountered, root causes, fixes applied, and anything still failing.

# Open tasks and next steps
An ordered, actionable list of what remains, including verification steps and pending user decisions. Mention blockers and what must not be forgotten.

# Facts to preserve
Identifiers, credentials names without values, URLs, model names, environment variables, dates, counts, and any detail that would be expensive to rediscover.

Rules:
- Never invent facts, paths, symbols, or results.
- Preserve exact paths, commands, names, numbers, and error strings.
- Merge any earlier context summary in the transcript and keep still-relevant facts.
- Write in English, concise but complete. Prefer dense bullet points over prose.
- Do not include secrets, tokens, or passwords.
- Output only the summary.`;

const MAX_TRANSCRIPT_CHARS = 420_000;

function clip(text: string, limit: number): string {
  const clean = text.trim();
  if (clean.length <= limit) {
    return clean;
  }
  return `${clean.slice(0, limit)} [...]`;
}

function renderMessage(message: ChatMessage): string | null {
  if (message.compaction) {
    return `[Earlier context summary]\n${message.compaction.summary}`;
  }
  if (message.role === 'user') {
    const images = message.images?.length ? `\n[Images attached: ${message.images.map((image) => image.name).join(', ')}]` : '';
    return message.text.trim().length > 0 || images
      ? `USER:\n${message.text.trim()}${images}`
      : null;
  }
  if (message.role === 'assistant') {
    return message.text.trim().length > 0 ? `ASSISTANT:\n${message.text.trim()}` : null;
  }
  if (message.role === 'tool') {
    if (message.toolCalls && message.toolCalls.length > 0) {
      const calls = message.toolCalls
        .map((call) => `${call.name}(${clip(call.arguments, 600)})`)
        .join('\n');
      return `TOOL CALL:\n${calls}`;
    }
    if (message.toolCallId) {
      return `TOOL RESULT:\n${clip(message.text, 900)}`;
    }
  }
  return null;
}

export function buildTranscript(messages: ChatMessage[], maxChars = MAX_TRANSCRIPT_CHARS): string {
  const parts = messages.map(renderMessage).filter((part): part is string => Boolean(part));
  let transcript = parts.join('\n\n');
  if (transcript.length <= maxChars) {
    return transcript;
  }
  const headSize = Math.floor(maxChars * 0.15);
  const tailSize = maxChars - headSize;
  const head = transcript.slice(0, headSize);
  const tail = transcript.slice(-tailSize);
  transcript = `${head}\n\n[... middle of the conversation omitted to fit the compaction budget ...]\n\n${tail}`;
  return transcript;
}

export type CompactionResult = {
  summary: string;
  usage?: TokenUsage;
  estimatedTokens: number;
  beforeMessages: number;
};

export async function compactSession(input: {
  db: Database;
  sessionId: string;
  provider: ProviderRecord;
  model: string;
  contextWindow: number | null;
  reason: CompactionInfo['reason'];
  globalRules?: string;
}): Promise<CompactionResult> {
  if (!input.provider.apiKeyCipher) {
    throw new ServiceError('NO_API_KEY', `Add an API key for ${input.provider.name}`);
  }
  const messages = listMessages(input.db, input.sessionId);
  if (messages.length === 0) {
    throw new ServiceError('INVALID_INPUT', 'There is no conversation to compact yet');
  }

  const budget = input.contextWindow
    ? Math.min(MAX_TRANSCRIPT_CHARS, Math.max(8_000, Math.floor(input.contextWindow * 2.2)))
    : 200_000;
  const transcript = buildTranscript(messages, budget);
  const globalRules = (input.globalRules ?? '').trim();
  const systemPrompt = globalRules.length > 0
    ? `${COMPACTION_PROMPT}\n\n## Global rules that remain in force\n${globalRules.slice(0, 40_000)}`
    : COMPACTION_PROMPT;
  const apiKey = decryptSecret(input.provider.apiKeyCipher);
  const client = createProviderClient(input.provider, apiKey, input.sessionId);

  let content: string | null = null;
  let usage: TokenUsage | undefined;
  try {
    const completion = await client.chat.completions.create({
      model: input.model,
      temperature: 0.2,
      stream: false,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Conversation transcript:\n\n${transcript}` },
      ],
    });
    const message = completion.choices[0]?.message;
    if (typeof message?.content === 'string') {
      content = message.content.trim();
    }
    if (completion.usage) {
      usage = {
        inputTokens: completion.usage.prompt_tokens ?? 0,
        outputTokens: completion.usage.completion_tokens ?? 0,
      };
    }
  } catch (error) {
    throw new ServiceError(
      'PROVIDER_ERROR',
      'Context compaction failed',
      error instanceof Error ? error.message : undefined,
    );
  }

  if (!content) {
    throw new ServiceError('PROVIDER_ERROR', 'Compaction returned an empty summary');
  }

  const beforeMessages = messages.length;
  const estimatedTokens = Math.ceil(content.length / 4);
  const createdAt = new Date().toISOString();
  const compaction: CompactionInfo = {
    summary: content,
    createdAt,
    reason: input.reason,
    beforeMessages,
    estimatedTokens,
  };
  appendMessage(input.db, {
    sessionId: input.sessionId,
    role: 'system',
    payload: {
      type: 'message',
      role: 'user',
      content: [{ type: 'input_text', text: `Context handoff summary:\n\n${content}` }],
      displayCompaction: compaction,
    },
    text: content,
    compaction,
    isCompaction: true,
  });
  recordContextUsage(input.db, input.sessionId, estimatedTokens);

  return { summary: content, usage, estimatedTokens, beforeMessages };
}
