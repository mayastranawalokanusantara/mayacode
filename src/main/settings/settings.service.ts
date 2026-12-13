import type { Preferences, ResolvedTheme, ThemeMode } from '@shared/contracts/common.contract';
import type { Database } from '../db/database';
import { readAllPreferences, writePreference } from '../db/repositories/settings.repository';

export const DEFAULT_TRUSTED_COMMANDS = ['git status', 'git log --oneline', 'pwd'];

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'system',
  trustedCommands: DEFAULT_TRUSTED_COMMANDS,
  autoApproveFileChanges: false,
  autoApproveCommands: false,
  defaultProviderId: null,
  defaultModel: null,
  lastProjectId: null,
  lastSessionId: null,
};

function asTheme(value: string | null): ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'system';
}

function asNullable(value: string | null): string | null {
  return value && value.trim().length > 0 ? value : null;
}

function asBoolean(value: string | null, fallback = false): boolean {
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  return fallback;
}

function asTrustedCommands(value: string | null): string[] {
  if (!value) {
    return [...DEFAULT_TRUSTED_COMMANDS];
  }
  try {
    const parsed = JSON.parse(value) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0);
    }
  } catch {
    return [...DEFAULT_TRUSTED_COMMANDS];
  }
  return [...DEFAULT_TRUSTED_COMMANDS];
}

export function getPreferences(db: Database): Preferences {
  const raw = readAllPreferences(db);
  return {
    theme: asTheme(raw['theme'] ?? null),
    trustedCommands: asTrustedCommands(raw['trustedCommands'] ?? null),
    autoApproveFileChanges: asBoolean(raw['autoApproveFileChanges'] ?? null),
    autoApproveCommands: asBoolean(raw['autoApproveCommands'] ?? null),
    defaultProviderId: asNullable(raw['defaultProviderId'] ?? null),
    defaultModel: asNullable(raw['defaultModel'] ?? null),
    lastProjectId: asNullable(raw['lastProjectId'] ?? null),
    lastSessionId: asNullable(raw['lastSessionId'] ?? null),
  };
}

export function updatePreferences(db: Database, patch: Partial<Preferences>): Preferences {
  const next: Preferences = { ...getPreferences(db), ...patch };
  if (patch.theme !== undefined && !['system', 'light', 'dark'].includes(patch.theme)) {
    next.theme = 'system';
  }
  writePreference(db, 'theme', next.theme);
  writePreference(db, 'trustedCommands', JSON.stringify(next.trustedCommands));
  writePreference(db, 'autoApproveFileChanges', String(next.autoApproveFileChanges));
  writePreference(db, 'autoApproveCommands', String(next.autoApproveCommands));
  writePreference(db, 'defaultProviderId', next.defaultProviderId ?? '');
  writePreference(db, 'defaultModel', next.defaultModel ?? '');
  writePreference(db, 'lastProjectId', next.lastProjectId ?? '');
  writePreference(db, 'lastSessionId', next.lastSessionId ?? '');
  return next;
}

export function resolveTheme(theme: ThemeMode, systemIsDark: boolean): ResolvedTheme {
  if (theme === 'system') {
    return systemIsDark ? 'dark' : 'light';
  }
  return theme;
}
