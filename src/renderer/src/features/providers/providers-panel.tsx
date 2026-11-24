import { useState } from 'react';
import { CheckCircle2, Plus, Trash2, XCircle } from 'lucide-react';
import type { ProviderTestResult, ProviderView } from '@shared/contracts/provider.contract';
import { call, errorMessage } from '../../lib/bridge';
import { useWorkspaceStore } from '../../stores/store';
import { ConfirmDialog } from '../../components/confirm-dialog';
import { ProviderForm } from './provider-form';

export function ProvidersPanel(): React.JSX.Element {
  const providers = useWorkspaceStore((state) => state.providers);
  const refreshProviders = useWorkspaceStore((state) => state.refreshProviders);
  const pushNotice = useWorkspaceStore((state) => state.pushNotice);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProviderView | null>(null);
  const [tests, setTests] = useState<Record<string, ProviderTestResult | 'loading'>>({});
  const [deleteTarget, setDeleteTarget] = useState<ProviderView | null>(null);

  async function test(provider: ProviderView): Promise<void> {
    setTests((current) => ({ ...current, [provider.id]: 'loading' }));
    try {
      const result = await call(window.mayacode.providers.test(provider.id));
      setTests((current) => ({ ...current, [provider.id]: result }));
    } catch (error) {
      setTests((current) => ({ ...current, [provider.id]: { ok: false, error: errorMessage(error) } }));
    }
  }

  async function remove(provider: ProviderView): Promise<void> {
    setDeleteTarget(null);
    try {
      await call(window.mayacode.providers.remove(provider.id));
      await refreshProviders();
      pushNotice('success', `${provider.name} removed`);
    } catch (error) {
      pushNotice('error', errorMessage(error));
    }
  }

  return (
    <div className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Providers</h2>
          <p className="mt-1 text-[12px] text-ink-muted">Keys are encrypted on this machine and never leave the main process.</p>
        </div>
        {!formOpen ? (
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-inverse px-3 text-[12px] font-medium text-inverse-text transition-opacity hover:opacity-90"
          >
            <Plus size={13} />
            Add provider
          </button>
        ) : null}
      </div>

      {formOpen ? (
        <div className="mt-4">
          <ProviderForm
            provider={editing}
            onClose={() => {
              setFormOpen(false);
              setEditing(null);
            }}
          />
        </div>
      ) : null}

      <div className="mt-4 flex flex-col gap-2">
        {providers.map((provider) => {
          const result = tests[provider.id];
          return (
            <div key={provider.id} className="rounded-lg border border-line p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[12.5px] font-medium">{provider.name}</span>
                    {provider.presetKey ? (
                      <span className="rounded-full border border-line px-1.5 py-[1px] text-[9.5px] uppercase tracking-[0.06em] text-ink-faint">
                        preset
                      </span>
                    ) : null}
                    {provider.hasKey ? (
                      <span className="text-[10.5px] text-[var(--success)]">{provider.maskedKey}</span>
                    ) : (
                      <span className="text-[10.5px] text-ink-faint">no key</span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[10.5px] text-ink-faint">{provider.baseUrl}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void test(provider)}
                    disabled={!provider.hasKey || result === 'loading'}
                    className="rounded-md border border-line px-2 py-1 text-[10.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink disabled:opacity-40"
                  >
                    {result === 'loading' ? 'Testing' : 'Test'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(provider);
                      setFormOpen(true);
                    }}
                    className="rounded-md border border-line px-2 py-1 text-[10.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(provider)}
                    aria-label={`Delete ${provider.name}`}
                    className="grid h-6 w-6 place-items-center rounded-md text-ink-faint transition-colors hover:text-danger"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
              {result && result !== 'loading' ? (
                <p className={`mt-2 flex items-center gap-1.5 text-[11px] ${result.ok ? 'text-[var(--success)]' : 'text-danger'}`}>
                  {result.ok ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                  {result.ok ? `Connected, ${result.modelCount} models available` : result.error}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      {deleteTarget ? (
        <ConfirmDialog
          title={`Delete ${deleteTarget.name}`}
          message="The provider and its cached model list are removed. Sessions keep their history."
          confirmLabel="Delete"
          destructive
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => void remove(deleteTarget)}
        />
      ) : null}
    </div>
  );
}
