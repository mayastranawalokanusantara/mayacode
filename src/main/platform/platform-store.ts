import { randomUUID } from 'node:crypto';
import { DEFAULT_PLATFORM_URL, type PlatformAccount } from '@shared/contracts/platform.contract';
import type { Database } from '../db/database';
import { readPreference, writePreference } from '../db/repositories/settings.repository';
import { decryptSecret, encryptSecret } from '../providers/key-vault';
import { normalizeBaseUrl } from './platform-url';

const KEY_BASE_URL = 'platform.baseUrl';
const KEY_APP_TOKEN = 'platform.appToken';
const KEY_ACCOUNT = 'platform.account';
const KEY_DEVICE_ID = 'platform.deviceId';
const KEY_LAST_SYNC = 'platform.lastSyncAt';
const KEY_LEGACY_PORT_MIGRATED = 'platform.baseUrlMigrated58122';
const KEY_HOSTED_MIGRATED = 'platform.baseUrlMigratedHosted';

const LEGACY_8080_BASE_URLS = new Set(['http://127.0.0.1:8080', 'http://localhost:8080']);
const LEGACY_58122_BASE_URLS = new Set(['http://127.0.0.1:58122', 'http://localhost:58122']);

function defaultBaseUrl(): string {
  return normalizeBaseUrl(process.env['MAYACODE_PLATFORM_URL'] ?? DEFAULT_PLATFORM_URL);
}

export function getPlatformBaseUrl(db: Database): string {
  const stored = readPreference(db, KEY_BASE_URL);
  if (!stored) {
    writePreference(db, KEY_LEGACY_PORT_MIGRATED, '1');
    writePreference(db, KEY_HOSTED_MIGRATED, '1');
    return defaultBaseUrl();
  }
  let value = normalizeBaseUrl(stored);
  if (readPreference(db, KEY_LEGACY_PORT_MIGRATED) !== '1') {
    writePreference(db, KEY_LEGACY_PORT_MIGRATED, '1');
    if (LEGACY_8080_BASE_URLS.has(value)) {
      value = defaultBaseUrl();
      writePreference(db, KEY_BASE_URL, value);
    }
  }
  if (readPreference(db, KEY_HOSTED_MIGRATED) !== '1') {
    writePreference(db, KEY_HOSTED_MIGRATED, '1');
    if (LEGACY_58122_BASE_URLS.has(value)) {
      value = defaultBaseUrl();
      writePreference(db, KEY_BASE_URL, value);
    }
  }
  return value;
}

export function setPlatformBaseUrl(db: Database, raw: string): string {
  const value = normalizeBaseUrl(raw);
  writePreference(db, KEY_BASE_URL, value);
  return value;
}

export function getAppToken(db: Database): string | null {
  const stored = readPreference(db, KEY_APP_TOKEN);
  if (!stored) {
    return null;
  }
  try {
    const token = decryptSecret(stored);
    return token.length > 0 ? token : null;
  } catch {
    clearAppToken(db);
    return null;
  }
}

export function setAppToken(db: Database, token: string): void {
  writePreference(db, KEY_APP_TOKEN, encryptSecret(token));
}

export function clearAppToken(db: Database): void {
  writePreference(db, KEY_APP_TOKEN, '');
}

export function getAccount(db: Database): PlatformAccount | null {
  const stored = readPreference(db, KEY_ACCOUNT);
  if (!stored) {
    return null;
  }
  try {
    const parsed = JSON.parse(decryptSecret(stored)) as PlatformAccount;
    if (typeof parsed.uid !== 'string' || typeof parsed.email !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setAccount(db: Database, account: PlatformAccount): void {
  writePreference(db, KEY_ACCOUNT, encryptSecret(JSON.stringify(account)));
}

export function clearAccount(db: Database): void {
  writePreference(db, KEY_ACCOUNT, '');
}

export function clearSession(db: Database): void {
  clearAppToken(db);
  clearAccount(db);
  writePreference(db, KEY_LAST_SYNC, '');
}

export function getDeviceId(db: Database): string {
  const stored = readPreference(db, KEY_DEVICE_ID);
  if (stored && stored.length >= 8 && stored.length <= 128) {
    return stored;
  }
  const value = randomUUID();
  writePreference(db, KEY_DEVICE_ID, value);
  return value;
}

export function getLastSyncAt(db: Database): string | null {
  const stored = readPreference(db, KEY_LAST_SYNC);
  return stored && stored.length > 0 ? stored : null;
}

export function setLastSyncAt(db: Database, value: string): void {
  writePreference(db, KEY_LAST_SYNC, value);
}
