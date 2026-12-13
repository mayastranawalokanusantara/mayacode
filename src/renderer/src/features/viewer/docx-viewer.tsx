import { useEffect, useRef, useState } from 'react';
import { renderAsync } from 'docx-preview';

export function DocxViewer({ data }: { data: ArrayBuffer }): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    let active = true;
    container.innerHTML = '';
    setLoading(true);
    setError(null);
    void renderAsync(data, container, undefined, {
      inWrapper: true,
      breakPages: true,
      ignoreWidth: false,
      ignoreHeight: false,
      renderHeaders: true,
      renderFooters: true,
      renderFootnotes: true,
      renderEndnotes: true,
      renderComments: false,
      renderChanges: false,
      useBase64URL: true,
    })
      .then(() => {
        if (active) {
          setLoading(false);
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : 'DOCX could not be rendered');
          setLoading(false);
        }
      });
    return () => {
      active = false;
      container.innerHTML = '';
    };
  }, [data]);

  return (
    <div className="relative h-full min-h-0 overflow-auto bg-[var(--code-bg)]">
      {loading ? (
        <div className="absolute inset-0 z-10 grid place-items-center bg-[var(--code-bg)] text-[12px] text-ink-faint">
          Rendering document
        </div>
      ) : null}
      {error ? (
        <div className="grid h-full place-items-center px-6 text-center">
          <div>
            <p className="text-[12.5px] font-medium text-danger">DOCX could not be rendered</p>
            <p className="mt-1 max-w-sm text-[11px] text-ink-muted">{error}</p>
            <p className="mt-2 text-[10.5px] text-ink-faint">
              The file may use an unsupported layout or embedded object. Use the DOCX Editing skill to inspect it.
            </p>
          </div>
        </div>
      ) : null}
      <div ref={containerRef} className="docx-preview mx-auto min-h-full max-w-[900px] px-4 py-6" />
    </div>
  );
}
