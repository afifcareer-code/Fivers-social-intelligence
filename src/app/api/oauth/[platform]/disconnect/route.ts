import { NextRequest, NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/src/server/db';
import { deleteAccount } from '@/src/server/liveStore';
import {
  SESSION_COOKIE_NAME,
  getSessionCookieOptions,
  isAllowedRequestOrigin,
  removePlatformTokenFromSession,
} from '@/src/server/oauthHelpers';
import { isPlatform } from '@/src/utils/platforms';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> }
) {
  const existingCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (existingCookie && !isAllowedRequestOrigin(req.headers.get('origin'), req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  const { platform: rawPlatform } = await context.params;
  if (!isPlatform(rawPlatform)) {
    return NextResponse.json({ error: 'Unsupported platform' }, { status: 400 });
  }
  const platform = rawPlatform;

  const { store, cookieValue } = removePlatformTokenFromSession(existingCookie, platform);
  if (store.workspaceId && isDatabaseConfigured()) {
    await deleteAccount(store.workspaceId, platform);
  }
  const res = NextResponse.json({ ok: true, platform });
  if (existingCookie) {
    res.cookies.set(SESSION_COOKIE_NAME, cookieValue, getSessionCookieOptions(req));
  }
  return res;
}
