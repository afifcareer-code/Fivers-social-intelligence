import { NextRequest, NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/src/server/db';
import { loadSnapshot } from '@/src/server/liveStore';
import { SESSION_COOKIE_NAME, readSessionFromCookie } from '@/src/server/oauthHelpers';

/** What the database holds for this browser's workspace, without contacting any platform. */
export async function GET(req: NextRequest) {
  const session = readSessionFromCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!session?.workspaceId || !isDatabaseConfigured()) {
    return NextResponse.json({ snapshot: null });
  }
  return NextResponse.json({ snapshot: await loadSnapshot(session.workspaceId) });
}
