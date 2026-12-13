import { randomUUID } from 'node:crypto';
import type { ApprovalRequest } from '@shared/contracts/chat.contract';

type Pending = {
  resolve: (approved: boolean) => void;
  timer: NodeJS.Timeout;
  runId: string;
  request: ApprovalRequest;
};

const APPROVAL_TIMEOUT_MS = 120_000;

export class ApprovalBridge {
  private readonly pending = new Map<string, Pending>();

  constructor(private readonly emit: (request: ApprovalRequest) => void) {}

  private ask(payload: ApprovalRequest): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(payload.approvalId);
        resolve(false);
      }, APPROVAL_TIMEOUT_MS);
      this.pending.set(payload.approvalId, { resolve, timer, runId: payload.runId, request: payload });
      this.emit(payload);
    });
  }

  async request(runId: string, path: string, content: string, diff?: string): Promise<boolean> {
    return this.ask({
      approvalId: randomUUID(),
      runId,
      kind: 'file_write',
      path,
      bytes: Buffer.byteLength(content, 'utf8'),
      preview: content.slice(0, 2000),
      ...(diff ? { diff } : {}),
    });
  }

  async requestFileCopy(
    runId: string,
    path: string,
    sourceName: string,
    bytes: number,
  ): Promise<boolean> {
    return this.ask({
      approvalId: randomUUID(),
      runId,
      kind: 'file_copy',
      path,
      sourceName,
      bytes,
    });
  }

  async requestCommand(
    runId: string,
    command: string,
    cwd: string,
    timeoutSeconds: number,
  ): Promise<boolean> {
    return this.ask({
      approvalId: randomUUID(),
      runId,
      kind: 'command',
      command,
      cwd,
      timeoutSeconds,
    });
  }

  respond(approvalId: string, approved: boolean): ApprovalRequest | null {
    const entry = this.pending.get(approvalId);
    if (!entry) {
      return null;
    }
    clearTimeout(entry.timer);
    this.pending.delete(approvalId);
    entry.resolve(approved);
    return entry.request;
  }

  cancelRun(runId: string): void {
    for (const [approvalId, entry] of this.pending.entries()) {
      if (entry.runId !== runId) {
        continue;
      }
      clearTimeout(entry.timer);
      this.pending.delete(approvalId);
      entry.resolve(false);
    }
  }
}
