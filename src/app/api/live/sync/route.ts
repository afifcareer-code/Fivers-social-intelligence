import { NextRequest, NextResponse } from 'next/server';
import { buildDiagnosticsReport } from '@/src/server/diagnostics';
import {
  fetchInstagramLiveSnapshot,
  fetchTikTokLiveSnapshot,
  fetchYouTubeLiveSnapshot,
} from '@/src/server/liveConnectors';
import {
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
  isAllowedRequestOrigin,
  readSessionFromCookie,
  serializeSessionCookie,
} from '@/src/server/oauthHelpers';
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
      accounts: [],
      items: [],
      comments: [],
      logs: [],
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
    ? body.platforms.filter(
        (p): p is Platform =>
          typeof p === 'string' && ['tiktok', 'instagram', 'youtube'].includes(p)
      )
    : (['tiktok', 'instagram', 'youtube'] as Platform[]);

  const accounts: SocialAccount[] = [];
  const items: ContentItem[] = [];
  const comments: AudienceComment[] = [];
  const logs: SyncLogEntry[] = [];

  for (const platform of requestedPlatforms) {
    const bundle = session.tokens[platform];
    if (!bundle?.accessToken) continue;

    try {
      const result =
        platform === 'youtube'
          ? await fetchYouTubeLiveSnapshot(bundle.accessToken)
          : platform === 'tiktok'
            ? await fetchTikTokLiveSnapshot(bundle.accessToken)
            : await fetchInstagramLiveSnapshot(bundle.accessToken);

      bundle.connectedHandle = result.account.handle;
      bundle.displayName = result.account.displayName;
      bundle.lastError = null;

      accounts.push(result.account);
      items.push(...result.items);
      comments.push(...result.comments);
      logs.push({
        id: `live_sync_${platform}_${Date.now()}`,
        platform,
        status: 'synced',
        itemsSynced: result.items.length,
        message: result.message,
        syncedAt: result.account.lastSyncAt,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Failed to fetch ${platform} live data`;
      bundle.lastError = msg;
      logs.push({
        id: `live_err_${platform}_${Date.now()}`,
        platform,
        status: 'error',
        itemsSynced: 0,
        message: msg,
        syncedAt: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
      });
    }
  }

  const nextSessionCookie = serializeSessionCookie(session);
  const res = NextResponse.json({
    accounts,
    items,
    comments,
    logs,
    diagnostics: buildDiagnosticsReport(nextSessionCookie, req),
  });
  res.cookies.set(SESSION_COOKIE_NAME, nextSessionCookie, SESSION_COOKIE_OPTIONS);
  return res;
}
