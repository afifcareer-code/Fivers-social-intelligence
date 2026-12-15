import { getConnector } from '../connectors';
import type {
  LiveDiagnosticsReport,
  LivePlatformDiagnostic,
  Platform,
} from '../types/uripTani';
import {
  getAppUrl,
  getOAuthCallbackUri,
  readSessionFromCookie,
} from './oauthHelpers';
import { getOAuthConfigStatuses } from './oauthRegistry';

const EXPECTED_HANDLES: Record<Platform, string> = {
  tiktok: '@urip.tani',
  instagram: '@urip.tani',
  youtube: 'UripTani.Brebes',
};

export function buildDiagnosticsReport(
  sessionCookie: string | undefined,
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
  const session = readSessionFromCookie(sessionCookie);
  const geminiKey = process.env['GEMINI_API_KEY']?.trim();
  const geminiConfigured = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY');

  const platforms: LivePlatformDiagnostic[] = (['tiktok', 'instagram', 'youtube'] as Platform[]).map(
    (platform) => {
      const cfg = oauthConfigs.find((c) => c.platform === platform)!;
      const tokenBundle = session?.tokens?.[platform];
      const connector = getConnector(platform);
      const envConfigured = cfg.configured;
      const oauthConnected = Boolean(tokenBundle?.accessToken);

      let state: LivePlatformDiagnostic['state'] = 'missing_env';
      if (tokenBundle?.lastError) {
        state = 'sync_error';
      } else if (oauthConnected && tokenBundle?.connectedHandle) {
        state = 'ready_synced';
      } else if (oauthConnected) {
        state = 'connected_pending_sync';
      } else if (envConfigured) {
        state = 'needs_oauth';
      }

      return {
        platform,
        expectedHandle: EXPECTED_HANDLES[platform],
        envConfigured,
        missingEnvVars: envConfigured ? [] : cfg.requiredEnvVars,
        oauthConnected,
        connectedHandle: tokenBundle?.connectedHandle ?? null,
        callbackUrl: getOAuthCallbackUri(platform, appUrl),
        state,
        lastError: tokenBundle?.lastError ?? null,
        apiLimitations: connector.getCapabilities().notes,
      };
    }
  );

  return {
    checkedAt: new Date().toISOString(),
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
