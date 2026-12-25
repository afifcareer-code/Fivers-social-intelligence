import test from 'node:test';
import assert from 'node:assert/strict';
import { getOAuthConfigStatuses, buildOAuthAuthorizeUrl } from './oauthRegistry';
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

test('a session with all three platforms fits in one browser cookie', () => {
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
    ] as const) {
      cookie = upsertPlatformTokenInSession(cookie, {
        ...base,
        platform,
        accessToken: 'a'.repeat(access),
        ...(refresh ? { refreshToken: 'r'.repeat(refresh) } : {}),
      }).cookieValue;
    }
    assert.ok(cookie!.length < 3900, `cookie is ${cookie!.length} bytes`);
    assert.equal(Object.keys(readSessionFromCookie(cookie)!.tokens).length, 3);
  });
});
