import { useState } from 'react';
import { ArrowRight, Link2, ShieldCheck } from 'lucide-react';
import { DEFAULT_PLATFORM_URL, type PlatformStatus } from '@shared/contracts/platform.contract';
import { useWorkspaceStore } from '../../stores/store';

export function PlatformLoginPanel({
  status,
  loading,
  error,
  onLogin,
  onSetBaseUrl,
}: {
  status: PlatformStatus | null;
  loading: boolean;
  error: string | null;
  onLogin: () => Promise<void>;
  onSetBaseUrl: (value: string) => Promise<void>;
}): React.JSX.Element {
  const [baseUrl, setBaseUrl] = useState(status?.baseUrl ?? DEFAULT_PLATFORM_URL);
  const [submitting, setSubmitting] = useState(false);
  const pushNotice = useWorkspaceStore((state) => state.pushNotice);

  async function handleLogin(): Promise<void> {
    setSubmitting(true);
    try {
      if (baseUrl.trim() !== (status?.baseUrl ?? '')) {
        await onSetBaseUrl(baseUrl.trim());
      }
      await onLogin();
    } catch (caught) {
      pushNotice('error', caught instanceof Error ? caught.message : 'Could not connect to the platform');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-6">
      <div className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-canvas">
        <Link2 size={17} />
      </div>
      <h2 className="mt-4 text-[16px] font-semibold tracking-[-0.02em]">Sign in to unlock premium skills and features</h2>
      <p className="mt-1.5 max-w-xl text-[12px] leading-relaxed text-ink-muted">
        Use the same Google account in Mayacode Platform and in the app. Trials start only when you choose them, and premium
        access stays valid for the period shown on each skill or feature.
      </p>

      {error ? (
        <div className="mt-4 rounded-xl border border-[#fecdca] bg-[var(--danger-soft)] px-3.5 py-3 text-[11.5px] text-[var(--danger)]">
          {error}
        </div>
      ) : null}

      <div className="mt-5 grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-medium text-ink">Platform URL</span>
          <input
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            className="h-10 w-full rounded-xl border border-line bg-canvas px-3 font-mono text-[11.5px] text-ink outline-none transition-colors focus:border-black/30 focus:ring-4 focus:ring-black/5"
            placeholder={DEFAULT_PLATFORM_URL}
            spellCheck={false}
          />
        </label>
        <button
          type="button"
          onClick={() => void handleLogin()}
          disabled={loading || submitting}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 text-[12.5px] font-medium text-white transition-colors hover:bg-[#262626] disabled:opacity-50"
        >
          {submitting ? (
            <span className="h-3.5 w-3.5 animate-spin-slow rounded-full border border-white/30 border-t-white" />
          ) : (
            <svg width="15" height="15" viewBox="0 0 18 18" aria-hidden="true">
              <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.62Z" />
              <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26c-.81.54-1.84.86-3.05.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33A9 9 0 0 0 9 18Z" />
              <path fill="#FBBC05" d="M3.97 10.71a5.4 5.4 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3.01-2.33Z" />
              <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z" />
            </svg>
          )}
          Continue with Google
          <ArrowRight size={13} />
        </button>
      </div>

      <p className="mt-4 flex items-center gap-1.5 text-[10.5px] text-ink-faint">
        <ShieldCheck size={12} />
        The browser handles Google. Mayacode receives a scoped token, never your Google password.
      </p>
    </div>
  );
}
