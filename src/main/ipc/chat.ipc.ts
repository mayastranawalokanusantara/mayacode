import { BrowserWindow, ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '@shared/contracts/ipc-channels';
import type { ApprovalRequest, ChatStreamEvent } from '@shared/contracts/chat.contract';
import { MAX_ATTACHMENTS, MAX_TOTAL_ATTACHMENT_BYTES } from '@shared/lib/file-kind';
import type { AgentRuntime } from '../agent/agent-runtime';
import type { AgenticwayService } from '../agent/agenticway-service';
import { ServiceError } from '../errors';
import type { PlatformService } from '../platform/platform-service';
import { asIpc, parseInput } from './result';

const imageSchema = z.object({
  id: z.string().min(1).max(100),
  mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
  dataUrl: z.string().min(1).max(8_000_000),
  name: z.string().min(1).max(200),
});

const attachmentSchema = z.object({
  id: z.string().regex(/^[a-f0-9-]{36}$/),
  name: z.string().min(1).max(200),
  mimeType: z.string().min(1).max(160),
  size: z.number().int().min(1).max(25 * 1024 * 1024),
  kind: z.enum(['image', 'pdf', 'docx', 'pptx', 'spreadsheet', 'video', 'audio', 'text']),
  dataUrl: z.string().max(8_000_000).optional(),
});

const sendSchema = z
  .object({
    sessionId: z.string().min(1).max(200),
    text: z.string().max(60_000),
    activeFilePath: z.string().max(400).nullable().optional(),
    images: z.array(imageSchema).max(4).optional(),
    attachments: z.array(attachmentSchema).max(MAX_ATTACHMENTS).optional(),
  })
  .refine(
    (value) =>
      value.text.trim().length > 0 ||
      (value.images?.length ?? 0) > 0 ||
      (value.attachments?.length ?? 0) > 0,
    { message: 'Prompt cannot be empty' },
  )
  .refine(
    (value) => (value.attachments ?? []).reduce((total, attachment) => total + attachment.size, 0) <= MAX_TOTAL_ATTACHMENT_BYTES,
    { message: 'Attachments are too large' },
  )
  .refine(
    (value) =>
      (value.attachments ?? []).every(
        (attachment) => attachment.kind !== 'image' || Boolean(attachment.dataUrl),
      ),
    { message: 'Image attachment data is missing' },
  )
  .refine(
    (value) => (value.images ?? []).every((image) => image.dataUrl.startsWith(`data:${image.mimeType};base64,`)),
    { message: 'Image data is invalid' },
  )
  .refine((value) => (value.images ?? []).reduce((total, image) => total + image.dataUrl.length, 0) <= 24_000_000, {
    message: 'Images are too large',
  });

const runSchema = z.string().min(1).max(200);

const compactSchema = z.object({
  sessionId: z.string().min(1).max(200),
});

const approvalSchema = z.object({
  approvalId: z.string().min(1).max(200),
  approved: z.boolean(),
  alwaysAllow: z.boolean().optional(),
});

export function broadcastApprovalRequest(request: ApprovalRequest): void {
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send(IPC.approvalRequest, request);
  }
}

export function broadcastChatEvent(event: ChatStreamEvent): void {
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send(IPC.chatEvent, event);
  }
}

export function registerChatIpc(
  runtime: AgentRuntime,
  agenticway: AgenticwayService,
  platform: PlatformService,
): void {
  ipcMain.handle(IPC.chatSend, (_event, raw) =>
    asIpc(async () => {
      const input = parseInput(sendSchema, raw);
      const paid = platform.workspaceAccess().active;
      const documentAttachments = (input.attachments ?? []).filter((attachment) => attachment.kind !== 'image');
      if (documentAttachments.length > 0 && !paid) {
        throw new ServiceError(
          'PREMIUM_REQUIRED',
          'Document attachments require the Document and Media Workspace skill',
        );
      }
      return runtime.start(input);
    }),
  );

  ipcMain.handle(IPC.chatStop, (_event, raw) =>
    asIpc(() => {
      runtime.stop(parseInput(runSchema, raw));
      return null;
    }),
  );

  ipcMain.handle(IPC.chatCompact, (_event, raw) =>
    asIpc(async () => {
      const input = parseInput(compactSchema, raw);
      return runtime.compactNow(input.sessionId);
    }),
  );

  ipcMain.handle(IPC.approvalResponse, (_event, raw) =>
    asIpc(() => {
      const input = parseInput(approvalSchema, raw);
      runtime.respondToApproval(input.approvalId, input.approved, input.alwaysAllow ?? false);
      return null;
    }),
  );

  ipcMain.handle(IPC.systemAgenticway, () => asIpc(async () => agenticway.status()));
  ipcMain.handle(IPC.agenticwayReload, () =>
    asIpc(async () => {
      await agenticway.reload();
      return agenticway.status();
    }),
  );
}
