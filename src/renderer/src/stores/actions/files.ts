import { call, errorMessage } from '../../lib/bridge';
import type { StoreGet, StoreSet, WorkspaceActions } from '../types';

export function createFileActions(
  set: StoreSet,
  get: StoreGet,
): Pick<WorkspaceActions, 'refreshExplorer' | 'toggleDirectory' | 'openFile' | 'closeFile'> {
  return {
    refreshExplorer: async () => {
      const project = get().project;
      if (!project) {
        return;
      }
      try {
        const root = await call(window.mayacode.files.list(project.id, ''));
        set({ tree: { '': root }, expanded: {}, loadingDirs: {} });
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
      }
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
      set({ loadingFile: true });
      try {
        const file = await call(window.mayacode.files.read(project.id, path));
        set({ viewerFile: file, openFilePath: file.path, loadingFile: false });
      } catch (error) {
        set({ loadingFile: false });
        get().pushNotice('error', errorMessage(error));
      }
    },

    closeFile: () => set({ viewerFile: null, openFilePath: null }),
  };
}
