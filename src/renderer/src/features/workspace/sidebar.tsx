import { useState } from 'react';
import { Boxes, ChevronDown, FolderOpen, ShieldCheck, ShieldAlert } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/store';
import { ExplorerPanel } from '../explorer/explorer-panel';
import { SessionList } from '../sessions/session-list';

export function Sidebar(): React.JSX.Element {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const project = useWorkspaceStore((state) => state.project);
  const projects = useWorkspaceStore((state) => state.projects);
  const agenticway = useWorkspaceStore((state) => state.agenticway);
  const switchProject = useWorkspaceStore((state) => state.switchProject);
  const openProjectDialog = useWorkspaceStore((state) => state.openProjectDialog);
  const openSettings = useWorkspaceStore((state) => state.openSettings);
  const openSkills = useWorkspaceStore((state) => state.openSkills);

  return (
    <aside className="flex w-[264px] shrink-0 flex-col border-r border-line bg-surface">
      <div className="relative h-11 shrink-0 border-b border-line">
        <button
          type="button"
          onClick={() => setSwitcherOpen((open) => !open)}
          aria-haspopup="menu"
          aria-expanded={switcherOpen}
          className="flex h-full w-full items-center justify-between gap-2 px-3 text-left transition-colors hover:bg-surface-muted"
        >
          <span className="min-w-0">
            <span className="block truncate text-[12.5px] font-medium">{project?.name ?? 'No project'}</span>
            <span className="block truncate text-[10.5px] text-ink-faint">{project?.path ?? ''}</span>
          </span>
          <ChevronDown size={13} className="shrink-0 text-ink-faint" />
        </button>

        {switcherOpen ? (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setSwitcherOpen(false)} />
            <div
              role="menu"
              className="absolute left-2 right-2 top-[calc(100%+4px)] z-20 overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-[0_16px_40px_rgba(0,0,0,0.2)]"
            >
              {projects.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSwitcherOpen(false);
                    void switchProject(item.id);
                  }}
                  className={`flex w-full flex-col px-3 py-1.5 text-left transition-colors hover:bg-surface-muted ${
                    item.id === project?.id ? 'bg-surface-muted' : ''
                  }`}
                >
                  <span className="truncate text-[12px]">{item.name}</span>
                  <span className="truncate text-[10.5px] text-ink-faint">{item.path}</span>
                </button>
              ))}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSwitcherOpen(false);
                  void openProjectDialog();
                }}
                className="mt-1 flex w-full items-center gap-2 border-t border-line px-3 py-2 text-[12px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                <FolderOpen size={13} />
                Open another project
              </button>
            </div>
          </>
        ) : null}
      </div>

      <ExplorerPanel />
      <SessionList />

      <button
        type="button"
        onClick={openSkills}
        className="flex h-9 shrink-0 items-center gap-2 border-t border-line px-3 text-[11.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
      >
        <Boxes size={13} />
        <span className="truncate">Skills</span>
        <span className="ml-auto text-[10.5px] text-ink-faint">{agenticway ? agenticway.premiumSkillCount + agenticway.lockedSkillCount : 0} premium</span>
      </button>

      <button
        type="button"
        onClick={() => openSettings('rules')}
        className="flex h-9 shrink-0 items-center gap-2 border-t border-line px-3 text-[11.5px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
      >
        {agenticway?.installed ? (
          <ShieldCheck size={13} className="text-[var(--success)]" />
        ) : (
          <ShieldAlert size={13} className="text-ink-faint" />
        )}
        <span className="truncate">{agenticway?.installed ? 'Rules active' : 'Rules not installed'}</span>
        <span className="ml-auto text-[10.5px] text-ink-faint">{agenticway?.skillCount ?? 0} skills</span>
      </button>
    </aside>
  );
}
