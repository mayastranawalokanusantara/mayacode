import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { AgenticwayStatus } from '@shared/contracts/common.contract';

export type SkillMeta = {
  name: string;
  description: string;
  directory: string;
};

export type AgenticwayBundle = {
  installed: boolean;
  path: string;
  rules: string;
  skills: SkillMeta[];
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

export async function loadAgenticway(bundlePath: string): Promise<AgenticwayBundle> {
  const empty: AgenticwayBundle = { installed: false, path: bundlePath, rules: '', skills: [] };
  try {
    const info = await stat(bundlePath);
    if (!info.isDirectory()) {
      return { ...empty, error: 'Rules path is not a directory' };
    }
    const rules = await readFile(join(bundlePath, 'AGENTS.md'), 'utf8');
    const skillsDir = join(bundlePath, 'skills');
    const entries = await readdir(skillsDir, { withFileTypes: true });
    const skills: SkillMeta[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }
      const skillFile = join(skillsDir, entry.name, 'SKILL.md');
      try {
        const source = await readFile(skillFile, 'utf8');
        const meta = parseFrontmatter(source);
        skills.push({
          name: meta.name ?? entry.name,
          description: meta.description ?? '',
          directory: entry.name,
        });
      } catch {
        continue;
      }
    }
    skills.sort((a, b) => a.name.localeCompare(b.name));
    return { installed: true, path: bundlePath, rules, skills };
  } catch (error) {
    return {
      ...empty,
      error: error instanceof Error ? error.message : 'Rules bundle is not readable',
    };
  }
}

export function toAgenticwayStatus(bundle: AgenticwayBundle): AgenticwayStatus {
  return {
    installed: bundle.installed,
    path: bundle.path,
    ruleBytes: Buffer.byteLength(bundle.rules, 'utf8'),
    skillCount: bundle.skills.length,
    ...(bundle.error ? { error: bundle.error } : {}),
  };
}

export async function readSkill(bundle: AgenticwayBundle, name: string): Promise<string> {
  const skill = bundle.skills.find((item) => item.name === name || item.directory === name);
  if (!skill) {
    throw new Error(`Unknown skill: ${name}`);
  }
  return readFile(join(bundle.path, 'skills', skill.directory, 'SKILL.md'), 'utf8');
}
