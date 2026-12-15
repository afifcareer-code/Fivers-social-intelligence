'use client';

import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Menu, RefreshCw } from 'lucide-react';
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
import {
  auth,
  connectYouTubeViaGoogleSignIn,
  db,
  FIREBASE_PROJECT_ID,
  formatFirebaseAuthError,
  type FormattedAuthError,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import type { AnalystContextPayload } from './server/geminiService';
import type {
  AnalystMessage,
  AudienceComment,
  ContentItem,
  DataMode,
  LiveDiagnosticsReport,
  Platform,
  SocialAccount,
  StrategyDayRecommendation,
  SyncLogEntry,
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
  computeViewsTrendSeries,
  detectUnderperformingContent,
} from './utils/analyticsEngine';
import { platformLabel } from './utils/formatters';
import { launchPlatformOAuthPopup } from './utils/oauthPopup';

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
    body: 'Mode Data Live aktif. Hubungkan akun TikTok, Instagram, atau YouTube via OAuth lalu sinkronkan agar AI Analyst menganalisis performa nyatamu.',
    evidenceCount: 0,
    timestamp: 'Now',
  },
];

const ALL_PLATFORMS: Platform[] = ['tiktok', 'instagram', 'youtube'];

function buildLivePlaceholderAccounts(
  diagnostics: LiveDiagnosticsReport | null,
  syncedAccounts: SocialAccount[]
): SocialAccount[] {
  return ALL_PLATFORMS.map((platform) => {
    const synced = syncedAccounts.find((a) => a.platform === platform);
    const diag = diagnostics?.platforms.find((d) => d.platform === platform);
    if (synced && diag?.oauthConnected) {
      return synced;
    }
    const connector = getConnector(platform);
    const isOAuthReady = Boolean(diag?.oauthConnected);
    return {
      id: `live_acc_${platform}`,
      platform,
      handle: diag?.connectedHandle ?? diag?.expectedHandle ?? (platform === 'youtube' ? 'UripTani.Brebes' : '@urip.tani'),
      displayName: diag?.connectedHandle ?? (platform === 'youtube' ? 'UripTani.Brebes' : '@urip.tani'),
      avatarUrl: '',
      status: isOAuthReady ? 'connected' : 'disconnected',
      mode: 'oauth',
      followers: 0,
      lastSyncAt: isOAuthReady ? 'Pending initial sync' : 'Not authenticated',
      nextSyncAt: isOAuthReady ? 'Ready to sync' : 'Connect OAuth to enable',
      apiCapabilities: connector.getCapabilities(),
    };
  });
}

function UripTaniWorkspace() {
  const [activeRoute, setActiveRoute] = useState<NavRoute>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dataMode, setDataMode] = useState<DataMode>('demo');
  const [syncing, setSyncing] = useState(false);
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

  // Isolated Live Mode State
  const [liveDiagnostics, setLiveDiagnostics] = useState<LiveDiagnosticsReport | null>(null);
  const [liveSyncedAccounts, setLiveSyncedAccounts] = useState<SocialAccount[]>([]);
  const [liveContentItems, setLiveContentItems] = useState<ContentItem[]>([]);
  const [liveComments, setLiveComments] = useState<AudienceComment[]>([]);
  const [liveSyncLogs, setLiveSyncLogs] = useState<SyncLogEntry[]>([]);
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

  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorDetail, setAuthErrorDetail] = useState<FormattedAuthError | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const syncLivePlatforms = useCallback(async (platforms?: Platform[]) => {
    const res = await fetch('/api/live/sync', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(platforms ? { platforms } : {}),
    });
    const data = (await res.json()) as {
      accounts?: SocialAccount[];
      items?: ContentItem[];
      comments?: AudienceComment[];
      logs?: SyncLogEntry[];
      diagnostics?: LiveDiagnosticsReport;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Live sync failed');
    }
    if (Array.isArray(data.accounts)) setLiveSyncedAccounts(data.accounts);
    if (Array.isArray(data.items)) setLiveContentItems(data.items);
    if (Array.isArray(data.comments)) setLiveComments(data.comments);
    if (Array.isArray(data.logs) && data.logs.length > 0) {
      setLiveSyncLogs((prev) => [...data.logs!, ...prev].slice(0, 20));
    }
    if (data.diagnostics) {
      setLiveDiagnostics(data.diagnostics);
    }
    return data;
  }, []);

  const refreshLiveDiagnostics = useCallback(async () => {
    try {
      const res = await fetch('/api/live/diagnostics', { credentials: 'include' });
      if (!res.ok) return;
      const report = (await res.json()) as LiveDiagnosticsReport;
      setLiveDiagnostics(report);
      if (report.platforms.some((p) => p.oauthConnected)) {
        await syncLivePlatforms();
      }
    } catch {
      // Ignore transient diagnostics fetch failures
    }
  }, [syncLivePlatforms]);

  useEffect(() => {
    void refreshLiveDiagnostics();
  }, [refreshLiveDiagnostics]);

  const ensuredWorkspaceUidRef = useRef<string | null>(null);

  const ensureUserWorkspaceDoc = useCallback(async (user: User) => {
    if (!user.emailVerified || !user.email) return;
    if (ensuredWorkspaceUidRef.current === user.uid) return;

    const userPath = `users/${user.uid}`;
    const userRef = doc(db, 'users', user.uid);
    const nextDisplayName =
      (user.displayName || 'UripTani Owner').trim().slice(0, 120) || 'UripTani Owner';
    const nextEmail = user.email.trim().slice(0, 200);

    let snap;
    try {
      snap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }

    if (!snap.exists()) {
      try {
        await setDoc(userRef, {
          uid: user.uid,
          displayName: nextDisplayName,
          email: nextEmail,
          activeDataMode: 'demo',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, userPath);
      }
    } else {
      const existingData = snap.data();
      if (
        existingData.displayName !== nextDisplayName ||
        existingData.email !== nextEmail
      ) {
        try {
          await updateDoc(userRef, {
            displayName: nextDisplayName,
            email: nextEmail,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, userPath);
        }
      }
    }

    ensuredWorkspaceUidRef.current = user.uid;
  }, []);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthReady(true);

      if (!user) {
        ensuredWorkspaceUidRef.current = null;
        return;
      }

      if (user.emailVerified && user.email) {
        try {
          await ensureUserWorkspaceDoc(user);

          const strategiesPath = `users/${user.uid}/strategies`;
          try {
            const stratQuery = query(
              collection(db, 'users', user.uid, 'strategies'),
              where('userId', '==', user.uid),
              limit(10)
            );
            const stratSnap = await getDocs(stratQuery);
            if (!stratSnap.empty) {
              const sortedDocs = [...stratSnap.docs].sort((a, b) => {
                const aMs = a.data().createdAt?.toMillis?.() ?? 0;
                const bMs = b.data().createdAt?.toMillis?.() ?? 0;
                return bMs - aMs;
              });
              const latest = sortedDocs[0].data();
              if (Array.isArray(latest.items) && latest.items.length > 0) {
                setDemoStrategySummary(String(latest.summary || ''));
                setDemoStrategyPlan(latest.items as StrategyDayRecommendation[]);
              }
            }
          } catch (error) {
            handleFirestoreError(error, OperationType.LIST, strategiesPath);
          }
        } catch (error) {
          setAuthError(
            error instanceof Error
              ? 'Cloud workspace sync paused due to Firestore permissions.'
              : 'Cloud workspace sync failed.'
          );
        }
      }
    });
    return unsub;
  }, [ensureUserWorkspaceDoc]);

  const liveAccounts = useMemo(
    () => buildLivePlaceholderAccounts(liveDiagnostics, liveSyncedAccounts),
    [liveDiagnostics, liveSyncedAccounts]
  );

  const liveConnectedCount = useMemo(
    () => liveDiagnostics?.platforms.filter((p) => p.oauthConnected).length ?? 0,
    [liveDiagnostics]
  );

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
    () => computeDashboardKpis(activeContent, accounts),
    [activeContent, accounts]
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
      void refreshLiveDiagnostics();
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
          await syncLivePlatforms([authedPlatform]);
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
      await fetch(`/api/oauth/${platform}/disconnect`, {
        method: 'POST',
        credentials: 'include',
      });
      setLiveSyncedAccounts((prev) => prev.filter((a) => a.platform !== platform));
      setLiveContentItems((prev) => prev.filter((c) => c.platform !== platform));
      setLiveComments((prev) => prev.filter((c) => c.platform !== platform));
      setOauthFeedback(`${platformLabel(platform)} live OAuth session disconnected.`);
      await refreshLiveDiagnostics();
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
        if ((result.accounts?.length ?? 0) === 0) {
          setOauthFeedback(
            'No live OAuth accounts connected yet. Connect TikTok, Instagram, or YouTube in Live Diagnostics to fetch real metrics.'
          );
        } else {
          setOauthFeedback(
            `Live sync complete: ${result.items?.length ?? 0} posts and ${result.comments?.length ?? 0} comments fetched.`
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

      if (authReady && authUser?.emailVerified && authUser.email) {
        await ensureUserWorkspaceDoc(authUser);
        const syncLogsPath = `users/${authUser.uid}/syncLogs`;
        for (const log of newLogs.slice(0, 3)) {
          try {
            await addDoc(collection(db, 'users', authUser.uid, 'syncLogs'), {
              userId: authUser.uid,
              platform: log.platform,
              status: log.status,
              itemsSynced: Math.max(0, Math.trunc(log.itemsSynced)),
              message: (log.message || 'Synced').slice(0, 500),
              createdAt: serverTimestamp(),
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, syncLogsPath);
          }
        }
      }
    } catch (err) {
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
    if (authReady && authUser?.emailVerified && authUser.email && !msg.isError) {
      const messagesPath = `users/${authUser.uid}/analystMessages`;
      void ensureUserWorkspaceDoc(authUser)
        .then(() =>
          addDoc(collection(db, 'users', authUser.uid, 'analystMessages'), {
            userId: authUser.uid,
            role: msg.role,
            body: (msg.body || 'Empty').slice(0, 6000),
            ...(msg.evidenceCount !== undefined
              ? { evidenceCount: Math.max(0, Math.trunc(msg.evidenceCount)) }
              : {}),
            createdAt: serverTimestamp(),
          })
        )
        .catch((err) =>
          handleFirestoreError(err, OperationType.CREATE, messagesPath)
        );
    }
  }

  async function handleSaveStrategyToCloud(
    summary: string,
    items: StrategyDayRecommendation[]
  ) {
    if (!authUser || !authUser.emailVerified || !authUser.email) {
      throw new Error('Please sign in with Google first to save strategies to cloud.');
    }
    const boundedItems = items.slice(0, 7);
    if (boundedItems.length === 0) {
      throw new Error('Cannot save an empty strategy plan.');
    }
    try {
      await ensureUserWorkspaceDoc(authUser);
      await addDoc(collection(db, 'users', authUser.uid, 'strategies'), {
        userId: authUser.uid,
        title: `7-Day UripTani Plan (${new Date().toLocaleDateString('en-GB')})`.slice(0, 160),
        horizon: 'Next 7 Days',
        summary: (summary.trim() || '7-Day UripTani Strategy').slice(0, 2000),
        items: boundedItems,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `users/${authUser.uid}/strategies`
      );
    }
  }

  async function handleSignIn() {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError(null);
    setAuthErrorDetail(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const formatted = formatFirebaseAuthError(err);
      setAuthError(formatted.message);
      setAuthErrorDetail(formatted);
    } finally {
      setSigningIn(false);
    }
  }

  const routeMeta = ROUTE_TITLES[activeRoute];

  const liveDiagnosticsNode =
    dataMode === 'live' ? (
      <LiveDiagnosticsPanel
        diagnostics={liveDiagnostics}
        checkingHealth={checkingHealth}
        connectingPlatform={connectingPlatform}
        connectingGoogleYouTube={connectingGoogleYouTube}
        oauthFeedback={oauthFeedback}
        onRunHealthCheck={() => void handleRunLiveHealthCheck()}
        onConnectPlatform={(plat) => void handleConnectPlatform(plat)}
        onConnectYouTubeWithGoogle={() => void handleConnectYouTubeWithGoogle()}
        onDisconnectPlatform={(plat) => void handleDisconnectLivePlatform(plat)}
        onSwitchToDemo={() => handleChangeDataMode('demo')}
        onOpenGuide={() => setActiveRoute('connections-accounts')}
      />
    ) : null;

  return (
    <div className="min-h-screen flex bg-[#F5F0E8] text-[#0F2419] overflow-x-clip">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        authUser={authUser}
        signingIn={signingIn}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void signOutUser()}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Workspace Bar */}
        <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-xs border-b border-[#0F2419]/10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1 text-[#0F2419] hover:bg-[#0F2419]/5 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-xs text-[#4A5D52] truncate">
                {routeMeta.section} / {routeMeta.title}
              </div>
              <h1 className="text-lg font-bold font-display text-[#0F2419] truncate">
                {routeMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
            <div
              role="tablist"
              aria-label="Workspace data mode"
              className="inline-flex items-center bg-[#EDE5D8] p-1 rounded-lg border border-[#0F2419]/10 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={dataMode === 'demo'}
                data-testid="tab-data-demo"
                onClick={() => handleChangeDataMode('demo')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  dataMode === 'demo'
                    ? 'bg-[#0F2419] text-white'
                    : 'text-[#4A5D52] hover:text-[#0F2419]'
                }`}
              >
                Data Demo
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={dataMode === 'live'}
                data-testid="tab-data-live"
                onClick={() => handleChangeDataMode('live')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                  dataMode === 'live'
                    ? 'bg-[#2D6A4F] text-white'
                    : 'text-[#4A5D52] hover:text-[#0F2419]'
                }`}
              >
                <span>Data Live ({liveConnectedCount}/3)</span>
              </button>
            </div>

            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSyncNow()}
              className="px-3.5 py-2 bg-[#2D6A4F] text-white text-xs font-semibold rounded-lg hover:bg-[#0F2419] disabled:opacity-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
            </button>
          </div>
        </header>

        {authError && (
          <div
            role="alert"
            className="mx-4 sm:mx-6 mt-4 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-lg px-3.5 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 max-w-full overflow-hidden"
          >
            <div className="space-y-1 min-w-0 flex-1 break-words">
              <div className="font-semibold">Google Sign-In belum berhasil</div>
              <div className="break-words">{authError}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
              {authErrorDetail?.unauthorizedHostname && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== 'undefined' && navigator.clipboard) {
                        void navigator.clipboard.writeText(
                          authErrorDetail.unauthorizedHostname!
                        );
                        setCopiedDomain(true);
                        window.setTimeout(() => setCopiedDomain(false), 1800);
                      }
                    }}
                    className="px-2.5 py-1 bg-white border border-[#FECACA] rounded font-mono-num text-[11px] font-medium text-[#991B1B] hover:bg-[#FEE2E2] max-w-full truncate"
                  >
                    {copiedDomain
                      ? 'Domain disalin'
                      : `Copy: ${authErrorDetail.unauthorizedHostname}`}
                  </button>
                  <a
                    href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 bg-[#991B1B] text-white rounded text-[11px] font-medium hover:bg-[#7F1D1D] max-w-full"
                  >
                    Buka Firebase Authorized Domains
                  </a>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setAuthErrorDetail(null);
                }}
                className="px-2.5 py-1 border border-[#FECACA] rounded text-[11px] font-medium hover:bg-[#FEE2E2]"
              >
                Tutup
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace Content */}
        <main className="flex-1 px-4 sm:px-6 py-6 max-w-[1400px] w-full mx-auto">
          {activeRoute === 'overview' && (
            <OverviewView
              dataMode={dataMode}
              liveDiagnosticsSlot={liveDiagnosticsNode}
              items={activeContent}
              kpis={kpis}
              trendSeries={trendSeries}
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
              groups={crossPlatformGroups}
              comparison={platformComparison}
              onSelectContent={setSelectedContent}
            />
          )}

          {activeRoute === 'analytics-tiktok' && (
            <PlatformDetailView
              platform="tiktok"
              account={accounts.find((a) => a.platform === 'tiktok')}
              items={activeContent}
              onSelectContent={setSelectedContent}
              onGoConnections={() => setActiveRoute('connections-accounts')}
            />
          )}

          {activeRoute === 'analytics-instagram' && (
            <PlatformDetailView
              platform="instagram"
              account={accounts.find((a) => a.platform === 'instagram')}
              items={activeContent}
              onSelectContent={setSelectedContent}
              onGoConnections={() => setActiveRoute('connections-accounts')}
            />
          )}

          {activeRoute === 'analytics-youtube' && (
            <PlatformDetailView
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
              items={activeContent}
              onSelectContent={setSelectedContent}
            />
          )}

          {activeRoute === 'content-top' && (
            <ContentListView
              mode="top"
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
              canSaveToCloud={Boolean(authUser?.emailVerified)}
            />
          )}

          {activeRoute === 'connections-accounts' && (
            <SocialAccountsView
              dataMode={dataMode}
              accounts={accounts}
              syncLogs={syncLogs}
              syncing={syncing}
              diagnostics={liveDiagnostics}
              checkingHealth={checkingHealth}
              connectingPlatform={connectingPlatform}
              connectingGoogleYouTube={connectingGoogleYouTube}
              oauthFeedback={oauthFeedback}
              onSyncNow={() => void handleSyncNow()}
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
              isSignedIn={Boolean(authUser)}
              signingIn={signingIn}
              userEmail={authUser?.email ?? null}
              onChangeDataMode={handleChangeDataMode}
              onSignIn={() => void handleSignIn()}
              onSignOut={() => void signOutUser()}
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

export default function App() {
  return (
    <ErrorBoundary>
      <UripTaniWorkspace />
    </ErrorBoundary>
  );
}
