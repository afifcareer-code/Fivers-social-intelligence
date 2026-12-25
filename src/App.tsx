'use client';

import { Clock, Menu, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AiAnalystView,
  ContentGapsView,
  InsightsView,
  StrategyGeneratorView,
} from './components/AiIntelligenceViews';
import {
  CrossPlatformView,
  PlatformDetailView,
} from './components/AnalyticsViews';
import {
  AudienceQuestionsView,
  AudienceTopicsView,
  CommentsFeedView,
} from './components/AudienceViews';
import {
  SocialAccountsView,
  SettingsView,
} from './components/ConnectionsAndSettingsViews';
import { ContentDetailModal } from './components/ContentDetailModal';
import {
  ContentDNAView,
  ContentListView,
  HookIntelligenceView,
  UnderperformingView,
} from './components/ContentViews';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LiveDiagnosticsPanel } from './components/LiveDiagnosticsPanel';
import { LoginScreen } from './components/LoginScreen';
import { OverviewView } from './components/OverviewView';
import {
  ROUTE_TITLES,
  Sidebar,
  type NavRoute,
} from './components/Sidebar';
import { getConnector } from './connectors';
import {
  DEMO_COMMENTS,
  DEMO_CONTENT_ITEMS,
  INITIAL_DEMO_ACCOUNTS,
  INITIAL_DEMO_STRATEGY,
  INITIAL_DEMO_SYNC_LOGS,
} from './data/demoDataset';
import { connectYouTubeViaGoogleSignIn, formatFirebaseAuthError } from './lib/firebase';
import type { AnalystContextPayload } from './server/geminiService';
import type {
  AnalystMessage,
  AudienceComment,
  ContentItem,
  DataMode,
  FollowerSnapshot,
  LiveDiagnosticsReport,
  Platform,
  SessionUser,
  SocialAccount,
  StrategyDayRecommendation,
  SyncLogEntry,
  LiveWorkspaceSnapshot,
  ViewGainPoint,
} from './types/uripTani';
import {
  clusterAudienceComments,
  computeContentDNA,
  computeContentGaps,
  computeCrossPlatformGroups,
  computeDashboardKpis,
  computeHookPerformance,
  computePillarBreakdown,
  computePlatformComparison,
  computeViewGainSeries,
  computeViewsTrendSeries,
  detectUnderperformingContent,
  mergeFollowerHistory,
  recordFollowerSnapshots,
} from './utils/analyticsEngine';
import { CSV_IMPORT_ENABLED } from './utils/features';
import { platformLabel } from './utils/formatters';
import {
  formatSyncFreshness,
  isSnapshotStale,
  loadPersistedLiveSnapshot,
  savePersistedLiveSnapshot,
} from './utils/liveStorage';
import { launchPlatformOAuthPopup } from './utils/oauthPopup';
import { PLATFORMS } from './utils/platforms';
import {
  mergePlatformContentItems,
  parseStudioAnalyticsCsv,
} from './utils/studioCsvImporter';
import { COPY, getStoredLang, setStoredLang, type Lang } from './utils/i18n';

const INITIAL_DEMO_ANALYST_MESSAGES: AnalystMessage[] = [
  {
    id: 'msg_welcome_demo',
    role: 'assistant',
    body: 'Halo! Saya UripTani AI Analyst (Data Demo). Tanya apa saja tentang performa TikTok @urip.tani, Instagram @urip.tani, atau YouTube UripTani.Brebes — saya akan menjawab langsung berdasarkan data konten dan komentar audiensmu.',
    evidenceCount: DEMO_CONTENT_ITEMS.length,
    timestamp: '21:30',
  },
];

const INITIAL_LIVE_ANALYST_MESSAGES: AnalystMessage[] = [
  {
    id: 'msg_welcome_live',
    role: 'assistant',
    body: 'Mode Data Live aktif. Hubungkan akun TikTok, Instagram, Threads, atau YouTube lalu sinkronkan agar seluruh metrik analitik terbarui.',
    evidenceCount: 0,
    timestamp: 'Now',
  },
];

function buildLiveAccounts(
  diagnostics: LiveDiagnosticsReport | null,
  syncedAccounts: SocialAccount[],
  liveItems: ContentItem[]
): SocialAccount[] {
  return PLATFORMS.map((platform) => {
    const synced = syncedAccounts.find((a) => a.platform === platform);
    const diag = diagnostics?.platforms.find((d) => d.platform === platform);
    const hasPlatformItems = liveItems.some((i) => i.platform === platform);

    // Keep account active if OAuth is connected OR we have persisted/imported live analytics for it
    if (synced && (diag?.oauthConnected || synced.status === 'connected' || hasPlatformItems)) {
      if (diag?.state === 'token_expired' && !hasPlatformItems) {
        return {
          ...synced,
          status: 'token_expired',
        };
      }
      return synced;
    }

    const connector = getConnector(platform);
    const isOAuthReady = Boolean(diag?.oauthConnected);
    const defaultHandle =
      diag?.connectedHandle ??
      diag?.expectedHandle ??
      (platform === 'youtube' ? 'UripTani.Brebes' : '@urip.tani');

    return {
      id: `live_acc_${platform}`,
      platform,
      handle: defaultHandle,
      displayName: diag?.connectedHandle ?? defaultHandle,
      avatarUrl: '',
      status:
        diag?.state === 'token_expired'
          ? 'token_expired'
          : isOAuthReady || hasPlatformItems
            ? 'connected'
            : 'disconnected',
      mode: 'oauth',
      followers: 0,
      lastSyncAt: isOAuthReady
        ? 'Pending initial sync'
        : hasPlatformItems
          ? 'Loaded from workspace cache'
          : 'Not authenticated',
      nextSyncAt: isOAuthReady ? 'Auto-sync 15m / Manual' : 'Hubungkan akun dulu',
      apiCapabilities: connector.getCapabilities(),
    };
  });
}

interface UripTaniWorkspaceProps {
  /** Null only when the app runs without a database, where no login exists. */
  user: SessionUser | null;
  onSessionEnded: () => void;
  onSignOut: () => void;
}

function UripTaniWorkspace({ user, onSessionEnded, onSignOut }: UripTaniWorkspaceProps) {
  const [activeRoute, setActiveRoute] = useState<NavRoute>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lang, setLang] = useState<Lang>('id');

  useEffect(() => {
    setLang(getStoredLang());
  }, []);

  function handleChangeLang(next: Lang) {
    setLang(next);
    setStoredLang(next);
  }

  const [dataMode, setDataMode] = useState<DataMode>('live');
  const [syncing, setSyncing] = useState(false);
  const [syncingPlatform, setSyncingPlatform] = useState<Platform | null>(null);
  const [selectedContent, setSelectedContent] = useState<ContentItem | null>(null);

  // Isolated Demo Mode State
  const [demoAccounts, setDemoAccounts] = useState<SocialAccount[]>(INITIAL_DEMO_ACCOUNTS);
  const [demoContentItems, setDemoContentItems] = useState<ContentItem[]>(DEMO_CONTENT_ITEMS);
  const [demoSyncLogs, setDemoSyncLogs] = useState<SyncLogEntry[]>(INITIAL_DEMO_SYNC_LOGS);
  const [demoAnalystMessages, setDemoAnalystMessages] = useState<AnalystMessage[]>(
    INITIAL_DEMO_ANALYST_MESSAGES
  );
  const [demoStrategySummary, setDemoStrategySummary] = useState(
    'Generated from historical Content DNA (Question hook · 15-30s Farm POV), top Audience Wants (Harga pakan 23%, Modal awal 14%), and detected Content Gaps.'
  );
  const [demoStrategyPlan, setDemoStrategyPlan] = useState<StrategyDayRecommendation[]>(
    INITIAL_DEMO_STRATEGY
  );

  // Isolated Live Mode State (persisted across reloads)
  const [liveStorageHydrated, setLiveStorageHydrated] = useState(false);
  const [liveDiagnostics, setLiveDiagnostics] = useState<LiveDiagnosticsReport | null>(null);
  const [liveSyncedAccounts, setLiveSyncedAccounts] = useState<SocialAccount[]>([]);
  const [liveContentItems, setLiveContentItems] = useState<ContentItem[]>([]);
  const [liveComments, setLiveComments] = useState<AudienceComment[]>([]);
  const [liveSyncLogs, setLiveSyncLogs] = useState<SyncLogEntry[]>([]);
  const [followerHistory, setFollowerHistory] = useState<FollowerSnapshot[]>([]);
  const [viewGains, setViewGains] = useState<ViewGainPoint[]>([]);
  const [lastLiveSyncIso, setLastLiveSyncIso] = useState<string | null>(null);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(true);
  const [freshnessTick, setFreshnessTick] = useState(0);

  const [liveAnalystMessages, setLiveAnalystMessages] = useState<AnalystMessage[]>(
    INITIAL_LIVE_ANALYST_MESSAGES
  );
  const [liveStrategySummary, setLiveStrategySummary] = useState(
    'Live strategy will be synthesized from your connected real-world social accounts once synced.'
  );
  const [liveStrategyPlan, setLiveStrategyPlan] = useState<StrategyDayRecommendation[]>([]);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [connectingPlatform, setConnectingPlatform] = useState<Platform | null>(null);
  const [connectingGoogleYouTube, setConnectingGoogleYouTube] = useState(false);
  const [oauthFeedback, setOauthFeedback] = useState<string | null>(null);

  const syncInFlightRef = useRef(false);
  const syncAbortRef = useRef<AbortController | null>(null);

  // Tick every 30s so relative freshness badge ("2 menit lalu") stays accurate
  useEffect(() => {
    const timer = window.setInterval(() => {
      setFreshnessTick((t) => t + 1);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  /** Shows what the database holds. Platforms it does not know keep their local data. */
  const applySnapshot = useCallback((snapshot: LiveWorkspaceSnapshot) => {
    const stored = new Set(snapshot.accounts.map((a) => a.platform));
    if (stored.size === 0) return;
    setLiveSyncedAccounts((prev) => [
      ...prev.filter((a) => !stored.has(a.platform)),
      ...snapshot.accounts,
    ]);
    setLiveContentItems((prev) => {
      let next = prev;
      for (const platform of stored) {
        next = mergePlatformContentItems(
          next,
          platform,
          snapshot.items.filter((i) => i.platform === platform),
          'oauth_refresh'
        );
      }
      return next;
    });
    setLiveComments((prev) => [
      ...prev.filter((c) => !stored.has(c.platform)),
      ...snapshot.comments,
    ]);
    if (snapshot.logs.length > 0) setLiveSyncLogs(snapshot.logs);
    setFollowerHistory((prev) => mergeFollowerHistory(prev, snapshot.followerHistory));
    setViewGains(snapshot.viewGains);
    if (snapshot.lastSyncedAtIso) setLastLiveSyncIso(snapshot.lastSyncedAtIso);
  }, []);

  // Hydrate from this browser first, then from the database, on mount / user switch
  useEffect(() => {
    let cancelled = false;
    const cached = loadPersistedLiveSnapshot(user?.id);
    if (cached) {
      if (cached.accounts.length > 0) setLiveSyncedAccounts(cached.accounts);
      if (cached.items.length > 0) setLiveContentItems(cached.items);
      if (cached.comments.length > 0) setLiveComments(cached.comments);
      if (cached.syncLogs.length > 0) setLiveSyncLogs(cached.syncLogs);
      if (cached.followerHistory.length > 0) setFollowerHistory(cached.followerHistory);
      if (cached.lastSyncedAtIso) setLastLiveSyncIso(cached.lastSyncedAtIso);
      setAutoSyncEnabled(cached.autoSyncEnabled);
      if (cached.preferredDataMode && cached.items.length > 0) {
        setDataMode(cached.preferredDataMode);
      }
    }
    void (async () => {
      try {
        const res = await fetch('/api/live/snapshot', { credentials: 'include' });
        const data = (await res.json()) as { snapshot?: LiveWorkspaceSnapshot | null };
        if (!cancelled && res.ok && data.snapshot) {
          // An empty database counts as never synced, so what this browser has gets stored now.
          setLastLiveSyncIso(data.snapshot.lastSyncedAtIso);
          applySnapshot(data.snapshot);
        }
      } catch {
        // Offline or database unavailable: keep showing this browser's copy
      }
      if (!cancelled) setLiveStorageHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, applySnapshot]);

  // The last saved strategy comes back on every device the user signs in on
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    void fetch('/api/strategies', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            strategy?: { summary: string; items: StrategyDayRecommendation[] } | null;
          } | null
        ) => {
          if (cancelled || !data?.strategy) return;
          setLiveStrategySummary(data.strategy.summary);
          setLiveStrategyPlan(data.strategy.items);
        }
      )
      .catch(() => {
        // Nothing saved is shown while offline
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Persist live analytics snapshot whenever live state updates
  useEffect(() => {
    if (!liveStorageHydrated) return;
    savePersistedLiveSnapshot(
      {
        lastSyncedAtIso: lastLiveSyncIso,
        preferredDataMode: dataMode,
        autoSyncEnabled,
        autoSyncIntervalMin: 15,
        accounts: liveSyncedAccounts,
        items: liveContentItems,
        comments: liveComments,
        syncLogs: liveSyncLogs,
        followerHistory,
      },
      user?.id
    );
  }, [
    liveStorageHydrated,
    lastLiveSyncIso,
    dataMode,
    autoSyncEnabled,
    liveSyncedAccounts,
    liveContentItems,
    liveComments,
    liveSyncLogs,
    followerHistory,
    user?.id,
  ]);

  const syncLivePlatforms = useCallback(
    async (platforms?: Platform[]) => {
      if (syncInFlightRef.current) {
        return {
          accounts: [] as SocialAccount[],
          items: [] as ContentItem[],
          comments: [] as AudienceComment[],
          logs: [] as SyncLogEntry[],
        };
      }
      syncInFlightRef.current = true;
      const abort = new AbortController();
      syncAbortRef.current = abort;

      try {
        const res = await fetch('/api/live/sync', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(platforms ? { platforms } : {}),
          signal: abort.signal,
        });
        const data = (await res.json()) as {
          syncedPlatforms?: Platform[];
          accounts?: SocialAccount[];
          items?: ContentItem[];
          comments?: AudienceComment[];
          logs?: SyncLogEntry[];
          syncedAtIso?: string;
          snapshot?: LiveWorkspaceSnapshot | null;
          storageError?: string | null;
          diagnostics?: LiveDiagnosticsReport;
          error?: string;
        };
        if (res.status === 401) onSessionEnded();
        if (!res.ok) {
          throw new Error(data.error || 'Live sync failed');
        }

        const fetchedPlatforms = new Set<Platform>(
          data.syncedPlatforms ?? (data.accounts ?? []).map((a) => a.platform)
        );

        if (data.snapshot) {
          applySnapshot(data.snapshot);
        } else if (Array.isArray(data.accounts) && data.accounts.length > 0) {
          setLiveSyncedAccounts((prev) => {
            const kept = prev.filter((a) => !fetchedPlatforms.has(a.platform));
            return [...kept, ...data.accounts!];
          });
          setFollowerHistory((prev) => recordFollowerSnapshots(prev, data.accounts!));
        }

        if (!data.snapshot && Array.isArray(data.items) && fetchedPlatforms.size > 0) {
          setLiveContentItems((prev) => {
            let next = prev;
            for (const plat of fetchedPlatforms) {
              const incomingForPlat = data.items!.filter((i) => i.platform === plat);
              next = mergePlatformContentItems(next, plat, incomingForPlat, 'oauth_refresh');
            }
            return next;
          });
        }

        if (!data.snapshot && Array.isArray(data.comments) && fetchedPlatforms.size > 0) {
          setLiveComments((prev) => {
            const kept = prev.filter((c) => !fetchedPlatforms.has(c.platform));
            return [...kept, ...data.comments!];
          });
        }

        if (!data.snapshot && Array.isArray(data.logs) && data.logs.length > 0) {
          setLiveSyncLogs((prev) => [...data.logs!, ...prev].slice(0, 30));
        }

        if (fetchedPlatforms.size > 0) {
          setLastLiveSyncIso(data.syncedAtIso || new Date().toISOString());
        }

        if (data.diagnostics) {
          setLiveDiagnostics(data.diagnostics);
        }

        return data;
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [applySnapshot, onSessionEnded]
  );

  const refreshLiveDiagnostics = useCallback(
    async (triggerSyncIfStale = true) => {
      try {
        const res = await fetch('/api/live/diagnostics', { credentials: 'include' });
        if (!res.ok) return;
        const report = (await res.json()) as LiveDiagnosticsReport;
        setLiveDiagnostics(report);
        if (
          triggerSyncIfStale &&
          report.platforms.some((p) => p.oauthConnected) &&
          isSnapshotStale(lastLiveSyncIso, 15)
        ) {
          await syncLivePlatforms();
        }
      } catch {
        // Ignore transient diagnostics fetch failures
      }
    },
    [lastLiveSyncIso, syncLivePlatforms]
  );

  useEffect(() => {
    if (!liveStorageHydrated) return;
    void refreshLiveDiagnostics(true);
  }, [liveStorageHydrated, refreshLiveDiagnostics]);

  // Automatic 15-minute background polling & on-focus refresh so Data Live stays up to date
  useEffect(() => {
    if (!autoSyncEnabled) return;
    const hasActiveOAuth = Boolean(
      liveDiagnostics?.platforms.some((p) => p.oauthConnected)
    );
    if (!hasActiveOAuth) return;

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible' && !syncInFlightRef.current) {
        void syncLivePlatforms();
      }
    }, 15 * 60 * 1000);

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        isSnapshotStale(lastLiveSyncIso, 15) &&
        !syncInFlightRef.current
      ) {
        void syncLivePlatforms();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [autoSyncEnabled, liveDiagnostics, lastLiveSyncIso, syncLivePlatforms]);

  const liveAccounts = useMemo(
    () => buildLiveAccounts(liveDiagnostics, liveSyncedAccounts, liveContentItems),
    [liveDiagnostics, liveSyncedAccounts, liveContentItems]
  );

  const liveConnectedCount = useMemo(
    () => liveAccounts.filter((a) => a.status === 'connected').length,
    [liveAccounts]
  );

  const syncFreshness = useMemo(() => {
    void freshnessTick;
    return formatSyncFreshness(lastLiveSyncIso);
  }, [lastLiveSyncIso, freshnessTick]);

  // Strict dataset selection by active tab — zero blending between Demo and Live
  const accounts = dataMode === 'demo' ? demoAccounts : liveAccounts;
  const contentItems = dataMode === 'demo' ? demoContentItems : liveContentItems;
  const syncLogs = dataMode === 'demo' ? demoSyncLogs : liveSyncLogs;
  const analystMessages =
    dataMode === 'demo' ? demoAnalystMessages : liveAnalystMessages;
  const strategySummary =
    dataMode === 'demo' ? demoStrategySummary : liveStrategySummary;
  const strategyPlan =
    dataMode === 'demo' ? demoStrategyPlan : liveStrategyPlan;

  // Active platform filtering — never crashes if 1 or 2 platforms are disconnected
  const connectedPlatforms = useMemo(
    () =>
      new Set(
        accounts.filter((a) => a.status === 'connected').map((a) => a.platform)
      ),
    [accounts]
  );

  const activeContent = useMemo(
    () => contentItems.filter((item) => connectedPlatforms.has(item.platform)),
    [contentItems, connectedPlatforms]
  );

  const activeComments = useMemo(() => {
    const source = dataMode === 'demo' ? DEMO_COMMENTS : liveComments;
    return source.filter((c) => connectedPlatforms.has(c.platform));
  }, [dataMode, liveComments, connectedPlatforms]);

  // Derived Analytics Engine computations
  const kpis = useMemo(
    () =>
      computeDashboardKpis(
        activeContent,
        accounts,
        dataMode === 'live' ? followerHistory : []
      ),
    [activeContent, accounts, dataMode, followerHistory]
  );
  const platformComparison = useMemo(
    () => computePlatformComparison(activeContent, accounts),
    [activeContent, accounts]
  );
  const pillarBreakdown = useMemo(
    () => computePillarBreakdown(activeContent),
    [activeContent]
  );
  const hookRows = useMemo(
    () => computeHookPerformance(activeContent),
    [activeContent]
  );
  const contentDna = useMemo(
    () => computeContentDNA(activeContent),
    [activeContent]
  );
  const underperformers = useMemo(
    () => detectUnderperformingContent(activeContent),
    [activeContent]
  );
  const crossPlatformGroups = useMemo(
    () => computeCrossPlatformGroups(activeContent),
    [activeContent]
  );
  const { clusters: commentClusters, audienceWants } = useMemo(
    () => clusterAudienceComments(activeComments),
    [activeComments]
  );
  const contentGaps = useMemo(
    () => computeContentGaps(activeContent, audienceWants),
    [activeContent, audienceWants]
  );
  const trendSeries = useMemo(
    () => computeViewsTrendSeries(activeContent),
    [activeContent]
  );

  const viewGainSeries = useMemo(
    () => (dataMode === 'live' ? computeViewGainSeries(viewGains) : []),
    [dataMode, viewGains]
  );

  const analystContextPayload: AnalystContextPayload = useMemo(
    () => ({
      totalPublished: activeContent.length,
      connectedPlatforms: Array.from(connectedPlatforms),
      dataMode,
      kpis: {
        totalViews: kpis.totalViews,
        avgEngagementRate: kpis.avgEngagementRate,
        totalFollowerGrowth: kpis.totalFollowerGrowth,
      },
      platformBreakdown: platformComparison.map((p) => ({
        platform: p.platform,
        handle: p.handle,
        postCount: p.postCount,
        totalViews: p.totalViews,
        avgViewsPerPost: p.avgViewsPerPost,
        avgEngagementRate: p.avgEngagementRate,
        avgRetentionRate: p.avgRetentionRate,
        engagementBasisNote: p.engagementBasisNote,
      })),
      hookPerformance: hookRows.map((h) => ({
        hookType: h.hookType,
        avgViews: h.avgViews,
        avgRetention: h.avgRetention,
        avgEngagement: h.avgEngagement,
        sampleSize: h.sampleSize,
      })),
      contentDna: {
        hook: contentDna.hook,
        duration: contentDna.duration,
        tone: contentDna.tone,
        format: contentDna.format,
        mainSubjects: contentDna.mainSubjects,
        cta: contentDna.cta,
        bestTopic: contentDna.bestTopic,
        sampleSize: contentDna.sampleSize,
      },
      audienceWants: audienceWants.map((w) => ({
        rank: w.rank,
        topic: w.topic,
        sharePct: w.sharePct,
        exampleQuestion: w.exampleQuestion,
      })),
      underperformers: underperformers.map((u) => ({
        title: u.content.title,
        platform: u.content.platform,
        actualViews: u.actualViews,
        expectedViews: u.expectedViews,
        variancePct: u.variancePct,
        contributingFactors: u.contributingFactors,
      })),
      topContentSummary: [...activeContent]
        .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
        .slice(0, 12)
        .map((c) => ({
          title: c.title,
          platform: c.platform,
          pillar: c.analysis?.parentPillar ?? 'Uncategorized',
          topic: c.analysis?.topic ?? c.title,
          hookType: c.analysis?.hookType ?? 'Statement',
          views: c.views,
          engagementRate: c.engagementRate,
          retentionRate: c.retentionRate,
          followerChange: c.followerChange,
          duration: c.duration,
        })),
    }),
    [
      activeContent,
      connectedPlatforms,
      dataMode,
      kpis,
      platformComparison,
      hookRows,
      contentDna,
      audienceWants,
      underperformers,
    ]
  );

  function handleChangeDataMode(nextMode: DataMode) {
    if (nextMode === dataMode) return;
    setDataMode(nextMode);
    setSelectedContent(null);
    if (nextMode === 'live') {
      void refreshLiveDiagnostics(true);
    }
  }

  async function handleRunLiveHealthCheck() {
    if (checkingHealth) return;
    setCheckingHealth(true);
    setOauthFeedback(null);
    try {
      const res = await fetch('/api/live/health-check', {
        method: 'POST',
        credentials: 'include',
      });
      const report = (await res.json()) as LiveDiagnosticsReport;
      if (res.ok) {
        setLiveDiagnostics(report);
      }
    } catch (err) {
      setOauthFeedback(
        err instanceof Error ? err.message : 'Unable to run live health check.'
      );
    } finally {
      setCheckingHealth(false);
    }
  }

  async function handleSyncSinglePlatform(platform: Platform) {
    if (syncing || syncingPlatform) return;
    setSyncingPlatform(platform);
    setOauthFeedback(null);
    try {
      const result = await syncLivePlatforms([platform]);
      const platLog = result.logs?.find((l) => l.platform === platform);
      if (platLog?.status === 'error') {
        setOauthFeedback(`${platformLabel(platform)}: ${platLog.message}`);
      } else if (!platLog) {
        setOauthFeedback(
          `${platformLabel(platform)} belum tersinkron: sesi login tidak ditemukan. Silakan hubungkan ulang.`
        );
      } else {
        setOauthFeedback(
          `${platformLabel(platform)} berhasil disinkronkan (${platLog?.itemsSynced ?? 0} konten diperbarui).`
        );
      }
    } catch (err) {
      setOauthFeedback(
        err instanceof Error
          ? err.message
          : `Gagal menyinkronkan ${platformLabel(platform)}.`
      );
    } finally {
      setSyncingPlatform(null);
    }
  }

  function handleImportStudioCsv(params: {
    platform: Platform;
    rawText: string;
    handle?: string;
    followers?: number;
  }) {
    const parsed = parseStudioAnalyticsCsv(params.rawText, {
      platform: params.platform,
      handle: params.handle,
      followers: params.followers,
    });

    const connector = getConnector(params.platform);
    setLiveContentItems((prev) =>
      mergePlatformContentItems(prev, params.platform, parsed.importedItems, 'csv_enrich')
    );

    setLiveSyncedAccounts((prev) => {
      const existing = prev.find((a) => a.platform === params.platform);
      const updatedAccount: SocialAccount = existing
        ? {
            ...existing,
            handle: params.handle?.trim() || existing.handle,
            displayName: params.handle?.trim() || existing.displayName,
            followers:
              typeof params.followers === 'number' && params.followers >= 0
                ? Math.round(params.followers)
                : existing.followers,
            status: 'connected',
            lastSyncAt: parsed.accountPatch.lastSyncAt || existing.lastSyncAt,
          }
        : {
            id: `live_${params.platform}_studio`,
            platform: params.platform,
            handle:
              parsed.accountPatch.handle ||
              (params.platform === 'youtube' ? 'UripTani.Brebes' : '@urip.tani'),
            displayName:
              parsed.accountPatch.displayName ||
              (params.platform === 'youtube' ? 'UripTani.Brebes' : '@urip.tani'),
            avatarUrl: '',
            status: 'connected',
            mode: 'oauth',
            followers:
              typeof params.followers === 'number' && params.followers >= 0
                ? Math.round(params.followers)
                : 0,
            lastSyncAt: parsed.accountPatch.lastSyncAt || 'Studio CSV',
            nextSyncAt: 'Manual / OAuth Sync',
            apiCapabilities: {
              ...connector.getCapabilities(),
              notes: `Populated/enriched via official ${platformLabel(params.platform)} Studio CSV export.`,
            },
          };

      const others = prev.filter((a) => a.platform !== params.platform);
      return [...others, updatedAccount];
    });

    const newLog: SyncLogEntry = {
      id: `csv_imp_${params.platform}_${Date.now()}`,
      platform: params.platform,
      status: 'synced',
      itemsSynced: parsed.importedItems.length,
      message: parsed.summaryMessage,
      syncedAt: parsed.accountPatch.lastSyncAt || 'Just now',
    };
    setLiveSyncLogs((prev) => [newLog, ...prev].slice(0, 30));
    if (typeof params.followers === 'number' && params.followers > 0) {
      const csvFollowers = Math.round(params.followers);
      setFollowerHistory((prev) =>
        recordFollowerSnapshots(prev, [{ platform: params.platform, followers: csvFollowers }])
      );
    }
    setLastLiveSyncIso(new Date().toISOString());
    setDataMode('live');
    setOauthFeedback(parsed.summaryMessage);
  }

  async function handleConnectPlatform(platform: Platform) {
    if (connectingPlatform) return;
    setConnectingPlatform(platform);
    setOauthFeedback(null);

    await launchPlatformOAuthPopup(platform, {
      onSuccess: async (authedPlatform) => {
        setOauthFeedback(
          `${platformLabel(authedPlatform)} OAuth connected! Syncing live channel data...`
        );
        setDataMode('live');
        try {
          const result = await syncLivePlatforms([authedPlatform]);
          const log = result.logs?.find((l) => l.platform === authedPlatform);
          setOauthFeedback(
            log
              ? `${platformLabel(authedPlatform)}: ${log.message}`
              : `${platformLabel(authedPlatform)} sudah login, tapi datanya belum terambil. Klik "Sync Data".`
          );
        } catch (err) {
          setOauthFeedback(
            err instanceof Error ? err.message : 'Connected, but initial live sync failed.'
          );
        }
      },
      onError: (msg) => {
        setOauthFeedback(`${platformLabel(platform)} OAuth: ${msg}`);
      },
      onDone: () => {
        setConnectingPlatform(null);
      },
    });
  }

  async function handleConnectYouTubeWithGoogle() {
    if (connectingGoogleYouTube) return;
    setConnectingGoogleYouTube(true);
    setOauthFeedback(null);
    try {
      const { user, accessToken } = await connectYouTubeViaGoogleSignIn();
      const res = await fetch('/api/oauth/youtube/google-token', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to register Google Sign-In YouTube session.');
      }

      setDataMode('live');
      const syncResult = await syncLivePlatforms(['youtube']);
      const ytLog = syncResult.logs?.find((l) => l.platform === 'youtube');
      if (ytLog?.status === 'error') {
        setOauthFeedback(
          `Signed in as ${user.email ?? 'Google User'}, but YouTube API returned an error: ${ytLog.message}`
        );
      } else {
        setOauthFeedback(
          `YouTube connected via Google Sign-In (${user.email ?? 'Google User'}) — synced ${syncResult.items?.length ?? 0} videos.`
        );
      }
    } catch (err) {
      const formatted = formatFirebaseAuthError(err);
      setOauthFeedback(`Google Sign-In (YouTube): ${formatted.message}`);
    } finally {
      setConnectingGoogleYouTube(false);
    }
  }

  async function handleDisconnectLivePlatform(platform: Platform) {
    setOauthFeedback(null);
    try {
      const res = await fetch(`/api/oauth/${platform}/disconnect`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) throw new Error(`${platformLabel(platform)} belum bisa diputus. Coba lagi.`);
      setOauthFeedback(
        `${platformLabel(platform)} diputus. Data yang sudah masuk tetap tersimpan, hanya tidak diperbarui lagi.`
      );
      await refreshLiveDiagnostics(false);
    } catch (err) {
      setOauthFeedback(
        err instanceof Error ? err.message : `Failed to disconnect ${platformLabel(platform)}.`
      );
    }
  }

  async function handleSyncNow() {
    if (syncing) return;
    setSyncing(true);
    try {
      if (dataMode === 'live') {
        const result = await syncLivePlatforms();
        const failed = (result.logs ?? []).filter((l) => l.status === 'error');
        if (failed.length > 0) {
          setOauthFeedback(
            failed.map((l) => `${platformLabel(l.platform)}: ${l.message}`).join(' · ')
          );
        } else if ('storageError' in result && result.storageError) {
          setOauthFeedback(result.storageError);
        } else if ((result.accounts?.length ?? 0) === 0) {
          setOauthFeedback(
            liveContentItems.length > 0
              ? 'Sesi login sudah berakhir, jadi data belum diperbarui. Hubungkan ulang akunnya di panel atas.'
              : 'Belum ada sesi OAuth aktif. Hubungkan TikTok, Instagram, Threads, atau YouTube di panel atas.'
          );
        } else {
          setOauthFeedback(
            `Live sync selesai: ${result.items?.length ?? 0} konten dan ${result.comments?.length ?? 0} komentar diperbarui.`
          );
        }
        return;
      }

      const platforms = demoAccounts
        .filter((a) => a.status === 'connected')
        .map((a) => a.platform);
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platforms }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Sync failed');
      }

      setDemoAccounts((prev) =>
        prev.map((acc) => {
          const match = (data.results ?? []).find(
            (r: { platform: Platform }) => r.platform === acc.platform
          );
          if (!match) return acc;
          return {
            ...acc,
            lastSyncAt: match.syncedAt,
            nextSyncAt: match.nextSyncAt,
          };
        })
      );

      const newLogs: SyncLogEntry[] = (data.results ?? []).map(
        (
          r: { platform: Platform; status: 'synced'; message: string; syncedAt: string },
          idx: number
        ) => ({
          id: `sync_${Date.now()}_${idx}`,
          platform: r.platform,
          status: r.status,
          itemsSynced: demoContentItems.filter((c) => c.platform === r.platform).length,
          message: r.message,
          syncedAt: r.syncedAt,
        })
      );
      setDemoSyncLogs((prev) => [...newLogs, ...prev].slice(0, 20));
    } catch (err) {
      if (dataMode === 'live') {
        setOauthFeedback(err instanceof Error ? err.message : 'Sync gagal. Coba lagi.');
      }
      const targetSetter = dataMode === 'live' ? setLiveSyncLogs : setDemoSyncLogs;
      targetSetter((prev) => [
        {
          id: `sync_err_${Date.now()}`,
          platform: 'tiktok',
          status: 'error',
          itemsSynced: 0,
          message: err instanceof Error ? err.message : 'Sync failed',
          syncedAt: new Date().toLocaleTimeString('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
        ...prev,
      ]);
    } finally {
      setSyncing(false);
    }
  }

  function handleToggleDemoConnection(platform: Platform) {
    setDemoAccounts((prev) =>
      prev.map((acc) =>
        acc.platform === platform
          ? {
              ...acc,
              status: acc.status === 'connected' ? 'disconnected' : 'connected',
            }
          : acc
      )
    );
  }

  function handleUpdateContentAnalysis(
    itemId: string,
    patch: Partial<ContentItem>
  ) {
    const setter = dataMode === 'live' ? setLiveContentItems : setDemoContentItems;
    setter((prev) =>
      prev.map((c) => (c.id === itemId ? { ...c, ...patch } : c))
    );
    setSelectedContent((prev) =>
      prev && prev.id === itemId ? { ...prev, ...patch } : prev
    );
  }

  function handleAddAnalystMessage(msg: AnalystMessage) {
    if (dataMode === 'live') {
      setLiveAnalystMessages((prev) => [...prev, msg]);
    } else {
      setDemoAnalystMessages((prev) => [...prev, msg]);
    }
  }

  async function handleSaveStrategyToCloud(
    summary: string,
    items: StrategyDayRecommendation[]
  ) {
    const res = await fetch('/api/strategies', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ summary, items }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(data?.error || 'Strategi belum bisa disimpan. Coba lagi.');
    }
  }

  function handleSignOut() {
    // A sync answer renews the session cookie, so one still running would sign back in.
    syncAbortRef.current?.abort();
    onSignOut();
  }

  const t = COPY[lang];
  const routeMeta = t.titles[activeRoute];

  const liveDiagnosticsNode = (
    <LiveDiagnosticsPanel
      lang={lang}
      diagnostics={liveDiagnostics}
      checkingHealth={checkingHealth}
      syncingPlatform={syncingPlatform}
      connectingPlatform={connectingPlatform}
      connectingGoogleYouTube={connectingGoogleYouTube}
      oauthFeedback={oauthFeedback}
      lastSyncedLabel={syncFreshness.label}
      autoSyncEnabled={autoSyncEnabled}
      onToggleAutoSync={() => setAutoSyncEnabled((v) => !v)}
      onRunHealthCheck={() => void handleRunLiveHealthCheck()}
      onSyncPlatform={(plat) => void handleSyncSinglePlatform(plat)}
      onConnectPlatform={(plat) => void handleConnectPlatform(plat)}
      onConnectYouTubeWithGoogle={() => void handleConnectYouTubeWithGoogle()}
      onDisconnectPlatform={(plat) => void handleDisconnectLivePlatform(plat)}
      onOpenGuide={() => setActiveRoute('connections-accounts')}
    />
  );

  const subTabs: Array<{ id: NavRoute; label: string }> = activeRoute.startsWith('analytics-')
    ? [
        { id: 'analytics-cross-platform', label: t.subTabs.channelsAll },
        { id: 'analytics-tiktok', label: 'TikTok' },
        { id: 'analytics-instagram', label: 'Instagram' },
        { id: 'analytics-youtube', label: 'YouTube' },
        { id: 'analytics-threads', label: 'Threads' },
      ]
    : activeRoute.startsWith('content-')
      ? [
          { id: 'content-all', label: t.subTabs.contentAll },
          { id: 'content-top', label: t.subTabs.contentTop },
          { id: 'content-underperforming', label: t.subTabs.contentDrop },
          { id: 'content-dna', label: t.subTabs.contentDna },
          { id: 'content-hooks', label: t.subTabs.contentHooks },
        ]
      : activeRoute.startsWith('audience-')
        ? [
            { id: 'audience-comments', label: t.subTabs.audienceComments },
            { id: 'audience-topics', label: t.subTabs.audienceTopics },
            { id: 'audience-questions', label: t.subTabs.audienceQuestions },
          ]
        : activeRoute.startsWith('ai-')
          ? [
              { id: 'ai-analyst', label: t.subTabs.aiAnalyst },
              { id: 'ai-insights', label: t.subTabs.aiInsights },
              { id: 'ai-gaps', label: t.subTabs.aiGaps },
              { id: 'ai-strategy', label: t.subTabs.aiStrategy },
            ]
          : [];

  return (
    <div className="min-h-screen flex bg-[#F3F5F8] text-[#0F172A] overflow-x-clip">
      <Sidebar
        lang={lang}
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        user={user}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1 text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-[10.5px] font-medium text-slate-500 flex items-center gap-1.5 truncate">
                <span>{routeMeta.section}</span>
                <span className="text-slate-300">/</span>
                <span className="text-slate-700">{routeMeta.title}</span>
              </div>
              <h1 className="text-[17px] leading-tight font-bold font-display text-[#0F172A] tracking-tight truncate">
                {routeMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Language Toggle (ID / EN) */}
            <div
              role="group"
              aria-label="Language switch"
              className="inline-flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/80"
            >
              <button
                type="button"
                onClick={() => handleChangeLang('id')}
                className={`px-2 py-1 text-[11px] font-bold rounded-lg transition-all ${
                  lang === 'id'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => handleChangeLang('en')}
                className={`px-2 py-1 text-[11px] font-bold rounded-lg transition-all ${
                  lang === 'en'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                EN
              </button>
            </div>

            <span
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                syncFreshness.isStale
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              <Clock className="w-3 h-3" />
              <span>{syncFreshness.label}</span>
            </span>

            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSyncNow()}
              className="px-3.5 py-1.5 bg-[#090E1A] text-white text-xs font-semibold rounded-xl hover:bg-emerald-500 hover:text-[#090E1A] disabled:opacity-50 transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? t.header.syncing : t.header.syncNow}</span>
            </button>
          </div>
        </header>

        {/* Main Workspace Content */}
        <main className="flex-1 px-4 sm:px-6 py-5 max-w-[1400px] w-full mx-auto space-y-5">
          {subTabs.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200/80 p-1.5 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] w-fit max-w-full">
              {subTabs.map((tab) => {
                const active = activeRoute === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveRoute(tab.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                      active
                        ? 'bg-[#090E1A] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {activeRoute === 'overview' && (
            <OverviewView
              lang={lang}
              dataMode={dataMode}
              liveDiagnosticsSlot={liveDiagnosticsNode}
              items={activeContent}
              kpis={kpis}
              trendSeries={trendSeries}
              viewGainSeries={viewGainSeries}
              platformComparison={platformComparison}
              pillarBreakdown={pillarBreakdown}
              hookRows={hookRows}
              contentDna={contentDna}
              audienceWants={audienceWants}
              onSelectContent={setSelectedContent}
              onNavigate={setActiveRoute}
            />
          )}

          {activeRoute === 'analytics-cross-platform' && (
            <CrossPlatformView
              lang={lang}
              groups={crossPlatformGroups}
              comparison={platformComparison}
              onSelectContent={setSelectedContent}
            />
          )}

          {activeRoute === 'analytics-tiktok' && (
            <PlatformDetailView
              lang={lang}
              platform="tiktok"
              account={accounts.find((a) => a.platform === 'tiktok')}
              items={activeContent}
              onSelectContent={setSelectedContent}
              onGoConnections={() => setActiveRoute('connections-accounts')}
            />
          )}

          {activeRoute === 'analytics-instagram' && (
            <PlatformDetailView
              lang={lang}
              platform="instagram"
              account={accounts.find((a) => a.platform === 'instagram')}
              items={activeContent}
              onSelectContent={setSelectedContent}
              onGoConnections={() => setActiveRoute('connections-accounts')}
            />
          )}

          {activeRoute === 'analytics-threads' && (
            <PlatformDetailView
              lang={lang}
              platform="threads"
              account={accounts.find((a) => a.platform === 'threads')}
              items={activeContent}
              onSelectContent={setSelectedContent}
              onGoConnections={() => setActiveRoute('connections-accounts')}
            />
          )}

          {activeRoute === 'analytics-youtube' && (
            <PlatformDetailView
              lang={lang}
              platform="youtube"
              account={accounts.find((a) => a.platform === 'youtube')}
              items={activeContent}
              onSelectContent={setSelectedContent}
              onGoConnections={() => setActiveRoute('connections-accounts')}
            />
          )}

          {activeRoute === 'content-all' && (
            <ContentListView
              mode="all"
              dataMode={dataMode}
              items={activeContent}
              onSelectContent={setSelectedContent}
            />
          )}

          {activeRoute === 'content-top' && (
            <ContentListView
              mode="top"
              dataMode={dataMode}
              items={activeContent}
              onSelectContent={setSelectedContent}
            />
          )}

          {activeRoute === 'content-underperforming' && (
            <UnderperformingView
              underperformers={underperformers}
              onSelectContent={setSelectedContent}
            />
          )}

          {activeRoute === 'content-dna' && <ContentDNAView dna={contentDna} />}

          {activeRoute === 'content-hooks' && (
            <HookIntelligenceView hooks={hookRows} />
          )}

          {activeRoute === 'audience-comments' && (
            <CommentsFeedView comments={activeComments} />
          )}

          {activeRoute === 'audience-topics' && (
            <AudienceTopicsView clusters={commentClusters} />
          )}

          {activeRoute === 'audience-questions' && (
            <AudienceQuestionsView
              audienceWants={audienceWants}
              onOpenStrategy={() => setActiveRoute('ai-strategy')}
            />
          )}

          {activeRoute === 'ai-analyst' && (
            <AiAnalystView
              messages={analystMessages}
              contextPayload={analystContextPayload}
              onAddMessage={handleAddAnalystMessage}
            />
          )}

          {activeRoute === 'ai-insights' && (
            <InsightsView
              hooks={hookRows}
              dna={contentDna}
              platforms={platformComparison}
              underperformers={underperformers}
              totalVideos={activeContent.length}
            />
          )}

          {activeRoute === 'ai-gaps' && <ContentGapsView gaps={contentGaps} />}

          {activeRoute === 'ai-strategy' && (
            <StrategyGeneratorView
              strategy={strategyPlan}
              strategySummary={strategySummary}
              contextPayload={analystContextPayload}
              onUpdateStrategy={(summary, recs) => {
                if (dataMode === 'live') {
                  setLiveStrategySummary(summary);
                  setLiveStrategyPlan(recs);
                } else {
                  setDemoStrategySummary(summary);
                  setDemoStrategyPlan(recs);
                }
              }}
              onSaveToCloud={handleSaveStrategyToCloud}
              canSaveToCloud={Boolean(user)}
            />
          )}

          {activeRoute === 'connections-accounts' && (
            <SocialAccountsView
              dataMode={dataMode}
              accounts={accounts}
              syncLogs={syncLogs}
              syncing={syncing}
              syncingPlatform={syncingPlatform}
              diagnostics={liveDiagnostics}
              checkingHealth={checkingHealth}
              connectingPlatform={connectingPlatform}
              connectingGoogleYouTube={connectingGoogleYouTube}
              oauthFeedback={oauthFeedback}
              lastSyncedLabel={syncFreshness.label}
              autoSyncEnabled={autoSyncEnabled}
              onToggleAutoSync={() => setAutoSyncEnabled((v) => !v)}
              onSyncNow={() => void handleSyncNow()}
              onSyncPlatform={(plat) => void handleSyncSinglePlatform(plat)}
              onImportStudioCsv={CSV_IMPORT_ENABLED ? handleImportStudioCsv : undefined}
              onToggleDemoConnection={handleToggleDemoConnection}
              onRunHealthCheck={() => void handleRunLiveHealthCheck()}
              onConnectPlatform={(plat) => void handleConnectPlatform(plat)}
              onConnectYouTubeWithGoogle={() => void handleConnectYouTubeWithGoogle()}
              onDisconnectPlatform={(plat) => void handleDisconnectLivePlatform(plat)}
              onChangeDataMode={handleChangeDataMode}
            />
          )}

          {activeRoute === 'settings' && (
            <SettingsView
              dataMode={dataMode}
              userEmail={user?.email ?? null}
              onChangeDataMode={handleChangeDataMode}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>

      <ContentDetailModal
        item={selectedContent}
        comments={activeComments}
        onClose={() => setSelectedContent(null)}
        onUpdateAnalysis={handleUpdateContentAnalysis}
      />
    </div>
  );
}

const LOGIN_ERRORS: Record<string, string> = {
  cancelled: 'Login dibatalkan.',
  failed: 'Login belum berhasil. Coba lagi.',
  unavailable: 'Login Google belum disiapkan di server.',
};

type SessionState =
  | { status: 'loading' }
  | { status: 'signed-out'; message: string | null }
  | { status: 'open'; user: SessionUser | null };

export default function App() {
  const [session, setSession] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    const url = new URL(window.location.href);
    const loginResult = url.searchParams.get('login');
    if (loginResult) {
      url.searchParams.delete('login');
      window.history.replaceState(null, '', url);
    }
    const message = loginResult ? (LOGIN_ERRORS[loginResult] ?? null) : null;

    void fetch('/api/oauth/google/session', { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { loginRequired: boolean; user: SessionUser | null };
        setSession(
          data.user || !data.loginRequired
            ? { status: 'open', user: data.user }
            : { status: 'signed-out', message }
        );
      })
      .catch(() =>
        setSession({
          status: 'signed-out',
          message: 'Server belum bisa dihubungi. Muat ulang halaman ini.',
        })
      );
  }, []);

  const handleSessionEnded = useCallback(() => {
    setSession({ status: 'signed-out', message: 'Sesi berakhir. Masuk lagi untuk lanjut.' });
  }, []);

  const handleSignOut = useCallback(async () => {
    const res = await fetch('/api/oauth/google/session', {
      method: 'DELETE',
      credentials: 'include',
    }).catch(() => null);
    if (res?.ok) setSession({ status: 'signed-out', message: null });
  }, []);

  if (session.status === 'loading') {
    return <div className="min-h-screen bg-[#F3F5F8]" aria-busy="true" />;
  }
  if (session.status === 'signed-out') {
    return <LoginScreen message={session.message} />;
  }
  return (
    <ErrorBoundary>
      <UripTaniWorkspace
        user={session.user}
        onSessionEnded={handleSessionEnded}
        onSignOut={() => void handleSignOut()}
      />
    </ErrorBoundary>
  );
}
