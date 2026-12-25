import { NextRequest, NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/src/server/db';
import { buildDiagnosticsReport } from '@/src/server/diagnostics';
import { assignCrossPlatformGroups } from '@/src/server/liveConnectors';
import { readSession, rejectSignedOut, resolveSession } from '@/src/server/liveSession';
import {
  AccountTakenError,
  loadSnapshot,
  saveLogs,
  saveSyncResult,
  saveToken,
} from '@/src/server/liveStore';
import { syncPlatform } from '@/src/server/liveSync';
import {
  SESSION_COOKIE_NAME,
  getSessionCookieOptions,
  isAllowedRequestOrigin,
  renewSession,
  serializeSessionCookie,
  type OAuthSessionStore,
} from '@/src/server/oauthHelpers';
import type { LiveWorkspaceSnapshot, Platform } from '@/src/types/uripTani';
import { PLATFORMS, isPlatform } from '@/src/utils/platforms';

export async function POST(req: NextRequest) {
  const stored = readSession(req);
  const origin = req.headers.get('origin');
  if (stored && origin && !isAllowedRequestOrigin(origin, req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  const rejected = rejectSignedOut(stored);
  if (rejected) return rejected;

  let session: OAuthSessionStore | null;
  try {
    session = await resolveSession(stored);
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
  const cookieTokens = { ...(stored?.tokens ?? {}) };
  for (const { platform, bundle } of outcomes) {
    if (cookieTokens[platform]) cookieTokens[platform] = bundle;
  }
  const { user, workspaceId } = session;
  let snapshot: LiveWorkspaceSnapshot | null = null;
  let storageError: string | null = null;

  if (isDatabaseConfigured() && workspaceId) {
    const reportStorageError = (err: unknown) => {
      console.error('Live sync could not write to the database', err);
      storageError = 'Data terbaru sudah diambil, tapi belum semuanya tersimpan ke database.';
    };
    for (const outcome of outcomes) {
      const { platform, bundle, result } = outcome;
      try {
        if (result) {
          await saveSyncResult(workspaceId, result, bundle);
          delete cookieTokens[platform];
        } else if (!cookieTokens[platform]) {
          await saveToken(workspaceId, platform, bundle);
        }
      } catch (err) {
        if (err instanceof AccountTakenError) {
          outcome.result = null;
          outcome.log = { ...outcome.log, status: 'error', itemsSynced: 0, message: err.message };
          delete cookieTokens[platform];
          delete session.tokens[platform];
          continue;
        }
        reportStorageError(err);
        // A renewed token must not get lost, or the next sync would use the old one.
        cookieTokens[platform] = bundle;
      }
    }
    try {
      await saveLogs(workspaceId, outcomes.map((o) => o.log));
      snapshot = await loadSnapshot(workspaceId);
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
    serializeSessionCookie(renewSession({ user, workspaceId, tokens: cookieTokens })),
    getSessionCookieOptions(req)
  );
  return res;
}
