import { useState } from 'react';
import { MessageSquarePlus } from 'lucide-react';
import type { ImageAttachment } from '@shared/contracts/chat.contract';
import { useWorkspaceStore } from '../../stores/store';
import { MessageList } from './message-list';
import { Composer } from './composer';
import { ChatHeader } from './chat-header';

export function ChatPanel({ mode }: { mode: 'center' | 'rail' }): React.JSX.Element {
  const activeSessionId = useWorkspaceStore((state) => state.activeSessionId);
  const session = useWorkspaceStore((state) => state.sessions.find((item) => item.id === state.activeSessionId));
  const createSession = useWorkspaceStore((state) => state.createSession);
  const send = useWorkspaceStore((state) => state.send);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [attachments, setAttachments] = useState<Record<string, ImageAttachment[]>>({});
  const draft = activeSessionId ? drafts[activeSessionId] ?? '' : '';
  const images: ImageAttachment[] = activeSessionId ? attachments[activeSessionId] ?? [] : [];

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

  function setImages(next: ImageAttachment[]): void {
    if (!activeSessionId) {
      return;
    }
    setAttachments((current) => ({ ...current, [activeSessionId]: next }));
  }

  function submit(): void {
    const text = draft.trim();
    const pendingImages = images;
    if ((!text && pendingImages.length === 0) || !activeSessionId) {
      return;
    }
    setDraft('');
    setImages([]);
    void send(text, pendingImages);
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
      <div className="min-h-0 flex-1 overflow-y-auto">
        <MessageList onSuggestion={setDraft} />
      </div>
      <Composer
        value={draft}
        onChange={setDraft}
        images={images}
        onImagesChange={setImages}
        onSend={submit}
      />
    </section>
  );
}
