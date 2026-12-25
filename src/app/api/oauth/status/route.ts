import { NextRequest, NextResponse } from 'next/server';
import { readSession, rejectSignedOut, resolveSession } from '@/src/server/liveSession';
import {
  getAppUrl,
  getOAuthCallbackUri,
} from '@/src/server/oauthHelpers';
import { getOAuthConfigStatuses } from '@/src/server/oauthRegistry';

export async function GET(req: NextRequest) {
  const stored = readSession(req);
  const rejected = rejectSignedOut(stored);
  if (rejected) return rejected;
  const appUrl = getAppUrl(req);
  const session = await resolveSession(stored);
  const platforms = getOAuthConfigStatuses(appUrl).map((p) => ({
    ...p,
    connected: Boolean(session?.tokens?.[p.platform]?.accessToken),
    connectedHandle: session?.tokens?.[p.platform]?.connectedHandle ?? null,
    callbackUrl: getOAuthCallbackUri(p.platform, appUrl),
  }));
  return NextResponse.json({ platforms });
}
