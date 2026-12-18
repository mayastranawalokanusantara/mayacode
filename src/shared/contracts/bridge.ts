import type {
  AppError,
  AgenticwayStatus,
  AppInfo,
  IpcResult,
  Preferences,
  ThemeMode,
} from './common.contract';
import type { AgentPlan, ChatMessage, ChatStreamEvent, ApprovalRequest, FileAttachment, Session, ToolActivity } from './chat.contract';
import type { FileAsset, FileContent, FileNode, FilesChangedEvent, Project } from './project.contract';
import type { ModelInfo, ProviderInput, ProviderTestResult, ProviderUpdate, ProviderView } from './provider.contract';
import type { PlatformCatalog, PlatformCheckout, PlatformInstallResult, PlatformStatus, PlatformSyncResult } from './platform.contract';
import type { SearchConfigPatch, SearchConfigView, SearchTestResult } from './search.contract';

export type Unsubscribe = () => void;

export type MayacodeBridge = {
  project: {
    openDialog(): Promise<IpcResult<Project | null>>;
    list(): Promise<IpcResult<Project[]>>;
    activate(projectId: string): Promise<IpcResult<Project>>;
    remove(projectId: string): Promise<IpcResult<null>>;
  };
  files: {
    list(projectId: string, relativePath: string): Promise<IpcResult<FileNode[]>>;
    read(projectId: string, relativePath: string): Promise<IpcResult<FileContent>>;
    asset(projectId: string, relativePath: string): Promise<IpcResult<FileAsset>>;
    onChanged(listener: (event: FilesChangedEvent) => void): Unsubscribe;
  };
  attachments: {
    stage(name: string, mimeType: string, bytes: ArrayBuffer): Promise<IpcResult<FileAttachment>>;
  };
  sessions: {
    list(projectId: string): Promise<IpcResult<Session[]>>;
    create(projectId: string, providerId: string | null, model: string | null): Promise<IpcResult<Session>>;
    rename(sessionId: string, title: string): Promise<IpcResult<Session>>;
    remove(sessionId: string): Promise<IpcResult<null>>;
    messages(sessionId: string): Promise<IpcResult<ChatMessage[]>>;
    plan(sessionId: string): Promise<IpcResult<AgentPlan | null>>;
    updateSelection(sessionId: string, providerId: string, model: string): Promise<IpcResult<Session>>;
  };
  providers: {
    list(): Promise<IpcResult<ProviderView[]>>;
    create(input: ProviderInput): Promise<IpcResult<ProviderView>>;
    update(id: string, patch: ProviderUpdate): Promise<IpcResult<ProviderView>>;
    remove(id: string): Promise<IpcResult<null>>;
    test(id: string): Promise<IpcResult<ProviderTestResult>>;
    models(providerId: string, refresh: boolean): Promise<IpcResult<ModelInfo[]>>;
  };
  search: {
    getConfig(): Promise<IpcResult<SearchConfigView>>;
    updateConfig(patch: SearchConfigPatch): Promise<IpcResult<SearchConfigView>>;
    test(): Promise<IpcResult<SearchTestResult>>;
  };
  chat: {
    send(
      sessionId: string,
      text: string,
      activeFilePath?: string | null,
      attachments?: import('./chat.contract').FileAttachment[],
    ): Promise<IpcResult<{ runId: string }>>;
    stop(runId: string): Promise<IpcResult<null>>;
    compact(sessionId: string): Promise<IpcResult<{ summary: string; estimatedTokens: number }>>;
    respondToApproval(approvalId: string, approved: boolean, alwaysAllow?: boolean): Promise<IpcResult<null>>;
    onEvent(listener: (event: ChatStreamEvent) => void): Unsubscribe;
    onApproval(listener: (request: ApprovalRequest) => void): Unsubscribe;
    onToolActivity(listener: (tool: ToolActivity) => void): Unsubscribe;
  };
  settings: {
    get(): Promise<IpcResult<Preferences>>;
    update(patch: Partial<Preferences>): Promise<IpcResult<Preferences>>;
    setTheme(theme: ThemeMode): Promise<IpcResult<Preferences>>;
  };
  system: {
    appInfo(): Promise<IpcResult<AppInfo>>;
    agenticway(): Promise<IpcResult<AgenticwayStatus>>;
    reloadAgenticway(): Promise<IpcResult<AgenticwayStatus>>;
    windowAction(action: 'minimize' | 'maximize' | 'close'): Promise<IpcResult<null>>;
    onThemeChanged(listener: (theme: 'light' | 'dark') => void): Unsubscribe;
  };
  platform: {
    status(): Promise<IpcResult<PlatformStatus>>;
    login(): Promise<IpcResult<PlatformStatus>>;
    logout(): Promise<IpcResult<PlatformStatus>>;
    setBaseUrl(baseUrl: string): Promise<IpcResult<PlatformStatus>>;
    catalog(): Promise<IpcResult<PlatformCatalog>>;
    trial(skillId: string): Promise<IpcResult<PlatformCatalog>>;
    checkout(skillId: string): Promise<IpcResult<PlatformCheckout>>;
    install(skillId: string): Promise<IpcResult<PlatformInstallResult>>;
    uninstall(skillId: string): Promise<IpcResult<PlatformSyncResult>>;
    sync(): Promise<IpcResult<PlatformSyncResult>>;
  };
};

export type BridgeResult<T> = IpcResult<T>;
export type BridgeError = AppError;
