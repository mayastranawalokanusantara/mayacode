import { createServer, type Server } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

export type StaticPreviewServer = {
  url: string;
  close: () => Promise<void>;
};

export async function startStaticPreviewServer(root: string, relativePath: string): Promise<StaticPreviewServer> {
  const server: Server = createServer(async (request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405);
      response.end('Method not allowed');
      return;
    }
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const decoded = decodeURIComponent(url.pathname);
    const target = normalize(join(root, decoded === '/' ? relativePath : decoded));
    if (!target.startsWith(root.endsWith(sep) ? root : `${root}${sep}`) && target !== root) {
      response.writeHead(403);
      response.end('Forbidden');
      return;
    }
    try {
      const info = await stat(target);
      if (!info.isFile()) {
        response.writeHead(404);
        response.end('Not found');
        return;
      }
      const body = await readFile(target);
      response.writeHead(200, {
        'Content-Type': MIME[extname(target).toLowerCase()] ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch {
      response.writeHead(404);
      response.end('Not found');
    }
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Preview server failed to bind');
  }
  const encoded = relativePath.split('/').map((part) => encodeURIComponent(part)).join('/');
  return {
    url: `http://127.0.0.1:${address.port}/${encoded}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
