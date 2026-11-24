import { ChevronDown, Minimize2 } from 'lucide-react';
import type { CompactionInfo } from '@shared/contracts/chat.contract';
import { Markdown } from './markdown';

export function CompactionCard({ compaction }: { compaction: CompactionInfo }): React.JSX.Element {
  return (
    <details className="group my-2 overflow-hidden rounded-lg border border-line bg-surface-muted/40">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-[11.5px]">
        <Minimize2 size={12} className="shrink-0 text-ink-faint" />
        <span className="font-medium">Context compacted</span>
        <span className="min-w-0 flex-1 truncate text-[10.5px] text-ink-faint">
          {compaction.reason} · {compaction.beforeMessages} messages summarized · ~
          {compaction.estimatedTokens.toLocaleString()} tokens
        </span>
        <ChevronDown size={12} className="shrink-0 text-ink-faint transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-line px-3 py-2">
        <Markdown content={compaction.summary} />
      </div>
    </details>
  );
}
