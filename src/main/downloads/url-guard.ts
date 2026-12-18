import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { ServiceError } from '../errors';

export type DownloadLookupResult = {
  address: string;
  family: number;
};

export type DownloadLookup = (
  hostname: string,
  options: { all: true; verbatim: true },
) => Promise<DownloadLookupResult[]>;

export type DownloadUrlGuardOptions = {
  allowPrivateHosts?: boolean;
  lookupImpl?: DownloadLookup;
};

const blockedV4 = new BlockList();
const blockedV6 = new BlockList();

const BLOCKED_IPV4: Array<[string, number]> = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
];

const BLOCKED_IPV6: Array<[string, number]> = [
  ['::', 96],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
  ['2001:db8::', 32],
];

for (const [network, prefix] of BLOCKED_IPV4) {
  blockedV4.addSubnet(network, prefix, 'ipv4');
}
for (const [network, prefix] of BLOCKED_IPV6) {
  blockedV6.addSubnet(network, prefix, 'ipv6');
}

function mappedIPv4(address: string): string | null {
  const lower = address.toLowerCase();
  const dotted = /^(?:0*:)*:ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower)?.[1];
  if (dotted) return dotted;
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(lower);
  if (!hex) return null;
  const high = Number.parseInt(hex[1] ?? '0', 16);
  const low = Number.parseInt(hex[2] ?? '0', 16);
  return [high >> 8, high & 255, low >> 8, low & 255].join('.');
}

function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return (
    host.length === 0 ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  );
}

export function isBlockedDownloadAddress(address: string): boolean {
  const clean = address.replace(/^\[|\]$/g, '');
  const family = isIP(clean);
  if (family === 4) {
    return blockedV4.check(clean, 'ipv4');
  }
  if (family === 6) {
    const mapped = mappedIPv4(clean);
    if (mapped) {
      return blockedV4.check(mapped, 'ipv4');
    }
    return blockedV6.check(clean, 'ipv6');
  }
  return true;
}

export async function validateDownloadUrl(
  raw: string,
  options: DownloadUrlGuardOptions = {},
): Promise<URL> {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 2000) {
    throw new ServiceError('INVALID_INPUT', 'Download URL must be 1 to 2000 characters');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ServiceError('INVALID_INPUT', 'Download URL must be a valid URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ServiceError('INVALID_INPUT', 'Download URL must use http or https');
  }
  if (parsed.username || parsed.password) {
    throw new ServiceError('INVALID_INPUT', 'Download URL must not include credentials');
  }
  if (options.allowPrivateHosts) {
    return parsed;
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (isLocalHostname(host)) {
    throw new ServiceError('DOWNLOAD_BLOCKED', 'Downloads from local or private network addresses are blocked.');
  }
  const literalFamily = isIP(host);
  if (literalFamily !== 0) {
    if (isBlockedDownloadAddress(host)) {
      throw new ServiceError('DOWNLOAD_BLOCKED', 'Downloads from local or private network addresses are blocked.');
    }
    return parsed;
  }
  const lookupImpl = options.lookupImpl ?? (lookup as unknown as DownloadLookup);
  let addresses: DownloadLookupResult[];
  try {
    addresses = await lookupImpl(host, { all: true, verbatim: true });
  } catch {
    throw new ServiceError('DOWNLOAD_FAILED', 'Could not resolve the download host.');
  }
  if (addresses.length === 0) {
    throw new ServiceError('DOWNLOAD_FAILED', 'Could not resolve the download host.');
  }
  if (addresses.some((entry) => isBlockedDownloadAddress(entry.address))) {
    throw new ServiceError('DOWNLOAD_BLOCKED', 'Downloads from local or private network addresses are blocked.');
  }
  return parsed;
}
