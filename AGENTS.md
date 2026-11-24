# Mayacode Repository Rules

This repository ships the Mayacode desktop harness. Global operating rules and skills come from the separate Mayaagenticway bundle and are never vendored here.

## Required setup

```bash
curl -fsSL https://raw.githubusercontent.com/mayastranawalokanusantara/mayaagenticway/main/install.sh | bash
```

The application and the agent runtime resolve the bundle from `MAYACODE_AGENTICWAY_HOME`, `MAYAAGENTICWAY_HOME`, or the XDG data directory. Do not copy rule text into this repository.

## Task discipline

- Every change starts from a task in `tasks/` locked in `tasks/CURRENT.md`.
- Use the helper at `skills/task-orchestration/scripts/task-helper.sh` inside the installed Mayaagenticway bundle, or the local `tasks/` convention when the bundle is unavailable.
- Reference the task in every commit with `refs task-<id>` and close it with `closes task-<id>`.
- Work task by task with immediate micro-commits. Never hoard diffs.

## Stack

- Electron 45, electron-vite 6, React 19, TypeScript 7.
- Tailwind CSS 4 with monochrome light and dark tokens.
- Monaco read only viewer, SQLite through `node:sqlite`.
- OpenAI Agents SDK and the OpenAI client with BYOK providers.
- Vitest for unit tests, Playwright for Electron end to end tests.

## Commands

```bash
npm ci --ignore-scripts
node node_modules/electron/install.js
npm run typecheck
npm test
npm run e2e
npm run build
bash scripts/sh/build.sh
bash scripts/sh/install.sh
```

## Architecture

- Main process code lives in `src/main` and owns SQLite, providers, file access, and the agent runtime.
- The renderer never imports Node.js modules. All calls go through the typed preload bridge.
- Shared contracts live in `src/shared/contracts`.
- Keep files near 150 lines and split by responsibility.
- Product and architecture contracts live in `docs/prds`.

## Security

- Never commit API keys, tokens, passwords, or `.env` files.
- Do not embed provider credentials in URLs or renderer code.
- File tools are confined to the project root and `.git` is off limits.
- Agent writes require explicit user approval.
- Dependencies stay pinned and installs use `--ignore-scripts` unless a verified native binary needs an explicit install step.
- The build scans tracked files for secret shapes and fails on a match.

## Quality gates

- Typecheck, unit tests, and Electron end to end tests must pass before a release commit.
- Visual changes require fresh screenshots in `docs/preview/screenshots` and a review of every image.
- Packaging changes require a successful `bash scripts/sh/build.sh` and `bash scripts/sh/install.sh` on Ubuntu.

## Language

All source code, comments, documentation, UI copy, commit messages, and pull request text are English. No emojis. No em dashes.
