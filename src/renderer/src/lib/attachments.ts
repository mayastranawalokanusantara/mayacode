import type { FileAttachment } from '@shared/contracts/chat.contract';
import {
  MAX_ATTACHMENT_BYTES,
  MAX_IMAGE_ATTACHMENT_BYTES,
  MAX_TOTAL_ATTACHMENT_BYTES,
  isImageAttachment,
} from '@shared/lib/file-kind';
import { call } from './bridge';

export function filesFromClipboard(items: DataTransferItemList): File[] {
  const files: File[] = [];
  for (const item of Array.from(items)) {
    if (item.kind !== 'file') {
      continue;
    }
    const file = item.getAsFile();
    if (file) {
      files.push(file);
    }
  }
  return files;
}

export function validateFiles(files: File[], existingBytes = 0): void {
  const total = files.reduce((sum, file) => sum + file.size, 0) + existingBytes;
  if (total > MAX_TOTAL_ATTACHMENT_BYTES) {
    throw new Error('Attachments must total 100 MB or less per message');
  }
  for (const file of files) {
    if (file.size === 0) {
      throw new Error(`${file.name || 'Attachment'} is empty`);
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      throw new Error(`${file.name || 'Attachment'} must be 25 MB or smaller`);
    }
    if (isImageAttachment(file.name, file.type) && file.size > MAX_IMAGE_ATTACHMENT_BYTES) {
      throw new Error(`${file.name || 'Image'} must be 5 MB or smaller`);
    }
  }
}

export async function stageFiles(files: File[]): Promise<FileAttachment[]> {
  const attachments: FileAttachment[] = [];
  for (const file of files) {
    const attachment = await call(
      window.mayacode.attachments.stage(
        file.name || 'attachment',
        file.type || 'application/octet-stream',
        await file.arrayBuffer(),
      ),
    );
    attachments.push(attachment);
  }
  return attachments;
}
