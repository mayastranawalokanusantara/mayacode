import { useWorkspaceStore } from '../../stores/store';
import { Sidebar } from './sidebar';
import { SourceViewer } from '../viewer/source-viewer';
import { ChatPanel } from '../chat/chat-panel';

export function WorkspaceScreen(): React.JSX.Element {
  const viewerFile = useWorkspaceStore((state) => state.viewerFile);

  return (
    <div className="flex h-full min-h-0">
      <Sidebar />
      {viewerFile ? <SourceViewer /> : null}
      <ChatPanel mode={viewerFile ? 'rail' : 'center'} />
    </div>
  );
}
