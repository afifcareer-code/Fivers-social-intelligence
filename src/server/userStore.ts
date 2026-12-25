import crypto from 'node:crypto';
import type { SessionUser, StrategyDayRecommendation } from '../types/uripTani';
import { query } from './db';
import type { GoogleProfile } from './googleLogin';

async function hasOwner(workspaceId: string): Promise<boolean> {
  const rows = await query('SELECT 1 FROM app_users WHERE workspace_id = $1', [workspaceId]);
  return rows.length > 0;
}

/**
 * Finds or creates the user and returns their workspace. Accounts connected in this browser
 * before anyone had signed in belong to nobody yet, so the person signing in takes them over.
 */
export async function signInUser(
  profile: GoogleProfile,
  browserWorkspaceId: string | undefined
): Promise<{ user: SessionUser; workspaceId: string }> {
  const unclaimed =
    browserWorkspaceId && !(await hasOwner(browserWorkspaceId)) ? browserWorkspaceId : undefined;

  const [row] = await query<{ id: string; workspace_id: string }>(
    `INSERT INTO app_users (id, google_sub, email, name, picture, workspace_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (google_sub) DO UPDATE
       SET email = EXCLUDED.email, name = EXCLUDED.name, picture = EXCLUDED.picture,
           last_login_at = now()
     RETURNING id, workspace_id`,
    [
      crypto.randomUUID(),
      profile.sub,
      profile.email,
      profile.name,
      profile.picture,
      unclaimed ?? crypto.randomUUID(),
    ]
  );

  if (unclaimed && unclaimed !== row.workspace_id) {
    // One account per platform: where the user already has one, theirs stays.
    await query(
      `UPDATE live_accounts a SET workspace_id = $1
       WHERE a.workspace_id = $2
         AND NOT EXISTS (
           SELECT 1 FROM live_accounts b WHERE b.workspace_id = $1 AND b.platform = a.platform
         )`,
      [row.workspace_id, unclaimed]
    );
  }

  return {
    user: { id: row.id, email: profile.email, name: profile.name, picture: profile.picture },
    workspaceId: row.workspace_id,
  };
}

export async function saveStrategy(
  workspaceId: string,
  summary: string,
  items: StrategyDayRecommendation[]
): Promise<void> {
  await query(
    `INSERT INTO live_strategies (id, workspace_id, summary, items) VALUES ($1, $2, $3, $4::jsonb)`,
    [crypto.randomUUID(), workspaceId, summary, JSON.stringify(items)]
  );
}

export async function loadLatestStrategy(
  workspaceId: string
): Promise<{ summary: string; items: StrategyDayRecommendation[] } | null> {
  const [row] = await query<{ summary: string; items: StrategyDayRecommendation[] }>(
    `SELECT summary, items FROM live_strategies
     WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [workspaceId]
  );
  return row ?? null;
}
