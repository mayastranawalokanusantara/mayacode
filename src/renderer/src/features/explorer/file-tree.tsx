import { ChevronRight, Folder, FolderOpen, Loader2 } from 'lucide-react';
import type { FileNode } from '@shared/contracts/project.contract';
import { useWorkspaceStore } from '../../stores/store';
import { FileIcon } from './file-icon';

type FileTreeProps = {
  path: string;
  depth: number;
};

export function FileTree({ path, depth }: FileTreeProps): React.JSX.Element {
  const nodes = useWorkspaceStore((state) => state.tree[path]);
  const expanded = useWorkspaceStore((state) => state.expanded);
  const loadingDirs = useWorkspaceStore((state) => state.loadingDirs);
  const openFilePath = useWorkspaceStore((state) => state.openFilePath);
  const toggleDirectory = useWorkspaceStore((state) => state.toggleDirectory);
  const openFile = useWorkspaceStore((state) => state.openFile);

  if (!nodes) {
    return (
      <div className="px-3 py-1.5 text-[11.5px] text-ink-faint">
        <Loader2 size={12} className="inline animate-spin-slow" />
      </div>
    );
  }

  if (nodes.length === 0) {
    return <p className="px-3 py-1 text-[11px] text-ink-faint">Empty</p>;
  }

  return (
    <div role={depth === 0 ? 'tree' : 'group'}>
      {nodes.map((node) => {
        const isOpen = Boolean(expanded[node.path]);
        const isActive = openFilePath === node.path;
        const padding = 8 + depth * 12;
        if (node.type === 'directory') {
          return (
            <div key={node.path}>
              <button
                type="button"
                role="treeitem"
                aria-expanded={isOpen}
                onClick={() => void toggleDirectory(node.path)}
                style={{ paddingLeft: padding }}
                className="flex h-[26px] w-full items-center gap-1.5 pr-2 text-left text-[12px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                <ChevronRight
                  size={12}
                  className={`shrink-0 text-ink-faint transition-transform ${isOpen ? 'rotate-90' : ''}`}
                />
                {isOpen ? (
                  <FolderOpen size={13} className="shrink-0 text-ink-muted" />
                ) : (
                  <Folder size={13} className="shrink-0 text-ink-muted" />
                )}
                <span className="truncate">{node.name}</span>
                {loadingDirs[node.path] ? <Loader2 size={11} className="ml-auto animate-spin-slow text-ink-faint" /> : null}
              </button>
              {isOpen ? <FileTree path={node.path} depth={depth + 1} /> : null}
            </div>
          );
        }
        return (
          <button
            key={node.path}
            type="button"
            role="treeitem"
            aria-selected={isActive}
            onClick={() => void openFile(node.path)}
            style={{ paddingLeft: padding + 18 }}
            className={`flex h-[26px] w-full items-center gap-1.5 pr-2 text-left text-[12px] transition-colors ${
              isActive
                ? 'bg-surface-muted text-ink'
                : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
            }`}
            title={node.path}
          >
            <FileIcon name={node.name} className="shrink-0 text-ink-faint" />
            <span className="truncate">{node.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export type { FileNode };
