import type {
  AudienceComment,
  ContentItem,
  DataMode,
  FollowerSnapshot,
  SocialAccount,
  SyncLogEntry,
} from '../types/uripTani';

export interface PersistedLiveWorkspaceSnapshot {
  version: 1;
  savedAtIso: string;
  lastSyncedAtIso: string | null;
  preferredDataMode?: DataMode;
  autoSyncEnabled: boolean;
  autoSyncIntervalMin: number;
  accounts: SocialAccount[];
  items: ContentItem[];
  comments: AudienceComment[];
  syncLogs: SyncLogEntry[];
  followerHistory: FollowerSnapshot[];
}

const STORAGE_PREFIX = 'uriptani_live_analytics_v1';

function getStorageKey(uid?: string | null): string {
  return `${STORAGE_PREFIX}:${uid || 'guest'}`;
}

export function loadPersistedLiveSnapshot(
  uid?: string | null
): PersistedLiveWorkspaceSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem(getStorageKey(uid)) ??
      (uid ? window.localStorage.getItem(getStorageKey(null)) : null);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedLiveWorkspaceSnapshot>;
    if (parsed.version !== 1) return null;
    return {
      version: 1,
      savedAtIso: typeof parsed.savedAtIso === 'string' ? parsed.savedAtIso : new Date().toISOString(),
      lastSyncedAtIso: typeof parsed.lastSyncedAtIso === 'string' ? parsed.lastSyncedAtIso : null,
      preferredDataMode:
        parsed.preferredDataMode === 'live' || parsed.preferredDataMode === 'demo'
          ? parsed.preferredDataMode
          : undefined,
      autoSyncEnabled: Boolean(parsed.autoSyncEnabled ?? true),
      autoSyncIntervalMin:
        typeof parsed.autoSyncIntervalMin === 'number' && parsed.autoSyncIntervalMin >= 5
          ? parsed.autoSyncIntervalMin
          : 15,
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      items: Array.isArray(parsed.items) ? parsed.items : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      syncLogs: Array.isArray(parsed.syncLogs) ? parsed.syncLogs : [],
      followerHistory: Array.isArray(parsed.followerHistory) ? parsed.followerHistory : [],
    };
  } catch {
    return null;
  }
}

export function savePersistedLiveSnapshot(
  snapshot: Omit<PersistedLiveWorkspaceSnapshot, 'version' | 'savedAtIso'>,
  uid?: string | null
): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: PersistedLiveWorkspaceSnapshot = {
      version: 1,
      savedAtIso: new Date().toISOString(),
      ...snapshot,
    };
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearPersistedPlatformData(
  uid: string | null | undefined,
  platform: string
): void {
  const existing = loadPersistedLiveSnapshot(uid);
  if (!existing) return;
  savePersistedLiveSnapshot(
    {
      ...existing,
      accounts: existing.accounts.filter((a) => a.platform !== platform),
      items: existing.items.filter((i) => i.platform !== platform),
      comments: existing.comments.filter((c) => c.platform !== platform),
    },
    uid
  );
}

export function isSnapshotStale(
  lastSyncedAtIso: string | null,
  intervalMinutes = 15
): boolean {
  if (!lastSyncedAtIso) return true;
  const elapsedMs = Date.now() - new Date(lastSyncedAtIso).getTime();
  if (!Number.isFinite(elapsedMs)) return true;
  return elapsedMs >= intervalMinutes * 60 * 1000;
}

export function formatSyncFreshness(lastSyncedAtIso: string | null): {
  label: string;
  isStale: boolean;
} {
  if (!lastSyncedAtIso) {
    return { label: 'Belum pernah sinkron', isStale: true };
  }
  const diffMs = Math.max(0, Date.now() - new Date(lastSyncedAtIso).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) {
    return { label: 'Up to date · Baru saja', isStale: false };
  }
  if (mins < 60) {
    return {
      label: `${mins <= 15 ? 'Up to date' : 'Perlu refresh'} · ${mins} menit lalu`,
      isStale: mins > 15,
    };
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    return { label: `Terakhir update ${hours} jam lalu`, isStale: true };
  }
  const days = Math.floor(hours / 24);
  return { label: `Terakhir update ${days} hari lalu`, isStale: true };
}
