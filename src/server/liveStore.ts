import crypto from 'node:crypto';
import type {
  AccountInsightDay,
  AudienceComment,
  ContentItem,
  FollowerSnapshot,
  LiveWorkspaceSnapshot,
  Platform,
  SocialAccount,
  SyncLogEntry,
  ViewGainPoint,
} from '../types/uripTani';
import { assignCrossPlatformGroups } from '../utils/analyticsEngine';
import { query } from './db';
import type { LiveFetchResult } from './liveConnectors';
import { decryptPayload, encryptPayload, type PlatformTokenBundle } from './oauthHelpers';

const SNAPSHOT_COMMENT_LIMIT = 500;
const VIEW_GAIN_DAYS = 90;
const INSIGHT_DAYS = 93; // the current month and the two before it

function wibDay(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(date);
}

function toIso(value: string, fallback: Date): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback.toISOString() : parsed.toISOString();
}

/** Postgres rejects a whole batch when one key appears twice in it, so keep the last of each. */
function uniqueBy<T>(rows: T[], key: (row: T) => string): T[] {
  return [...new Map(rows.map((row) => [key(row), row])).values()];
}

/** Someone else has this account connected right now. */
export class AccountTakenError extends Error {
  constructor(handle: string) {
    super(
      `${handle} sudah terhubung ke pengguna lain di aplikasi ini. Putuskan dulu di sana, lalu coba lagi.`
    );
  }
}

/**
 * Puts an account in the workspace. The caller has just read it with a valid token, so an
 * account nobody is using moves over together with its history.
 */
async function claimAccount(account: SocialAccount, workspaceId: string): Promise<void> {
  const [known] = await query<{ workspace_id: string; in_use: boolean }>(
    `SELECT a.workspace_id, (a.token IS NOT NULL AND u.id IS NOT NULL) AS in_use
     FROM live_accounts a LEFT JOIN app_users u USING (workspace_id)
     WHERE a.platform = $1 AND a.account_id = $2`,
    [account.platform, account.id]
  );
  if (known?.workspace_id === workspaceId) return;
  if (known?.in_use) throw new AccountTakenError(account.handle);

  // One account per platform: a different account takes the place of the previous one, whose
  // history is kept aside and comes back when it is connected again.
  await query(
    `UPDATE live_accounts SET workspace_id = gen_random_uuid(), token = NULL
     WHERE workspace_id = $1 AND platform = $2`,
    [workspaceId, account.platform]
  );
  if (known) {
    await query(
      'UPDATE live_accounts SET workspace_id = $1 WHERE platform = $2 AND account_id = $3',
      [workspaceId, account.platform, account.id]
    );
  }
}

/** Stores one finished sync. */
export async function saveSyncResult(
  workspaceId: string,
  result: LiveFetchResult,
  bundle: PlatformTokenBundle,
  now: Date = new Date()
): Promise<void> {
  const { account } = result;
  const { platform, id: accountId } = account;
  const items = uniqueBy(result.items, (item) => item.platformContentId);
  const comments = uniqueBy(result.comments, (comment) => comment.id);
  await claimAccount(account, workspaceId);
  const day = wibDay(now);

  await query(
    `INSERT INTO live_accounts (platform, account_id, workspace_id, profile, token, last_synced_at)
     VALUES ($1, $2, $3::uuid, $4::jsonb, $5, $6::timestamptz)
     ON CONFLICT (platform, account_id) DO UPDATE
       SET profile = EXCLUDED.profile,
           token = EXCLUDED.token,
           last_synced_at = EXCLUDED.last_synced_at`,
    [
      platform,
      accountId,
      workspaceId,
      JSON.stringify(account),
      encryptPayload(bundle),
      now.toISOString(),
    ]
  );

  if (account.followers > 0) {
    await query(
      `INSERT INTO live_account_daily (platform, account_id, day, followers)
       VALUES ($1, $2, $3::date, $4)
       ON CONFLICT (platform, account_id, day) DO UPDATE SET followers = EXCLUDED.followers`,
      [platform, accountId, day, account.followers]
    );
  }

  if (result.accountInsights?.length) {
    await query(
      `INSERT INTO live_account_insights (platform, account_id, day, metrics, breakdowns)
       SELECT $1, $2, r.date, r.metrics, r.breakdowns
       FROM jsonb_to_recordset($3::jsonb) AS r(date DATE, metrics JSONB, breakdowns JSONB)
       ON CONFLICT (platform, account_id, day) DO UPDATE
         SET metrics = live_account_insights.metrics || EXCLUDED.metrics,
             breakdowns = live_account_insights.breakdowns || EXCLUDED.breakdowns`,
      [platform, accountId, JSON.stringify(uniqueBy(result.accountInsights, (d) => d.date))]
    );
  }

  if (items.length > 0) {
    const rows = items.map((item) => ({
      content_id: item.platformContentId,
      published_at: toIso(item.publishedAt, now),
      item: { ...item, crossPlatformGroupId: null },
    }));
    await query(
      `INSERT INTO live_content (platform, content_id, account_id, item, published_at, updated_at)
       SELECT $1, r.content_id, $2, r.item, r.published_at, $4::timestamptz
       FROM jsonb_to_recordset($3::jsonb) AS r(content_id TEXT, item JSONB, published_at TIMESTAMPTZ)
       ON CONFLICT (platform, content_id) DO UPDATE
         SET account_id = EXCLUDED.account_id,
             -- A report that fails this time must not erase what an earlier sync read.
             item = jsonb_strip_nulls(jsonb_build_object(
               'facebookViews', live_content.item->'facebookViews',
               'skipRate', live_content.item->'skipRate',
               'retentionCurve', live_content.item->'retentionCurve',
               'trafficSources', live_content.item->'trafficSources'
             )) || EXCLUDED.item,
             published_at = EXCLUDED.published_at,
             updated_at = EXCLUDED.updated_at,
             removed_at = NULL`,
      [platform, accountId, JSON.stringify(rows), now.toISOString()]
    );
    // The platform lists newest posts first. A post missing from within that range was deleted
    // there; older ones simply did not fit in the response.
    await query(
      `UPDATE live_content SET removed_at = $4::timestamptz
       WHERE platform = $1 AND account_id = $2 AND removed_at IS NULL
         AND NOT (content_id = ANY($3::text[]))
         AND published_at > (
           SELECT min(published_at) FROM live_content
           WHERE platform = $1 AND content_id = ANY($3::text[])
         )`,
      [platform, accountId, rows.map((r) => r.content_id), now.toISOString()]
    );
    const metrics = items.map((item) => ({
      content_id: item.platformContentId,
      views: item.views,
      likes: item.likes,
      comments: item.comments,
      shares: item.shares,
      saves: item.saves,
      reach: item.reach,
    }));
    await query(
      `INSERT INTO live_content_daily
         (platform, content_id, day, views, likes, comments, shares, saves, reach)
       SELECT $1, r.content_id, $2::date, r.views, r.likes, r.comments, r.shares, r.saves, r.reach
       FROM jsonb_to_recordset($3::jsonb) AS r(
         content_id TEXT, views INTEGER, likes INTEGER, comments INTEGER,
         shares INTEGER, saves INTEGER, reach INTEGER
       )
       ON CONFLICT (platform, content_id, day) DO UPDATE
         SET views = EXCLUDED.views, likes = EXCLUDED.likes, comments = EXCLUDED.comments,
             shares = EXCLUDED.shares, saves = EXCLUDED.saves, reach = EXCLUDED.reach`,
      [platform, day, JSON.stringify(metrics)]
    );
  }

  if (comments.length > 0) {
    const rows = comments.map((comment) => ({
      comment_id: comment.id,
      published_at: toIso(comment.publishedAt, now),
      comment,
    }));
    await query(
      `INSERT INTO live_comments (platform, comment_id, account_id, comment, published_at)
       SELECT $1, r.comment_id, $2, r.comment, r.published_at
       FROM jsonb_to_recordset($3::jsonb) AS r(comment_id TEXT, comment JSONB, published_at TIMESTAMPTZ)
       ON CONFLICT (platform, comment_id) DO UPDATE SET comment = EXCLUDED.comment`,
      [platform, accountId, JSON.stringify(rows)]
    );
  }
}

/** Keeps a renewed token or a new error message when there is no fresh data to store. */
export async function saveToken(
  workspaceId: string,
  platform: Platform,
  bundle: PlatformTokenBundle
): Promise<void> {
  await query(
    `UPDATE live_accounts SET token = $3
     WHERE workspace_id = $1 AND platform = $2 AND token IS NOT NULL`,
    [workspaceId, platform, encryptPayload(bundle)]
  );
}

export async function loadTokens(
  workspaceId: string
): Promise<Partial<Record<Platform, PlatformTokenBundle>>> {
  const rows = await query<{ platform: Platform; token: string }>(
    'SELECT platform, token FROM live_accounts WHERE workspace_id = $1 AND token IS NOT NULL',
    [workspaceId]
  );
  const tokens: Partial<Record<Platform, PlatformTokenBundle>> = {};
  for (const row of rows) {
    const bundle = decryptPayload<PlatformTokenBundle>(row.token);
    if (bundle) tokens[row.platform] = bundle;
  }
  return tokens;
}

/** Ends the login only. Content, comments, and history stay, and connecting again continues them. */
export async function forgetToken(workspaceId: string, platform: Platform): Promise<void> {
  await query('UPDATE live_accounts SET token = NULL WHERE workspace_id = $1 AND platform = $2', [
    workspaceId,
    platform,
  ]);
}

export async function saveLogs(workspaceId: string, logs: SyncLogEntry[]): Promise<void> {
  if (logs.length === 0) return;
  await query(
    `INSERT INTO live_sync_logs (id, workspace_id, log)
     SELECT r.id, $1::uuid, r.log FROM jsonb_to_recordset($2::jsonb) AS r(id TEXT, log JSONB)
     ON CONFLICT (id) DO NOTHING`,
    [workspaceId, JSON.stringify(logs.map((log) => ({ id: crypto.randomUUID(), log })))]
  );
}

/** Accounts the hourly job should refresh, skipping those a browser synced moments ago. */
export async function listDueAccounts(
  now: Date = new Date()
): Promise<Array<{ workspaceId: string; platform: Platform; bundle: PlatformTokenBundle }>> {
  const rows = await query<{ workspace_id: string; platform: Platform; token: string }>(
    `SELECT workspace_id, platform, token FROM live_accounts
     WHERE token IS NOT NULL
       AND (last_synced_at IS NULL OR last_synced_at < $1::timestamptz - interval '10 minutes')`,
    [now.toISOString()]
  );
  return rows.flatMap((row) => {
    const bundle = decryptPayload<PlatformTokenBundle>(row.token);
    return bundle ? [{ workspaceId: row.workspace_id, platform: row.platform, bundle }] : [];
  });
}

export async function loadSnapshot(workspaceId: string): Promise<LiveWorkspaceSnapshot> {
  const [accounts, content, comments, logs, followers, gains, insights] = await Promise.all([
    query<{ profile: SocialAccount; synced: string | null }>(
      `SELECT profile, to_char(last_synced_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS synced
       FROM live_accounts WHERE workspace_id = $1`,
      [workspaceId]
    ),
    query<{ item: ContentItem }>(
      `SELECT c.item FROM live_content c
       JOIN live_accounts a USING (platform, account_id)
       WHERE a.workspace_id = $1 AND c.removed_at IS NULL
       ORDER BY c.published_at DESC`,
      [workspaceId]
    ),
    query<{ comment: AudienceComment }>(
      `SELECT c.comment FROM live_comments c
       JOIN live_accounts a USING (platform, account_id)
       WHERE a.workspace_id = $1
       ORDER BY c.published_at DESC LIMIT ${SNAPSHOT_COMMENT_LIMIT}`,
      [workspaceId]
    ),
    query<{ log: SyncLogEntry }>(
      `SELECT log FROM live_sync_logs WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 30`,
      [workspaceId]
    ),
    query<FollowerSnapshot>(
      `SELECT d.platform, d.followers, to_char(d.day, 'YYYY-MM-DD') AS date
       FROM live_account_daily d
       JOIN live_accounts a USING (platform, account_id)
       WHERE a.workspace_id = $1
       ORDER BY d.day`,
      [workspaceId]
    ),
    // A post's first recorded day has nothing to compare with. Its views count as new only
    // when it was published after recording began, otherwise old views would look like a spike.
    query<ViewGainPoint>(
      `WITH tracked AS (
         SELECT d.platform, d.day, d.views,
                lag(d.views) OVER (PARTITION BY d.platform, d.content_id ORDER BY d.day) AS previous,
                row_number() OVER (PARTITION BY d.platform, d.content_id ORDER BY d.day) AS nth,
                min(d.day) OVER (PARTITION BY d.platform) AS first_day,
                (c.published_at AT TIME ZONE 'Asia/Jakarta')::date AS published_day
         FROM live_content_daily d
         JOIN live_content c USING (platform, content_id)
         JOIN live_accounts a USING (platform, account_id)
         WHERE a.workspace_id = $1 AND d.views IS NOT NULL
       )
       SELECT platform, to_char(day, 'YYYY-MM-DD') AS date,
              sum(CASE
                    WHEN nth > 1 THEN greatest(views - previous, 0)
                    WHEN published_day >= first_day THEN views
                    ELSE 0
                  END)::int AS views
       FROM tracked
       WHERE day > first_day AND day > current_date - ${VIEW_GAIN_DAYS}
       GROUP BY platform, day
       ORDER BY day`,
      [workspaceId]
    ),
    query<AccountInsightDay>(
      `SELECT d.platform, to_char(d.day, 'YYYY-MM-DD') AS date, d.metrics, d.breakdowns
       FROM live_account_insights d
       JOIN live_accounts a USING (platform, account_id)
       WHERE a.workspace_id = $1 AND d.day > current_date - ${INSIGHT_DAYS}
       ORDER BY d.day`,
      [workspaceId]
    ),
  ]);

  const syncedTimes = accounts.flatMap((a) => (a.synced ? [a.synced] : [])).sort();
  return {
    accounts: accounts.map((a) => a.profile),
    items: assignCrossPlatformGroups(content.map((c) => c.item)),
    comments: comments.map((c) => c.comment),
    logs: logs.map((l) => l.log),
    followerHistory: followers,
    viewGains: gains,
    accountInsights: insights,
    lastSyncedAtIso: syncedTimes[syncedTimes.length - 1] ?? null,
  };
}
