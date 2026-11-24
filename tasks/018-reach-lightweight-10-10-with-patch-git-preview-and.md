---
id: "018"
title: "Reach Lightweight 10/10 With Patch Git Preview and Safe Auto Approvals"
type: "feature"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Feature] Reach Lightweight 10/10 With Patch Git Preview and Safe Auto Approvals

## Description
Close the remaining monolith workflow gaps without adding LSP servers, a second browser runtime, Git libraries, or persistent indexes.

## Acceptance Criteria
- [x] `apply_patch` performs exact text edits with ambiguity checks and rejected no-ops
- [x] Every patch requires approval and renders an expanded diff
- [x] Git status, diff, log, and commit tools run through the system Git binary
- [x] Git commit requires approval and never pushes
- [x] Trusted command prefixes auto-approve safe read-only commands only
- [x] Shell operators, redirection, chaining, and absolute paths bypass auto-approval
- [x] Safety settings let the user edit the trusted prefix list
- [x] `preview_page` captures project HTML or loopback URLs through hidden Electron Chromium
- [x] Preview returns title, DOM text, page size, console warnings, and a screenshot
- [x] Preview rejects remote URLs and credentials
- [x] `search_symbols` covers TypeScript, JavaScript, Python, Go, Rust, PHP, Java, C#, Ruby, Swift, and Lua
- [x] No language server and no persistent symbol index
- [x] No new runtime dependency for patch, Git, symbols, or preview
- [x] Unit tests cover patch, Git, symbol search, trusted commands, and preview URL policy
- [x] Playwright covers terminal, preview capture, approval, and restore
- [x] Debian package rebuilt and installed
- [x] Source listing regenerated during build
- [x] Pushed to `devv` and `main`

## Context / Notes
- Preview uses the existing Electron Chromium process, so no browser download is required
- Preview screenshots are live tool card artifacts and are not persisted across a full restart
- Windows build and terminal scaffolding remain prepared but untested on Windows
EOF