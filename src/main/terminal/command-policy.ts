const SHELL_OPERATORS = /[;&|`$<>\\\n\r]/;
const ABSOLUTE_PATH = /(^|\s)(\/|~\/|[A-Za-z]:\\)/;

export function isTrustedCommand(command: string, trustedPrefixes: string[]): boolean {
  const normalized = command.trim().replace(/\s+/g, ' ');
  if (normalized.length === 0 || SHELL_OPERATORS.test(normalized) || ABSOLUTE_PATH.test(normalized)) {
    return false;
  }
  return trustedPrefixes.some((prefix) => {
    const clean = prefix.trim().replace(/\s+/g, ' ');
    if (clean.length === 0) {
      return false;
    }
    return normalized === clean || normalized.startsWith(`${clean} `);
  });
}
