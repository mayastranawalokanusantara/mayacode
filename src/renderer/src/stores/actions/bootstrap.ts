import { call, errorMessage } from '../../lib/bridge';
import type { StoreGet, StoreSet, WorkspaceActions } from '../types';
import { applyTheme, resolveThemeMode } from './ui';

export function createBootstrapAction(
  set: StoreSet,
  get: StoreGet,
): Pick<WorkspaceActions, 'bootstrap'> {
  return {
    bootstrap: async () => {
      try {
        const preferences = await call(window.mayacode.settings.get());
        const [providers, projects, agenticway] = await Promise.all([
          call(window.mayacode.providers.list()),
          call(window.mayacode.project.list()),
          call(window.mayacode.system.agenticway()),
        ]);
        const theme = resolveThemeMode(preferences.theme);
        void applyTheme(theme, false);
        const preferredProvider =
          providers.find((provider) => provider.id === preferences.defaultProviderId) ??
          providers.find((provider) => provider.hasKey) ??
          providers[0];
        set({
          providers,
          projects,
          agenticway,
          themeMode: preferences.theme,
          theme,
          selectedProviderId: preferredProvider?.id ?? null,
          selectedModel: preferences.defaultModel,
        });

        const lastProject = projects.find((project) => project.id === preferences.lastProjectId);
        if (lastProject) {
          await get().switchProject(lastProject.id, preferences.lastSessionId);
        }
      } catch (error) {
        set({ bootError: errorMessage(error) });
        get().pushNotice('error', errorMessage(error));
      } finally {
        set({ initialized: true });
      }
    },
  };
}
