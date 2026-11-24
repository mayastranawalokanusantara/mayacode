import type { ModelInfo } from '@shared/contracts/provider.contract';
import type { ProviderRecord } from '../db/repositories/providers.repository';
import { ServiceError } from '../errors';
import { userAgent } from '../app-version';
import { decryptSecret } from './key-vault';
import { normalizeBaseUrl, parseModelPayload } from './model-parser';

export async function fetchProviderModels(provider: ProviderRecord): Promise<ModelInfo[]> {
  if (!provider.apiKeyCipher) {
    throw new ServiceError('NO_API_KEY', `Add an API key for ${provider.name}`);
  }
  const apiKey = decryptSecret(provider.apiKeyCipher);
  let response: Response;
  try {
    response = await fetch(`${normalizeBaseUrl(provider.baseUrl)}/models`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
        'User-Agent': userAgent(),
        ...provider.extraHeaders,
      },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    throw new ServiceError(
      'PROVIDER_UNREACHABLE',
      `Cannot reach ${provider.name}`,
      error instanceof Error ? error.message : undefined,
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new ServiceError('UNAUTHORIZED', `${provider.name} rejected the API key`, String(response.status));
  }
  if (!response.ok) {
    throw new ServiceError('PROVIDER_ERROR', `${provider.name} returned HTTP ${response.status}`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ServiceError('PROVIDER_ERROR', `${provider.name} returned a non JSON response`);
  }
  return parseModelPayload(payload);
}
