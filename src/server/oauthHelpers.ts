import crypto from 'node:crypto';
import type { Platform, SessionUser } from '../types/uripTani';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

/** What a pending redirect is for: connecting a platform, or signing in to the app itself. */
export type OAuthPurpose = Platform | 'login';

export interface PendingStateEntry {
  platform: OAuthPurpose;
  nonceHash: string;
  expiresAt: number;
}

export interface EncryptedOAuthStatePayload {
  platform: OAuthPurpose;
  stateHash: string;
  expiresAt: number;
}

export interface PlatformTokenBundle {
  platform: Platform;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  authMethod?: 'oauth_code' | 'google_popup';
  connectedHandle?: string;
  displayName?: string;
  connectedAt: string;
  tokenRefreshedAt?: string;
  lastSyncedAt?: string;
  lastError?: string | null;
}

export interface OAuthSessionStore {
  /** Who is signed in. Always present when the app uses a database. */
  user?: SessionUser;
  workspaceId?: string;
  tokens: Partial<Record<Platform, PlatformTokenBundle>>;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __uriptaniPendingStates?: Map<string, PendingStateEntry>;
  __uriptaniEphemeralKey?: Buffer;
  __uriptaniRateBucket?: Map<string, number[]>;
};

const pendingStates = (globalStore.__uriptaniPendingStates ??= new Map());
const rateBucket = (globalStore.__uriptaniRateBucket ??= new Map());

export const STATE_COOKIE_NAME = 'uriptani_oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'uriptani_oauth_session';

export function hasExplicitEncryptionKey(): boolean {
  return Boolean(process.env['TOKEN_ENCRYPTION_KEY']?.trim());
}

/**
 * On serverless hosting every instance has its own memory, so without a fixed key
 * the cookie written by /start cannot be read by /callback. Login would fail at random.
 */
export function isSessionKeyReady(): boolean {
  return process.env['NODE_ENV'] !== 'production' || hasExplicitEncryptionKey();
}

function getEncryptionKey(): Buffer {
  const tokenSecret = process.env['TOKEN_ENCRYPTION_KEY']?.trim();
  if (tokenSecret) {
    return crypto.createHash('sha256').update(tokenSecret, 'utf8').digest();
  }
  if (process.env['NODE_ENV'] !== 'production') {
    return crypto
      .createHash('sha256')
      .update('uriptani-local-dev-session-key-v1', 'utf8')
      .digest();
  }
  if (!globalStore.__uriptaniEphemeralKey) {
    globalStore.__uriptaniEphemeralKey = crypto.randomBytes(32);
  }
  return globalStore.__uriptaniEphemeralKey;
}

/** Read-only fallback so tokens encrypted before key decoupling remain readable until refreshed. */
function getLegacyGeminiFallbackKey(): Buffer | null {
  const geminiKey = process.env['GEMINI_API_KEY']?.trim();
  if (!geminiKey || geminiKey === 'MY_GEMINI_API_KEY') return null;
  return crypto.createHash('sha256').update(geminiKey, 'utf8').digest();
}

export function isTokenExpired(bundle: PlatformTokenBundle | undefined): boolean {
  if (!bundle?.accessToken) return true;
  if (typeof bundle.expiresAt !== 'number') return false;
  return bundle.expiresAt <= Date.now();
}

export function isTokenExpiringSoon(
  bundle: PlatformTokenBundle | undefined,
  bufferMs = 5 * 60 * 1000
): boolean {
  if (!bundle?.accessToken) return true;
  if (typeof bundle.expiresAt !== 'number') return false;
  return bundle.expiresAt - Date.now() <= bufferMs;
}

export function encryptPayload(data: unknown): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(data), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function decryptWithKey<T>(parts: string[], key: Buffer): T | null {
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    const encrypted = Buffer.from(dataB64, 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return JSON.parse(decrypted.toString('utf8')) as T;
  } catch {
    return null;
  }
}

export function decryptPayload<T>(token: string | undefined): T | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const primary = decryptWithKey<T>(parts, getEncryptionKey());
  if (primary !== null) return primary;
  const legacyKey = getLegacyGeminiFallbackKey();
  return legacyKey ? decryptWithKey<T>(parts, legacyKey) : null;
}

export function getAppUrl(req?: Request): string {
  const configured = process.env['APP_URL']?.trim();
  if (configured && configured !== 'MY_APP_URL') {
    return configured.replace(/\/+$/, '');
  }
  if (req) {
    const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    const host = forwardedHost || req.headers.get('host')?.trim();
    if (host) {
      const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
      const proto =
        forwardedProto ||
        (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
      return `${proto}://${host}`.replace(/\/+$/, '');
    }
  }
  const vercelUrl = process.env['VERCEL_URL']?.trim();
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/^https?:\/\//, '')}`.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export function isSecureRequest(req?: Request): boolean {
  try {
    return new URL(getAppUrl(req)).protocol === 'https:';
  } catch {
    return process.env['NODE_ENV'] === 'production';
  }
}

export function getExpectedOrigin(req?: Request): string {
  return new URL(getAppUrl(req)).origin;
}

export function isAllowedRequestOrigin(originHeader: string | null | undefined, req?: Request): boolean {
  if (!originHeader) return false;
  if (originHeader === getExpectedOrigin(req)) return true;
  if (
    process.env['NODE_ENV'] !== 'production' &&
    (originHeader === 'http://localhost:3000' || originHeader === 'http://127.0.0.1:3000')
  ) {
    return true;
  }
  return false;
}

export function getOAuthCallbackUri(platform: Platform, appUrl?: string): string {
  const base = (appUrl || getAppUrl()).replace(/\/+$/, '');
  return `${base}/api/oauth/${platform}/callback`;
}

export function checkRateLimit(ip: string, limit = 25, windowMs = 60_000): boolean {
  const now = Date.now();
  const timestamps = (rateBucket.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (timestamps.length >= limit) {
    rateBucket.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBucket.set(ip, timestamps);
  rateBucket.forEach((vals, key) => {
    if (vals.length === 0 || now - vals[vals.length - 1] > windowMs * 2) {
      rateBucket.delete(key);
    }
  });
  return true;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || req.headers.get('x-real-ip')?.trim() || 'unknown';
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(platform: OAuthPurpose): { state: string; cookieValue: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const stateHash = sha256Hex(state);
  const expiresAt = now + STATE_TTL_MS;

  pendingStates.set(state, {
    platform,
    nonceHash: stateHash,
    expiresAt,
  });

  const cookieValue = encryptPayload({
    platform,
    stateHash,
    expiresAt,
  } satisfies EncryptedOAuthStatePayload);

  return { state, cookieValue };
}

export function consumeOAuthState(
  platform: OAuthPurpose,
  incomingState: string | undefined,
  stateCookieValue: string | undefined
): boolean {
  if (!incomingState || !stateCookieValue) return false;

  const payload = decryptPayload<EncryptedOAuthStatePayload>(stateCookieValue);
  if (!payload || payload.expiresAt <= Date.now()) return false;
  if (payload.platform !== platform) return false;

  const expectedBuf = Buffer.from(payload.stateHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(incomingState), 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return false;
  }

  // Enforce single-use within active warm process if present
  if (pendingStates.has(incomingState)) {
    const entry = pendingStates.get(incomingState);
    pendingStates.delete(incomingState);
    if (!entry || entry.expiresAt <= Date.now() || entry.platform !== platform) {
      return false;
    }
  }

  return true;
}

export function readSessionFromCookie(cookieValue: string | undefined): OAuthSessionStore | null {
  const parsed = decryptPayload<OAuthSessionStore>(cookieValue);
  if (!parsed || typeof parsed.expiresAt !== 'number') return null;
  if (parsed.expiresAt <= Date.now()) return null;
  return {
    user: parsed.user,
    workspaceId: parsed.workspaceId,
    tokens: parsed.tokens ?? {},
    expiresAt: parsed.expiresAt,
  };
}

export function serializeSessionCookie(store: OAuthSessionStore): string {
  return encryptPayload(store);
}

/** A session that stays valid for another 30 days, so regular visitors never need to reconnect. */
export function renewSession(
  session: Omit<OAuthSessionStore, 'expiresAt'>
): OAuthSessionStore {
  return { ...session, expiresAt: Date.now() + SESSION_TTL_MS };
}

export function upsertPlatformTokenInSession(
  existingCookieValue: string | undefined,
  bundle: PlatformTokenBundle
): { store: OAuthSessionStore; cookieValue: string } {
  const existing = readSessionFromCookie(existingCookieValue);
  const store = renewSession({
    user: existing?.user,
    workspaceId: existing?.workspaceId,
    tokens: {
      ...(existing?.tokens ?? {}),
      [bundle.platform]: bundle,
    },
  });
  return {
    store,
    cookieValue: serializeSessionCookie(store),
  };
}

export function removePlatformTokenFromSession(
  existingCookieValue: string | undefined,
  platform: Platform
): { store: OAuthSessionStore; cookieValue: string } {
  const existing = readSessionFromCookie(existingCookieValue);
  const nextTokens = { ...(existing?.tokens ?? {}) };
  delete nextTokens[platform];
  const store = renewSession({
    user: existing?.user,
    workspaceId: existing?.workspaceId,
    tokens: nextTokens,
  });
  return {
    store,
    cookieValue: serializeSessionCookie(store),
  };
}

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  partitioned: true,
  path: '/',
  maxAge: 30 * 24 * 60 * 60,
};

export const STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  partitioned: true,
  path: '/api/oauth',
  maxAge: 10 * 60,
};

export function getSessionCookieOptions(req?: Request) {
  if (isSecureRequest(req)) {
    return SESSION_COOKIE_OPTIONS;
  }
  return {
    httpOnly: true,
    secure: false,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 30 * 24 * 60 * 60,
  };
}

export function getStateCookieOptions(req?: Request) {
  if (isSecureRequest(req)) {
    return STATE_COOKIE_OPTIONS;
  }
  return {
    httpOnly: true,
    secure: false,
    sameSite: 'lax' as const,
    path: '/api/oauth',
    maxAge: 10 * 60,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderOAuthCallbackHtml(
  success: boolean,
  platform: Platform,
  errorMessage?: string
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', platform }
    : {
        type: 'OAUTH_AUTH_ERROR',
        platform,
        error: errorMessage || 'Authentication failed',
      };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? `${platform} berhasil terhubung. Jendela ini boleh ditutup.`
    : `${platform} gagal terhubung: ${escapeHtml(errorMessage || 'Authentication failed')}`;

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>UripTani OAuth Callback</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #0F2419; background: #FAF7F2;">
    <script>
      (function () {
        var msg = ${safeJson};
        // The provider's login page can cut window.opener, so also use a same-origin channel.
        try {
          var channel = new BroadcastChannel('uriptani_oauth');
          channel.postMessage(msg);
        } catch (e) {}
        try {
          if (window.opener) window.opener.postMessage(msg, window.location.origin);
        } catch (e) {}
        if (msg.type === 'OAUTH_AUTH_SUCCESS') {
          setTimeout(function () { window.close(); }, 400);
        }
      })();
    </script>
    <p>${statusText}</p>
    <p><a href="/" style="color: #2D6A4F;">Kembali ke dashboard</a></p>
  </body>
</html>`;
}
