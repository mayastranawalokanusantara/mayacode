import { app, BrowserWindow, ipcMain, nativeTheme } from 'electron';
import { createMainWindow } from './windows/main-window';
import { applyWindowAction, readAppInfo } from './ipc/system.ipc';
import { IPC, WINDOW_ACTIONS } from '@shared/contracts/ipc-channels';
import type { WindowAction } from '@shared/contracts/ipc-channels';
import { logger } from './logging/logger';
import { paths } from './paths';
import { openDatabase, type Database } from './db/database';
import { registerProjectIpc } from './ipc/projects.ipc';
import { registerSessionIpc } from './ipc/sessions.ipc';
import {
  applyStoredTheme,
  broadcastTheme,
  registerSettingsIpc,
  resolvedTheme,
} from './ipc/settings.ipc';
import { registerProviderIpc } from './ipc/providers.ipc';
import { registerSearchIpc } from './ipc/search.ipc';
import { broadcastFilesChanged, registerFileIpc } from './ipc/files.ipc';
import { registerAttachmentIpc } from './ipc/attachments.ipc';
import { registerPlatformIpc } from './ipc/platform.ipc';
import { broadcastApprovalRequest, broadcastChatEvent, registerChatIpc } from './ipc/chat.ipc';
import { AgenticwayService } from './agent/agenticway-service';
import { PlatformService } from './platform/platform-service';
import { ApprovalBridge } from './agent/approval-bridge';
import { AgentRuntime } from './agent/agent-runtime';
import { seedPresetProviders } from './providers/provider.service';
import { SearchService } from './search/search.service';
import { setAppVersion } from './app-version';
import { cleanupStagedAttachments } from './attachments/service';
import { cleanupDownloads } from './downloads/service';

let mainWindow: BrowserWindow | null = null;
let db: Database | null = null;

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
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.mayastranawaloka.mayacode');
  }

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
    setAppVersion(app.getVersion());
    db = openDatabase(paths.databaseFile);
    seedPresetProviders(db);
    applyStoredTheme(db);
    const search = new SearchService(db);
    registerSystemHandlers();
    registerProjectIpc(db);
    registerSessionIpc(db);
    registerSettingsIpc(db);
    registerProviderIpc(db);
    registerSearchIpc(search);

    const agenticway = new AgenticwayService(paths.agenticway, paths.premiumSkills, db);
    const platform = new PlatformService(db, agenticway);
    registerFileIpc(db, platform);
    registerAttachmentIpc(platform);
    registerPlatformIpc(platform);
    const approvals = new ApprovalBridge(broadcastApprovalRequest);
    const runtime = new AgentRuntime(db, agenticway, search, approvals, broadcastChatEvent, {
      allowPrivateDownloads: process.env['MAYACODE_ALLOW_PRIVATE_DOWNLOADS'] === '1',
      onFilesChanged: broadcastFilesChanged,
    });
    registerChatIpc(runtime, agenticway, platform);

    nativeTheme.on('updated', () => {
      if (db) {
        broadcastTheme(resolvedTheme(db));
      }
    });

    mainWindow = createMainWindow();
    logger.info('main window created', { database: paths.databaseFile });

    void cleanupStagedAttachments(paths.attachmentsTemp).catch((error) => {
      logger.warn('attachment cleanup failed', error instanceof Error ? error.message : String(error));
    });
    void cleanupDownloads(paths.downloadsTemp).catch((error) => {
      logger.warn('download cleanup failed', error instanceof Error ? error.message : String(error));
    });
    void platform.expireLocal().catch((error) => {
      logger.warn('premium expiry check failed', error instanceof Error ? error.message : String(error));
    });
    void platform.sync().catch((error) => {
      logger.warn('platform launch sync failed', error instanceof Error ? error.message : String(error));
    });
    void platform.refreshCatalog().catch((error) => {
      logger.warn('platform catalog refresh failed', error instanceof Error ? error.message : String(error));
    });
    const syncTimer = setInterval(() => {
      void platform.sync().catch((error) => {
        logger.warn('platform periodic sync failed', error instanceof Error ? error.message : String(error));
      });
    }, 6 * 60 * 60 * 1000);
    syncTimer.unref();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow();
      }
    });
  });

  app.on('before-quit', () => {
    db?.close();
    db = null;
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
