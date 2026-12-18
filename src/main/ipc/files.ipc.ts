import { BrowserWindow, ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '@shared/contracts/ipc-channels';
import type { FilesChangedEvent } from '@shared/contracts/project.contract';
import type { Database } from '../db/database';
import { findProject } from '../db/repositories/projects.repository';
import { listProjectDirectory, readProjectAsset, readProjectFile } from '../projects/file.service';
import { ServiceError } from '../errors';
import type { PlatformService } from '../platform/platform-service';
import { asIpc, parseInput } from './result';

const listSchema = z.object({
  projectId: z.string().min(1).max(200),
  relativePath: z.string().max(1000),
});

const readSchema = z.object({
  projectId: z.string().min(1).max(200),
  relativePath: z.string().min(1).max(1000),
});

function projectRoot(db: Database, projectId: string): string {
  const project = findProject(db, projectId);
  if (!project) {
    throw new ServiceError('NOT_FOUND', 'Project not found', projectId);
  }
  return project.path;
}

export function broadcastFilesChanged(projectId: string): void {
  if (!projectId) {
    return;
  }
  const event: FilesChangedEvent = { projectId };
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send(IPC.filesChanged, event);
  }
}

export function registerFileIpc(db: Database, platform: PlatformService): void {
  ipcMain.handle(IPC.filesList, (_event, raw) =>
    asIpc(() => {
      const input = parseInput(listSchema, raw);
      return listProjectDirectory(projectRoot(db, input.projectId), input.relativePath);
    }),
  );

  ipcMain.handle(IPC.filesRead, (_event, raw) =>
    asIpc(() => {
      const input = parseInput(readSchema, raw);
      return readProjectFile(projectRoot(db, input.projectId), input.relativePath);
    }),
  );

  ipcMain.handle(IPC.filesAsset, (_event, raw) =>
    asIpc(async () => {
      const input = parseInput(readSchema, raw);
      if (!platform.workspaceAccess().active) {
        throw new ServiceError(
          'PREMIUM_REQUIRED',
          'Document and media viewers require the Document and Media Workspace skill',
        );
      }
      return readProjectAsset(projectRoot(db, input.projectId), input.relativePath);
    }),
  );
}
