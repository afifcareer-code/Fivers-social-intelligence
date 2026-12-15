import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  getAppUrl,
  getOAuthCallbackUri,
  readSessionFromCookie,
} from '@/src/server/oauthHelpers';
import { getOAuthConfigStatuses } from '@/src/server/oauthRegistry';

export async function GET(req: NextRequest) {
  const appUrl = getAppUrl(req);
  const session = readSessionFromCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  const platforms = getOAuthConfigStatuses(appUrl).map((p) => ({
    ...p,
    connected: Boolean(session?.tokens?.[p.platform]?.accessToken),
    connectedHandle: session?.tokens?.[p.platform]?.connectedHandle ?? null,
    callbackUrl: getOAuthCallbackUri(p.platform, appUrl),
  }));
  return NextResponse.json({ platforms });
}
