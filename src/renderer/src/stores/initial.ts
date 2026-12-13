import type { WorkspaceState } from './types';

function preferredTheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export const initialState: WorkspaceState = {
  initialized: false,
  bootError: null,
  projects: [],
  project: null,
  sessions: [],
  activeSessionId: null,
  messages: [],
  plan: null,
  providers: [],
  models: {},
  selectedProviderId: null,
  selectedModel: null,
  tree: {},
  expanded: {},
  loadingDirs: {},
  viewerTarget: null,
  openFilePath: null,
  loadingFile: false,
  streaming: { runId: null, text: '', parts: [], reasoning: '', tools: [], compacting: false },
  contextTokens: 0,
  previewImages: {},
  themeMode: 'system',
  theme: preferredTheme(),
  settingsOpen: false,
  settingsTab: 'providers',
  approval: null,
  agenticway: null,
  notices: [],
  skillsOpen: false,
  platformStatus: null,
  platformCatalog: null,
  platformLoading: false,
  platformBusySkillId: null,
  platformError: null,
};
