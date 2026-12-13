import { useEffect, useState } from 'react';
import { Files, ShieldAlert, Terminal } from 'lucide-react';
import type { ApprovalRequest } from '@shared/contracts/chat.contract';
import { useWorkspaceStore } from '../../stores/store';
import { formatBytes } from '../../lib/format';
import { DiffView } from '../chat/diff-view';

export function ApprovalDialog({ request }: { request: ApprovalRequest }): React.JSX.Element {
  const respond = useWorkspaceStore((state) => state.respondApproval);
  const [alwaysAllow, setAlwaysAllow] = useState(false);
  const isCommand = request.kind === 'command';
  const isCopy = request.kind === 'file_copy';

  useEffect(() => {
    setAlwaysAllow(false);
  }, [request.approvalId]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isCommand ? 'Approve command' : isCopy ? 'Approve file copy' : 'Approve file write'}
      className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-6 backdrop-blur-[2px]"
    >
      <div className="w-[720px] max-w-full overflow-hidden rounded-[14px] border border-line bg-surface">
        <div className="flex items-start gap-3 border-b border-line px-5 py-4">
          {isCommand ? (
            <Terminal size={18} className="mt-0.5 shrink-0 text-ink-muted" />
          ) : isCopy ? (
            <Files size={18} className="mt-0.5 shrink-0 text-ink-muted" />
          ) : (
            <ShieldAlert size={18} className="mt-0.5 shrink-0 text-danger" />
          )}
          <div className="min-w-0">
            <h2 className="text-[14.5px] font-semibold tracking-[-0.01em]">
              {isCommand ? 'Run command' : isCopy ? 'Approve file copy' : 'Approve file write'}
            </h2>
            {isCommand ? (
              <p className="mt-0.5 font-mono text-[11.5px] text-ink-muted">
                cwd {request.cwd ?? '.'} · timeout {request.timeoutSeconds ?? 120}s
              </p>
            ) : isCopy ? (
              <p className="mt-0.5 truncate font-mono text-[11.5px] text-ink-muted">
                {request.sourceName} to {request.path} · {formatBytes(request.bytes ?? 0)}
              </p>
            ) : (
              <p className="mt-0.5 truncate font-mono text-[11.5px] text-ink-muted">
                {request.path} · {formatBytes(request.bytes ?? 0)}
              </p>
            )}
          </div>
        </div>

        {isCommand ? (
          <div className="border-b border-line px-5 py-4">
            <div className="rounded-md border border-line bg-[var(--code-bg)] px-3 py-2">
              <div className="flex gap-2 font-mono text-[11.5px] leading-relaxed">
                <span className="shrink-0 text-ink-faint">$</span>
                <pre className="min-w-0 whitespace-pre-wrap break-words text-ink" data-testid="approval-command">
                  {request.command}
                </pre>
              </div>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-ink-faint">
              This runs with your user permissions in the project directory. Review the command before allowing it.
            </p>
          </div>
        ) : isCopy ? (
          <div className="border-b border-line px-5 py-4">
            <p className="text-[12px] leading-relaxed text-ink-muted">
              The agent will copy <span className="font-medium text-ink">{request.sourceName}</span> from the attachment temp area into the project.
            </p>
            <p className="mt-2 rounded-lg border border-line bg-surface px-3 py-2 font-mono text-[11.5px] text-ink">
              {request.path}
            </p>
          </div>
        ) : request.diff ? (
          <div className="border-b border-line">
            <DiffView diff={request.diff} />
          </div>
        ) : (
          <pre className="max-h-[280px] overflow-auto border-b border-line bg-[var(--code-bg)] px-5 py-3 font-mono text-[11.5px] leading-relaxed text-ink-muted">
            {request.preview || '(empty file)'}
          </pre>
        )}

        <div className="border-b border-line px-5 py-3">
          <label className="flex cursor-pointer items-start gap-2.5 text-[11px] leading-relaxed text-ink-muted">
            <input
              type="checkbox"
              checked={alwaysAllow}
              onChange={(event) => setAlwaysAllow(event.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded-[4px] border-line accent-[#111111]"
            />
            <span>
              <span className="font-medium text-ink">
                {isCommand ? 'Always allow terminal commands' : 'Always allow file changes'}
              </span>
              {isCommand
                ? ' Commands will run without this dialog in every project. You can turn this off in Settings > Safety.'
                : ' Writes, patches, and attachment copies will run without this dialog. The project path guard stays active. You can turn this off in Settings > Safety.'}
            </span>
          </label>
        </div>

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
            onClick={() => void respond(true, alwaysAllow)}
            className="h-8 rounded-md bg-inverse px-3 text-[12.5px] font-medium text-inverse-text transition-opacity hover:opacity-90"
          >
            {isCommand ? 'Run command' : isCopy ? 'Approve copy' : 'Approve write'}
          </button>
        </div>
      </div>
    </div>
  );
}
