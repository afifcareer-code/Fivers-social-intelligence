export type Platform = 'tiktok' | 'instagram' | 'threads' | 'youtube';

export type DataProvenance =
  | 'first_party_api'
  | 'derived'
  | 'ai_interpretation'
  | 'estimated';

export type DataMode = 'demo' | 'live';

export type ConnectionStatus = 'connected' | 'disconnected' | 'error' | 'token_expired';

export type TimeframeFilter = '7d' | '30d' | '90d' | 'all';

export type ContentSortField =
  | 'publishedAt'
  | 'views'
  | 'engagementRate'
  | 'shares'
  | 'saves'
  | 'comments'
  | 'retentionRate'
  | 'followerChange';

export type ParentPillar =
  | 'Agriculture'
  | 'Livestock'
  | 'Farmer Lifestyle'
  | 'Educational'
  | 'Entertainment';

export type HookType =
  | 'Question'
  | 'Shock'
  | 'Curiosity gap'
  | 'Controversy'
  | 'Statement'
  | 'Story'
  | 'Problem'
  | 'Before/after'
  | 'Statistic'
  | 'Direct promise'
  | 'POV'
  | 'Myth';

export type EngagementFormula = 'reach_based' | 'views_fallback' | 'unavailable';

export interface ContentStructureBreakdown {
  hook: string;
  problem: string | null;
  context: string;
  explanation: string;
  demonstration: string | null;
  story: string | null;
  payoff: string;
  cta: string;
}

export interface VisualSignals {
  mainSubject: string;
  environment: string;
  cameraAngle: string;
  shotType: string;
  cameraMovement: string;
  visualComposition: string;
  people: string;
  animals: string | null;
  farmingActivities: string;
  objects: string[];
  onScreenText: string | null;
  visualStyle: string;
}

export interface AudioSignals {
  speech: boolean;
  voiceover: boolean;
  music: string | null;
  soundEffects: boolean;
  speechPacing: 'Fast' | 'Moderate' | 'Slow' | 'No Speech';
  tone: string;
}

export interface ContentAnalysisResult {
  parentPillar: ParentPillar;
  contentPillar: string;
  topic: string;
  format: string;
  hookType: HookType;
  hookText: string;
  durationCategory: 'Under 15s' | '15-30 seconds' | '31-60 seconds' | 'Over 60s';
  tone: string;
  cta: string;
  visualStyle: string;
  audienceIntent: string;
  isAiGeneratedCategory?: boolean;
  structure: ContentStructureBreakdown;
  visual: VisualSignals;
  audio: AudioSignals;
  aiVerdict: string;
  whatToRepeat: string[];
  whatToImprove: string[];
  analysisVersion: string;
  model: string;
  analyzedAt: string;
}

export interface ContentItem {
  id: string;
  platform: Platform;
  platformContentId: string;
  accountId: string;
  crossPlatformGroupId: string | null;

  title: string;
  caption: string;
  description: string;

  contentType: 'Short Video' | 'Reels' | 'YouTube Shorts' | 'Long Video' | 'Carousel' | 'Thread';
  publishedAt: string;
  url: string;

  thumbnailUrl: string;
  mediaUrl: string | null;
  duration: number | null; // seconds

  // First-party metrics (null when platform API does not expose them)
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;

  reach: number | null;
  impressions: number | null;
  facebookViews?: number | null; // Instagram media also shown on Facebook
  skipRate?: number; // Instagram Reels: percentage who left within 3 seconds
  retentionCurve?: RetentionPoint[]; // YouTube: share of viewers still watching
  trafficSources?: BreakdownRow[]; // YouTube: where the views came from

  watchTime: number | null; // total seconds
  averageWatchDuration: number | null; // seconds
  retentionRate: number | null; // percentage 0-100
  completionRate: number | null; // percentage 0-100

  followerChange: number | null;

  // Derived metric
  engagementRate: number | null; // percentage 0-100
  engagementFormula: EngagementFormula;

  hashtags: string[];
  mentions: string[];

  analyzed: boolean;
  analysisVersion: string | null;
  analysis: ContentAnalysisResult | null;
}

export interface AudienceComment {
  id: string;
  contentId: string;
  contentTitle: string;
  platform: Platform;
  authorHandle: string;
  body: string;
  likeCount: number;
  publishedAt: string;
  theme: string;
  intent:
    | 'question'
    | 'pain_point'
    | 'positive'
    | 'negative'
    | 'confusion'
    | 'request'
    | 'product_interest';
  sentiment: 'positive' | 'neutral' | 'negative';
  keywords: string[];
}

export interface CommentThemeCluster {
  theme: string;
  count: number;
  sharePct: number;
  topIntent: AudienceComment['intent'];
  sampleQuestions: string[];
  keywords: string[];
}

export interface AudienceWantItem {
  rank: number;
  topic: string;
  sharePct: number;
  commentCount: number;
  exampleQuestion: string;
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface SocialAccount {
  id: string;
  platform: Platform;
  handle: string;
  displayName: string;
  avatarUrl: string;
  status: ConnectionStatus;
  mode: 'demo' | 'oauth';
  followers: number;
  lastSyncAt: string;
  nextSyncAt: string;
  apiCapabilities: {
    supportsReach: boolean;
    supportsSaves: boolean;
    supportsRetention: boolean;
    supportsComments: boolean;
    supportsFollowerAttribution: boolean;
    notes: string;
  };
  errorMessage?: string;
}

export interface SyncLogEntry {
  id: string;
  platform: Platform;
  status: 'synced' | 'partial' | 'error';
  itemsSynced: number;
  message: string;
  syncedAt: string;
}

export interface HookPerformanceRow {
  hookType: HookType;
  avgViews: number;
  avgRetention: number | null;
  avgEngagement: number;
  sampleSize: number;
  statisticallyMeaningful: boolean;
}

export interface ContentDNASummary {
  hook: string;
  duration: string;
  tone: string;
  format: string;
  mainSubjects: string;
  cta: string;
  bestTopic: string;
  sampleSize: number;
  topQuartileCount: number;
  avgViewsTopQuartile: number;
  avgEngagementTopQuartile: number;
}

export interface UnderperformingItem {
  content: ContentItem;
  expectedViews: number;
  actualViews: number;
  variancePct: number;
  evidenceStrength: 'Strong correlation' | 'Possible contributing factor' | 'Insufficient evidence';
  contributingFactors: string[];
}

export interface CrossPlatformGroup {
  groupId: string;
  canonicalTitle: string;
  topic: string;
  hookType: HookType;
  items: ContentItem[];
  bestPlatformByEngagement: Platform;
  bestPlatformByViews: Platform;
  insightSummary: string;
}

export interface ContentGapItem {
  topic: string;
  audienceDemand: 'HIGH' | 'MEDIUM' | 'LOW';
  existingCoverage: 'NONE' | 'LOW' | 'MODERATE';
  avgHistoricalViews: number | null;
  priority: 'HIGH PRIORITY' | 'MEDIUM PRIORITY' | 'EXPLORE';
  rationale: string;
  basisNote: string;
}

export interface StrategyDayRecommendation {
  day: string;
  topic: string;
  hook: string;
  format: string;
  platform: Platform;
  reason: string;
  evidenceRef: string;
}

export interface DailyTrendPoint {
  date: string;
  tiktokViews: number;
  instagramViews: number;
  threadsViews: number;
  youtubeViews: number;
  totalViews: number;
}

export interface FollowerSnapshot {
  date: string; // YYYY-MM-DD, WIB
  platform: Platform;
  followers: number;
}

/** The Google account someone signed in with. */
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  picture: string;
}

/** Views gained on one day, for posts of one platform. */
export interface ViewGainPoint {
  date: string; // YYYY-MM-DD, WIB
  platform: Platform;
  views: number;
}

/** Everything the database holds for one workspace. */
export interface RetentionPoint {
  at: number; // position in the video, 0-1
  ratio: number; // viewers watching at that position, relative to all views
}

export interface BreakdownRow {
  label: string;
  value: number;
}

/** What a platform reports about the account itself on one day. */
export interface AccountInsightDay {
  platform: Platform;
  date: string;
  metrics: Record<string, number>;
  breakdowns: Record<string, BreakdownRow[]>;
}

export interface LiveWorkspaceSnapshot {
  accountInsights: AccountInsightDay[];
  accounts: SocialAccount[];
  items: ContentItem[];
  comments: AudienceComment[];
  logs: SyncLogEntry[];
  followerHistory: FollowerSnapshot[];
  viewGains: ViewGainPoint[];
  lastSyncedAtIso: string | null;
}

export interface PlatformComparisonMetric {
  platform: Platform;
  handle: string;
  connected: boolean;
  followers: number;
  postCount: number;
  totalViews: number;
  avgViewsPerPost: number;
  avgEngagementRate: number;
  engagementBasisNote: string;
  avgRetentionRate: number | null;
  totalFollowerGrowth: number;
}

export interface PillarBreakdownMetric {
  pillar: ParentPillar;
  postCount: number;
  totalViews: number;
  avgEngagementRate: number;
  shareOfViewsPct: number;
}

export interface AnalystMessage {
  id: string;
  role: 'user' | 'assistant';
  body: string;
  evidenceCount?: number;
  timestamp: string;
  isError?: boolean;
}

export interface LivePlatformDiagnostic {
  platform: Platform;
  expectedHandle: string;
  envConfigured: boolean;
  missingEnvVars: string[];
  oauthConnected: boolean;
  connectedHandle: string | null;
  callbackUrl: string;
  state:
    | 'ready_synced'
    | 'connected_pending_sync'
    | 'needs_oauth'
    | 'missing_env'
    | 'token_expired'
    | 'sync_error';
  lastError: string | null;
  apiLimitations: string;
  tokenExpiresAt?: string | null;
  hasRefreshToken?: boolean;
  tokenExpired?: boolean;
  authMethod?: 'oauth_code' | 'google_popup' | null;
  lastSyncedAt?: string | null;
}

export interface LiveDiagnosticsReport {
  checkedAt: string;
  encryptionKeyConfigured?: boolean;
  databaseConfigured?: boolean;
  geminiConfigured: boolean;
  geminiReachable: boolean | null;
  geminiLatencyMs: number | null;
  geminiError: string | null;
  platforms: LivePlatformDiagnostic[];
}


