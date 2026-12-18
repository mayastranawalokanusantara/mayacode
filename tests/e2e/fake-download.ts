import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { join } from 'node:path';

export type FakeDownload = {
  baseUrl: string;
  close: () => Promise<void>;
  requests: string[];
};

export async function startFakeDownload(): Promise<FakeDownload> {
  const image = readFileSync(join(__dirname, 'fixtures', 'sample.png'));
  const requests: string[] = [];
  const server: Server = createServer((request, response) => {
    const path = request.url ?? '/';
    requests.push(path);
    if (request.method !== 'GET') {
      response.writeHead(405, { 'content-type': 'text/plain' });
      response.end('method not allowed');
      return;
    }
    if (path === '/image.png') {
      response.writeHead(200, {
        'content-type': 'image/png',
        'content-length': String(image.length),
      });
      response.end(image);
      return;
    }
    if (path === '/notes.txt') {
      const body = Buffer.from('Temporary reference content from the internet.\n');
      response.writeHead(200, {
        'content-type': 'text/plain; charset=utf-8',
        'content-length': String(body.length),
      });
      response.end(body);
      return;
    }
    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('not found');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Fake download server failed to bind');
  }
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
    requests,
  };
}
