import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

/**
 * Every statement may run more than once: several server instances can start together.
 * Nothing here is ever deleted, and the foreign keys refuse to drop an account that has data.
 */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS app_users (
    id UUID PRIMARY KEY,
    google_sub TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL,
    name TEXT NOT NULL,
    picture TEXT NOT NULL DEFAULT '',
    workspace_id UUID NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_login_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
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
    FOREIGN KEY (platform, account_id) REFERENCES live_accounts
  )`,
  `CREATE INDEX IF NOT EXISTS live_content_account ON live_content (platform, account_id)`,
  `CREATE TABLE IF NOT EXISTS live_comments (
    platform TEXT NOT NULL,
    comment_id TEXT NOT NULL,
    account_id TEXT NOT NULL,
    comment JSONB NOT NULL,
    published_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (platform, comment_id),
    FOREIGN KEY (platform, account_id) REFERENCES live_accounts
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
    FOREIGN KEY (platform, content_id) REFERENCES live_content
  )`,
  `CREATE TABLE IF NOT EXISTS live_account_daily (
    platform TEXT NOT NULL,
    account_id TEXT NOT NULL,
    day DATE NOT NULL,
    followers INTEGER NOT NULL,
    PRIMARY KEY (platform, account_id, day),
    FOREIGN KEY (platform, account_id) REFERENCES live_accounts
  )`,
  `CREATE TABLE IF NOT EXISTS live_account_insights (
    platform TEXT NOT NULL,
    account_id TEXT NOT NULL,
    day DATE NOT NULL,
    metrics JSONB NOT NULL DEFAULT '{}',
    breakdowns JSONB NOT NULL DEFAULT '{}',
    PRIMARY KEY (platform, account_id, day),
    FOREIGN KEY (platform, account_id) REFERENCES live_accounts
  )`,
  `CREATE TABLE IF NOT EXISTS live_strategies (
    id UUID PRIMARY KEY,
    workspace_id UUID NOT NULL,
    summary TEXT NOT NULL,
    items JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS live_strategies_workspace ON live_strategies (workspace_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS live_sync_logs (
    id TEXT PRIMARY KEY,
    workspace_id UUID NOT NULL,
    log JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS live_sync_logs_workspace ON live_sync_logs (workspace_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS scheduled_posts (
    id UUID PRIMARY KEY,
    workspace_id UUID NOT NULL,
    title TEXT NOT NULL,
    video_url TEXT NOT NULL,
    video_key TEXT,
    video_mime_type TEXT NOT NULL DEFAULT 'video/mp4',
    video_size_bytes BIGINT,
    master_caption TEXT NOT NULL DEFAULT '',
    master_hashtags JSONB NOT NULL DEFAULT '[]'::jsonb,
    status TEXT NOT NULL DEFAULT 'scheduled',
    scheduled_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS scheduled_posts_workspace ON scheduled_posts (workspace_id, scheduled_at DESC)`,
  `CREATE TABLE IF NOT EXISTS scheduled_post_targets (
    id UUID PRIMARY KEY,
    post_id UUID NOT NULL REFERENCES scheduled_posts(id) ON DELETE CASCADE,
    platform TEXT NOT NULL,
    custom_title TEXT NOT NULL DEFAULT '',
    custom_caption TEXT NOT NULL DEFAULT '',
    custom_hashtags JSONB NOT NULL DEFAULT '[]'::jsonb,
    privacy TEXT NOT NULL DEFAULT 'public',
    scheduled_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'scheduled',
    published_url TEXT,
    platform_post_id TEXT,
    error_message TEXT,
    retry_count INTEGER NOT NULL DEFAULT 0,
    published_at TIMESTAMPTZ,
    publishing_started_at TIMESTAMPTZ
  )`,
  `ALTER TABLE scheduled_post_targets ADD COLUMN IF NOT EXISTS publishing_started_at TIMESTAMPTZ`,
  `CREATE INDEX IF NOT EXISTS scheduled_targets_due ON scheduled_post_targets (status, scheduled_at)`,
  `CREATE TABLE IF NOT EXISTS workspaces (
    id UUID PRIMARY KEY,
    name TEXT NOT NULL,
    owner_user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS workspace_members (
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'owner',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, user_id)
  )`,
  `CREATE INDEX IF NOT EXISTS workspace_members_user ON workspace_members (user_id, created_at ASC)`,
  `CREATE TABLE IF NOT EXISTS workspace_settings (
    workspace_id UUID PRIMARY KEY,
    telegram_bot_token TEXT,
    telegram_chat_id TEXT,
    webhook_url TEXT,
    notify_on_publish BOOLEAN NOT NULL DEFAULT true,
    notify_on_fail BOOLEAN NOT NULL DEFAULT true,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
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
