import { NextRequest, NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/src/server/db';
import { buildGoogleLoginUrl } from '@/src/server/googleLogin';
import {
  STATE_COOKIE_NAME,
  createOAuthState,
  getAppUrl,
  getStateCookieOptions,
  isSessionKeyReady,
} from '@/src/server/oauthHelpers';

export async function GET(req: NextRequest) {
  const appUrl = getAppUrl(req);
  const { state, cookieValue } = createOAuthState('login');
  const loginUrl =
    isDatabaseConfigured() && isSessionKeyReady() ? buildGoogleLoginUrl(state, appUrl) : null;
  if (!loginUrl) {
    return NextResponse.redirect(`${appUrl}/?login=unavailable`);
  }
  const res = NextResponse.redirect(loginUrl);
  res.cookies.set(STATE_COOKIE_NAME, cookieValue, getStateCookieOptions(req));
  return res;
}
