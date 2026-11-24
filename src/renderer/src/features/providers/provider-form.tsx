import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import type { ProviderInput, ProviderView } from '@shared/contracts/provider.contract';
import { call, errorMessage } from '../../lib/bridge';
import { useWorkspaceStore } from '../../stores/store';

const PRESETS: Array<{ key: string; name: string; baseUrl: string }> = [
  { key: 'opencode-go', name: 'OpenCode Go', baseUrl: 'https://opencode.ai/inference/go/openai/v1' },
  { key: 'deepseek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1' },
  { key: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
];

type ProviderFormProps = {
  provider: ProviderView | null;
  onClose: () => void;
};

export function ProviderForm({ provider, onClose }: ProviderFormProps): React.JSX.Element {
  const refreshProviders = useWorkspaceStore((state) => state.refreshProviders);
  const pushNotice = useWorkspaceStore((state) => state.pushNotice);
  const [name, setName] = useState(provider?.name ?? '');
  const [baseUrl, setBaseUrl] = useState(provider?.baseUrl ?? '');
  const [apiKey, setApiKey] = useState('');
  const [headers, setHeaders] = useState(JSON.stringify(provider?.extraHeaders ?? {}, null, 2));
  const [presetKey, setPresetKey] = useState<string | null>(provider?.presetKey ?? null);
  const [clearKey, setClearKey] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(): Promise<void> {
    setBusy(true);
    try {
      let parsedHeaders: Record<string, string> = {};
      if (headers.trim().length > 0) {
        const raw = JSON.parse(headers) as unknown;
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
          throw new Error('Extra headers must be a JSON object');
        }
        parsedHeaders = Object.fromEntries(
          Object.entries(raw as Record<string, unknown>).map(([key, value]) => [key, String(value)]),
        );
      }
      if (provider) {
        await call(
          window.mayacode.providers.update(provider.id, {
            name,
            baseUrl,
            ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
            ...(clearKey ? { apiKey: null } : {}),
            extraHeaders: parsedHeaders,
          }),
        );
        pushNotice('success', 'Provider updated');
      } else {
        const input: ProviderInput = {
          name,
          baseUrl,
          ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
          extraHeaders: parsedHeaders,
          presetKey,
        };
        await call(window.mayacode.providers.create(input));
        pushNotice('success', 'Provider added');
      }
      await refreshProviders();
      onClose();
    } catch (error) {
      pushNotice('error', errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-line bg-canvas p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-medium">{provider ? 'Edit provider' : 'Add provider'}</h3>
        <button type="button" onClick={onClose} className="text-[11.5px] text-ink-faint hover:text-ink">
          Cancel
        </button>
      </div>

      {!provider ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.key}
              type="button"
              onClick={() => {
                setPresetKey(preset.key);
                setName(preset.name);
                setBaseUrl(preset.baseUrl);
              }}
              className={`rounded-full border px-2 py-1 text-[10.5px] transition-colors ${
                presetKey === preset.key
                  ? 'border-line-strong bg-surface-muted text-ink'
                  : 'border-line text-ink-muted hover:bg-surface-muted'
              }`}
            >
              {preset.name}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-3 grid gap-2.5">
        <label className="grid gap-1 text-[11px] text-ink-muted">
          Name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="h-8 rounded-md border border-line bg-surface px-2.5 text-[12px] text-ink outline-none focus:border-line-strong"
          />
        </label>
        <label className="grid gap-1 text-[11px] text-ink-muted">
          Base URL
          <input
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            spellCheck={false}
            className="h-8 rounded-md border border-line bg-surface px-2.5 font-mono text-[11.5px] text-ink outline-none focus:border-line-strong"
          />
        </label>
        <label className="grid gap-1 text-[11px] text-ink-muted">
          API key
          <div className="relative">
            <KeyRound size={12} className="pointer-events-none absolute left-2.5 top-2.5 text-ink-faint" />
            <input
              type="password"
              value={apiKey}
              onChange={(event) => {
                setApiKey(event.target.value);
                setClearKey(false);
              }}
              placeholder={provider?.hasKey ? `Stored ${provider.maskedKey ?? ''} - leave blank to keep` : 'Paste the provider key'}
              className="h-8 w-full rounded-md border border-line bg-surface pl-7 pr-2.5 text-[12px] text-ink outline-none focus:border-line-strong"
            />
          </div>
        </label>
        {provider?.hasKey ? (
          <button
            type="button"
            onClick={() => {
              setClearKey(true);
              setApiKey('');
            }}
            className={`w-fit text-[10.5px] ${clearKey ? 'text-danger' : 'text-ink-faint hover:text-ink'}`}
          >
            {clearKey ? 'Key will be removed on save' : 'Remove stored key'}
          </button>
        ) : null}
        <label className="grid gap-1 text-[11px] text-ink-muted">
          Extra headers (JSON)
          <textarea
            value={headers}
            onChange={(event) => setHeaders(event.target.value)}
            rows={3}
            spellCheck={false}
            className="rounded-md border border-line bg-surface px-2.5 py-1.5 font-mono text-[11px] text-ink outline-none focus:border-line-strong"
          />
        </label>
      </div>

      <button
        type="button"
        disabled={busy || name.trim().length === 0 || baseUrl.trim().length === 0}
        onClick={() => void submit()}
        className="mt-3 h-8 rounded-md bg-inverse px-3 text-[12px] font-medium text-inverse-text transition-opacity hover:opacity-90 disabled:opacity-40"
      >
        {busy ? 'Saving' : provider ? 'Save provider' : 'Add provider'}
      </button>
    </div>
  );
}
