import { randomUUID } from 'node:crypto';
import type { ApprovalRequest } from '@shared/contracts/chat.contract';

type Pending = {
  resolve: (approved: boolean) => void;
  timer: NodeJS.Timeout;
  runId: string;
};

const APPROVAL_TIMEOUT_MS = 120_000;

export class ApprovalBridge {
  private readonly pending = new Map<string, Pending>();

  constructor(private readonly emit: (request: ApprovalRequest) => void) {}

  async request(runId: string, path: string, content: string, diff?: string): Promise<boolean> {
    const approvalId = randomUUID();
    const payload: ApprovalRequest = {
      approvalId,
      runId,
      path,
      bytes: Buffer.byteLength(content, 'utf8'),
      preview: content.slice(0, 2000),
      ...(diff ? { diff } : {}),
    };
    return new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(approvalId);
        resolve(false);
      }, APPROVAL_TIMEOUT_MS);
      this.pending.set(approvalId, { resolve, timer, runId });
      this.emit(payload);
    });
  }

  respond(approvalId: string, approved: boolean): void {
    const entry = this.pending.get(approvalId);
    if (!entry) {
      return;
    }
    clearTimeout(entry.timer);
    this.pending.delete(approvalId);
    entry.resolve(approved);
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
