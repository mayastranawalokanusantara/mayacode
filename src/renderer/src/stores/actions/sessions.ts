import { call, errorMessage } from '../../lib/bridge';
import type { Session } from '@shared/contracts/chat.contract';
import type { StoreGet, StoreSet, WorkspaceActions } from '../types';

function upsertSession(sessions: Session[], next: Session): Session[] {
  return sessions.map((session) => (session.id === next.id ? next : session));
}

export function createSessionActions(
  set: StoreSet,
  get: StoreGet,
): Pick<
  WorkspaceActions,
  'createSession' | 'selectSession' | 'renameSession' | 'deleteSession' | 'loadMessages'
> {
  return {
    createSession: async () => {
      const project = get().project;
      if (!project) {
        return null;
      }
      try {
        const session = await call(
          window.mayacode.sessions.create(project.id, get().selectedProviderId, get().selectedModel),
        );
        set({ sessions: [session, ...get().sessions] });
        await get().selectSession(session.id);
        return session;
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
        return null;
      }
    },

    selectSession: async (sessionId) => {
      const session = get().sessions.find((item) => item.id === sessionId);
      if (!session) {
        return;
      }
      set({
        activeSessionId: session.id,
        messages: [],
        plan: null,
        contextTokens: session.contextTokens,
        streaming: { runId: null, text: '', parts: [], reasoning: '', tools: [], compacting: false },
      });
      await get().loadMessages(session.id);
      try {
        const plan = await call(window.mayacode.sessions.plan(session.id));
        if (get().activeSessionId === session.id) {
          set({ plan });
        }
      } catch {
        /* plan loading is best effort */
      }

      let providerId =
        session.providerId ??
        get().selectedProviderId ??
        get().providers.find((provider) => provider.hasKey)?.id ??
        get().providers[0]?.id ??
        null;
      const model = session.model ?? get().selectedModel ?? null;
      set({ selectedProviderId: providerId, selectedModel: model });

      const needsContextWindow = session.contextWindow === null;
      if (providerId && needsContextWindow) {
        await get().loadModels(providerId, false, true);
      }
      if (
        providerId &&
        model &&
        (needsContextWindow || session.providerId !== providerId || session.model !== model)
      ) {
        try {
          const updated = await call(window.mayacode.sessions.updateSelection(session.id, providerId, model));
          set({ sessions: upsertSession(get().sessions, updated), contextTokens: updated.contextTokens });
        } catch (error) {
          get().pushNotice('error', errorMessage(error));
        }
      }

      window.mayacode.settings.update({ lastSessionId: session.id }).catch(() => undefined);
    },

    renameSession: async (sessionId, title) => {
      const clean = title.trim();
      if (clean.length === 0) {
        return;
      }
      try {
        const updated = await call(window.mayacode.sessions.rename(sessionId, clean));
        set({ sessions: get().sessions.map((session) => (session.id === updated.id ? updated : session)) });
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
      }
    },

    deleteSession: async (sessionId) => {
      try {
        await call(window.mayacode.sessions.remove(sessionId));
        const sessions = get().sessions.filter((session) => session.id !== sessionId);
        set({ sessions });
        if (get().activeSessionId === sessionId) {
          if (sessions[0]) {
            await get().selectSession(sessions[0].id);
          } else {
            set({ activeSessionId: null, messages: [], contextTokens: 0 });
            await get().createSession();
          }
        }
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
      }
    },

    loadMessages: async (sessionId) => {
      try {
        const messages = await call(window.mayacode.sessions.messages(sessionId));
        if (get().activeSessionId === sessionId) {
          set({ messages });
        }
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
      }
    },
  };
}
