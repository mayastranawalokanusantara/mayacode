import { randomUUID } from 'node:crypto';
import {
  Agent,
  OpenAIProvider,
  Runner,
  setTracingDisabled,
  type AgentInputItem,
  type RunStreamEvent,
} from '@openai/agents';
import type { AppError } from '@shared/contracts/common.contract';
import type { AgentPlan, ChatStreamEvent, FileAttachment, ImageAttachment, TokenUsage, ToolActivity } from '@shared/contracts/chat.contract';
import type { Database } from '../db/database';
import { findProject } from '../db/repositories/projects.repository';
import { appendMessage, listMessages, upsertPlanMessage } from '../db/repositories/messages.repository';
import {
  findSession,
  maybeSetInitialTitle,
  updateSessionSelection,
} from '../db/repositories/sessions.repository';
import { findProviderRecord } from '../db/repositories/providers.repository';
import { findCachedModel } from '../db/repositories/provider-models.repository';
import { getPreferences, updatePreferences } from '../settings/settings.service';
import { decryptSecret } from '../providers/key-vault';
import { createProviderClient } from '../providers/client.factory';
import { ServiceError } from '../errors';
import { buildInstructions } from './instructions';
import { paths } from '../paths';
import { savePlan } from '../db/repositories/plans.repository';
import {
  isRetryableProviderError,
  reconnectDelayMs,
  reconnectWindowExceeded,
  sleepWithAbort,
} from './reconnect-policy';
import { compactSession } from './compaction.service';
import { recordContextUsage } from '../projects/session.service';
import { buildAgentTools } from './agent-tools';
import { SqliteAgentSession } from './sqlite-session';
import type { AgenticwayService } from './agenticway-service';
import type { ApprovalBridge } from './approval-bridge';
import type { SearchService } from '../search/search.service';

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
    const candidate =
      parsed['path'] ?? parsed['url'] ?? parsed['query'] ?? parsed['command'] ?? parsed['message'] ?? parsed['name'] ?? parsed['id'];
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
  const name = (error as { name?: string }).name ?? '';
  const message = error instanceof Error ? error.message : 'Run failed';
  if (
    name.includes('APIConnection') ||
    /connection error|fetch failed|socket hang up|econnreset|etimedout|terminated|premature close|other side closed|und_err/i.test(message)
  ) {
    return {
      code: 'PROVIDER_UNREACHABLE',
      message:
        'The provider connection was interrupted. Partial output is kept. Send a follow up message to continue.',
      detail: message,
    };
  }
  return { code: 'INTERNAL', message };
}

export class AgentRuntime {
  private readonly active = new Map<string, ActiveRun>();

  constructor(
    private readonly db: Database,
    private readonly agenticway: AgenticwayService,
    private readonly search: SearchService,
    private readonly approvals: ApprovalBridge,
    private readonly emit: (event: ChatStreamEvent) => void,
    private readonly options: {
      allowPrivateDownloads?: boolean;
      onFilesChanged?: (projectId: string) => void;
    } = {},
  ) {}

  async start(input: {
    sessionId: string;
    text: string;
    activeFilePath?: string | null;
    images?: ImageAttachment[];
    attachments?: FileAttachment[];
  }): Promise<{ runId: string }> {
    const text = input.text.trim();
    const images = input.images ?? [];
    const attachments = input.attachments ?? [];
    if (text.length === 0 && images.length === 0 && attachments.length === 0) {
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
    const refreshed = findSession(this.db, session.id) ?? session;
    const contextWindow =
      refreshed.contextWindow ?? findCachedModel(this.db, providerId, model)?.contextWindow ?? null;
    const bundle = await this.agenticway.current();

    if (contextWindow && refreshed.contextTokens >= Math.floor(contextWindow * 0.8)) {
      this.emit({ runId: null, sessionId: session.id, type: 'compaction_started', reason: 'auto' });
      try {
        const result = await compactSession({
          db: this.db,
          sessionId: session.id,
          provider,
          model,
          contextWindow,
          reason: 'auto',
          globalRules: bundle.rules,
        });
        this.emit({
          runId: null,
          sessionId: session.id,
          type: 'compaction_finished',
          summary: result.summary,
          estimatedTokens: result.estimatedTokens,
          ...(result.usage ? { usage: result.usage } : {}),
        });
      } catch (error) {
        this.emit({
          runId: null,
          sessionId: session.id,
          type: 'compaction_failed',
          error: { code: 'PROVIDER_ERROR', message: error instanceof Error ? error.message : 'Compaction failed' },
        });
        throw error;
      }
    }

    const instructions = await buildInstructions(
      {
        projectName: project.name,
        projectPath: project.path,
        activeFilePath: input.activeFilePath ?? null,
        attachments,
      },
      bundle,
    );
    const apiKey = decryptSecret(provider.apiKeyCipher);
    const runId = randomUUID();
    const controller = new AbortController();
    const content: Array<{ type: 'input_text'; text: string } | { type: 'input_image'; image: string }> = [];
    const attachmentNote =
      attachments.length > 0
        ? `Staged attachments for this message:\n${attachments.map((item) => `- ${item.id} ${item.name} (${item.kind}, ${item.size} bytes)`).join('\n')}\nUse list_attachments or save_attachment when the user asks to put a file into the project.`
        : '';
    const promptText = [text, attachmentNote].filter((part) => part.length > 0).join('\n\n');
    if (promptText.length > 0) {
      content.push({ type: 'input_text', text: promptText });
    }
    for (const image of images) {
      content.push({ type: 'input_image', image: image.dataUrl });
    }
    for (const attachment of attachments) {
      if (attachment.kind === 'image' && attachment.dataUrl) {
        content.push({ type: 'input_image', image: attachment.dataUrl });
      }
    }
    const userItem = {
      type: 'message',
      role: 'user',
      content,
    } as AgentInputItem;
    const storedItem = {
      ...userItem,
      ...(images.length > 0 ? { displayImages: images } : {}),
      ...(attachments.length > 0 ? { displayAttachments: attachments } : {}),
    };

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
    maybeSetInitialTitle(this.db, session.id, text.length > 0 ? text : attachments.length > 0 || images.length > 0 ? 'Attachment message' : 'New chat');
    this.emit({ runId, sessionId: session.id, type: 'run_started' });

    const client = createProviderClient(provider, apiKey, session.id);
    const modelProvider = new OpenAIProvider({ openAIClient: client, useResponses: false });
    const runner = new Runner({ modelProvider, modelSettings: { temperature: 0.2 } });
    let planCreated = false;
    const tools = buildAgentTools({
      projectRoot: project.path,
      projectLabel: project.name,
      runId,
      downloadRoot: paths.downloadsTemp,
      allowPrivateDownloads: this.options.allowPrivateDownloads === true,
      searchWeb: (query, signal) =>
        this.search.search(query, {
          ...(signal ? { signal } : {}),
        }),
      approvals: this.approvals,
      bundle,
      attachments,
      attachmentRoot: paths.attachmentsTemp,
      trustedCommands: prefs.trustedCommands,
      approvalPreferences: () => {
        const current = getPreferences(this.db);
        return {
          fileChanges: current.autoApproveFileChanges,
          commands: current.autoApproveCommands,
        };
      },
      setPlan: (plan: AgentPlan) => {
        planCreated = true;
        savePlan(this.db, session.id, plan);
        const message = upsertPlanMessage(this.db, session.id, runId, plan);
        this.emit({ runId, sessionId: session.id, type: 'plan_updated', plan, message });
      },
      hasPlan: () => planCreated,
      emitTerminalOutput: (toolId, stream, chunk) => {
        this.emit({ runId, sessionId: session.id, type: 'terminal_output', toolId, stream, chunk });
      },
      emitPreviewImage: (toolId, dataUrl) => {
        this.emit({ runId, sessionId: session.id, type: 'preview_image', toolId, dataUrl });
      },
      emitFilesChanged: () => {
        this.options.onFilesChanged?.(project.id);
      },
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

  respondToApproval(approvalId: string, approved: boolean, alwaysAllow = false): void {
    const request = this.approvals.respond(approvalId, approved);
    if (!approved || !alwaysAllow || !request) {
      return;
    }
    if (request.kind === 'command') {
      updatePreferences(this.db, { autoApproveCommands: true });
      return;
    }
    updatePreferences(this.db, { autoApproveFileChanges: true });
  }

  async compactNow(sessionId: string): Promise<{ summary: string; estimatedTokens: number }> {
    if (this.isRunning(sessionId)) {
      throw new ServiceError('RUN_IN_PROGRESS', 'Stop the active run before compacting the context');
    }
    const session = findSession(this.db, sessionId);
    if (!session) {
      throw new ServiceError('NOT_FOUND', 'Session not found', sessionId);
    }
    const prefs = getPreferences(this.db);
    const providerId = session.providerId ?? prefs.defaultProviderId;
    const model = session.model ?? prefs.defaultModel;
    if (!providerId || !model) {
      throw new ServiceError('NO_PROVIDER', 'Select a provider and model before compacting');
    }
    const provider = findProviderRecord(this.db, providerId);
    if (!provider) {
      throw new ServiceError('NOT_FOUND', 'Provider not found', providerId);
    }
    const contextWindow =
      session.contextWindow ?? findCachedModel(this.db, providerId, model)?.contextWindow ?? null;
    const bundle = await this.agenticway.current();
    this.emit({ runId: null, sessionId, type: 'compaction_started', reason: 'manual' });
    try {
      const result = await compactSession({
        db: this.db,
        sessionId,
        provider,
        model,
        contextWindow,
        reason: 'manual',
        globalRules: bundle.rules,
      });
      this.emit({
        runId: null,
        sessionId,
        type: 'compaction_finished',
        summary: result.summary,
        estimatedTokens: result.estimatedTokens,
        ...(result.usage ? { usage: result.usage } : {}),
      });
      return { summary: result.summary, estimatedTokens: result.estimatedTokens };
    } catch (error) {
      this.emit({
        runId: null,
        sessionId,
        type: 'compaction_failed',
        error: { code: 'PROVIDER_ERROR', message: error instanceof Error ? error.message : 'Compaction failed' },
      });
      throw error;
    }
  }

  isRunning(sessionId: string): boolean {
    return [...this.active.values()].some((run) => run.sessionId === sessionId);
  }

  private persistToolSnapshot(
    sessionId: string,
    tools: Map<string, ToolActivity>,
    interruptedAt: string | null,
  ): void {
    const recent = listMessages(this.db, sessionId);
    const persisted = new Set<string>();
    for (const message of recent) {
      for (const call of message.toolCalls ?? []) {
        persisted.add(call.id);
      }
      if (message.toolCallId) {
        persisted.add(message.toolCallId);
      }
      for (const tool of message.planActivity ?? []) {
        persisted.add(tool.id);
      }
    }
    const snapshot = [...tools.values()]
      .filter(
        (tool) =>
          !persisted.has(tool.id) &&
          tool.name !== 'update_plan' &&
          !(tool.name === 'tool' && tool.target.length === 0),
      )
      .map((tool) => {
        if (tool.status === 'running') {
          return {
            ...tool,
            status: 'failed' as const,
            detail: `${tool.detail ?? ''}\nInterrupted before this action finished.`.trim(),
          };
        }
        return tool;
      });
    if (snapshot.length === 0 && !interruptedAt) {
      return;
    }
    const timestamp = interruptedAt ?? new Date().toISOString();
    const summary = [
      interruptedAt
        ? `The run was stopped by the user at ${timestamp}.`
        : 'The run ended before all tool actions completed.',
      ...(snapshot.length > 0
        ? [
            'Tool actions recorded before the stop:',
            ...snapshot.map(
              (tool) =>
                `- ${tool.name} ${tool.target} (${tool.status})${tool.detail ? `: ${tool.detail.slice(0, 400)}` : ''}`,
            ),
          ]
        : []),
    ].join('\n');
    appendMessage(this.db, {
      sessionId,
      role: 'system',
      payload: {
        type: 'message',
        role: 'system',
        content: [{ type: 'input_text', text: summary }],
      },
      text: summary,
      planActivity: snapshot,
      ...(interruptedAt ? { interruptedAt } : {}),
    });
  }

  private persistStoppedRun(
    sessionId: string,
    text: string,
    usage: TokenUsage | undefined,
    tools: Map<string, ToolActivity>,
  ): void {
    const partial = text.trim();
    if (partial.length > 0) {
      const recent = listMessages(this.db, sessionId);
      const lastUserIndex = recent.map((item) => item.role).lastIndexOf('user');
      const alreadyPersisted = recent
        .slice(lastUserIndex + 1)
        .some((item) => item.role === 'assistant' && item.text.trim() === partial);
      if (!alreadyPersisted) {
        appendMessage(this.db, {
          sessionId,
          role: 'assistant',
          payload: {
            type: 'message',
            role: 'assistant',
            content: [{ type: 'output_text', text: partial }],
          },
          text: partial,
          ...(usage ? { usage } : {}),
          interrupted: true,
        });
      }
    }
    this.persistToolSnapshot(sessionId, tools, new Date().toISOString());
  }

  private persistFailedRun(
    sessionId: string,
    text: string,
    usage: TokenUsage | undefined,
    markStop: boolean,
    tools: Map<string, ToolActivity>,
  ): void {
    const partial = text.trim();
    if (partial.length > 0) {
      const recent = listMessages(this.db, sessionId);
      const lastUserIndex = recent.map((item) => item.role).lastIndexOf('user');
      const alreadyPersisted = recent
        .slice(lastUserIndex + 1)
        .some((item) => item.role === 'assistant' && item.text.trim() === partial);
      if (!alreadyPersisted) {
        appendMessage(this.db, {
          sessionId,
          role: 'assistant',
          payload: {
            type: 'message',
            role: 'assistant',
            content: [{ type: 'output_text', text: partial }],
          },
          text: partial,
          ...(usage ? { usage } : {}),
          interrupted: true,
        });
      }
    }
    this.persistToolSnapshot(sessionId, tools, markStop ? new Date().toISOString() : null);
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
    const hiddenTools = new Set<string>();
    let usage: TokenUsage | undefined;
    let lastPartial = '';
    let turn = 0;
    let retryAttempt = 0;
    let reconnectStartedAt: number | null = null;
    const sessionStore = new SqliteAgentSession(this.db, sessionId);
    const onUsage = (next: TokenUsage): void => {
      usage = next;
      turn += 1;
      sessionStore.pushUsage(next);
      recordContextUsage(this.db, sessionId, next.inputTokens);
      this.emit({ runId, sessionId, type: 'turn_usage', turn, usage: next });
    };
    try {
      for (;;) {
        let attemptText = '';
        let madeProgress = false;
        try {
          const result = await runner.run(agent, [], {
            session: sessionStore,
            stream: true,
            signal: controller.signal,
            maxTurns: null,
          });

          for await (const event of result as AsyncIterable<RunStreamEvent>) {
            if (event.type === 'raw_model_stream_event') {
              const data = event.data as RawEvent;
              if (data.type === 'output_text_delta' && typeof data.delta === 'string') {
                attemptText += data.delta;
                lastPartial = attemptText;
              }
              if (data.type === 'output_text_delta' || data.type === 'response_done') {
                madeProgress = true;
              }
            }
            if (event.type === 'run_item_stream_event') {
              madeProgress = true;
              if (event.name === 'tool_called') {
                attemptText = '';
                lastPartial = '';
              }
            }
            this.handleEvent(runId, sessionId, event, tools, hiddenTools, onUsage);
          }

          if (controller.signal.aborted) {
            this.persistStoppedRun(sessionId, lastPartial, usage, tools);
            this.emit({ runId, sessionId, type: 'run_cancelled' });
            return;
          }
          this.emit({ runId, sessionId, type: 'run_finished', ...(usage ? { usage } : {}) });
          return;
        } catch (error) {
          if (controller.signal.aborted) {
            this.persistStoppedRun(sessionId, lastPartial, usage, tools);
            this.emit({ runId, sessionId, type: 'run_cancelled' });
            return;
          }
          if (!isRetryableProviderError(error)) {
            this.persistFailedRun(sessionId, lastPartial, usage, false, tools);
            this.emit({ runId, sessionId, type: 'run_failed', error: mapError(error) });
            return;
          }
          if (madeProgress) {
            retryAttempt = 0;
            reconnectStartedAt = null;
          }
          if (reconnectStartedAt === null) {
            reconnectStartedAt = Date.now();
          }
          retryAttempt += 1;
          const delay = reconnectDelayMs(retryAttempt);
          const now = Date.now();
          if (reconnectWindowExceeded(reconnectStartedAt, now, delay)) {
            this.persistFailedRun(sessionId, lastPartial, usage, true, tools);
            this.emit({
              runId,
              sessionId,
              type: 'run_failed',
              error: {
                code: 'PROVIDER_UNREACHABLE',
                message:
                  'The provider connection could not be restored within 60 minutes. Partial output is kept. Send a follow up message to continue.',
                detail: error instanceof Error ? error.message : String(error),
              },
            });
            return;
          }
          this.emit({
            runId,
            sessionId,
            type: 'connection_retrying',
            attempt: retryAttempt,
            delayMs: delay,
            nextRetryAt: new Date(now + delay).toISOString(),
          });
          const slept = await sleepWithAbort(delay, controller.signal);
          if (!slept) {
            this.persistStoppedRun(sessionId, lastPartial, usage, tools);
            this.emit({ runId, sessionId, type: 'run_cancelled' });
            return;
          }
          sessionStore.resetUsage();
          this.emit({ runId, sessionId, type: 'connection_restored' });
        }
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
    hiddenTools: Set<string>,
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
      if (raw.name === 'update_plan') {
        if (raw.callId) {
          hiddenTools.add(raw.callId);
        }
        return;
      }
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
      if (raw.callId && hiddenTools.has(raw.callId)) {
        return;
      }
      const existing = tools.get(raw.callId ?? '');
      if (existing?.name === 'update_plan') {
        return;
      }
      const output =
        typeof raw.output === 'string'
          ? raw.output
          : raw.output && typeof raw.output === 'object' && 'text' in raw.output
            ? String((raw.output as { text?: unknown }).text ?? '')
            : '';
      const failed =
        output.startsWith('Error:') ||
        output.startsWith('The user denied') ||
        /(^|\n)exit [1-9]\d*/.test(output) ||
        /status: (timed out|aborted)/.test(output);
      const skillRead = existing?.name === 'load_skill';
      const tool: ToolActivity = {
        id: raw.callId ?? randomUUID(),
        name: existing?.name ?? 'tool',
        target: existing?.target ?? '',
        status: failed ? 'failed' : 'completed',
        ...(output && (!skillRead || failed) ? { detail: output.slice(0, 100_000) } : {}),
      };
      tools.set(tool.id, tool);
      this.emit({ runId, sessionId, type: 'tool_finished', tool });
    }
  }
}
