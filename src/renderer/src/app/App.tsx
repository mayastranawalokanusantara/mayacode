import { useEffect, useState } from 'react';
import type { Project } from '@shared/contracts/project.contract';
import type { ResolvedTheme } from '@shared/contracts/common.contract';
import { TitleBar } from '../components/title-bar';
import { WelcomeScreen } from '../features/welcome/welcome-screen';

function initialTheme(): ResolvedTheme {
  const stored = window.localStorage.getItem('mayacode.theme');
  if (stored === 'light' || stored === 'dark') {
    return stored;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function App(): React.JSX.Element {
  const [theme, setTheme] = useState<ResolvedTheme>(initialTheme);
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.dataset['theme'] = theme;
    window.localStorage.setItem('mayacode.theme', theme);
  }, [theme]);

  async function openProject(): Promise<void> {
    setError(null);
    try {
      const result = await window.mayacode.project.openDialog();
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      if (result.data) {
        setProject(result.data);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to open the project');
    }
  }

  return (
    <div className="flex h-full flex-col bg-canvas text-ink">
      <TitleBar projectName={project?.name} theme={theme} onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} />
      <main className="min-h-0 flex-1">
        {project ? (
          <div className="grid h-full place-items-center text-[13px] text-ink-muted">
            Workspace for {project.name} is being prepared.
          </div>
        ) : (
          <WelcomeScreen error={error} onOpenProject={openProject} />
        )}
      </main>
    </div>
  );
}
