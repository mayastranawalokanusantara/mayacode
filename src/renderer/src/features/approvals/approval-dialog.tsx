import { ShieldAlert } from 'lucide-react';
import type { ApprovalRequest } from '@shared/contracts/chat.contract';
import { useWorkspaceStore } from '../../stores/store';
import { formatBytes } from '../../lib/format';
import { DiffView } from '../chat/diff-view';

export function ApprovalDialog({ request }: { request: ApprovalRequest }): React.JSX.Element {
  const respond = useWorkspaceStore((state) => state.respondApproval);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Approve file write"
      className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-6 backdrop-blur-[2px]"
    >
      <div className="w-[720px] max-w-full overflow-hidden rounded-[14px] border border-line bg-surface">
        <div className="flex items-start gap-3 border-b border-line px-5 py-4">
          <ShieldAlert size={18} className="mt-0.5 shrink-0 text-danger" />
          <div className="min-w-0">
            <h2 className="text-[14.5px] font-semibold tracking-[-0.01em]">Approve file write</h2>
            <p className="mt-0.5 truncate font-mono text-[11.5px] text-ink-muted">
              {request.path} · {formatBytes(request.bytes)}
            </p>
          </div>
        </div>
        {request.diff ? (
          <div className="border-b border-line">
            <DiffView diff={request.diff} />
          </div>
        ) : (
          <pre className="max-h-[280px] overflow-auto border-b border-line bg-[var(--code-bg)] px-5 py-3 font-mono text-[11.5px] leading-relaxed text-ink-muted">
            {request.preview || '(empty file)'}
          </pre>
        )}
        <div className="flex justify-end gap-2 px-5 py-3.5">
          <button
            type="button"
            onClick={() => void respond(false)}
            className="h-8 rounded-md border border-line px-3 text-[12.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            Deny
          </button>
          <button
            type="button"
            onClick={() => void respond(true)}
            className="h-8 rounded-md bg-inverse px-3 text-[12.5px] font-medium text-inverse-text transition-opacity hover:opacity-90"
          >
            Approve write
          </button>
        </div>
      </div>
    </div>
  );
}
