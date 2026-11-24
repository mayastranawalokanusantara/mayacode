let version = '0.0.0';

export function setAppVersion(next: string): void {
  version = next;
}

export function getAppVersion(): string {
  return version;
}

export function userAgent(): string {
  return `mayacode/${version}`;
}
