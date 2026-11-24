import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { safeStorage } from 'electron';
import { ServiceError } from '../errors';
import { paths } from '../paths';
import { logger } from '../logging/logger';

type LocalEnvelope = {
  iv: string;
  tag: string;
  data: string;
};

const KEY_FILE = 'key-store.bin';
const LOCAL_PREFIX = 'local:';

let localKey: Buffer | null = null;

function loadLocalKey(): Buffer {
  if (localKey) {
    return localKey;
  }
  const file = join(paths.appData, KEY_FILE);
  mkdirSync(paths.appData, { recursive: true, mode: 0o700 });
  if (existsSync(file)) {
    const key = readFileSync(file);
    if (key.length !== 32) {
      throw new ServiceError('KEY_STORE_UNAVAILABLE', 'Local key store is corrupted');
    }
    localKey = key;
    return key;
  }
  const key = randomBytes(32);
  writeFileSync(file, key, { mode: 0o600 });
  chmodSync(file, 0o600);
  localKey = key;
  return key;
}

function encryptLocal(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', loadLocalKey(), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const envelope: LocalEnvelope = {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  };
  return `${LOCAL_PREFIX}${Buffer.from(JSON.stringify(envelope)).toString('base64')}`;
}

function decryptLocal(payload: string): string {
  try {
    const envelope = JSON.parse(Buffer.from(payload.slice(LOCAL_PREFIX.length), 'base64').toString('utf8')) as LocalEnvelope;
    const decipher = createDecipheriv('aes-256-gcm', loadLocalKey(), Buffer.from(envelope.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(envelope.data, 'base64')), decipher.final()]).toString('utf8');
  } catch {
    throw new ServiceError('KEY_STORE_UNAVAILABLE', 'Stored API key cannot be decrypted');
  }
}

export function keyStorageBackend(): 'os' | 'local' {
  return safeStorage.isEncryptionAvailable() ? 'os' : 'local';
}

export function encryptSecret(plain: string): string {
  if (safeStorage.isEncryptionAvailable()) {
    return `os:${safeStorage.encryptString(plain).toString('base64')}`;
  }
  logger.warn('OS key store unavailable, using local AES-GCM key file');
  return encryptLocal(plain);
}

export function decryptSecret(payload: string): string {
  if (payload.startsWith('os:')) {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new ServiceError('KEY_STORE_UNAVAILABLE', 'OS key store is unavailable');
    }
    try {
      return safeStorage.decryptString(Buffer.from(payload.slice(3), 'base64'));
    } catch {
      throw new ServiceError('KEY_STORE_UNAVAILABLE', 'Stored API key cannot be decrypted');
    }
  }
  if (payload.startsWith(LOCAL_PREFIX)) {
    return decryptLocal(payload);
  }
  throw new ServiceError('KEY_STORE_UNAVAILABLE', 'Stored API key has an unknown format');
}
