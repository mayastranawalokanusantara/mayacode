# PRD 002: System Architecture and Data Model

- Product: Mayacode
- Status: Approved for implementation
- Version: 1.0
- Last updated: 2026-11-24

## 1. Technology baseline

| Layer | Choice | Version |
| --- | --- | --- |
| Desktop shell | Electron | 45.4.1 |
| Build tool | electron-vite | 6.0.0 |
| UI runtime | React | 19.3.1 |
| Language | TypeScript | 7.0.2 |
| Bundler | Vite | 8.3.8 |
| Styling | Tailwind CSS | 4.3.5 |
| Source viewer | monaco-editor | 0.58.0 |
| State | Zustand | 5.1.0 |
| Validation | Zod | 4.6.7 |
| Agent runtime | @openai/agents | 0.22.0 |
| Provider client | openai | 7.63.0 |
| Persistence | node:sqlite (DatabaseSync) | Electron Node 24 runtime |
| Packaging | electron-builder | 26.18.0 |

Versions are pinned in `package.json` and verified against the public npm registry before installation. The implementation must not rely on versions recalled from memory.

## 2. Process model

Mayacode uses the standard Electron three process model.

```text
+---------------------------------------------------------------+
| Renderer (Chromium, sandboxed)                                |
| React UI, Zustand stores, Monaco, no Node.js access           |
+----------------------------+----------------------------------+
                             | contextBridge, typed IPC
+----------------------------v----------------------------------+
| Preload (isolated)                                            |
| Exposes window.mayacode with narrow, typed methods            |
+----------------------------+----------------------------------+
                             | ipcMain handlers, schema validation
+----------------------------v----------------------------------+
| Main (Node.js)                                                |
| SQLite, file system, provider keys, agent runtime, windows    |
+---------------------------------------------------------------+
```

Rules:

- The renderer never imports Node.js modules and never touches the file system directly.
- The preload script exposes a single frozen object with methods, not raw `ipcRenderer`.
- Every `ipcMain.handle` validates input with a Zod schema before use.
- Renderer receives events only through subscribed channels.

### 2.1 Window security

`BrowserWindow` uses:

- `contextIsolation: true`
- `nodeIntegration: false`
- `sandbox: true`
- `webSecurity: true`
- A preload script compiled from `src/preload/index.ts`
- A Content Security Policy header that allows only bundled assets and `connect-src 'none'` in the renderer. Provider traffic is made by the main process only.

## 3. Source layout

```text
src/
  main/
    index.ts
    app-lifecycle.ts
    windows/
      main-window.ts
      window-controls.ts
    db/
      database.ts
      migrations.ts
      repositories/
        projects.repository.ts
        sessions.repository.ts
        messages.repository.ts
        providers.repository.ts
        settings.repository.ts
    projects/
      project.service.ts
      file-tree.service.ts
      file-read.service.ts
      path-guard.ts
    providers/
      provider.service.ts
      model-catalog.service.ts
      key-vault.ts
    agent/
      agent-runtime.ts
      agent-tools.ts
      agenticway-loader.ts
      approval-bridge.ts
      session-store.ts
    settings/
      settings.service.ts
    ipc/
      register-ipc.ts
      projects.ipc.ts
      files.ipc.ts
      sessions.ipc.ts
      providers.ipc.ts
      chat.ipc.ts
      system.ipc.ts
    logging/
      logger.ts
  preload/
    index.ts
    api.ts
  renderer/
    index.html
    src/
      main.tsx
      app/
        App.tsx
        providers.tsx
      features/
        welcome/
        workspace/
        explorer/
        viewer/
        chat/
        sessions/
        providers/
        settings/
      components/
      hooks/
      lib/
      styles/
  shared/
    contracts/
      project.contract.ts
      file.contract.ts
      session.contract.ts
      provider.contract.ts
      chat.contract.ts
      ipc-channels.ts
    constants/
```

Rules:

- Files stay near or below 150 lines. Split by responsibility when a file grows.
- Types and schemas live next to the feature that owns them.
- Shared types live in `src/shared/contracts` and are imported through path aliases.
- No catch all `utils.ts`. A helper must have a domain name.

Path aliases:

- `@shared/*` maps to `src/shared/*`
- `@main/*` maps to `src/main/*`
- `@renderer/*` maps to `src/renderer/src/*`

## 4. IPC contract

Channels are grouped by domain. Each request returns `{ ok: true, data }` or `{ ok: false, error: { code, message } }` so the renderer can render failures without exceptions crossing the bridge.

| Channel | Direction | Payload | Result |
| --- | --- | --- | --- |
| `project:open-dialog` | invoke | none | `Project \| null` |
| `project:list` | invoke | none | `Project[]` |
| `project:activate` | invoke | `{ projectId }` | `Project` |
| `project:remove` | invoke | `{ projectId }` | `void` |
| `files:list` | invoke | `{ projectId, relativePath }` | `FileNode[]` |
| `files:read` | invoke | `{ projectId, relativePath }` | `FileContent` |
| `files:changed` | send to renderer | `{ projectId }` | none |
| `sessions:list` | invoke | `{ projectId }` | `Session[]` |
| `sessions:create` | invoke | `{ projectId, providerId, model }` | `Session` |
| `sessions:rename` | invoke | `{ sessionId, title }` | `Session` |
| `sessions:delete` | invoke | `{ sessionId }` | `void` |
| `sessions:messages` | invoke | `{ sessionId }` | `ChatMessage[]` |
| `providers:list` | invoke | none | `ProviderView[]` |
| `providers:create` | invoke | `ProviderInput` | `ProviderView` |
| `providers:update` | invoke | `{ id, patch }` | `ProviderView` |
| `providers:remove` | invoke | `{ id }` | `void` |
| `providers:test` | invoke | `{ id }` | `ProviderTestResult` |
| `models:list` | invoke | `{ providerId, refresh }` | `ModelInfo[]` |
| `chat:send` | invoke | `{ sessionId, text }` | `RunHandle` |
| `chat:stop` | invoke | `{ runId }` | `void` |
| `chat:compact` | invoke | `{ sessionId }` | `{ summary, estimatedTokens }` |
| `settings:get` | invoke | none | `Preferences` |
| `settings:update` | invoke | `Partial<Preferences>` | `Preferences` |
| `system:theme` | invoke | `{ theme }` | `void` |
| `system:window` | invoke | `{ action }` | `void` |
| `agent:approval-response` | invoke | `{ approvalId, approved }` | `void` |
| `chat:event` | send to renderer | `ChatStreamEvent` | none |
| `agent:approval-request` | send to renderer | `ApprovalRequest` | none |
| `app:theme-changed` | send to renderer | `ThemeMode` | none |

Stream events:

```ts
type ChatStreamEvent =
  | { runId: string; type: 'run_started' }
  | { runId: string; type: 'text_delta'; delta: string }
  | { runId: string; type: 'reasoning_delta'; delta: string }
  | { runId: string; type: 'tool_started'; tool: ToolActivity }
  | { runId: string; type: 'tool_finished'; tool: ToolActivity }
  | { runId: string; type: 'message_committed'; message: ChatMessage }
  | { runId: string; type: 'turn_usage'; turn: number; usage: TokenUsage }
  | { runId: string | null; type: 'compaction_started'; reason: 'auto' | 'manual' }
  | { runId: string | null; type: 'compaction_finished'; summary: string; estimatedTokens: number }
  | { runId: string | null; type: 'compaction_failed'; error: AppError }
  | { runId: string; type: 'run_finished'; usage?: TokenUsage }
  | { runId: string; type: 'run_failed'; error: AppError }
  | { runId: string; type: 'run_cancelled' };
```

## 5. Persistence

### 5.1 Location

- Database: `${XDG_DATA_HOME:-$HOME/.local/share}/mayacode/mayacode.db`
- Logs: `${XDG_STATE_HOME:-$HOME/.local/state}/mayacode/logs/mayacode.log`
- The directory is created with mode `0700`, the database with mode `0600`.

### 5.2 Schema

```sql
CREATE TABLE schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  last_opened_at TEXT NOT NULL
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  provider_id TEXT REFERENCES providers(id) ON DELETE SET NULL,
  model TEXT,
  context_tokens INTEGER NOT NULL DEFAULT 0,
  context_window INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  sequence INTEGER NOT NULL,
  role TEXT NOT NULL,
  payload TEXT NOT NULL,
  is_compaction INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE(session_id, sequence)
);

CREATE TABLE providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  base_url TEXT NOT NULL,
  api_key_cipher TEXT,
  extra_headers TEXT NOT NULL DEFAULT '{}',
  preset_key TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE provider_models (
  provider_id TEXT NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  context_window INTEGER,
  fetched_at TEXT NOT NULL,
  PRIMARY KEY (provider_id, model_id)
);

CREATE TABLE preferences (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE run_usage (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
```

Rules:

- Foreign keys are enabled on every connection with `PRAGMA foreign_keys = ON`.
- WAL mode is enabled with `PRAGMA journal_mode = WAL`.
- Migrations run inside a transaction and are idempotent.
- Message payloads store the serialized agent item so a session can be replayed exactly.
- Deleting a project cascades to sessions, messages, and usage.

### 5.3 Message payload

The agent runtime persists provider neutral items:

```ts
type StoredMessage = {
  id: string;
  sessionId: string;
  sequence: number;
  role: 'user' | 'assistant' | 'tool' | 'system';
  createdAt: string;
  text: string;
  toolCalls?: Array<{ id: string; name: string; arguments: string }>;
  toolCallId?: string;
  usage?: { inputTokens: number; outputTokens: number };
};
```

`role` and `text` drive the UI. The complete SDK history is rebuilt by the runtime from these rows.

## 6. Provider layer

- `provider.service.ts` owns CRUD and validation.
- `key-vault.ts` encrypts and decrypts with `safeStorage` when the OS key store is available. On systems without a keyring (for example a minimal Linux session), it falls back to AES-256-GCM with a random 32 byte key stored in a `0600` file inside the application data directory. Plaintext keys are never written to SQLite, logs, or the renderer.
- `model-catalog.service.ts` calls `GET {baseURL}/models` with the decrypted key and a 15 second timeout.
- Model lists are cached in `provider_models` and refreshed on demand.
- A provider may define extra headers. OpenCode Go requires a stable `x-opencode-session` header, which the runtime supplies per session.
- The OpenAI Go preset is `https://opencode.ai/inference/go/openai/v1`.
- The DeepSeek preset is `https://api.deepseek.com/v1`.
- The OpenAI preset is `https://api.openai.com/v1`.
- Every provider request identifies the client with `User-Agent: mayacode/<version>`.

## 7. File system layer

- `path-guard.ts` resolves a requested relative path against the project root, then verifies the real path stays inside the root. Symlinks that escape are rejected.
- Directory listing is lazy and limited to 500 entries per directory.
- Skipped directories: `.git`, `node_modules`, `dist`, `build`, `out`, `.next`, `target`, `.venv`, `__pycache__`, `.cache`.
- File reads are limited to 2 MB. Binary detection uses a NUL byte scan of the first 8 KB.
- Only regular files are readable.
- No write operation is exposed to the renderer in the first release. Agent write tools require approval and use the same guard.

## 8. Agent runtime

The runtime lives in `src/main/agent`.

- `agent-runtime.ts` builds an `OpenAIProvider` from `@openai/agents` with `useResponses: false`, a custom `baseURL`, the decrypted key, and default headers.
- The provider is constructed per run so key rotation and provider edits apply immediately.
- `new Runner({ modelProvider, modelSettings })` executes the agent.
- The agent receives instructions assembled from: product identity, workspace path, Mayaagenticway global rules, project `AGENTS.md`, and a skill index.
- The agent receives tools from `agent-tools.ts`.
- Streaming uses `run(agent, input, { stream: true })` and maps SDK events to `ChatStreamEvent`.
- Abort uses an `AbortController` per run.
- Tracing is disabled with `setTracingDisabled(true)` so no data leaves the machine outside provider calls.

Detailed behavior is specified in PRD 003.

## 9. Error model

All failures cross IPC as:

```ts
type AppError = {
  code:
    | 'INVALID_INPUT'
    | 'NOT_FOUND'
    | 'PROJECT_UNREADABLE'
    | 'PATH_OUTSIDE_PROJECT'
    | 'FILE_TOO_LARGE'
    | 'BINARY_FILE'
    | 'NO_PROVIDER'
    | 'NO_API_KEY'
    | 'UNAUTHORIZED'
    | 'PROVIDER_UNREACHABLE'
    | 'PROVIDER_ERROR'
    | 'RUN_ABORTED'
    | 'KEY_STORE_UNAVAILABLE'
    | 'INTERNAL';
  message: string;
  detail?: string;
};
```

The main process logs the code and a redacted context object. API keys, authorization headers, and prompt bodies are never logged.

## 10. Testing strategy

- Unit tests with Vitest cover path guard, migrations, repositories, string redaction, and agenticway parsing.
- Integration tests cover IPC handlers through a mocked Electron module where practical.
- End to end tests use Playwright with `_electron.launch()` against a local mock provider server, so no real credentials are required in CI.
- Visual evidence captures the welcome screen, chat, split viewer, provider settings, light theme, and dark theme.
- A manual smoke test against a real provider validates streaming before release.

## 11. Constraints and risks

- R1: `node:sqlite` is tied to the Electron Node runtime. The build verifies it at startup and fails fast with a clear message if the API is unavailable.
- R2: Electron safeStorage on Linux depends on an available keyring. Systems without one get an explicit warning and cannot store keys.
- R3: Monaco adds bundle weight. Workers are bundled locally and lazy loaded so the chat surface stays fast.
- R4: Provider APIs differ in model metadata. The catalog parser tolerates missing fields.
