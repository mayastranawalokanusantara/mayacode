import { useEffect, useState } from 'react';
import { CheckCircle2, Globe, KeyRound, XCircle } from 'lucide-react';
import type { SearchConfigPatch, SearchConfigView, SearchTestResult } from '@shared/contracts/search.contract';
import { call, errorMessage } from '../../lib/bridge';
import { useWorkspaceStore } from '../../stores/store';

export function SearchPanel(): React.JSX.Element {
  const pushNotice = useWorkspaceStore((state) => state.pushNotice);
  const [config, setConfig] = useState<SearchConfigView | null>(null);
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [clearKey, setClearKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<SearchTestResult | null>(null);

  useEffect(() => {
    let active = true;
    call(window.mayacode.search.getConfig())
      .then((loaded) => {
        if (!active) return;
        setConfig(loaded);
        setBaseUrl(loaded.baseUrl);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(errorMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function persist(notify: boolean): Promise<SearchConfigView> {
    const trimmedBaseUrl = baseUrl.trim();
    if (trimmedBaseUrl.length === 0) {
      throw new Error('Search API base URL is required');
    }
    const patch: SearchConfigPatch = { baseUrl: trimmedBaseUrl };
    if (clearKey) {
      patch.apiKey = null;
    } else if (apiKey.trim().length > 0) {
      patch.apiKey = apiKey.trim();
    }
    const updated = await call(window.mayacode.search.updateConfig(patch));
    setConfig(updated);
    setBaseUrl(updated.baseUrl);
    setApiKey('');
    setClearKey(false);
    if (notify) {
      pushNotice('success', 'Search settings saved');
    }
    return updated;
  }

  async function handleSave(): Promise<void> {
    setSaving(true);
    setTestResult(null);
    try {
      await persist(true);
    } catch (error) {
      pushNotice('error', errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function handleTest(): Promise<void> {
    setTesting(true);
    setTestResult(null);
    try {
      await persist(false);
      const result = await call(window.mayacode.search.test());
      setTestResult(result);
    } catch (error) {
      setTestResult({ ok: false, error: errorMessage(error) });
    } finally {
      setTesting(false);
    }
  }

  const busy = loading || saving || testing;
  const hasUsableKey = Boolean(config?.hasKey) || apiKey.trim().length > 0;
  const canTest = !busy && baseUrl.trim().length > 0 && hasUsableKey && !clearKey;

  return (
    <div className="p-5">
      <div className="flex items-start gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-canvas">
          <Globe size={14} />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Search engine</h2>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
            Configure the API used by the agent web search tool. The key is encrypted on this machine and only sent by the
            main process in the X-API-Key header.
          </p>
        </div>
      </div>

      {loadError ? (
        <div className="mt-4 rounded-lg border border-[#fecdca] bg-[var(--danger-soft)] px-3 py-2.5 text-[11.5px] text-[var(--danger)]">
          {loadError}
        </div>
      ) : null}

      {loading || !config ? (
        <div className="mt-4 rounded-lg border border-line bg-canvas px-3 py-4 text-[11.5px] text-ink-muted">
          Loading search settings
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="rounded-lg border border-line bg-canvas p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium">TinyFish default</p>
                <p className="mt-0.5 truncate font-mono text-[10.5px] text-ink-faint">{config.defaultBaseUrl}</p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-ink-muted">
                  Free tier limit: {config.rateLimitPerMinute} searches per minute. Mayacode queues searches automatically to
                  stay inside the limit.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBaseUrl(config.defaultBaseUrl)}
                className="shrink-0 rounded-md border border-line px-2 py-1 text-[10.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                Use TinyFish default
              </button>
            </div>
          </div>

          <div className="grid gap-2.5">
            <label className="grid gap-1 text-[11px] text-ink-muted" htmlFor="search-base-url">
              Search API base URL
              <input
                id="search-base-url"
                value={baseUrl}
                onChange={(event) => setBaseUrl(event.target.value)}
                spellCheck={false}
                placeholder={config.defaultBaseUrl}
                className="h-8 rounded-md border border-line bg-surface px-2.5 font-mono text-[11.5px] text-ink outline-none focus:border-line-strong"
              />
            </label>
            <label className="grid gap-1 text-[11px] text-ink-muted" htmlFor="search-api-key">
              Search API key
              <div className="relative">
                <KeyRound size={12} className="pointer-events-none absolute left-2.5 top-2.5 text-ink-faint" />
                <input
                  id="search-api-key"
                  type="password"
                  value={apiKey}
                  onChange={(event) => {
                    setApiKey(event.target.value);
                    setClearKey(false);
                  }}
                  placeholder={config.hasKey ? `Stored ${config.maskedKey ?? ''} - leave blank to keep` : 'Paste the search API key'}
                  className="h-8 w-full rounded-md border border-line bg-surface pl-7 pr-2.5 text-[12px] text-ink outline-none focus:border-line-strong"
                />
              </div>
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10.5px] text-ink-faint">
                {config.hasKey ? (
                  <>
                    Stored key: <span className="font-mono text-ink-muted">{config.maskedKey}</span>
                  </>
                ) : (
                  'No API key stored yet.'
                )}
              </p>
              {config.hasKey ? (
                <button
                  type="button"
                  onClick={() => {
                    setClearKey((current) => !current);
                    setApiKey('');
                  }}
                  className={`text-[10.5px] ${clearKey ? 'text-danger' : 'text-ink-faint hover:text-ink'}`}
                >
                  {clearKey ? 'Key will be removed on save' : 'Remove stored key'}
                </button>
              ) : null}
            </div>
          </div>

          <p className="text-[10.5px] leading-relaxed text-ink-faint">
            The custom base URL must implement the TinyFish Search API: GET with query parameters and an X-API-Key header.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || baseUrl.trim().length === 0}
              onClick={() => void handleSave()}
              className="h-8 rounded-md bg-inverse px-3 text-[12px] font-medium text-inverse-text transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {saving ? 'Saving' : 'Save search settings'}
            </button>
            <button
              type="button"
              disabled={!canTest}
              onClick={() => void handleTest()}
              className="h-8 rounded-md border border-line px-3 text-[12px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink disabled:opacity-40"
            >
              {testing ? 'Testing' : 'Test search'}
            </button>
          </div>

          {testResult ? (
            <p
              role="status"
              className={`flex items-start gap-1.5 text-[11px] ${testResult.ok ? 'text-[var(--success)]' : 'text-danger'}`}
            >
              {testResult.ok ? <CheckCircle2 size={12} className="mt-[2px] shrink-0" /> : <XCircle size={12} className="mt-[2px] shrink-0" />}
              <span>
                {testResult.ok
                  ? `Connected, ${testResult.resultCount ?? 0} results in ${testResult.latencyMs ?? 0} ms`
                  : testResult.error}
              </span>
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
