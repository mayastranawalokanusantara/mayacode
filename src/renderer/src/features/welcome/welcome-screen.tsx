import { FolderOpen, KeyRound } from 'lucide-react';
import lotus from '../../assets/lotus.png';
import { useWorkspaceStore } from '../../stores/store';
import { relativeTime } from '../../lib/format';

export function WelcomeScreen(): React.JSX.Element {
  const projects = useWorkspaceStore((state) => state.projects);
  const providers = useWorkspaceStore((state) => state.providers);
  const bootError = useWorkspaceStore((state) => state.bootError);
  const openProjectDialog = useWorkspaceStore((state) => state.openProjectDialog);
  const switchProject = useWorkspaceStore((state) => state.switchProject);
  const openSettings = useWorkspaceStore((state) => state.openSettings);
  const hasKey = providers.some((provider) => provider.hasKey);

  return (
    <div className="flex h-full items-center justify-center overflow-y-auto px-8 py-10">
      <div className="w-full max-w-[600px]">
        <img src={lotus} alt="" aria-hidden="true" className="mb-7 h-10 w-10 opacity-90 dark:[filter:invert(1)]" />
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.03em]">Open a project to begin</h1>
        <p className="mt-3 max-w-[460px] text-[13.5px] leading-relaxed text-ink-muted">
          Mayacode reads your local files, keeps conversation history on this machine, and connects to the provider
          you choose with your own key.
        </p>

        <div className="mt-8 flex items-center gap-3">
          <button
            type="button"
            onClick={() => void openProjectDialog()}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-inverse px-4 text-[13px] font-medium text-inverse-text transition-opacity hover:opacity-90"
          >
            <FolderOpen size={15} />
            Open project
          </button>
          <span className="text-[12px] text-ink-faint">Ctrl + O</span>
        </div>

        {!hasKey ? (
          <button
            type="button"
            onClick={() => openSettings('providers')}
            className="mt-5 flex w-full items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5 text-left text-[12px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            <KeyRound size={14} />
            No provider key yet. Add one to start chatting.
          </button>
        ) : null}

        {bootError ? (
          <p className="mt-4 rounded-md border border-line bg-surface-muted px-3 py-2 text-[12px] text-danger">{bootError}</p>
        ) : null}

        {projects.length > 0 ? (
          <section className="mt-10">
            <p className="mb-2 text-[11px] uppercase tracking-[0.08em] text-ink-faint">Recent projects</p>
            <div className="overflow-hidden rounded-lg border border-line">
              {projects.slice(0, 5).map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => void switchProject(project.id)}
                  className="flex w-full items-center justify-between gap-4 border-b border-line bg-surface px-3 py-2.5 text-left last:border-b-0 transition-colors hover:bg-surface-muted"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px] font-medium">{project.name}</span>
                    <span className="block truncate text-[11.5px] text-ink-faint">{project.path}</span>
                  </span>
                  <span className="shrink-0 text-[11px] text-ink-faint">{relativeTime(project.lastOpenedAt)}</span>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <div className="mt-10 border-t border-line pt-4 text-[11px] uppercase tracking-[0.08em] text-ink-faint">
          Local first. Bring your own key.
        </div>
      </div>
    </div>
  );
}
