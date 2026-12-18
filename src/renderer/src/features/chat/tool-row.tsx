import { memo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  Download,
  FileText,
  Folder,
  GitBranch,
  Globe,
  Hash,
  List,
  Loader2,
  Monitor,
  Paperclip,
  Pencil,
  Search,
  Terminal,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type { ToolActivity } from '@shared/contracts/chat.contract';
import { extractDiff } from '@shared/constants/diff';
import { formatTokens } from '../../lib/format';
import { useWorkspaceStore } from '../../stores/store';
import { DiffView } from './diff-view';

type ToolMeta = {
  label: string;
  icon: typeof Wrench;
};

const TOOL_META: Record<string, ToolMeta> = {
  read_file: { label: 'Read', icon: FileText },
  write_file: { label: 'Write', icon: FileText },
  apply_patch: { label: 'Patch', icon: Pencil },
  run_command: { label: 'Run', icon: Terminal },
  search_text: { label: 'Search', icon: Search },
  search_symbols: { label: 'Symbols', icon: Hash },
  search_web: { label: 'Web search', icon: Globe },
  download_url: { label: 'Download', icon: Download },
  list_downloads: { label: 'Downloads', icon: List },
  read_download: { label: 'Read download', icon: FileText },
  save_download: { label: 'Save download', icon: Paperclip },
  delete_download: { label: 'Delete download', icon: Trash2 },
  list_directory: { label: 'List', icon: Folder },
  preview_page: { label: 'Preview', icon: Monitor },
  save_attachment: { label: 'Save file', icon: Paperclip },
  list_attachments: { label: 'Attachments', icon: Paperclip },
  load_skill: { label: 'reading skill', icon: BookOpen },
  git_status: { label: 'Git status', icon: GitBranch },
  git_diff: { label: 'Git diff', icon: GitBranch },
  git_log: { label: 'Git log', icon: GitBranch },
  git_commit: { label: 'Git commit', icon: GitBranch },
};

export const ToolRow = memo(function ToolRow({
  tool,
  grouped = false,
  tree = false,
}: {
  tool: ToolActivity;
  grouped?: boolean;
  tree?: boolean;
}): React.JSX.Element {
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
  const meta = TOOL_META[tool.name] ?? { label: tool.name, icon: Wrench };
  const ToolIcon = isSkillRead ? BookOpen : meta.icon;

  const headerClass = tree
    ? 'flex h-8 w-full items-center gap-2 px-1 pr-2 text-left'
    : 'flex h-7 w-full items-center gap-2 px-2.5 text-left';

  const header = (
    <>
      <ToolIcon size={11} className="shrink-0 text-ink-faint" />
      <span className="shrink-0 text-[11.5px] font-medium text-ink">{isSkillRead ? 'reading skill' : meta.label}</span>
      {tool.target ? (
        <span
          className={`min-w-0 flex-1 truncate font-mono text-ink-faint ${
            tree ? 'text-[11px]' : 'text-[10.5px]'
          }`}
        >
          {tool.target}
        </span>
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
        <Loader2 size={11} className="shrink-0 animate-spin-slow text-ink-faint" />
      ) : tool.status === 'failed' ? (
        <X size={11} className="shrink-0 text-danger" />
      ) : (
        <Check size={11} className="shrink-0 text-[var(--success)]" />
      )}
      {expandable ? (
        <ChevronDown
          size={10}
          className={`shrink-0 text-ink-faint transition-transform ${open ? 'rotate-180' : ''}`}
        />
      ) : null}
    </>
  );

  const body = (
    <>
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
          className={headerClass}
        >
          {header}
        </button>
      ) : (
        <div className={headerClass}>{header}</div>
      )}

      {previewDataUrl ? (
        <div
          className={
            tree
              ? 'mx-1.5 mb-1.5 overflow-hidden rounded-md border border-line bg-[var(--code-bg)] p-2'
              : 'border-t border-line bg-[var(--code-bg)] p-2'
          }
        >
          <img
            src={previewDataUrl}
            alt="Preview screenshot"
            className={`mx-auto max-h-[320px] w-auto max-w-full rounded object-contain ${
              tree ? '' : 'border border-line'
            }`}
          />
        </div>
      ) : null}

      {diff ? (
        <div
          className={
            tree ? 'mx-1.5 mb-1.5 overflow-hidden rounded-md border border-line' : 'border-t border-line'
          }
        >
          <DiffView diff={diff} />
        </div>
      ) : null}

      {open && expandable ? (
        <pre
          className={`max-h-[240px] overflow-auto font-mono text-[11px] leading-relaxed text-ink-muted ${
            tree
              ? 'mx-1.5 mb-1.5 rounded-md border border-line bg-[var(--code-bg)] px-2.5 py-2'
              : 'border-t border-line px-2.5 py-2'
          }`}
        >
          {output}
        </pre>
      ) : null}
      <div ref={bottomRef} />
    </>
  );

  if (grouped || tree) {
    return <div>{body}</div>;
  }
  return <div className="my-1.5 overflow-hidden rounded-md border border-line bg-surface-muted/60">{body}</div>;
});
