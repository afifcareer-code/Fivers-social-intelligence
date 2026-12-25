import { NextRequest, NextResponse } from 'next/server';
import { readSession, rejectSignedOut } from '@/src/server/liveSession';
import {
  SESSION_COOKIE_NAME,
  getSessionCookieOptions,
  isAllowedRequestOrigin,
  isSessionKeyReady,
  upsertPlatformTokenInSession,
} from '@/src/server/oauthHelpers';

export async function POST(req: NextRequest) {
  if (!isAllowedRequestOrigin(req.headers.get('origin'), req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  const rejected = rejectSignedOut(readSession(req));
  if (rejected) return rejected;

  if (!isSessionKeyReady()) {
    return NextResponse.json(
      { error: 'TOKEN_ENCRYPTION_KEY belum diisi di server, jadi sesi YouTube tidak bisa disimpan.' },
      { status: 503 }
    );
  }

  let body: { accessToken?: unknown } = {};
  try {
    body = (await req.json()) as { accessToken?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const accessToken =
    typeof body.accessToken === 'string' ? body.accessToken.trim() : '';
  if (!accessToken || accessToken.length > 4096) {
    return NextResponse.json({ error: 'Missing or invalid Google access token.' }, { status: 400 });
  }

  try {
    const infoRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
    );
    if (!infoRes.ok) {
      return NextResponse.json(
        { error: 'Google access token could not be verified. Please sign in again.' },
        { status: 401 }
      );
    }

    const info = (await infoRes.json()) as {
      scope?: string;
      expires_in?: string | number;
    };
    const scopes = String(info.scope ?? '');
    if (!scopes.includes('youtube')) {
      return NextResponse.json(
        {
          error:
            'Google Sign-In succeeded, but YouTube read permission was not granted. Please allow YouTube access on the consent popup.',
        },
        { status: 400 }
      );
    }

    const expiresInSec = Number(info.expires_in ?? 3600);
    const existingCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const { cookieValue } = upsertPlatformTokenInSession(existingCookie, {
      platform: 'youtube',
      accessToken,
      authMethod: 'google_popup',
      expiresAt: Number.isFinite(expiresInSec) ? Date.now() + expiresInSec * 1000 : undefined,
      connectedAt: new Date().toISOString(),
      lastError: null,
    });

    const res = NextResponse.json({ ok: true, platform: 'youtube' });
    res.cookies.set(SESSION_COOKIE_NAME, cookieValue, getSessionCookieOptions(req));
    return res;
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Unable to verify Google Sign-In YouTube token.',
      },
      { status: 500 }
    );
  }
}
