import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '@shared/contracts/ipc-channels';
import type { PlatformService } from '../platform/platform-service';
import { asIpc, parseInput } from './result';

const skillIdSchema = z.string().regex(/^[A-Za-z0-9_-]{3,80}$/);
const baseUrlSchema = z.string().min(8).max(400);

export function registerPlatformIpc(platform: PlatformService): void {
  ipcMain.handle(IPC.platformStatus, () => asIpc(() => platform.status()));

  ipcMain.handle(IPC.platformLogin, () => asIpc(() => platform.login()));

  ipcMain.handle(IPC.platformLogout, () => asIpc(() => platform.logout()));

  ipcMain.handle(IPC.platformSetBaseUrl, (_event, raw) =>
    asIpc(() => platform.setBaseUrl(parseInput(baseUrlSchema, raw))),
  );

  ipcMain.handle(IPC.platformCatalog, () => asIpc(() => platform.catalog()));

  ipcMain.handle(IPC.platformTrial, (_event, raw) =>
    asIpc(() => platform.trial(parseInput(skillIdSchema, raw))),
  );

  ipcMain.handle(IPC.platformCheckout, (_event, raw) =>
    asIpc(async () => {
      const checkout = await platform.checkout(parseInput(skillIdSchema, raw));
      await platform.openExternal(checkout.paymentUrl);
      return checkout;
    }),
  );

  ipcMain.handle(IPC.platformInstall, (_event, raw) =>
    asIpc(() => platform.install(parseInput(skillIdSchema, raw))),
  );

  ipcMain.handle(IPC.platformUninstall, (_event, raw) =>
    asIpc(() => platform.uninstall(parseInput(skillIdSchema, raw))),
  );

  ipcMain.handle(IPC.platformSync, () => asIpc(() => platform.sync()));
}
