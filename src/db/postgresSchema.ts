/**
 * UripTani Social Intelligence
 * PostgreSQL-Ready Relational Data Model & DDL Reference
 *
 * Covers all 14 normalized entities:
 * users, social_accounts, oauth_connections, content, content_metrics,
 * content_analysis, comments, comment_analysis, content_pillars,
 * audience_topics, ai_insights, sync_jobs, sync_logs, content_clusters.
 */

export const POSTGRES_SCHEMA_DDL = `
-- UripTani Social Intelligence — PostgreSQL Schema DDL
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  active_data_mode TEXT NOT NULL DEFAULT 'demo' CHECK (active_data_mode IN ('demo', 'live')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS social_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('tiktok', 'instagram', 'threads', 'youtube')),
  platform_account_id TEXT NOT NULL,
  handle TEXT NOT NULL,
  display_name TEXT NOT NULL,
  follower_count INTEGER,
  status TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'disconnected', 'error', 'token_expired')),
  data_source TEXT NOT NULL DEFAULT 'demo' CHECK (data_source IN ('demo', 'oauth_api')),
  last_synced_at TIMESTAMPTZ,
  next_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, platform, platform_account_id)
);

CREATE TABLE IF NOT EXISTS oauth_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  social_account_id UUID NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
  encrypted_access_token TEXT NOT NULL,
  encrypted_refresh_token TEXT,
  token_expires_at TIMESTAMPTZ,
  scopes TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS content_pillars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_category TEXT NOT NULL,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  is_ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS content (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('tiktok', 'instagram', 'threads', 'youtube')),
  platform_content_id TEXT NOT NULL,
  cross_platform_group_id TEXT,
  title TEXT NOT NULL,
  caption TEXT,
  description TEXT,
  content_type TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL,
  url TEXT NOT NULL,
  thumbnail_url TEXT,
  media_url TEXT,
  duration_seconds INTEGER,
  hashtags TEXT[] NOT NULL DEFAULT '{}',
  mentions TEXT[] NOT NULL DEFAULT '{}',
  analyzed BOOLEAN NOT NULL DEFAULT FALSE,
  analysis_version TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (platform, platform_content_id)
);

CREATE TABLE IF NOT EXISTS content_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id UUID NOT NULL REFERENCES content(id) ON DELETE CASCADE,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  views BIGINT,
  likes BIGINT,
  comments BIGINT,
  shares BIGINT,
  saves BIGINT,
  reach BIGINT,
  impressions BIGINT,
  watch_time_seconds BIGINT,
  average_watch_duration_seconds NUMERIC(8,2),
  retention_rate NUMERIC(5,2),
  completion_rate NUMERIC(5,2),
  follower_change INTEGER,
  engagement_rate NUMERIC(6,3),
  engagement_formula TEXT,
  metric_source TEXT NOT NULL DEFAULT 'first_party_api'
);

CREATE TABLE IF NOT EXISTS content_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id UUID NOT NULL UNIQUE REFERENCES content(id) ON DELETE CASCADE,
  pillar_id UUID REFERENCES content_pillars(id),
  content_pillar TEXT NOT NULL,
  topic TEXT NOT NULL,
  format TEXT NOT NULL,
  hook_type TEXT NOT NULL,
  hook_text TEXT NOT NULL,
  duration_category TEXT NOT NULL,
  tone TEXT NOT NULL,
  cta TEXT NOT NULL,
  visual_style TEXT NOT NULL,
  audience_intent TEXT NOT NULL,
  structure_json JSONB NOT NULL,
  visual_signals_json JSONB NOT NULL,
  audio_signals_json JSONB NOT NULL,
  ai_verdict TEXT NOT NULL,
  what_to_repeat TEXT[] NOT NULL DEFAULT '{}',
  what_to_improve TEXT[] NOT NULL DEFAULT '{}',
  analysis_version TEXT NOT NULL,
  model TEXT NOT NULL,
  analyzed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id UUID NOT NULL REFERENCES content(id) ON DELETE CASCADE,
  platform_comment_id TEXT NOT NULL,
  author_handle TEXT NOT NULL,
  body TEXT NOT NULL,
  like_count INTEGER NOT NULL DEFAULT 0,
  published_at TIMESTAMPTZ NOT NULL,
  UNIQUE (content_id, platform_comment_id)
);

CREATE TABLE IF NOT EXISTS comment_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id UUID NOT NULL UNIQUE REFERENCES comments(id) ON DELETE CASCADE,
  theme TEXT NOT NULL,
  intent TEXT NOT NULL CHECK (intent IN ('question', 'pain_point', 'positive', 'negative', 'confusion', 'request', 'product_interest')),
  sentiment TEXT NOT NULL CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  extracted_keywords TEXT[] NOT NULL DEFAULT '{}',
  analyzed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audience_topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_name TEXT NOT NULL,
  question_share_pct NUMERIC(5,2) NOT NULL,
  sample_comment_count INTEGER NOT NULL,
  urgency TEXT NOT NULL CHECK (urgency IN ('high', 'medium', 'low')),
  representative_questions TEXT[] NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  headline TEXT NOT NULL,
  summary TEXT NOT NULL,
  recommendation TEXT NOT NULL,
  evidence_sample_size INTEGER NOT NULL,
  evidence_basis TEXT NOT NULL,
  confidence_label TEXT NOT NULL,
  model TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sync_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES social_accounts(id) ON DELETE CASCADE,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('manual', 'scheduled')),
  status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'completed', 'partial', 'failed')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_job_id UUID NOT NULL REFERENCES sync_jobs(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('tiktok', 'instagram', 'threads', 'youtube')),
  level TEXT NOT NULL CHECK (level IN ('info', 'warning', 'error')),
  message TEXT NOT NULL,
  items_processed INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Important Indexes (Section 24)
CREATE INDEX IF NOT EXISTS idx_content_platform ON content(platform);
CREATE INDEX IF NOT EXISTS idx_content_account_id ON content(account_id);
CREATE INDEX IF NOT EXISTS idx_content_published_at ON content(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_type ON content(content_type);
CREATE INDEX IF NOT EXISTS idx_content_analysis_pillar ON content_analysis(content_pillar);
CREATE INDEX IF NOT EXISTS idx_metrics_views ON content_metrics(views DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_metrics_engagement_rate ON content_metrics(engagement_rate DESC NULLS LAST);
`;

export interface PostgresEntitySummary {
  table: string;
  purpose: string;
  indexedColumns: string[];
}

export const POSTGRES_ENTITY_MAP: PostgresEntitySummary[] = [
  { table: 'users', purpose: 'Workspace owners and data mode preferences', indexedColumns: ['firebase_uid', 'email'] },
  { table: 'social_accounts', purpose: 'Connected TikTok, Instagram, and YouTube handles', indexedColumns: ['user_id', 'platform'] },
  { table: 'oauth_connections', purpose: 'Server-side encrypted OAuth access/refresh tokens', indexedColumns: ['social_account_id'] },
  { table: 'content', purpose: 'Unified normalized video/post records across platforms', indexedColumns: ['platform', 'account_id', 'published_at', 'content_type'] },
  { table: 'content_metrics', purpose: 'Time-series first-party & derived metrics (null-safe)', indexedColumns: ['views', 'engagement_rate'] },
  { table: 'content_analysis', purpose: 'Cached Gemini multimodal analysis & version metadata', indexedColumns: ['content_pillar', 'hook_type'] },
  { table: 'comments', purpose: 'Ingested public audience comments per content item', indexedColumns: ['content_id', 'published_at'] },
  { table: 'comment_analysis', purpose: 'Clustered intents, themes, and FAQ classification', indexedColumns: ['theme', 'intent'] },
  { table: 'content_pillars', purpose: 'UripTani taxonomy + AI-discovered categories', indexedColumns: ['parent_category', 'name'] },
  { table: 'audience_topics', purpose: 'Aggregated "Audience Wants" demand clusters', indexedColumns: ['user_id', 'urgency'] },
  { table: 'ai_insights', purpose: 'Traceable AI conclusions with sample-size evidence', indexedColumns: ['user_id', 'category'] },
  { table: 'sync_jobs', purpose: 'Manual and scheduled background sync runs', indexedColumns: ['account_id', 'status'] },
  { table: 'sync_logs', purpose: 'Per-platform sync diagnostics and error logs', indexedColumns: ['sync_job_id', 'platform'] },
];
