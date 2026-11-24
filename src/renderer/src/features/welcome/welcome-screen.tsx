import { FolderOpen } from 'lucide-react';
import lotus from '../../assets/lotus.png';

type WelcomeScreenProps = {
  error: string | null;
  onOpenProject: () => void;
};

export function WelcomeScreen({ error, onOpenProject }: WelcomeScreenProps): React.JSX.Element {
  return (
    <div className="flex h-full items-center justify-center px-8">
      <div className="w-full max-w-[560px]">
        <img
          src={lotus}
          alt=""
          aria-hidden="true"
          className="mb-7 h-10 w-10 opacity-80 dark:[filter:invert(1)]"
        />
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.03em]">Open a project to begin</h1>
        <p className="mt-3 max-w-[440px] text-[13.5px] leading-relaxed text-ink-muted">
          Mayacode reads your local files, keeps conversation history on this machine, and connects to the
          provider you choose with your own key.
        </p>

        <div className="mt-8 flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenProject}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-inverse px-4 text-[13px] font-medium text-inverse-text transition-colors hover:opacity-90"
          >
            <FolderOpen size={15} />
            Open project
          </button>
          <span className="text-[12px] text-ink-faint">Ctrl + O</span>
        </div>

        {error ? (
          <p className="mt-5 rounded-md border border-line bg-surface-muted px-3 py-2 text-[12px] text-danger">
            {error}
          </p>
        ) : null}

        <div className="mt-12 border-t border-line pt-4 text-[11px] uppercase tracking-[0.08em] text-ink-faint">
          Local first. Bring your own key.
        </div>
      </div>
    </div>
  );
}
