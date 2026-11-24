import * as monaco from 'monaco-editor';
import { loader } from '@monaco-editor/react';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import JsonWorker from 'monaco-editor/language/json/json.worker?worker';
import CssWorker from 'monaco-editor/language/css/css.worker?worker';
import HtmlWorker from 'monaco-editor/language/html/html.worker?worker';
import TsWorker from 'monaco-editor/language/typescript/ts.worker?worker';

declare global {
  interface Window {
    MonacoEnvironment?: {
      getWorker: (_moduleId: string, label: string) => Worker;
    };
  }
}

window.MonacoEnvironment = {
  getWorker: (_moduleId, label) => {
    if (label === 'json') {
      return new JsonWorker();
    }
    if (label === 'css' || label === 'scss' || label === 'less') {
      return new CssWorker();
    }
    if (label === 'html' || label === 'handlebars' || label === 'razor') {
      return new HtmlWorker();
    }
    if (label === 'typescript' || label === 'javascript') {
      return new TsWorker();
    }
    return new EditorWorker();
  },
};

monaco.editor.defineTheme('mayacode-light', {
  base: 'vs',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '9a9aa3', fontStyle: 'italic' },
    { token: 'keyword', foreground: '111113', fontStyle: 'bold' },
    { token: 'string', foreground: '3f3f46' },
    { token: 'number', foreground: '52525b' },
    { token: 'type', foreground: '27272a' },
  ],
  colors: {
    'editor.background': '#ffffff',
    'editor.foreground': '#111113',
    'editorLineNumber.foreground': '#9a9aa3',
    'editorLineNumber.activeForeground': '#111113',
    'editor.lineHighlightBackground': '#f4f4f5',
    'editor.selectionBackground': '#e4e4e7',
    'editorCursor.foreground': '#111113',
    'editorIndentGuide.background1': '#efeff1',
    'editorWidget.background': '#ffffff',
    'editorWidget.border': '#e4e4e7',
    'scrollbarSlider.background': '#d4d4d880',
  },
});

monaco.editor.defineTheme('mayacode-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '66666e', fontStyle: 'italic' },
    { token: 'keyword', foreground: 'd6d6d9', fontStyle: 'bold' },
    { token: 'string', foreground: 'a1a1aa' },
    { token: 'number', foreground: 'b4b4bb' },
    { token: 'type', foreground: 'c7c7cc' },
  ],
  colors: {
    'editor.background': '#0b0b0c',
    'editor.foreground': '#d6d6d9',
    'editorLineNumber.foreground': '#66666e',
    'editorLineNumber.activeForeground': '#d6d6d9',
    'editor.lineHighlightBackground': '#141416',
    'editor.selectionBackground': '#232326',
    'editorCursor.foreground': '#d6d6d9',
    'editorIndentGuide.background1': '#1b1b1e',
    'editorWidget.background': '#0b0b0c',
    'editorWidget.border': '#232326',
    'scrollbarSlider.background': '#34343a80',
  },
});

loader.config({ monaco });

export { monaco };
