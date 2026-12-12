import { loadAgenticway, toAgenticwayStatus, type AgenticwayBundle } from './agenticway-loader';
import type { AgenticwayStatus } from '@shared/contracts/common.contract';

export class AgenticwayService {
  private cache: AgenticwayBundle | null = null;

  constructor(
    private readonly bundlePath: string,
    private readonly premiumPath: string,
  ) {}

  async current(): Promise<AgenticwayBundle> {
    if (!this.cache) {
      this.cache = await loadAgenticway(this.bundlePath, this.premiumPath);
    }
    return this.cache;
  }

  async reload(): Promise<AgenticwayBundle> {
    this.cache = await loadAgenticway(this.bundlePath, this.premiumPath);
    return this.cache;
  }

  async status(): Promise<AgenticwayStatus> {
    return toAgenticwayStatus(await this.current());
  }
}
