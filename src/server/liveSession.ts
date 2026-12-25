import { NextResponse, type NextRequest } from 'next/server';
import { isDatabaseConfigured } from './db';
import { loadTokens } from './liveStore';
import { SESSION_COOKIE_NAME, readSessionFromCookie, type OAuthSessionStore } from './oauthHelpers';

/** The session stored in this browser, without contacting the database. */
export function readSession(req: NextRequest): OAuthSessionStore | null {
  return readSessionFromCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value);
}

/**
 * With a database, data belongs to a signed-in user, so everything needs a login.
 * Without one (local development) the app keeps working for whoever opens it.
 */
export function rejectSignedOut(session: OAuthSessionStore | null): NextResponse | null {
  if (!isDatabaseConfigured() || (session?.user && session.workspaceId)) return null;
  return NextResponse.json({ error: 'Masuk dengan Google dulu.' }, { status: 401 });
}

/**
 * The session with every token it can use. Tokens move to the database after their first sync,
 * so a token still in the cookie is newer (just connected) and wins.
 */
export async function resolveSession(
  session: OAuthSessionStore | null
): Promise<OAuthSessionStore | null> {
  if (!session?.workspaceId || !isDatabaseConfigured()) return session;
  const stored = await loadTokens(session.workspaceId);
  return { ...session, tokens: { ...stored, ...session.tokens } };
}
