import { useEffect, useRef, useState } from 'react';
import { ArrowUp, FileText, ImagePlus, Paperclip, Square, X } from 'lucide-react';
import type { FileAttachment } from '@shared/contracts/chat.contract';
import { MAX_ATTACHMENTS } from '@shared/lib/file-kind';
import { useWorkspaceStore } from '../../stores/store';
import { BridgeError, errorMessage } from '../../lib/bridge';
import { formatBytes } from '../../lib/format';
import { filesFromClipboard, stageFiles, validateFiles } from '../../lib/attachments';
import { ModelPicker } from './model-picker';
import { ContextBar } from './context-bar';

type ComposerProps = {
  value: string;
  onChange: (value: string) => void;
  attachments: FileAttachment[];
  onAttachmentsChange: (attachments: FileAttachment[]) => void;
  onSend: () => void;
};

export function Composer({
  value,
  onChange,
  attachments,
  onAttachmentsChange,
  onSend,
}: ComposerProps): React.JSX.Element {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streaming = useWorkspaceStore((state) => state.streaming);
  const selectedModel = useWorkspaceStore((state) => state.selectedModel);
  const workspace = useWorkspaceStore((state) => state.platformCatalog?.workspace);
  const stop = useWorkspaceStore((state) => state.stop);
  const pushNotice = useWorkspaceStore((state) => state.pushNotice);
  const openSkills = useWorkspaceStore((state) => state.openSkills);
  const [dragActive, setDragActive] = useState(false);
  const [staging, setStaging] = useState(false);
  const running = Boolean(streaming.runId);
  const canSend =
    (value.trim().length > 0 || attachments.length > 0) && Boolean(selectedModel) && !running && !staging;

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

  async function addFiles(files: File[]): Promise<void> {
    if (files.length === 0) {
      return;
    }
    const remaining = MAX_ATTACHMENTS - attachments.length;
    if (remaining <= 0) {
      pushNotice('info', `A message can include up to ${MAX_ATTACHMENTS} files`);
      return;
    }
    const selected = files.slice(0, remaining);
    const hasDocument = selected.some((file) => !file.type.startsWith('image/'));
    if (hasDocument && !workspace?.active) {
      pushNotice('info', 'Document attachments need the Document and Media Workspace premium feature');
      openSkills();
      return;
    }
    setStaging(true);
    try {
      validateFiles(selected, attachments.reduce((total, attachment) => total + attachment.size, 0));
      const staged = await stageFiles(selected);
      onAttachmentsChange([...attachments, ...staged]);
      if (files.length > remaining) {
        pushNotice('info', `Only the first ${remaining} files were attached`);
      }
    } catch (error) {
      if (error instanceof BridgeError && error.code === 'PREMIUM_REQUIRED') {
        pushNotice('info', error.message);
        openSkills();
      } else {
        pushNotice('error', errorMessage(error));
      }
    } finally {
      setStaging(false);
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLTextAreaElement>): void {
    const files = filesFromClipboard(event.clipboardData.items);
    if (files.length === 0) {
      return;
    }
    event.preventDefault();
    void addFiles(files);
  }

  const imageAttachments = attachments.filter((attachment) => attachment.kind === 'image' && attachment.dataUrl);

  return (
    <div className="relative px-4 pb-3 pt-2">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-12 h-12 bg-[linear-gradient(to_top,var(--canvas),transparent)]"
      />
      <div className="relative mx-auto w-full max-w-[760px]">
        <ContextBar />
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragActive(false);
            void addFiles(Array.from(event.dataTransfer.files));
          }}
          className={`rounded-xl border bg-transparent transition-shadow focus-within:border-line-strong focus-within:shadow-[0_0_0_3px_var(--focus)] ${
            dragActive ? 'border-line-strong shadow-[0_0_0_3px_var(--focus)]' : 'border-line'
          }`}
        >
          {attachments.length > 0 ? (
            <div className="flex flex-wrap gap-2 px-3 pt-3">
              {attachments.map((attachment, index) => {
                const imageIndex = imageAttachments.findIndex((image) => image.id === attachment.id);
                const label =
                  attachment.kind === 'image'
                    ? `Remove image ${imageIndex >= 0 ? imageIndex + 1 : index + 1}`
                    : `Remove attachment ${index + 1}`;
                return attachment.kind === 'image' && attachment.dataUrl ? (
                  <div key={attachment.id} className="relative">
                    <img
                      src={attachment.dataUrl}
                      alt={attachment.name}
                      className="h-14 w-14 rounded-md border border-line object-cover"
                    />
                    <button
                      type="button"
                      aria-label={label}
                      onClick={() => onAttachmentsChange(attachments.filter((item) => item.id !== attachment.id))}
                      className="absolute -right-1.5 -top-1.5 grid h-4 w-4 place-items-center rounded-full border border-line bg-surface text-ink-muted transition-colors hover:text-danger"
                    >
                      <X size={9} />
                    </button>
                  </div>
                ) : (
                  <div
                    key={attachment.id}
                    className="flex max-w-[240px] items-center gap-2 rounded-lg border border-line bg-surface px-2 py-1.5"
                  >
                    <FileText size={13} className="shrink-0 text-ink-faint" />
                    <div className="min-w-0">
                      <p className="truncate text-[10.5px] font-medium">{attachment.name}</p>
                      <p className="text-[9.5px] text-ink-faint">
                        {attachment.kind} · {formatBytes(attachment.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={label}
                      onClick={() => onAttachmentsChange(attachments.filter((item) => item.id !== attachment.id))}
                      className="ml-1 shrink-0 text-ink-faint transition-colors hover:text-danger"
                    >
                      <X size={11} />
                    </button>
                  </div>
                );
              })}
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
            placeholder={
              selectedModel
                ? 'Ask about this project, paste a screenshot, or drop a file'
                : 'Select a model to start'
            }
            aria-label="Prompt"
            className="max-h-[200px] min-h-[54px] w-full resize-none bg-transparent px-3 pt-2.5 text-[13px] leading-relaxed outline-none placeholder:text-ink-faint"
          />
          <div className="flex items-center justify-between gap-2 px-2 pb-2">
            <div className="flex items-center gap-1">
              <ModelPicker />
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(event) => {
                  void addFiles(Array.from(event.target.files ?? []));
                  event.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach files"
                className="grid h-7 w-7 place-items-center rounded-md text-ink-faint transition-colors hover:bg-surface-muted hover:text-ink"
              >
                {staging ? (
                  <span className="h-3 w-3 animate-spin-slow rounded-full border border-line-strong border-t-ink" />
                ) : (
                  <Paperclip size={13} />
                )}
              </button>
              <span className="flex items-center gap-1 text-[10px] text-ink-faint" aria-hidden="true">
                <ImagePlus size={11} />
                paste or drop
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
            ? 'Enter to send · Shift + Enter for newline · Drop files'
            : 'Choose a model from the picker to send'}
        </p>
      </div>
    </div>
  );
}
