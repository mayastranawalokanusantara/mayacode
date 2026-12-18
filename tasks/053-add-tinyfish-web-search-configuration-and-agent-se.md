---
id: "053"
title: "Add TinyFish web search configuration and agent search tool"
type: "feature"
status: "in-progress"
created_at: "2026-12-18"
updated_at: "2026-12-18"
---

# [Feature] Add TinyFish web search configuration and agent search tool

## Description
Add a TinyFish-compatible web search configuration surface in Settings, encrypted API key storage, a default seeded TinyFish base URL, a 30 searches per minute client-side rate limiter, and a read-only `search_web` agent tool.

## Acceptance Criteria
- [x] Search preferences seed the default base URL `https://api.search.tinyfish.ai`, support custom TinyFish-compatible base URLs, and encrypt the API key locally with a masked view value.
- [x] Settings gains a Search page with base URL and API key fields, TinyFish default reset, save action, test search action, and 30 searches per minute free tier note.
- [x] TinyFish client calls the configured base URL with GET query parameters and the `X-API-Key` header, parses ranked results and metadata, and maps auth, rate limit, quota, timeout, and invalid response errors to safe messages.
- [x] Main process enforces a 30 requests per 60 second sliding window and queues searches automatically within the limit.
- [x] Agent runtime exposes the read-only `search_web` tool with query, purpose, domain type, recency, domain filters, location, and language options; instructions cover citation, configuration, rate limit, and untrusted web content.
- [x] Unit tests cover config seeding, URL/key validation, rate limiting, TinyFish request/response handling, error mapping, and service flow; Electron E2E covers Search settings, test search, and an agent tool call from chat.
- [x] Typecheck, unit tests, build, Electron E2E, and visual review of new screenshots pass.
- [x] Live TinyFish and OpenCode Go testing completed through the Playwright UI flow, and installed app launch and chat verified with Playwright.
- [x] Documentation updated.

## Context / Notes
- Target files: `src/shared/contracts/search.contract.ts`, `src/main/search/*`, `src/main/ipc/search.ipc.ts`, `src/main/agent/agent-tools.ts`, `agent-runtime.ts`, `instructions.ts`, `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/src/features/settings/search-panel.tsx`, `settings-modal.tsx`, `src/renderer/src/features/chat/tool-row.tsx`, tests, README, docs/prds.
- Default search API base URL: `https://api.search.tinyfish.ai`. API key is not seeded or committed; the user enters it in Settings > Search.
- Evidence screenshots: `44-search-settings-default.png`, `45-search-settings-configured.png`, `46-web-search-chat.png`.
- Live verification used API keys passed only through runtime environment values and temporary profile directories; no real keys were written to the repository.
