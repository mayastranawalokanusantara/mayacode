import { useEffect, useState } from 'react';
import type { MediaViewerKind } from '@shared/contracts/project.contract';
import { formatBytes } from '../../lib/format';

export function MediaViewer({
  kind,
  mimeType,
  data,
  size,
}: {
  kind: Extract<MediaViewerKind, 'image' | 'video' | 'audio'>;
  mimeType: string;
  data: ArrayBuffer;
  size: number;
}): React.JSX.Element {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(new Blob([data], { type: mimeType }));
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [data, mimeType]);

  if (!url) {
    return <div className="grid h-full place-items-center text-[12px] text-ink-faint">Preparing media</div>;
  }

  if (kind === 'image') {
    return (
      <div className="grid h-full place-items-center overflow-auto bg-[var(--code-bg)] p-6">
        <img
          src={url}
          alt="Project media"
          className="max-h-full max-w-full rounded-md border border-line object-contain shadow-sm"
        />
      </div>
    );
  }

  if (kind === 'video') {
    return (
      <div className="grid h-full place-items-center overflow-auto bg-[var(--code-bg)] p-6">
        <video src={url} controls className="max-h-full max-w-full rounded-md border border-line bg-black" />
      </div>
    );
  }

  return (
    <div className="grid h-full place-items-center overflow-auto bg-[var(--code-bg)] p-6">
      <div className="w-full max-w-[520px] rounded-2xl border border-line bg-surface p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[12.5px] font-medium">Audio file</p>
            <p className="mt-0.5 text-[10.5px] text-ink-faint">{formatBytes(size)}</p>
          </div>
          <span className="rounded-full border border-line px-2 py-0.5 text-[10px] uppercase tracking-[0.06em] text-ink-faint">
            local
          </span>
        </div>
        <audio src={url} controls preload="metadata" className="w-full" />
      </div>
    </div>
  );
}
