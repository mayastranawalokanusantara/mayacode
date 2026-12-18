export const DEFAULT_PLATFORM_URL = 'https://mayacodeplatform.mayastranawaloka.com';

export type PlatformAccount = {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
};

export type PlatformAccess = {
  skillId: string;
  active: boolean;
  source: 'none' | 'trial' | 'paid';
  endsAt?: string;
  trialEndsAt?: string;
  paidEndsAt?: string;
  trialAvailable: boolean;
  trialDays: number;
};

export type InstalledSkill = {
  skillId: string;
  slug: string;
  name: string;
  version: string;
  sha256: string;
  bytes: number;
  kind: 'trial' | 'paid';
  entitlementEndsAt: string;
  installedAt: string;
  updatedAt: string;
};

export type PlatformSkillKind = 'skill' | 'feature';

export type PlatformSkill = {
  id: string;
  slug: string;
  name: string;
  kind: PlatformSkillKind;
  summary: string;
  description: string;
  priceIdr: number;
  trialDays: number;
  version: string;
  coverUrl?: string;
  access: PlatformAccess;
  installed?: InstalledSkill;
};

export type PlatformStatus = {
  signedIn: boolean;
  account: PlatformAccount | null;
  baseUrl: string;
  lastSyncAt: string | null;
};

export type WorkspaceAccess = {
  active: boolean;
  source: 'none' | 'trial' | 'paid';
  endsAt?: string;
  skillId: string | null;
  skillName: string;
  priceIdr: number;
  trialAvailable: boolean;
  trialDays: number;
};

export type PlatformCatalog = {
  status: PlatformStatus;
  skills: PlatformSkill[];
  features: PlatformSkill[];
  workspace: WorkspaceAccess;
  freeSkillCount: number;
  premiumSkillCount: number;
  lastSyncAt: string | null;
};

export type PlatformCheckout = {
  orderId: string;
  provider: 'manual' | 'xendit';
  paymentUrl: string;
  amountIdr: number;
  skillName: string;
};

export type PlatformSyncResult = {
  status: PlatformStatus;
  removed: string[];
  installed: InstalledSkill[];
  error?: string;
};

export type PlatformInstallResult = {
  installed: InstalledSkill;
  skillCount: number;
};
