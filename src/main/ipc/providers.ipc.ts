import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '@shared/contracts/ipc-channels';
import type { ProviderInput, ProviderUpdate } from '@shared/contracts/provider.contract';
import type { Database } from '../db/database';
import {
  createProvider,
  listProviderModels,
  listProviderViews,
  removeProvider,
  testProvider,
  updateProvider,
} from '../providers/provider.service';
import { asIpc, parseInput } from './result';

const headerSchema = z.record(z.string().max(80), z.string().max(400));

const createSchema = z.object({
  name: z.string().min(1).max(80),
  baseUrl: z.string().min(1).max(400),
  apiKey: z.string().max(400).optional(),
  extraHeaders: headerSchema.optional(),
  presetKey: z.string().max(80).nullable().optional(),
});

const updateSchema = z.object({
  id: z.string().min(1).max(200),
  patch: z.object({
    name: z.string().max(80).optional(),
    baseUrl: z.string().max(400).optional(),
    apiKey: z.string().max(400).nullable().optional(),
    extraHeaders: headerSchema.optional(),
  }),
});

const modelsSchema = z.object({
  providerId: z.string().min(1).max(200),
  refresh: z.boolean(),
});

export function registerProviderIpc(db: Database): void {
  ipcMain.handle(IPC.providersList, () => asIpc(() => listProviderViews(db)));

  ipcMain.handle(IPC.providersCreate, (_event, raw) =>
    asIpc(() => createProvider(db, parseInput(createSchema, raw) as ProviderInput)),
  );

  ipcMain.handle(IPC.providersUpdate, (_event, raw) =>
    asIpc(() => {
      const input = parseInput(updateSchema, raw);
      return updateProvider(db, input.id, input.patch as ProviderUpdate);
    }),
  );

  ipcMain.handle(IPC.providersRemove, (_event, raw) =>
    asIpc(() => {
      removeProvider(db, parseInput(z.string().min(1).max(200), raw));
      return null;
    }),
  );

  ipcMain.handle(IPC.providersTest, (_event, raw) =>
    asIpc(async () => testProvider(db, parseInput(z.string().min(1).max(200), raw))),
  );

  ipcMain.handle(IPC.modelsList, (_event, raw) =>
    asIpc(async () => {
      const input = parseInput(modelsSchema, raw);
      return listProviderModels(db, input.providerId, input.refresh);
    }),
  );
}
