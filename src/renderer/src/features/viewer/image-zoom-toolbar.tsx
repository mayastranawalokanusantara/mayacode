import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { MAX_IMAGE_SCALE, MIN_IMAGE_SCALE } from './image-viewer-geometry';

export function ImageZoomToolbar({
  scale,
  onZoomOut,
  onZoomIn,
  onReset,
}: {
  scale: number;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onReset: () => void;
}): React.JSX.Element {
  const buttonClass =
    'grid h-7 w-7 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-ink-muted';

  return (
    <div
      role="toolbar"
      aria-label="Image zoom controls"
      className="absolute right-4 top-4 z-10 flex items-center gap-0.5 rounded-xl border border-line bg-surface/95 p-1 shadow-sm backdrop-blur"
    >
      <button
        type="button"
        aria-label="Zoom out"
        title="Zoom out"
        onClick={onZoomOut}
        disabled={scale <= MIN_IMAGE_SCALE}
        className={buttonClass}
      >
        <ZoomOut size={14} />
      </button>
      <span className="min-w-[44px] text-center text-[10.5px] tabular-nums text-ink-muted" aria-live="polite">
        {Math.round(scale * 100)}%
      </span>
      <button
        type="button"
        aria-label="Zoom in"
        title="Zoom in"
        onClick={onZoomIn}
        disabled={scale >= MAX_IMAGE_SCALE}
        className={buttonClass}
      >
        <ZoomIn size={14} />
      </button>
      <span className="mx-0.5 h-4 w-px bg-line" aria-hidden="true" />
      <button
        type="button"
        aria-label="Reset zoom"
        title="Reset zoom"
        onClick={onReset}
        className={buttonClass}
      >
        <RotateCcw size={13} />
      </button>
    </div>
  );
}
