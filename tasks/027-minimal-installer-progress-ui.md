---
id: "027"
title: "Minimal installer progress UI"
type: "feature"
status: "done"
created_at: "2026-12-13"
updated_at: "2026-12-13"
---

# [Feature] Minimal installer progress UI

## Description
Replace the verbose installer and build logs with a compact step list, a live progress bar, and a single log file. Keep full command output available on failure and through MAYACODE_VERBOSE.

## Acceptance Criteria
- [x] Installer prints a compact header without ASCII banners.
- [x] Every long step shows a live loading bar and completes with a duration.
- [x] Build, package, and rules bootstrap output stays out of the terminal unless it fails.
- [x] Full output is written to one timestamped log file.
- [x] Installer final summary lists launch command, binary path, and log path.
- [x] Build and rules steps can run standalone or nested.
- [x] Shell syntax, build pipeline, packaging, and nested rules bootstrap pass.
