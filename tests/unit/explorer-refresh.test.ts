import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FileNode } from '@shared/contracts/project.contract';
import { createFileActions, EXPLORER_REFRESH_DELAY_MS } from '../../src/renderer/src/stores/actions/files';

type ExplorerState = {
  project: { id: string; name: string; path: string; createdAt: string; lastOpenedAt: string } | null;
  tree: Record<string, FileNode[]>;
  expanded: Record<string, boolean>;
  loadingDirs: Record<string, boolean>;
  openFilePath: string | null;
  viewerTarget: null;
  loadingFile: boolean;
  platformCatalog: null;
  notices: Array<{ kind: string; message: string }>;
};

const PROJECT = {
  id: 'project-1',
  name: 'Demo',
  path: '/tmp/demo',
  createdAt: '2026-12-18T00:00:00.000Z',
  lastOpenedAt: '2026-12-18T00:00:00.000Z',
};

function node(path: string, type: FileNode['type'] = 'file'): FileNode {
  const name = path.split('/').pop() ?? path;
  return { name, path, type, ...(type === 'file' ? { size: 12 } : { hasChildren: true }) };
}

function stubFilesBridge(list: ReturnType<typeof vi.fn>) {
  vi.stubGlobal('window', {
    mayacode: {
      files: {
        list,
        read: vi.fn(),
        asset: vi.fn(),
      },
    },
    setTimeout: (callback: () => void, delay?: number) => setTimeout(callback, delay),
    clearTimeout: (id: unknown) => clearTimeout(id as NodeJS.Timeout),
  });
}

function createHarness(initial: Partial<ExplorerState> = {}) {
  let state: ExplorerState = {
    project: PROJECT,
    tree: {},
    expanded: {},
    loadingDirs: {},
    openFilePath: null,
    viewerTarget: null,
    loadingFile: false,
    platformCatalog: null,
    notices: [],
    ...initial,
  };
  const pushNotice = vi.fn((kind: string, message: string) => {
    state = { ...state, notices: [...state.notices, { kind, message }] };
  });
  let actions: ReturnType<typeof createFileActions>;
  const set = (
    partial: Partial<ExplorerState> | ((current: ExplorerState) => Partial<ExplorerState>),
  ): void => {
    const next = typeof partial === 'function' ? partial(state) : partial;
    state = { ...state, ...next };
  };
  const get = () => ({ ...state, ...actions, pushNotice });
  actions = createFileActions(set as never, get as never);
  return {
    actions,
    state: () => state,
    setState: (partial: Partial<ExplorerState>) => {
      state = { ...state, ...partial };
    },
    pushNotice,
  };
}

async function flushMicrotasks(): Promise<void> {
  for (let index = 0; index < 8; index += 1) {
    await Promise.resolve();
  }
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('explorer refresh scheduling', () => {
  it('refreshes once two seconds after the last project file change and preserves expanded folders', async () => {
    const list = vi.fn(async (projectId: string, relativePath: string) => {
      expect(projectId).toBe(PROJECT.id);
      if (relativePath === '') {
        return { ok: true as const, data: [node('src', 'directory'), node('README.md')] };
      }
      if (relativePath === 'src') {
        return { ok: true as const, data: [node('src/index.ts'), node('src/new-file.ts')] };
      }
      if (relativePath === 'docs') {
        return { ok: true as const, data: [node('docs/guide.md')] };
      }
      throw new Error(`Unexpected directory: ${relativePath}`);
    });
    stubFilesBridge(list);
    const harness = createHarness({
      expanded: { src: true, docs: true },
      tree: {
        '': [node('src', 'directory')],
        src: [node('src/old.ts')],
        docs: [],
      },
    });

    harness.actions.scheduleExplorerRefresh(PROJECT.id);
    await vi.advanceTimersByTimeAsync(EXPLORER_REFRESH_DELAY_MS - 500);
    expect(list).not.toHaveBeenCalled();

    harness.actions.scheduleExplorerRefresh(PROJECT.id);
    await vi.advanceTimersByTimeAsync(EXPLORER_REFRESH_DELAY_MS - 1);
    expect(list).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await flushMicrotasks();

    expect(list).toHaveBeenCalledTimes(3);
    expect(list).toHaveBeenCalledWith(PROJECT.id, '');
    expect(list).toHaveBeenCalledWith(PROJECT.id, 'src');
    expect(list).toHaveBeenCalledWith(PROJECT.id, 'docs');
    const state = harness.state();
    expect(state.tree['']?.map((entry) => entry.path)).toEqual(['src', 'README.md']);
    expect(state.tree['src']?.map((entry) => entry.path)).toEqual(['src/index.ts', 'src/new-file.ts']);
    expect(state.tree['docs']?.map((entry) => entry.path)).toEqual(['docs/guide.md']);
    expect(state.expanded).toEqual({ src: true, docs: true });
    expect(state.loadingDirs).toEqual({});
  });

  it('drops expanded folders that no longer exist without showing an error', async () => {
    const list = vi.fn(async (_projectId: string, relativePath: string) => {
      if (relativePath === '') {
        return { ok: true as const, data: [node('src', 'directory')] };
      }
      if (relativePath === 'src') {
        return { ok: true as const, data: [node('src/index.ts')] };
      }
      throw new Error('Directory not found');
    });
    stubFilesBridge(list);
    const harness = createHarness({
      expanded: { src: true, gone: true },
      tree: { '': [], src: [], gone: [node('gone/file.txt')] },
    });

    await harness.actions.refreshExplorer();

    const state = harness.state();
    expect(state.tree).toEqual({ '': [node('src', 'directory')], src: [node('src/index.ts')] });
    expect(state.expanded).toEqual({ src: true });
    expect(harness.pushNotice).not.toHaveBeenCalled();
  });

  it('ignores events for other projects and skips pending refreshes after a project switch', async () => {
    const list = vi.fn(async () => ({ ok: true as const, data: [] as FileNode[] }));
    stubFilesBridge(list);
    const harness = createHarness();

    harness.actions.scheduleExplorerRefresh('other-project');
    await vi.advanceTimersByTimeAsync(EXPLORER_REFRESH_DELAY_MS * 2);
    expect(list).not.toHaveBeenCalled();

    harness.actions.scheduleExplorerRefresh(PROJECT.id);
    harness.setState({ project: { ...PROJECT, id: 'project-2' } });
    await vi.advanceTimersByTimeAsync(EXPLORER_REFRESH_DELAY_MS * 2);
    expect(list).not.toHaveBeenCalled();
  });
});
