import { AlertCircle, Check, Info, X } from 'lucide-react';
import { useWorkspaceStore } from '../stores/store';

const ICONS = {
  error: AlertCircle,
  success: Check,
  info: Info,
} as const;

export function Toasts(): React.JSX.Element {
  const notices = useWorkspaceStore((state) => state.notices);
  const dismiss = useWorkspaceStore((state) => state.dismissNotice);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[340px] flex-col gap-2">
      {notices.map((notice) => {
        const Icon = ICONS[notice.kind];
        return (
          <div
            key={notice.id}
            role="status"
            className="pointer-events-auto flex items-start gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5 text-[12.5px] shadow-[0_12px_32px_rgba(0,0,0,0.18)]"
          >
            <Icon
              size={14}
              className={notice.kind === 'error' ? 'mt-0.5 text-danger' : 'mt-0.5 text-ink-muted'}
            />
            <span className="min-w-0 flex-1 leading-snug">{notice.message}</span>
            <button
              type="button"
              onClick={() => dismiss(notice.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-ink-faint hover:text-ink"
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
