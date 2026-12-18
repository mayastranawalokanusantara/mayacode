import { Lock } from 'lucide-react';
import type { ViewerKind } from '@shared/lib/file-kind';
import { useWorkspaceStore } from '../../stores/store';
import { formatIDR } from '../../lib/format';
import { PricingMascot } from '../skills/pricing-mascot';

const LABELS: Record<ViewerKind, string> = {
  text: 'text',
  image: 'image',
  pdf: 'PDF',
  docx: 'DOCX',
  pptx: 'PPTX',
  spreadsheet: 'spreadsheet',
  video: 'video',
  audio: 'audio',
  unsupported: 'file',
};

export function ViewerPaywall({ path, viewerKind }: { path: string; viewerKind: ViewerKind }): React.JSX.Element {
  const workspace = useWorkspaceStore((state) => state.platformCatalog?.workspace);
  const openSkills = useWorkspaceStore((state) => state.openSkills);
  const price = workspace?.priceIdr ?? 99000;
  const trialDays = workspace?.trialDays ?? 7;
  const trialAvailable = workspace?.trialAvailable ?? true;

  return (
    <div className="grid h-full place-items-center overflow-auto bg-[var(--code-bg)] px-6 py-10">
      <div className="w-full max-w-[560px]">
        <div className="rounded-2xl border border-line bg-surface p-6">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-ink-faint">
            <Lock size={12} />
            Premium feature
          </div>
          <h2 className="mt-2 text-[20px] font-semibold tracking-[-0.03em]">This file needs the workspace feature</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
            <span className="font-mono text-[11.5px] text-ink">{path}</span> is a {LABELS[viewerKind]} file. Code and text
            viewing stay free. PDF, DOCX, PPTX, spreadsheets, images, video, and audio live in the Document and Media
            Workspace premium feature.
          </p>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-4 rounded-xl border border-line bg-canvas px-4 py-3">
            <div>
              <p className="text-[17px] font-semibold tracking-[-0.02em]">{formatIDR(price)}</p>
              <p className="text-[10.5px] text-ink-faint">per month</p>
            </div>
            <button
              type="button"
              onClick={openSkills}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#111111] px-3.5 text-[12px] font-medium text-white transition-colors hover:bg-[#262626]"
            >
              Unlock in Premium features
            </button>
          </div>
          {trialDays > 0 ? (
            <p className="mt-2 text-[10.5px] text-ink-faint">
              {trialAvailable
                ? `${trialDays} day trial available. Start it from the Premium features section.`
                : `Trial already used. Subscribe for ${formatIDR(price)} per month.`}
            </p>
          ) : null}
          <div className="mt-5">
            <PricingMascot />
          </div>
        </div>
        <p className="mt-3 text-center text-[10.5px] text-ink-faint">
          Your file stays on this machine. The viewer never uploads it.
        </p>
      </div>
    </div>
  );
}
