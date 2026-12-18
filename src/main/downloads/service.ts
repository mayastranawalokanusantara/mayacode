import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { userAgent } from '../app-version';
import { ServiceError } from '../errors';
import { resolveWritePath } from '../projects/path-guard';
import { safeAttachmentName } from '../attachments/service';
import { validateDownloadUrl, type DownloadLookup } from './url-guard';

const ID_PATTERN = /^[a-f0-9-]{36}$/;
const METADATA_FILE = '.metadata.json';
const MAX_DOWNLOAD_BYTES = 50 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_TEXT_DOWNLOAD_CHARS = 100_000;

const EXTENSIONS: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/json': '.json',
  'application/xml': '.xml',
  'text/xml': '.xml',
  'text/plain': '.txt',
  'text/markdown': '.md',
  'text/csv': '.csv',
  'text/html': '.html',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
  'image/avif': '.avif',
  'application/zip': '.zip',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
};

export type DownloadRecord = {
  id: string;
  name: string;
  contentType: string;
  size: number;
  sourceUrl: string;
  finalUrl: string;
  createdAt: string;
};

export type DownloadFileOptions = {
  root: string;
  url: string;
  filename?: string;
  allowPrivateHosts?: boolean;
  fetchImpl?: typeof fetch;
  lookupImpl?: DownloadLookup;
  maxBytes?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
};

function isInside(root: string, candidate: string): boolean {
  return candidate === root || candidate.startsWith(root.endsWith(sep) ? root : `${root}${sep}`);
}

function createRequestSignal(
  signal: AbortSignal | undefined,
  timeoutMs: number,
): { signal: AbortSignal; cleanup: () => void; timedOut: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = (): void => controller.abort(signal?.reason ?? new Error('Download cancelled'));
  if (signal?.aborted) {
    onAbort();
  } else {
    signal?.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    },
    timedOut: () => timedOut,
  };
}

function filenameFromContentDisposition(header: string | null): string | undefined {
  if (!header) return undefined;
  const extended = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header);
  if (extended?.[1]) {
    try {
      const value = decodeURIComponent(extended[1].trim().replace(/^"|"$/g, ''));
      if (value.trim().length > 0) return value;
    } catch {
      // Fall through to the plain filename parameter.
    }
  }
  const plain = /filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;]+)/i.exec(header);
  const value = (plain?.[1] ?? plain?.[2] ?? '').trim();
  return value.length > 0 ? value : undefined;
}

function filenameFromUrl(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    const segment = parsed.pathname.split('/').filter(Boolean).pop();
    if (!segment) return undefined;
    const decoded = decodeURIComponent(segment);
    return decoded.trim().length > 0 ? decoded : undefined;
  } catch {
    return undefined;
  }
}

function finalizeFilename(candidates: Array<string | undefined>, contentType: string): string {
  const base = candidates.find((value) => value && value.trim().length > 0) ?? 'download';
  let name = safeAttachmentName(base);
  if (!/\.[A-Za-z0-9]{1,10}$/.test(name)) {
    const ext = EXTENSIONS[contentType];
    if (ext) {
      const stem = name.slice(0, Math.max(1, 120 - ext.length));
      name = `${stem}${ext}`;
    }
  }
  return name;
}

function isTextDownload(record: DownloadRecord): boolean {
  return (
    record.contentType.startsWith('text/') ||
    ['application/json', 'application/xml', 'application/x-yaml', 'application/yaml', 'image/svg+xml'].includes(
      record.contentType,
    ) ||
    /\.(md|markdown|txt|csv|json|xml|ya?ml|svg)$/i.test(record.name)
  );
}

function isRedirect(status: number): boolean {
  return status === 301 || status === 302 || status === 303 || status === 307 || status === 308;
}

async function fetchWithRedirects(
  startUrl: string,
  options: DownloadFileOptions,
  signal: AbortSignal,
): Promise<{ response: Response; finalUrl: string }> {
  const fetchImpl = options.fetchImpl ?? fetch;
  let current = await validateDownloadUrl(startUrl, {
    ...(options.allowPrivateHosts ? { allowPrivateHosts: true } : {}),
    ...(options.lookupImpl ? { lookupImpl: options.lookupImpl } : {}),
  });
  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect += 1) {
    let response: Response;
    try {
      response = await fetchImpl(current.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: { Accept: '*/*', 'User-Agent': userAgent() },
        signal,
      });
    } catch (error) {
      if (options.signal?.aborted) {
        throw new ServiceError('RUN_ABORTED', 'Download was cancelled');
      }
      if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
        throw new ServiceError('DOWNLOAD_FAILED', 'Download timed out.');
      }
      throw new ServiceError('DOWNLOAD_FAILED', 'Could not reach the download URL.');
    }
    if (isRedirect(response.status)) {
      const location = response.headers.get('location');
      const body = response.body;
      if (body) {
        await body.cancel().catch(() => undefined);
      }
      if (!location) {
        throw new ServiceError('DOWNLOAD_FAILED', 'Download redirect is missing a target URL.');
      }
      if (redirect === MAX_REDIRECTS) {
        throw new ServiceError('DOWNLOAD_FAILED', 'Download redirected too many times.');
      }
      current = await validateDownloadUrl(new URL(location, current).toString(), {
        ...(options.allowPrivateHosts ? { allowPrivateHosts: true } : {}),
        ...(options.lookupImpl ? { lookupImpl: options.lookupImpl } : {}),
      });
      continue;
    }
    if (!response.ok) {
      const body = response.body;
      if (body) {
        await body.cancel().catch(() => undefined);
      }
      throw new ServiceError('DOWNLOAD_FAILED', `Download failed with HTTP ${response.status}.`);
    }
    return { response, finalUrl: current.toString() };
  }
  throw new ServiceError('DOWNLOAD_FAILED', 'Download redirected too many times.');
}

export async function downloadFile(options: DownloadFileOptions): Promise<DownloadRecord> {
  const maxBytes = options.maxBytes ?? MAX_DOWNLOAD_BYTES;
  const { signal, cleanup, timedOut } = createRequestSignal(
    options.signal,
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );
  try {
    const { response, finalUrl } = await fetchWithRedirects(options.url, options, signal);
    const contentType = (response.headers.get('content-type') ?? 'application/octet-stream')
      .split(';')[0]
      ?.trim()
      .toLowerCase() || 'application/octet-stream';
    const declared = Number(response.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > maxBytes) {
      const body = response.body;
      if (body) {
        await body.cancel().catch(() => undefined);
      }
      throw new ServiceError('DOWNLOAD_TOO_LARGE', `Downloads are limited to ${Math.round(maxBytes / (1024 * 1024))} MB.`);
    }
    if (!response.body) {
      throw new ServiceError('DOWNLOAD_FAILED', 'Download response has no body.');
    }
    const reader = response.body.getReader();
    const chunks: Buffer[] = [];
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => undefined);
          throw new ServiceError(
            'DOWNLOAD_TOO_LARGE',
            `Downloads are limited to ${Math.round(maxBytes / (1024 * 1024))} MB.`,
          );
        }
        chunks.push(Buffer.from(value));
      }
    } catch (error) {
      if (error instanceof ServiceError) throw error;
      if (options.signal?.aborted) {
        throw new ServiceError('RUN_ABORTED', 'Download was cancelled');
      }
      if (timedOut()) {
        throw new ServiceError('DOWNLOAD_FAILED', 'Download timed out.');
      }
      throw new ServiceError('DOWNLOAD_FAILED', 'Download was interrupted.');
    }
    if (total === 0) {
      throw new ServiceError('DOWNLOAD_FAILED', 'Downloaded file is empty.');
    }
    const name = finalizeFilename(
      [
        options.filename,
        filenameFromContentDisposition(response.headers.get('content-disposition')),
        filenameFromUrl(finalUrl),
      ],
      contentType,
    );
    const id = randomUUID();
    const directory = join(options.root, id);
    await mkdir(options.root, { recursive: true, mode: 0o700 });
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const record: DownloadRecord = {
      id,
      name,
      contentType,
      size: total,
      sourceUrl: options.url.trim(),
      finalUrl,
      createdAt: new Date().toISOString(),
    };
    await writeFile(join(directory, name), Buffer.concat(chunks), { mode: 0o600 });
    await writeFile(join(directory, METADATA_FILE), JSON.stringify(record, null, 2), { mode: 0o600 });
    return record;
  } finally {
    cleanup();
  }
}

export function downloadFilePath(root: string, record: Pick<DownloadRecord, 'id' | 'name'>): string {
  if (!ID_PATTERN.test(record.id)) {
    throw new ServiceError('INVALID_INPUT', 'Download id is invalid');
  }
  const directory = resolve(root, record.id);
  const filePath = resolve(directory, safeAttachmentName(record.name));
  if (!isInside(directory, filePath)) {
    throw new ServiceError('INVALID_INPUT', 'Download path is invalid');
  }
  return filePath;
}

export async function getDownloadRecord(root: string, id: string): Promise<DownloadRecord> {
  if (!ID_PATTERN.test(id)) {
    throw new ServiceError('INVALID_INPUT', 'Download id is invalid');
  }
  let raw: string;
  try {
    raw = await readFile(join(root, id, METADATA_FILE), 'utf8');
  } catch {
    throw new ServiceError('NOT_FOUND', 'Download not found. It may have been removed.');
  }
  try {
    const parsed = JSON.parse(raw) as Partial<DownloadRecord>;
    if (
      typeof parsed.id !== 'string' ||
      typeof parsed.name !== 'string' ||
      typeof parsed.contentType !== 'string' ||
      typeof parsed.size !== 'number' ||
      typeof parsed.sourceUrl !== 'string' ||
      typeof parsed.finalUrl !== 'string' ||
      typeof parsed.createdAt !== 'string'
    ) {
      throw new Error('invalid record');
    }
    return parsed as DownloadRecord;
  } catch {
    throw new ServiceError('DOWNLOAD_FAILED', 'Download metadata is unreadable.');
  }
}

export async function listDownloadRecords(root: string): Promise<DownloadRecord[]> {
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return [];
  }
  const records: DownloadRecord[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !ID_PATTERN.test(entry.name)) {
      continue;
    }
    try {
      const record = await getDownloadRecord(root, entry.name);
      if (record.id === entry.name) {
        records.push(record);
      }
    } catch {
      // Ignore incomplete or corrupt temp entries.
    }
  }
  return records.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function readDownloadText(
  root: string,
  id: string,
): Promise<{ record: DownloadRecord; text: string; truncated: boolean }> {
  const record = await getDownloadRecord(root, id);
  if (!isTextDownload(record)) {
    throw new ServiceError(
      'INVALID_INPUT',
      `Downloaded file ${record.name} is binary (${record.contentType}). Use save_download to place it in the project instead.`,
    );
  }
  let buffer: Buffer;
  try {
    buffer = await readFile(downloadFilePath(root, record));
  } catch {
    throw new ServiceError('NOT_FOUND', 'Downloaded file is no longer available.');
  }
  const truncated = buffer.byteLength > MAX_TEXT_DOWNLOAD_CHARS;
  return {
    record,
    text: buffer.subarray(0, MAX_TEXT_DOWNLOAD_CHARS).toString('utf8'),
    truncated,
  };
}

export async function deleteDownload(root: string, id: string): Promise<DownloadRecord> {
  const record = await getDownloadRecord(root, id);
  await rm(join(root, id), { recursive: true, force: true });
  return record;
}

export async function copyDownloadToProject(
  root: string,
  projectRoot: string,
  id: string,
  destination: string,
): Promise<{ path: string; bytes: number; record: DownloadRecord }> {
  const record = await getDownloadRecord(root, id);
  const source = downloadFilePath(root, record);
  let info;
  try {
    info = await stat(source);
  } catch {
    throw new ServiceError('NOT_FOUND', 'Downloaded file is no longer available.');
  }
  const target = await resolveWritePath(projectRoot, destination);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(source, target);
  return {
    path: relative(projectRoot, target).split('\\').join('/'),
    bytes: info.size,
    record,
  };
}

export async function cleanupDownloads(
  root: string,
  maxAgeHours = 24,
  now = Date.now(),
): Promise<number> {
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return 0;
  }
  const cutoff = now - maxAgeHours * 60 * 60 * 1000;
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isDirectory() || !ID_PATTERN.test(entry.name)) {
      continue;
    }
    const directory = join(root, entry.name);
    try {
      const info = await stat(directory);
      if (info.mtimeMs < cutoff) {
        await rm(directory, { recursive: true, force: true });
        removed += 1;
      }
    } catch {
      // A concurrent cleanup already removed it.
    }
  }
  return removed;
}
