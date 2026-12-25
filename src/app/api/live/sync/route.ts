import { NextRequest, NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/src/server/db';
import { buildDiagnosticsReport } from '@/src/server/diagnostics';
import { assignCrossPlatformGroups } from '@/src/server/liveConnectors';
import { resolveSession } from '@/src/server/liveSession';
import { loadSnapshot, loadTokens, saveLogs, saveSyncResult, saveToken } from '@/src/server/liveStore';
import { syncPlatform } from '@/src/server/liveSync';
import {
  SESSION_COOKIE_NAME,
  getSessionCookieOptions,
  isAllowedRequestOrigin,
  readSessionFromCookie,
  renewSession,
  serializeSessionCookie,
  type OAuthSessionStore,
} from '@/src/server/oauthHelpers';
import type { LiveWorkspaceSnapshot, Platform } from '@/src/types/uripTani';
import { PLATFORMS, isPlatform } from '@/src/utils/platforms';

export async function POST(req: NextRequest) {
  const sessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const origin = req.headers.get('origin');
  if (sessionCookie && origin && !isAllowedRequestOrigin(origin, req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  let session: OAuthSessionStore | null;
  try {
    session = await resolveSession(sessionCookie);
  } catch (err) {
    console.error('Live sync could not read the database', err);
    return NextResponse.json(
      { error: 'Database sedang tidak bisa diakses. Coba sync lagi sebentar lagi.' },
      { status: 503 }
    );
  }
  if (!session) {
    return NextResponse.json({
      syncedPlatforms: [],
      accounts: [],
      items: [],
      comments: [],
      logs: [],
      syncedAtIso: new Date().toISOString(),
      diagnostics: buildDiagnosticsReport(null, req),
    });
  }

  let body: { platforms?: unknown } = {};
  try {
    body = (await req.json()) as { platforms?: unknown };
  } catch {
    body = {};
  }
  const requestedPlatforms: Platform[] = Array.isArray(body.platforms)
    ? body.platforms.filter(isPlatform)
    : PLATFORMS;

  const outcomes = await Promise.all(
    requestedPlatforms.flatMap((platform) => {
      const bundle = session.tokens[platform];
      return bundle?.accessToken ? [syncPlatform(platform, bundle)] : [];
    })
  );
  for (const { platform, bundle } of outcomes) session.tokens[platform] = bundle;

  // Tokens that only the cookie holds. Each one leaves it once the database has a copy.
  const cookieTokens = { ...(readSessionFromCookie(sessionCookie)?.tokens ?? {}) };
  for (const { platform, bundle } of outcomes) {
    if (cookieTokens[platform]) cookieTokens[platform] = bundle;
  }
  let workspaceId = session.workspaceId;
  let snapshot: LiveWorkspaceSnapshot | null = null;
  let storageError: string | null = null;

  if (isDatabaseConfigured()) {
    const reportStorageError = (err: unknown) => {
      console.error('Live sync could not write to the database', err);
      storageError = 'Data terbaru sudah diambil, tapi belum semuanya tersimpan ke database.';
    };
    // One at a time: the first account may create the workspace the next ones join.
    for (const { platform, bundle, result } of outcomes) {
      try {
        if (result) {
          workspaceId = await saveSyncResult(workspaceId, result, bundle);
          delete cookieTokens[platform];
        } else if (workspaceId && !cookieTokens[platform]) {
          await saveToken(workspaceId, platform, bundle);
        }
      } catch (err) {
        reportStorageError(err);
        // A renewed token must not get lost, or the next sync would use the old one.
        cookieTokens[platform] = bundle;
      }
    }
    try {
      if (workspaceId) {
        await saveLogs(workspaceId, outcomes.map((o) => o.log));
        snapshot = await loadSnapshot(workspaceId);
        if (workspaceId !== session.workspaceId) {
          // This device just joined a workspace, which can hold more accounts than it brought.
          session.tokens = { ...(await loadTokens(workspaceId)), ...session.tokens };
        }
      }
    } catch (err) {
      reportStorageError(err);
    }
  }

  const synced = outcomes.flatMap((o) => (o.result ? [o.result] : []));
  const res = NextResponse.json({
    syncedPlatforms: synced.map((r) => r.account.platform),
    accounts: synced.map((r) => r.account),
    items: assignCrossPlatformGroups(synced.flatMap((r) => r.items)),
    comments: synced.flatMap((r) => r.comments),
    logs: outcomes.map((o) => o.log),
    syncedAtIso: new Date().toISOString(),
    snapshot,
    storageError,
    diagnostics: buildDiagnosticsReport(session, req),
  });
  res.cookies.set(
    SESSION_COOKIE_NAME,
    serializeSessionCookie(renewSession({ workspaceId, tokens: cookieTokens })),
    getSessionCookieOptions(req)
  );
  return res;
}
