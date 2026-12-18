---
id: "054"
title: "Add autonomous search guidance and temp-first web downloads"
type: "feature"
status: "in-progress"
created_at: "2026-12-18"
updated_at: "2026-12-18"
---

# [Feature] Add autonomous search guidance and temp-first web downloads

## Description
Strengthen model instructions so the agent remembers it can search or download whenever it judges those capabilities would help, without keyword triggers, and add temp-first web download tools with explicit placement and cleanup flows.

## Acceptance Criteria
- [x] Agent instructions state that `search_web` and download tools are always available, there is no keyword trigger, and the model decides from the request when fresh or external sources are needed.
- [x] Instructions cover citation, untrusted external content, download licenses and attribution, temp-first lifecycle, `save_download` placement, `read_download` temporary text references, and `delete_download` cleanup.
- [x] `download_url` fetches public HTTP(S) files into temporary storage first, enforces a 50 MB limit, sanitizes filenames, handles redirects, and blocks localhost, private, link-local, credential-bearing, and DNS-private targets.
- [x] Download tools expose `download_url`, `list_downloads`, `read_download`, `save_download`, and `delete_download`. `save_download` requires a plan and user approval, copies into the project, and removes the temporary copy after success.
- [x] Temporary downloads are isolated under `MAYACODE_DOWNLOAD_HOME` or the OS temp directory, use 0600 permissions, and stale entries are cleaned at startup.
- [x] Unit tests cover URL blocking, DNS private answers, redirects, filename and extension inference, size/HTTP failures, text reads, project copy confinement, temp removal, and cleanup.
- [x] Electron E2E proves temporary storage before approval, approved copy into the project, temp cleanup after save, temporary text reference reading, and explicit deletion.
- [x] Live OpenCode Go test proves autonomous `search_web` use from a prompt with no search keyword and proves real temp-first image and PDF download, approval placement, and temp cleanup.
- [x] Typecheck, unit tests, build, Electron E2E, and visual review of new screenshots pass.
- [x] Documentation updated.

## Context / Notes
- Target files: `src/main/downloads/*`, `src/main/agent/download-tools.ts`, `src/main/agent/agent-tools.ts`, `agent-runtime.ts`, `instructions.ts`, `src/main/index.ts`, `src/paths.ts`, approval dialog, tool row, message list, tests, README, docs/prds.
- Temp-first lifecycle: `download_url` stores under `${MAYACODE_DOWNLOAD_HOME:-${TMPDIR:-/tmp}/mayacode-downloads}`; `save_download` copies into project after approval and removes temp; `read_download` supports text formats only; `delete_download` removes temporary references. Binary PDFs and images are placed in the project for the user or cleaned up.
- Local E2E private-network test override uses `MAYACODE_ALLOW_PRIVATE_DOWNLOADS=1` only in the Playwright launcher; production defaults to blocking local/private targets.
- Evidence screenshots: `47-download-approval.png`, `48-download-temp-chat.png`.
