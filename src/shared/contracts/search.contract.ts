export const DEFAULT_SEARCH_BASE_URL = 'https://api.search.tinyfish.ai';
export const SEARCH_RATE_LIMIT_PER_MINUTE = 30;
export const SEARCH_RATE_WINDOW_SECONDS = 60;

export type SearchConfigView = {
  baseUrl: string;
  defaultBaseUrl: string;
  hasKey: boolean;
  maskedKey: string | null;
  rateLimitPerMinute: number;
  rateWindowSeconds: number;
};

export type SearchConfigPatch = {
  baseUrl?: string;
  apiKey?: string | null;
};

export type SearchTestResult = {
  ok: boolean;
  resultCount?: number;
  latencyMs?: number;
  error?: string;
};

export type WebSearchDomainType = 'web' | 'news' | 'research_paper';

export type WebSearchQuery = {
  query: string;
  purpose?: string;
  location?: string;
  language?: string;
  domainType?: WebSearchDomainType;
  recencyMinutes?: number;
  includeDomains?: string;
  excludeDomains?: string;
  page?: number;
};

export type WebSearchResult = {
  position: number;
  title: string;
  url: string;
  snippet: string;
  siteName: string;
  date?: string;
  publisher?: string;
  authors?: string[];
  venue?: string;
  year?: number;
  citedByCount?: number;
  pdfUrl?: string;
};

export type WebSearchResponse = {
  query: string;
  results: WebSearchResult[];
  totalResults: number;
  page: number;
};
