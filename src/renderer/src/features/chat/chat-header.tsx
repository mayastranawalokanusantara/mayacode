import { useState } from 'react';
import { useWorkspaceStore } from '../../stores/store';

type ChatHeaderProps = {
  sessionId: string;
  title: string;
  compact: boolean;
};

export function ChatHeader({ sessionId, title, compact }: ChatHeaderProps): React.JSX.Element {
  const renameSession = useWorkspaceStore((state) => state.renameSession);
  const providers = useWorkspaceStore((state) => state.providers);
  const selectedProviderId = useWorkspaceStore((state) => state.selectedProviderId);
  const selectedModel = useWorkspaceStore((state) => state.selectedModel);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const provider = providers.find((item) => item.id === selectedProviderId);

  async function commit(): Promise<void> {
    setEditing(false);
    if (draft.trim().length > 0 && draft.trim() !== title) {
      await renameSession(sessionId, draft.trim());
    }
  }

  return (
    <header className="flex h-11 shrink-0 items-center gap-3 border-b border-line bg-surface px-4">
      {editing ? (
        <input
          autoFocus
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void commit();
            }
            if (event.key === 'Escape') {
              setEditing(false);
              setDraft(title);
            }
          }}
          className="min-w-0 flex-1 rounded border border-line-strong bg-surface px-1.5 py-0.5 text-[12.5px] outline-none"
        />
      ) : (
        <button
          type="button"
          onDoubleClick={() => {
            setDraft(title);
            setEditing(true);
          }}
          title="Double click to rename"
          className="min-w-0 flex-1 truncate text-left text-[12.5px] font-medium"
        >
          {title}
        </button>
      )}
      {!compact ? (
        <span className="shrink-0 text-[11px] text-ink-faint">
          {provider?.name ?? 'No provider'}
          {selectedModel ? ` · ${selectedModel}` : ''}
        </span>
      ) : null}
    </header>
  );
}
