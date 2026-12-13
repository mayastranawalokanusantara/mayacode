import { Boxes, ShieldCheck } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/store';

export function FreeBundleCard(): React.JSX.Element {
  const agenticway = useWorkspaceStore((state) => state.agenticway);
  const openSettings = useWorkspaceStore((state) => state.openSettings);
  const closeSkills = useWorkspaceStore((state) => state.closeSkills);
  const installed = Boolean(agenticway?.installed);
  const freeCount = agenticway ? Math.max(0, agenticway.skillCount - agenticway.premiumSkillCount - agenticway.lockedSkillCount) : 0;

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-canvas">
          {installed ? <ShieldCheck size={15} className="text-[var(--success)]" /> : <Boxes size={15} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium">Mayaagenticway free bundle</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
            {installed
              ? `${freeCount} free skill${freeCount === 1 ? '' : 's'} loaded from the open bundle, always available without a subscription.`
              : 'The free bundle is not installed. Premium skills can still install, but global rules stay inactive.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            closeSkills();
            openSettings('rules');
          }}
          className="shrink-0 rounded-lg border border-line px-2.5 py-1 text-[10.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
        >
          Rules
        </button>
      </div>
    </div>
  );
}
