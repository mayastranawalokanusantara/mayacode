import { useEffect, useRef } from 'react';
import { ArrowUp, Square } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/store';
import { ModelPicker } from './model-picker';

type ComposerProps = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
};

export function Composer({ value, onChange, onSend }: ComposerProps): React.JSX.Element {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const streaming = useWorkspaceStore((state) => state.streaming);
  const selectedModel = useWorkspaceStore((state) => state.selectedModel);
  const stop = useWorkspaceStore((state) => state.stop);
  const running = Boolean(streaming.runId);
  const canSend = value.trim().length > 0 && Boolean(selectedModel) && !running;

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

  return (
    <div className="relative px-4 pb-3 pt-2">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-12 h-12 bg-[linear-gradient(to_top,var(--canvas),transparent)]"
      />
      <div className="relative mx-auto w-full max-w-[760px]">
        <div className="rounded-xl border border-line bg-transparent transition-shadow focus-within:border-line-strong focus-within:shadow-[0_0_0_3px_var(--focus)]">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            rows={2}
            placeholder={selectedModel ? 'Ask about this project' : 'Select a model to start'}
            aria-label="Prompt"
            className="max-h-[200px] min-h-[54px] w-full resize-none bg-transparent px-3 pt-2.5 text-[13px] leading-relaxed outline-none placeholder:text-ink-faint"
          />
          <div className="flex items-center justify-between gap-2 px-2 pb-2">
            <ModelPicker />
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
          {selectedModel ? 'Enter to send · Shift + Enter for newline' : 'Choose a model from the picker to send'}
        </p>
      </div>
    </div>
  );
}
