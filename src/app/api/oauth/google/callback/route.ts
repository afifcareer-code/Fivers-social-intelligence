import { NextRequest, NextResponse } from 'next/server';
import { exchangeGoogleLogin } from '@/src/server/googleLogin';
import { readSession } from '@/src/server/liveSession';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  getAppUrl,
  getSessionCookieOptions,
  getStateCookieOptions,
  renewSession,
  serializeSessionCookie,
} from '@/src/server/oauthHelpers';
import { signInUser } from '@/src/server/userStore';

export async function GET(req: NextRequest) {
  const appUrl = getAppUrl(req);
  const finish = (result: 'cancelled' | 'failed' | null) => {
    const res = NextResponse.redirect(result ? `${appUrl}/?login=${result}` : `${appUrl}/`);
    res.cookies.set(STATE_COOKIE_NAME, '', { ...getStateCookieOptions(req), maxAge: 0 });
    return res;
  };

  const params = req.nextUrl.searchParams;
  if (params.get('error')) return finish('cancelled');
  const code = params.get('code');
  const stateIsValid = consumeOAuthState(
    'login',
    params.get('state') ?? undefined,
    req.cookies.get(STATE_COOKIE_NAME)?.value
  );
  if (!code || !stateIsValid) return finish('failed');

  try {
    const profile = await exchangeGoogleLogin(code, appUrl);
    const previous = readSession(req);
    // Only a browser nobody was signed in to hands over what it holds.
    const anonymous = previous && !previous.user ? previous : null;
    const { user, workspaceId } = await signInUser(profile, anonymous?.workspaceId);
    const res = finish(null);
    res.cookies.set(
      SESSION_COOKIE_NAME,
      serializeSessionCookie(
        renewSession({ user, workspaceId, tokens: anonymous?.tokens ?? {} })
      ),
      getSessionCookieOptions(req)
    );
    return res;
  } catch (err) {
    console.error('Google login failed', err);
    return finish('failed');
  }
}
