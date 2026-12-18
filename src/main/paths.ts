import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

function xdg(envName: string, fallback: string): string {
  const value = process.env[envName];
  if (value && value.trim().length > 0) {
    return value;
  }
  return fallback;
}

const home = homedir();
const isWindows = process.platform === 'win32';
const localAppData = join(home, 'AppData', 'Local');
const roamingAppData = join(home, 'AppData', 'Roaming');

export const paths = {
  dataHome: isWindows ? xdg('LOCALAPPDATA', localAppData) : xdg('XDG_DATA_HOME', join(home, '.local', 'share')),
  configHome: isWindows ? xdg('APPDATA', roamingAppData) : xdg('XDG_CONFIG_HOME', join(home, '.config')),
  stateHome: isWindows
    ? xdg('LOCALAPPDATA', localAppData)
    : xdg('XDG_STATE_HOME', join(home, '.local', 'state')),
  get appData(): string {
    return join(this.dataHome, 'mayacode');
  },
  get databaseFile(): string {
    return join(this.appData, 'mayacode.db');
  },
  get logDir(): string {
    return join(this.stateHome, 'mayacode', 'logs');
  },
  get premiumSkills(): string {
    return join(this.appData, 'premium-skills');
  },
  get attachmentsTemp(): string {
    return process.env['MAYACODE_ATTACHMENT_HOME'] ?? join(tmpdir(), 'mayacode-attachments');
  },
  get downloadsTemp(): string {
    return process.env['MAYACODE_DOWNLOAD_HOME'] ?? join(tmpdir(), 'mayacode-downloads');
  },
  get agenticway(): string {
    return (
      process.env['MAYACODE_AGENTICWAY_HOME'] ??
      process.env['MAYAAGENTICWAY_HOME'] ??
      join(this.dataHome, 'mayaagenticway')
    );
  },
};
