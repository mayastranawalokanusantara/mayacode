import { access, realpath, stat } from 'node:fs/promises';
import { constants } from 'node:fs';
import { basename, resolve } from 'node:path';
import { BrowserWindow, dialog } from 'electron';
import type { Project } from '@shared/contracts/project.contract';
import type { Database } from '../db/database';
import {
  deleteProject,
  findProject,
  listProjects,
  touchProject,
  upsertProject,
} from '../db/repositories/projects.repository';
import { updatePreferences } from '../settings/settings.service';
import { ServiceError } from '../errors';

async function validateDirectory(input: string): Promise<string> {
  const absolute = resolve(input);
  let info;
  try {
    info = await stat(absolute);
    await access(absolute, constants.R_OK);
  } catch {
    throw new ServiceError('PROJECT_UNREADABLE', 'The selected folder cannot be read', absolute);
  }
  if (!info.isDirectory()) {
    throw new ServiceError('PROJECT_UNREADABLE', 'The selected path is not a folder', absolute);
  }
  return realpath(absolute);
}

export async function openProjectFromDialog(db: Database, parent: BrowserWindow | null): Promise<Project | null> {
  const options = {
    title: 'Open project',
    properties: ['openDirectory' as const],
    buttonLabel: 'Open project',
  };
  const result = parent
    ? await dialog.showOpenDialog(parent, options)
    : await dialog.showOpenDialog(options);
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  const selected = result.filePaths[0];
  if (!selected) {
    return null;
  }
  const project = await openProjectByPath(db, selected);
  return project;
}

export async function openProjectByPath(db: Database, input: string): Promise<Project> {
  const real = await validateDirectory(input);
  const name = basename(real) || real;
  const project = upsertProject(db, name, real);
  updatePreferences(db, { lastProjectId: project.id });
  return project;
}

export function listKnownProjects(db: Database): Project[] {
  return listProjects(db);
}

export async function activateProject(db: Database, projectId: string): Promise<Project> {
  const existing = findProject(db, projectId);
  if (!existing) {
    throw new ServiceError('NOT_FOUND', 'Project not found', projectId);
  }
  await validateDirectory(existing.path);
  const project = touchProject(db, projectId);
  if (!project) {
    throw new ServiceError('NOT_FOUND', 'Project not found', projectId);
  }
  updatePreferences(db, { lastProjectId: project.id });
  return project;
}

export function removeProject(db: Database, projectId: string): void {
  const existing = findProject(db, projectId);
  if (!existing) {
    throw new ServiceError('NOT_FOUND', 'Project not found', projectId);
  }
  deleteProject(db, projectId);
  updatePreferences(db, { lastProjectId: null, lastSessionId: null });
}
