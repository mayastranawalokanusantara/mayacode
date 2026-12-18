import { useEffect } from 'react';
import { useWorkspaceStore } from '../stores/store';

export const PLATFORM_AUTO_SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;

export function usePlatformAutoSync(): void {
  const platformSync = useWorkspaceStore((state) => state.platformSync);

  useEffect(() => {
    const run = (): void => {
      void platformSync();
    };
    run();
    const interval = window.setInterval(run, PLATFORM_AUTO_SYNC_INTERVAL_MS);
    const onVisibility = (): void => {
      if (document.visibilityState === 'visible') {
        run();
      }
    };
    window.addEventListener('focus', run);
    window.addEventListener('online', run);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', run);
      window.removeEventListener('online', run);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [platformSync]);
}
