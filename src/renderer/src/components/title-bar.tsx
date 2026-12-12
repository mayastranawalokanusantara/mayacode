import type { ResolvedTheme } from '@shared/contracts/common.contract';
import { Boxes, Moon, Settings, Sun } from 'lucide-react';
import { WindowControls } from './window-controls';
import { Logo } from './logo';

type TitleBarProps = {
  projectName?: string | null;
  theme: ResolvedTheme;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenSkills: () => void;
  skillsActive: boolean;
};

export function TitleBar({ projectName, theme, onToggleTheme, onOpenSettings, onOpenSkills, skillsActive }: TitleBarProps): React.JSX.Element {
  return (
    <header className="titlebar-drag flex h-11 shrink-0 items-center justify-between border-b border-line bg-surface pl-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <Logo size={20} />
        <span className="text-[12.5px] font-medium tracking-[-0.01em]">Mayacode</span>
        {projectName ? <span className="truncate text-[12px] text-ink-faint">/ {projectName}</span> : null}
      </div>

      <div className="titlebar-no-drag flex h-full items-center">
        <button
          type="button"
          onClick={onOpenSkills}
          aria-label="Open skills"
          className={`grid h-8 w-9 place-items-center rounded-md transition-colors ${
            skillsActive ? 'bg-surface-muted text-ink' : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
          }`}
        >
          <Boxes size={15} />
        </button>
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
