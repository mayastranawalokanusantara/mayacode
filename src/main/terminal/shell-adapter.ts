export type ShellAdapter = {
  id: 'bash' | 'zsh' | 'powershell';
  label: string;
  file: string;
  args: (command: string) => string[];
};

export function resolveShell(platform: NodeJS.Platform = process.platform): ShellAdapter {
  if (platform === 'win32') {
    return {
      id: 'powershell',
      label: 'PowerShell',
      file: 'powershell.exe',
      args: (command) => ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', command],
    };
  }
  if (platform === 'darwin') {
    return {
      id: 'zsh',
      label: 'zsh',
      file: '/bin/zsh',
      args: (command) => ['-lc', command],
    };
  }
  return {
    id: 'bash',
    label: 'bash',
    file: '/bin/bash',
    args: (command) => ['-lc', command],
  };
}
