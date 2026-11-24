import { Minimize2 } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/store';
import { formatTokens } from '../../lib/format';

export function ContextBar(): React.JSX.Element | null {
  const session = useWorkspaceStore((state) =>
    state.sessions.find((item) => item.id === state.activeSessionId),
  );
  const models = useWorkspaceStore((state) => state.models);
  const contextTokens = useWorkspaceStore((state) => state.contextTokens);
  const streaming = useWorkspaceStore((state) => state.streaming);
  const compactContext = useWorkspaceStore((state) => state.compactContext);

  if (!session) {
    return null;
  }

  const cachedWindow = session.providerId
    ? models[session.providerId]?.find((model) => model.id === session.model)?.contextWindow
    : undefined;
  const contextWindow = session.contextWindow ?? cachedWindow ?? null;
  const percent = contextWindow ? Math.min(100, (contextTokens / contextWindow) * 100) : null;
  const nearLimit = percent !== null && percent >= 80;
  const compacting = streaming.compacting;

  return (
    <div className="mb-2 flex items-center gap-3 px-1">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="shrink-0 text-[10px] uppercase tracking-[0.07em] text-ink-faint">Context</span>
        {contextWindow ? (
          <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${nearLimit ? 'bg-danger' : 'bg-ink-muted'}`}
              style={{ width: `${percent ?? 0}%` }}
            />
          </div>
        ) : (
          <div className="h-[3px] flex-1 rounded-full bg-surface-muted/60" aria-hidden="true" />
        )}
        <span className="shrink-0 text-[10px] tabular-nums text-ink-muted">
          {formatTokens(contextTokens)}
          {contextWindow ? ` / ${formatTokens(contextWindow)}` : ''}
          {percent !== null ? ` · ${Math.round(percent)}%` : ''}
        </span>
      </div>

      {compacting ? (
        <span className="shrink-0 animate-pulse text-[10px] text-ink-muted">Compacting context</span>
      ) : (
        <button
          type="button"
          onClick={() => void compactContext()}
          disabled={Boolean(streaming.runId) || contextTokens === 0}
          title="Summarize the conversation to free context space"
          className="flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-ink-faint transition-colors hover:bg-surface-muted hover:text-ink disabled:opacity-40"
        >
          <Minimize2 size={10} />
          Compact
        </button>
      )}
    </div>
  );
}
