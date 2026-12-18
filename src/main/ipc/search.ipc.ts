import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '@shared/contracts/ipc-channels';
import type { SearchConfigPatch } from '@shared/contracts/search.contract';
import type { SearchService } from '../search/search.service';
import { asIpc, parseInput } from './result';

const updateSchema = z.object({
  baseUrl: z.string().max(400).optional(),
  apiKey: z.string().max(400).nullable().optional(),
});

export function registerSearchIpc(search: SearchService): void {
  ipcMain.handle(IPC.searchConfigGet, () => asIpc(() => search.config()));

  ipcMain.handle(IPC.searchConfigUpdate, (_event, raw) =>
    asIpc(() => search.updateConfig(parseInput(updateSchema, raw) as SearchConfigPatch)),
  );

  ipcMain.handle(IPC.searchTest, () => asIpc(async () => search.testConnection()));
}
