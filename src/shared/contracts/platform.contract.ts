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

export type PlatformSkill = {
  id: string;
  slug: string;
  name: string;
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

export type PlatformCatalog = {
  status: PlatformStatus;
  skills: PlatformSkill[];
  freeSkillCount: number;
  premiumSkillCount: number;
  lastSyncAt: string | null;
};

export type PlatformCheckout = {
  orderId: string;
  provider: 'manual' | 'midtrans';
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
