import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { strToU8, zipSync } from 'fflate';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate } from '@main/db/database';
import { loadAgenticway, readSkill, readSkillFile, toAgenticwayStatus, type CatalogSkill } from '@main/agent/agenticway-loader';
import { buildInstructions } from '@main/agent/instructions';
import { challengeForVerifier, createState, createVerifier, buildConnectUrl, parseCallback } from '@main/platform/auth-pkce';
import { normalizeBaseUrl } from '@main/platform/platform-url';
import { extractPremiumArchive, inspectPremiumArchive } from '@main/platform/premium-archive';
import { installArchive, listInstalled, removeExpired } from '@main/platform/premium-store';
import { getPlatformBaseUrl, setPlatformBaseUrl } from '@main/platform/platform-store';
import { writePreference } from '@main/db/repositories/settings.repository';

function createDatabase(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db);
  return db;
}

function skillZip(entries: Record<string, string>): Buffer {
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(entries).map(([name, value]) => [name, strToU8(value)]))));
}

describe('platform auth helpers', () => {
  it('creates a PKCE challenge from the verifier', () => {
    const verifier = createVerifier();
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    const challenge = challengeForVerifier(verifier);
    expect(challenge).toHaveLength(43);
    expect(challengeForVerifier(verifier)).toBe(challenge);
    expect(createState().length).toBeGreaterThanOrEqual(8);
  });

  it('builds the connect URL and validates callback state', () => {
    const url = new URL(
      buildConnectUrl('https://platform.example.com', 'http://127.0.0.1:45678/callback', 'state-1234', 'challenge'),
    );
    expect(url.pathname).toBe('/connect');
    expect(url.searchParams.get('redirect_uri')).toBe('http://127.0.0.1:45678/callback');
    expect(parseCallback('http://127.0.0.1:45678/callback?code=abc&state=state-1234', 'state-1234')).toEqual({
      code: 'abc',
      state: 'state-1234',
    });
    expect(() => parseCallback('http://127.0.0.1:45678/callback?code=abc&state=wrong', 'state-1234')).toThrow();
    expect(() => parseCallback('http://127.0.0.1:45678/other?code=abc&state=state-1234', 'state-1234')).toThrow();
  });
});

describe('platform URL validation', () => {
  it('accepts https and localhost http', () => {
    expect(normalizeBaseUrl('https://platform.example.com/')).toBe('https://platform.example.com');
    expect(normalizeBaseUrl('http://127.0.0.1:58122')).toBe('http://127.0.0.1:58122');
    expect(normalizeBaseUrl('http://localhost:58122/')).toBe('http://localhost:58122');
  });

  it('rejects unsafe or malformed URLs', () => {
    expect(() => normalizeBaseUrl('http://example.com')).toThrow();
    expect(() => normalizeBaseUrl('ftp://example.com')).toThrow();
    expect(() => normalizeBaseUrl('https://example.com/path')).toThrow();
    expect(() => normalizeBaseUrl('not-a-url')).toThrow();
    expect(() => normalizeBaseUrl('https://user:pass@example.com')).toThrow();
  });
});

describe('platform default base URL', () => {
  const hosted = 'https://mayacodeplatform.mayastranawaloka.com';

  it('uses the hosted platform by default', () => {
    const db = createDatabase();
    expect(getPlatformBaseUrl(db)).toBe(hosted);
  });

  it('honors MAYACODE_PLATFORM_URL override', () => {
    const previous = process.env['MAYACODE_PLATFORM_URL'];
    process.env['MAYACODE_PLATFORM_URL'] = 'https://platform.example.com';
    try {
      expect(getPlatformBaseUrl(createDatabase())).toBe('https://platform.example.com');
    } finally {
      if (previous === undefined) delete process.env['MAYACODE_PLATFORM_URL'];
      else process.env['MAYACODE_PLATFORM_URL'] = previous;
    }
  });

  it('migrates stored legacy local URLs once without overriding a later choice', () => {
    const db = createDatabase();
    setPlatformBaseUrl(db, 'http://127.0.0.1:8080');
    expect(getPlatformBaseUrl(db)).toBe(hosted);
    setPlatformBaseUrl(db, 'http://127.0.0.1:8080');
    expect(getPlatformBaseUrl(db)).toBe('http://127.0.0.1:8080');
  });

  it('migrates the old 58122 local default even after the old migration marker', () => {
    const db = createDatabase();
    setPlatformBaseUrl(db, 'http://127.0.0.1:58122');
    writePreference(db, 'platform.baseUrlMigrated58122', '1');
    expect(getPlatformBaseUrl(db)).toBe(hosted);
    setPlatformBaseUrl(db, 'http://localhost:58122');
    expect(getPlatformBaseUrl(db)).toBe('http://localhost:58122');
  });
});

describe('premium archive validation', () => {
  it('extracts one skill folder', async () => {
    const archive = inspectPremiumArchive(
      skillZip({
        'premium/SKILL.md': '---\nname: premium\n---\n# Skill\n',
        'premium/references/guide.md': 'reference',
      }),
    );
    expect(archive.root).toBe('premium');
    expect(archive.files.map((file) => file.path)).toEqual(['SKILL.md', 'references/guide.md']);
    const target = await mkdtemp(join(tmpdir(), 'mayacode-premium-extract-'));
    try {
      await extractPremiumArchive(archive, target);
      expect(await readFile(join(target, 'SKILL.md'), 'utf8')).toContain('# Skill');
      expect(await readFile(join(target, 'references', 'guide.md'), 'utf8')).toBe('reference');
    } finally {
      await rm(target, { recursive: true, force: true });
    }
  });

  it('rejects unsafe archives', () => {
    expect(() => inspectPremiumArchive(skillZip({ 'premium/../evil.md': 'x', 'premium/SKILL.md': 'x' }))).toThrow();
    expect(() => inspectPremiumArchive(skillZip({ 'one/SKILL.md': 'x', 'two/SKILL.md': 'x' }))).toThrow();
    expect(() => inspectPremiumArchive(skillZip({ 'premium/reference.md': 'x' }))).toThrow();
    expect(() => inspectPremiumArchive(skillZip({ 'premium/SKILL.md\\evil': 'x' }))).toThrow();
  });
});

describe('premium store expiry', () => {
  let db: DatabaseSync;
  let root: string;

  beforeEach(async () => {
    db = createDatabase();
    root = await mkdtemp(join(tmpdir(), 'mayacode-premium-store-'));
  });

  it('installs, records, and removes expired skills', async () => {
    const archive = inspectPremiumArchive(skillZip({ 'premium/SKILL.md': '---\nname: premium\n---\n' }));
    const installed = await installArchive(
      db,
      {
        skillId: 'skl_test_premium',
        slug: 'premium',
        name: 'Premium',
        version: '1.0.0',
        sha256: 'a'.repeat(64),
        bytes: 100,
        kind: 'trial',
        entitlementEndsAt: '2026-01-01T00:00:00.000Z',
      },
      archive,
      root,
    );
    expect(installed.skillId).toBe('skl_test_premium');
    expect(listInstalled(db)).toHaveLength(1);
    expect(await readFile(join(root, 'skl_test_premium', 'SKILL.md'), 'utf8')).toContain('name: premium');

    const removed = await removeExpired(db, new Date('2026-02-01T00:00:00.000Z'), root);
    expect(removed).toEqual(['skl_test_premium']);
    expect(listInstalled(db)).toHaveLength(0);
    await expect(readFile(join(root, 'skl_test_premium', 'SKILL.md'))).rejects.toThrow();
  });

  it('keeps active skills', async () => {
    const archive = inspectPremiumArchive(skillZip({ 'premium/SKILL.md': '---\nname: premium\n---\n' }));
    await installArchive(
      db,
      {
        skillId: 'skl_test_active',
        slug: 'premium',
        name: 'Premium',
        version: '1.0.0',
        sha256: 'b'.repeat(64),
        bytes: 100,
        kind: 'paid',
        entitlementEndsAt: '2027-01-01T00:00:00.000Z',
      },
      archive,
      root,
    );
    const removed = await removeExpired(db, new Date('2026-02-01T00:00:00.000Z'), root);
    expect(removed).toHaveLength(0);
    expect(listInstalled(db)).toHaveLength(1);
  });
});


describe('agenticway premium merge', () => {
  it('loads free and premium skills together', async () => {
    const freeRoot = await mkdtemp(join(tmpdir(), 'mayacode-free-'));
    const premiumRoot = await mkdtemp(join(tmpdir(), 'mayacode-premium-'));
    try {
      await mkdir(join(freeRoot, 'skills', 'free-skill'), { recursive: true });
      await writeFile(join(freeRoot, 'AGENTS.md'), '# Rules\n');
      await writeFile(join(freeRoot, 'skills', 'free-skill', 'SKILL.md'), '---\nname: free-skill\ndescription: Free\n---\n');
      await mkdir(join(premiumRoot, 'skl_premium'), { recursive: true });
      await writeFile(join(premiumRoot, 'skl_premium', 'SKILL.md'), '---\nname: premium-skill\ndescription: Premium\n---\nPremium body\n');

      const bundle = await loadAgenticway(freeRoot, premiumRoot);
      expect(bundle.skills.map((skill) => skill.name)).toEqual(['free-skill', 'premium-skill']);
      expect(bundle.premiumSkillCount).toBe(1);
      expect((await readSkill(bundle, 'premium-skill'))).toContain('Premium body');
      const status = toAgenticwayStatus(bundle);
      expect(status.skillCount).toBe(2);
      expect(status.premiumSkillCount).toBe(1);
    } finally {
      await rm(freeRoot, { recursive: true, force: true });
      await rm(premiumRoot, { recursive: true, force: true });
    }
  });
});

describe('locked premium catalog', () => {
  it('lists locked skills without allowing load_skill', async () => {
    const freeRoot = await mkdtemp(join(tmpdir(), 'mayacode-free-locked-'));
    const premiumRoot = await mkdtemp(join(tmpdir(), 'mayacode-premium-locked-'));
    try {
      await mkdir(join(freeRoot, 'skills', 'free-skill'), { recursive: true });
      await writeFile(join(freeRoot, 'AGENTS.md'), '# Global rules\nAlways ground claims.\n');
      await writeFile(join(freeRoot, 'skills', 'free-skill', 'SKILL.md'), '---\nname: free-skill\ndescription: Free\n---\n');
      const catalog: CatalogSkill[] = [{
        id: 'skl_verification',
        slug: 'verification-evidence-packages',
        name: 'Verification Evidence Packages',
        summary: 'Sealed visual evidence and PDF reports.',
        description: 'Sealed visual evidence and PDF reports.',
        priceIdr: 499000,
        trialDays: 0,
        version: '1.0.0',
      }];
      const bundle = await loadAgenticway(freeRoot, premiumRoot, catalog);
      expect(bundle.skills.map((skill) => skill.name)).toEqual(['free-skill', 'Verification Evidence Packages']);
      expect(bundle.lockedSkillCount).toBe(1);
      expect(bundle.skills[1]?.access).toBe('locked');
      await expect(readSkill(bundle, 'Verification Evidence Packages')).rejects.toThrow(/locked/i);
      await expect(readSkillFile(bundle, 'Verification Evidence Packages', 'references/guide.md')).rejects.toThrow(/locked/i);
      const instructions = await buildInstructions({ projectName: 'Demo', projectPath: freeRoot, activeFilePath: null }, bundle);
      expect(instructions).toContain('Always ground claims.');
      expect(instructions).toContain('locked, Rp 499.000/month');
      expect(instructions).toContain('Never pretend to use a locked skill');
      expect(instructions).toContain('Pass `file` with a relative path');
    } finally {
      await rm(freeRoot, { recursive: true, force: true });
      await rm(premiumRoot, { recursive: true, force: true });
    }
  });
});

describe('skill resources', () => {
  it('lists bundled files and reads contained resources only', async () => {
    const freeRoot = await mkdtemp(join(tmpdir(), 'mayacode-free-resources-'));
    const outsideRoot = await mkdtemp(join(tmpdir(), 'mayacode-outside-resources-'));
    const skillRoot = join(freeRoot, 'skills', 'alpha');
    try {
      await mkdir(join(skillRoot, 'references'), { recursive: true });
      await mkdir(join(skillRoot, 'scripts'), { recursive: true });
      await writeFile(join(freeRoot, 'AGENTS.md'), '# Rules\n');
      await writeFile(join(skillRoot, 'SKILL.md'), '---\nname: alpha\ndescription: Alpha skill\n---\n\n# Alpha\n\nUse the references.\n');
      await writeFile(join(skillRoot, 'references', 'guide.md'), 'Reference body\n');
      await writeFile(join(skillRoot, 'scripts', 'run.sh'), '#!/usr/bin/env bash\necho ok\n');
      await writeFile(join(skillRoot, 'binary.bin'), Buffer.from([0x41, 0x00, 0x42]));
      await writeFile(join(skillRoot, 'large.txt'), 'x'.repeat(600 * 1024));
      await writeFile(join(skillRoot, '.hidden.md'), 'hidden\n');
      await writeFile(join(outsideRoot, 'secret.txt'), 'outside secret\n');
      await symlink(join(outsideRoot, 'secret.txt'), join(skillRoot, 'references', 'escape.md'));

      const bundle = await loadAgenticway(freeRoot);
      const instructions = await readSkill(bundle, 'alpha');
      expect(instructions).toContain('Use the references.');
      expect(instructions).toContain(`Base directory: ${skillRoot}`);
      expect(instructions).toContain('- references/guide.md');
      expect(instructions).toContain('- scripts/run.sh');
      expect(instructions).not.toContain('.hidden.md');

      expect(await readSkillFile(bundle, 'alpha', 'references/guide.md')).toBe('Reference body\n');
      expect(await readSkillFile(bundle, 'alpha', 'scripts/run.sh')).toContain('echo ok');
      await expect(readSkillFile(bundle, 'alpha', '../secret.txt')).rejects.toThrow(/Invalid skill file path/);
      await expect(readSkillFile(bundle, 'alpha', 'references/../../secret.txt')).rejects.toThrow(/Invalid skill file path/);
      await expect(readSkillFile(bundle, 'alpha', '/etc/passwd')).rejects.toThrow(/relative/);
      await expect(readSkillFile(bundle, 'alpha', 'references/escape.md')).rejects.toThrow(/escapes/);
      await expect(readSkillFile(bundle, 'alpha', 'references')).rejects.toThrow(/not a regular file/);
      await expect(readSkillFile(bundle, 'alpha', 'missing.md')).rejects.toThrow(/Unknown skill file/);
      await expect(readSkillFile(bundle, 'alpha', 'binary.bin')).rejects.toThrow(/binary/);
      await expect(readSkillFile(bundle, 'alpha', 'large.txt')).rejects.toThrow(/too large/);
      await expect(readSkillFile(bundle, 'alpha', '.git/config')).rejects.toThrow(/Invalid skill file path/);
    } finally {
      await rm(freeRoot, { recursive: true, force: true });
      await rm(outsideRoot, { recursive: true, force: true });
    }
  });
});
