import {
  FileCode2,
  FileText,
  Image,
  Lock,
  Music,
  Presentation,
  Table2,
  Video,
  X,
} from 'lucide-react';
import type { ViewerKind } from '@shared/lib/file-kind';
import { useWorkspaceStore } from '../../stores/store';
import { formatBytes } from '../../lib/format';

const ICONS: Record<ViewerKind, typeof FileCode2> = {
  text: FileCode2,
  image: Image,
  pdf: FileText,
  docx: FileText,
  pptx: Presentation,
  spreadsheet: Table2,
  video: Video,
  audio: Music,
  unsupported: Lock,
};

const LABELS: Record<ViewerKind, string> = {
  text: 'text',
  image: 'image',
  pdf: 'PDF',
  docx: 'DOCX',
  pptx: 'PPTX',
  spreadsheet: 'spreadsheet',
  video: 'video',
  audio: 'audio',
  unsupported: 'unsupported',
};

export function ViewerShell({
  path,
  kind,
  size,
  meta,
  actions,
  children,
}: {
  path: string;
  kind: ViewerKind;
  size?: number;
  meta?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}): React.JSX.Element {
  const closeFile = useWorkspaceStore((state) => state.closeFile);
  const Icon = ICONS[kind];

  return (
    <section className="flex min-w-0 flex-1 flex-col bg-surface">
      <header className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-3">
        <Icon size={14} className="shrink-0 text-ink-faint" />
        <span className="min-w-0 truncate font-mono text-[12px] text-ink">{path}</span>
        <span className="ml-2 shrink-0 rounded-full border border-line px-1.5 py-[1px] text-[10px] uppercase tracking-[0.06em] text-ink-faint">
          {LABELS[kind]}
        </span>
        {meta ? <span className="shrink-0 text-[10.5px] text-ink-faint">{meta}</span> : null}
        {size !== undefined ? (
          <span className="shrink-0 text-[10.5px] text-ink-faint">{formatBytes(size)}</span>
        ) : null}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {actions}
          <button
            type="button"
            onClick={closeFile}
            aria-label="Close file viewer"
            className="grid h-7 w-7 shrink-0 place-items-center rounded text-ink-faint transition-colors hover:bg-surface-muted hover:text-ink"
          >
            <X size={15} />
          </button>
        </div>
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}
