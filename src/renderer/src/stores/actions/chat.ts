import type { ChatStreamEvent } from '@shared/contracts/chat.contract';
import { call, errorMessage } from '../../lib/bridge';
import type { StoreGet, StoreSet, WorkspaceActions } from '../types';

export function createChatActions(
  set: StoreSet,
  get: StoreGet,
): Pick<WorkspaceActions, 'send' | 'stop' | 'handleChatEvent'> {
  return {
    send: async (text, images = []) => {
      const sessionId = get().activeSessionId;
      if (!sessionId) {
        return;
      }
      if (text.trim().length === 0 && images.length === 0) {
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
        const handle = await call(window.mayacode.chat.send(sessionId, text, get().openFilePath, images));
        set({ streaming: { runId: handle.runId, text: '', reasoning: '', tools: [] } });
        await get().loadMessages(sessionId);
      } catch (error) {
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

    handleChatEvent: (event: ChatStreamEvent) => {
      const state = get();
      if (event.sessionId !== state.activeSessionId) {
        return;
      }
      if (event.type === 'run_started') {
        set({ streaming: { runId: event.runId, text: '', reasoning: '', tools: [] } });
        return;
      }
      if (event.type === 'text_delta') {
        set({ streaming: { ...state.streaming, text: state.streaming.text + event.delta } });
        return;
      }
      if (event.type === 'reasoning_delta') {
        set({ streaming: { ...state.streaming, reasoning: state.streaming.reasoning + event.delta } });
        return;
      }
      if (event.type === 'tool_started' || event.type === 'tool_finished') {
        const others = state.streaming.tools.filter((tool) => tool.id !== event.tool.id);
        set({ streaming: { ...state.streaming, tools: [...others, event.tool] } });
        return;
      }
      if (event.type === 'run_failed') {
        set({ streaming: { runId: null, text: '', reasoning: '', tools: [] } });
        get().pushNotice('error', event.error.message);
        void get().loadMessages(event.sessionId);
        return;
      }
      if (event.type === 'run_cancelled') {
        set({ streaming: { runId: null, text: '', reasoning: '', tools: [] } });
        void get().loadMessages(event.sessionId);
        return;
      }
      if (event.type === 'run_finished') {
        void (async () => {
          await get().loadMessages(event.sessionId);
          set({ streaming: { runId: null, text: '', reasoning: '', tools: [] } });
          const project = get().project;
          if (project) {
            try {
              const sessions = await call(window.mayacode.sessions.list(project.id));
              set({ sessions });
            } catch {
              /* session list refresh is best effort */
            }
          }
        })();
      }
    },
  };
}
