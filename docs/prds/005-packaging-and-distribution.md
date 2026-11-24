# PRD 005: Packaging, Installation, and Distribution

- Product: Mayacode
- Status: Approved for implementation
- Version: 1.0
- Last updated: 2026-11-24

## 1. Objectives

- One command builds a Debian package from a clean tree.
- One command installs the package on Ubuntu and bootstraps Mayaagenticway.
- The same repository exposes a terminal installer that works through `curl | bash`.
- No credential, password, or API key is ever stored in the repository or the package.
- Windows packaging is scaffolded for phase two with the same terminal installer pattern.

## 2. Supported platforms

| Platform | First release | Artefact | Installer |
| --- | --- | --- | --- |
| Ubuntu 24.04 and 26.04 x86_64 | Supported | `.deb` | `install.sh`, `curl \| bash` |
| Other Debian derivatives | Best effort | `.deb` | `install.sh` |
| Windows 10 and 11 x64 | Phase two | NSIS `.exe` | `install.ps1`, `irm \| iex` |
| macOS | Not planned | none | none |

The Linux package is built on the same Ubuntu generation as the target runner to keep glibc and Chromium dependencies aligned.

## 3. Repository scripts

```text
scripts/
  sh/
    build.sh       clean build pipeline that produces dist/mayacode_<version>_amd64.deb
    install.sh     installation pipeline for the local machine
    uninstall.sh   package and data removal
    common.sh      logging, guards, temp management
    sudo.sh        askpass handling and privilege checks
    agenticway.sh  installs Mayaagenticway from its own repository
    generate-listing.sh  regenerates docs/listing/listing.txt
  windows/
    build.ps1      Windows build scaffold
    install.ps1    terminal installer for phase two
```

All scripts are POSIX bash with `set -euo pipefail`. They print ASCII section banners and `[*]`, `[OK]`, `[!]`, `[x]` status markers. No emojis.

## 4. build.sh

### 4.1 Preflight

- Refuse to run as root.
- Require `node`, `npm`, `git`, and `dpkg-deb`.
- Require Node major version 22 or newer and npm 10 or newer.
- Verify the working tree is a Mayacode checkout by checking `package.json` name.
- Fail with a clear message when `fakeroot` is missing.

### 4.2 Clean phase

- Stop any running Mayacode process owned by the user.
- Remove `dist`, `release`, `out`, and `node_modules/.vite`.
- Remove stale `.deb` files for the current package name.
- Keep the npm cache intact.

### 4.3 Dependency phase

- Run `npm ci --ignore-scripts` to honor the frozen lockfile and quarantine lifecycle hooks.
- Explicitly run the Electron binary download script because it is a verified native dependency: `node node_modules/electron/install.js`.
- Never run arbitrary `postinstall` scripts from transitive packages.
- Run `npm audit --audit-level=high` and fail on high or critical findings.

### 4.4 Verification phase

- `npm run typecheck`
- `npm run test` (Vitest)
- `npm run build` (electron-vite production build)

### 4.5 Package phase

- `npx electron-builder --linux deb --x64`.
- Output: `dist/mayacode_<version>_amd64.deb`.
- Generate `dist/SHA256SUMS`.
- Regenerate `docs/listing/listing.txt` from the current source snapshot.
- Print package size, version, and checksum.

### 4.6 Flags

- `--skip-tests` skips the Vitest phase for fast local iteration. Release builds must not use it.
- `--install` chains into `install.sh` after a successful build.

## 5. Debian package metadata

| Field | Value |
| --- | --- |
| Package | `mayacode` |
| Version | semantic version from `package.json` |
| Architecture | `amd64` |
| Maintainer | `Mayastra Nawaloka Nusantara <developer.mayastranawaloka@gmail.com>` |
| Section | `devel` |
| Priority | `optional` |
| License | MIT |
| Homepage | `https://github.com/mayastranawalokanusantara/mayacode` |
| Description | Monochrome local first AI coding harness |
| Depends | resolved by electron-builder, typically GTK, NSS, and libnotify |

Installation paths:

- Binary: `/opt/Mayacode/mayacode`
- Desktop entry: `/usr/share/applications/mayacode.desktop`
- Icons: `/usr/share/icons/hicolor/*/apps/mayacode.png`
- The package must not install files under the user home directory.

## 6. install.sh

### 6.1 Preflight

- Verify the platform is Linux with `dpkg`.
- Verify the user is not root. The script elevates only for package operations.
- Detect an existing Mayacode installation and its version.
- If a `.deb` for the current version exists in `dist`, use it.
- Otherwise run `build.sh` when sources are present.
- Otherwise download the release asset through `MAYACODE_DEB_URL` or the GitHub releases API.

### 6.2 Privilege handling

- The script never stores or commits a password.
- If the process is already root through a valid sudo session, it uses it.
- If `MAYACODE_SUDO_PASSWORD` is set, the script writes a temporary askpass helper with mode `0700` in a `mktemp` directory and exports `SUDO_ASKPASS`. The helper is removed by a trap on exit.
- Otherwise sudo prompts interactively.
- The script never echoes the password and never writes it into logs or the repository.

### 6.3 Install sequence

1. Stop a running Mayacode instance.
2. Remove the previous package when present with `apt-get remove -y mayacode`.
3. Install the new package with `apt-get install -y ./dist/mayacode_<version>_amd64.deb`.
4. Verify `/opt/Mayacode/mayacode` exists and is executable.
5. Install Mayaagenticway through `scripts/sh/agenticway.sh`.
6. Verify the rules bundle at the resolved path.
7. Print the launch command and the resolved rules path.

Flags:

- `--no-agenticway` skips the rules bootstrap.
- `--agenticway-dir <path>` installs Mayaagenticway from a local checkout instead of cloning.
- `--force` reinstalls even when the same version is present.
- `--launch` starts Mayacode after installation when a display is available.

### 6.4 Idempotency

Running `install.sh` twice must succeed. The second run removes the old package, installs the same version, and reports the rules bundle as already current.

## 7. Mayaagenticway bootstrap

Mayaagenticway is an independent repository and is never vendored.

Resolution order:

1. `--agenticway-dir` argument.
2. `MAYACODE_AGENTICWAY_SOURCE` environment variable.
3. Official repository URL from `MAYACODE_AGENTICWAY_REPO`, defaulting to `https://github.com/mayastranawalokanusantara/mayaagenticway.git`.

Behavior:

- Clone shallow into a temporary directory or copy the provided directory.
- Run its `install.sh`.
- Its installer writes to `${XDG_DATA_HOME:-$HOME/.local/share}/mayaagenticway`.
- Verify `AGENTS.md` and at least one `skills/*/SKILL.md` file.
- On failure, Mayacode remains installed and the user sees a clear, non fatal warning plus retry instructions.

Boundary rule: the application source contains no Mayaagenticway rule text. Only the installer knows how to fetch it, and the URL is configurable.

## 8. Terminal installation

Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/mayastranawalokanusantara/mayacode/main/scripts/sh/install.sh | bash
```

When invoked through a pipe, the script detects that it has no local checkout and performs:

1. Install build dependencies when missing (`git`, `curl`, `nodejs`, `npm`) using apt.
2. Clone the repository into a temporary directory at the requested tag or main.
3. Run `build.sh`.
4. Run the install sequence.
5. Remove the temporary directory through a trap.

Environment overrides:

- `MAYACODE_VERSION` selects a tag. Default is `main`.
- `MAYACODE_INSTALL_DIR` selects the temporary clone root.
- `MAYACODE_SKIP_BUILD=1` requires `MAYACODE_DEB_URL`.
- `MAYACODE_SUDO_PASSWORD` enables non interactive privilege escalation.

Windows phase two:

```powershell
irm https://raw.githubusercontent.com/mayastranawalokanusantara/mayacode/main/scripts/windows/install.ps1 | iex
```

The PowerShell installer resolves the latest NSIS artefact from the releases API, verifies the SHA256, installs per user, and bootstraps Mayaagenticway through its PowerShell installer. The script is included now, exercised when Windows packaging lands.

## 9. Release process

1. Version bump in `package.json` and `docs/changelog.md`.
2. `bash scripts/sh/build.sh` on a clean Ubuntu runner.
3. Verify `dist/SHA256SUMS`.
4. Tag `v<version>` and push the tag.
5. Create a GitHub release with the `.deb`, `SHA256SUMS`, and screenshots.
6. Run `bash scripts/sh/install.sh` on a clean Ubuntu machine and confirm the rules bundle installs.

## 10. Uninstall

`bash scripts/sh/uninstall.sh`:

- Removes the `mayacode` package.
- Leaves user data in place by default.
- `--purge` removes `${XDG_DATA_HOME}/mayacode` and `${XDG_CONFIG_HOME}/mayacode`.
- Mayaagenticway is not removed automatically because other harnesses may use it. `--purge-agenticway` removes it explicitly.

## 11. Security requirements

- No secret is written to `package.json`, scripts, source, or build artefacts.
- The build does not mount host credentials into containers.
- The installer refuses to run when the repository contains an uncommitted `.env` with secret-shaped values.
- `npm ci` uses a frozen lockfile and `--ignore-scripts`.
- A pre release scan greps for `sk-`, `oc_sk-`, `ghp_`, and private key headers across the tree and fails the build on a match outside documented placeholders.
- The Debian package does not include `.git`, `node_modules`, test screenshots, or source maps.

## 12. Acceptance criteria

- A clean Ubuntu machine with Docker and Node installed produces a `.deb` through `bash scripts/sh/build.sh`.
- `bash scripts/sh/install.sh` installs or upgrades the application and reports the Mayaagenticway path.
- `curl | bash` installs the same version on a machine without the repository.
- The application launches from the desktop entry and from `/opt/Mayacode/mayacode`.
- A second install run succeeds without manual cleanup.
- `scripts/sh/uninstall.sh` removes the package and leaves user data unless `--purge` is passed.
- No secret material appears in the built artefact or the repository history.
