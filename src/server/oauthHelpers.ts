import crypto from 'node:crypto';
import type { Platform } from '../types/uripTani.ts';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_SESSIONS = 2000;

export interface PendingStateEntry {
  platform: Platform;
  nonceHash: string;
  expiresAt: number;
}

export interface PlatformTokenBundle {
  platform: Platform;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  connectedHandle?: string;
  displayName?: string;
  connectedAt: string;
  lastError?: string | null;
}

export interface OAuthSessionStore {
  tokens: Partial<Record<Platform, PlatformTokenBundle>>;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __uriptaniPendingStates?: Map<string, PendingStateEntry>;
  __uriptaniOAuthSessions?: Map<string, OAuthSessionStore>;
};

const pendingStates = (globalStore.__uriptaniPendingStates ??= new Map());
const sessions = (globalStore.__uriptaniOAuthSessions ??= new Map());

export const STATE_COOKIE_NAME = 'uriptani_oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'uriptani_oauth_session';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  if (originHeader === getExpectedOrigin()) return true;
  // Also allow local dev access when running locally in headless verification
  if (
    process.env['NODE_ENV'] !== 'production' &&
    (originHeader === 'http://localhost:3000' || originHeader === 'http://127.0.0.1:3000')
  ) {
    return true;
  }
  return false;
}

export function getOAuthCallbackUri(platform: Platform): string {
  return `${getAppUrl()}/api/oauth/${platform}/callback`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(platform: Platform): { state: string; nonce: string } {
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
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    platform,
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  platform: Platform,
  incomingState: string | undefined,
  cookieNonce: string | undefined
): boolean {
  if (!incomingState || !cookieNonce) return false;
  const entry = pendingStates.get(incomingState);
  if (!entry) return false;
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return false;
  if (entry.platform !== platform) return false;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
}

export function getOrCreateSession(existingSessionId: string | undefined): {
  sessionId: string;
  store: OAuthSessionStore;
} {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }

  if (existingSessionId) {
    const existing = sessions.get(existingSessionId);
    if (existing && existing.expiresAt > now) {
      existing.expiresAt = now + SESSION_TTL_MS;
      return { sessionId: existingSessionId, store: existing };
    }
  }

  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }

  const sessionId = crypto.randomBytes(32).toString('hex');
  const store: OAuthSessionStore = {
    tokens: {},
    expiresAt: now + SESSION_TTL_MS,
  };
  sessions.set(sessionId, store);
  return { sessionId, store };
}

export function readSession(sessionId: string | undefined): OAuthSessionStore | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function savePlatformToken(
  existingSessionId: string | undefined,
  bundle: PlatformTokenBundle
): string {
  const { sessionId, store } = getOrCreateSession(existingSessionId);
  store.tokens[bundle.platform] = bundle;
  return sessionId;
}

export function removePlatformToken(
  sessionId: string | undefined,
  platform: Platform
): void {
  const store = readSession(sessionId);
  if (!store) return;
  delete store.tokens[platform];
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
    ? `Connected ${platform} successfully. This window will close automatically.`
    : `Failed to connect ${platform}. You can close this window and try again.`;

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>UripTani OAuth Callback</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #0F2419; background: #FAF7F2;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/?oauth_callback=' + encodeURIComponent(${JSON.stringify(platform)});
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
