import { useState } from 'react';
import { Check, ChevronDown, Loader2, Wrench, X } from 'lucide-react';
import type { ToolActivity } from '@shared/contracts/chat.contract';
import { formatTokens } from '../../lib/format';

export function ToolRow({ tool }: { tool: ToolActivity }): React.JSX.Element {
  const [open, setOpen] = useState(false);

  return (
    <div className="my-1.5 overflow-hidden rounded-md border border-line bg-surface-muted/60">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex h-8 w-full items-center gap-2 px-2.5 text-left"
      >
        <Wrench size={11} className="shrink-0 text-ink-faint" />
        <span className="font-mono text-[11.5px] text-ink">{tool.name}</span>
        {tool.target ? <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-ink-faint">{tool.target}</span> : <span className="flex-1" />}
        {tool.usage ? (
          <span className="shrink-0 tabular-nums text-[10px] text-ink-faint">
            ↑ {formatTokens(tool.usage.inputTokens)} ↓ {formatTokens(tool.usage.outputTokens)}
          </span>
        ) : null}
        {tool.status === 'running' ? (
          <Loader2 size={12} className="shrink-0 animate-spin text-ink-faint" />
        ) : tool.status === 'failed' ? (
          <X size={12} className="shrink-0 text-danger" />
        ) : (
          <Check size={12} className="shrink-0 text-[var(--success)]" />
        )}
        <ChevronDown size={11} className={`shrink-0 text-ink-faint transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && tool.detail ? (
        <pre className="max-h-[240px] overflow-auto border-t border-line px-2.5 py-2 font-mono text-[11px] leading-relaxed text-ink-muted">
          {tool.detail}
        </pre>
      ) : null}
    </div>
  );
}
