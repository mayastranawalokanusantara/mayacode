---
id: "019"
title: "Add platform account login and premium skills marketplace"
type: "feature"
status: "todo"
created_at: "2026-12-12"
updated_at: "2026-12-12"
---

# [Feature] Add platform account login and premium skills marketplace

## Description
Connect Mayacode to the closed Mayacode Platform. Users sign in with Google through the platform in the system browser, the app receives a scoped app token, and the Skills surface lists free Mayaagenticway skills plus premium skills with prices and access actions.

## Acceptance Criteria
- [ ] App settings store the platform base URL and an encrypted app token; logout clears both without touching provider keys.
- [ ] Login flow opens the system browser to the platform connect URL with state and PKCE, listens on a loopback callback, validates state, and exchanges the one-time code.
- [ ] IPC contracts expose auth state, login, logout, catalog, trial, checkout, install, uninstall, and sync operations with typed results.
- [ ] A Skills destination is reachable from the workspace and shows free and premium skills from the platform catalog.
- [ ] Premium cards show price in IDR, trial state, access expiry, install state, and clear disabled/loading/error states.
- [ ] Try skill starts the seven day trial only on click, then refreshes entitlement state.
- [ ] Subscribe opens the platform checkout in the system browser and the app refreshes entitlement on focus.
- [ ] Signed out users see a login gate with no profitless dead ends; signed in users see their Google identity and logout.
- [ ] Offline and platform-unreachable states are explicit and do not fabricate entitlements.
- [ ] Unit tests cover token storage, PKCE/state validation, login URL construction, and catalog status mapping; typecheck and build pass.

## Context / Notes
- Platform contract is defined in `mayacode-platform` task 003.
- Login must never embed Google in an Electron BrowserWindow. Use the system browser and a loopback listener.
- Design follows the existing monochrome light/dark tokens; no new accent palette.
- Target files: `src/main/platform`, `src/main/ipc/platform.ipc.ts`, `src/preload/index.ts`, `src/shared/contracts`, `src/renderer/src/features/skills`.
