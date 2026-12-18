import { createHash } from 'node:crypto';
import type { PlatformAccount, PlatformSkill } from '@shared/contracts/platform.contract';
import { ServiceError } from '../errors';

type ExchangeResponse = {
  token: string;
  expiresAt: string;
  user: PlatformAccount;
};

export type PlatformCatalogItems = {
  skills: PlatformSkill[];
  features: PlatformSkill[];
};

type SkillRecord = Omit<PlatformSkill, 'kind'> & { kind?: PlatformSkill['kind'] };

type CatalogResponse = {
  skills?: SkillRecord[];
  features?: SkillRecord[];
};

type PublicCatalogSkill = {
  id: string;
  slug: string;
  name: string;
  kind?: PlatformSkill['kind'];
  summary: string;
  description: string;
  priceIdr: number;
  trialDays: number;
  version: string;
  coverUrl?: string;
  updatedAt: string;
};

type PublicCatalogResponse = {
  skills?: PublicCatalogSkill[];
  features?: PublicCatalogSkill[];
};

type CheckoutResponse = {
  order: {
    id: string;
    skillName: string;
    amountIdr: number;
    provider: 'manual' | 'xendit';
    paymentUrl: string;
  };
  checkoutUrl?: string;
};

type EntitlementResponse = {
  entitlements: Array<{
    skillId: string;
    skillName: string;
    version: string;
    kind: 'trial' | 'paid';
    startsAt: string;
    endsAt: string;
    active: boolean;
  }>;
};

export class PlatformApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'PlatformApiError';
    this.status = status;
    this.code = code;
  }
}

export class PlatformClient {
  constructor(private readonly baseUrl: string) {}

  exchange(code: string, verifier: string): Promise<ExchangeResponse> {
    return this.request<ExchangeResponse>('/api/app/auth/exchange', {
      method: 'POST',
      body: { code, verifier },
    });
  }

  me(token: string): Promise<PlatformAccount> {
    return this.request<PlatformAccount>('/api/app/me', { token });
  }

  catalog(token: string): Promise<PlatformCatalogItems> {
    return this.request<CatalogResponse>('/api/app/catalog', { token }).then((value) => ({
      skills: (value.skills ?? []).map((skill) => ({ ...skill, kind: 'skill' as const })),
      features: (value.features ?? []).map((feature) => ({ ...feature, kind: 'feature' as const })),
    }));
  }

  publicCatalog(): Promise<PlatformCatalogItems> {
    return this.request<PublicCatalogResponse>('/api/public/skills').then((value) => ({
      skills: (value.skills ?? []).map((skill) => this.publicSkill(skill, 'skill')),
      features: (value.features ?? []).map((feature) => this.publicSkill(feature, 'feature')),
    }));
  }

  startTrial(token: string, skillId: string): Promise<PlatformCatalogItems> {
    return this.request<unknown>(`/api/app/skills/${encodeURIComponent(skillId)}/trial`, {
      method: 'POST',
      token,
    }).then(() => this.catalog(token));
  }

  checkout(token: string, skillId: string): Promise<CheckoutResponse['order']> {
    return this.request<CheckoutResponse>(`/api/app/skills/${encodeURIComponent(skillId)}/checkout`, {
      method: 'POST',
      token,
    }).then((value) => value.order);
  }

  entitlements(token: string): Promise<EntitlementResponse['entitlements']> {
    return this.request<EntitlementResponse>('/api/app/entitlements', { token }).then((value) => value.entitlements);
  }

  reportInstall(token: string, skillId: string, deviceId: string, version: string): Promise<void> {
    return this.request<void>(`/api/app/skills/${encodeURIComponent(skillId)}/install`, {
      method: 'POST',
      token,
      body: { deviceId, version },
    });
  }

  async download(token: string, skillId: string): Promise<{ data: Buffer; sha256: string; version: string; bytes: number }> {
    const response = await this.fetch(`/api/app/skills/${encodeURIComponent(skillId)}/download`, {
      token,
      timeoutMs: 60_000,
    });
    if (!response.ok) {
      throw await this.toError(response);
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    const sha256 = response.headers.get('x-skill-sha256') ?? '';
    const version = response.headers.get('x-skill-version') ?? '';
    const bytesHeader = response.headers.get('x-skill-bytes') ?? '';
    const bytes = Number.parseInt(bytesHeader, 10);
    if (!sha256 || !version || !Number.isFinite(bytes) || bytes <= 0) {
      throw new ServiceError('PLATFORM_INTEGRITY', 'The platform download is missing integrity headers');
    }
    if (buffer.length !== bytes) {
      throw new ServiceError('PLATFORM_INTEGRITY', 'The downloaded skill size does not match the platform header');
    }
    const actualHash = createHash('sha256').update(buffer).digest('hex');
    if (actualHash !== sha256) {
      throw new ServiceError('PLATFORM_INTEGRITY', 'The downloaded skill failed its SHA-256 check');
    }
    return { data: buffer, sha256, version, bytes };
  }

  private async request<T>(
    path: string,
    options: { method?: 'GET' | 'POST'; token?: string; body?: unknown; timeoutMs?: number } = {},
  ): Promise<T> {
    const response = await this.fetch(path, options);
    if (!response.ok) {
      throw await this.toError(response);
    }
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  private fetch(
    path: string,
    options: { method?: 'GET' | 'POST'; token?: string; body?: unknown; timeoutMs?: number } = {},
  ): Promise<Response> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    return fetch(`${this.baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
    }).catch((error: unknown) => {
      throw new ServiceError(
        'PLATFORM_UNREACHABLE',
        'The Mayacode Platform could not be reached',
        error instanceof Error ? error.message : undefined,
      );
    });
  }

  private publicSkill(skill: PublicCatalogSkill, kind: PlatformSkill['kind']): PlatformSkill {
    return {
      id: skill.id,
      slug: skill.slug,
      name: skill.name,
      kind,
      summary: skill.summary,
      description: skill.description,
      priceIdr: skill.priceIdr,
      trialDays: skill.trialDays,
      version: skill.version,
      ...(skill.coverUrl ? { coverUrl: skill.coverUrl } : {}),
      access: {
        skillId: skill.id,
        active: false,
        source: 'none',
        trialAvailable: false,
        trialDays: skill.trialDays,
      },
    };
  }

  private async toError(response: Response): Promise<ServiceError> {
    let code = `http_${response.status}`;
    let message = response.statusText || 'Platform request failed';
    try {
      const payload = (await response.json()) as { error?: string; message?: string };
      code = payload.error ?? code;
      message = payload.message ?? message;
    } catch {
      // Keep the status fallback.
    }
    if (response.status === 401) {
      return new ServiceError('PLATFORM_UNAUTHORIZED', message, code);
    }
    if (response.status === 403) {
      return new ServiceError('PLATFORM_NO_ACCESS', message, code);
    }
    if (response.status === 422) {
      return new ServiceError('INVALID_INPUT', message, code);
    }
    if (response.status >= 500) {
      return new ServiceError('PLATFORM_UNREACHABLE', message, code);
    }
    return new ServiceError('PLATFORM_UNREACHABLE', message, code);
  }
}
