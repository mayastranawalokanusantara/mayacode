import { useEffect, useState } from 'react';
import { ArrowLeft, LogOut, RefreshCw } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/store';
import { formatBytes } from '../../lib/format';
import { FreeBundleCard } from './free-bundle-card';
import { PlatformAccountChip } from './platform-account-chip';
import { PlatformCatalogSection } from './platform-catalog-section';
import { PlatformLoginPanel } from './platform-login-panel';
import { PricingMascot } from './pricing-mascot';

export function SkillsScreen(): React.JSX.Element {
  const status = useWorkspaceStore((state) => state.platformStatus);
  const catalog = useWorkspaceStore((state) => state.platformCatalog);
  const loading = useWorkspaceStore((state) => state.platformLoading);
  const busySkillId = useWorkspaceStore((state) => state.platformBusySkillId);
  const error = useWorkspaceStore((state) => state.platformError);
  const closeSkills = useWorkspaceStore((state) => state.closeSkills);
  const platformLogin = useWorkspaceStore((state) => state.platformLogin);
  const platformLogout = useWorkspaceStore((state) => state.platformLogout);
  const platformSetBaseUrl = useWorkspaceStore((state) => state.platformSetBaseUrl);
  const platformTrial = useWorkspaceStore((state) => state.platformTrial);
  const platformCheckout = useWorkspaceStore((state) => state.platformCheckout);
  const platformInstall = useWorkspaceStore((state) => state.platformInstall);
  const platformUninstall = useWorkspaceStore((state) => state.platformUninstall);
  const platformSync = useWorkspaceStore((state) => state.platformSync);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let active = true;
    setSyncing(true);
    void platformSync().finally(() => {
      if (active) setSyncing(false);
    });
    return () => {
      active = false;
    };
  }, [platformSync]);

  async function sync(): Promise<void> {
    setSyncing(true);
    try {
      await platformSync();
    } finally {
      setSyncing(false);
    }
  }

  const signedIn = Boolean(status?.signedIn);
  const premiumSkills = catalog?.skills ?? [];
  const premiumFeatures = catalog?.features ?? [];

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={closeSkills}
            className="grid h-8 w-8 place-items-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
            aria-label="Back to workspace"
          >
            <ArrowLeft size={15} />
          </button>
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-medium">Premium catalog</p>
            <p className="truncate text-[10.5px] text-ink-faint">Skills, features, and account</p>
          </div>
        </div>
        <div className="flex h-full items-center gap-2">
          {signedIn && status?.account ? <PlatformAccountChip account={status.account} /> : null}
          <button
            type="button"
            onClick={() => void sync()}
            disabled={!signedIn || syncing}
            className="flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-[11px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink disabled:opacity-40"
          >
            <RefreshCw size={12} className={syncing ? 'animate-spin-slow' : undefined} />
            Sync
          </button>
          {signedIn ? (
            <button
              type="button"
              onClick={() => void platformLogout()}
              className="grid h-8 w-8 place-items-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              aria-label="Sign out of platform"
            >
              <LogOut size={14} />
            </button>
          ) : null}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1120px] space-y-6 px-6 py-8">
          {loading && !status ? (
            <div className="grid place-items-center py-24 text-[12.5px] text-ink-muted">Connecting to Mayacode Platform</div>
          ) : !signedIn ? (
            <div className="mx-auto max-w-[760px] space-y-4">
              <PlatformLoginPanel
                status={status}
                loading={loading}
                error={error}
                onLogin={platformLogin}
                onSetBaseUrl={platformSetBaseUrl}
              />
              <FreeBundleCard />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-[10.5px] uppercase tracking-[0.12em] text-ink-faint">Premium catalog</p>
                  <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.03em]">Skills and premium features</h1>
                  <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-ink-muted">
                    Premium skills install into your agent. Premium features unlock workspace capabilities inside Mayacode. Access stays active while your subscription or trial is valid.
                  </p>
                </div>
                <p className="text-[10.5px] text-ink-faint">
                  {status?.lastSyncAt ? `Last sync ${new Date(status.lastSyncAt).toLocaleTimeString()}` : 'Not synced yet'}
                </p>
              </div>

              <PricingMascot />

              {error ? (
                <div className="rounded-xl border border-[#fecdca] bg-[var(--danger-soft)] px-3.5 py-3 text-[11.5px] text-[var(--danger)]">
                  {error}
                </div>
              ) : null}

              <PlatformCatalogSection
                eyebrow="Workspace capabilities"
                title="Premium features"
                description="Features are activated in Mayacode instead of installed as agent skills. The Document and Media Workspace unlocks paid viewers and document attachments."
                items={premiumFeatures}
                emptyTitle="No premium features published"
                emptyMessage="Workspace capabilities appear here after an administrator publishes a feature and you sync."
                busySkillId={busySkillId}
                loading={loading}
                onTrial={(skillId) => void platformTrial(skillId)}
                onCheckout={(skillId) => void platformCheckout(skillId)}
                onInstall={(skillId) => void platformInstall(skillId)}
                onUninstall={(skillId) => void platformUninstall(skillId)}
              />

              <PlatformCatalogSection
                eyebrow="Agent capabilities"
                title="Premium skills"
                description="Install a skill only while access is active. Expired or revoked access removes the skill from the agent automatically."
                items={premiumSkills}
                emptyTitle="No premium skills published"
                emptyMessage="The agent catalog is empty. Once an administrator publishes a skill, it appears here after sync."
                busySkillId={busySkillId}
                loading={loading}
                onTrial={(skillId) => void platformTrial(skillId)}
                onCheckout={(skillId) => void platformCheckout(skillId)}
                onInstall={(skillId) => void platformInstall(skillId)}
                onUninstall={(skillId) => void platformUninstall(skillId)}
              />

              <FreeBundleCard />

              {catalog ? (
                <p className="text-[10.5px] text-ink-faint">
                  {catalog.freeSkillCount} free · {catalog.skills.length} premium skills · {catalog.features.length} premium features
                  {catalog.skills.some((skill) => skill.installed) ? ` · ${formatBytes(catalog.skills.reduce((total, skill) => total + (skill.installed?.bytes ?? 0), 0))} installed` : ''}
                </p>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
