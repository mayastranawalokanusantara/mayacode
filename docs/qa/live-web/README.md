# Live Web Engineering QA

- Date: 2026-11-24
- Application: Mayacode 0.1.0 installed from `dist/mayacode_0.1.0_amd64.deb`
- Runtime: Ubuntu 26.04, Electron 45, Node 24
- Model: `deepseek-v4.1-flash` through the Go provider preset
- Context window reported by the provider: 1,000,000 tokens
- Provider key: supplied only through an environment variable. It is not present in this repository, these prompts, or any screenshot.

## Purpose

Stress the harness with realistic web engineering work instead of mocked responses. The suite builds a complete zero-dependency web application from an empty folder, runs a focused repair and documentation pass, performs a read-only architecture review, and verifies the generated application with an independent Playwright browser suite.

## Test cases

| ID | Case | Prompt |
| --- | --- | --- |
| TC-01 | Build a complete Kanban web app from scratch | [`prompts/01-build-kanban.md`](./prompts/01-build-kanban.md) |
| TC-02 | Fix form behavior and add technical documentation | [`prompts/02-fix-and-document.md`](./prompts/02-fix-and-document.md) |
| TC-03 | Read three files and summarize the architecture, without edits | [`prompts/03-read-only-review.md`](./prompts/03-read-only-review.md) |
| TC-04 | Independent browser verification of the generated app | Playwright with Google Chrome |
| TC-05 | Delete confirmation behavior | Playwright dialog handling |
| TC-06 | Real terminal command with approval | `run_command` with `node --version` |

The harness auto-approves file writes so the run can finish unattended. The generated project is a disposable fixture under `/tmp`.

## Results

### TC-01 Build

- Generated `index.html` 7.4 KB, `styles.css` 12.1 KB, and `app.js` 23.7 KB, about 1,700 lines total.
- 20 model turns, 63k context used, all tool cards visible with approval gates.
- The open-ended prompt kept iterating beyond the first working build. The harness stopped it at its 15 minute guard and did not impose a product turn limit.
- The generated app already passed the initial core matrix before the harness stop.

### TC-02 Fix and document

- The model made 4 approved writes.
- It fixed the form so Save and Cancel close it, reset fields, and return focus to the New card button.
- It produced a 12,292 byte `README.md` and a 9,245 byte `docs/manual-test.md`.
- Verified form close and focus restoration independently.

### TC-06 Real terminal command

- Prompt: run `node --version` through `run_command` and report only the output.
- One command approval, command completed in 0.2 seconds, and the model answered `v22.22.1`.
- Output stayed collapsed in the command card until expanded, and the approval card showed the exact command, cwd, and timeout.
- No page errors, no secret environment variables exposed.

### TC-03 Read only review

- Three file reads and a five bullet architecture summary.
- 15 messages in the session, 7 carried token counters: 5 tool cards and 2 assistant cards.
- Context usage finished at 32k of 1.0M.
- The per-turn counters are attached to the individual tool or assistant card. There is no stacked turn list.

## Browser verification matrix

| Check | Result |
| --- | --- |
| Page loads with no console or page errors | Pass |
| Empty column states | Pass |
| Create card with title and notes | Pass |
| Search match and no-match state | Pass |
| Move card with accessible buttons | Pass |
| Native drag and drop between columns | Pass |
| Edit card title | Pass |
| Delete card with confirmation | Pass |
| Cards persist after reload | Pass |
| Theme toggles and persists after reload | Pass |
| Export JSON download with card data | Pass, 2 cards |
| Import valid JSON | Pass |
| Invalid JSON shows import error | Pass |
| 360 px viewport has no horizontal overflow | Pass |
| Escape closes the form | Pass |
| Focus returns to New card after save | Pass |

## Findings

1. Token counters were originally stacked in a long Turn 1 to Turn N list below the conversation. They now attach to the card produced by that turn, both while streaming and after reload.
2. The context window was missing because the provider nests it under `limit.context`. It is now parsed and cached, so the bar displays 32k of 1.0M instead of a bare number.
3. Long model responses were cut by a two minute client timeout. The timeout is now ten minutes with two transient retries.
4. A dropped stream kept no partial answer. Partial output is now persisted, marked `Interrupted`, and can be continued.
5. The generated app initially left the card form open after saving. The model fixed it in TC-02 and the behavior is verified.

## Reproduce

Create a disposable project directory and a prompt file, then run the driver with a provider key in the environment:

```bash
export MAYACODE_LIVE_KEY='your-key'
export MAYACODE_LIVE_PROJECT='/tmp/mayacode-live-project'
export MAYACODE_LIVE_PROMPT_FILE='docs/qa/live-web/prompts/03-read-only-review.md'
export MAYACODE_LIVE_MODEL='deepseek-v4.1-flash'
export MAYACODE_LIVE_SHOT='/tmp/mayacode-live-shot.png'
node scripts/qa/live-web-driver.mjs
```

The driver creates an isolated XDG data directory, configures the Go provider preset, sends the prompt, approves write requests, waits for completion, and prints a JSON summary with token and message statistics. It never writes the key to disk.

Use only disposable projects. The driver approves writes automatically.

## Artefacts

- [`after-turn2.png`](./after-turn2.png): Mayacode after the repair and documentation turn.
- [`per-card-tokens.png`](./per-card-tokens.png): per-card token counters during a read-only review.
- [`live-terminal.png`](./live-terminal.png): real terminal command after approval with the version output.
- [`generated-empty.png`](./generated-empty.png): generated app, empty state.
- [`generated-populated-dark.png`](./generated-populated-dark.png): generated app with a card in dark theme.
- [`generated-mobile.png`](./generated-mobile.png): generated app at 360 px.
- [`generated-final-verified.png`](./generated-final-verified.png): final visually verified state.
- [`kanban-app.zip`](./kanban-app.zip): generated application and its documentation.
