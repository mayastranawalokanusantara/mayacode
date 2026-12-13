import { call, errorMessage, BridgeError } from '../../lib/bridge';
import { viewerKindForPath } from '@shared/lib/file-kind';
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
