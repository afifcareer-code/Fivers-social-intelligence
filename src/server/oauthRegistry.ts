import type { OAuthConfigStatus } from '../connectors/base';
import type { Platform } from '../types/uripTani';
import { getOAuthCallbackUri } from './oauthHelpers';

export function getOAuthConfigStatuses(appUrl: string): OAuthConfigStatus[] {
  const base = appUrl.replace(/\/+$/, '');

  return [
    {
      platform: 'instagram',
      configured: Boolean(
        process.env['INSTAGRAM_APP_ID']?.trim() &&
          process.env['INSTAGRAM_APP_SECRET']?.trim()
      ),
      requiredEnvVars: ['INSTAGRAM_APP_ID', 'INSTAGRAM_APP_SECRET'],
      requiredScopes: [
        'instagram_basic',
        'instagram_manage_insights',
        'instagram_manage_comments',
        'pages_show_list',
      ],
      oauthStartUrl: `${base}/api/oauth/instagram/start`,
    },
    {
      platform: 'tiktok',
      configured: Boolean(
        process.env['TIKTOK_CLIENT_KEY']?.trim() &&
          process.env['TIKTOK_CLIENT_SECRET']?.trim()
      ),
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
      configured: Boolean(
        process.env['GOOGLE_CLIENT_ID']?.trim() &&
          process.env['GOOGLE_CLIENT_SECRET']?.trim()
      ),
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

  if (platform === 'instagram') {
    const clientId = process.env['INSTAGRAM_APP_ID']?.trim();
    if (!clientId || !process.env['INSTAGRAM_APP_SECRET']?.trim()) {
      return {
        error: 'Instagram Graph OAuth credentials are not configured on the server.',
        missingEnvVars: ['INSTAGRAM_APP_ID', 'INSTAGRAM_APP_SECRET'],
      };
    }
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl,
      scope: 'instagram_basic,instagram_manage_insights,instagram_manage_comments,pages_show_list',
      response_type: 'code',
      state,
    });
    return { url: `https://www.facebook.com/v20.0/dialog/oauth?${params.toString()}` };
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

  // Instagram / Meta Graph API
  const appId = process.env['INSTAGRAM_APP_ID']?.trim() || '';
  const appSecret = process.env['INSTAGRAM_APP_SECRET']?.trim() || '';
  const tokenParams = new URLSearchParams({
    client_id: appId,
    client_secret: appSecret,
    redirect_uri: redirectUri,
    code,
  });
  const resp = await fetch(
    `https://graph.facebook.com/v20.0/oauth/access_token?${tokenParams.toString()}`,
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
    expiresAt: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
  };
}
