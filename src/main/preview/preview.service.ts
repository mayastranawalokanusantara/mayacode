import { BrowserWindow } from 'electron';
import { stat } from 'node:fs/promises';
import { resolveReadPath } from '../projects/path-guard';
import { isAllowedPreviewUrl } from './preview-policy';
import { startStaticPreviewServer } from './static-server';

export type PreviewCapture = {
  url: string;
  title: string;
  pageSize: { width: number; height: number };
  bodyText: string;
  consoleMessages: string[];
  screenshotDataUrl: string;
};

export type PreviewInput = {
  projectRoot: string;
  path?: string;
  url?: string;
  width?: number;
  height?: number;
  waitMs?: number;
};

const MAX_TEXT = 10_000;

export async function capturePreview(input: PreviewInput): Promise<PreviewCapture> {
  const width = Math.min(Math.max(input.width ?? 1280, 800), 1600);
  const height = Math.min(Math.max(input.height ?? 900, 600), 1200);
  const waitMs = Math.min(Math.max(input.waitMs ?? 700, 0), 5000);

  let targetUrl = input.url ?? '';
  let server: Awaited<ReturnType<typeof startStaticPreviewServer>> | null = null;

  if (input.path) {
    const resolved = await resolveReadPath(input.projectRoot, input.path);
    const info = await stat(resolved);
    if (!info.isFile()) {
      throw new Error('Preview path is not a file');
    }
    const relative = input.path.replace(/^\.\/+/, '');
    server = await startStaticPreviewServer(input.projectRoot, relative);
    targetUrl = server.url;
  }

  if (!isAllowedPreviewUrl(targetUrl)) {
    await server?.close();
    throw new Error('Preview URL must point to localhost or 127.0.0.1');
  }

  const window = new BrowserWindow({
    show: false,
    width,
    height,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  const consoleMessages: string[] = [];
  window.webContents.on('console-message', (_details, level, message) => {
    if (level >= 2) {
      consoleMessages.push(`${level === 3 ? 'error' : 'warning'}: ${message}`);
    }
  });

  const timeout = setTimeout(() => {
    if (!window.isDestroyed()) {
      window.destroy();
    }
  }, 20_000);

  try {
    await window.loadURL(targetUrl);
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    const info = (await window.webContents.executeJavaScript(
      `(() => ({
        title: document.title,
        url: location.href,
        text: (document.body ? document.body.innerText : '').slice(0, ${MAX_TEXT}),
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight
      }))()`,
    )) as { title: string; url: string; text: string; width: number; height: number };

    const image = await window.webContents.capturePage();
    const screenshotDataUrl = `data:image/jpeg;base64,${image.toJPEG(72).toString('base64')}`;

    return {
      url: info.url,
      title: info.title,
      pageSize: { width: info.width, height: info.height },
      bodyText: info.text,
      consoleMessages: consoleMessages.slice(0, 40),
      screenshotDataUrl,
    };
  } finally {
    clearTimeout(timeout);
    if (!window.isDestroyed()) {
      window.destroy();
    }
    await server?.close();
  }
}
