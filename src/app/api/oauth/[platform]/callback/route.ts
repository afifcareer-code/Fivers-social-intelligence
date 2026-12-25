import { NextRequest, NextResponse } from 'next/server';
import { readSession, rejectSignedOut } from '@/src/server/liveSession';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  getAppUrl,
  getSessionCookieOptions,
  getStateCookieOptions,
  renderOAuthCallbackHtml,
  upsertPlatformTokenInSession,
} from '@/src/server/oauthHelpers';
import { exchangeOAuthCode } from '@/src/server/oauthRegistry';
import { isPlatform } from '@/src/utils/platforms';

function htmlResponse(html: string, status = 200) {
  return new NextResponse(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> }
) {
  const { platform: rawPlatform } = await context.params;
  if (!isPlatform(rawPlatform)) {
    return htmlResponse(renderOAuthCallbackHtml(false, 'youtube', 'Unsupported platform'), 400);
  }
  const platform = rawPlatform;

  const url = req.nextUrl;
  const error = url.searchParams.get('error') ?? undefined;
  const code = url.searchParams.get('code') ?? undefined;
  const state = url.searchParams.get('state') ?? undefined;
  const stateCookie = req.cookies.get(STATE_COOKIE_NAME)?.value;

  const clearState = (res: NextResponse) => {
    res.cookies.set(STATE_COOKIE_NAME, '', {
      ...getStateCookieOptions(req),
      maxAge: 0,
    });
    return res;
  };

  if (error || !code || !consumeOAuthState(platform, state, stateCookie)) {
    return clearState(
      htmlResponse(
        renderOAuthCallbackHtml(false, platform, error || 'Invalid or expired OAuth state'),
        400
      )
    );
  }

  if (rejectSignedOut(readSession(req))) {
    return clearState(
      htmlResponse(renderOAuthCallbackHtml(false, platform, 'Masuk dengan Google dulu.'), 401)
    );
  }

  try {
    const appUrl = getAppUrl(req);
    const tokens = await exchangeOAuthCode(platform, code, appUrl);
    const existingSessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const { cookieValue } = upsertPlatformTokenInSession(existingSessionCookie, {
      platform,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: tokens.expiresAt,
      authMethod: 'oauth_code',
      connectedAt: new Date().toISOString(),
      lastError: null,
    });

    const res = htmlResponse(renderOAuthCallbackHtml(true, platform), 200);
    res.cookies.set(SESSION_COOKIE_NAME, cookieValue, getSessionCookieOptions(req));
    return clearState(res);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'OAuth token exchange failed';
    return clearState(
      htmlResponse(renderOAuthCallbackHtml(false, platform, msg), 500)
    );
  }
}
