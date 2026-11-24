import { useState } from 'react';
import { MessageSquare, Pencil, Plus, Trash2 } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/store';
import { relativeTime } from '../../lib/format';
import { ConfirmDialog } from '../../components/confirm-dialog';

export function SessionList(): React.JSX.Element {
  const sessions = useWorkspaceStore((state) => state.sessions);
  const activeSessionId = useWorkspaceStore((state) => state.activeSessionId);
  const selectSession = useWorkspaceStore((state) => state.selectSession);
  const createSession = useWorkspaceStore((state) => state.createSession);
  const renameSession = useWorkspaceStore((state) => state.renameSession);
  const deleteSession = useWorkspaceStore((state) => state.deleteSession);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  function startEditing(id: string, title: string): void {
    setEditingId(id);
    setDraft(title);
  }

  async function commitEditing(): Promise<void> {
    if (editingId && draft.trim().length > 0) {
      await renameSession(editingId, draft);
    }
    setEditingId(null);
  }

  return (
    <section className="flex max-h-[248px] min-h-[120px] shrink-0 flex-col border-t border-line">
      <div className="flex h-8 shrink-0 items-center justify-between pl-3 pr-1.5">
        <span className="text-[10.5px] uppercase tracking-[0.09em] text-ink-faint">Chats</span>
        <button
          type="button"
          onClick={() => void createSession()}
          aria-label="New chat"
          className="grid h-6 w-6 place-items-center rounded text-ink-faint transition-colors hover:bg-surface-muted hover:text-ink"
        >
          <Plus size={13} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-2">
        {sessions.length === 0 ? (
          <p className="px-3 py-2 text-[11.5px] text-ink-faint">No chats yet.</p>
        ) : (
          sessions.map((session) => (
            <div
              key={session.id}
              className={`group flex h-[34px] items-center gap-2 pl-3 pr-1.5 transition-colors ${
                session.id === activeSessionId ? 'bg-surface-muted' : 'hover:bg-surface-muted'
              }`}
            >
              <MessageSquare size={12} className="shrink-0 text-ink-faint" />
              {editingId === session.id ? (
                <input
                  autoFocus
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={() => void commitEditing()}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void commitEditing();
                    }
                    if (event.key === 'Escape') {
                      setEditingId(null);
                    }
                  }}
                  className="min-w-0 flex-1 rounded border border-line-strong bg-surface px-1.5 py-0.5 text-[12px] outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => void selectSession(session.id)}
                  onDoubleClick={() => startEditing(session.id, session.title)}
                  className="min-w-0 flex-1 truncate text-left text-[12px]"
                  title={session.title}
                >
                  {session.title}
                </button>
              )}
              <span className="shrink-0 text-[10.5px] text-ink-faint group-hover:hidden">
                {relativeTime(session.updatedAt)}
              </span>
              <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
                <button
                  type="button"
                  onClick={() => startEditing(session.id, session.title)}
                  aria-label="Rename chat"
                  className="grid h-5 w-5 place-items-center rounded text-ink-faint hover:text-ink"
                >
                  <Pencil size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(session.id)}
                  aria-label="Delete chat"
                  className="grid h-5 w-5 place-items-center rounded text-ink-faint hover:text-danger"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {deleteTarget ? (
        <ConfirmDialog
          title="Delete chat"
          message="This removes the conversation and its messages from this machine."
          confirmLabel="Delete"
          destructive
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            const target = deleteTarget;
            setDeleteTarget(null);
            void deleteSession(target);
          }}
        />
      ) : null}
    </section>
  );
}
