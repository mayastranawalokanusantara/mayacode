import { useCallback, useEffect, useRef, useState } from 'react';
import { ImageZoomToolbar } from './image-zoom-toolbar';
import {
  IMAGE_SCALE_STEP,
  clampImageOffset,
  clampImageScale,
  type ImageOffset,
  type ImageSize,
} from './image-viewer-geometry';

type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
};

type StageMetrics = {
  stage: ImageSize;
  content: ImageSize;
};

export function ImageViewer({ url }: { url: string }): React.JSX.Element {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState<ImageOffset>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const metrics = useCallback((): StageMetrics | null => {
    const stage = stageRef.current;
    const image = imageRef.current;
    if (!stage || !image) return null;
    return {
      stage: { width: stage.clientWidth, height: stage.clientHeight },
      content: { width: image.offsetWidth, height: image.offsetHeight },
    };
  }, []);

  const reset = useCallback(() => {
    dragRef.current = null;
    setDragging(false);
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const zoomTo = useCallback(
    (nextScale: number) => {
      const next = clampImageScale(nextScale);
      setScale(next);
      const current = metrics();
      if (current) {
        setOffset((value) => clampImageOffset(value, current.stage, current.content, next));
      } else if (next <= 1) {
        setOffset({ x: 0, y: 0 });
      }
    },
    [metrics],
  );

  useEffect(() => {
    reset();
  }, [url, reset]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const handleWheel = (event: WheelEvent): void => {
      event.preventDefault();
      const direction = event.deltaY < 0 ? 1 : -1;
      zoomTo(scale + direction * IMAGE_SCALE_STEP);
    };
    stage.addEventListener('wheel', handleWheel, { passive: false });
    return () => stage.removeEventListener('wheel', handleWheel);
  }, [scale, zoomTo]);

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>): void {
    if (scale <= 1 || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
    setDragging(true);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const next = {
      x: drag.originX + (event.clientX - drag.startX),
      y: drag.originY + (event.clientY - drag.startY),
    };
    const current = metrics();
    setOffset(current ? clampImageOffset(next, current.stage, current.content, scale) : next);
  }

  function finishDrag(event: React.PointerEvent<HTMLDivElement>): void {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return (
    <div className="relative h-full min-h-0 overflow-hidden bg-[var(--code-bg)]">
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        className={`grid h-full w-full place-items-center overflow-hidden ${
          scale > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        }`}
      >
        <img
          ref={imageRef}
          src={url}
          alt="Project media"
          draggable={false}
          className="max-h-[calc(100%-3rem)] max-w-[calc(100%-3rem)] touch-none select-none rounded-md border border-line object-contain shadow-sm"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transformOrigin: 'center center',
            willChange: 'transform',
          }}
        />
      </div>
      <ImageZoomToolbar
        scale={scale}
        onZoomOut={() => zoomTo(scale - IMAGE_SCALE_STEP)}
        onZoomIn={() => zoomTo(scale + IMAGE_SCALE_STEP)}
        onReset={reset}
      />
    </div>
  );
}
