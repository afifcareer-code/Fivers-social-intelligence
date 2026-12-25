import { getConnector } from '../connectors';
import type {
  LiveDiagnosticsReport,
  LivePlatformDiagnostic,
  Platform,
} from '../types/uripTani';
import { PLATFORMS } from '../utils/platforms';
import { isDatabaseConfigured } from './db';
import {
  getAppUrl,
  getOAuthCallbackUri,
  hasExplicitEncryptionKey,
  isTokenExpired,
  type OAuthSessionStore,
} from './oauthHelpers';
import { getMissingEnvVars, getOAuthConfigStatuses } from './oauthRegistry';

const EXPECTED_HANDLES: Record<Platform, string> = {
  tiktok: '@urip.tani',
  instagram: '@urip.tani',
  threads: '@urip.tani',
  youtube: 'UripTani.Brebes',
};

export function buildDiagnosticsReport(
  session: OAuthSessionStore | null,
  req?: Request,
  geminiProbe?: {
    configured: boolean;
    reachable: boolean;
    latencyMs: number;
    error: string | null;
  }
): LiveDiagnosticsReport {
  const appUrl = getAppUrl(req);
  const oauthConfigs = getOAuthConfigStatuses(appUrl);
  const geminiKey = process.env['GEMINI_API_KEY']?.trim();
  const geminiConfigured = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY');

  const platforms: LivePlatformDiagnostic[] = PLATFORMS.map(
    (platform) => {
      const cfg = oauthConfigs.find((c) => c.platform === platform)!;
      const tokenBundle = session?.tokens?.[platform];
      const connector = getConnector(platform);
      const envConfigured = cfg.configured;
      const hasToken = Boolean(tokenBundle?.accessToken);
      const expired = hasToken ? isTokenExpired(tokenBundle) : false;
      // Instagram tokens have no expiry and Threads tokens renew themselves, so neither has a refresh token.
      const hasRefreshToken =
        cfg.configured &&
        (platform === 'instagram' || platform === 'threads'
          ? hasToken && !expired
          : Boolean(tokenBundle?.refreshToken));
      const effectivelyExpired = expired && !hasRefreshToken;
      const oauthConnected = hasToken && !effectivelyExpired;

      let state: LivePlatformDiagnostic['state'] = 'missing_env';
      if (effectivelyExpired) {
        state = 'token_expired';
      } else if (tokenBundle?.lastError) {
        state = 'sync_error';
      } else if (oauthConnected && tokenBundle?.connectedHandle) {
        state = 'ready_synced';
      } else if (oauthConnected) {
        state = 'connected_pending_sync';
      } else if (envConfigured) {
        state = 'needs_oauth';
      }

      const defaultExpiredError = effectivelyExpired
        ? tokenBundle?.authMethod === 'google_popup'
          ? 'Sesi Google Sign-In YouTube (~1 jam) telah berakhir. Klik "Sign in with Google (YouTube)" untuk menyambungkan ulang.'
          : 'Token OAuth telah kedaluwarsa. Silakan klik Connect ulang.'
        : null;

      return {
        platform,
        expectedHandle: EXPECTED_HANDLES[platform],
        envConfigured,
        missingEnvVars: getMissingEnvVars(cfg.requiredEnvVars),
        oauthConnected,
        connectedHandle: tokenBundle?.connectedHandle ?? null,
        callbackUrl: getOAuthCallbackUri(platform, appUrl),
        state,
        lastError: tokenBundle?.lastError ?? defaultExpiredError,
        apiLimitations: connector.getCapabilities().notes,
        tokenExpiresAt:
          typeof tokenBundle?.expiresAt === 'number'
            ? new Date(tokenBundle.expiresAt).toISOString()
            : null,
        hasRefreshToken,
        tokenExpired: effectivelyExpired,
        authMethod: tokenBundle?.authMethod ?? null,
        lastSyncedAt: tokenBundle?.lastSyncedAt ?? null,
      };
    }
  );

  return {
    checkedAt: new Date().toISOString(),
    encryptionKeyConfigured: hasExplicitEncryptionKey(),
    databaseConfigured: isDatabaseConfigured(),
    geminiConfigured: geminiProbe ? geminiProbe.configured : geminiConfigured,
    geminiReachable: geminiProbe ? geminiProbe.reachable : null,
    geminiLatencyMs: geminiProbe ? geminiProbe.latencyMs : null,
    geminiError: geminiProbe
      ? geminiProbe.error
      : geminiConfigured
        ? null
        : 'GEMINI_API_KEY is not configured in environment variables.',
    platforms,
  };
}
