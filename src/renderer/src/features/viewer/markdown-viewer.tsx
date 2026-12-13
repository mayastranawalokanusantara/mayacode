import { startTransition, useState } from 'react';
import { Code2, Eye } from 'lucide-react';
import type { FileContent } from '@shared/contracts/project.contract';
import { Markdown } from '../chat/markdown';
import { SourceViewer } from './source-viewer';
import { ViewerShell } from './viewer-shell';

export function MarkdownViewer({ file }: { file: FileContent }): React.JSX.Element {
  const [preview, setPreview] = useState(false);

  function toggle(): void {
    startTransition(() => setPreview((value) => !value));
  }

  return (
    <ViewerShell
      path={file.path}
      kind="text"
      size={file.size}
      meta={`${file.lineCount} lines`}
      actions={
        <button
          type="button"
          onClick={toggle}
          aria-pressed={preview}
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line px-2.5 text-[10.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
        >
          {preview ? <Code2 size={12} /> : <Eye size={12} />}
          {preview ? 'View source' : 'View result'}
        </button>
      }
    >
      {preview ? (
        <div className="h-full overflow-y-auto overscroll-contain bg-canvas [scrollbar-gutter:stable]">
          <article className="mx-auto max-w-[860px] px-8 py-8">
            <Markdown content={file.content} className="text-[14px] leading-[1.8]" />
          </article>
        </div>
      ) : (
        <SourceViewer file={file} />
      )}
    </ViewerShell>
  );
}
