---
id: "056"
title: "Auto refresh explorer after agent file changes"
type: "feature"
status: "in-progress"
created_at: "2026-12-18"
updated_at: "2026-12-18"
---

# [Feature] Auto refresh explorer after agent file changes

## Description
Refresh the project explorer automatically after the agent finishes file mutations instead of requiring a manual refresh click. Use durable main-process change events from successful file-mutating tools, a debounced 2 second renderer refresh, and preserve expanded folders during every refresh. Do not use interval polling.

## Acceptance Criteria
- [x] Broadcast a typed `files:changed` event `{ projectId }` from the main process to all renderer windows after successful project file mutations in `write_file`, `apply_patch`, `save_attachment`, `save_download`, and `run_command`; denied or failed actions do not emit.
- [x] Expose `window.mayacode.files.onChanged` through the typed preload bridge and subscribe in the renderer with a dedicated `useExplorerAutoRefresh` hook.
- [x] Debounce explorer refresh to 2 seconds after the last file change event for the active project, ignoring events for other projects and skipping pending refreshes if the user switches projects.
- [x] Preserve expanded folders and open file state when refreshing: re-list the project root plus every currently expanded directory, drop folders that no longer exist without error notices, and keep updated children so newly created, changed, or removed entries appear.
- [x] Manual refresh also preserves expanded folders and cancels any pending scheduled refresh; concurrent refresh calls use a sequence guard so stale responses never overwrite newer tree state.
- [x] Unit tests cover the exact 2 second debounce/reschedule, expanded-folder preservation, stale expanded-folder cleanup, other-project events, and project-switch cancellation.
- [x] Electron E2E test verifies an agent-created file under an expanded `src` folder appears in the tree automatically without clicking refresh while `src` stays expanded and `index.ts` remains visible.
- [x] Typecheck, full unit suite, production build, and full Electron E2E suite pass.
- [x] Documentation updated in README and product, architecture, and interface PRDs.

## Context / Notes
- Chose event-driven refresh over interval polling: no idle disk/IPC work, refreshes exactly after agent mutations, and avoids interrupting long runs or collapsing the tree.
- Main files: `src/main/ipc/files.ipc.ts`, `src/main/agent/agent-tools.ts`, `src/main/agent/download-tools.ts`, `src/main/agent/agent-runtime.ts`, `src/main/index.ts`.
- Shared and preload files: `src/shared/contracts/ipc-channels.ts`, `src/shared/contracts/project.contract.ts`, `src/shared/contracts/bridge.ts`, `src/preload/index.ts`.
- Renderer files: `src/renderer/src/stores/actions/files.ts`, `src/renderer/src/stores/types.ts`, `src/renderer/src/app/use-explorer-auto-refresh.ts`, `src/renderer/src/app/App.tsx`.
- Tests: `tests/unit/explorer-refresh.test.ts`, `tests/e2e/workspace.spec.ts`, `tests/e2e/mock-provider.ts`.
- E2E-generated screenshot churn under `docs/preview/screenshots` was restored because no visual design changed.
