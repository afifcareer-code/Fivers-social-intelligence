import { NextRequest, NextResponse } from 'next/server';
import { buildDiagnosticsReport } from '@/src/server/diagnostics';
import {
  assignCrossPlatformGroups,
  fetchInstagramLiveSnapshot,
  fetchThreadsLiveSnapshot,
  fetchTikTokLiveSnapshot,
  fetchYouTubeLiveSnapshot,
} from '@/src/server/liveConnectors';
import {
  SESSION_COOKIE_NAME,
  getSessionCookieOptions,
  isAllowedRequestOrigin,
  readSessionFromCookie,
  serializeSessionCookie,
} from '@/src/server/oauthHelpers';
import { ensureFreshPlatformToken } from '@/src/server/oauthRegistry';
import { PLATFORMS, isPlatform } from '@/src/utils/platforms';
import type {
  AudienceComment,
  ContentItem,
  Platform,
  SocialAccount,
  SyncLogEntry,
} from '@/src/types/uripTani';

export async function POST(req: NextRequest) {
  const sessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const origin = req.headers.get('origin');
  if (sessionCookie && origin && !isAllowedRequestOrigin(origin, req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  const session = readSessionFromCookie(sessionCookie);
  if (!session) {
    return NextResponse.json({
      syncedPlatforms: [],
      accounts: [],
      items: [],
      comments: [],
      logs: [],
      syncedAtIso: new Date().toISOString(),
      diagnostics: buildDiagnosticsReport(sessionCookie, req),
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

  const accounts: SocialAccount[] = [];
  const rawItems: ContentItem[] = [];
  const comments: AudienceComment[] = [];
  const logs: SyncLogEntry[] = [];
  const syncedPlatforms: Platform[] = [];
  const nowIso = new Date().toISOString();

  await Promise.all(
    requestedPlatforms.map(async (platform) => {
      const initialBundle = session.tokens[platform];
      if (!initialBundle?.accessToken) return;

      const fresh = await ensureFreshPlatformToken(platform, initialBundle);
      session.tokens[platform] = fresh.bundle;

      if (fresh.expiredWithoutRefresh) {
        logs.push({
          id: `live_exp_${platform}_${Date.now()}`,
          platform,
          status: 'error',
          itemsSynced: 0,
          message:
            fresh.bundle.lastError ||
            `Token OAuth ${platform} telah kedaluwarsa. Silakan sambungkan ulang.`,
          syncedAt: new Date().toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        });
        return;
      }

      try {
        const result =
          platform === 'youtube'
            ? await fetchYouTubeLiveSnapshot(fresh.bundle.accessToken)
            : platform === 'tiktok'
              ? await fetchTikTokLiveSnapshot(fresh.bundle.accessToken)
              : platform === 'threads'
                ? await fetchThreadsLiveSnapshot(fresh.bundle.accessToken)
                : await fetchInstagramLiveSnapshot(fresh.bundle.accessToken);

        session.tokens[platform] = {
          ...fresh.bundle,
          connectedHandle: result.account.handle,
          displayName: result.account.displayName,
          lastSyncedAt: nowIso,
          lastError: null,
        };

        syncedPlatforms.push(platform);
        accounts.push(result.account);
        rawItems.push(...result.items);
        comments.push(...result.comments);
        logs.push({
          id: `live_sync_${platform}_${Date.now()}`,
          platform,
          status: 'synced',
          itemsSynced: result.items.length,
          message: fresh.refreshed
            ? `${result.message} (OAuth token auto-refreshed)`
            : result.message,
          syncedAt: result.account.lastSyncAt,
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : `Failed to fetch ${platform} live data`;
        session.tokens[platform] = {
          ...fresh.bundle,
          lastError: msg,
        };
        logs.push({
          id: `live_err_${platform}_${Date.now()}`,
          platform,
          status: 'error',
          itemsSynced: 0,
          message: msg,
          syncedAt: new Date().toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        });
      }
    })
  );

  const items = assignCrossPlatformGroups(rawItems);
  const nextSessionCookie = serializeSessionCookie(session);
  const res = NextResponse.json({
    syncedPlatforms,
    accounts,
    items,
    comments,
    logs,
    syncedAtIso: nowIso,
    diagnostics: buildDiagnosticsReport(nextSessionCookie, req),
  });
  res.cookies.set(
    SESSION_COOKIE_NAME,
    nextSessionCookie,
    getSessionCookieOptions(req)
  );
  return res;
}
