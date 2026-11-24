import Editor from '@monaco-editor/react';
import { FileCode2, X } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/store';
import './monaco-setup';

export function SourceViewer(): React.JSX.Element {
  const viewerFile = useWorkspaceStore((state) => state.viewerFile);
  const theme = useWorkspaceStore((state) => state.theme);
  const closeFile = useWorkspaceStore((state) => state.closeFile);

  if (!viewerFile) {
    return <section className="min-w-0 flex-1 bg-surface" />;
  }

  return (
    <section className="flex min-w-0 flex-1 flex-col bg-surface">
      <header className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-3">
        <FileCode2 size={14} className="shrink-0 text-ink-faint" />
        <span className="min-w-0 truncate font-mono text-[12px] text-ink">{viewerFile.path}</span>
        <span className="ml-2 shrink-0 rounded-full border border-line px-1.5 py-[1px] text-[10px] uppercase tracking-[0.06em] text-ink-faint">
          {viewerFile.language}
        </span>
        <span className="shrink-0 text-[10.5px] text-ink-faint">{viewerFile.lineCount} lines</span>
        <button
          type="button"
          onClick={closeFile}
          aria-label="Close file viewer"
          className="ml-auto grid h-7 w-7 shrink-0 place-items-center rounded text-ink-faint transition-colors hover:bg-surface-muted hover:text-ink"
        >
          <X size={15} />
        </button>
      </header>
      <div className="min-h-0 flex-1">
        <Editor
          key={viewerFile.path}
          value={viewerFile.content}
          language={viewerFile.language}
          theme={theme === 'dark' ? 'mayacode-dark' : 'mayacode-light'}
          options={{
            readOnly: true,
            domReadOnly: true,
            minimap: { enabled: false },
            fontSize: 12.5,
            lineHeight: 20,
            fontFamily: '"Geist Mono Variable", "JetBrains Mono", monospace',
            fontLigatures: false,
            scrollBeyondLastLine: false,
            wordWrap: 'off',
            renderLineHighlight: 'line',
            smoothScrolling: true,
            padding: { top: 12, bottom: 24 },
            automaticLayout: true,
            scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
            overviewRulerLanes: 0,
            hideCursorInOverviewRuler: true,
            renderWhitespace: 'none',
            contextmenu: false,
            folding: true,
            glyphMargin: false,
            lineNumbersMinChars: 4,
          }}
        />
      </div>
    </section>
  );
}
