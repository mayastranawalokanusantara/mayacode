import { call, errorMessage } from '../../lib/bridge';
import type { ModelInfo } from '@shared/contracts/provider.contract';
import type { StoreGet, StoreSet, WorkspaceActions } from '../types';

export function createProviderActions(
  set: StoreSet,
  get: StoreGet,
): Pick<WorkspaceActions, 'refreshProviders' | 'loadModels' | 'setSelection'> {
  return {
    refreshProviders: async () => {
      try {
        const providers = await call(window.mayacode.providers.list());
        const selected = get().selectedProviderId;
        if (selected && !providers.some((provider) => provider.id === selected)) {
          set({ providers, selectedProviderId: providers[0]?.id ?? null, selectedModel: null });
          return;
        }
        set({ providers });
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
      }
    },

    loadModels: async (providerId, refresh = false, silent = false) => {
      const cached = get().models[providerId];
      if (cached && !refresh) {
        return cached;
      }
      try {
        const models = await call(window.mayacode.providers.models(providerId, refresh));
        set({ models: { ...get().models, [providerId]: models } });
        return models;
      } catch (error) {
        if (!silent) {
          get().pushNotice('error', errorMessage(error));
        }
        return [] as ModelInfo[];
      }
    },

    setSelection: async (providerId, model) => {
      set({ selectedProviderId: providerId, selectedModel: model });
      const sessionId = get().activeSessionId;
      if (sessionId) {
        try {
          const updated = await call(window.mayacode.sessions.updateSelection(sessionId, providerId, model));
          set({ sessions: get().sessions.map((session) => (session.id === updated.id ? updated : session)) });
        } catch (error) {
          get().pushNotice('error', errorMessage(error));
        }
      }
      window.mayacode.settings.update({ defaultProviderId: providerId, defaultModel: model }).catch(() => undefined);
    },
  };
}
