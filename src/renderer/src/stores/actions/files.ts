import { call, errorMessage, BridgeError } from '../../lib/bridge';
import { viewerKindForPath } from '@shared/lib/file-kind';
import type { FileNode } from '@shared/contracts/project.contract';
import type { StoreGet, StoreSet, WorkspaceActions } from '../types';

export const EXPLORER_REFRESH_DELAY_MS = 2_000;

export function createFileActions(
  set: StoreSet,
  get: StoreGet,
): Pick<
  WorkspaceActions,
  'refreshExplorer' | 'scheduleExplorerRefresh' | 'toggleDirectory' | 'openFile' | 'closeFile'
> {
  let refreshTimer: number | null = null;
  let refreshSequence = 0;

  function cancelScheduledRefresh(): void {
    if (refreshTimer !== null) {
      window.clearTimeout(refreshTimer);
      refreshTimer = null;
    }
  }

  async function loadExpandedDirectories(
    projectId: string,
    paths: string[],
  ): Promise<Array<{ path: string; children: FileNode[] | null }>> {
    return Promise.all(
      paths.map(async (path) => {
        try {
          const children = await call(window.mayacode.files.list(projectId, path));
          return { path, children };
        } catch {
          return { path, children: null };
        }
      }),
    );
  }

  return {
    refreshExplorer: async () => {
      const project = get().project;
      if (!project) {
        return;
      }
      cancelScheduledRefresh();
      const sequence = ++refreshSequence;
      const expandedPaths = Object.entries(get().expanded)
        .filter(([, open]) => open)
        .map(([path]) => path);
      try {
        const root = await call(window.mayacode.files.list(project.id, ''));
        const expandedResults = await loadExpandedDirectories(project.id, expandedPaths);
        if (sequence !== refreshSequence || get().project?.id !== project.id) {
          return;
        }
        const tree: Record<string, FileNode[]> = { '': root };
        const expanded: Record<string, boolean> = {};
        for (const result of expandedResults) {
          if (result.children === null) {
            continue;
          }
          tree[result.path] = result.children;
          expanded[result.path] = true;
        }
        set({ tree, expanded, loadingDirs: {} });
      } catch (error) {
        if (sequence === refreshSequence) {
          get().pushNotice('error', errorMessage(error));
        }
      }
    },

    scheduleExplorerRefresh: (projectId) => {
      if (!projectId || get().project?.id !== projectId) {
        return;
      }
      cancelScheduledRefresh();
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null;
        if (get().project?.id === projectId) {
          void get().refreshExplorer();
        }
      }, EXPLORER_REFRESH_DELAY_MS);
    },

    toggleDirectory: async (path) => {
      const project = get().project;
      if (!project) {
        return;
      }
      const expanded = { ...get().expanded };
      if (expanded[path]) {
        delete expanded[path];
        set({ expanded });
        return;
      }
      if (!get().tree[path]) {
        set({ loadingDirs: { ...get().loadingDirs, [path]: true } });
        try {
          const children = await call(window.mayacode.files.list(project.id, path));
          set({ tree: { ...get().tree, [path]: children } });
        } catch (error) {
          get().pushNotice('error', errorMessage(error));
          set({ loadingDirs: { ...get().loadingDirs, [path]: false } });
          return;
        }
      }
      set({
        expanded: { ...get().expanded, [path]: true },
        loadingDirs: { ...get().loadingDirs, [path]: false },
      });
    },

    openFile: async (path) => {
      const project = get().project;
      if (!project || get().loadingFile) {
        return;
      }
      const viewerKind = viewerKindForPath(path);
      set({ loadingFile: true });
      try {
        if (viewerKind === 'text') {
          const file = await call(window.mayacode.files.read(project.id, path));
          set({ viewerTarget: { kind: 'text', file }, openFilePath: file.path, loadingFile: false });
          return;
        }
        if (!get().platformCatalog?.workspace?.active) {
          set({ viewerTarget: { kind: 'locked', path, viewerKind }, openFilePath: path, loadingFile: false });
          return;
        }
        const asset = await call(window.mayacode.files.asset(project.id, path));
        if (asset.kind === 'text' || asset.kind === 'unsupported') {
          const file = await call(window.mayacode.files.read(project.id, path));
          set({ viewerTarget: { kind: 'text', file }, openFilePath: file.path, loadingFile: false });
          return;
        }
        set({
          viewerTarget: {
            kind: asset.kind,
            path: asset.path,
            viewerKind: asset.kind,
            mimeType: asset.mimeType,
            size: asset.size,
            data: asset.data,
          },
          openFilePath: asset.path,
          loadingFile: false,
        });
      } catch (error) {
        if (error instanceof BridgeError && error.code === 'PREMIUM_REQUIRED') {
          set({ viewerTarget: { kind: 'locked', path, viewerKind }, openFilePath: path, loadingFile: false });
          return;
        }
        set({ loadingFile: false });
        get().pushNotice('error', errorMessage(error));
      }
    },

    closeFile: () => set({ viewerTarget: null, openFilePath: null }),
  };
}
