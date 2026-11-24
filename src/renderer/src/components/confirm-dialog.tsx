type ConfirmDialogProps = {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps): React.JSX.Element {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-6 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        className="w-[420px] rounded-[14px] border border-line bg-surface p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
        <p className="mt-2 text-[12.5px] leading-relaxed text-ink-muted">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-8 rounded-md border border-line px-3 text-[12.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`h-8 rounded-md px-3 text-[12.5px] font-medium transition-colors ${
              destructive
                ? 'bg-[var(--danger)] text-white hover:opacity-90'
                : 'bg-inverse text-inverse-text hover:opacity-90'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
