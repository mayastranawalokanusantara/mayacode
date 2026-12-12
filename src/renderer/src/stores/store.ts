import { create } from 'zustand';
import { initialState } from './initial';
import type { StoreGet, StoreSet, WorkspaceActions, WorkspaceState } from './types';
import { createBootstrapAction } from './actions/bootstrap';
import { createProjectActions } from './actions/projects';
import { createSessionActions } from './actions/sessions';
import { createFileActions } from './actions/files';
import { createChatActions } from './actions/chat';
import { createProviderActions } from './actions/providers';
import { createUiActions } from './actions/ui';
import { createPlatformActions } from './actions/platform';

export const useWorkspaceStore = create<WorkspaceState & WorkspaceActions>((set, get) => {
  const storeSet = set as unknown as StoreSet;
  const storeGet = get as unknown as StoreGet;
  return {
    ...initialState,
    ...createBootstrapAction(storeSet, storeGet),
    ...createProjectActions(storeSet, storeGet),
    ...createSessionActions(storeSet, storeGet),
    ...createFileActions(storeSet, storeGet),
    ...createChatActions(storeSet, storeGet),
    ...createProviderActions(storeSet, storeGet),
    ...createUiActions(storeSet, storeGet),
    ...createPlatformActions(storeSet, storeGet),
  };
});
