import { NextRequest, NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/src/server/db';
import { readSession } from '@/src/server/liveSession';
import {
  SESSION_COOKIE_NAME,
  getSessionCookieOptions,
  isAllowedRequestOrigin,
} from '@/src/server/oauthHelpers';

/** Who is signed in, and whether signing in is needed at all. */
export async function GET(req: NextRequest) {
  return NextResponse.json({
    loginRequired: isDatabaseConfigured(),
    user: readSession(req)?.user ?? null,
  });
}

/** Signs out of this browser. Connected accounts and stored data are untouched. */
export async function DELETE(req: NextRequest) {
  if (!isAllowedRequestOrigin(req.headers.get('origin'), req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', { ...getSessionCookieOptions(req), maxAge: 0 });
  return res;
}
