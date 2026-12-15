import type {
  AudienceComment,
  ContentItem,
  DailyTrendPoint,
  SocialAccount,
} from '../types/uripTani';
import type { ConnectorProfileResponse, PlatformConnector } from './base';

export class YouTubeConnector implements PlatformConnector {
  readonly platform = 'youtube' as const;

  getCapabilities(): SocialAccount['apiCapabilities'] {
    return {
      supportsReach: false, // YouTube Analytics exposes views & impressions, not unique reach
      supportsSaves: false, // Playlist adds are separate from public saves
      supportsRetention: true,
      supportsComments: true,
      supportsFollowerAttribution: true,
      notes: 'Uses views-fallback Engagement Rate via YouTube Data & Analytics API. Saves metric is null.',
    };
  }

  async authenticate(redirectUri: string): Promise<{ authUrl: string; state: string }> {
    const state = `yt_${Date.now()}`;
    return {
      authUrl: `/api/oauth/youtube/start?redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`,
      state,
    };
  }

  async refreshToken(_accountId: string): Promise<{ refreshed: boolean; expiresAt: string | null }> {
    return { refreshed: true, expiresAt: null };
  }

  async getProfile(accountId: string): Promise<ConnectorProfileResponse> {
    return {
      accountId,
      platform: 'youtube',
      handle: 'UripTani.Brebes',
      displayName: 'UripTani Brebes',
      followers: 29400,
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
    return { followers: 29400, followerDelta30d: 1890 };
  }

  async getHistoricalData(_accountId: string, _days: number): Promise<DailyTrendPoint[]> {
    return [];
  }

  async disconnect(_accountId: string): Promise<{ disconnected: boolean }> {
    return { disconnected: true };
  }
}
