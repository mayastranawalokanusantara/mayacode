import { realpath, stat } from 'node:fs/promises';
import { dirname, isAbsolute, resolve, sep } from 'node:path';
import { ServiceError } from '../errors';

function isInside(root: string, candidate: string): boolean {
  return candidate === root || candidate.startsWith(root.endsWith(sep) ? root : `${root}${sep}`);
}

function normalizeRelative(relativePath: string): string {
  if (relativePath.includes('\0')) {
    throw new ServiceError('PATH_OUTSIDE_PROJECT', 'Path contains an invalid character');
  }
  if (isAbsolute(relativePath)) {
    throw new ServiceError('PATH_OUTSIDE_PROJECT', 'Absolute paths are not allowed');
  }
  return relativePath.replace(/^\.\/+/, '').replace(/^\/+/, '');
}

function assertNotGit(relativePath: string): void {
  const segments = relativePath.split(/[\\/]+/);
  if (segments.includes('.git')) {
    throw new ServiceError('PATH_OUTSIDE_PROJECT', 'The .git directory is not accessible');
  }
}

export async function resolveReadPath(rootReal: string, relativePath: string): Promise<string> {
  const relative = normalizeRelative(relativePath);
  assertNotGit(relative);
  const candidate = resolve(rootReal, relative);
  if (!isInside(rootReal, candidate)) {
    throw new ServiceError('PATH_OUTSIDE_PROJECT', 'Path is outside the project');
  }
  let real: string;
  try {
    real = await realpath(candidate);
  } catch {
    throw new ServiceError('NOT_FOUND', 'Path does not exist', relative);
  }
  if (!isInside(rootReal, real)) {
    throw new ServiceError('PATH_OUTSIDE_PROJECT', 'Path resolves outside the project');
  }
  return real;
}

export async function resolveWritePath(rootReal: string, relativePath: string): Promise<string> {
  const relative = normalizeRelative(relativePath);
  assertNotGit(relative);
  if (relative.length === 0) {
    throw new ServiceError('INVALID_INPUT', 'A file path is required');
  }
  const candidate = resolve(rootReal, relative);
  if (!isInside(rootReal, candidate) || candidate === rootReal) {
    throw new ServiceError('PATH_OUTSIDE_PROJECT', 'Path is outside the project');
  }

  let existing = dirname(candidate);
  for (;;) {
    try {
      const info = await stat(existing);
      if (!info.isDirectory()) {
        throw new ServiceError('INVALID_INPUT', 'Parent path is not a directory');
      }
      break;
    } catch (error) {
      if (error instanceof ServiceError) {
        throw error;
      }
      const parent = dirname(existing);
      if (parent === existing) {
        throw new ServiceError('PATH_OUTSIDE_PROJECT', 'Parent path cannot be resolved');
      }
      existing = parent;
    }
  }
  const existingReal = await realpath(existing);
  if (!isInside(rootReal, existingReal)) {
    throw new ServiceError('PATH_OUTSIDE_PROJECT', 'Path resolves outside the project');
  }

  try {
    const targetReal = await realpath(candidate);
    if (!isInside(rootReal, targetReal)) {
      throw new ServiceError('PATH_OUTSIDE_PROJECT', 'Path resolves outside the project');
    }
    return targetReal;
  } catch (error) {
    if (error instanceof ServiceError) {
      throw error;
    }
    return candidate;
  }
}
