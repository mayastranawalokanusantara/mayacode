import type { PlatformSkill } from '@shared/contracts/platform.contract';
import { formatIDR, formatDate } from '../../lib/format';
import walletKittenAvatar from '../../assets/brand/wallet-kitten-avatar.webp';

export function PlatformSkillCard({
  skill,
  busy,
  onTrial,
  onCheckout,
  onInstall,
  onUninstall,
}: {
  skill: PlatformSkill;
  busy: boolean;
  onTrial: () => void;
  onCheckout: () => void;
  onInstall: () => void;
  onUninstall: () => void;
}): React.JSX.Element {
  const feature = skill.kind === 'feature';
  const installed = feature ? undefined : skill.installed;
  const updateAvailable = Boolean(installed && installed.version !== skill.version);
  const accessEnds = skill.access.endsAt ? formatDate(skill.access.endsAt) : null;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-start justify-between gap-3 border-b border-line p-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full border border-line bg-canvas px-2 py-0.5 text-[10.5px] text-ink-muted">
              {feature ? 'Premium feature' : `v${skill.version}`}
            </span>
            {skill.trialDays > 0 ? (
              <span className="rounded-full border border-line bg-canvas px-2 py-0.5 text-[10.5px] text-ink-muted">
                {skill.trialDays} day trial
              </span>
            ) : null}
            {skill.access.active ? (
              <span className="rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[10.5px] text-[var(--success)]">
                {skill.access.source === 'trial' ? 'Trial' : 'Active'}
              </span>
            ) : null}
            {installed ? (
              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10.5px] text-ink-muted">Installed</span>
            ) : null}
          </div>
          <h3 className="mt-2 text-[13px] font-semibold leading-snug tracking-[-0.01em]">{skill.name}</h3>
          <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-ink-muted">{skill.summary}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <img
            src={walletKittenAvatar}
            alt=""
            title="The wallet has spoken. Premium access, please."
            className="h-8 w-8 rounded-full border border-line object-cover"
          />
          <div className="text-right">
            <p className="text-[14px] font-semibold tracking-[-0.02em]">{formatIDR(skill.priceIdr)}</p>
            <p className="text-[10px] text-ink-faint">per month</p>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {accessEnds ? (
          <p className="rounded-lg bg-canvas px-2.5 py-1.5 text-[10.5px] text-ink-muted">
            {skill.access.source === 'trial' ? 'Trial ends' : 'Access renews'} {accessEnds}
          </p>
        ) : null}
        {feature ? (
          <p className="rounded-lg bg-canvas px-2.5 py-1.5 text-[10.5px] text-ink-muted">
            {skill.access.active
              ? skill.access.source === 'trial'
                ? 'Trial active in workspace. Paid viewers and document attachments are unlocked.'
                : 'Active in workspace. Paid viewers and document attachments are unlocked.'
              : 'Workspace capability stays locked until you subscribe or start a trial.'}
          </p>
        ) : null}
        {installed ? (
          <p className="text-[10.5px] text-ink-faint">
            Installed v{installed.version} · expires {formatDate(installed.entitlementEndsAt)}
          </p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-line pt-3">
          {busy ? (
            <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-surface-muted px-3 text-[11.5px] text-ink-muted">
              <span className="h-3 w-3 animate-spin-slow rounded-full border border-line-strong border-t-ink" />
              Working
            </span>
          ) : feature ? (
            skill.access.active ? (
              <button
                type="button"
                onClick={onCheckout}
                className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-[11.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                {skill.access.source === 'trial' ? 'Subscribe' : 'Extend'}
              </button>
            ) : skill.access.trialAvailable ? (
              <button
                type="button"
                onClick={onTrial}
                className="inline-flex h-8 items-center rounded-lg bg-[#111111] px-3 text-[11.5px] font-medium text-white transition-colors hover:bg-[#262626]"
              >
                Try {skill.trialDays} days
              </button>
            ) : (
              <button
                type="button"
                onClick={onCheckout}
                className="inline-flex h-8 items-center rounded-lg bg-[#111111] px-3 text-[11.5px] font-medium text-white transition-colors hover:bg-[#262626]"
              >
                Subscribe
              </button>
            )
          ) : skill.access.active ? (
            <>
              {installed && !updateAvailable ? (
                <button
                  type="button"
                  onClick={onUninstall}
                  className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-[11.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                >
                  Uninstall
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onInstall}
                  className="inline-flex h-8 items-center rounded-lg bg-[#111111] px-3 text-[11.5px] font-medium text-white transition-colors hover:bg-[#262626]"
                >
                  {updateAvailable ? 'Update' : 'Install'}
                </button>
              )}
              <button
                type="button"
                onClick={onCheckout}
                className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-[11.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                {skill.access.source === 'trial' ? 'Subscribe' : 'Extend'}
              </button>
            </>
          ) : skill.access.trialAvailable ? (
            <button
              type="button"
              onClick={onTrial}
              className="inline-flex h-8 items-center rounded-lg bg-[#111111] px-3 text-[11.5px] font-medium text-white transition-colors hover:bg-[#262626]"
            >
              Try {skill.trialDays} days
            </button>
          ) : (
            <button
              type="button"
              onClick={onCheckout}
              className="inline-flex h-8 items-center rounded-lg bg-[#111111] px-3 text-[11.5px] font-medium text-white transition-colors hover:bg-[#262626]"
            >
              Subscribe
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
