import { app, BrowserWindow, ipcMain } from 'electron';
import { createMainWindow } from './windows/main-window';
import { applyWindowAction, readAppInfo } from './ipc/system.ipc';
import { IPC, WINDOW_ACTIONS } from '@shared/contracts/ipc-channels';
import type { WindowAction } from '@shared/contracts/ipc-channels';
import { logger } from './logging/logger';

let mainWindow: BrowserWindow | null = null;

function registerSystemHandlers(): void {
  ipcMain.handle(IPC.systemWindow, (event, action: WindowAction) => {
    if (!WINDOW_ACTIONS.includes(action)) {
      return { ok: false, error: { code: 'INVALID_INPUT', message: 'Unknown window action' } };
    }
    const window = BrowserWindow.fromWebContents(event.sender);
    if (window) {
      applyWindowAction(window, action);
    }
    return { ok: true, data: null };
  });

  ipcMain.handle(IPC.systemAppInfo, () => ({
    ok: true,
    data: readAppInfo(app.getVersion(), process.versions.electron ?? 'unknown', process.platform),
  }));
}

function bootstrap(): void {
  const lock = app.requestSingleInstanceLock();
  if (!lock) {
    app.quit();
    return;
  }

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    registerSystemHandlers();
    mainWindow = createMainWindow();
    logger.info('main window created');

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

process.on('uncaughtException', (error) => {
  logger.error('uncaught exception', error.stack ?? error.message);
});

process.on('unhandledRejection', (reason) => {
  logger.error('unhandled rejection', reason instanceof Error ? reason.message : reason);
});

bootstrap();
