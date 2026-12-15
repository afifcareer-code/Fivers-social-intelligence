import type { Platform } from '../types/uripTani';
import type { PlatformConnector } from './base';
import { InstagramConnector } from './instagram.ts';
import { TikTokConnector } from './tiktok.ts';
import { YouTubeConnector } from './youtube.ts';

const registry: Record<Platform, PlatformConnector> = {
  instagram: new InstagramConnector(),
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
