type DiffLineKind = 'file' | 'hunk' | 'added' | 'removed' | 'context';

function lineKind(line: string): DiffLineKind {
  if (line.startsWith('+++') || line.startsWith('---')) {
    return 'file';
  }
  if (line.startsWith('@@')) {
    return 'hunk';
  }
  if (line.startsWith('+')) {
    return 'added';
  }
  if (line.startsWith('-')) {
    return 'removed';
  }
  return 'context';
}

const LINE_CLASS: Record<DiffLineKind, string> = {
  file: 'text-ink-faint',
  hunk: 'text-ink-muted bg-surface-muted/40',
  added: 'bg-[var(--diff-add-bg)] text-[var(--diff-add-text)]',
  removed: 'bg-[var(--diff-del-bg)] text-[var(--diff-del-text)]',
  context: 'text-ink-muted',
};

export function DiffView({ diff, className = '' }: { diff: string; className?: string }): React.JSX.Element {
  const lines = diff.split('\n');
  let added = 0;
  let removed = 0;
  for (const line of lines) {
    if (lineKind(line) === 'added') {
      added += 1;
    } else if (lineKind(line) === 'removed') {
      removed += 1;
    }
  }

  return (
    <div className={`overflow-hidden bg-[var(--code-bg)] ${className}`}>
      <div className="flex h-7 items-center gap-3 border-b border-line px-3 text-[10px] uppercase tracking-[0.06em]">
        <span className="text-ink-faint">diff</span>
        <span className="tabular-nums text-[var(--diff-add-text)]">+{added}</span>
        <span className="tabular-nums text-[var(--diff-del-text)]">-{removed}</span>
      </div>
      <div className="max-h-[380px] overflow-auto py-1 font-mono text-[11px] leading-[1.65]">
        {lines.map((line, index) => {
          const kind = lineKind(line);
          return (
            <div
              key={`${index}-${kind}`}
              data-diff-kind={kind}
              className={`whitespace-pre px-3 ${LINE_CLASS[kind]}`}
            >
              {line.length > 0 ? line : ' '}
            </div>
          );
        })}
      </div>
    </div>
  );
}
