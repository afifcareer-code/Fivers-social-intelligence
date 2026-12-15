import type {
  AudienceComment,
  ContentItem,
  DailyTrendPoint,
  SocialAccount,
} from '../types/uripTani';
import type { ConnectorProfileResponse, PlatformConnector } from './base';

export class TikTokConnector implements PlatformConnector {
  readonly platform = 'tiktok' as const;

  getCapabilities(): SocialAccount['apiCapabilities'] {
    return {
      supportsReach: false, // TikTok Display API exposes video views; unique reach is unavailable
      supportsSaves: true,
      supportsRetention: true,
      supportsComments: true,
      supportsFollowerAttribution: true,
      notes: 'Uses views-fallback Engagement Rate because TikTok Display API does not return unique reach.',
    };
  }

  async authenticate(redirectUri: string): Promise<{ authUrl: string; state: string }> {
    const state = `tt_${Date.now()}`;
    return {
      authUrl: `/api/oauth/tiktok/start?redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`,
      state,
    };
  }

  async refreshToken(_accountId: string): Promise<{ refreshed: boolean; expiresAt: string | null }> {
    return { refreshed: true, expiresAt: null };
  }

  async getProfile(accountId: string): Promise<ConnectorProfileResponse> {
    return {
      accountId,
      platform: 'tiktok',
      handle: '@urip.tani',
      displayName: 'UripTani',
      followers: 118400,
      isLiveApi: false,
    };
  }

  async getContent(_accountId: string): Promise<ContentItem[]> {
    return [];
  }

  async getContentMetrics(_platformContentId: string): Promise<Partial<ContentItem> | null> {
    return null;
  }

  async getComments(_platformContentId: string): Promise<AudienceComment[]> {
    return [];
  }

  async getAudienceMetrics(_accountId: string): Promise<{ followers: number; followerDelta30d: number | null }> {
    return { followers: 118400, followerDelta30d: 9640 };
  }

  async getHistoricalData(_accountId: string, _days: number): Promise<DailyTrendPoint[]> {
    return [];
  }

  async disconnect(_accountId: string): Promise<{ disconnected: boolean }> {
    return { disconnected: true };
  }
}
