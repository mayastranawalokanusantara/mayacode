import type { AgenticwayStatus, ResolvedTheme, ThemeMode } from '@shared/contracts/common.contract';
import type {
  ApprovalRequest,
  ChatMessage,
  ImageAttachment,
  Session,
  ToolActivity,
} from '@shared/contracts/chat.contract';
import type { FileContent, FileNode, Project } from '@shared/contracts/project.contract';
import type { ModelInfo, ProviderView } from '@shared/contracts/provider.contract';

export type SettingsTab = 'providers' | 'appearance' | 'safety' | 'rules' | 'about';

export type Notice = {
  id: string;
  kind: 'error' | 'success' | 'info';
  message: string;
};

export type StreamingState = {
  runId: string | null;
  text: string;
  reasoning: string;
  tools: ToolActivity[];
  usage?: import('@shared/contracts/chat.contract').TokenUsage;
  pendingUsage?: import('@shared/contracts/chat.contract').TokenUsage;
  turnHasText?: boolean;
  compacting: boolean;
};

export type WorkspaceState = {
  initialized: boolean;
  bootError: string | null;
  projects: Project[];
  project: Project | null;
  sessions: Session[];
  activeSessionId: string | null;
  messages: ChatMessage[];
  providers: ProviderView[];
  models: Record<string, ModelInfo[]>;
  selectedProviderId: string | null;
  selectedModel: string | null;
  tree: Record<string, FileNode[]>;
  expanded: Record<string, boolean>;
  loadingDirs: Record<string, boolean>;
  viewerFile: FileContent | null;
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
  openFile: (path: string) => Promise<void>;
  closeFile: () => void;
  send: (text: string, images?: ImageAttachment[]) => Promise<void>;
  stop: () => Promise<void>;
  compactContext: () => Promise<void>;
  refreshProviders: () => Promise<void>;
  setTheme: (mode: ThemeMode) => Promise<void>;
  applyResolvedTheme: (theme: ResolvedTheme) => void;
  openSettings: (tab?: SettingsTab) => void;
  closeSettings: () => void;
  setSettingsTab: (tab: SettingsTab) => void;
  reloadAgenticway: () => Promise<void>;
  pushNotice: (kind: Notice['kind'], message: string) => void;
  dismissNotice: (id: string) => void;
  setApproval: (request: ApprovalRequest | null) => void;
  respondApproval: (approved: boolean) => Promise<void>;
  handleChatEvent: (event: import('@shared/contracts/chat.contract').ChatStreamEvent) => void;
};

export type StoreSet = (
  partial: Partial<WorkspaceState> | ((state: WorkspaceState) => Partial<WorkspaceState>),
) => void;

export type StoreGet = () => WorkspaceState & WorkspaceActions;
