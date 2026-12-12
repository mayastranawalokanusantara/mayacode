import { ServiceError } from '../errors';

export function normalizeBaseUrl(raw: string): string {
  const value = raw.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new ServiceError('INVALID_INPUT', 'Platform URL is not valid');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new ServiceError('INVALID_INPUT', 'Platform URL must use http or https');
  }
  if (parsed.protocol === 'http:' && parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
    throw new ServiceError('INVALID_INPUT', 'Plain http is only allowed for localhost');
  }
  if (parsed.pathname !== '' && parsed.pathname !== '/') {
    throw new ServiceError('INVALID_INPUT', 'Platform URL must not contain a path');
  }
  if (parsed.search || parsed.hash || parsed.username || parsed.password) {
    throw new ServiceError('INVALID_INPUT', 'Platform URL must contain only scheme, host, and port');
  }
  return parsed.origin;
}
