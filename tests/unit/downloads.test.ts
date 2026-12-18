import { createServer, type Server } from 'node:http';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  cleanupDownloads,
  copyDownloadToProject,
  deleteDownload,
  downloadFile,
  downloadFilePath,
  getDownloadRecord,
  listDownloadRecords,
  readDownloadText,
} from '@main/downloads/service';
import { validateDownloadUrl } from '@main/downloads/url-guard';

const servers: Server[] = [];
const roots: string[] = [];

function serve(handler: Parameters<typeof createServer>[1]): Promise<string> {
  return new Promise((resolve) => {
    const server = createServer(handler);
    servers.push(server);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        throw new Error('download test server did not bind');
      }
      resolve(`http://127.0.0.1:${address.port}`);
    });
  });
}

async function tempRoot(prefix: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), prefix));
  roots.push(root);
  return root;
}

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve());
        }),
    ),
  );
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe('download URL guard', () => {
  it('blocks local, private, link-local, and mapped addresses', async () => {
    const blocked = [
      'http://localhost/file.png',
      'http://127.0.0.1/file.png',
      'http://10.0.0.1/file.png',
      'http://172.16.1.1/file.png',
      'http://192.168.1.1/file.png',
      'http://169.254.169.254/latest/meta-data',
      'http://[::1]/file.png',
      'http://[fc00::1]/file.png',
      'http://[fe80::1]/file.png',
      'http://[::ffff:127.0.0.1]/file.png',
    ];
    for (const url of blocked) {
      await expect(validateDownloadUrl(url)).rejects.toMatchObject({ code: 'DOWNLOAD_BLOCKED' });
    }
    await expect(validateDownloadUrl('file:///etc/passwd')).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    await expect(validateDownloadUrl('https://user:pass@example.com/file.png')).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
  });

  it('allows public resolved addresses and rejects private DNS answers', async () => {
    const allowed = await validateDownloadUrl('https://example.com/paper.pdf', {
      lookupImpl: async () => [{ address: '93.184.216.34', family: 4 }],
    });
    expect(allowed.hostname).toBe('example.com');

    await expect(
      validateDownloadUrl('https://private.example/file.png', {
        lookupImpl: async () => [{ address: '10.0.0.5', family: 4 }],
      }),
    ).rejects.toMatchObject({ code: 'DOWNLOAD_BLOCKED' });

    await expect(
      validateDownloadUrl('https://missing.example/file.png', {
        lookupImpl: async () => {
          throw new Error('dns failure');
        },
      }),
    ).rejects.toMatchObject({ code: 'DOWNLOAD_FAILED' });
  });

  it('supports an explicit local test override', async () => {
    const allowed = await validateDownloadUrl('http://127.0.0.1:4321/file.png', { allowPrivateHosts: true });
    expect(allowed.port).toBe('4321');
  });
});

describe('temporary download service', () => {
  it('downloads to temp first, parses content-disposition, follows redirects, and reads text', async () => {
    const root = await tempRoot('mayacode-downloads-');
    const baseUrl = await serve((request, response) => {
      if (request.url === '/redirect') {
        response.writeHead(302, { location: '/final' });
        response.end();
        return;
      }
      if (request.url === '/final') {
        response.writeHead(200, {
          'content-type': 'text/plain; charset=utf-8',
          'content-disposition': 'attachment; filename="Notes Final.txt"',
        });
        response.end('Temporary reference content from the internet.');
        return;
      }
      response.writeHead(200, { 'content-type': 'application/pdf' });
      response.end(Buffer.from('%PDF-1.4 test paper'));
    });

    const record = await downloadFile({ root, url: `${baseUrl}/redirect`, allowPrivateHosts: true });
    expect(record.name).toBe('Notes_Final.txt');
    expect(record.contentType).toBe('text/plain');
    expect(record.sourceUrl).toBe(`${baseUrl}/redirect`);
    expect(record.finalUrl).toBe(`${baseUrl}/final`);
    expect(record.size).toBeGreaterThan(0);
    const saved = await readFile(downloadFilePath(root, record), 'utf8');
    expect(saved).toBe('Temporary reference content from the internet.');
    expect(await listDownloadRecords(root)).toEqual([record]);

    const text = await readDownloadText(root, record.id);
    expect(text.text).toContain('Temporary reference');
    expect(text.truncated).toBe(false);

    const paper = await downloadFile({ root, url: `${baseUrl}/paper`, allowPrivateHosts: true });
    expect(paper.name).toBe('paper.pdf');
    expect(paper.contentType).toBe('application/pdf');
    await expect(readDownloadText(root, paper.id)).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  });

  it('enforces size limits, rejects HTTP failures, and leaves no temp directory behind', async () => {
    const root = await tempRoot('mayacode-downloads-fail-');
    const baseUrl = await serve((request, response) => {
      if (request.url === '/missing') {
        response.writeHead(404, { 'content-type': 'text/plain' });
        response.end('missing');
        return;
      }
      response.writeHead(200, { 'content-type': 'application/octet-stream' });
      response.end(Buffer.alloc(2048, 1));
    });

    await expect(
      downloadFile({ root, url: `${baseUrl}/big`, allowPrivateHosts: true, maxBytes: 100 }),
    ).rejects.toMatchObject({ code: 'DOWNLOAD_TOO_LARGE' });
    await expect(downloadFile({ root, url: `${baseUrl}/missing`, allowPrivateHosts: true })).rejects.toMatchObject({
      code: 'DOWNLOAD_FAILED',
    });
    await expect(downloadFile({ root, url: 'http://127.0.0.1/blocked' })).rejects.toMatchObject({
      code: 'DOWNLOAD_BLOCKED',
    });
    const entries = await readdir(root).catch(() => []);
    expect(entries).toEqual([]);
  });

  it('copies a temp download into the project, removes temp after copy, and cleans stale temp files', async () => {
    const root = await tempRoot('mayacode-downloads-copy-');
    const projectRoot = await tempRoot('mayacode-downloads-project-');
    await writeFile(join(projectRoot, 'README.md'), '# Project\n');
    const baseUrl = await serve((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/markdown' });
      response.end('# Reference\n\nDownloaded body.\n');
    });

    const record = await downloadFile({ root, url: `${baseUrl}/reference`, allowPrivateHosts: true });
    expect(record.name).toBe('reference.md');
    await expect(
      copyDownloadToProject(root, projectRoot, record.id, '../escape.md'),
    ).rejects.toMatchObject({ code: 'PATH_OUTSIDE_PROJECT' });

    const copied = await copyDownloadToProject(root, projectRoot, record.id, 'references/reference.md');
    expect(copied.path).toBe('references/reference.md');
    expect(await readFile(join(projectRoot, 'references', 'reference.md'), 'utf8')).toContain('Downloaded body.');
    const removed = await deleteDownload(root, record.id);
    expect(removed.id).toBe(record.id);
    await expect(getDownloadRecord(root, record.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });

    const stale = await downloadFile({ root, url: `${baseUrl}/stale`, allowPrivateHosts: true });
    expect(stale.name).toBe('stale.md');
    expect(await cleanupDownloads(root, 1, Date.now() + 2 * 60 * 60 * 1000)).toBe(1);
    expect(await listDownloadRecords(root)).toEqual([]);
  });
});
