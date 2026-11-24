import type { ResolvedTheme } from '@shared/contracts/common.contract';
import { Moon, Settings, Sun } from 'lucide-react';
import { WindowControls } from './window-controls';

type TitleBarProps = {
  projectName?: string | null;
  theme: ResolvedTheme;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
};

export function TitleBar({ projectName, theme, onToggleTheme, onOpenSettings }: TitleBarProps): React.JSX.Element {
  return (
    <header className="titlebar-drag flex h-11 shrink-0 items-center justify-between border-b border-line bg-surface pl-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-5 w-5 place-items-center rounded-[5px] bg-inverse">
          <span className="block h-1.5 w-1.5 rounded-[1px] bg-inverse-text" />
        </span>
        <span className="text-[12.5px] font-medium tracking-[-0.01em]">Mayacode</span>
        {projectName ? <span className="truncate text-[12px] text-ink-faint">/ {projectName}</span> : null}
      </div>

      <div className="titlebar-no-drag flex h-full items-center">
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="grid h-8 w-9 place-items-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
        >
          <Settings size={15} />
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="grid h-8 w-9 place-items-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
        <WindowControls />
      </div>
    </header>
  );
}
