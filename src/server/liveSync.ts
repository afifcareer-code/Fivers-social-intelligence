import type { Platform, SyncLogEntry } from '../types/uripTani';
import {
  fetchInstagramLiveSnapshot,
  fetchThreadsLiveSnapshot,
  fetchTikTokLiveSnapshot,
  fetchYouTubeLiveSnapshot,
  type LiveFetchResult,
} from './liveConnectors';
import type { PlatformTokenBundle } from './oauthHelpers';
import { ensureFreshPlatformToken } from './oauthRegistry';

const FETCHERS: Record<Platform, (accessToken: string) => Promise<LiveFetchResult>> = {
  youtube: fetchYouTubeLiveSnapshot,
  tiktok: fetchTikTokLiveSnapshot,
  instagram: fetchInstagramLiveSnapshot,
  threads: fetchThreadsLiveSnapshot,
};

export interface PlatformSyncOutcome {
  platform: Platform;
  bundle: PlatformTokenBundle;
  /** Null when the platform could not be read; the log says why. */
  result: LiveFetchResult | null;
  log: SyncLogEntry;
}

function failure(
  platform: Platform,
  kind: 'exp' | 'err',
  bundle: PlatformTokenBundle,
  message: string
): PlatformSyncOutcome {
  return {
    platform,
    bundle: { ...bundle, lastError: message },
    result: null,
    log: {
      id: `live_${kind}_${platform}_${Date.now()}`,
      platform,
      status: 'error',
      itemsSynced: 0,
      message,
      syncedAt: new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      }),
    },
  };
}

/** Renews the token when needed, then reads the platform. Never throws. */
export async function syncPlatform(
  platform: Platform,
  initialBundle: PlatformTokenBundle
): Promise<PlatformSyncOutcome> {
  const fresh = await ensureFreshPlatformToken(platform, initialBundle);
  if (fresh.expiredWithoutRefresh) {
    return failure(
      platform,
      'exp',
      fresh.bundle,
      fresh.bundle.lastError ||
        `Token OAuth ${platform} telah kedaluwarsa. Silakan sambungkan ulang.`
    );
  }

  try {
    const result = await FETCHERS[platform](fresh.bundle.accessToken);
    return {
      platform,
      bundle: {
        ...fresh.bundle,
        connectedHandle: result.account.handle,
        displayName: result.account.displayName,
        lastSyncedAt: new Date().toISOString(),
        lastError: null,
      },
      result,
      log: {
        id: `live_sync_${platform}_${Date.now()}`,
        platform,
        status: 'synced',
        itemsSynced: result.items.length,
        message: fresh.refreshed
          ? `${result.message} (OAuth token auto-refreshed)`
          : result.message,
        syncedAt: result.account.lastSyncAt,
      },
    };
  } catch (err) {
    return failure(
      platform,
      'err',
      fresh.bundle,
      err instanceof Error ? err.message : `Failed to fetch ${platform} live data`
    );
  }
}
