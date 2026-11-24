import { BrowserWindow, ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '@shared/contracts/ipc-channels';
import type { Database } from '../db/database';
import {
  activateProject,
  listKnownProjects,
  openProjectFromDialog,
  removeProject,
} from '../projects/project.service';
import { asIpc, parseInput } from './result';

const idSchema = z.string().min(1).max(200);

export function registerProjectIpc(db: Database): void {
  ipcMain.handle(IPC.projectOpenDialog, (event) =>
    asIpc(async () => {
      const window = BrowserWindow.fromWebContents(event.sender);
      return openProjectFromDialog(db, window);
    }),
  );

  ipcMain.handle(IPC.projectList, () => asIpc(() => listKnownProjects(db)));

  ipcMain.handle(IPC.projectActivate, (_event, raw) =>
    asIpc(async () => {
      const projectId = parseInput(idSchema, raw);
      return activateProject(db, projectId);
    }),
  );

  ipcMain.handle(IPC.projectRemove, (_event, raw) =>
    asIpc(() => {
      const projectId = parseInput(idSchema, raw);
      removeProject(db, projectId);
      return null;
    }),
  );
}
