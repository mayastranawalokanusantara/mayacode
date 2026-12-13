import { call, errorMessage } from '../../lib/bridge';
import type { StoreGet, StoreSet, WorkspaceActions } from '../types';

export function createProjectActions(
  set: StoreSet,
  get: StoreGet,
): Pick<WorkspaceActions, 'refreshProjects' | 'openProjectDialog' | 'switchProject'> {
  return {
    refreshProjects: async () => {
      try {
        const projects = await call(window.mayacode.project.list());
        set({ projects });
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
      }
    },

    openProjectDialog: async () => {
      try {
        const project = await call(window.mayacode.project.openDialog());
        if (!project) {
          return;
        }
        await get().refreshProjects();
        await get().switchProject(project.id);
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
      }
    },

    switchProject: async (projectId, preferredSessionId) => {
      try {
        const project = await call(window.mayacode.project.activate(projectId));
        set({
          project,
          tree: {},
          expanded: {},
          viewerTarget: null,
          openFilePath: null,
          messages: [],
          activeSessionId: null,
          sessions: [],
        });
        await get().refreshExplorer();
        const sessions = await call(window.mayacode.sessions.list(project.id));
        set({ sessions });
        const target =
          sessions.find((session) => session.id === preferredSessionId) ??
          sessions.find((session) => session.id === get().activeSessionId) ??
          sessions[0];
        if (target) {
          await get().selectSession(target.id);
        } else {
          await get().createSession();
        }
      } catch (error) {
        get().pushNotice('error', errorMessage(error));
      }
    },
  };
}
