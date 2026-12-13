import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/store';
import type { ReconnectState } from '../../stores/types';

export function ReconnectNotice({ reconnect }: { reconnect: ReconnectState }): React.JSX.Element {
  const stop = useWorkspaceStore((state) => state.stop);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (reconnect.connecting) {
      return undefined;
    }
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [reconnect.connecting, reconnect.nextRetryAt]);

  const seconds = Math.max(0, Math.ceil((new Date(reconnect.nextRetryAt).getTime() - now) / 1000));

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5"
    >
      <Loader2 size={14} className="mt-[1px] shrink-0 animate-spin-slow text-ink-muted" />
      <div className="min-w-0 flex-1">
        <p className="text-[11.5px] font-medium text-ink">Connection lost</p>
        <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-muted">
          {reconnect.connecting
            ? 'Reconnecting now.'
            : `Reconnecting in ${seconds}s (attempt ${reconnect.attempt}).`}{' '}
          Mayacode keeps retrying for up to 60 minutes.
        </p>
      </div>
      <button
        type="button"
        onClick={() => void stop()}
        className="shrink-0 rounded-md border border-line px-2 py-1 text-[10px] font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
      >
        Stop
      </button>
    </div>
  );
}
