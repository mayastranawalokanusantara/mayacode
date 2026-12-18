import { createHash } from 'node:crypto';
import { shell } from 'electron';
import type {
  PlatformCatalog,
  PlatformCheckout,
  PlatformInstallResult,
  PlatformSkill,
  PlatformStatus,
  PlatformSyncResult,
  WorkspaceAccess,
} from '@shared/contracts/platform.contract';
import {
  WORKSPACE_DEFAULT_PRICE_IDR,
  WORKSPACE_DEFAULT_TRIAL_DAYS,
  WORKSPACE_SKILL_NAME,
  WORKSPACE_SKILL_SLUG,
} from '@shared/lib/file-kind';
import type { Database } from '../db/database';
import { ServiceError } from '../errors';
import { logger } from '../logging/logger';
import type { AgenticwayService } from '../agent/agenticway-service';
import { loginWithBrowser } from './auth-flow';
import { PlatformClient, PlatformApiError, type PlatformCatalogItems } from './platform-client';
import { inspectPremiumArchive } from './premium-archive';
import {
  findInstalled,
  installArchive,
  listInstalled,
  removeAll,
  removeExpired,
  removeInstalled,
  updateEntitlement,
} from './premium-store';
import {
  clearSession,
  getAccount,
  getAppToken,
  getLastSyncAt,
  getPlatformBaseUrl,
  getDeviceId,
  setAccount,
  setAppToken,
  setLastSyncAt,
  setPlatformBaseUrl,
} from './platform-store';

export class PlatformService {
  private client: PlatformClient;

  constructor(
    private readonly db: Database,
    private readonly agenticway: AgenticwayService,
  ) {
    this.client = new PlatformClient(getPlatformBaseUrl(db));
  }

  status(): PlatformStatus {
    const token = getAppToken(this.db);
    const account = getAccount(this.db);
    return {
      signedIn: Boolean(token && account),
      account,
      baseUrl: getPlatformBaseUrl(this.db),
      lastSyncAt: getLastSyncAt(this.db),
    };
  }

  async login(): Promise<PlatformStatus> {
    const baseUrl = getPlatformBaseUrl(this.db);
    this.client = new PlatformClient(baseUrl);
    const result = await loginWithBrowser(baseUrl, this.client);
    setAppToken(this.db, result.token);
    const account = await this.client.me(result.token);
    setAccount(this.db, account);
    await this.sync().catch((error) => {
      logger.warn('initial platform sync failed', error instanceof Error ? error.message : String(error));
    });
    return this.status();
  }

  async logout(): Promise<PlatformStatus> {
    clearSession(this.db);
    const removed = await removeAll(this.db);
    if (removed.length > 0) {
      await this.agenticway.reload();
    }
    return this.status();
  }

  async setBaseUrl(raw: string): Promise<PlatformStatus> {
    const next = setPlatformBaseUrl(this.db, raw);
    clearSession(this.db);
    await removeAll(this.db);
    await this.agenticway.reload();
    this.client = new PlatformClient(next);
    return this.status();
  }

  async catalog(): Promise<PlatformCatalog> {
    const token = this.tokenOrNull();
    let items: PlatformCatalogItems = { skills: [], features: [] };
    try {
      items = token ? await this.client.catalog(token) : await this.client.publicCatalog();
      this.cacheCatalog(items);
    } catch (error) {
      if (token && error instanceof PlatformApiError && error.status === 401) {
        await this.forgetSession();
      }
      const cached = this.loadCachedCatalog();
      if (cached.skills.length === 0 && cached.features.length === 0) {
        throw error;
      }
      items = cached;
    }
    await this.agenticway.reload();
    const counts = await this.agenticwayCounts();
    return {
      status: this.status(),
      skills: this.mergeInstalled(items.skills),
      features: this.mergeInstalled(items.features),
      workspace: this.workspaceAccess(),
      freeSkillCount: counts.free,
      premiumSkillCount: counts.premium,
      lastSyncAt: getLastSyncAt(this.db),
    };
  }

  async refreshCatalog(): Promise<PlatformCatalog> {
    return this.catalog();
  }

  workspaceAccess(): WorkspaceAccess {
    const token = this.tokenOrNull();
    const row = this.db
      .prepare('SELECT skill_id, slug, name, price_idr, trial_days, access_active, access_source, access_ends_at, trial_available FROM premium_catalog WHERE slug = ?')
      .get(WORKSPACE_SKILL_SLUG) as unknown as
      | {
          skill_id: string;
          slug: string;
          name: string;
          price_idr: number;
          trial_days: number;
          access_active: number;
          access_source: string;
          access_ends_at: string | null;
          trial_available: number;
        }
      | undefined;
    if (!row) {
      return {
        active: false,
        source: 'none',
        skillId: null,
        skillName: WORKSPACE_SKILL_NAME,
        priceIdr: WORKSPACE_DEFAULT_PRICE_IDR,
        trialAvailable: true,
        trialDays: WORKSPACE_DEFAULT_TRIAL_DAYS,
      };
    }
    const endsAt = row.access_ends_at ?? undefined;
    const notExpired = endsAt ? Date.parse(endsAt) > Date.now() : false;
    const active = Boolean(token) && row.access_active === 1 && notExpired;
    const source = active ? (row.access_source === 'trial' ? 'trial' : row.access_source === 'paid' ? 'paid' : 'none') : 'none';
    return {
      active,
      source,
      ...(endsAt ? { endsAt } : {}),
      skillId: row.skill_id,
      skillName: row.name || WORKSPACE_SKILL_NAME,
      priceIdr: row.price_idr || WORKSPACE_DEFAULT_PRICE_IDR,
      trialAvailable: row.trial_available === 1,
      trialDays: row.trial_days,
    };
  }

  private cacheCatalog(items: PlatformCatalogItems): void {
    const now = new Date().toISOString();
    const insert = this.db.prepare(`INSERT INTO premium_catalog
      (skill_id, slug, name, kind, summary, description, price_idr, trial_days, version, updated_at,
       access_active, access_source, access_ends_at, trial_available)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(skill_id) DO UPDATE SET
        slug = excluded.slug, name = excluded.name, kind = excluded.kind, summary = excluded.summary,
        description = excluded.description, price_idr = excluded.price_idr,
        trial_days = excluded.trial_days, version = excluded.version, updated_at = excluded.updated_at,
        access_active = excluded.access_active, access_source = excluded.access_source,
        access_ends_at = excluded.access_ends_at, trial_available = excluded.trial_available`);
    this.db.exec('BEGIN');
    try {
      this.db.prepare('DELETE FROM premium_catalog').run();
      for (const item of [...items.skills, ...items.features]) {
        insert.run(
          item.id,
          item.slug,
          item.name,
          item.kind,
          item.summary,
          item.description,
          item.priceIdr,
          item.trialDays,
          item.version,
          now,
          item.access.active ? 1 : 0,
          item.access.source,
          item.access.endsAt ?? null,
          item.access.trialAvailable ? 1 : 0,
        );
      }
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      logger.warn('premium catalog cache failed', error instanceof Error ? error.message : String(error));
    }
  }

  private loadCachedCatalog(): PlatformCatalogItems {
    const rows = this.db.prepare('SELECT skill_id, slug, name, kind, summary, description, price_idr, trial_days, version, access_active, access_source, access_ends_at, trial_available FROM premium_catalog ORDER BY name').all() as unknown as Array<{
      skill_id: string;
      slug: string;
      name: string;
      kind: string;
      summary: string;
      description: string;
      price_idr: number;
      trial_days: number;
      version: string;
      access_active: number;
      access_source: string;
      access_ends_at: string | null;
      trial_available: number;
    }>;
    const token = this.tokenOrNull();
    const items: PlatformCatalogItems = { skills: [], features: [] };
    for (const row of rows) {
      const endsAt = row.access_ends_at ?? undefined;
      const active = Boolean(token) && row.access_active === 1 && Boolean(endsAt) && Date.parse(endsAt as string) > Date.now();
      const skill: PlatformSkill = {
        id: row.skill_id,
        slug: row.slug,
        name: row.name,
        kind: row.kind === 'feature' ? 'feature' : 'skill',
        summary: row.summary,
        description: row.description,
        priceIdr: row.price_idr,
        trialDays: row.trial_days,
        version: row.version,
        access: {
          skillId: row.skill_id,
          active,
          source: active ? (row.access_source === 'trial' ? 'trial' : row.access_source === 'paid' ? 'paid' : 'none') : 'none',
          ...(active && endsAt ? { endsAt } : {}),
          trialAvailable: row.trial_available === 1,
          trialDays: row.trial_days,
        },
      };
      if (skill.kind === 'feature') items.features.push(skill);
      else items.skills.push(skill);
    }
    return items;
  }

  async trial(skillId: string): Promise<PlatformCatalog> {
    const token = this.requireToken();
    await this.client.startTrial(token, skillId);
    return this.catalog();
  }

  async checkout(skillId: string): Promise<PlatformCheckout> {
    const token = this.requireToken();
    const order = await this.client.checkout(token, skillId);
    if (!order.paymentUrl) {
      throw new ServiceError('PLATFORM_UNREACHABLE', 'The platform did not return a payment URL');
    }
    return {
      orderId: order.id,
      provider: order.provider,
      paymentUrl: order.paymentUrl,
      amountIdr: order.amountIdr,
      skillName: order.skillName,
    };
  }

  async install(skillId: string): Promise<PlatformInstallResult> {
    const token = this.requireToken();
    const catalog = await this.client.catalog(token);
    const skill = catalog.skills.find((entry) => entry.id === skillId);
    if (!skill) {
      throw new ServiceError('NOT_FOUND', 'The skill is not available on the platform');
    }
    if (!skill.access.active || !skill.access.endsAt) {
      throw new ServiceError('PLATFORM_NO_ACCESS', 'Active access is required before installing this skill');
    }
    const download = await this.client.download(token, skillId);
    const actualHash = createHash('sha256').update(download.data).digest('hex');
    if (actualHash !== download.sha256) {
      throw new ServiceError('PLATFORM_INTEGRITY', 'The downloaded skill failed its SHA-256 check');
    }
    if (download.version !== skill.version) {
      throw new ServiceError('PLATFORM_INTEGRITY', 'The downloaded skill version does not match the catalog');
    }
    const archive = inspectPremiumArchive(download.data);
    const installed = await installArchive(
      this.db,
      {
        skillId: skill.id,
        slug: skill.slug,
        name: skill.name,
        version: download.version,
        sha256: download.sha256,
        bytes: download.bytes,
        kind: skill.access.source === 'paid' ? 'paid' : 'trial',
        entitlementEndsAt: skill.access.endsAt,
      },
      archive,
    );
    await this.client.reportInstall(token, skillId, getDeviceId(this.db), download.version).catch((error) => {
      logger.warn('install report failed', error instanceof Error ? error.message : String(error));
    });
    await this.agenticway.reload();
    const status = await this.agenticway.status();
    return { installed, skillCount: status.skillCount };
  }

  async uninstall(skillId: string): Promise<PlatformSyncResult> {
    await removeInstalled(this.db, skillId);
    await this.agenticway.reload();
    return {
      status: this.status(),
      removed: [skillId],
      installed: listInstalled(this.db),
    };
  }

  async sync(): Promise<PlatformSyncResult> {
    const removed = await removeExpired(this.db);
    const token = this.tokenOrNull();
    if (!token) {
      const all = await removeAll(this.db);
      if (all.length > 0) {
        await this.agenticway.reload();
      }
      return {
        status: this.status(),
        removed: [...new Set([...removed, ...all])],
        installed: listInstalled(this.db),
      };
    }
    try {
      const entitlements = await this.client.entitlements(token);
      const active = new Map(
        entitlements
          .filter((entry) => entry.active && Date.parse(entry.endsAt) > Date.now())
          .map((entry) => [entry.skillId, entry]),
      );
      const installed = listInstalled(this.db);
      let changed = removed.length > 0;
      for (const skill of installed) {
        const entitlement = active.get(skill.skillId);
        if (!entitlement) {
          await removeInstalled(this.db, skill.skillId);
          removed.push(skill.skillId);
          changed = true;
          continue;
        }
        if (entitlement.endsAt !== skill.entitlementEndsAt || entitlement.kind !== skill.kind) {
          await updateEntitlement(this.db, skill.skillId, entitlement.kind, entitlement.endsAt);
          changed = true;
        }
      }
      setLastSyncAt(this.db, new Date().toISOString());
      if (changed) {
        await this.agenticway.reload();
      }
      return {
        status: this.status(),
        removed,
        installed: listInstalled(this.db),
      };
    } catch (error) {
      if (error instanceof PlatformApiError && error.status === 401) {
        await this.forgetSession();
      }
      logger.warn('platform sync failed', error instanceof Error ? error.message : String(error));
      return {
        status: this.status(),
        removed,
        installed: listInstalled(this.db),
        error: error instanceof Error ? error.message : 'Platform sync failed',
      };
    }
  }

  async expireLocal(): Promise<string[]> {
    const removed = await removeExpired(this.db);
    if (removed.length > 0) {
      await this.agenticway.reload();
    }
    return removed;
  }

  openExternal(url: string): Promise<void> {
    return shell.openExternal(url);
  }

  private requireToken(): string {
    const token = this.tokenOrNull();
    if (!token) {
      throw new ServiceError('PLATFORM_UNAUTHORIZED', 'Sign in to Mayacode Platform first');
    }
    return token;
  }

  private tokenOrNull(): string | null {
    const token = getAppToken(this.db);
    return token && getAccount(this.db) ? token : null;
  }

  private mergeInstalled(skills: PlatformSkill[]): PlatformSkill[] {
    return skills.map((skill) => {
      const installed = findInstalled(this.db, skill.id);
      return installed ? { ...skill, installed } : skill;
    });
  }

  private async agenticwayCounts(): Promise<{ free: number; premium: number }> {
    const status = await this.agenticway.status();
    return {
      free: Math.max(0, status.skillCount - status.premiumSkillCount - status.lockedSkillCount),
      premium: status.premiumSkillCount + status.lockedSkillCount,
    };
  }

  private async forgetSession(): Promise<void> {
    clearSession(this.db);
    await removeAll(this.db);
    await this.agenticway.reload();
  }
}
