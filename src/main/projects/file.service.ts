import { open, readdir, readFile, stat, writeFile, mkdir } from 'node:fs/promises';
import { dirname, extname, relative as relativePath } from 'node:path';
import type { FileAsset, FileContent, FileNode } from '@shared/contracts/project.contract';
import { MAX_ASSET_BYTES, viewerKindForPath } from '@shared/lib/file-kind';
import { ServiceError } from '../errors';
import { resolveReadPath, resolveWritePath } from './path-guard';

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MIME_BY_EXTENSION: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.csv': 'text/csv',
  '.tsv': 'text/tab-separated-values',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v',
  '.ogv': 'video/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.opus': 'audio/opus',
};
const MAX_SEARCH_BYTES = 512 * 1024;
const MAX_ENTRIES = 500;
const MAX_SEARCH_RESULTS = 100;
const MAX_SEARCH_FILES = 2000;
const SKIPPED_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  'out',
  '.next',
  'target',
  '.venv',
  'venv',
  '__pycache__',
  '.cache',
  'coverage',
  'test-results',
]);

const LANGUAGE_BY_EXTENSION: Record<string, string> = {
  '.ts': 'typescript',
  '.tsx': 'typescript',
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.json': 'json',
  '.md': 'markdown',
  '.mdx': 'markdown',
  '.css': 'css',
  '.scss': 'scss',
  '.html': 'html',
  '.htm': 'html',
  '.py': 'python',
  '.go': 'go',
  '.rs': 'rust',
  '.toml': 'toml',
  '.yaml': 'yaml',
  '.yml': 'yaml',
  '.sh': 'shell',
  '.bash': 'shell',
  '.sql': 'sql',
  '.svg': 'xml',
  '.xml': 'xml',
  '.java': 'java',
  '.kt': 'kotlin',
  '.swift': 'swift',
  '.c': 'c',
  '.h': 'c',
  '.cpp': 'cpp',
  '.hpp': 'cpp',
  '.cs': 'csharp',
  '.php': 'php',
  '.rb': 'ruby',
  '.lua': 'lua',
  '.ini': 'ini',
  '.env': 'ini',
  '.txt': 'plaintext',
};

export function detectLanguage(filePath: string): string {
  return LANGUAGE_BY_EXTENSION[extname(filePath).toLowerCase()] ?? 'plaintext';
}

async function isBinary(filePath: string): Promise<boolean> {
  const handle = await open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(8192);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead).includes(0);
  } finally {
    await handle.close();
  }
}

export async function listProjectDirectory(rootReal: string, relativePathValue: string): Promise<FileNode[]> {
  const target = await resolveReadPath(rootReal, relativePathValue);
  const info = await stat(target);
  if (!info.isDirectory()) {
    throw new ServiceError('INVALID_INPUT', 'Path is not a directory');
  }
  const entries = await readdir(target, { withFileTypes: true });
  const nodes: FileNode[] = [];
  for (const entry of entries) {
    if (nodes.length >= MAX_ENTRIES) {
      break;
    }
    if (entry.isSymbolicLink()) {
      continue;
    }
    const absolute = `${target}/${entry.name}`;
    const relative = relativePath(rootReal, absolute).split('\\').join('/');
    if (entry.isDirectory()) {
      if (SKIPPED_DIRS.has(entry.name)) {
        continue;
      }
      nodes.push({ name: entry.name, path: relative, type: 'directory', hasChildren: true });
      continue;
    }
    if (!entry.isFile()) {
      continue;
    }
    let size = 0;
    try {
      size = (await stat(absolute)).size;
    } catch {
      continue;
    }
    nodes.push({ name: entry.name, path: relative, type: 'file', size });
  }
  nodes.sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === 'directory' ? -1 : 1;
    }
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });
  return nodes;
}

export async function readProjectFile(rootReal: string, relativePathValue: string): Promise<FileContent> {
  const target = await resolveReadPath(rootReal, relativePathValue);
  const info = await stat(target);
  if (!info.isFile()) {
    throw new ServiceError('INVALID_INPUT', 'Path is not a regular file');
  }
  if (info.size > MAX_FILE_BYTES) {
    throw new ServiceError('FILE_TOO_LARGE', 'File exceeds the 2 MB viewer limit', String(info.size));
  }
  if (await isBinary(target)) {
    throw new ServiceError('BINARY_FILE', 'Binary files cannot be displayed');
  }
  const content = await readFile(target, 'utf8');
  return {
    path: relativePath(rootReal, target).split('\\').join('/'),
    language: detectLanguage(target),
    content,
    lineCount: content.length === 0 ? 0 : content.split('\n').length,
    size: info.size,
  };
}

export type SearchResult = {
  path: string;
  line: number;
  preview: string;
};

async function scanFile(
  rootReal: string,
  absolute: string,
  needle: string,
  limit: number,
  results: SearchResult[],
): Promise<void> {
  const info = await stat(absolute);
  if (!info.isFile() || info.size > MAX_SEARCH_BYTES) {
    return;
  }
  let content: string;
  try {
    content = await readFile(absolute, 'utf8');
  } catch {
    return;
  }
  if (content.includes('\0')) {
    return;
  }
  const lines = content.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (line.toLowerCase().includes(needle)) {
      results.push({
        path: relativePath(rootReal, absolute).split('\\').join('/'),
        line: index + 1,
        preview: line.trim().slice(0, 200),
      });
      if (results.length >= limit) {
        return;
      }
    }
  }
}

export async function searchProjectText(
  rootReal: string,
  query: string,
  relativePathValue = '',
  maxResults = 50,
): Promise<SearchResult[]> {
  const cleanQuery = query.trim();
  if (cleanQuery.length < 2) {
    throw new ServiceError('INVALID_INPUT', 'Search query must contain at least two characters');
  }
  const root = await resolveReadPath(rootReal, relativePathValue);
  const needle = cleanQuery.toLowerCase();
  const limit = Math.min(Math.max(maxResults, 1), MAX_SEARCH_RESULTS);
  const results: SearchResult[] = [];
  let scanned = 0;

  if ((await stat(root)).isFile()) {
    await scanFile(rootReal, root, needle, limit, results);
    return results;
  }

  async function walk(directory: string, depth: number): Promise<void> {
    if (results.length >= limit || scanned >= MAX_SEARCH_FILES || depth > 20) {
      return;
    }
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (results.length >= limit || scanned >= MAX_SEARCH_FILES) {
        return;
      }
      if (entry.isSymbolicLink()) {
        continue;
      }
      const absolute = `${directory}/${entry.name}`;
      if (entry.isDirectory()) {
        if (SKIPPED_DIRS.has(entry.name)) {
          continue;
        }
        await walk(absolute, depth + 1);
        continue;
      }
      if (!entry.isFile()) {
        continue;
      }
      scanned += 1;
      await scanFile(rootReal, absolute, needle, limit, results);
    }
  }

  await walk(root, 0);
  return results;
}

export async function readExistingText(rootReal: string, relativePathValue: string): Promise<string | null> {
  try {
    const target = await resolveReadPath(rootReal, relativePathValue);
    const info = await stat(target);
    if (!info.isFile() || info.size > MAX_FILE_BYTES) {
      return null;
    }
    if (await isBinary(target)) {
      return null;
    }
    return await readFile(target, 'utf8');
  } catch {
    return null;
  }
}

export async function writeProjectFile(
  rootReal: string,
  relativePathValue: string,
  content: string,
): Promise<{ bytes: number; path: string }> {
  const target = await resolveWritePath(rootReal, relativePathValue);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content, { encoding: 'utf8', mode: 0o644 });
  const info = await stat(target);
  return { bytes: info.size, path: relativePath(rootReal, target).split('\\').join('/') };
}

export function assetMimeType(filePath: string): string {
  const dot = filePath.lastIndexOf('.');
  const extension = dot >= 0 ? filePath.slice(dot).toLowerCase() : '';
  return MIME_BY_EXTENSION[extension] ?? 'application/octet-stream';
}

export async function readProjectAsset(rootReal: string, relativePathValue: string): Promise<FileAsset> {
  const target = await resolveReadPath(rootReal, relativePathValue);
  const info = await stat(target);
  if (!info.isFile()) {
    throw new ServiceError('INVALID_INPUT', 'Path is not a regular file');
  }
  if (info.size > MAX_ASSET_BYTES) {
    throw new ServiceError('FILE_TOO_LARGE', 'File exceeds the 100 MB viewer limit', String(info.size));
  }
  const kind = viewerKindForPath(target);
  if (kind === 'text') {
    throw new ServiceError('INVALID_INPUT', 'Text files are read through the text viewer');
  }
  const content = await readFile(target);
  const data = content.buffer.slice(content.byteOffset, content.byteOffset + content.byteLength) as ArrayBuffer;
  return {
    path: relativePath(rootReal, target).split('\\').join('/'),
    kind,
    mimeType: assetMimeType(target),
    size: info.size,
    data,
  };
}
