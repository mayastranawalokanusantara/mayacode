import type { AppInfo } from '@shared/contracts/common.contract';
import type { WindowAction } from '@shared/contracts/ipc-channels';

type WindowLike = {
  minimize: () => void;
  maximize: () => void;
  unmaximize: () => void;
  isMaximized: () => boolean;
  close: () => void;
};

export function applyWindowAction(window: WindowLike, action: WindowAction): void {
  switch (action) {
    case 'minimize':
      window.minimize();
      return;
    case 'maximize':
      if (window.isMaximized()) {
        window.unmaximize();
      } else {
        window.maximize();
      }
      return;
    case 'close':
      window.close();
      return;
    default:
      return;
  }
}

export function readAppInfo(version: string, electronVersion: string, platform: string): AppInfo {
  return {
    name: 'Mayacode',
    version,
    electron: electronVersion,
    platform,
  };
}
