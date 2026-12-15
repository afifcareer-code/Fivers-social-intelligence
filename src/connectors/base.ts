import type {
  AudienceComment,
  ContentItem,
  DailyTrendPoint,
  Platform,
  SocialAccount,
} from '../types/uripTani';

export interface OAuthConfigStatus {
  platform: Platform;
  configured: boolean;
  requiredEnvVars: string[];
  requiredScopes: string[];
  oauthStartUrl: string;
}

export interface ConnectorProfileResponse {
  accountId: string;
  platform: Platform;
  handle: string;
  displayName: string;
  followers: number;
  isLiveApi: boolean;
}

export interface ConnectorSyncResult {
  platform: Platform;
  status: 'synced' | 'partial' | 'error';
  content: ContentItem[];
  comments: AudienceComment[];
  message: string;
  syncedAt: string;
}

export interface PlatformConnector {
  readonly platform: Platform;
  authenticate(redirectUri: string): Promise<{ authUrl: string; state: string }>;
  refreshToken(accountId: string): Promise<{ refreshed: boolean; expiresAt: string | null }>;
  getProfile(accountId: string): Promise<ConnectorProfileResponse>;
  getContent(accountId: string): Promise<ContentItem[]>;
  getContentMetrics(platformContentId: string): Promise<Partial<ContentItem> | null>;
  getComments(platformContentId: string): Promise<AudienceComment[]>;
  getAudienceMetrics(accountId: string): Promise<{ followers: number; followerDelta30d: number | null }>;
  getHistoricalData(accountId: string, days: number): Promise<DailyTrendPoint[]>;
  disconnect(accountId: string): Promise<{ disconnected: boolean }>;
  getCapabilities(): SocialAccount['apiCapabilities'];
}
