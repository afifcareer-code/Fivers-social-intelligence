import type { OAuthConfigStatus } from '../connectors/base';
import type { Platform } from '../types/uripTani';
import {
  getOAuthCallbackUri,
  isSessionKeyReady,
  isTokenExpired,
  isTokenExpiringSoon,
  type PlatformTokenBundle,
} from './oauthHelpers';

// v20.0 was retired by Meta on 24 Sep 2026. Override with META_GRAPH_VERSION when needed.
export const META_GRAPH_VERSION =
  process.env['META_GRAPH_VERSION']?.trim() || 'v25.0';

/**
 * Meta stopped offering "Instagram login" to apps created since late October 2026, so this
 * uses Unified login: the Meta app ID plus a Facebook Login for Business configuration.
 */
const INSTAGRAM_ENV_VARS = [
  'INSTAGRAM_APP_ID',
  'INSTAGRAM_APP_SECRET',
  'INSTAGRAM_LOGIN_CONFIG_ID',
];

/** Names of the variables that still have no value, including the shared session key. */
export function getMissingEnvVars(names: string[]): string[] {
  const missing = names.filter((name) => !process.env[name]?.trim());
  return isSessionKeyReady() ? missing : [...missing, 'TOKEN_ENCRYPTION_KEY'];
}

export function getOAuthConfigStatuses(appUrl: string): OAuthConfigStatus[] {
  const base = appUrl.replace(/\/+$/, '');

  return [
    {
      platform: 'instagram',
      configured:
        getMissingEnvVars(INSTAGRAM_ENV_VARS).length === 0,
      requiredEnvVars: INSTAGRAM_ENV_VARS,
      requiredScopes: [
        'instagram_basic',
        'instagram_manage_insights',
        'instagram_manage_comments',
      ],
      oauthStartUrl: `${base}/api/oauth/instagram/start`,
    },
    {
      platform: 'tiktok',
      configured:
        getMissingEnvVars(['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET']).length === 0,
      requiredEnvVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
      requiredScopes: [
        'user.info.basic',
        'user.info.stats',
        'video.list',
      ],
      oauthStartUrl: `${base}/api/oauth/tiktok/start`,
    },
    {
      platform: 'youtube',
      configured:
        getMissingEnvVars(['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']).length === 0,
      requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
      requiredScopes: [
        'https://www.googleapis.com/auth/youtube.readonly',
        'https://www.googleapis.com/auth/yt-analytics.readonly',
      ],
      oauthStartUrl: `${base}/api/oauth/youtube/start`,
    },
  ];
}

export function buildOAuthAuthorizeUrl(
  platform: Platform,
  state: string,
  appUrl?: string
): { url: string } | { error: string; missingEnvVars: string[] } {
  const callbackUrl = getOAuthCallbackUri(platform, appUrl);

  if (!isSessionKeyReady()) {
    const cfg = getOAuthConfigStatuses(appUrl ?? '').find((c) => c.platform === platform);
    return {
      error: 'TOKEN_ENCRYPTION_KEY belum diisi di server, jadi sesi login tidak bisa disimpan.',
      missingEnvVars: getMissingEnvVars(cfg?.requiredEnvVars ?? []),
    };
  }

  if (platform === 'instagram') {
    const missingEnvVars = getMissingEnvVars(INSTAGRAM_ENV_VARS);
    if (missingEnvVars.length > 0) {
      return {
        error: 'Instagram OAuth credentials are not configured on the server.',
        missingEnvVars,
      };
    }
    // Permissions and token type come from the configuration, so no scope is sent.
    const params = new URLSearchParams({
      client_id: process.env['INSTAGRAM_APP_ID']!.trim(),
      config_id: process.env['INSTAGRAM_LOGIN_CONFIG_ID']!.trim(),
      redirect_uri: callbackUrl,
      response_type: 'code',
      override_default_response_type: 'true',
      state,
    });
    return { url: `https://www.facebook.com/${META_GRAPH_VERSION}/dialog/oauth?${params.toString()}` };
  }

  if (platform === 'tiktok') {
    const clientKey = process.env['TIKTOK_CLIENT_KEY']?.trim();
    if (!clientKey || !process.env['TIKTOK_CLIENT_SECRET']?.trim()) {
      return {
        error: 'TikTok Display API OAuth credentials are not configured on the server.',
        missingEnvVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
      };
    }
    const params = new URLSearchParams({
      client_key: clientKey,
      scope: 'user.info.basic,user.info.stats,video.list',
      response_type: 'code',
      redirect_uri: callbackUrl,
      state,
    });
    return { url: `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}` };
  }

  const googleClientId = process.env['GOOGLE_CLIENT_ID']?.trim();
  if (!googleClientId || !process.env['GOOGLE_CLIENT_SECRET']?.trim()) {
    return {
      error: 'YouTube Data/Analytics OAuth credentials are not configured on the server.',
      missingEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    };
  }
  const params = new URLSearchParams({
    client_id: googleClientId,
    redirect_uri: callbackUrl,
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    scope: 'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly',
    state,
  });
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` };
}

export async function exchangeOAuthCode(
  platform: Platform,
  code: string,
  appUrl?: string
): Promise<{
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
}> {
  const redirectUri = getOAuthCallbackUri(platform, appUrl);

  if (platform === 'youtube') {
    const clientId = process.env['GOOGLE_CLIENT_ID']?.trim() || '';
    const clientSecret = process.env['GOOGLE_CLIENT_SECRET']?.trim() || '';
    const resp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });
    const data = (await resp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };
    if (!resp.ok || !data.access_token) {
      throw new Error(data.error_description || data.error || 'Google OAuth token exchange failed');
    }
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
    };
  }

  if (platform === 'tiktok') {
    const clientKey = process.env['TIKTOK_CLIENT_KEY']?.trim() || '';
    const clientSecret = process.env['TIKTOK_CLIENT_SECRET']?.trim() || '';
    const resp = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
    });
    const data = (await resp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };
    if (!resp.ok || !data.access_token) {
      throw new Error(data.error_description || data.error || 'TikTok OAuth token exchange failed');
    }
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
    };
  }

  // Instagram through Unified login
  const params = new URLSearchParams({
    client_id: process.env['INSTAGRAM_APP_ID']?.trim() || '',
    client_secret: process.env['INSTAGRAM_APP_SECRET']?.trim() || '',
    redirect_uri: redirectUri,
    code,
  });
  const resp = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/oauth/access_token?${params.toString()}`,
    { headers: { Accept: 'application/json' } }
  );
  const data = (await resp.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: { message?: string };
  };
  if (!resp.ok || !data.access_token) {
    throw new Error(data.error?.message || 'Instagram OAuth token exchange failed');
  }
  return {
    accessToken: data.access_token,
    // Absent when the configuration issues a token that never expires.
    expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
  };
}

export async function refreshPlatformAccessToken(
  platform: Platform,
  bundle: PlatformTokenBundle
): Promise<{
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
} | null> {
  if (platform === 'youtube') {
    const clientId = process.env['GOOGLE_CLIENT_ID']?.trim();
    const clientSecret = process.env['GOOGLE_CLIENT_SECRET']?.trim();
    if (!bundle.refreshToken || !clientId || !clientSecret) return null;

    const resp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: bundle.refreshToken,
      }),
    });
    const data = (await resp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };
    if (!resp.ok || !data.access_token) {
      throw new Error(
        data.error_description || data.error || 'Failed to refresh YouTube OAuth token'
      );
    }
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || bundle.refreshToken,
      expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
    };
  }

  if (platform === 'tiktok') {
    const clientKey = process.env['TIKTOK_CLIENT_KEY']?.trim();
    const clientSecret = process.env['TIKTOK_CLIENT_SECRET']?.trim();
    if (!bundle.refreshToken || !clientKey || !clientSecret) return null;

    const resp = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
        refresh_token: bundle.refreshToken,
      }),
    });
    const data = (await resp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };
    if (!resp.ok || !data.access_token) {
      throw new Error(
        data.error_description || data.error || 'Failed to refresh TikTok OAuth token'
      );
    }
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || bundle.refreshToken,
      expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
    };
  }

  // Instagram tokens from Unified login cannot be renewed; the user connects again if one expires.
  return null;
}

export async function ensureFreshPlatformToken(
  platform: Platform,
  bundle: PlatformTokenBundle
): Promise<{
  bundle: PlatformTokenBundle;
  refreshed: boolean;
  expiredWithoutRefresh: boolean;
}> {
  if (!isTokenExpiringSoon(bundle)) {
    return { bundle, refreshed: false, expiredWithoutRefresh: false };
  }

  try {
    const next = await refreshPlatformAccessToken(platform, bundle);
    if (next) {
      return {
        bundle: {
          ...bundle,
          accessToken: next.accessToken,
          refreshToken: next.refreshToken ?? bundle.refreshToken,
          expiresAt: next.expiresAt ?? bundle.expiresAt,
          tokenRefreshedAt: new Date().toISOString(),
          lastError: null,
        },
        refreshed: true,
        expiredWithoutRefresh: false,
      };
    }
  } catch (err) {
    if (isTokenExpired(bundle)) {
      return {
        bundle: {
          ...bundle,
          lastError:
            err instanceof Error
              ? err.message
              : `OAuth token expired for ${platform}. Please reconnect.`,
        },
        refreshed: false,
        expiredWithoutRefresh: true,
      };
    }
  }

  if (isTokenExpired(bundle)) {
    const hint =
      bundle.authMethod === 'google_popup'
        ? 'Google Sign-In YouTube token (~1 jam) sudah kedaluwarsa. Klik "Sign in with Google (YouTube)" untuk memperbarui sesi, atau gunakan GOOGLE_CLIENT_ID/SECRET untuk auto-refresh permanen.'
        : `OAuth access token untuk ${platform} sudah kedaluwarsa. Silakan klik Connect ulang.`;
    return {
      bundle: {
        ...bundle,
        lastError: hint,
      },
      refreshed: false,
      expiredWithoutRefresh: true,
    };
  }

  return { bundle, refreshed: false, expiredWithoutRefresh: false };
}
