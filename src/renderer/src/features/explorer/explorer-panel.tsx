import { RefreshCw } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/store';
import { FileTree } from './file-tree';

export function ExplorerPanel(): React.JSX.Element {
  const refreshExplorer = useWorkspaceStore((state) => state.refreshExplorer);

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-8 shrink-0 items-center justify-between pl-3 pr-1.5">
        <span className="text-[10.5px] uppercase tracking-[0.09em] text-ink-faint">Explorer</span>
        <button
          type="button"
          onClick={() => void refreshExplorer()}
          aria-label="Refresh explorer"
          className="grid h-6 w-6 place-items-center rounded text-ink-faint transition-colors hover:bg-surface-muted hover:text-ink"
        >
          <RefreshCw size={12} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-2">
        <FileTree path="" depth={0} />
      </div>
    </section>
  );
}
