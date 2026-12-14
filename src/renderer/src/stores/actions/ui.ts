import { flushSync } from 'react-dom';
import type { ResolvedTheme, ThemeMode } from '@shared/contracts/common.contract';
import { call, errorMessage } from '../../lib/bridge';
import type { SettingsTab, StoreGet, StoreSet, WorkspaceActions, WorkspaceState } from '../types';

let themeTransitionSeq = 0;
let activeThemeTarget: ResolvedTheme | null = null;

function canAnimateTheme(): boolean {
  return (
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export async function applyTheme(
  theme: ResolvedTheme,
  animate = true,
  update?: () => void,
): Promise<void> {
  const root = document.documentElement;
  if (root.dataset['theme'] === theme || activeThemeTarget === theme) {
    update?.();
    return;
  }
  const apply = (): void => {
    if (update) {
      flushSync(update);
    }
    root.dataset['theme'] = theme;
  };
  if (!animate || !canAnimateTheme()) {
    apply();
    return;
  }
  const token = ++themeTransitionSeq;
  activeThemeTarget = theme;
  root.dataset['themeTransition'] = 'true';
  try {
    const transition = document.startViewTransition(() => {
      apply();
    });
    transition.ready.catch(() => undefined);
    transition.updateCallbackDone.catch(() => undefined);
    await transition.finished.catch(() => undefined);
  } finally {
    if (token === themeTransitionSeq) {
      activeThemeTarget = null;
      delete root.dataset['themeTransition'];
    }
  }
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
      await applyTheme(theme, true, () => set({ themeMode: mode, theme }));
      try {
        await call(window.mayacode.settings.setTheme(mode));
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
      }
    },

    applyResolvedTheme: (theme) => {
      if (get().themeMode !== 'system') {
        return;
      }
      void applyTheme(theme, true, () => set({ theme }));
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
