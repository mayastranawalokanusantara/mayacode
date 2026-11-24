import { useEffect, useState } from 'react';
import { Check, ChevronsUpDown, RefreshCw } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/store';

export function ModelPicker(): React.JSX.Element {
  const providers = useWorkspaceStore((state) => state.providers);
  const models = useWorkspaceStore((state) => state.models);
  const selectedProviderId = useWorkspaceStore((state) => state.selectedProviderId);
  const selectedModel = useWorkspaceStore((state) => state.selectedModel);
  const loadModels = useWorkspaceStore((state) => state.loadModels);
  const setSelection = useWorkspaceStore((state) => state.setSelection);
  const openSettings = useWorkspaceStore((state) => state.openSettings);
  const [open, setOpen] = useState(false);
  const [providerId, setProviderId] = useState(selectedProviderId);
  const [query, setQuery] = useState('');

  const provider = providers.find((item) => item.id === providerId) ?? null;
  const list = models[providerId ?? ''] ?? [];
  const filtered = query.trim()
    ? list.filter((model) => `${model.name} ${model.id}`.toLowerCase().includes(query.trim().toLowerCase()))
    : list;
  const exact = list.some((model) => model.id === query.trim());
  const selectedName = list.find((model) => model.id === selectedModel)?.name ?? selectedModel ?? 'Select model';

  useEffect(() => {
    if (!open) {
      return;
    }
    setProviderId(selectedProviderId);
    setQuery('');
  }, [open, selectedProviderId]);

  useEffect(() => {
    if (open && providerId && provider?.hasKey && !models[providerId]) {
      void loadModels(providerId, false, true);
    }
  }, [open, providerId, provider?.hasKey, models, loadModels]);

  function choose(model: string): void {
    if (!providerId) {
      return;
    }
    void setSelection(providerId, model);
    setOpen(false);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex h-7 max-w-[240px] items-center gap-1.5 rounded-md px-2 text-[11.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
      >
        <span className="truncate">{selectedName}</span>
        <ChevronsUpDown size={11} className="shrink-0 text-ink-faint" />
      </button>

      {open ? (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-label="Choose a model"
            className="absolute bottom-[calc(100%+6px)] left-0 z-30 w-[360px] overflow-hidden rounded-lg border border-line bg-surface shadow-[0_20px_60px_rgba(0,0,0,0.25)]"
          >
            <div className="flex gap-1 overflow-x-auto border-b border-line px-2 py-2">
              {providers.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setProviderId(item.id)}
                  className={`shrink-0 rounded-full border px-2 py-1 text-[10.5px] transition-colors ${
                    item.id === providerId
                      ? 'border-line-strong bg-surface-muted text-ink'
                      : 'border-transparent text-ink-muted hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  {item.name}
                </button>
              ))}
            </div>

            <div className="p-2">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search models or type a model id"
                className="h-8 w-full rounded-md border border-line bg-surface px-2.5 text-[12px] outline-none focus:border-line-strong"
              />
            </div>

            {!provider ? (
              <p className="px-3 pb-3 text-[12px] text-ink-muted">Add a provider in settings.</p>
            ) : !provider.hasKey ? (
              <div className="flex items-center justify-between gap-3 px-3 pb-3">
                <p className="text-[12px] text-ink-muted">A key is required for {provider.name}.</p>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    openSettings('providers');
                  }}
                  className="shrink-0 rounded-md border border-line px-2 py-1 text-[11px] hover:bg-surface-muted"
                >
                  Add key
                </button>
              </div>
            ) : (
              <>
                <div className="max-h-[240px] overflow-y-auto border-t border-line">
                  {filtered.length === 0 ? (
                    <p className="px-3 py-3 text-[11.5px] text-ink-faint">
                      {list.length === 0 ? 'Fetch the model list for this provider.' : 'No models match.'}
                    </p>
                  ) : (
                    filtered.map((model) => (
                      <button
                        key={model.id}
                        type="button"
                        onClick={() => choose(model.id)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left transition-colors hover:bg-surface-muted"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-mono text-[11.5px]">{model.id}</span>
                          <span className="block truncate text-[10.5px] text-ink-faint">{model.name}</span>
                        </span>
                        {selectedModel === model.id ? <Check size={12} className="shrink-0" /> : null}
                      </button>
                    ))
                  )}
                </div>
                <div className="flex items-center justify-between border-t border-line px-2 py-1.5">
                  <button
                    type="button"
                    onClick={() => void loadModels(provider.id, true)}
                    className="flex items-center gap-1.5 rounded px-1.5 py-1 text-[10.5px] text-ink-faint transition-colors hover:text-ink"
                  >
                    <RefreshCw size={11} />
                    Refresh
                  </button>
                  {query.trim() && !exact ? (
                    <button
                      type="button"
                      onClick={() => choose(query.trim())}
                      className="rounded-md bg-inverse px-2 py-1 text-[10.5px] text-inverse-text"
                    >
                      Use {query.trim()}
                    </button>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
