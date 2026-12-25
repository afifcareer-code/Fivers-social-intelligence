import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

/**
 * Every statement may run more than once: several server instances can start together.
 * Deleting an account removes its content, comments, and history with it.
 */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS live_accounts (
    platform TEXT NOT NULL,
    account_id TEXT NOT NULL,
    workspace_id UUID NOT NULL,
    profile JSONB NOT NULL,
    token TEXT,
    last_synced_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (platform, account_id),
    UNIQUE (workspace_id, platform)
  )`,
  `CREATE TABLE IF NOT EXISTS live_content (
    platform TEXT NOT NULL,
    content_id TEXT NOT NULL,
    account_id TEXT NOT NULL,
    item JSONB NOT NULL,
    published_at TIMESTAMPTZ NOT NULL,
    removed_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (platform, content_id),
    FOREIGN KEY (platform, account_id) REFERENCES live_accounts ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS live_content_account ON live_content (platform, account_id)`,
  `CREATE TABLE IF NOT EXISTS live_comments (
    platform TEXT NOT NULL,
    comment_id TEXT NOT NULL,
    account_id TEXT NOT NULL,
    comment JSONB NOT NULL,
    published_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (platform, comment_id),
    FOREIGN KEY (platform, account_id) REFERENCES live_accounts ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS live_comments_account ON live_comments (platform, account_id)`,
  `CREATE TABLE IF NOT EXISTS live_content_daily (
    platform TEXT NOT NULL,
    content_id TEXT NOT NULL,
    day DATE NOT NULL,
    views INTEGER,
    likes INTEGER,
    comments INTEGER,
    shares INTEGER,
    saves INTEGER,
    reach INTEGER,
    PRIMARY KEY (platform, content_id, day),
    FOREIGN KEY (platform, content_id) REFERENCES live_content ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS live_account_daily (
    platform TEXT NOT NULL,
    account_id TEXT NOT NULL,
    day DATE NOT NULL,
    followers INTEGER NOT NULL,
    PRIMARY KEY (platform, account_id, day),
    FOREIGN KEY (platform, account_id) REFERENCES live_accounts ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS live_sync_logs (
    id TEXT PRIMARY KEY,
    workspace_id UUID NOT NULL,
    log JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS live_sync_logs_workspace ON live_sync_logs (workspace_id, created_at DESC)`,
];

let client: NeonQueryFunction<false, false> | null = null;
let schemaReady: Promise<unknown> | null = null;

function getDatabaseUrl(): string {
  return (process.env['DATABASE_URL'] || process.env['POSTGRES_URL'] || '').trim();
}

/** Without a database the app still works, keeping data in the browser as before. */
export function isDatabaseConfigured(): boolean {
  return getDatabaseUrl() !== '';
}

export async function query<Row = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<Row[]> {
  client ??= neon(getDatabaseUrl());
  const sql = client;
  schemaReady ??= sql
    .transaction([
      // Two instances creating the same table at once would otherwise collide.
      sql.query('SELECT pg_advisory_xact_lock(727401)'),
      ...SCHEMA.map((statement) => sql.query(statement)),
    ])
    .catch((err) => {
      schemaReady = null;
      throw err;
    });
  await schemaReady;
  return (await sql.query(text, params)) as Row[];
}
