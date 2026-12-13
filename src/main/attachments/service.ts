import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import type { FileAttachment } from '@shared/contracts/chat.contract';
import {
  MAX_ATTACHMENT_BYTES,
  MAX_IMAGE_ATTACHMENT_BYTES,
  attachmentKindFor,
} from '@shared/lib/file-kind';
import { ServiceError } from '../errors';
import { resolveWritePath } from '../projects/path-guard';

const ID_PATTERN = /^[a-f0-9-]{36}$/;

export function safeAttachmentName(name: string): string {
  const base = basename(name.replace(/\\/g, '/'));
  const cleaned = base.replace(/[^A-Za-z0-9._-]/g, '_').replace(/^\.+/, '').slice(0, 120);
  if (cleaned.length === 0) {
    return 'attachment';
  }
  return cleaned;
}

function isInside(root: string, candidate: string): boolean {
  return candidate === root || candidate.startsWith(root.endsWith(sep) ? root : `${root}${sep}`);
}

export function attachmentFilePath(root: string, attachment: Pick<FileAttachment, 'id' | 'name'>): string {
  if (!ID_PATTERN.test(attachment.id)) {
    throw new ServiceError('INVALID_INPUT', 'Attachment id is invalid');
  }
  const filePath = resolve(root, attachment.id, safeAttachmentName(attachment.name));
  const directory = resolve(root, attachment.id);
  if (!isInside(directory, filePath)) {
    throw new ServiceError('INVALID_INPUT', 'Attachment path is invalid');
  }
  return filePath;
}

export async function stageAttachment(input: {
  root: string;
  name: string;
  mimeType: string;
  bytes: ArrayBuffer | Uint8Array;
}): Promise<FileAttachment> {
  const buffer = input.bytes instanceof Uint8Array ? Buffer.from(input.bytes) : Buffer.from(new Uint8Array(input.bytes));
  if (buffer.byteLength === 0) {
    throw new ServiceError('INVALID_INPUT', 'Attachment is empty');
  }
  if (buffer.byteLength > MAX_ATTACHMENT_BYTES) {
    throw new ServiceError('ATTACHMENT_TOO_LARGE', 'Each attachment must be 25 MB or smaller');
  }
  const name = safeAttachmentName(input.name);
  const mimeType = input.mimeType.trim().slice(0, 160) || 'application/octet-stream';
  const kind = attachmentKindFor(name, mimeType);
  if (kind === 'image' && buffer.byteLength > MAX_IMAGE_ATTACHMENT_BYTES) {
    throw new ServiceError('ATTACHMENT_TOO_LARGE', 'Image attachments must be 5 MB or smaller');
  }
  const id = randomUUID();
  const directory = join(input.root, id);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await writeFile(join(directory, name), buffer, { mode: 0o600 });
  const dataUrl =
    kind === 'image' && buffer.byteLength <= MAX_IMAGE_ATTACHMENT_BYTES
      ? `data:${mimeType};base64,${buffer.toString('base64')}`
      : undefined;
  return {
    id,
    name,
    mimeType,
    size: buffer.byteLength,
    kind,
    ...(dataUrl ? { dataUrl } : {}),
  };
}

export async function attachmentBytes(
  root: string,
  attachment: Pick<FileAttachment, 'id' | 'name'>,
): Promise<Buffer> {
  const filePath = attachmentFilePath(root, attachment);
  try {
    return await readFile(filePath);
  } catch {
    throw new ServiceError('NOT_FOUND', 'The staged attachment is no longer available. Attach it again.');
  }
}

export async function cleanupStagedAttachments(root: string, maxAgeDays = 7): Promise<number> {
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return 0;
  }
  const cutoff = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isDirectory() || !ID_PATTERN.test(entry.name)) {
      continue;
    }
    const directory = join(root, entry.name);
    try {
      const info = await stat(directory);
      if (info.mtimeMs < cutoff) {
        await rm(directory, { recursive: true, force: true });
        removed += 1;
      }
    } catch {
      // A concurrent cleanup already removed it.
    }
  }
  return removed;
}

export async function copyAttachmentToProject(
  attachmentRoot: string,
  projectRoot: string,
  attachment: Pick<FileAttachment, 'id' | 'name'>,
  destination: string,
): Promise<{ path: string; bytes: number }> {
  const source = attachmentFilePath(attachmentRoot, attachment);
  const info = await stat(source);
  const target = await resolveWritePath(projectRoot, destination);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(source, target);
  return { path: relative(projectRoot, target).split('\\').join('/'), bytes: info.size };
}
