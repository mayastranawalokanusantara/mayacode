import { useEffect, useState } from 'react';
import { ArrowLeft, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/store';
import { formatBytes } from '../../lib/format';
import { FreeBundleCard } from './free-bundle-card';
import { PlatformLoginPanel } from './platform-login-panel';
import { PlatformSkillCard } from './platform-skill-card';
import { PricingMascot } from './pricing-mascot';

export function SkillsScreen(): React.JSX.Element {
  const status = useWorkspaceStore((state) => state.platformStatus);
  const catalog = useWorkspaceStore((state) => state.platformCatalog);
  const loading = useWorkspaceStore((state) => state.platformLoading);
  const busySkillId = useWorkspaceStore((state) => state.platformBusySkillId);
  const error = useWorkspaceStore((state) => state.platformError);
  const closeSkills = useWorkspaceStore((state) => state.closeSkills);
  const loadPlatform = useWorkspaceStore((state) => state.loadPlatform);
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
    if (!status) {
      void loadPlatform();
    }
  }, [status, loadPlatform]);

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
            <p className="truncate text-[12.5px] font-medium">Skills</p>
            <p className="truncate text-[10.5px] text-ink-faint">Premium catalog and account</p>
          </div>
        </div>
        <div className="flex h-full items-center gap-2">
          {signedIn ? (
            <div className="flex items-center gap-2 rounded-full border border-line bg-canvas py-1 pl-1 pr-2.5">
              {status?.account?.photoUrl ? (
                <img src={status.account.photoUrl} alt="" className="h-6 w-6 rounded-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <span className="grid h-6 w-6 place-items-center rounded-full bg-surface-muted text-[10px] font-semibold">
                  {(status?.account?.displayName || status?.account?.email || '?').slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="max-w-[180px] truncate text-[11px]">{status?.account?.displayName || status?.account?.email}</span>
              <ShieldCheck size={12} className="text-[var(--success)]" />
            </div>
          ) : null}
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
                  <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.03em]">Skills for your agent</h1>
                  <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-ink-muted">
                    Install a skill only while access is active. Expired or revoked access removes the skill from the agent automatically.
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

              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {premiumSkills.map((skill) => (
                  <PlatformSkillCard
                    key={skill.id}
                    skill={skill}
                    busy={busySkillId === skill.id}
                    onTrial={() => void platformTrial(skill.id)}
                    onCheckout={() => void platformCheckout(skill.id)}
                    onInstall={() => void platformInstall(skill.id)}
                    onUninstall={() => void platformUninstall(skill.id)}
                  />
                ))}
                {!loading && premiumSkills.length === 0 ? (
                  <div className="col-span-full grid place-items-center rounded-2xl border border-line bg-surface py-16 text-center">
                    <p className="text-[13px] font-medium">No premium skills published</p>
                    <p className="mt-1 max-w-sm text-[11.5px] leading-relaxed text-ink-muted">
                      The platform catalog is empty. Once an administrator publishes a skill, it appears here after sync.
                    </p>
                  </div>
                ) : null}
              </div>

              <FreeBundleCard />

              {catalog ? (
                <p className="text-[10.5px] text-ink-faint">
                  {catalog.freeSkillCount} free · {catalog.premiumSkillCount} premium known
                  {catalog.premiumSkillCount > 0 ? ` · ${formatBytes(catalog.skills.reduce((total, skill) => total + (skill.installed?.bytes ?? 0), 0))} installed` : ''}
                </p>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
