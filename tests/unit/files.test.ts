import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  listProjectDirectory,
  readProjectFile,
  searchProjectText,
  writeProjectFile,
  detectLanguage,
} from '@main/projects/file.service';
import { resolveReadPath, resolveWritePath } from '@main/projects/path-guard';

let root = '';

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'mayacode-test-'));
  await mkdir(join(root, 'src'), { recursive: true });
  await mkdir(join(root, 'node_modules', 'pkg'), { recursive: true });
  await writeFile(join(root, 'src', 'main.ts'), 'const answer = 42;\nexport default answer;\n');
  await writeFile(join(root, 'README.md'), '# Demo\n');
  await writeFile(join(root, 'node_modules', 'pkg', 'index.js'), 'hidden\n');
  await writeFile(join(root, 'binary.bin'), Buffer.from([0, 1, 2, 3]));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('path guard', () => {
  it('resolves a file inside the project', async () => {
    const resolved = await resolveReadPath(root, 'src/main.ts');
    expect(resolved).toBe(join(root, 'src', 'main.ts'));
  });

  it('rejects traversal and absolute paths', async () => {
    await expect(resolveReadPath(root, '../etc/passwd')).rejects.toThrowError(/outside the project/);
    await expect(resolveReadPath(root, '/etc/passwd')).rejects.toThrowError(/Absolute paths/);
  });

  it('rejects symlinks that escape the project', async () => {
    await symlink('/etc/passwd', join(root, 'escape.txt'));
    await expect(resolveReadPath(root, 'escape.txt')).rejects.toThrowError(/outside the project/);
  });

  it('rejects writes into the git directory', async () => {
    await mkdir(join(root, '.git'), { recursive: true });
    await expect(resolveWritePath(root, '.git/config')).rejects.toThrowError(/git directory/);
  });

  it('allows writes to new nested files', async () => {
    const target = await resolveWritePath(root, 'src/new/file.ts');
    expect(target).toBe(join(root, 'src', 'new', 'file.ts'));
  });
});

describe('file service', () => {
  it('lists directories first and skips heavy folders', async () => {
    const nodes = await listProjectDirectory(root, '');
    expect(nodes.map((node) => node.name)).toEqual(['src', 'binary.bin', 'README.md']);
    expect(nodes[0]?.type).toBe('directory');
  });

  it('reads text files with language and line count', async () => {
    const file = await readProjectFile(root, 'src/main.ts');
    expect(file.language).toBe('typescript');
    expect(file.lineCount).toBe(3);
    expect(file.content).toContain('export default');
  });

  it('rejects binary files', async () => {
    await expect(readProjectFile(root, 'binary.bin')).rejects.toThrowError(/Binary files/);
  });

  it('searches text and returns line numbers', async () => {
    const results = await searchProjectText(root, 'answer');
    expect(results).toHaveLength(2);
    expect(results[0]?.path).toBe('src/main.ts');
    expect(results[0]?.line).toBe(1);
  });

  it('writes files inside the project', async () => {
    const result = await writeProjectFile(root, 'src/created.ts', 'export const created = true;\n');
    expect(result.bytes).toBeGreaterThan(0);
    const file = await readProjectFile(root, 'src/created.ts');
    expect(file.content).toContain('created = true');
  });

  it('maps extensions to Monaco languages', () => {
    expect(detectLanguage('a.tsx')).toBe('typescript');
    expect(detectLanguage('a.py')).toBe('python');
    expect(detectLanguage('a.unknown')).toBe('plaintext');
  });
});
