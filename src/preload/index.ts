import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import { IPC } from '@shared/contracts/ipc-channels';
import type { MayacodeBridge, Unsubscribe } from '@shared/contracts/bridge';
import type { AppInfo, AgenticwayStatus, IpcResult, Preferences, ThemeMode } from '@shared/contracts/common.contract';
import type { AgentPlan, ApprovalRequest, ChatMessage, ChatStreamEvent, FileAttachment, RunHandle, Session, ToolActivity } from '@shared/contracts/chat.contract';
import type { FileAsset, FileContent, FileNode, FilesChangedEvent, Project } from '@shared/contracts/project.contract';
import type { ModelInfo, ProviderInput, ProviderTestResult, ProviderUpdate, ProviderView } from '@shared/contracts/provider.contract';
import type { PlatformCatalog, PlatformCheckout, PlatformInstallResult, PlatformStatus, PlatformSyncResult } from '@shared/contracts/platform.contract';
import type { SearchConfigPatch, SearchConfigView, SearchTestResult } from '@shared/contracts/search.contract';

function subscribe<T>(channel: string, listener: (payload: T) => void): Unsubscribe {
  const wrapped = (_event: IpcRendererEvent, payload: T): void => listener(payload);
  ipcRenderer.on(channel, wrapped);
  return () => {
    ipcRenderer.removeListener(channel, wrapped);
  };
}

const bridge: MayacodeBridge = {
  project: {
    openDialog: (): Promise<IpcResult<Project | null>> => ipcRenderer.invoke(IPC.projectOpenDialog),
    list: (): Promise<IpcResult<Project[]>> => ipcRenderer.invoke(IPC.projectList),
    activate: (projectId: string): Promise<IpcResult<Project>> => ipcRenderer.invoke(IPC.projectActivate, projectId),
    remove: (projectId: string): Promise<IpcResult<null>> => ipcRenderer.invoke(IPC.projectRemove, projectId),
  },
  files: {
    list: (projectId: string, relativePath: string): Promise<IpcResult<FileNode[]>> =>
      ipcRenderer.invoke(IPC.filesList, { projectId, relativePath }),
    read: (projectId: string, relativePath: string): Promise<IpcResult<FileContent>> =>
      ipcRenderer.invoke(IPC.filesRead, { projectId, relativePath }),
    asset: (projectId: string, relativePath: string): Promise<IpcResult<FileAsset>> =>
      ipcRenderer.invoke(IPC.filesAsset, { projectId, relativePath }),
    onChanged: (listener: (event: FilesChangedEvent) => void): Unsubscribe =>
      subscribe(IPC.filesChanged, listener),
  },
  attachments: {
    stage: (name: string, mimeType: string, bytes: ArrayBuffer): Promise<IpcResult<FileAttachment>> =>
      ipcRenderer.invoke(IPC.attachmentsStage, { name, mimeType, bytes }),
  },
  sessions: {
    list: (projectId: string): Promise<IpcResult<Session[]>> => ipcRenderer.invoke(IPC.sessionsList, projectId),
    create: (projectId: string, providerId: string | null, model: string | null): Promise<IpcResult<Session>> =>
      ipcRenderer.invoke(IPC.sessionsCreate, { projectId, providerId, model }),
    rename: (sessionId: string, title: string): Promise<IpcResult<Session>> =>
      ipcRenderer.invoke(IPC.sessionsRename, { sessionId, title }),
    remove: (sessionId: string): Promise<IpcResult<null>> => ipcRenderer.invoke(IPC.sessionsDelete, sessionId),
    messages: (sessionId: string): Promise<IpcResult<ChatMessage[]>> =>
      ipcRenderer.invoke(IPC.sessionsMessages, sessionId),
    plan: (sessionId: string): Promise<IpcResult<AgentPlan | null>> =>
      ipcRenderer.invoke(IPC.sessionsPlan, sessionId),
    updateSelection: (sessionId: string, providerId: string, model: string): Promise<IpcResult<Session>> =>
      ipcRenderer.invoke(IPC.sessionsSelection, { sessionId, providerId, model }),
  },
  providers: {
    list: (): Promise<IpcResult<ProviderView[]>> => ipcRenderer.invoke(IPC.providersList),
    create: (input: ProviderInput): Promise<IpcResult<ProviderView>> => ipcRenderer.invoke(IPC.providersCreate, input),
    update: (id: string, patch: ProviderUpdate): Promise<IpcResult<ProviderView>> =>
      ipcRenderer.invoke(IPC.providersUpdate, { id, patch }),
    remove: (id: string): Promise<IpcResult<null>> => ipcRenderer.invoke(IPC.providersRemove, id),
    test: (id: string): Promise<IpcResult<ProviderTestResult>> => ipcRenderer.invoke(IPC.providersTest, id),
    models: (providerId: string, refresh: boolean): Promise<IpcResult<ModelInfo[]>> =>
      ipcRenderer.invoke(IPC.modelsList, { providerId, refresh }),
  },
  search: {
    getConfig: (): Promise<IpcResult<SearchConfigView>> => ipcRenderer.invoke(IPC.searchConfigGet),
    updateConfig: (patch: SearchConfigPatch): Promise<IpcResult<SearchConfigView>> =>
      ipcRenderer.invoke(IPC.searchConfigUpdate, patch),
    test: (): Promise<IpcResult<SearchTestResult>> => ipcRenderer.invoke(IPC.searchTest),
  },
  chat: {
    send: (
      sessionId: string,
      text: string,
      activeFilePath?: string | null,
      attachments?: FileAttachment[],
    ): Promise<IpcResult<RunHandle>> =>
      ipcRenderer.invoke(IPC.chatSend, { sessionId, text, activeFilePath: activeFilePath ?? null, attachments }),
    stop: (runId: string): Promise<IpcResult<null>> => ipcRenderer.invoke(IPC.chatStop, runId),
    compact: (sessionId: string): Promise<IpcResult<{ summary: string; estimatedTokens: number }>> =>
      ipcRenderer.invoke(IPC.chatCompact, { sessionId }),
    respondToApproval: (approvalId: string, approved: boolean, alwaysAllow = false): Promise<IpcResult<null>> =>
      ipcRenderer.invoke(IPC.approvalResponse, { approvalId, approved, alwaysAllow }),
    onEvent: (listener: (event: ChatStreamEvent) => void): Unsubscribe => subscribe(IPC.chatEvent, listener),
    onApproval: (listener: (request: ApprovalRequest) => void): Unsubscribe =>
      subscribe(IPC.approvalRequest, listener),
    onToolActivity: (listener: (tool: ToolActivity) => void): Unsubscribe =>
      subscribe(IPC.chatEvent, (event: ChatStreamEvent) => {
        if (event.type === 'tool_started' || event.type === 'tool_finished') {
          listener(event.tool);
        }
      }),
  },
  settings: {
    get: (): Promise<IpcResult<Preferences>> => ipcRenderer.invoke(IPC.settingsGet),
    update: (patch: Partial<Preferences>): Promise<IpcResult<Preferences>> =>
      ipcRenderer.invoke(IPC.settingsUpdate, patch),
    setTheme: (theme: ThemeMode): Promise<IpcResult<Preferences>> => ipcRenderer.invoke(IPC.systemTheme, theme),
  },
  system: {
    appInfo: (): Promise<IpcResult<AppInfo>> => ipcRenderer.invoke(IPC.systemAppInfo),
    agenticway: (): Promise<IpcResult<AgenticwayStatus>> => ipcRenderer.invoke(IPC.systemAgenticway),
    reloadAgenticway: (): Promise<IpcResult<AgenticwayStatus>> => ipcRenderer.invoke(IPC.agenticwayReload),
    windowAction: (action): Promise<IpcResult<null>> => ipcRenderer.invoke(IPC.systemWindow, action),
    onThemeChanged: (listener: (theme: 'light' | 'dark') => void): Unsubscribe =>
      subscribe(IPC.systemThemeChanged, listener),
  },
  platform: {
    status: (): Promise<IpcResult<PlatformStatus>> => ipcRenderer.invoke(IPC.platformStatus),
    login: (): Promise<IpcResult<PlatformStatus>> => ipcRenderer.invoke(IPC.platformLogin),
    logout: (): Promise<IpcResult<PlatformStatus>> => ipcRenderer.invoke(IPC.platformLogout),
    setBaseUrl: (baseUrl: string): Promise<IpcResult<PlatformStatus>> =>
      ipcRenderer.invoke(IPC.platformSetBaseUrl, baseUrl),
    catalog: (): Promise<IpcResult<PlatformCatalog>> => ipcRenderer.invoke(IPC.platformCatalog),
    trial: (skillId: string): Promise<IpcResult<PlatformCatalog>> => ipcRenderer.invoke(IPC.platformTrial, skillId),
    checkout: (skillId: string): Promise<IpcResult<PlatformCheckout>> => ipcRenderer.invoke(IPC.platformCheckout, skillId),
    install: (skillId: string): Promise<IpcResult<PlatformInstallResult>> => ipcRenderer.invoke(IPC.platformInstall, skillId),
    uninstall: (skillId: string): Promise<IpcResult<PlatformSyncResult>> =>
      ipcRenderer.invoke(IPC.platformUninstall, skillId),
    sync: (): Promise<IpcResult<PlatformSyncResult>> => ipcRenderer.invoke(IPC.platformSync),
  },
};

contextBridge.exposeInMainWorld('mayacode', Object.freeze(bridge));
