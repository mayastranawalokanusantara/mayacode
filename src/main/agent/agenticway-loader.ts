import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { AgenticwayStatus } from '@shared/contracts/common.contract';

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

export async function readSkill(bundle: AgenticwayBundle, name: string): Promise<string> {
  const skill = bundle.skills.find((item) => item.name === name || item.directory === name);
  if (!skill) {
    throw new Error(`Unknown skill: ${name}`);
  }
  if (skill.access === 'locked') {
    throw new Error(`Skill "${skill.name}" is locked. Purchase it from the Skills page first.`);
  }
  return readFile(join(skill.root, 'SKILL.md'), 'utf8');
}
