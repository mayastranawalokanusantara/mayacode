# PRD 006: Multi Platform Support

- Product: Mayacode
- Status: Linux supported, Windows scaffolding
- Version: 1.0
- Last updated: 2026-11-24

## 1. Objective

Keep the desktop harness portable without duplicating application logic. Linux is the supported release target today. Windows is prepared through platform abstractions, a PowerShell shell adapter, Windows paths, an NSIS packaging config, and a Windows build script. The Windows build is not yet exercised on a real machine.

## 2. Platform matrix

| Capability | Linux | macOS | Windows |
| --- | --- | --- | --- |
| Application runtime | Supported | Not tested | Scaffolded |
| Package format | `.deb` | Not planned | NSIS `.exe` scaffold |
| Installer | `scripts/sh/install.sh` | Not planned | `scripts/windows/install.ps1` |
| Build pipeline | `scripts/sh/build.sh` | Not planned | `scripts/windows/build.ps1` |
| Terminal shell | `/bin/bash -lc` | `/bin/zsh -lc` | `powershell.exe -Command` |
| Data directory | XDG data home | XDG data home | `%LOCALAPPDATA%\mayacode` |
| Config directory | XDG config home | XDG config home | `%APPDATA%\Mayacode` |
| Desktop entry | hicolor icons and `.desktop` | Not planned | Start menu and desktop shortcuts through NSIS |

## 3. Platform abstractions

### 3.1 Paths

`src/main/paths.ts` selects directories by platform:

- Windows uses `LOCALAPPDATA` for the database and state, and `APPDATA` for Chromium configuration.
- Other platforms keep the XDG rules.

All user visible paths go through `node:path`. Repository-relative file paths are normalized to forward slashes only at the IPC boundary.

### 3.2 Terminal shell

`src/main/terminal/shell-adapter.ts` defines a shell adapter:

```ts
type ShellAdapter = {
  id: 'bash' | 'zsh' | 'powershell';
  label: string;
  file: string;
  args: (command: string) => string[];
};
```

The runner is platform agnostic. It spawns the adapter directly with `shell: false`, sanitizes the environment, caps output, and kills the process tree on timeout or abort:

- POSIX uses a detached process group and signals the group.
- Windows uses `taskkill /pid <pid> /T /F`.

The agent tool name stays `run_command` on every platform. The UI shows the resolved shell label in the command card.

### 3.3 Window integration

Windows calls `app.setAppUserModelId` during bootstrap. The frameless window layout is shared. The Linux package uses `.desktop` and hicolor icons. The Windows package will use NSIS shortcuts and the `.ico` application icon.

## 4. Windows packaging scaffold

Current scaffold:

- `build/icon.ico` generated from the SVG brand source.
- `electron-builder.yml` with an `nsis` target and `mayacode_<version>_x64.exe` artifact name.
- `scripts/windows/build.ps1` with Node checks, frozen install, typecheck, tests, build, and packaging.
- `scripts/windows/install.ps1` that downloads the release artefact, verifies SHA256 when available, runs the silent installer, and bootstraps Mayaagenticway.

Not yet verified:

- Real Windows 10 and 11 installation.
- PowerShell command quoting in every adapter path.
- Code signing and SmartScreen reputation.
- Auto update on Windows.

## 5. Requirements for the Windows release

1. Build and install on Windows 11 x64 from a clean VM.
2. Verify `run_command` with PowerShell for quoted arguments, pipes, and exit codes.
3. Verify the process tree dies on timeout and on stop.
4. Verify paths resolve under `%LOCALAPPDATA%` and `%APPDATA%`.
5. Verify NSIS install, upgrade, and uninstall.
6. Produce a signed installer and checksums.
7. Capture screenshots for the Windows release notes.

## 6. Non goals for this phase

- macOS packaging.
- Platform specific UI forks.
- Native installers beyond Debian and NSIS.
- Sandboxed command execution through containers on Windows.
