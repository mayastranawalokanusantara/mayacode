import { useEffect } from 'react';
import { useWorkspaceStore } from '../stores/store';

export function useExplorerAutoRefresh(): void {
  const scheduleExplorerRefresh = useWorkspaceStore((state) => state.scheduleExplorerRefresh);

  useEffect(() => {
    return window.mayacode.files.onChanged((event) => {
      scheduleExplorerRefresh(event.projectId);
    });
  }, [scheduleExplorerRefresh]);
}
