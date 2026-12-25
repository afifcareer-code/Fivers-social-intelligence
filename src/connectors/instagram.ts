import type {
  AudienceComment,
  ContentItem,
  DailyTrendPoint,
  SocialAccount,
} from '../types/uripTani';
import type { ConnectorProfileResponse, PlatformConnector } from './base';

export class InstagramConnector implements PlatformConnector {
  readonly platform = 'instagram' as const;

  getCapabilities(): SocialAccount['apiCapabilities'] {
    return {
      supportsReach: true,
      supportsSaves: true,
      supportsRetention: false, // Instagram Graph API does not expose retention curve % for Reels
      supportsComments: true,
      supportsFollowerAttribution: false,
      notes: 'Uses reach-based Engagement Rate via Instagram Graph API. Retention rate is null (not provided by API).',
    };
  }

  async authenticate(redirectUri: string): Promise<{ authUrl: string; state: string }> {
    const state = `ig_${Date.now()}`;
    return {
      authUrl: `/api/oauth/instagram/start?redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`,
      state,
    };
  }

  async refreshToken(_accountId: string): Promise<{ refreshed: boolean; expiresAt: string | null }> {
    return { refreshed: true, expiresAt: null };
  }

  async getProfile(accountId: string): Promise<ConnectorProfileResponse> {
    return {
      accountId,
      platform: 'instagram',
      handle: '@urip.tani',
      displayName: 'Instagram Account',
      followers: 0,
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
    return { followers: 0, followerDelta30d: null };
  }

  async getHistoricalData(_accountId: string, _days: number): Promise<DailyTrendPoint[]> {
    return [];
  }

  async disconnect(_accountId: string): Promise<{ disconnected: boolean }> {
    return { disconnected: true };
  }
}
