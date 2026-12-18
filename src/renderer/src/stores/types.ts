import type { AgenticwayStatus, ResolvedTheme, ThemeMode } from '@shared/contracts/common.contract';
import type {
  AgentPlan,
  ApprovalRequest,
  ChatMessage,
  FileAttachment,
  Session,
  ToolActivity,
} from '@shared/contracts/chat.contract';
import type { FileNode, Project, ViewerTarget } from '@shared/contracts/project.contract';
import type { ModelInfo, ProviderView } from '@shared/contracts/provider.contract';
import type { PlatformCatalog, PlatformStatus } from '@shared/contracts/platform.contract';

export type SettingsTab = 'providers' | 'search' | 'appearance' | 'safety' | 'rules' | 'about';

export type Notice = {
  id: string;
  kind: 'error' | 'success' | 'info';
  message: string;
};

export type StreamingTextPart = {
  kind: 'text';
  id: string;
  text: string;
  at: string;
};

export type StreamingToolPart = {
  kind: 'tool';
  tool: ToolActivity;
  at: string;
};

export type StreamingPart = StreamingTextPart | StreamingToolPart;

export type ReconnectState = {
  attempt: number;
  delayMs: number;
  nextRetryAt: string;
  connecting?: boolean;
};

export type StreamingState = {
  runId: string | null;
  text: string;
  parts: StreamingPart[];
  reasoning: string;
  tools: ToolActivity[];
  usage?: import('@shared/contracts/chat.contract').TokenUsage;
  pendingUsage?: import('@shared/contracts/chat.contract').TokenUsage;
  turnHasText?: boolean;
  compacting: boolean;
  reconnect?: ReconnectState;
};

export type WorkspaceState = {
  initialized: boolean;
  bootError: string | null;
  projects: Project[];
  project: Project | null;
  sessions: Session[];
  activeSessionId: string | null;
  messages: ChatMessage[];
  plan: AgentPlan | null;
  providers: ProviderView[];
  models: Record<string, ModelInfo[]>;
  selectedProviderId: string | null;
  selectedModel: string | null;
  tree: Record<string, FileNode[]>;
  expanded: Record<string, boolean>;
  loadingDirs: Record<string, boolean>;
  viewerTarget: ViewerTarget | null;
  openFilePath: string | null;
  loadingFile: boolean;
  streaming: StreamingState;
  contextTokens: number;
  previewImages: Record<string, string>;
  themeMode: ThemeMode;
  theme: ResolvedTheme;
  settingsOpen: boolean;
  settingsTab: SettingsTab;
  approval: ApprovalRequest | null;
  agenticway: AgenticwayStatus | null;
  notices: Notice[];
  skillsOpen: boolean;
  platformStatus: PlatformStatus | null;
  platformCatalog: PlatformCatalog | null;
  platformLoading: boolean;
  platformBusySkillId: string | null;
  platformError: string | null;
};

export type WorkspaceActions = {
  bootstrap: () => Promise<void>;
  openProjectDialog: () => Promise<void>;
  switchProject: (projectId: string, preferredSessionId?: string | null) => Promise<void>;
  refreshProjects: () => Promise<void>;
  createSession: () => Promise<Session | null>;
  selectSession: (sessionId: string) => Promise<void>;
  renameSession: (sessionId: string, title: string) => Promise<void>;
  deleteSession: (sessionId: string) => Promise<void>;
  loadMessages: (sessionId: string) => Promise<void>;
  setSelection: (providerId: string, model: string) => Promise<void>;
  loadModels: (providerId: string, refresh?: boolean, silent?: boolean) => Promise<ModelInfo[]>;
  toggleDirectory: (path: string) => Promise<void>;
  refreshExplorer: () => Promise<void>;
  scheduleExplorerRefresh: (projectId: string) => void;
  openFile: (path: string) => Promise<void>;
  closeFile: () => void;
  send: (text: string, attachments?: FileAttachment[]) => Promise<void>;
  stop: () => Promise<void>;
  compactContext: () => Promise<void>;
  refreshProviders: () => Promise<void>;
  setTheme: (mode: ThemeMode) => Promise<void>;
  applyResolvedTheme: (theme: ResolvedTheme) => void;
  openSettings: (tab?: SettingsTab) => void;
  closeSettings: () => void;
  setSettingsTab: (tab: SettingsTab) => void;
  reloadAgenticway: () => Promise<void>;
  openSkills: () => void;
  closeSkills: () => void;
  loadPlatform: () => Promise<void>;
  platformLogin: () => Promise<void>;
  platformLogout: () => Promise<void>;
  platformSetBaseUrl: (baseUrl: string) => Promise<void>;
  platformTrial: (skillId: string) => Promise<void>;
  platformCheckout: (skillId: string) => Promise<void>;
  platformInstall: (skillId: string) => Promise<void>;
  platformUninstall: (skillId: string) => Promise<void>;
  platformSync: () => Promise<void>;
  pushNotice: (kind: Notice['kind'], message: string) => void;
  dismissNotice: (id: string) => void;
  setApproval: (request: ApprovalRequest | null) => void;
  respondApproval: (approved: boolean, alwaysAllow?: boolean) => Promise<void>;
  handleChatEvent: (event: import('@shared/contracts/chat.contract').ChatStreamEvent) => void;
};

export type StoreSet = (
  partial: Partial<WorkspaceState> | ((state: WorkspaceState) => Partial<WorkspaceState>),
) => void;

export type StoreGet = () => WorkspaceState & WorkspaceActions;
