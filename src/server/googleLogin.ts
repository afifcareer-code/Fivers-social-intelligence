export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
  picture: string;
}

function getRedirectUri(appUrl: string): string {
  return `${appUrl.replace(/\/+$/, '')}/api/oauth/google/callback`;
}

/** Uses the same Google OAuth client as YouTube, but asks only who the person is. */
export function buildGoogleLoginUrl(state: string, appUrl: string): string | null {
  const clientId = process.env['GOOGLE_CLIENT_ID']?.trim();
  if (!clientId || !process.env['GOOGLE_CLIENT_SECRET']?.trim()) return null;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri(appUrl),
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeGoogleLogin(code: string, appUrl: string): Promise<GoogleProfile> {
  const clientId = process.env['GOOGLE_CLIENT_ID']?.trim() || '';
  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: process.env['GOOGLE_CLIENT_SECRET']?.trim() || '',
      code,
      redirect_uri: getRedirectUri(appUrl),
    }),
  });
  const data = (await resp.json()) as {
    id_token?: string;
    error?: string;
    error_description?: string;
  };
  if (!resp.ok || !data.id_token) {
    throw new Error(data.error_description || data.error || 'Google login failed');
  }
  return readIdToken(data.id_token, clientId);
}

/** The token comes straight from Google over HTTPS, so its signature needs no separate check. */
export function readIdToken(idToken: string, clientId: string, now = Date.now()): GoogleProfile {
  const claims = JSON.parse(
    Buffer.from(idToken.split('.')[1] ?? '', 'base64url').toString('utf8') || '{}'
  ) as {
    iss?: string;
    aud?: string;
    exp?: number;
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };
  const issuedByGoogle =
    claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';
  if (!issuedByGoogle || claims.aud !== clientId || !claims.exp || claims.exp * 1000 <= now) {
    throw new Error('Google login response is not valid for this app');
  }
  if (!claims.sub || !claims.email || !claims.email_verified) {
    throw new Error('Email akun Google ini belum terverifikasi');
  }
  return {
    sub: claims.sub,
    email: claims.email,
    name: claims.name || claims.email,
    picture: claims.picture || '',
  };
}
