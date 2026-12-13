import { useEffect, useState } from 'react';
import { parsePptx, type PptxDeck } from './pptx/parse';

function tint(fill: string | null): string {
  if (!fill || !/^#[0-9a-fA-F]{6}$/.test(fill)) {
    return 'transparent';
  }
  return `${fill}18`;
}

export function PptxViewer({ data }: { data: ArrayBuffer }): React.JSX.Element {
  const [deck, setDeck] = useState<PptxDeck | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setDeck(null);
    setError(null);
    void parsePptx(data)
      .then((parsed) => {
        if (active) {
          setDeck(parsed);
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : 'PPTX could not be read');
        }
      });
    return () => {
      active = false;
    };
  }, [data]);

  if (error) {
    return (
      <div className="grid h-full place-items-center px-6 text-center">
        <div>
          <p className="text-[12.5px] font-medium text-danger">PPTX could not be opened</p>
          <p className="mt-1 max-w-sm text-[11px] text-ink-muted">{error}</p>
          <p className="mt-2 text-[10.5px] text-ink-faint">
            The viewer reads slide text and basic shapes locally. Complex charts and embedded media may be omitted.
          </p>
        </div>
      </div>
    );
  }

  if (!deck) {
    return <div className="grid h-full place-items-center text-[12px] text-ink-faint">Reading slides</div>;
  }

  return (
    <div className="h-full min-h-0 overflow-auto bg-[var(--code-bg)]">
      <div className="flex items-center justify-between border-b border-line px-4 py-2 text-[10.5px] text-ink-faint">
        <span>
          {deck.slides.length} slide{deck.slides.length === 1 ? '' : 's'}
        </span>
        <span>Local slide preview</span>
      </div>
      <div className="flex flex-col items-center gap-5 px-4 py-5">
        {deck.slides.map((slide) => (
          <div key={slide.index} className="w-full max-w-[960px]">
            <div className="mb-1.5 flex items-center justify-between text-[10px] text-ink-faint">
              <span>Slide {slide.index + 1}</span>
              <span className="font-mono">{Math.round((deck.width / deck.height) * 100) / 100}:1</span>
            </div>
            <div
              className="relative w-full overflow-hidden rounded-md border border-line shadow-sm"
              style={{
                aspectRatio: `${deck.width} / ${deck.height}`,
                backgroundColor: slide.background,
              }}
            >
              {slide.shapes.map((shape, index) => (
                <div
                  key={index}
                  className="absolute overflow-hidden"
                  style={{
                    left: `${(shape.x / deck.width) * 100}%`,
                    top: `${(shape.y / deck.height) * 100}%`,
                    width: `${(shape.width / deck.width) * 100}%`,
                    height: `${(shape.height / deck.height) * 100}%`,
                    backgroundColor: tint(shape.fill),
                  }}
                >
                  {shape.image ? (
                    <img src={shape.image} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <div className="flex h-full w-full flex-col gap-1 p-1">
                      {shape.paragraphs.map((paragraph, paragraphIndex) => (
                        <p
                          key={paragraphIndex}
                          style={{
                            fontSize: `${paragraph.fontSize}px`,
                            fontWeight: paragraph.bold ? 600 : 400,
                            color: paragraph.color,
                            textAlign: paragraph.align,
                            lineHeight: 1.15,
                            whiteSpace: 'pre-wrap',
                          }}
                        >
                          {paragraph.text}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
