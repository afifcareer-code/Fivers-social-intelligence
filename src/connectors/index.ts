import type { Platform } from '../types/uripTani';
import type { PlatformConnector } from './base';
import { InstagramConnector } from './instagram';
import { ThreadsConnector } from './threads';
import { TikTokConnector } from './tiktok';
import { YouTubeConnector } from './youtube';

const registry: Record<Platform, PlatformConnector> = {
  instagram: new InstagramConnector(),
  threads: new ThreadsConnector(),
  tiktok: new TikTokConnector(),
  youtube: new YouTubeConnector(),
};

export function getConnector(platform: Platform): PlatformConnector {
  return registry[platform];
}

export function listConnectors(): PlatformConnector[] {
  return Object.values(registry);
}

export type { PlatformConnector, OAuthConfigStatus, ConnectorProfileResponse, ConnectorSyncResult } from './base';
