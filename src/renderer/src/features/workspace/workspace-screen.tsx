import { useWorkspaceStore } from '../../stores/store';
import { Sidebar } from './sidebar';
import { ViewerPane } from '../viewer/viewer-pane';
import { ChatPanel } from '../chat/chat-panel';

export function WorkspaceScreen(): React.JSX.Element {
  const viewerTarget = useWorkspaceStore((state) => state.viewerTarget);

  return (
    <div className="flex h-full min-h-0">
      <Sidebar />
      {viewerTarget ? <ViewerPane /> : null}
      <ChatPanel mode={viewerTarget ? 'rail' : 'center'} />
    </div>
  );
}
