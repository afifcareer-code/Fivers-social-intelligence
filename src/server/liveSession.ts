import { isDatabaseConfigured } from './db';
import { loadTokens } from './liveStore';
import { readSessionFromCookie, type OAuthSessionStore } from './oauthHelpers';

/**
 * The session with every token it can use. Tokens move to the database after their first sync,
 * so a token still in the cookie is newer (just connected) and wins.
 */
export async function resolveSession(
  cookieValue: string | undefined
): Promise<OAuthSessionStore | null> {
  const session = readSessionFromCookie(cookieValue);
  if (!session?.workspaceId || !isDatabaseConfigured()) return session;
  const stored = await loadTokens(session.workspaceId);
  return { ...session, tokens: { ...stored, ...session.tokens } };
}
