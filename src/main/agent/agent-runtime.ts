import { randomUUID } from 'node:crypto';
import OpenAI from 'openai';
import {
  Agent,
  OpenAIProvider,
  Runner,
  setTracingDisabled,
  type AgentInputItem,
  type RunStreamEvent,
} from '@openai/agents';
import type { AppError } from '@shared/contracts/common.contract';
import type { ChatStreamEvent, ImageAttachment, ToolActivity } from '@shared/contracts/chat.contract';
import type { Database } from '../db/database';
import { findProject } from '../db/repositories/projects.repository';
import {
  findSession,
  maybeSetInitialTitle,
  updateSessionSelection,
} from '../db/repositories/sessions.repository';
import { findProviderRecord } from '../db/repositories/providers.repository';
import { getPreferences } from '../settings/settings.service';
import { decryptSecret } from '../providers/key-vault';
import { userAgent } from '../app-version';
import { ServiceError } from '../errors';
import { buildInstructions } from './instructions';
import { buildAgentTools } from './agent-tools';
import { SqliteAgentSession } from './sqlite-session';
import type { AgenticwayService } from './agenticway-service';
import type { ApprovalBridge } from './approval-bridge';

setTracingDisabled(true);

type ActiveRun = {
  runId: string;
  sessionId: string;
  controller: AbortController;
};

type RawEvent = {
  type?: string;
  delta?: string;
  response?: { usage?: { inputTokens?: number; outputTokens?: number } };
};

function toolTarget(args: string): string {
  try {
    const parsed = JSON.parse(args) as Record<string, unknown>;
    const candidate = parsed['path'] ?? parsed['query'] ?? parsed['name'];
    return typeof candidate === 'string' ? candidate : '';
  } catch {
    return '';
  }
}

function mapError(error: unknown): AppError {
  const status = (error as { status?: number }).status;
  if (status === 401 || status === 403) {
    return { code: 'UNAUTHORIZED', message: 'The provider rejected the API key', detail: String(status) };
  }
  if (error instanceof ServiceError) {
    return { code: error.code, message: error.message, ...(error.detail ? { detail: error.detail } : {}) };
  }
  return { code: 'INTERNAL', message: error instanceof Error ? error.message : 'Run failed' };
}

export class AgentRuntime {
  private readonly active = new Map<string, ActiveRun>();

  constructor(
    private readonly db: Database,
    private readonly agenticway: AgenticwayService,
    private readonly approvals: ApprovalBridge,
    private readonly emit: (event: ChatStreamEvent) => void,
  ) {}

  async start(input: {
    sessionId: string;
    text: string;
    activeFilePath?: string | null;
    images?: ImageAttachment[];
  }): Promise<{ runId: string }> {
    const text = input.text.trim();
    const images = input.images ?? [];
    if (text.length === 0 && images.length === 0) {
      throw new ServiceError('INVALID_INPUT', 'Prompt cannot be empty');
    }
    if (text.length > 60_000) {
      throw new ServiceError('INVALID_INPUT', 'Prompt is too long');
    }
    const session = findSession(this.db, input.sessionId);
    if (!session) {
      throw new ServiceError('NOT_FOUND', 'Session not found', input.sessionId);
    }
    for (const run of this.active.values()) {
      if (run.sessionId === session.id) {
        throw new ServiceError('RUN_IN_PROGRESS', 'A run is already active for this session');
      }
    }
    const project = findProject(this.db, session.projectId);
    if (!project) {
      throw new ServiceError('NOT_FOUND', 'Project not found', session.projectId);
    }
    const prefs = getPreferences(this.db);
    const providerId = session.providerId ?? prefs.defaultProviderId;
    const model = session.model ?? prefs.defaultModel;
    if (!providerId) {
      throw new ServiceError('NO_PROVIDER', 'Select a provider before sending a message');
    }
    if (!model) {
      throw new ServiceError('NO_MODEL', 'Select a model before sending a message');
    }
    const provider = findProviderRecord(this.db, providerId);
    if (!provider) {
      throw new ServiceError('NOT_FOUND', 'Provider not found', providerId);
    }
    if (!provider.apiKeyCipher) {
      throw new ServiceError('NO_API_KEY', `Add an API key for ${provider.name}`);
    }
    if (session.providerId === null || session.model === null) {
      updateSessionSelection(this.db, session.id, providerId, model);
    }

    const bundle = await this.agenticway.current();
    const instructions = await buildInstructions(
      { projectName: project.name, projectPath: project.path, activeFilePath: input.activeFilePath ?? null },
      bundle,
    );
    const apiKey = decryptSecret(provider.apiKeyCipher);
    const runId = randomUUID();
    const controller = new AbortController();
    const content: Array<{ type: 'input_text'; text: string } | { type: 'input_image'; image: string }> = [];
    if (text.length > 0) {
      content.push({ type: 'input_text', text });
    }
    for (const image of images) {
      content.push({ type: 'input_image', image: image.dataUrl });
    }
    const userItem = {
      type: 'message',
      role: 'user',
      content,
    } as AgentInputItem;
    const storedItem = images.length > 0 ? { ...userItem, displayImages: images } : userItem;

    this.active.set(runId, { runId, sessionId: session.id, controller });
    this.db
      .prepare('INSERT INTO messages (id, session_id, sequence, role, payload, text, created_at) SELECT ?, ?, COALESCE(MAX(sequence), 0) + 1, ?, ?, ?, ? FROM messages WHERE session_id = ?')
      .run(
        randomUUID(),
        session.id,
        'user',
        JSON.stringify(storedItem),
        text,
        new Date().toISOString(),
        session.id,
      );
    maybeSetInitialTitle(this.db, session.id, text.length > 0 ? text : 'Image message');
    this.emit({ runId, sessionId: session.id, type: 'run_started' });

    const client = new OpenAI({
      apiKey,
      baseURL: provider.baseUrl,
      timeout: 120_000,
      maxRetries: 1,
      defaultHeaders: {
        'User-Agent': userAgent(),
        ...(provider.presetKey === 'opencode-go' ? { 'x-opencode-session': session.id } : {}),
        ...provider.extraHeaders,
      },
    });
    const modelProvider = new OpenAIProvider({ openAIClient: client, useResponses: false });
    const runner = new Runner({ modelProvider, modelSettings: { temperature: 0.2 } });
    const tools = buildAgentTools({
      projectRoot: project.path,
      projectLabel: project.name,
      runId,
      approvals: this.approvals,
      bundle,
    });
    const agent = new Agent({
      name: 'Mayacode',
      model,
      instructions,
      tools,
    });

    void this.execute({
      runId,
      sessionId: session.id,
      controller,
      runner,
      agent,
    });

    return { runId };
  }

  stop(runId: string): void {
    const run = this.active.get(runId);
    if (!run) {
      return;
    }
    this.approvals.cancelRun(runId);
    run.controller.abort();
  }

  respondToApproval(approvalId: string, approved: boolean): void {
    this.approvals.respond(approvalId, approved);
  }

  isRunning(sessionId: string): boolean {
    return [...this.active.values()].some((run) => run.sessionId === sessionId);
  }

  private async execute(input: {
    runId: string;
    sessionId: string;
    controller: AbortController;
    runner: Runner;
    agent: Agent;
  }): Promise<void> {
    const { runId, sessionId, controller, runner, agent } = input;
    const tools = new Map<string, ToolActivity>();
    let usage: { inputTokens: number; outputTokens: number } | undefined;
    try {
      const sessionStore = new SqliteAgentSession(this.db, sessionId);
      const result = await runner.run(agent, [], {
        session: sessionStore,
        stream: true,
        signal: controller.signal,
      });

      for await (const event of result as AsyncIterable<RunStreamEvent>) {
        this.handleEvent(runId, sessionId, event, tools, (next) => {
          usage = next;
        });
      }

      this.emit({ runId, sessionId, type: 'run_finished', ...(usage ? { usage } : {}) });
    } catch (error) {
      if (controller.signal.aborted) {
        this.emit({ runId, sessionId, type: 'run_cancelled' });
      } else {
        this.emit({ runId, sessionId, type: 'run_failed', error: mapError(error) });
      }
    } finally {
      this.active.delete(runId);
    }
  }

  private handleEvent(
    runId: string,
    sessionId: string,
    event: RunStreamEvent,
    tools: Map<string, ToolActivity>,
    setUsage: (usage: { inputTokens: number; outputTokens: number }) => void,
  ): void {
    if (event.type === 'raw_model_stream_event') {
      const data = event.data as RawEvent;
      if (data.type === 'output_text_delta' && typeof data.delta === 'string' && data.delta.length > 0) {
        this.emit({ runId, sessionId, type: 'text_delta', delta: data.delta });
      }
      if (data.type === 'response_done' && data.response?.usage) {
        setUsage({
          inputTokens: Number(data.response.usage.inputTokens ?? 0),
          outputTokens: Number(data.response.usage.outputTokens ?? 0),
        });
      }
      return;
    }

    if (event.type === 'run_item_stream_event' && event.name === 'tool_called') {
      const raw = event.item.rawItem as unknown as { name?: string; arguments?: string; callId?: string };
      const tool: ToolActivity = {
        id: raw.callId ?? randomUUID(),
        name: raw.name ?? 'tool',
        target: toolTarget(raw.arguments ?? '{}'),
        status: 'running',
      };
      tools.set(tool.id, tool);
      this.emit({ runId, sessionId, type: 'tool_started', tool });
      return;
    }

    if (event.type === 'run_item_stream_event' && event.name === 'tool_output') {
      const raw = event.item.rawItem as unknown as { callId?: string; output?: unknown };
      const existing = tools.get(raw.callId ?? '');
      const output =
        typeof raw.output === 'string'
          ? raw.output
          : raw.output && typeof raw.output === 'object' && 'text' in raw.output
            ? String((raw.output as { text?: unknown }).text ?? '')
            : '';
      const tool: ToolActivity = {
        id: raw.callId ?? randomUUID(),
        name: existing?.name ?? 'tool',
        target: existing?.target ?? '',
        status: output.startsWith('Error:') || output.startsWith('The user denied') ? 'failed' : 'completed',
        ...(output ? { detail: output.slice(0, 500) } : {}),
      };
      tools.set(tool.id, tool);
      this.emit({ runId, sessionId, type: 'tool_finished', tool });
    }
  }
}
