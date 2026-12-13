import { memo, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, Loader2, Monitor, Terminal, Wrench, X } from 'lucide-react';
import type { ToolActivity } from '@shared/contracts/chat.contract';
import { extractDiff } from '@shared/constants/diff';
import { formatTokens } from '../../lib/format';
import { useWorkspaceStore } from '../../stores/store';
import { DiffView } from './diff-view';

export const ToolRow = memo(function ToolRow({ tool }: { tool: ToolActivity }): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const cachedPreview = useWorkspaceStore(
    (state) => state.previewImages[`${tool.name}|${tool.target}`],
  );
  const previewDataUrl = tool.previewDataUrl ?? cachedPreview;
  const { text: output, diff } = extractDiff(tool.detail);
  const isSkillRead = tool.name === 'load_skill' || tool.name === 'reading skill';
  const skillError = isSkillRead && (output.startsWith('Error:') || output.startsWith('Mayaagenticway is not installed'));
  const expandable = (!isSkillRead || skillError) && !diff && output.length > 0;
  const ToolIcon = isSkillRead
    ? BookOpen
    : tool.name === 'run_command'
      ? Terminal
      : tool.name === 'preview_page'
        ? Monitor
        : Wrench;

  const header = (
    <>
      <ToolIcon size={11} className="shrink-0 text-ink-faint" />
      <span className="font-mono text-[11.5px] text-ink">{isSkillRead ? 'reading skill' : tool.name}</span>
      {tool.target ? (
        <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-ink-faint">{tool.target}</span>
      ) : (
        <span className="flex-1" />
      )}
      {diff ? (
        <span className="shrink-0 rounded border border-line px-1 py-[1px] text-[9px] uppercase tracking-[0.06em] text-ink-faint">
          diff
        </span>
      ) : null}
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
      {expandable ? (
        <ChevronDown
          size={11}
          className={`shrink-0 text-ink-faint transition-transform ${open ? 'rotate-180' : ''}`}
        />
      ) : null}
    </>
  );

  return (
    <div className="my-1.5 overflow-hidden rounded-md border border-line bg-surface-muted/60">
      {expandable ? (
        <button
          type="button"
          onClick={() => {
            const next = !open;
            setOpen(next);
            if (next) {
              requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ block: 'nearest' }));
            }
          }}
          className="flex h-8 w-full items-center gap-2 px-2.5 text-left"
        >
          {header}
        </button>
      ) : (
        <div className="flex h-8 w-full items-center gap-2 px-2.5">{header}</div>
      )}

      {previewDataUrl ? (
        <div className="border-t border-line bg-[var(--code-bg)] p-2">
          <img
            src={previewDataUrl}
            alt="Preview screenshot"
            className="mx-auto max-h-[320px] w-auto max-w-full rounded border border-line object-contain"
          />
        </div>
      ) : null}

      {diff ? (
        <div className="border-t border-line">
          <DiffView diff={diff} />
        </div>
      ) : null}

      {open && expandable ? (
        <pre className="max-h-[240px] overflow-auto border-t border-line px-2.5 py-2 font-mono text-[11px] leading-relaxed text-ink-muted">
          {output}
        </pre>
      ) : null}
      <div ref={bottomRef} />
    </div>
  );
});
