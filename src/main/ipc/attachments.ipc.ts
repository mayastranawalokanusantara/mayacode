import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '@shared/contracts/ipc-channels';
import { MAX_ATTACHMENTS, isImageAttachment } from '@shared/lib/file-kind';
import type { PlatformService } from '../platform/platform-service';
import { paths } from '../paths';
import { ServiceError } from '../errors';
import { safeAttachmentName, stageAttachment } from '../attachments/service';
import { asIpc, parseInput } from './result';

const bytesSchema = z.union([z.instanceof(ArrayBuffer), z.instanceof(Uint8Array)]);

const stageSchema = z.object({
  name: z.string().min(1).max(200),
  mimeType: z.string().min(1).max(160),
  bytes: bytesSchema,
});

export function registerAttachmentIpc(platform: PlatformService): void {
  ipcMain.handle(IPC.attachmentsStage, (_event, raw) =>
    asIpc(async () => {
      const input = parseInput(stageSchema, raw);
      const name = safeAttachmentName(input.name);
      const paid = platform.workspaceAccess().active;
      if (!paid && !isImageAttachment(name, input.mimeType)) {
        throw new ServiceError(
          'PREMIUM_REQUIRED',
          'Document and media attachments require the Document and Media Workspace skill',
        );
      }
      const attachment = await stageAttachment({
        root: paths.attachmentsTemp,
        name,
        mimeType: input.mimeType,
        bytes: input.bytes,
      });
      if (attachment.kind !== 'image' && !paid) {
        throw new ServiceError(
          'PREMIUM_REQUIRED',
          'Document and media attachments require the Document and Media Workspace skill',
        );
      }
      return attachment;
    }),
  );
}

export const ATTACHMENT_LIMIT = MAX_ATTACHMENTS;
