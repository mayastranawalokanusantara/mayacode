import { useWorkspaceStore } from '../../stores/store';
import { Sidebar } from './sidebar';
import { ViewerPane } from '../viewer/viewer-pane';
import { ChatPanel } from '../chat/chat-panel';
import { RailResizer } from './rail-resizer';
import { useChatRailWidth } from './use-chat-rail-width';

export function WorkspaceScreen(): React.JSX.Element {
  const viewerTarget = useWorkspaceStore((state) => state.viewerTarget);
  const rail = useChatRailWidth();

  return (
    <div className="flex h-full min-h-0">
      <Sidebar />
      {viewerTarget ? (
        <>
          <ViewerPane />
          <RailResizer
            width={rail.width}
            min={rail.min}
            max={rail.max}
            onResize={rail.update}
            onCommit={rail.commit}
          />
          <ChatPanel mode="rail" railWidth={rail.width} />
        </>
      ) : (
        <ChatPanel mode="center" />
      )}
    </div>
  );
}
