---
id: "017"
title: "Add Guarded Terminal Tool and Multi Platform Shell Layer"
type: "feature"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Feature] Add Guarded Terminal Tool and Multi Platform Shell Layer

## Description
Add a per command approved terminal tool, stream output into the chat, terminate process trees safely, and prepare the application for a Windows release without breaking the Linux target.

## Acceptance Criteria
- [x] `run_command` tool runs in the project root or a guarded subdirectory
- [x] Every command requires explicit approval showing command, cwd, and timeout
- [x] Output streams into the tool card and remains collapsed until opened
- [x] Output is capped at 100,000 characters
- [x] Environment is scrubbed of token, secret, password, key, credential, auth, cookie, and session variables
- [x] Timeout defaults to 120 seconds and caps at 300 seconds
- [x] Process tree is killed on timeout, abort, and stop
- [x] Nonzero exits, timeouts, and aborts mark the tool row failed
- [x] Platform shell adapter covers bash, zsh, and PowerShell
- [x] Windows paths use LOCALAPPDATA and APPDATA
- [x] Windows ICO icon, NSIS config, PowerShell build script, and installer scaffold exist
- [x] Multi platform PRD documents the Windows release requirements
- [x] Unit tests cover shell selection, environment scrubbing, exit codes, timeout, and abort
- [x] Playwright covers command approval, execution, output expansion, and restore
- [x] Live provider test approved and ran `node --version`, returning v22.22.1
- [x] Debian package rebuilt and installed
- [x] Source listing regenerated

## Context / Notes
- Windows build and installer are scaffolded but not yet tested on a Windows machine
- Commands run with the user's permissions, guarded by approval rather than a container
