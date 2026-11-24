export type ProviderView = {
  id: string;
  name: string;
  baseUrl: string;
  hasKey: boolean;
  maskedKey: string | null;
  extraHeaders: Record<string, string>;
  presetKey: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProviderInput = {
  name: string;
  baseUrl: string;
  apiKey?: string;
  extraHeaders?: Record<string, string>;
  presetKey?: string | null;
};

export type ProviderUpdate = {
  name?: string;
  baseUrl?: string;
  apiKey?: string | null;
  extraHeaders?: Record<string, string>;
};

export type ModelInfo = {
  id: string;
  name: string;
  contextWindow?: number;
};

export type ProviderTestResult = {
  ok: boolean;
  modelCount?: number;
  error?: string;
};
