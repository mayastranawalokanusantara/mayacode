import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export function PdfViewer({ data }: { data: ArrayBuffer }): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [pages, setPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const task = pdfjsLib.getDocument({ data: new Uint8Array(data) });
    setLoading(true);
    setError(null);
    setDocument(null);
    setPages(0);
    setPageNumber(1);
    void task.promise
      .then((loaded) => {
        if (!active) {
          return;
        }
        setDocument(loaded);
        setPages(loaded.numPages);
        setLoading(false);
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : 'PDF could not be opened');
          setLoading(false);
        }
      });
    return () => {
      active = false;
      void task.destroy();
    };
  }, [data]);

  useEffect(() => {
    if (!document) {
      return;
    }
    let active = true;
    let renderTask: ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']> | null = null;
    void document
      .getPage(pageNumber)
      .then((page) => {
        if (!active) {
          return null;
        }
        const base = page.getViewport({ scale: 1 });
        const available = Math.max(320, (containerRef.current?.clientWidth ?? 900) - 48);
        const fit = Math.min(1.6, Math.max(0.4, available / base.width));
        const viewport = page.getViewport({ scale: fit * zoom });
        const canvas = canvasRef.current;
        if (!canvas) {
          return null;
        }
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        const context = canvas.getContext('2d');
        if (!context) {
          return null;
        }
        renderTask = page.render({
          canvas,
          canvasContext: context,
          viewport,
          transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
        });
        return renderTask.promise;
      })
      .catch((caught: unknown) => {
        if (active && !(caught instanceof Error && caught.name === 'RenderingCancelledException')) {
          setError(caught instanceof Error ? caught.message : 'PDF page could not be rendered');
        }
      });
    return () => {
      active = false;
      renderTask?.cancel();
    };
  }, [document, pageNumber, zoom]);

  if (loading) {
    return <div className="grid h-full place-items-center text-[12px] text-ink-faint">Opening PDF</div>;
  }
  if (error) {
    return (
      <div className="grid h-full place-items-center px-6 text-center">
        <div>
          <p className="text-[12.5px] font-medium text-danger">PDF could not be opened</p>
          <p className="mt-1 max-w-sm text-[11px] text-ink-muted">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-center gap-2 border-b border-line px-3 py-2 text-[11px] text-ink-muted">
        <button
          type="button"
          aria-label="Previous PDF page"
          disabled={pageNumber <= 1}
          onClick={() => setPageNumber((value) => Math.max(1, value - 1))}
          className="grid h-7 w-7 place-items-center rounded border border-line transition-colors hover:bg-surface-muted disabled:opacity-30"
        >
          <ChevronLeft size={13} />
        </button>
        <span className="min-w-[88px] text-center tabular-nums">
          Page {pageNumber} of {pages}
        </span>
        <button
          type="button"
          aria-label="Next PDF page"
          disabled={pageNumber >= pages}
          onClick={() => setPageNumber((value) => Math.min(pages, value + 1))}
          className="grid h-7 w-7 place-items-center rounded border border-line transition-colors hover:bg-surface-muted disabled:opacity-30"
        >
          <ChevronRight size={13} />
        </button>
        <span className="mx-2 h-4 w-px bg-line" aria-hidden="true" />
        <button
          type="button"
          aria-label="Zoom out"
          disabled={zoom <= 0.6}
          onClick={() => setZoom((value) => Math.max(0.6, Number((value - 0.2).toFixed(1))))}
          className="grid h-7 w-7 place-items-center rounded border border-line transition-colors hover:bg-surface-muted disabled:opacity-30"
        >
          <Minus size={12} />
        </button>
        <span className="min-w-[44px] text-center tabular-nums">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          aria-label="Zoom in"
          disabled={zoom >= 2.4}
          onClick={() => setZoom((value) => Math.min(2.4, Number((value + 0.2).toFixed(1))))}
          className="grid h-7 w-7 place-items-center rounded border border-line transition-colors hover:bg-surface-muted disabled:opacity-30"
        >
          <Plus size={12} />
        </button>
      </div>
      <div ref={containerRef} className="min-h-0 flex-1 overflow-auto bg-[var(--code-bg)] px-6 py-5">
        <div className="flex min-h-full justify-center">
          <canvas ref={canvasRef} className="h-auto max-w-none rounded-sm border border-line bg-white shadow-sm" />
        </div>
      </div>
    </div>
  );
}
