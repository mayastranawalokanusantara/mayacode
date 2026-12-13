import { useState } from 'react';
import { MessageSquarePlus } from 'lucide-react';
import type { FileAttachment } from '@shared/contracts/chat.contract';
import { useWorkspaceStore } from '../../stores/store';
import { MessageList } from './message-list';
import { Composer } from './composer';
import { ChatHeader } from './chat-header';
import { PlanBlock } from './plan-block';

export function ChatPanel({ mode }: { mode: 'center' | 'rail' }): React.JSX.Element {
  const activeSessionId = useWorkspaceStore((state) => state.activeSessionId);
  const session = useWorkspaceStore((state) => state.sessions.find((item) => item.id === state.activeSessionId));
  const createSession = useWorkspaceStore((state) => state.createSession);
  const plan = useWorkspaceStore((state) => state.plan);
  const running = useWorkspaceStore((state) => Boolean(state.streaming.runId));
  const send = useWorkspaceStore((state) => state.send);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [attachments, setAttachments] = useState<Record<string, FileAttachment[]>>({});
  const draft = activeSessionId ? drafts[activeSessionId] ?? '' : '';
  const pendingAttachments: FileAttachment[] = activeSessionId ? attachments[activeSessionId] ?? [] : [];

  const containerClass =
    mode === 'rail'
      ? 'flex h-full w-[440px] shrink-0 flex-col border-l border-line bg-canvas'
      : 'flex h-full min-w-0 flex-1 flex-col bg-canvas';

  function setDraft(value: string): void {
    if (!activeSessionId) {
      return;
    }
    setDrafts((current) => ({ ...current, [activeSessionId]: value }));
  }

  function setPendingAttachments(next: FileAttachment[]): void {
    if (!activeSessionId) {
      return;
    }
    setAttachments((current) => ({ ...current, [activeSessionId]: next }));
  }

  function submit(): void {
    const text = draft.trim();
    const pending = pendingAttachments;
    if ((!text && pending.length === 0) || !activeSessionId) {
      return;
    }
    setDraft('');
    setPendingAttachments([]);
    void send(text, pending);
  }

  if (!activeSessionId || !session) {
    return (
      <section className={containerClass}>
        <div className="grid h-full place-items-center">
          <div className="text-center">
            <p className="text-[13px] text-ink-muted">No chat selected.</p>
            <button
              type="button"
              onClick={() => void createSession()}
              className="mt-3 inline-flex h-8 items-center gap-2 rounded-md border border-line bg-surface px-3 text-[12px] transition-colors hover:bg-surface-muted"
            >
              <MessageSquarePlus size={13} />
              New chat
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={containerClass}>
      <ChatHeader sessionId={session.id} title={session.title} compact={mode === 'rail'} />
      {plan ? <PlanBlock plan={plan} running={running} /> : null}
      <div
        data-testid="chat-timeline"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]"
      >
        <MessageList onSuggestion={setDraft} />
      </div>
      <Composer
        value={draft}
        onChange={setDraft}
        attachments={pendingAttachments}
        onAttachmentsChange={setPendingAttachments}
        onSend={submit}
      />
    </section>
  );
}
