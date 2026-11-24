---
id: "004"
title: "Implement BYOK Provider Registry and Dynamic Model Discovery"
type: "feature"
status: "done"
created_at: "2026-11-24"
updated_at: "2026-11-24"
---

# [Feature] Implement BYOK Provider Registry and Dynamic Model Discovery

## Description
Deliver the bring your own key provider registry with encrypted key storage, preset seeding, CRUD IPC, live model discovery, and cached model catalogs.

## Acceptance Criteria
- [x] Presets seeded once for OpenCode Go, DeepSeek, and OpenAI
- [x] Provider CRUD stores encrypted keys with masked previews only
- [x] Key vault uses OS safeStorage and an AES-256-GCM fallback with a 0600 key file
- [x] Live model discovery reads `GET /models` and tolerates envelope variants
- [x] Model catalog cached per provider with explicit refresh
- [x] Connection test maps unauthorized, unreachable, and invalid payload states
- [x] Zod validated IPC for list, create, update, remove, test, and models
- [x] Unit tests cover masking, parsing, provider CRUD, and model cache

## Context / Notes
- OpenCode Go base URL: https://opencode.ai/inference/go/openai/v1
- OpenCode Go requires the `x-opencode-session` header, supplied per run by the agent runtime
- Versioned migration 2 adds the API key hint column
