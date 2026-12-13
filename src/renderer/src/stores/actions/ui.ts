import type { ResolvedTheme, ThemeMode } from '@shared/contracts/common.contract';
import { call, errorMessage } from '../../lib/bridge';
import type { SettingsTab, StoreGet, StoreSet, WorkspaceActions, WorkspaceState } from '../types';

let themeTransitionTimer: number | undefined;

export function applyTheme(theme: ResolvedTheme, animate = true): void {
  const root = document.documentElement;
  if (root.dataset['theme'] === theme) {
    return;
  }
  if (!animate) {
    window.clearTimeout(themeTransitionTimer);
    root.classList.remove('theme-transition');
    root.dataset['theme'] = theme;
    return;
  }
  root.classList.add('theme-transition');
  void root.offsetWidth;
  root.dataset['theme'] = theme;
  window.clearTimeout(themeTransitionTimer);
  themeTransitionTimer = window.setTimeout(() => {
    root.classList.remove('theme-transition');
  }, 340);
}

export function resolveThemeMode(mode: ThemeMode): ResolvedTheme {
  if (mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return mode;
}

export function createUiActions(
  set: StoreSet,
  get: StoreGet,
): Pick<
  WorkspaceActions,
  | 'pushNotice'
  | 'dismissNotice'
  | 'setTheme'
  | 'applyResolvedTheme'
  | 'openSettings'
  | 'closeSettings'
  | 'setSettingsTab'
  | 'reloadAgenticway'
  | 'setApproval'
  | 'respondApproval'
> {
  return {
    pushNotice: (kind, message) => {
      const id = crypto.randomUUID();
      set((state) => ({ notices: [...state.notices, { id, kind, message }] }));
      if (kind !== 'error') {
        setTimeout(() => {
          set((state) => ({ notices: state.notices.filter((notice) => notice.id !== id) }));
        }, 4000);
      }
    },

    dismissNotice: (id) => {
      set((state) => ({ notices: state.notices.filter((notice) => notice.id !== id) }));
    },

    setTheme: async (mode) => {
      const theme = resolveThemeMode(mode);
      applyTheme(theme);
      set({ themeMode: mode, theme });
      try {
        await call(window.mayacode.settings.setTheme(mode));
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
      }
    },

    applyResolvedTheme: (theme) => {
      applyTheme(theme);
      set({ theme });
    },

    openSettings: (tab?: SettingsTab) => {
      set((state) => ({ settingsOpen: true, settingsTab: tab ?? state.settingsTab }));
    },

    closeSettings: () => set({ settingsOpen: false }),

    setSettingsTab: (tab) => set({ settingsTab: tab }),

    reloadAgenticway: async () => {
      try {
        const status = await call(window.mayacode.system.reloadAgenticway());
        set({ agenticway: status });
        get().pushNotice(status.installed ? 'success' : 'info', status.installed ? 'Rules reloaded' : 'Rules bundle is not installed');
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
      }
    },

    setApproval: (request) => set({ approval: request }),

    respondApproval: async (approved, alwaysAllow = false) => {
      const request = get().approval;
      if (!request) {
        return;
      }
      set({ approval: null });
      try {
        await call(window.mayacode.chat.respondToApproval(request.approvalId, approved, alwaysAllow));
        if (approved && alwaysAllow) {
          get().pushNotice(
            'info',
            request.kind === 'command'
              ? 'Always allow enabled for terminal commands. Change this in Settings > Safety.'
              : 'Always allow enabled for file changes. Change this in Settings > Safety.',
          );
        }
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
      }
    },
  };
}

export type UiState = WorkspaceState;
