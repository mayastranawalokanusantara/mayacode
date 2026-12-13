import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '@shared/contracts/ipc-channels';
import type { Database } from '../db/database';
import {
  createProjectSession,
  deleteChatSession,
  listProjectSessions,
  listSessionMessages,
  renameChatSession,
  setSessionSelection,
} from '../projects/session.service';
import { getPlan } from '../db/repositories/plans.repository';
import { asIpc, parseInput } from './result';

const createSchema = z.object({
  projectId: z.string().min(1).max(200),
  providerId: z.string().min(1).max(200).nullable(),
  model: z.string().min(1).max(200).nullable(),
});

const renameSchema = z.object({
  sessionId: z.string().min(1).max(200),
  title: z.string().min(1).max(200),
});

const idSchema = z.string().min(1).max(200);

const selectionSchema = z.object({
  sessionId: z.string().min(1).max(200),
  providerId: z.string().min(1).max(200),
  model: z.string().min(1).max(200),
});

export function registerSessionIpc(db: Database): void {
  ipcMain.handle(IPC.sessionsList, (_event, raw) =>
    asIpc(() => listProjectSessions(db, parseInput(idSchema, raw))),
  );

  ipcMain.handle(IPC.sessionsCreate, (_event, raw) =>
    asIpc(() => createProjectSession(db, parseInput(createSchema, raw))),
  );

  ipcMain.handle(IPC.sessionsRename, (_event, raw) =>
    asIpc(() => {
      const input = parseInput(renameSchema, raw);
      return renameChatSession(db, input.sessionId, input.title);
    }),
  );

  ipcMain.handle(IPC.sessionsDelete, (_event, raw) =>
    asIpc(() => {
      deleteChatSession(db, parseInput(idSchema, raw));
      return null;
    }),
  );

  ipcMain.handle(IPC.sessionsMessages, (_event, raw) =>
    asIpc(() => listSessionMessages(db, parseInput(idSchema, raw))),
  );

  ipcMain.handle(IPC.sessionsPlan, (_event, raw) =>
    asIpc(() => getPlan(db, parseInput(idSchema, raw))),
  );

  ipcMain.handle(IPC.sessionsSelection, (_event, raw) =>
    asIpc(() => {
      const input = parseInput(selectionSchema, raw);
      return setSessionSelection(db, input.sessionId, input.providerId, input.model);
    }),
  );
}
