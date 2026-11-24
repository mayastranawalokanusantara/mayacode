import { useEffect, useRef } from 'react';
import { ArrowUp, ImagePlus, Square, X } from 'lucide-react';
import type { ImageAttachment } from '@shared/contracts/chat.contract';
import { useWorkspaceStore } from '../../stores/store';
import { MAX_IMAGES, imageFilesFromClipboard, toImageAttachments } from '../../lib/images';
import { ModelPicker } from './model-picker';
import { ContextBar } from './context-bar';

type ComposerProps = {
  value: string;
  onChange: (value: string) => void;
  images: ImageAttachment[];
  onImagesChange: (images: ImageAttachment[]) => void;
  onSend: () => void;
};

export function Composer({
  value,
  onChange,
  images,
  onImagesChange,
  onSend,
}: ComposerProps): React.JSX.Element {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const streaming = useWorkspaceStore((state) => state.streaming);
  const selectedModel = useWorkspaceStore((state) => state.selectedModel);
  const stop = useWorkspaceStore((state) => state.stop);
  const pushNotice = useWorkspaceStore((state) => state.pushNotice);
  const running = Boolean(streaming.runId);
  const canSend = (value.trim().length > 0 || images.length > 0) && Boolean(selectedModel) && !running;

  useEffect(() => {
    const node = textareaRef.current;
    if (!node) {
      return;
    }
    node.style.height = 'auto';
    node.style.height = `${Math.min(node.scrollHeight, 200)}px`;
  }, [value]);

  function submit(): void {
    if (!canSend) {
      return;
    }
    onSend();
  }

  function handlePaste(event: React.ClipboardEvent<HTMLTextAreaElement>): void {
    const files = imageFilesFromClipboard(event.clipboardData.items);
    if (files.length === 0) {
      return;
    }
    event.preventDefault();
    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      pushNotice('info', `A message can include up to ${MAX_IMAGES} images`);
      return;
    }
    void toImageAttachments(files.slice(0, remaining))
      .then((added) => {
        onImagesChange([...images, ...added]);
        if (files.length > remaining) {
          pushNotice('info', `Only the first ${MAX_IMAGES} images were attached`);
        }
      })
      .catch((error: unknown) => {
        pushNotice('error', error instanceof Error ? error.message : 'Image paste failed');
      });
  }

  return (
    <div className="relative px-4 pb-3 pt-2">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-12 h-12 bg-[linear-gradient(to_top,var(--canvas),transparent)]"
      />
      <div className="relative mx-auto w-full max-w-[760px]">
        <ContextBar />
        <div className="rounded-xl border border-line bg-transparent transition-shadow focus-within:border-line-strong focus-within:shadow-[0_0_0_3px_var(--focus)]">
          {images.length > 0 ? (
            <div className="flex flex-wrap gap-2 px-3 pt-3">
              {images.map((image, index) => (
                <div key={image.id} className="relative">
                  <img
                    src={image.dataUrl}
                    alt={image.name}
                    className="h-14 w-14 rounded-md border border-line object-cover"
                  />
                  <button
                    type="button"
                    aria-label={`Remove image ${index + 1}`}
                    onClick={() => onImagesChange(images.filter((item) => item.id !== image.id))}
                    className="absolute -right-1.5 -top-1.5 grid h-4 w-4 place-items-center rounded-full border border-line bg-surface text-ink-muted transition-colors hover:text-danger"
                  >
                    <X size={9} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onPaste={handlePaste}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            rows={2}
            placeholder={selectedModel ? 'Ask about this project or paste an image' : 'Select a model to start'}
            aria-label="Prompt"
            className="max-h-[200px] min-h-[54px] w-full resize-none bg-transparent px-3 pt-2.5 text-[13px] leading-relaxed outline-none placeholder:text-ink-faint"
          />
          <div className="flex items-center justify-between gap-2 px-2 pb-2">
            <div className="flex items-center gap-1">
              <ModelPicker />
              <span className="flex items-center gap-1 text-[10px] text-ink-faint" aria-hidden="true">
                <ImagePlus size={11} />
                paste
              </span>
            </div>
            {running ? (
              <button
                type="button"
                onClick={() => void stop()}
                aria-label="Stop run"
                className="grid h-8 w-8 place-items-center rounded-md border border-line text-ink-muted transition-colors hover:border-[var(--danger)] hover:text-danger"
              >
                <Square size={11} />
              </button>
            ) : (
              <button
                type="button"
                onClick={submit}
                disabled={!canSend}
                aria-label="Send message"
                className="grid h-8 w-8 place-items-center rounded-md bg-inverse text-inverse-text transition-opacity hover:opacity-90 disabled:opacity-30"
              >
                <ArrowUp size={15} />
              </button>
            )}
          </div>
        </div>
        <p className="mt-1.5 text-center text-[10.5px] text-ink-faint">
          {selectedModel
            ? 'Enter to send · Shift + Enter for newline · Paste images'
            : 'Choose a model from the picker to send'}
        </p>
      </div>
    </div>
  );
}
