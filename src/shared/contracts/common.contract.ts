export type AppErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'PROJECT_UNREADABLE'
  | 'PATH_OUTSIDE_PROJECT'
  | 'FILE_TOO_LARGE'
  | 'ATTACHMENT_TOO_LARGE'
  | 'PREMIUM_REQUIRED'
  | 'BINARY_FILE'
  | 'NO_PROVIDER'
  | 'NO_MODEL'
  | 'NO_API_KEY'
  | 'UNAUTHORIZED'
  | 'PROVIDER_UNREACHABLE'
  | 'PROVIDER_ERROR'
  | 'RUN_ABORTED'
  | 'RUN_IN_PROGRESS'
  | 'KEY_STORE_UNAVAILABLE'
  | 'AGENTICWAY_MISSING'
  | 'PLATFORM_NOT_CONFIGURED'
  | 'PLATFORM_UNREACHABLE'
  | 'PLATFORM_UNAUTHORIZED'
  | 'PLATFORM_NO_ACCESS'
  | 'PLATFORM_INVALID_ARCHIVE'
  | 'PLATFORM_INTEGRITY'
  | 'PLATFORM_LOGIN_TIMEOUT'
  | 'SEARCH_NOT_CONFIGURED'
  | 'SEARCH_RATE_LIMITED'
  | 'SEARCH_ERROR'
  | 'DOWNLOAD_BLOCKED'
  | 'DOWNLOAD_TOO_LARGE'
  | 'DOWNLOAD_FAILED'
  | 'INTERNAL';

export type AppError = {
  code: AppErrorCode;
  message: string;
  detail?: string;
};

export type IpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: AppError };

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export type Preferences = {
  theme: ThemeMode;
  trustedCommands: string[];
  autoApproveFileChanges: boolean;
  autoApproveCommands: boolean;
  defaultProviderId: string | null;
  defaultModel: string | null;
  lastProjectId: string | null;
  lastSessionId: string | null;
};

export type AppInfo = {
  name: string;
  version: string;
  electron: string;
  platform: string;
};

export type AgenticwayStatus = {
  installed: boolean;
  path: string;
  ruleBytes: number;
  skillCount: number;
  premiumSkillCount: number;
  lockedSkillCount: number;
  error?: string;
};
