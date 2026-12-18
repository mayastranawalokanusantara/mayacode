import type {
  WebSearchDomainType,
  WebSearchQuery,
  WebSearchResponse,
  WebSearchResult,
} from '@shared/contracts/search.contract';
import { ServiceError } from '../errors';

const MAX_QUERY_CHARS = 2000;
const MAX_PURPOSE_CHARS = 2000;
const DOMAIN_TYPES: WebSearchDomainType[] = ['web', 'news', 'research_paper'];

export type TinyFishRequestOptions = {
  signal?: AbortSignal;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

type ErrorPayload = {
  error?: {
    code?: unknown;
    message?: unknown;
    details?: { reason?: unknown; limit?: unknown; window_seconds?: unknown };
  };
  code?: unknown;
  message?: unknown;
};

function buildSearchUrl(baseUrl: string, input: WebSearchQuery): URL {
  const query = input.query.trim();
  if (query.length === 0) {
    throw new ServiceError('INVALID_INPUT', 'Search query is required');
  }
  if (query.length > MAX_QUERY_CHARS) {
    throw new ServiceError('INVALID_INPUT', `Search query must be at most ${MAX_QUERY_CHARS} characters`);
  }
  const url = new URL(baseUrl);
  url.searchParams.set('query', query);
  if (input.purpose?.trim()) {
    const purpose = input.purpose.trim();
    if (purpose.length > MAX_PURPOSE_CHARS) {
      throw new ServiceError('INVALID_INPUT', `Search purpose must be at most ${MAX_PURPOSE_CHARS} characters`);
    }
    url.searchParams.set('purpose', purpose);
  }
  if (input.domainType !== undefined) {
    if (!DOMAIN_TYPES.includes(input.domainType)) {
      throw new ServiceError('INVALID_INPUT', 'Unsupported search domain type');
    }
    url.searchParams.set('domain_type', input.domainType);
  }
  if (input.recencyMinutes !== undefined) {
    if (!Number.isInteger(input.recencyMinutes) || input.recencyMinutes < 1 || input.recencyMinutes > 5_256_000) {
      throw new ServiceError('INVALID_INPUT', 'Search recency must be between 1 and 5256000 minutes');
    }
    url.searchParams.set('recency_minutes', String(input.recencyMinutes));
  }
  if (input.includeDomains?.trim()) {
    url.searchParams.set('include_domains', input.includeDomains.trim());
  }
  if (input.excludeDomains?.trim()) {
    url.searchParams.set('exclude_domains', input.excludeDomains.trim());
  }
  if (input.location?.trim()) {
    url.searchParams.set('location', input.location.trim().toUpperCase());
  }
  if (input.language?.trim()) {
    url.searchParams.set('language', input.language.trim().toLowerCase());
  }
  if (input.page !== undefined) {
    if (!Number.isInteger(input.page) || input.page < 0 || input.page > 10) {
      throw new ServiceError('INVALID_INPUT', 'Search page must be between 0 and 10');
    }
    url.searchParams.set('page', String(input.page));
  }
  return url;
}

function requestSignal(
  signal: AbortSignal | undefined,
  timeoutMs: number,
): { signal: AbortSignal; cleanup: () => void; timedOut: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = (): void => controller.abort(signal?.reason ?? new Error('Search request cancelled'));
  if (signal?.aborted) {
    onAbort();
  } else {
    signal?.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    },
    timedOut: () => timedOut,
  };
}

function remoteMessage(payload: ErrorPayload | null): string {
  const candidate =
    typeof payload?.error?.message === 'string'
      ? payload.error.message
      : typeof payload?.message === 'string'
        ? payload.message
        : '';
  return candidate.trim().slice(0, 240);
}

async function responseError(response: Response): Promise<ServiceError> {
  let payload: ErrorPayload | null = null;
  try {
    payload = (await response.json()) as ErrorPayload;
  } catch {
    payload = null;
  }
  if (response.status === 401 || response.status === 403) {
    return new ServiceError('SEARCH_ERROR', 'Search API rejected the API key. Update it in Settings > Search.');
  }
  if (response.status === 402) {
    return new ServiceError(
      'SEARCH_RATE_LIMITED',
      'The search free allowance is exhausted. Wait for the daily reset at 00:00 UTC or update the search API key.',
    );
  }
  if (response.status === 429) {
    const reason = payload?.error?.details?.reason;
    if (reason === 'free_allowance_exhausted') {
      return new ServiceError(
        'SEARCH_RATE_LIMITED',
        'The search free allowance is exhausted. Wait for the reset at 00:00 UTC or update the search API key.',
      );
    }
    const retryAfter = Number.parseInt(response.headers.get('retry-after') ?? '', 10);
    const retry = Number.isFinite(retryAfter) && retryAfter > 0 ? ` Try again in ${retryAfter} seconds.` : ' Try again shortly.';
    return new ServiceError('SEARCH_RATE_LIMITED', `Search rate limit reached.${retry}`);
  }
  if (response.status === 400) {
    return new ServiceError('SEARCH_ERROR', remoteMessage(payload) || 'The search request was rejected.');
  }
  return new ServiceError('SEARCH_ERROR', 'The search service is temporarily unavailable. Try again shortly.');
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function optionalNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function parseResult(raw: unknown, index: number): WebSearchResult | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const url = optionalString(record['url']);
  if (!url) {
    return null;
  }
  const title = optionalString(record['title']) ?? url;
  const authors = Array.isArray(record['authors'])
    ? record['authors'].filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
    : undefined;
  const result: WebSearchResult = {
    position: optionalNumber(record['position']) ?? index + 1,
    title,
    url,
    snippet: optionalString(record['snippet']) ?? '',
    siteName: optionalString(record['site_name']) ?? '',
  };
  const date = optionalString(record['date']);
  const publisher = optionalString(record['publisher']);
  const venue = optionalString(record['venue']);
  const year = optionalNumber(record['year']);
  const citedByCount = optionalNumber(record['cited_by_count']);
  const pdfUrl = optionalString(record['pdf_url']);
  if (date) result.date = date;
  if (publisher) result.publisher = publisher;
  if (authors && authors.length > 0) result.authors = authors;
  if (venue) result.venue = venue;
  if (year !== undefined) result.year = year;
  if (citedByCount !== undefined) result.citedByCount = citedByCount;
  if (pdfUrl) result.pdfUrl = pdfUrl;
  return result;
}

function parseTinyFishResponse(payload: unknown, fallbackQuery: string): WebSearchResponse {
  if (!payload || typeof payload !== 'object') {
    throw new ServiceError('SEARCH_ERROR', 'Search API returned an unexpected response.');
  }
  const record = payload as Record<string, unknown>;
  const rawResults = record['results'];
  if (!Array.isArray(rawResults)) {
    throw new ServiceError('SEARCH_ERROR', 'Search API response is missing results.');
  }
  const results = rawResults
    .map((entry, index) => parseResult(entry, index))
    .filter((entry): entry is WebSearchResult => entry !== null);
  return {
    query: optionalString(record['query']) ?? fallbackQuery.trim(),
    results,
    totalResults: optionalNumber(record['total_results']) ?? results.length,
    page: optionalNumber(record['page']) ?? 0,
  };
}

export async function searchTinyFish(
  baseUrl: string,
  apiKey: string,
  input: WebSearchQuery,
  options: TinyFishRequestOptions = {},
): Promise<WebSearchResponse> {
  const key = apiKey.trim();
  if (key.length === 0) {
    throw new ServiceError('SEARCH_NOT_CONFIGURED', 'Search API key is not configured. Add it in Settings > Search.');
  }
  const url = buildSearchUrl(baseUrl, input);
  const { signal, cleanup, timedOut } = requestSignal(options.signal, options.timeoutMs ?? 15_000);
  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    let response: Response;
    try {
      response = await fetchImpl(url.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json', 'X-API-Key': key },
        signal,
      });
    } catch {
      if (options.signal?.aborted) {
        throw new ServiceError('RUN_ABORTED', 'Search request was cancelled');
      }
      if (timedOut()) {
        throw new ServiceError('SEARCH_ERROR', 'Search request timed out. Check the base URL and network connection.');
      }
      throw new ServiceError('SEARCH_ERROR', 'Could not reach the search API. Check the base URL and network connection.');
    }
    if (!response.ok) {
      throw await responseError(response);
    }
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      if (options.signal?.aborted) {
        throw new ServiceError('RUN_ABORTED', 'Search request was cancelled');
      }
      if (timedOut()) {
        throw new ServiceError('SEARCH_ERROR', 'Search request timed out. Check the base URL and network connection.');
      }
      throw new ServiceError('SEARCH_ERROR', 'Search API returned invalid JSON.');
    }
    return parseTinyFishResponse(payload, input.query);
  } finally {
    cleanup();
  }
}
