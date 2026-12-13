import type { ChatStreamEvent, FileAttachment } from '@shared/contracts/chat.contract';
import { call, errorMessage } from '../../lib/bridge';
import type { StoreGet, StoreSet, WorkspaceActions, StreamingState } from '../types';

function emptyStreaming(runId: string | null = null): StreamingState {
  return { runId, text: '', reasoning: '', tools: [], compacting: false };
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
      return {
        streaming: {
          ...state.streaming,
          ...(text.length > 0 ? { text: state.streaming.text + text, turnHasText: true } : {}),
          ...(reasoning.length > 0 ? { reasoning: state.streaming.reasoning + reasoning } : {}),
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
      if (event.type === 'run_started') {
        set({ streaming: emptyStreaming(event.runId) });
        return;
      }
      if (event.type === 'tool_started' || event.type === 'tool_finished') {
        const others = state.streaming.tools.filter((tool) => tool.id !== event.tool.id);
        const tool =
          event.type === 'tool_started' && state.streaming.pendingUsage
            ? { ...event.tool, usage: state.streaming.pendingUsage }
            : event.tool;
        set({
          streaming: {
            ...state.streaming,
            tools: [...others, tool],
            ...(event.type === 'tool_started' ? { pendingUsage: undefined } : {}),
          },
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
        set({
          previewImages: { ...state.previewImages, [`${target.name}|${target.target}`]: event.dataUrl },
          streaming: {
            ...state.streaming,
            tools: state.streaming.tools.map((tool) =>
              tool.id === target.id ? { ...tool, previewDataUrl: event.dataUrl } : tool,
            ),
          },
        });
        return;
      }
      if (event.type === 'terminal_output') {
        const target = findTool(event.toolId);
        if (!target) {
          return;
        }
        const detail = `${target.detail ?? ''}${event.chunk}`.slice(-100_000);
        set({
          streaming: {
            ...state.streaming,
            tools: state.streaming.tools.map((tool) =>
              tool.id === target.id ? { ...tool, detail } : tool,
            ),
          },
        });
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
        set({ streaming: emptyStreaming() });
        get().pushNotice('error', event.error.message);
        void get().loadMessages(event.sessionId);
        return;
      }
      if (event.type === 'run_cancelled') {
        set({ streaming: emptyStreaming() });
        void get().loadMessages(event.sessionId);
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
