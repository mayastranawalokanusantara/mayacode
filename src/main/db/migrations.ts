export type Migration = {
  version: number;
  sql: string;
};

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    sql: `
      CREATE TABLE projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        path TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL,
        last_opened_at TEXT NOT NULL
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

      CREATE TABLE sessions (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        provider_id TEXT REFERENCES providers(id) ON DELETE SET NULL,
        model TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX idx_sessions_project ON sessions(project_id, updated_at DESC);

      CREATE TABLE messages (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
        sequence INTEGER NOT NULL,
        role TEXT NOT NULL,
        payload TEXT NOT NULL,
        text TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        UNIQUE(session_id, sequence)
      );

      CREATE INDEX idx_messages_session ON messages(session_id, sequence);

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
    `,
  },
  {
    version: 2,
    sql: `
      ALTER TABLE providers ADD COLUMN api_key_hint TEXT;
    `,
  },
  {
    version: 3,
    sql: `
      ALTER TABLE sessions ADD COLUMN context_tokens INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE sessions ADD COLUMN context_window INTEGER;
      ALTER TABLE messages ADD COLUMN is_compaction INTEGER NOT NULL DEFAULT 0;
    `,
  },
  {
    version: 4,
    sql: `
      CREATE TABLE premium_skills (
        skill_id TEXT PRIMARY KEY,
        slug TEXT NOT NULL,
        name TEXT NOT NULL,
        version TEXT NOT NULL,
        sha256 TEXT NOT NULL,
        bytes INTEGER NOT NULL,
        kind TEXT NOT NULL,
        entitlement_ends_at TEXT NOT NULL,
        installed_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX idx_premium_skills_expiry ON premium_skills(entitlement_ends_at);
    `,
  },
  {
    version: 5,
    sql: `
      CREATE TABLE premium_catalog (
        skill_id TEXT PRIMARY KEY,
        slug TEXT NOT NULL,
        name TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        price_idr INTEGER NOT NULL DEFAULT 0,
        trial_days INTEGER NOT NULL DEFAULT 7,
        version TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL
      );

      CREATE INDEX idx_premium_catalog_name ON premium_catalog(name);
    `,
  },
  {
    version: 6,
    sql: `
      ALTER TABLE premium_catalog ADD COLUMN access_active INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE premium_catalog ADD COLUMN access_source TEXT NOT NULL DEFAULT 'none';
      ALTER TABLE premium_catalog ADD COLUMN access_ends_at TEXT;
      ALTER TABLE premium_catalog ADD COLUMN trial_available INTEGER NOT NULL DEFAULT 1;
    `,
  },
  {
    version: 7,
    sql: `
      CREATE TABLE session_plans (
        session_id TEXT PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,
        payload TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `,
  },
  {
    version: 8,
    sql: `
      ALTER TABLE premium_catalog ADD COLUMN kind TEXT NOT NULL DEFAULT 'skill';
      UPDATE premium_catalog SET kind = 'feature' WHERE slug = 'document-media-workspace';
    `,
  },
];
