import { Check, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/store';
import { formatBytes } from '../../lib/format';

const INSTALL_COMMAND =
  'curl -fsSL https://raw.githubusercontent.com/mayastranawalokanusantara/mayaagenticway/main/install.sh | bash';

export function RulesPanel(): React.JSX.Element {
  const agenticway = useWorkspaceStore((state) => state.agenticway);
  const reload = useWorkspaceStore((state) => state.reloadAgenticway);
  const installed = Boolean(agenticway?.installed);

  return (
    <div className="p-5">
      <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Rules</h2>
      <p className="mt-1 text-[12px] text-ink-muted">
        Mayaagenticway is a separate repository. Mayacode loads its rules and skills from disk and never vendors them.
      </p>

      <div className="mt-5 rounded-lg border border-line p-3">
        <div className="flex items-center gap-2">
          {installed ? (
            <ShieldCheck size={15} className="text-[var(--success)]" />
          ) : (
            <ShieldAlert size={15} className="text-ink-faint" />
          )}
          <span className="text-[12.5px] font-medium">{installed ? 'Rules active' : 'Rules not installed'}</span>
          <button
            type="button"
            onClick={() => void reload()}
            className="ml-auto flex items-center gap-1.5 rounded-md border border-line px-2 py-1 text-[11px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            <RefreshCw size={11} />
            Reload
          </button>
        </div>
        <dl className="mt-3 grid grid-cols-[110px_1fr] gap-y-1.5 text-[11.5px]">
          <dt className="text-ink-faint">Path</dt>
          <dd className="truncate font-mono">{agenticway?.path ?? 'unknown'}</dd>
          <dt className="text-ink-faint">Rules size</dt>
          <dd>{agenticway ? formatBytes(agenticway.ruleBytes) : '0 B'}</dd>
          <dt className="text-ink-faint">Skills</dt>
          <dd>{agenticway?.skillCount ?? 0}</dd>
          {agenticway?.error ? (
            <>
              <dt className="text-ink-faint">Error</dt>
              <dd className="text-danger">{agenticway.error}</dd>
            </>
          ) : null}
        </dl>
      </div>

      <div className="mt-5">
        <p className="text-[11px] uppercase tracking-[0.08em] text-ink-faint">Install or update</p>
        <div className="mt-2 flex items-start gap-2 rounded-lg border border-line bg-[var(--code-bg)] p-2.5">
          <code className="min-w-0 flex-1 break-all font-mono text-[11px] leading-relaxed">{INSTALL_COMMAND}</code>
          <button
            type="button"
            onClick={() => void navigator.clipboard.writeText(INSTALL_COMMAND)}
            aria-label="Copy install command"
            className="shrink-0 rounded p-1 text-ink-faint hover:text-ink"
          >
            <Check size={12} />
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-ink-faint">
          The Mayacode installer runs this step automatically after installing the package. Set
          MAYACODE_AGENTICWAY_HOME to load a bundle from another directory.
        </p>
      </div>
    </div>
  );
}
