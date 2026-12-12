import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { unzipSync } from 'fflate';
import { ServiceError } from '../errors';

const MAX_ARCHIVE_BYTES = 32 << 20;
const MAX_UNCOMPRESSED_BYTES = 64 << 20;
const MAX_ENTRIES = 500;

export type PremiumArchive = {
  root: string;
  files: Array<{ path: string; data: Uint8Array }>;
  uncompressedBytes: number;
};

export function inspectPremiumArchive(data: Buffer): PremiumArchive {
  if (data.length === 0 || data.length > MAX_ARCHIVE_BYTES) {
    throw new ServiceError('PLATFORM_INVALID_ARCHIVE', 'The skill archive size is not allowed');
  }
  let unzipped: Record<string, Uint8Array>;
  try {
    unzipped = unzipSync(new Uint8Array(data));
  } catch {
    throw new ServiceError('PLATFORM_INVALID_ARCHIVE', 'The skill archive is not a valid ZIP');
  }
  const entries = Object.entries(unzipped);
  if (entries.length === 0 || entries.length > MAX_ENTRIES) {
    throw new ServiceError('PLATFORM_INVALID_ARCHIVE', 'The skill archive has an invalid number of files');
  }

  let root = '';
  let uncompressedBytes = 0;
  let hasSkillFile = false;
  const files: Array<{ path: string; data: Uint8Array }> = [];
  for (const [rawName, content] of entries) {
    if (rawName.endsWith('/')) {
      continue;
    }
    if (!rawName || rawName.includes('\\') || rawName.startsWith('/') || rawName.includes('\0')) {
      throw new ServiceError('PLATFORM_INVALID_ARCHIVE', 'The skill archive contains an unsafe path');
    }
    const segments = rawName.split('/');
    if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
      throw new ServiceError('PLATFORM_INVALID_ARCHIVE', 'The skill archive contains an unsafe path');
    }
    if (root === '') {
      root = segments[0] ?? '';
    }
    if (segments[0] !== root || segments.length < 2) {
      throw new ServiceError('PLATFORM_INVALID_ARCHIVE', 'The skill archive must contain one top-level skill folder');
    }
    uncompressedBytes += content.byteLength;
    if (uncompressedBytes > MAX_UNCOMPRESSED_BYTES) {
      throw new ServiceError('PLATFORM_INVALID_ARCHIVE', 'The skill archive expands beyond the size limit');
    }
    const relative = segments.slice(1).join('/');
    if (relative === 'SKILL.md' && content.byteLength > 0) {
      hasSkillFile = true;
    }
    files.push({ path: relative, data: content });
  }
  if (!hasSkillFile) {
    throw new ServiceError('PLATFORM_INVALID_ARCHIVE', 'The skill archive must contain SKILL.md in its root folder');
  }
  return { root, files, uncompressedBytes };
}

export async function extractPremiumArchive(archive: PremiumArchive, targetDir: string): Promise<void> {
  const root = resolve(targetDir);
  await mkdir(root, { recursive: true, mode: 0o700 });
  for (const file of archive.files) {
    const destination = resolve(root, file.path);
    if (destination !== root && !destination.startsWith(root + sep)) {
      throw new ServiceError('PLATFORM_INVALID_ARCHIVE', 'The skill archive escapes the install directory');
    }
    await mkdir(dirname(destination), { recursive: true, mode: 0o700 });
    await writeFile(destination, file.data, { mode: 0o600 });
  }
}
