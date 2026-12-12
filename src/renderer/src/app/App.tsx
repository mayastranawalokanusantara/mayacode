import { useEffect } from 'react';
import { TitleBar } from '../components/title-bar';
import { Toasts } from '../components/toasts';
import { WelcomeScreen } from '../features/welcome/welcome-screen';
import { WorkspaceScreen } from '../features/workspace/workspace-screen';
import { SettingsModal } from '../features/settings/settings-modal';
import { SkillsScreen } from '../features/skills/skills-screen';
import { ApprovalDialog } from '../features/approvals/approval-dialog';
import { useWorkspaceStore } from '../stores/store';
import { useBootstrap } from './use-bootstrap';

export function App(): React.JSX.Element {
  useBootstrap();
  const initialized = useWorkspaceStore((state) => state.initialized);
  const project = useWorkspaceStore((state) => state.project);
  const theme = useWorkspaceStore((state) => state.theme);
  const settingsOpen = useWorkspaceStore((state) => state.settingsOpen);
  const skillsOpen = useWorkspaceStore((state) => state.skillsOpen);
  const openSkills = useWorkspaceStore((state) => state.openSkills);
  const platformSync = useWorkspaceStore((state) => state.platformSync);
  const approval = useWorkspaceStore((state) => state.approval);
  const openSettings = useWorkspaceStore((state) => state.openSettings);
  const closeSettings = useWorkspaceStore((state) => state.closeSettings);
  const setTheme = useWorkspaceStore((state) => state.setTheme);
  const openProjectDialog = useWorkspaceStore((state) => state.openProjectDialog);
  const closeFile = useWorkspaceStore((state) => state.closeFile);

  useEffect(() => {
    const onFocus = (): void => {
      void platformSync();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [platformSync]);

  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'o') {
        event.preventDefault();
        void openProjectDialog();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key === ',') {
        event.preventDefault();
        openSettings();
        return;
      }
      if (event.key === 'Escape') {
        if (useWorkspaceStore.getState().settingsOpen) {
          closeSettings();
        } else if (useWorkspaceStore.getState().approval) {
          void useWorkspaceStore.getState().respondApproval(false);
        } else if (useWorkspaceStore.getState().openFilePath) {
          closeFile();
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [openProjectDialog, openSettings, closeSettings, closeFile]);

  return (
    <div className="flex h-full flex-col bg-canvas text-ink">
      <TitleBar
        projectName={project?.name ?? null}
        theme={theme}
        onToggleTheme={() => void setTheme(theme === 'dark' ? 'light' : 'dark')}
        onOpenSettings={() => openSettings()}
        onOpenSkills={openSkills}
        skillsActive={skillsOpen}
      />
      <main className="min-h-0 flex-1">
        {skillsOpen ? (
          <SkillsScreen />
        ) : !initialized ? (
          <div className="grid h-full place-items-center text-[12.5px] text-ink-faint">Loading workspace</div>
        ) : project ? (
          <WorkspaceScreen />
        ) : (
          <WelcomeScreen />
        )}
      </main>
      {settingsOpen ? <SettingsModal /> : null}
      {approval ? <ApprovalDialog request={approval} /> : null}
      <Toasts />
    </div>
  );
}
