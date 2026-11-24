import OpenAI from 'openai';
import type { ProviderRecord } from '../db/repositories/providers.repository';
import { userAgent } from '../app-version';

export function createProviderClient(
  provider: ProviderRecord,
  apiKey: string,
  sessionId: string,
): OpenAI {
  return new OpenAI({
    apiKey,
    baseURL: provider.baseUrl,
    timeout: 600_000,
    maxRetries: 2,
    defaultHeaders: {
      'User-Agent': userAgent(),
      ...(provider.presetKey === 'opencode-go' ? { 'x-opencode-session': sessionId } : {}),
      ...provider.extraHeaders,
    },
  });
}
