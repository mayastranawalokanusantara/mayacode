import { useRef, useState } from 'react';

export function RailResizer({
  width,
  min,
  max,
  onResize,
  onCommit,
}: {
  width: number;
  min: number;
  max: number;
  onResize: (value: number) => void;
  onCommit: (value: number) => void;
}): React.JSX.Element {
  const [dragging, setDragging] = useState(false);
  const draggingRef = useRef(false);
  const startX = useRef(0);
  const startWidth = useRef(width);
  const lastWidth = useRef(width);

  function applyWidth(value: number): void {
    lastWidth.current = Math.min(max, Math.max(min, Math.round(value)));
    onResize(lastWidth.current);
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>): void {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingRef.current = true;
    startX.current = event.clientX;
    startWidth.current = width;
    lastWidth.current = width;
    setDragging(true);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>): void {
    if (!draggingRef.current) {
      return;
    }
    applyWidth(startWidth.current - (event.clientX - startX.current));
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>): void {
    if (!draggingRef.current) {
      return;
    }
    draggingRef.current = false;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    onCommit(lastWidth.current);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    let next = width;
    if (event.key === 'ArrowLeft') {
      next = width + (event.shiftKey ? 64 : 24);
    } else if (event.key === 'ArrowRight') {
      next = width - (event.shiftKey ? 64 : 24);
    } else if (event.key === 'Home') {
      next = min;
    } else if (event.key === 'End') {
      next = max;
    } else {
      return;
    }
    event.preventDefault();
    const clamped = Math.min(max, Math.max(min, next));
    onResize(clamped);
    onCommit(clamped);
  }

  function reset(): void {
    onResize(min);
    onCommit(min);
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize chat panel"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      tabIndex={0}
      title="Drag to resize. Double click to reset."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={reset}
      onKeyDown={onKeyDown}
      className={`group relative z-10 flex w-2 shrink-0 touch-none select-none items-center justify-center focus:outline-none focus-visible:bg-surface-muted/60 focus-visible:outline-none ${
        dragging ? 'bg-surface-muted' : 'hover:bg-surface-muted/60'
      }`}
    >
      <span
        aria-hidden
        className={`absolute inset-y-0 left-1/2 w-px -translate-x-1/2 transition-colors ${
          dragging ? 'bg-ink-muted' : 'bg-line group-hover:bg-line-strong group-focus-visible:bg-ink-muted'
        }`}
      />
      <span
        aria-hidden
        className={`pointer-events-none absolute left-1/2 top-1/2 flex h-8 w-2 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-[3px] rounded-full bg-surface opacity-0 ring-1 ring-line transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${
          dragging ? 'opacity-100' : ''
        }`}
      >
        <span className="h-[2px] w-[2px] rounded-full bg-ink-faint" />
        <span className="h-[2px] w-[2px] rounded-full bg-ink-faint" />
        <span className="h-[2px] w-[2px] rounded-full bg-ink-faint" />
      </span>
    </div>
  );
}
