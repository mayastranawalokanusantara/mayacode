import Editor from '@monaco-editor/react';
import type { FileContent } from '@shared/contracts/project.contract';
import { useWorkspaceStore } from '../../stores/store';
import './monaco-setup';

export function SourceViewer({ file }: { file: FileContent }): React.JSX.Element {
  const theme = useWorkspaceStore((state) => state.theme);

  return (
    <Editor
      key={file.path}
      value={file.content}
      language={file.language}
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
  );
}
