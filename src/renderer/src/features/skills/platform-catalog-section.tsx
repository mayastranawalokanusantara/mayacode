import type { PlatformSkill } from '@shared/contracts/platform.contract';
import { PlatformSkillCard } from './platform-skill-card';

type CatalogHandlers = {
  busySkillId: string | null;
  loading: boolean;
  onTrial: (skillId: string) => void;
  onCheckout: (skillId: string) => void;
  onInstall: (skillId: string) => void;
  onUninstall: (skillId: string) => void;
};

export function PlatformCatalogSection({
  eyebrow,
  title,
  description,
  items,
  emptyTitle,
  emptyMessage,
  busySkillId,
  loading,
  onTrial,
  onCheckout,
  onInstall,
  onUninstall,
}: CatalogHandlers & {
  eyebrow: string;
  title: string;
  description: string;
  items: PlatformSkill[];
  emptyTitle: string;
  emptyMessage: string;
}): React.JSX.Element {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10.5px] uppercase tracking-[0.12em] text-ink-faint">{eyebrow}</p>
          <h2 className="mt-1 text-[18px] font-semibold tracking-[-0.03em]">{title}</h2>
          <p className="mt-1 max-w-2xl text-[11.5px] leading-relaxed text-ink-muted">{description}</p>
        </div>
        <span className="text-[10.5px] text-ink-faint">{items.length} published</span>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((skill) => (
          <PlatformSkillCard
            key={skill.id}
            skill={skill}
            busy={busySkillId === skill.id}
            onTrial={() => onTrial(skill.id)}
            onCheckout={() => onCheckout(skill.id)}
            onInstall={() => onInstall(skill.id)}
            onUninstall={() => onUninstall(skill.id)}
          />
        ))}
        {!loading && items.length === 0 ? (
          <div className="col-span-full grid place-items-center rounded-2xl border border-line bg-surface py-14 text-center">
            <p className="text-[13px] font-medium">{emptyTitle}</p>
            <p className="mt-1 max-w-sm text-[11.5px] leading-relaxed text-ink-muted">{emptyMessage}</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
