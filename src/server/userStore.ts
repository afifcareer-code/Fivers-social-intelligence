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

  // Ensure the user's primary workspace exists in workspaces + workspace_members
  await ensureDefaultWorkspace(row.id, row.workspace_id, profile.name || 'Profil Utama');

  return {
    user: { id: row.id, email: profile.email, name: profile.name, picture: profile.picture },
    workspaceId: row.workspace_id,
  };
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  role: string;
  isDefault: boolean;
}

export async function ensureDefaultWorkspace(
  userId: string,
  defaultWorkspaceId: string,
  fallbackName: string
): Promise<void> {
  await query(
    `INSERT INTO workspaces (id, name, owner_user_id)
     VALUES ($1, $2, $3)
     ON CONFLICT (id) DO NOTHING`,
    [defaultWorkspaceId, fallbackName.trim() || 'Profil Utama', userId]
  );
  await query(
    `INSERT INTO workspace_members (workspace_id, user_id, role)
     VALUES ($1, $2, 'owner')
     ON CONFLICT (workspace_id, user_id) DO NOTHING`,
    [defaultWorkspaceId, userId]
  );
}

export async function getUserDefaultWorkspaceId(userId: string): Promise<string | null> {
  const [row] = await query<{ workspace_id: string }>(
    `SELECT workspace_id FROM app_users WHERE id = $1`,
    [userId]
  );
  return row?.workspace_id ?? null;
}

export async function listUserWorkspaces(
  userId: string,
  fallbackName: string
): Promise<WorkspaceSummary[]> {
  const defaultWsId = await getUserDefaultWorkspaceId(userId);
  if (defaultWsId) {
    await ensureDefaultWorkspace(userId, defaultWsId, fallbackName);
  }
  const rows = await query<{ id: string; name: string; role: string }>(
    `SELECT w.id, w.name, m.role
       FROM workspace_members m
       JOIN workspaces w ON w.id = m.workspace_id
      WHERE m.user_id = $1
      ORDER BY m.created_at ASC`,
    [userId]
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    role: r.role,
    isDefault: r.id === defaultWsId,
  }));
}

export async function createUserWorkspace(
  userId: string,
  name: string
): Promise<WorkspaceSummary> {
  const cleanName = name.trim().slice(0, 60);
  if (!cleanName) {
    throw new Error('Nama profil/brand wajib diisi.');
  }
  const id = crypto.randomUUID();
  await query(
    `INSERT INTO workspaces (id, name, owner_user_id) VALUES ($1, $2, $3)`,
    [id, cleanName, userId]
  );
  await query(
    `INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, 'owner')`,
    [id, userId]
  );
  return { id, name: cleanName, role: 'owner', isDefault: false };
}

export async function userHasWorkspaceAccess(
  userId: string,
  workspaceId: string
): Promise<boolean> {
  const rows = await query<{ ok: number }>(
    `SELECT 1 AS ok FROM workspace_members WHERE user_id = $1 AND workspace_id = $2
     UNION ALL
     SELECT 1 AS ok FROM app_users WHERE id = $1 AND workspace_id = $2
     LIMIT 1`,
    [userId, workspaceId]
  );
  return rows.length > 0;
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
