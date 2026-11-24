import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { searchSymbols } from '@main/projects/symbol.service';

let root = '';

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'mayacode-symbols-'));
  await mkdir(join(root, 'src'), { recursive: true });
  await writeFile(
    join(root, 'src', 'app.ts'),
    'export function createUser() {}\nexport interface UserProfile {}\nconst helper = 1;\n',
  );
  await writeFile(join(root, 'src', 'server.py'), 'class UserService:\n    def create_user(self):\n        pass\n');
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('symbol search', () => {
  it('finds declarations across languages without an index', async () => {
    const matches = await searchSymbols(root, 'user');
    expect(matches.some((match) => match.name === 'createUser' && match.kind === 'function')).toBe(true);
    expect(matches.some((match) => match.name === 'UserProfile' && match.kind === 'interface')).toBe(true);
    expect(matches.some((match) => match.name === 'UserService' && match.kind === 'class')).toBe(true);
    expect(matches.some((match) => match.name === 'create_user' && match.kind === 'def')).toBe(true);
  });
});
