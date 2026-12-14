import { useEffect } from 'react';
import { useWorkspaceStore } from '../stores/store';
import { resolveThemeMode, applyTheme } from '../stores/actions/ui';

export function useBootstrap(): void {
  const bootstrap = useWorkspaceStore((state) => state.bootstrap);
  const handleChatEvent = useWorkspaceStore((state) => state.handleChatEvent);
  const setApproval = useWorkspaceStore((state) => state.setApproval);
  const applyResolvedTheme = useWorkspaceStore((state) => state.applyResolvedTheme);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const offEvent = window.mayacode.chat.onEvent(handleChatEvent);
    const offApproval = window.mayacode.chat.onApproval(setApproval);
    const offTheme = window.mayacode.system.onThemeChanged((theme) => applyResolvedTheme(theme));
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const mediaListener = (): void => {
      if (useWorkspaceStore.getState().themeMode === 'system') {
        const theme = resolveThemeMode('system');
        void applyTheme(theme, true, () => useWorkspaceStore.setState({ theme }));
      }
    };
    media.addEventListener('change', mediaListener);
    return () => {
      offEvent();
      offApproval();
      offTheme();
      media.removeEventListener('change', mediaListener);
    };
  }, [handleChatEvent, setApproval, applyResolvedTheme]);
}
