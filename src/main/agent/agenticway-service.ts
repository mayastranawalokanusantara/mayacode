import { loadAgenticway, toAgenticwayStatus, type AgenticwayBundle, type CatalogSkill } from './agenticway-loader';
import type { AgenticwayStatus } from '@shared/contracts/common.contract';
import type { Database } from '../db/database';

export class AgenticwayService {
  private cache: AgenticwayBundle | null = null;

  constructor(
    private readonly bundlePath: string,
    private readonly premiumPath: string,
    private readonly db: Database,
  ) {}

  async current(): Promise<AgenticwayBundle> {
    if (!this.cache) {
      this.cache = await loadAgenticway(this.bundlePath, this.premiumPath, this.catalog());
    }
    return this.cache;
  }

  async reload(): Promise<AgenticwayBundle> {
    this.cache = await loadAgenticway(this.bundlePath, this.premiumPath, this.catalog());
    return this.cache;
  }

  async status(): Promise<AgenticwayStatus> {
    return toAgenticwayStatus(await this.current());
  }

  private catalog(): CatalogSkill[] {
    const rows = this.db.prepare("SELECT skill_id, slug, name, summary, description, price_idr, trial_days, version FROM premium_catalog WHERE kind != 'feature' ORDER BY name").all() as unknown as Array<{
      skill_id: string;
      slug: string;
      name: string;
      summary: string;
      description: string;
      price_idr: number;
      trial_days: number;
      version: string;
    }>;
    return rows.map((row) => ({
      id: row.skill_id,
      slug: row.slug,
      name: row.name,
      summary: row.summary,
      description: row.description,
      priceIdr: row.price_idr,
      trialDays: row.trial_days,
      version: row.version,
    }));
  }
}
