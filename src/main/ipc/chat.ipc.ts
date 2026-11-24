import { BrowserWindow, ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '@shared/contracts/ipc-channels';
import type { ApprovalRequest, ChatStreamEvent } from '@shared/contracts/chat.contract';
import type { AgentRuntime } from '../agent/agent-runtime';
import type { AgenticwayService } from '../agent/agenticway-service';
import { asIpc, parseInput } from './result';

const sendSchema = z.object({
  sessionId: z.string().min(1).max(200),
  text: z.string().min(1).max(60_000),
  activeFilePath: z.string().max(400).nullable().optional(),
});

const runSchema = z.string().min(1).max(200);

const approvalSchema = z.object({
  approvalId: z.string().min(1).max(200),
  approved: z.boolean(),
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
): void {
  ipcMain.handle(IPC.chatSend, (_event, raw) =>
    asIpc(async () => {
      const input = parseInput(sendSchema, raw);
      return runtime.start(input);
    }),
  );

  ipcMain.handle(IPC.chatStop, (_event, raw) =>
    asIpc(() => {
      runtime.stop(parseInput(runSchema, raw));
      return null;
    }),
  );

  ipcMain.handle(IPC.approvalResponse, (_event, raw) =>
    asIpc(() => {
      const input = parseInput(approvalSchema, raw);
      runtime.respondToApproval(input.approvalId, input.approved);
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
