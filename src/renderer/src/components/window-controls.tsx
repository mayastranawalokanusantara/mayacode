import { Minus, Square, X } from 'lucide-react';

type WindowAction = 'minimize' | 'maximize' | 'close';

function act(action: WindowAction): void {
  void window.mayacode.system.windowAction(action);
}

export function WindowControls(): React.JSX.Element {
  return (
    <div className="flex h-full items-stretch">
      <button
        type="button"
        onClick={() => act('minimize')}
        aria-label="Minimize window"
        className="grid w-10 place-items-center text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
      >
        <Minus size={14} />
      </button>
      <button
        type="button"
        onClick={() => act('maximize')}
        aria-label="Maximize or restore window"
        className="grid w-10 place-items-center text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
      >
        <Square size={11} />
      </button>
      <button
        type="button"
        onClick={() => act('close')}
        aria-label="Close window"
        className="grid w-10 place-items-center text-ink-muted transition-colors hover:bg-[var(--danger)] hover:text-white"
      >
        <X size={15} />
      </button>
    </div>
  );
}
