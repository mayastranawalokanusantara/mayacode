import { Suspense, lazy } from 'react';
import type { ViewerTarget } from '@shared/contracts/project.contract';
import { useWorkspaceStore } from '../../stores/store';
import { SourceViewer } from './source-viewer';
import { MarkdownViewer } from './markdown-viewer';
import { isMarkdownPath } from '@shared/lib/file-kind';
import { ViewerShell } from './viewer-shell';
import { ViewerPaywall } from './viewer-paywall';
import { MediaViewer } from './media-viewer';

const PdfViewer = lazy(() => import('./pdf-viewer').then((module) => ({ default: module.PdfViewer })));
const DocxViewer = lazy(() => import('./docx-viewer').then((module) => ({ default: module.DocxViewer })));
const PptxViewer = lazy(() => import('./pptx-viewer').then((module) => ({ default: module.PptxViewer })));
const SpreadsheetViewer = lazy(() =>
  import('./spreadsheet-viewer').then((module) => ({ default: module.SpreadsheetViewer })),
);

function Loading(): React.JSX.Element {
  return <div className="grid h-full place-items-center text-[12px] text-ink-faint">Opening viewer</div>;
}

function ViewerContent({ target }: { target: Exclude<ViewerTarget, { kind: 'text' } | { kind: 'locked' }> }): React.JSX.Element {
  if (target.kind === 'image' || target.kind === 'video' || target.kind === 'audio') {
    return <MediaViewer kind={target.kind} mimeType={target.mimeType} data={target.data} size={target.size} />;
  }
  if (target.kind === 'pdf') {
    return (
      <Suspense fallback={<Loading />}>
        <PdfViewer data={target.data} />
      </Suspense>
    );
  }
  if (target.kind === 'docx') {
    return (
      <Suspense fallback={<Loading />}>
        <DocxViewer data={target.data} />
      </Suspense>
    );
  }
  if (target.kind === 'pptx') {
    return (
      <Suspense fallback={<Loading />}>
        <PptxViewer data={target.data} />
      </Suspense>
    );
  }
  return (
    <Suspense fallback={<Loading />}>
      <SpreadsheetViewer path={target.path} data={target.data} size={target.size} />
    </Suspense>
  );
}

export function ViewerPane(): React.JSX.Element | null {
  const target = useWorkspaceStore((state) => state.viewerTarget);
  if (!target) {
    return null;
  }
  if (target.kind === 'locked') {
    return (
      <ViewerShell path={target.path} kind={target.viewerKind} meta="locked">
        <ViewerPaywall path={target.path} viewerKind={target.viewerKind} />
      </ViewerShell>
    );
  }
  if (target.kind === 'text') {
    if (isMarkdownPath(target.file.path)) {
      return <MarkdownViewer file={target.file} />;
    }
    return (
      <ViewerShell
        path={target.file.path}
        kind="text"
        size={target.file.size}
        meta={`${target.file.lineCount} lines`}
      >
        <SourceViewer file={target.file} />
      </ViewerShell>
    );
  }
  return (
    <ViewerShell path={target.path} kind={target.kind} size={target.size}>
      <ViewerContent target={target} />
    </ViewerShell>
  );
}
