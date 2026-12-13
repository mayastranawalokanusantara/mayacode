import { BrowserWindow, ipcMain, nativeTheme } from 'electron';
import { z } from 'zod';
import { IPC } from '@shared/contracts/ipc-channels';
import type { Preferences, ResolvedTheme } from '@shared/contracts/common.contract';
import type { Database } from '../db/database';
import { getPreferences, resolveTheme, updatePreferences } from '../settings/settings.service';
import { asIpc, parseInput } from './result';

const themeSchema = z.enum(['system', 'light', 'dark']);

const patchSchema = z.object({
  theme: themeSchema.optional(),
  trustedCommands: z.array(z.string().max(200)).max(50).optional(),
  autoApproveFileChanges: z.boolean().optional(),
  autoApproveCommands: z.boolean().optional(),
  defaultProviderId: z.string().max(200).nullable().optional(),
  defaultModel: z.string().max(200).nullable().optional(),
  lastProjectId: z.string().max(200).nullable().optional(),
  lastSessionId: z.string().max(200).nullable().optional(),
});

export function resolvedTheme(db: Database): ResolvedTheme {
  return resolveTheme(getPreferences(db).theme, nativeTheme.shouldUseDarkColors);
}

export function broadcastTheme(theme: ResolvedTheme): void {
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send(IPC.systemThemeChanged, theme);
  }
}

export function applyStoredTheme(db: Database): void {
  nativeTheme.themeSource = getPreferences(db).theme;
}

export function registerSettingsIpc(db: Database): void {
  ipcMain.handle(IPC.settingsGet, () => asIpc(() => getPreferences(db)));

  ipcMain.handle(IPC.settingsUpdate, (_event, raw) =>
    asIpc(() => {
      const patch = parseInput(patchSchema, raw) as Partial<Preferences>;
      const next = updatePreferences(db, patch);
      if (patch.theme) {
        nativeTheme.themeSource = patch.theme;
        broadcastTheme(resolvedTheme(db));
      }
      return next;
    }),
  );

  ipcMain.handle(IPC.systemTheme, (_event, raw) =>
    asIpc(() => {
      const theme = parseInput(themeSchema, raw);
      const next = updatePreferences(db, { theme });
      nativeTheme.themeSource = theme;
      broadcastTheme(resolvedTheme(db));
      return next;
    }),
  );
}
