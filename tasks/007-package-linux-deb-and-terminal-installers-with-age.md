---
id: "007"
title: "Package Linux Deb and Terminal Installers With AgenticWay Bootstrap"
type: "chore"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Chore] Package Linux Deb and Terminal Installers With AgenticWay Bootstrap

## Description
Ship a reproducible Debian build, a full installer that replaces the previous package and bootstraps Mayaagenticway, terminal and Windows installers, and uninstall tooling.

## Acceptance Criteria
- [x] `build.sh` cleans artefacts, installs from the frozen lockfile, scans secrets, audits, typechecks, tests, builds, and packages a `.deb`
- [x] Debian metadata, desktop entry, multi size icons, and checksum generated
- [x] `install.sh` builds when needed, removes the previous package, installs with apt, and verifies the binary
- [x] Sudo password handling uses a temporary askpass helper and never writes the password to disk
- [x] Mayaagenticway bootstrap resolves a local checkout or the official remote installer and verifies the bundle
- [x] Piped install clones the repository and runs the same build and install sequence
- [x] `uninstall.sh` and `scripts/windows/install.ps1` provided
- [x] Installed package verified: binary, desktop entry, icons, and 26 installed skills
- [x] No secret material in the repository or build output

## Context / Notes
- Package size: about 107 MB with the Electron runtime and bundled renderer
- Install target: `/opt/Mayacode/mayacode`, entry point `/usr/bin/mayacode`
- Mayaagenticway default install path: `${XDG_DATA_HOME:-$HOME/.local/share}/mayaagenticway`
