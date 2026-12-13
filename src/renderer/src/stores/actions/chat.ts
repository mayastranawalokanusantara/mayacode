import type { ChatMessage, ChatStreamEvent, FileAttachment } from '@shared/contracts/chat.contract';
import { call, errorMessage } from '../../lib/bridge';
import type { StoreGet, StoreSet, WorkspaceActions, StreamingState } from '../types';

function emptyStreaming(runId: string | null = null): StreamingState {
  return { runId, text: '', parts: [], reasoning: '', tools: [], compacting: false };
}

function upsertMessage(messages: ChatMessage[], next: ChatMessage): ChatMessage[] {
  const index = messages.findIndex((message) => message.id === next.id);
  if (index >= 0) {
    const copy = [...messages];
    copy[index] = next;
    return copy;
  }
  return [...messages, next].sort((left, right) => left.sequence - right.sequence);
}

export function createChatActions(
  set: StoreSet,
  get: StoreGet,
): Pick<WorkspaceActions, 'send' | 'stop' | 'compactContext' | 'handleChatEvent'> {
  let pendingText = '';
  let pendingReasoning = '';
  let pendingSessionId: string | null = null;
  let flushFrame: number | null = null;

  function flushPending(): void {
    if (flushFrame !== null) {
      cancelAnimationFrame(flushFrame);
      flushFrame = null;
    }
    const sessionId = pendingSessionId;
    const text = pendingText;
    const reasoning = pendingReasoning;
    pendingSessionId = null;
    pendingText = '';
    pendingReasoning = '';
    if (!sessionId || (text.length === 0 && reasoning.length === 0)) {
      return;
    }
    set((state) => {
      if (state.activeSessionId !== sessionId) {
        return {};
      }
      const replaceText = state.streaming.reconnect?.connecting === true && text.length > 0;
      const parts = replaceText
        ? state.streaming.parts.filter((part) => part.kind !== 'text')
        : [...state.streaming.parts];
      if (text.length > 0) {
        const last = parts[parts.length - 1];
        if (last?.kind === 'text') {
          parts[parts.length - 1] = { ...last, text: last.text + text };
        } else {
          parts.push({ kind: 'text', id: crypto.randomUUID(), text, at: new Date().toISOString() });
        }
      }
      return {
        streaming: {
          ...state.streaming,
          ...(text.length > 0
            ? {
                text: replaceText ? text : state.streaming.text + text,
                parts,
                turnHasText: true,
                reconnect: undefined,
              }
            : {}),
          ...(reasoning.length > 0
            ? { reasoning: state.streaming.reasoning + reasoning, reconnect: undefined }
            : {}),
        },
      };
    });
  }

  function scheduleFlush(sessionId: string): void {
    if (pendingSessionId !== null && pendingSessionId !== sessionId) {
      flushPending();
    }
    pendingSessionId = sessionId;
    if (flushFrame !== null) {
      return;
    }
    flushFrame = requestAnimationFrame(() => {
      flushFrame = null;
      flushPending();
    });
  }

  return {
    send: async (text, attachments = []) => {
      const sessionId = get().activeSessionId;
      if (!sessionId) {
        return;
      }
      if (text.trim().length === 0 && attachments.length === 0) {
        return;
      }
      if (!get().selectedProviderId) {
        get().pushNotice('error', 'Add a provider before sending a message');
        get().openSettings('providers');
        return;
      }
      if (!get().selectedModel) {
        get().pushNotice('info', 'Choose a model before sending a message');
        return;
      }
      if (get().streaming.runId) {
        return;
      }
      try {
        const handle = await call(window.mayacode.chat.send(sessionId, text, get().openFilePath, attachments));
        set({ streaming: emptyStreaming(handle.runId) });
        await get().loadMessages(sessionId);
      } catch (error) {
        set({ streaming: emptyStreaming() });
        get().pushNotice('error', errorMessage(error));
      }
    },

    stop: async () => {
      const runId = get().streaming.runId;
      if (!runId) {
        return;
      }
      try {
        await call(window.mayacode.chat.stop(runId));
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
      }
    },

    compactContext: async () => {
      const sessionId = get().activeSessionId;
      if (!sessionId) {
        return;
      }
      try {
        const result = await call(window.mayacode.chat.compact(sessionId));
        await get().loadMessages(sessionId);
        const project = get().project;
        if (project) {
          const sessions = await call(window.mayacode.sessions.list(project.id));
          set({ sessions });
        }
        set({ contextTokens: result.estimatedTokens });
        get().pushNotice('success', 'Context compacted');
      } catch (error) {
        set((state) => ({ streaming: { ...state.streaming, compacting: false } }));
        get().pushNotice('error', errorMessage(error));
      }
    },

    handleChatEvent: (event: ChatStreamEvent) => {
      if (event.sessionId !== get().activeSessionId) {
        return;
      }
      if (event.type === 'text_delta') {
        pendingText += event.delta;
        scheduleFlush(event.sessionId);
        return;
      }
      if (event.type === 'reasoning_delta') {
        pendingReasoning += event.delta;
        scheduleFlush(event.sessionId);
        return;
      }
      flushPending();
      const state = get();
      if (event.type === 'plan_updated') {
        set((current) => ({
          plan: event.plan,
          messages: upsertMessage(current.messages, event.message),
          streaming: { ...current.streaming, reconnect: undefined },
        }));
        return;
      }
      if (event.type === 'run_started') {
        set({ streaming: emptyStreaming(event.runId) });
        return;
      }
      if (event.type === 'connection_retrying') {
        set((current) => ({
          streaming: {
            ...current.streaming,
            reconnect: {
              attempt: event.attempt,
              delayMs: event.delayMs,
              nextRetryAt: event.nextRetryAt,
            },
          },
        }));
        return;
      }
      if (event.type === 'connection_restored') {
        set((current) => ({
          streaming: {
            ...current.streaming,
            reconnect: current.streaming.reconnect
              ? { ...current.streaming.reconnect, connecting: true }
              : { attempt: 1, delayMs: 0, nextRetryAt: new Date().toISOString(), connecting: true },
          },
        }));
        return;
      }
      if (event.type === 'tool_started' || event.type === 'tool_finished') {
        set((current) => {
          const others = current.streaming.tools.filter((tool) => tool.id !== event.tool.id);
          const tool =
            event.type === 'tool_started' && current.streaming.pendingUsage
              ? { ...event.tool, usage: current.streaming.pendingUsage }
              : event.tool;
          const parts = [...current.streaming.parts];
          const at = new Date().toISOString();
          const index = parts.findIndex((part) => part.kind === 'tool' && part.tool.id === tool.id);
          if (index >= 0) {
            const existing = parts[index];
            parts[index] = { kind: 'tool', tool, at: existing?.kind === 'tool' ? existing.at : at };
          } else {
            parts.push({ kind: 'tool', tool, at });
          }
          return {
            streaming: {
              ...current.streaming,
              tools: [...others, tool],
              parts,
              reconnect: undefined,
              ...(event.type === 'tool_started' ? { pendingUsage: undefined } : {}),
            },
          };
        });
        return;
      }
      const findTool = (toolId: string): (typeof state.streaming.tools)[number] | undefined =>
        state.streaming.tools.find((tool) => tool.id === toolId) ??
        [...state.streaming.tools].reverse().find((tool) => tool.status === 'running') ??
        state.streaming.tools[state.streaming.tools.length - 1];

      if (event.type === 'preview_image') {
        const target = findTool(event.toolId);
        if (!target) {
          return;
        }
        set((current) => ({
          previewImages: { ...current.previewImages, [`${target.name}|${target.target}`]: event.dataUrl },
          streaming: {
            ...current.streaming,
            tools: current.streaming.tools.map((tool) =>
              tool.id === target.id ? { ...tool, previewDataUrl: event.dataUrl } : tool,
            ),
            parts: current.streaming.parts.map((part) =>
              part.kind === 'tool' && part.tool.id === target.id
                ? { ...part, tool: { ...part.tool, previewDataUrl: event.dataUrl } }
                : part,
            ),
          },
        }));
        return;
      }
      if (event.type === 'terminal_output') {
        const target = findTool(event.toolId);
        if (!target) {
          return;
        }
        const detail = `${target.detail ?? ''}${event.chunk}`.slice(-100_000);
        set((current) => ({
          streaming: {
            ...current.streaming,
            tools: current.streaming.tools.map((tool) =>
              tool.id === target.id ? { ...tool, detail } : tool,
            ),
            parts: current.streaming.parts.map((part) =>
              part.kind === 'tool' && part.tool.id === target.id
                ? { ...part, tool: { ...part.tool, detail } }
                : part,
            ),
          },
        }));
        return;
      }
      if (event.type === 'turn_usage') {
        const hasTurnText = Boolean(state.streaming.turnHasText);
        set({
          contextTokens: event.usage.inputTokens,
          streaming: {
            ...state.streaming,
            turnHasText: false,
            ...(hasTurnText ? { usage: event.usage } : { pendingUsage: event.usage }),
          },
        });
        return;
      }
      if (event.type === 'compaction_started') {
        set({ streaming: { ...state.streaming, compacting: true } });
        return;
      }
      if (event.type === 'compaction_finished') {
        set({ contextTokens: event.estimatedTokens, streaming: { ...state.streaming, compacting: false } });
        void get().loadMessages(event.sessionId);
        return;
      }
      if (event.type === 'compaction_failed') {
        set({ streaming: { ...state.streaming, compacting: false } });
        return;
      }
      if (event.type === 'run_failed') {
        void (async () => {
          await get().loadMessages(event.sessionId);
          set({ streaming: emptyStreaming() });
          get().pushNotice('error', event.error.message);
        })();
        return;
      }
      if (event.type === 'run_cancelled') {
        void (async () => {
          await get().loadMessages(event.sessionId);
          set({ streaming: emptyStreaming() });
        })();
        return;
      }
      if (event.type === 'run_finished') {
        void (async () => {
          await get().loadMessages(event.sessionId);
          set({ streaming: emptyStreaming() });
          const project = get().project;
          if (project) {
            try {
              const sessions = await call(window.mayacode.sessions.list(project.id));
              const active = sessions.find((session) => session.id === event.sessionId);
              set({ sessions, ...(active ? { contextTokens: active.contextTokens } : {}) });
            } catch {
              /* session list refresh is best effort */
            }
          }
        })();
      }
    },
  };
}
