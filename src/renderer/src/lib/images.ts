import type { ImageAttachment } from '@shared/contracts/chat.contract';

export const MAX_IMAGES = 4;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Image could not be read'));
      }
    };
    reader.onerror = () => reject(new Error('Image could not be read'));
    reader.readAsDataURL(file);
  });
}

export function imageFilesFromClipboard(items: DataTransferItemList): File[] {
  const files: File[] = [];
  for (const item of Array.from(items)) {
    if (item.kind !== 'file' || !item.type.startsWith('image/')) {
      continue;
    }
    const file = item.getAsFile();
    if (file) {
      files.push(file);
    }
  }
  return files;
}

export async function toImageAttachments(files: File[]): Promise<ImageAttachment[]> {
  if (files.length === 0) {
    return [];
  }
  for (const file of files) {
    if (!ALLOWED_TYPES.has(file.type)) {
      throw new Error('Paste a PNG, JPEG, WebP, or GIF image');
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error('Each pasted image must be 5 MB or smaller');
    }
  }
  const attachments: ImageAttachment[] = [];
  for (const file of files) {
    const dataUrl = await readFile(file);
    attachments.push({
      id: crypto.randomUUID(),
      dataUrl,
      mimeType: file.type,
      name: file.name && file.name.length > 0 ? file.name : 'Pasted image',
    });
  }
  return attachments;
}
