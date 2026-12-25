import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOAuthAuthorizeUrl,
  ensureFreshPlatformToken,
  exchangeOAuthCode,
  getOAuthConfigStatuses,
} from './oauthRegistry';
import { readIdToken } from './googleLogin';
import { rejectSignedOut } from './liveSession';
import { upsertPlatformTokenInSession, readSessionFromCookie } from './oauthHelpers';

function withEnv(values: Record<string, string>, run: () => void) {
  const before = { ...process.env };
  for (const name of ['TOKEN_ENCRYPTION_KEY', 'GEMINI_API_KEY']) delete process.env[name];
  Object.assign(process.env, values);
  try {
    run();
  } finally {
    process.env = before;
  }
}

const tiktokEnv = {
  NODE_ENV: 'production',
  TIKTOK_CLIENT_KEY: 'k',
  TIKTOK_CLIENT_SECRET: 's',
};

test('login is refused in production until TOKEN_ENCRYPTION_KEY is set', () => {
  withEnv(tiktokEnv, () => {
    const result = buildOAuthAuthorizeUrl('tiktok', 'state', 'https://example.com');
    assert.ok('error' in result);
    assert.deepEqual(result.missingEnvVars, ['TOKEN_ENCRYPTION_KEY']);
    const status = getOAuthConfigStatuses('https://example.com').find((s) => s.platform === 'tiktok');
    assert.equal(status?.configured, false);
  });
  withEnv({ ...tiktokEnv, TOKEN_ENCRYPTION_KEY: 'secret' }, () => {
    const result = buildOAuthAuthorizeUrl('tiktok', 'state', 'https://example.com');
    assert.ok('url' in result);
    assert.match(result.url, /scope=user\.info\.basic%2Cuser\.info\.stats%2Cvideo\.list/);
  });
});

test('a session with all four platforms fits in one browser cookie', () => {
  withEnv({ TOKEN_ENCRYPTION_KEY: 'secret' }, () => {
    const base = {
      connectedHandle: '@urip.tani',
      displayName: 'UripTani',
      expiresAt: Date.now() + 1000,
      connectedAt: new Date().toISOString(),
      lastSyncedAt: new Date().toISOString(),
      lastError: null,
    };
    let cookie: string | undefined;
    for (const [platform, access, refresh] of [
      ['youtube', 260, 110],
      ['tiktok', 80, 80],
      ['instagram', 260, 0],
      ['threads', 260, 0],
    ] as const) {
      cookie = upsertPlatformTokenInSession(cookie, {
        ...base,
        platform,
        accessToken: 'a'.repeat(access),
        ...(refresh ? { refreshToken: 'r'.repeat(refresh) } : {}),
      }).cookieValue;
    }
    assert.ok(cookie!.length < 3900, `cookie is ${cookie!.length} bytes`);
    assert.equal(Object.keys(readSessionFromCookie(cookie)!.tokens).length, 4);
  });
});

async function withFetch(replies: Record<string, unknown>, run: (urls: string[]) => Promise<void>) {
  const before = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = (async (input: string) => {
    urls.push(input);
    return new Response(JSON.stringify(replies[new URL(input).pathname]));
  }) as typeof fetch;
  try {
    await run(urls);
  } finally {
    globalThis.fetch = before;
  }
}

test('Threads login swaps the one-hour token for the 60-day one', async () => {
  await withFetch(
    {
      '/oauth/access_token': { access_token: 'short' },
      '/access_token': { access_token: 'long', expires_in: 5183944 },
    },
    async (urls) => {
      const tokens = await exchangeOAuthCode('threads', 'code', 'https://example.com');
      assert.equal(tokens.accessToken, 'long');
      assert.ok(tokens.expiresAt! > Date.now() + 59 * 86_400_000);
      assert.match(urls[1], /grant_type=th_exchange_token/);
      assert.match(urls[1], /access_token=short/);
    }
  );
});

test('a Threads token is renewed before it expires, not after', async () => {
  const day = 86_400_000;
  const bundle = { platform: 'threads' as const, accessToken: 'old', connectedAt: '' };
  await withFetch(
    { '/refresh_access_token': { access_token: 'new', expires_in: 5183944 } },
    async (urls) => {
      const early = await ensureFreshPlatformToken('threads', { ...bundle, expiresAt: Date.now() + 40 * day });
      assert.equal(early.refreshed, false);
      assert.equal(urls.length, 0);
      const late = await ensureFreshPlatformToken('threads', { ...bundle, expiresAt: Date.now() + 5 * day });
      assert.equal(late.bundle.accessToken, 'new');
    }
  );
});

test('google login accepts only a verified profile issued for this app', () => {
  const now = Date.parse('2026-12-26T00:00:00Z');
  const claims = {
    iss: 'https://accounts.google.com',
    aud: 'client',
    exp: now / 1000 + 60,
    sub: '42',
    email: 'afif@example.com',
    email_verified: true,
    name: 'Afif',
  };
  const token = (patch: object) =>
    `h.${Buffer.from(JSON.stringify({ ...claims, ...patch })).toString('base64url')}.s`;

  assert.deepEqual(readIdToken(token({}), 'client', now), {
    sub: '42',
    email: 'afif@example.com',
    name: 'Afif',
    picture: '',
  });
  for (const patch of [
    { aud: 'other' },
    { iss: 'https://evil.example' },
    { exp: now / 1000 - 1 },
    { email_verified: false },
  ]) {
    assert.throws(() => readIdToken(token(patch), 'client', now));
  }
});

test('with a database, only a signed-in session is let through', () => {
  const user = { id: 'u', email: 'a@b.c', name: 'A', picture: '' };
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://x';
  try {
    assert.equal(rejectSignedOut(null)?.status, 401);
    assert.equal(rejectSignedOut({ workspaceId: 'w', tokens: {}, expiresAt: 0 })?.status, 401);
    assert.equal(rejectSignedOut({ user, workspaceId: 'w', tokens: {}, expiresAt: 0 }), null);
    delete process.env.DATABASE_URL;
    assert.equal(rejectSignedOut(null), null);
  } finally {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  }
});
