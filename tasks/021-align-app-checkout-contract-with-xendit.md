---
id: "021"
title: "Align app checkout contract with Xendit"
type: "refactor"
status: "in-progress"
created_at: "2026-12-12"
updated_at: "2026-12-12"
---

# [Refactor] Align app checkout contract with Xendit

## Description
The platform now uses Xendit Payment Sessions instead of Midtrans. Update the desktop checkout contract and browser handoff provider type so the app never treats a Xendit order as Midtrans.

## Acceptance Criteria
- [x] `PlatformCheckout.provider` accepts `xendit` instead of `midtrans`.
- [x] Platform client checkout response uses the `xendit` provider type.
- [x] Typecheck and unit tests pass.
- [x] Source listing refreshed.

## Context / Notes
- Platform task 004 replaces the payment provider.
- No runtime behavior changes beyond the provider label.
