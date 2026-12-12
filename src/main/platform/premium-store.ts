import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { InstalledSkill } from '@shared/contracts/platform.contract';
import type { Database } from '../db/database';
import { ServiceError } from '../errors';
import { paths } from '../paths';
import { extractPremiumArchive, type PremiumArchive } from './premium-archive';

type InstalledRow = {
  skill_id: string;
  slug: string;
  name: string;
  version: string;
  sha256: string;
  bytes: number;
  kind: 'trial' | 'paid';
  entitlement_ends_at: string;
  installed_at: string;
  updated_at: string;
};

export function listInstalled(db: Database): InstalledSkill[] {
  const rows = db.prepare('SELECT * FROM premium_skills ORDER BY name').all() as unknown as InstalledRow[];
  return rows.map(toInstalled);
}

export function findInstalled(db: Database, skillId: string): InstalledSkill | null {
  const row = db.prepare('SELECT * FROM premium_skills WHERE skill_id = ?').get(skillId) as unknown as
    | InstalledRow
    | undefined;
  return row ? toInstalled(row) : null;
}

export async function installArchive(
  db: Database,
  input: {
    skillId: string;
    slug: string;
    name: string;
    version: string;
    sha256: string;
    bytes: number;
    kind: 'trial' | 'paid';
    entitlementEndsAt: string;
  },
  archive: PremiumArchive,
  root = paths.premiumSkills,
): Promise<InstalledSkill> {
  assertSkillId(input.skillId);
  await mkdir(root, { recursive: true, mode: 0o700 });
  const temporary = join(root, `.tmp-${randomUUID()}`);
  const target = join(root, input.skillId);
  try {
    await extractPremiumArchive(archive, temporary);
    await rm(target, { recursive: true, force: true });
    await rename(temporary, target);
  } catch (error) {
    await rm(temporary, { recursive: true, force: true }).catch(() => undefined);
    throw error;
  }
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO premium_skills(skill_id, slug, name, version, sha256, bytes, kind, entitlement_ends_at, installed_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(skill_id) DO UPDATE SET
       slug = excluded.slug,
       name = excluded.name,
       version = excluded.version,
       sha256 = excluded.sha256,
       bytes = excluded.bytes,
       kind = excluded.kind,
       entitlement_ends_at = excluded.entitlement_ends_at,
       updated_at = excluded.updated_at`,
  ).run(
    input.skillId,
    input.slug,
    input.name,
    input.version,
    input.sha256,
    input.bytes,
    input.kind,
    input.entitlementEndsAt,
    now,
    now,
  );
  const installed = findInstalled(db, input.skillId);
  if (!installed) {
    throw new ServiceError('INTERNAL', 'Installed skill metadata was not saved');
  }
  return installed;
}

export async function removeInstalled(
  db: Database,
  skillId: string,
  root = paths.premiumSkills,
): Promise<void> {
  assertSkillId(skillId);
  await rm(join(root, skillId), { recursive: true, force: true });
  db.prepare('DELETE FROM premium_skills WHERE skill_id = ?').run(skillId);
}

export async function removeExpired(db: Database, now = new Date(), root = paths.premiumSkills): Promise<string[]> {
  const installed = listInstalled(db);
  const removed: string[] = [];
  for (const skill of installed) {
    const endsAt = Date.parse(skill.entitlementEndsAt);
    if (!Number.isFinite(endsAt) || endsAt <= now.getTime()) {
      await removeInstalled(db, skill.skillId, root);
      removed.push(skill.skillId);
    }
  }
  return removed;
}

export async function removeAll(db: Database, root = paths.premiumSkills): Promise<string[]> {
  const installed = listInstalled(db);
  for (const skill of installed) {
    await removeInstalled(db, skill.skillId, root);
  }
  return installed.map((skill) => skill.skillId);
}

export async function updateEntitlement(
  db: Database,
  skillId: string,
  kind: 'trial' | 'paid',
  entitlementEndsAt: string,
): Promise<void> {
  db.prepare('UPDATE premium_skills SET kind = ?, entitlement_ends_at = ?, updated_at = ? WHERE skill_id = ?').run(
    kind,
    entitlementEndsAt,
    new Date().toISOString(),
    skillId,
  );
}

function assertSkillId(skillId: string): void {
  if (!/^[A-Za-z0-9_-]{3,80}$/.test(skillId)) {
    throw new ServiceError('INVALID_INPUT', 'Skill id is not valid');
  }
}

function toInstalled(row: InstalledRow): InstalledSkill {
  return {
    skillId: row.skill_id,
    slug: row.slug,
    name: row.name,
    version: row.version,
    sha256: row.sha256,
    bytes: row.bytes,
    kind: row.kind,
    entitlementEndsAt: row.entitlement_ends_at,
    installedAt: row.installed_at,
    updatedAt: row.updated_at,
  };
}
