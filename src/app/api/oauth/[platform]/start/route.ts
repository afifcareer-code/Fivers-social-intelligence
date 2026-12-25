import { NextRequest, NextResponse } from 'next/server';
import { readSession, rejectSignedOut } from '@/src/server/liveSession';
import {
  STATE_COOKIE_NAME,
  createOAuthState,
  getAppUrl,
  getOAuthCallbackUri,
  getStateCookieOptions,
} from '@/src/server/oauthHelpers';
import { buildOAuthAuthorizeUrl } from '@/src/server/oauthRegistry';
import { isPlatform } from '@/src/utils/platforms';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> }
) {
  const { platform: rawPlatform } = await context.params;
  if (!isPlatform(rawPlatform)) {
    return NextResponse.json({ error: 'Unsupported platform' }, { status: 400 });
  }
  const platform = rawPlatform;
  const rejected = rejectSignedOut(readSession(req));
  if (rejected) return rejected;
  const appUrl = getAppUrl(req);

  const { state, cookieValue } = createOAuthState(platform);
  const result = buildOAuthAuthorizeUrl(platform, state, appUrl);

  if ('error' in result) {
    return NextResponse.json({
      configured: false,
      error: result.error,
      missingEnvVars: result.missingEnvVars,
      callbackUrl: getOAuthCallbackUri(platform, appUrl),
      modeHint:
        'Configure server environment variables in Vercel or .env to enable live OAuth, or switch to Data Demo.',
    });
  }

  const res = NextResponse.json({ configured: true, authUrl: result.url, state });
  res.cookies.set(STATE_COOKIE_NAME, cookieValue, getStateCookieOptions(req));
  return res;
}
