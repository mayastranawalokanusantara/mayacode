import { readFile, readdir, realpath, stat } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import type { AgenticwayStatus } from '@shared/contracts/common.contract';

const MAX_SKILL_FILE_BYTES = 512 * 1024;
const MAX_LISTED_SKILL_FILES = 100;

export type CatalogSkill = {
  id: string;
  slug: string;
  name: string;
  summary: string;
  description: string;
  priceIdr: number;
  trialDays: number;
  version: string;
};

export type SkillAccess = 'free' | 'owned' | 'locked';

export type SkillMeta = {
  name: string;
  description: string;
  directory: string;
  root: string;
  source: 'free' | 'premium';
  access: SkillAccess;
  priceIdr?: number;
  version?: string;
};

export type AgenticwayBundle = {
  installed: boolean;
  path: string;
  rules: string;
  skills: SkillMeta[];
  premiumSkillCount: number;
  lockedSkillCount: number;
  error?: string;
};

function parseFrontmatter(source: string): { name?: string; description?: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source);
  if (!match?.[1]) {
    return {};
  }
  const result: { name?: string; description?: string } = {};
  for (const line of match[1].split(/\r?\n/)) {
    const field = /^([A-Za-z_-]+):\s*(.*)$/.exec(line);
    if (!field) {
      continue;
    }
    const key = field[1];
    const value = (field[2] ?? '').trim().replace(/^["']|["']$/g, '');
    if (key === 'name') {
      result.name = value;
    }
    if (key === 'description') {
      result.description = value;
    }
  }
  return result;
}

async function readSkillMeta(root: string, directory: string, source: SkillMeta['source'], access: SkillAccess): Promise<SkillMeta | null> {
  const skillFile = join(root, directory, 'SKILL.md');
  try {
    const content = await readFile(skillFile, 'utf8');
    const meta = parseFrontmatter(content);
    return {
      name: meta.name ?? directory,
      description: meta.description ?? '',
      directory,
      root: join(root, directory),
      source,
      access,
    };
  } catch {
    return null;
  }
}

async function readSkillDirectory(root: string, source: SkillMeta['source'], access: SkillAccess): Promise<SkillMeta[]> {
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return [];
  }
  const skills: SkillMeta[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) {
      continue;
    }
    const meta = await readSkillMeta(root, entry.name, source, access);
    if (meta) {
      skills.push(meta);
    }
  }
  return skills;
}

function accessRank(access: SkillAccess): number {
  if (access === 'free') return 0;
  if (access === 'owned') return 1;
  return 2;
}

export async function loadAgenticway(
  bundlePath: string,
  premiumPath = '',
  catalog: CatalogSkill[] = [],
): Promise<AgenticwayBundle> {
  const empty: AgenticwayBundle = {
    installed: false,
    path: bundlePath,
    rules: '',
    skills: [],
    premiumSkillCount: 0,
    lockedSkillCount: 0,
  };
  let bundle = empty;
  try {
    const info = await stat(bundlePath);
    if (!info.isDirectory()) {
      bundle = { ...empty, error: 'Rules path is not a directory' };
    } else {
      const rules = await readFile(join(bundlePath, 'AGENTS.md'), 'utf8');
      const freeSkills = await readSkillDirectory(join(bundlePath, 'skills'), 'free', 'free');
      bundle = {
        installed: true,
        path: bundlePath,
        rules,
        skills: freeSkills,
        premiumSkillCount: 0,
        lockedSkillCount: 0,
      };
    }
  } catch (error) {
    bundle = {
      ...empty,
      error: error instanceof Error ? error.message : 'Rules bundle is not readable',
    };
  }

  const premiumSkills = premiumPath ? await readSkillDirectory(premiumPath, 'premium', 'owned') : [];
  const seenNames = new Set(bundle.skills.map((skill) => skill.name));
  const installedIds = new Set(premiumSkills.map((skill) => skill.directory));
  const uniquePremium = premiumSkills.filter((skill) => {
    if (seenNames.has(skill.name)) {
      return false;
    }
    seenNames.add(skill.name);
    return true;
  });
  const locked: SkillMeta[] = [];
  for (const entry of catalog) {
    if (installedIds.has(entry.id) || seenNames.has(entry.name)) {
      continue;
    }
    seenNames.add(entry.name);
    locked.push({
      name: entry.name,
      description: entry.summary || entry.description,
      directory: entry.id,
      root: '',
      source: 'premium',
      access: 'locked',
      priceIdr: entry.priceIdr,
      version: entry.version,
    });
  }
  const skills = [...bundle.skills, ...uniquePremium, ...locked].sort((a, b) => {
    const rank = accessRank(a.access) - accessRank(b.access);
    return rank !== 0 ? rank : a.name.localeCompare(b.name);
  });
  return {
    ...bundle,
    skills,
    premiumSkillCount: uniquePremium.length,
    lockedSkillCount: locked.length,
  };
}

export function toAgenticwayStatus(bundle: AgenticwayBundle): AgenticwayStatus {
  return {
    installed: bundle.installed,
    path: bundle.path,
    ruleBytes: Buffer.byteLength(bundle.rules, 'utf8'),
    skillCount: bundle.skills.length,
    premiumSkillCount: bundle.premiumSkillCount,
    lockedSkillCount: bundle.lockedSkillCount,
    ...(bundle.error ? { error: bundle.error } : {}),
  };
}

function isInside(root: string, candidate: string): boolean {
  return candidate === root || candidate.startsWith(root.endsWith(sep) ? root : `${root}${sep}`);
}

function resolveSkill(bundle: AgenticwayBundle, name: string): SkillMeta {
  const skill = bundle.skills.find((item) => item.name === name || item.directory === name);
  if (!skill) {
    throw new Error(`Unknown skill: ${name}`);
  }
  if (skill.access === 'locked') {
    throw new Error(`Skill "${skill.name}" is locked. Purchase it from the Skills page first.`);
  }
  return skill;
}

async function listSkillFiles(root: string): Promise<string[]> {
  const files: string[] = [];
  const walk = async (directory: string, prefix: string): Promise<void> => {
    if (files.length >= MAX_LISTED_SKILL_FILES) {
      return;
    }
    let entries;
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      if (files.length >= MAX_LISTED_SKILL_FILES) {
        return;
      }
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) {
        continue;
      }
      const child = join(directory, entry.name);
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(child, relative);
        continue;
      }
      if (entry.isFile() && relative !== 'SKILL.md') {
        files.push(relative);
      }
    }
  };
  await walk(root, '');
  return files;
}

function formatSkillBundle(source: string, root: string, files: string[]): string {
  const footer = [`Base directory: ${root}`];
  if (files.length > 0) {
    footer.push('Bundled files:');
    for (const file of files) {
      footer.push(`- ${file}`);
    }
    footer.push('Call load_skill with the skill name and a relative file path to read a bundled reference or script.');
  }
  return `${source.trimEnd()}\n\n---\n${footer.join('\n')}\n`;
}

export async function readSkill(bundle: AgenticwayBundle, name: string): Promise<string> {
  const skill = resolveSkill(bundle, name);
  const source = await readFile(join(skill.root, 'SKILL.md'), 'utf8');
  const files = await listSkillFiles(skill.root);
  return formatSkillBundle(source, skill.root, files);
}

export async function readSkillFile(bundle: AgenticwayBundle, name: string, relativePath: string): Promise<string> {
  const skill = resolveSkill(bundle, name);
  const raw = relativePath.trim();
  if (raw.length === 0 || raw.includes('\0')) {
    throw new Error('A skill file path is required');
  }
  if (raw.startsWith('/') || raw.startsWith('\\') || /^[A-Za-z]:/.test(raw)) {
    throw new Error('Skill file path must be relative');
  }
  const segments = raw.split(/[\\/]+/);
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..' || segment === '.git')) {
    throw new Error('Invalid skill file path');
  }
  const rootReal = await realpath(skill.root);
  const candidate = resolve(rootReal, ...segments);
  if (!isInside(rootReal, candidate)) {
    throw new Error('Skill file path escapes the skill directory');
  }
  let target: string;
  try {
    target = await realpath(candidate);
  } catch {
    throw new Error(`Unknown skill file: ${raw}`);
  }
  if (!isInside(rootReal, target)) {
    throw new Error('Skill file path escapes the skill directory');
  }
  const info = await stat(target);
  if (!info.isFile()) {
    throw new Error(`Skill file is not a regular file: ${raw}`);
  }
  if (info.size > MAX_SKILL_FILE_BYTES) {
    throw new Error(`Skill file is too large: ${raw}`);
  }
  const content = await readFile(target);
  if (content.includes(0)) {
    throw new Error(`Skill file is binary: ${raw}`);
  }
  return content.toString('utf8');
}
