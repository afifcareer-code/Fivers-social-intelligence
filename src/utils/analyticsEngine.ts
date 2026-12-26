import type {
  AudienceComment,
  AudienceWantItem,
  CommentThemeCluster,
  ContentDNASummary,
  ContentGapItem,
  ContentItem,
  ContentSortField,
  CrossPlatformGroup,
  DailyTrendPoint,
  EngagementFormula,
  FollowerSnapshot,
  HookPerformanceRow,
  HookType,
  ParentPillar,
  PillarBreakdownMetric,
  Platform,
  PlatformComparisonMetric,
  SocialAccount,
  TimeframeFilter,
  UnderperformingItem,
  ViewGainPoint,
} from '../types/uripTani';
import { PLATFORMS } from './platforms';

export function computeEngagementRate(metrics: {
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  reach: number | null;
  views: number | null;
}): { rate: number | null; formula: EngagementFormula } {
  const interactions =
    (metrics.likes ?? 0) +
    (metrics.comments ?? 0) +
    (metrics.shares ?? 0) +
    (metrics.saves ?? 0);

  if (metrics.reach !== null && metrics.reach > 0) {
    return {
      rate: Number(((interactions / metrics.reach) * 100).toFixed(2)),
      formula: 'reach_based',
    };
  }
  if (metrics.views !== null && metrics.views > 0) {
    return {
      rate: Number(((interactions / metrics.views) * 100).toFixed(2)),
      formula: 'views_fallback',
    };
  }
  return { rate: null, formula: 'unavailable' };
}

export function filterContentByTimeframe(
  items: ContentItem[],
  timeframe: TimeframeFilter,
  referenceDateIso?: string
): ContentItem[] {
  if (timeframe === 'all') return items;
  const days = timeframe === '7d' ? 7 : timeframe === '30d' ? 30 : 90;
  const refMs = referenceDateIso ? new Date(referenceDateIso).getTime() : Date.now();
  const cutoffMs = refMs - days * 24 * 60 * 60 * 1000;
  return items.filter((item) => new Date(item.publishedAt).getTime() >= cutoffMs);
}

export interface ContentFilterOptions {
  timeframe: TimeframeFilter;
  platform: Platform | 'all';
  pillar: ParentPillar | 'all';
  contentType: ContentItem['contentType'] | 'all';
  searchQuery?: string;
  sortBy?: ContentSortField;
  sortDir?: 'asc' | 'desc';
  referenceDateIso?: string;
}

export function filterAndSortContent(
  items: ContentItem[],
  options: ContentFilterOptions
): ContentItem[] {
  let result = filterContentByTimeframe(
    items,
    options.timeframe,
    options.referenceDateIso
  );

  if (options.platform !== 'all') {
    result = result.filter((item) => item.platform === options.platform);
  }
  if (options.pillar !== 'all') {
    result = result.filter(
      (item) => item.analysis?.parentPillar === options.pillar
    );
  }
  if (options.contentType !== 'all') {
    result = result.filter((item) => item.contentType === options.contentType);
  }
  if (options.searchQuery && options.searchQuery.trim().length > 0) {
    const q = options.searchQuery.trim().toLowerCase();
    result = result.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.caption.toLowerCase().includes(q) ||
        (item.analysis?.topic.toLowerCase().includes(q) ?? false) ||
        (item.analysis?.hookText.toLowerCase().includes(q) ?? false) ||
        item.hashtags.some((tag) => tag.toLowerCase().includes(q))
    );
  }

  const sortField = options.sortBy ?? 'views';
  const dir = options.sortDir === 'asc' ? 1 : -1;

  return [...result].sort((a, b) => {
    if (sortField === 'publishedAt') {
      const tA = new Date(a.publishedAt).getTime() || 0;
      const tB = new Date(b.publishedAt).getTime() || 0;
      return (tA - tB) * dir;
    }
    const valA = a[sortField] ?? -Infinity;
    const valB = b[sortField] ?? -Infinity;
    return (Number(valA) - Number(valB)) * dir;
  });
}

const MAX_FOLLOWER_SNAPSHOTS_PER_PLATFORM = 400;

/** Keeps one follower count per platform per day (WIB); a later sync the same day replaces it. */
export function recordFollowerSnapshots(
  history: FollowerSnapshot[],
  accounts: Array<Pick<SocialAccount, 'platform' | 'followers'>>,
  now: Date = new Date()
): FollowerSnapshot[] {
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now);
  let next = history;
  for (const { platform, followers } of accounts) {
    if (!Number.isFinite(followers) || followers <= 0) continue;
    const own = next
      .filter((h) => h.platform === platform && h.date !== date)
      .slice(-(MAX_FOLLOWER_SNAPSHOTS_PER_PLATFORM - 1));
    next = [
      ...next.filter((h) => h.platform !== platform),
      ...own,
      { date, platform, followers },
    ];
  }
  return next;
}

/** Combines two histories; for the same platform and day the preferred one wins. */
export function mergeFollowerHistory(
  existing: FollowerSnapshot[],
  preferred: FollowerSnapshot[]
): FollowerSnapshot[] {
  const byDay = new Map<string, FollowerSnapshot>();
  for (const entry of [...existing, ...preferred]) {
    byDay.set(`${entry.platform}:${entry.date}`, entry);
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Growth since the first recorded day, or null until two days have been recorded. */
export function computeRecordedFollowerGrowth(
  history: FollowerSnapshot[],
  platform: Platform
): { growth: number; since: string } | null {
  const own = history
    .filter((h) => h.platform === platform)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (own.length < 2) return null;
  return {
    growth: own[own.length - 1].followers - own[0].followers,
    since: own[0].date,
  };
}

export function computeDashboardKpis(
  items: ContentItem[],
  accounts: SocialAccount[],
  followerHistory: FollowerSnapshot[] = []
): {
  totalViews: number;
  avgEngagementRate: number;
  totalFollowerGrowth: number | null;
  followerGrowthSince: string | null;
  publishedCount: number;
  bestContent: ContentItem | null;
  connectedPlatformCount: number;
} {
  const totalViews = items.reduce((sum, item) => sum + (item.views ?? 0), 0);
  const validEng = items.filter((item) => item.engagementRate !== null);
  const avgEngagementRate =
    validEng.length > 0
      ? Number(
          (
            validEng.reduce((sum, i) => sum + (i.engagementRate ?? 0), 0) /
            validEng.length
          ).toFixed(2)
        )
      : 0;
  // Recorded account totals win; per-post attribution fills in where there is no history yet.
  let totalFollowerGrowth: number | null = null;
  let followerGrowthSince: string | null = null;
  for (const account of accounts) {
    if (account.status !== 'connected') continue;
    const recorded = computeRecordedFollowerGrowth(followerHistory, account.platform);
    if (recorded) {
      totalFollowerGrowth = (totalFollowerGrowth ?? 0) + recorded.growth;
      if (!followerGrowthSince || recorded.since < followerGrowthSince) {
        followerGrowthSince = recorded.since;
      }
      continue;
    }
    for (const item of items) {
      if (item.platform !== account.platform || item.followerChange === null) continue;
      totalFollowerGrowth = (totalFollowerGrowth ?? 0) + item.followerChange;
    }
  }
  const sortedByViews = [...items].sort(
    (a, b) => (b.views ?? 0) - (a.views ?? 0)
  );
  const connectedPlatformCount = accounts.filter(
    (a) => a.status === 'connected'
  ).length;

  return {
    totalViews,
    avgEngagementRate,
    totalFollowerGrowth,
    followerGrowthSince,
    publishedCount: items.length,
    bestContent: sortedByViews[0] ?? null,
    connectedPlatformCount,
  };
}

export function computePlatformComparison(
  items: ContentItem[],
  accounts: SocialAccount[]
): PlatformComparisonMetric[] {
  const platforms = PLATFORMS;

  return platforms.map((platform) => {
    const acc = accounts.find((a) => a.platform === platform);
    const platItems = items.filter((i) => i.platform === platform);
    const totalViews = platItems.reduce((s, i) => s + (i.views ?? 0), 0);
    const avgViewsPerPost =
      platItems.length > 0 ? Math.round(totalViews / platItems.length) : 0;

    const engItems = platItems.filter((i) => i.engagementRate !== null);
    const avgEngagementRate =
      engItems.length > 0
        ? Number(
            (
              engItems.reduce((s, i) => s + (i.engagementRate ?? 0), 0) /
              engItems.length
            ).toFixed(2)
          )
        : 0;

    const retItems = platItems.filter((i) => i.retentionRate !== null);
    const avgRetentionRate =
      retItems.length > 0
        ? Number(
            (
              retItems.reduce((s, i) => s + (i.retentionRate ?? 0), 0) /
              retItems.length
            ).toFixed(1)
          )
        : null;

    const totalFollowerGrowth = platItems.reduce(
      (s, i) => s + (i.followerChange ?? 0),
      0
    );

    const hasReach = platItems.some((i) => i.engagementFormula === 'reach_based');
    const engagementBasisNote = hasReach
      ? 'Reach-based ER (L+C+S+Saves / Reach)'
      : 'Views-based ER (Reach unavailable)';

    return {
      platform,
      handle: acc?.handle ?? '@urip.tani',
      connected: acc?.status === 'connected',
      followers: acc?.followers ?? 0,
      postCount: platItems.length,
      totalViews,
      avgViewsPerPost,
      avgEngagementRate,
      engagementBasisNote,
      avgRetentionRate,
      totalFollowerGrowth,
    };
  });
}

export function computePillarBreakdown(
  items: ContentItem[]
): PillarBreakdownMetric[] {
  const map = new Map<
    ParentPillar,
    { count: number; views: number; engSum: number; engCount: number }
  >();
  let grandTotalViews = 0;

  for (const item of items) {
    const pillar = item.analysis?.parentPillar;
    if (!pillar) continue;
    const views = item.views ?? 0;
    grandTotalViews += views;
    const current = map.get(pillar) ?? {
      count: 0,
      views: 0,
      engSum: 0,
      engCount: 0,
    };
    current.count += 1;
    current.views += views;
    if (item.engagementRate !== null) {
      current.engSum += item.engagementRate;
      current.engCount += 1;
    }
    map.set(pillar, current);
  }

  return Array.from(map.entries())
    .map(([pillar, stats]) => ({
      pillar,
      postCount: stats.count,
      totalViews: stats.views,
      avgEngagementRate:
        stats.engCount > 0
          ? Number((stats.engSum / stats.engCount).toFixed(2))
          : 0,
      shareOfViewsPct:
        grandTotalViews > 0
          ? Number(((stats.views / grandTotalViews) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.totalViews - a.totalViews);
}

export function computeHookPerformance(
  items: ContentItem[]
): HookPerformanceRow[] {
  const grouped = new Map<
    HookType,
    {
      viewsSum: number;
      retSum: number;
      retCount: number;
      engSum: number;
      engCount: number;
      count: number;
    }
  >();

  for (const item of items) {
    const hookType = item.analysis?.hookType;
    if (!hookType) continue;
    const cur = grouped.get(hookType) ?? {
      viewsSum: 0,
      retSum: 0,
      retCount: 0,
      engSum: 0,
      engCount: 0,
      count: 0,
    };
    cur.count += 1;
    cur.viewsSum += item.views ?? 0;
    if (item.retentionRate !== null) {
      cur.retSum += item.retentionRate;
      cur.retCount += 1;
    }
    if (item.engagementRate !== null) {
      cur.engSum += item.engagementRate;
      cur.engCount += 1;
    }
    grouped.set(hookType, cur);
  }

  return Array.from(grouped.entries())
    .map(([hookType, s]) => ({
      hookType,
      avgViews: Math.round(s.viewsSum / s.count),
      avgRetention:
        s.retCount > 0 ? Number((s.retSum / s.retCount).toFixed(1)) : null,
      avgEngagement:
        s.engCount > 0 ? Number((s.engSum / s.engCount).toFixed(2)) : 0,
      sampleSize: s.count,
      statisticallyMeaningful: s.count >= 3,
    }))
    .sort((a, b) => b.avgViews - a.avgViews);
}

function topModeValue(values: string[]): string {
  if (values.length === 0) return 'Insufficient data';
  const counts = new Map<string, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  if (sorted.length >= 2 && sorted[1][1] >= sorted[0][1] * 0.65) {
    return `${sorted[0][0]} / ${sorted[1][0]}`;
  }
  return sorted[0][0];
}

export function computeContentDNA(items: ContentItem[]): ContentDNASummary {
  const analyzed = items.filter((i) => i.analysis && i.views !== null);
  if (analyzed.length === 0) {
    return {
      hook: 'Insufficient data',
      duration: 'Insufficient data',
      tone: 'Insufficient data',
      format: 'Insufficient data',
      mainSubjects: 'Insufficient data',
      cta: 'Insufficient data',
      bestTopic: 'Insufficient data',
      sampleSize: 0,
      topQuartileCount: 0,
      avgViewsTopQuartile: 0,
      avgEngagementTopQuartile: 0,
    };
  }

  const ranked = [...analyzed].sort((a, b) => {
    const scoreA = (a.views ?? 0) * (1 + (a.engagementRate ?? 0) / 10);
    const scoreB = (b.views ?? 0) * (1 + (b.engagementRate ?? 0) / 10);
    return scoreB - scoreA;
  });

  const topCount = Math.max(1, Math.ceil(ranked.length * 0.3));
  const topQuartile = ranked.slice(0, topCount);
  // Tone, format, CTA and subject are placeholders until the AI has analyzed a post,
  // and the duration category is a placeholder when the platform gives no duration.
  const aiAnalyzed = topQuartile.filter((i) => i.analyzed);
  const withDuration = topQuartile.filter((i) => i.duration !== null);

  return {
    hook: topModeValue(topQuartile.map((i) => i.analysis!.hookType)),
    duration: topModeValue(withDuration.map((i) => i.analysis!.durationCategory)),
    tone: topModeValue(aiAnalyzed.map((i) => i.analysis!.tone)),
    format: topModeValue(aiAnalyzed.map((i) => i.analysis!.visualStyle)),
    mainSubjects: topModeValue(
      aiAnalyzed.map((i) => i.analysis!.visual.mainSubject)
    ),
    cta: topModeValue(aiAnalyzed.map((i) => i.analysis!.cta)),
    bestTopic: topModeValue(topQuartile.map((i) => i.analysis!.topic)),
    sampleSize: analyzed.length,
    topQuartileCount: topCount,
    avgViewsTopQuartile: Math.round(
      topQuartile.reduce((s, i) => s + (i.views ?? 0), 0) / topCount
    ),
    avgEngagementTopQuartile: Number(
      (
        topQuartile.reduce((s, i) => s + (i.engagementRate ?? 0), 0) / topCount
      ).toFixed(2)
    ),
  };
}

export function detectUnderperformingContent(
  items: ContentItem[]
): UnderperformingItem[] {
  const platformMedians = new Map<Platform, number>();
  const platforms = PLATFORMS;

  for (const plat of platforms) {
    const views = items
      .filter((i) => i.platform === plat && i.views !== null)
      .map((i) => i.views!)
      .sort((a, b) => a - b);
    if (views.length > 0) {
      const mid = Math.floor(views.length / 2);
      const median =
        views.length % 2 !== 0
          ? views[mid]
          : Math.round((views[mid - 1] + views[mid]) / 2);
      platformMedians.set(plat, median);
    }
  }

  const flagged: UnderperformingItem[] = [];

  for (const item of items) {
    if (item.views === null) continue;
    const expectedViews = platformMedians.get(item.platform) ?? item.views;
    if (expectedViews <= 0) continue;

    const variancePct = Number(
      (((item.views - expectedViews) / expectedViews) * 100).toFixed(1)
    );

    if (variancePct <= -35) {
      const factors: string[] = [];
      if (item.analysis?.hookType === 'Statement') {
        factors.push('Possible contributing factor: Statement hook without an immediate curiosity or problem trigger');
      }
      if (item.retentionRate !== null && item.retentionRate < 40) {
        factors.push(`Possible contributing factor: Below-baseline retention (${item.retentionRate}%) suggests drop-off in the opening 3 seconds`);
      }
      if (item.duration !== null && item.duration > 48) {
        factors.push(`Possible contributing factor: Longer pacing (${item.duration}s) compared to UripTani's high-performing 15-30s format`);
      }
      if (item.analyzed && item.analysis?.cta === 'None') {
        factors.push('Possible contributing factor: No explicit question or comment prompt to stimulate discussion');
      }
      if (item.analyzed && item.analysis?.visual.onScreenText === null) {
        factors.push('Possible contributing factor: Missing opening on-screen context text for silent mobile viewers');
      }
      if (factors.length === 0) {
        factors.push('Insufficient evidence: Topic timing or algorithm distribution variance');
      }

      const evidenceStrength =
        factors.length >= 2 && item.retentionRate !== null
          ? 'Strong correlation'
          : factors.some((f) => f.startsWith('Possible'))
            ? 'Possible contributing factor'
            : 'Insufficient evidence';

      flagged.push({
        content: item,
        expectedViews,
        actualViews: item.views,
        variancePct,
        evidenceStrength,
        contributingFactors: factors,
      });
    }
  }

  return flagged.sort((a, b) => a.variancePct - b.variancePct);
}

function tokenizeContentSignature(item: ContentItem): Set<string> {
  const stopWords = new Set([
    'yang', 'dan', 'di', 'ke', 'dari', 'ini', 'itu', 'untuk', 'dengan', 'atau',
    'bisa', 'ada', 'jadi', 'lebih', 'cara', 'tips', 'shorts', 'reels', 'tiktok', 'threads',
    'video', 'part', 'the', 'and', 'for', 'with',
  ]);
  const raw = `${item.title} ${item.caption.slice(0, 120)}`
    .toLowerCase()
    .replace(/#[\w]+/g, ' ')
    .replace(/@[\w.]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ');

  const tokens = raw
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));
  return new Set(tokens);
}

export function assignCrossPlatformGroups(items: ContentItem[]): ContentItem[] {
  if (items.length < 2) return items;

  const cloned = items.map((item) => ({ ...item }));
  const signatures = cloned.map((item) => tokenizeContentSignature(item));
  const MAX_DATE_GAP_MS = 21 * 24 * 60 * 60 * 1000; // 21 days
  let groupSeq = 1;

  for (let i = 0; i < cloned.length; i++) {
    if (cloned[i].crossPlatformGroupId) continue;
    const tokensA = signatures[i];
    if (tokensA.size < 2) continue;

    const matchedPlatforms = new Set<Platform>([cloned[i].platform]);
    const matchedIndices = [i];

    for (let j = i + 1; j < cloned.length; j++) {
      if (cloned[j].crossPlatformGroupId) continue;
      if (matchedPlatforms.has(cloned[j].platform)) continue;

      const dateGap = Math.abs(
        new Date(cloned[i].publishedAt).getTime() -
          new Date(cloned[j].publishedAt).getTime()
      );
      if (Number.isFinite(dateGap) && dateGap > MAX_DATE_GAP_MS) continue;

      const tokensB = signatures[j];
      if (tokensB.size < 2) continue;

      let intersection = 0;
      for (const tok of tokensA) {
        if (tokensB.has(tok)) intersection++;
      }
      const union = tokensA.size + tokensB.size - intersection;
      const jaccard = union > 0 ? intersection / union : 0;

      if (intersection >= 2 && jaccard >= 0.34) {
        matchedPlatforms.add(cloned[j].platform);
        matchedIndices.push(j);
      }
    }

    if (matchedIndices.length >= 2) {
      const groupId = `live_grp_${groupSeq++}_${cloned[i].platformContentId.slice(0, 8)}`;
      for (const idx of matchedIndices) {
        cloned[idx].crossPlatformGroupId = groupId;
      }
    }
  }

  return cloned;
}

export function computeCrossPlatformGroups(
  items: ContentItem[]
): CrossPlatformGroup[] {
  const byGroup = new Map<string, ContentItem[]>();

  for (const item of items) {
    if (!item.crossPlatformGroupId) continue;
    const arr = byGroup.get(item.crossPlatformGroupId) ?? [];
    arr.push(item);
    byGroup.set(item.crossPlatformGroupId, arr);
  }

  const groups: CrossPlatformGroup[] = [];

  for (const [groupId, groupItems] of byGroup.entries()) {
    if (groupItems.length < 2) continue;
    const sortedByEng = [...groupItems].sort(
      (a, b) => (b.engagementRate ?? 0) - (a.engagementRate ?? 0)
    );
    const sortedByViews = [...groupItems].sort(
      (a, b) => (b.views ?? 0) - (a.views ?? 0)
    );
    const lead = sortedByViews[0];
    const bestEng = sortedByEng[0];
    const bestViews = sortedByViews[0];

    const insightSummary =
      bestEng.platform === bestViews.platform
        ? `${bestViews.platform.toUpperCase()} leads both discovery (${(bestViews.views ?? 0).toLocaleString()} views) and engagement (${bestEng.engagementRate ?? 0}%). Keep ${lead.analysis?.hookType ?? 'Question'} hook + ${lead.analysis?.durationCategory ?? '15-30s'} pacing.`
        : `${bestViews.platform.toUpperCase()} drove top discovery (${(bestViews.views ?? 0).toLocaleString()} views), while ${bestEng.platform.toUpperCase()} achieved higher normalized engagement (${bestEng.engagementRate ?? 0}%).`;

    groups.push({
      groupId,
      canonicalTitle: lead.title,
      topic: lead.analysis?.topic ?? 'General Farming',
      hookType: lead.analysis?.hookType ?? 'Question',
      items: sortedByViews,
      bestPlatformByEngagement: bestEng.platform,
      bestPlatformByViews: bestViews.platform,
      insightSummary,
    });
  }

  return groups;
}

export function clusterAudienceComments(comments: AudienceComment[]): {
  clusters: CommentThemeCluster[];
  audienceWants: AudienceWantItem[];
} {
  if (comments.length === 0) {
    return { clusters: [], audienceWants: [] };
  }

  const themeMap = new Map<
    string,
    {
      count: number;
      questions: string[];
      keywords: Set<string>;
      intents: Map<AudienceComment['intent'], number>;
    }
  >();

  for (const comment of comments) {
    const cur = themeMap.get(comment.theme) ?? {
      count: 0,
      questions: [],
      keywords: new Set<string>(),
      intents: new Map<AudienceComment['intent'], number>(),
    };
    cur.count += 1;
    if (
      (comment.intent === 'question' || comment.intent === 'request') &&
      cur.questions.length < 3
    ) {
      cur.questions.push(comment.body);
    }
    for (const kw of comment.keywords) cur.keywords.add(kw);
    cur.intents.set(comment.intent, (cur.intents.get(comment.intent) ?? 0) + 1);
    themeMap.set(comment.theme, cur);
  }

  const total = comments.length;
  const clusters: CommentThemeCluster[] = Array.from(themeMap.entries())
    .map(([theme, stats]) => {
      const topIntentEntry = Array.from(stats.intents.entries()).sort(
        (a, b) => b[1] - a[1]
      )[0];
      return {
        theme,
        count: stats.count,
        sharePct: Math.round((stats.count / total) * 100),
        topIntent: topIntentEntry?.[0] ?? 'question',
        sampleQuestions: stats.questions,
        keywords: Array.from(stats.keywords).slice(0, 5),
      };
    })
    .sort((a, b) => b.count - a.count);

  const audienceWants: AudienceWantItem[] = clusters
    .filter((c) => c.topIntent === 'question' || c.topIntent === 'request' || c.count >= 2)
    .slice(0, 5)
    .map((c, idx) => ({
      rank: idx + 1,
      topic: c.theme,
      sharePct: c.sharePct,
      commentCount: c.count,
      exampleQuestion: c.sampleQuestions[0] ?? `Pertanyaan seputar ${c.theme}`,
      urgency: c.sharePct >= 18 ? 'HIGH' : c.sharePct >= 10 ? 'MEDIUM' : 'LOW',
    }));

  return { clusters, audienceWants };
}

export function computeContentGaps(
  items: ContentItem[],
  audienceWants: AudienceWantItem[]
): ContentGapItem[] {
  const gaps: ContentGapItem[] = [];

  for (const want of audienceWants) {
    const related = items.filter((item) => {
      const haystack = `${item.title} ${item.caption} ${item.analysis?.topic ?? ''}`.toLowerCase();
      const firstWord = want.topic.toLowerCase().split(' ')[0];
      return haystack.includes(want.topic.toLowerCase()) || (firstWord.length > 3 && haystack.includes(firstWord));
    });

    const avgViews =
      related.length > 0
        ? Math.round(
            related.reduce((s, i) => s + (i.views ?? 0), 0) / related.length
          )
        : null;

    const existingCoverage: ContentGapItem['existingCoverage'] =
      related.length === 0 ? 'NONE' : related.length <= 2 ? 'LOW' : 'MODERATE';

    const priority: ContentGapItem['priority'] =
      want.urgency === 'HIGH' && existingCoverage !== 'MODERATE'
        ? 'HIGH PRIORITY'
        : want.urgency === 'MEDIUM' && existingCoverage !== 'MODERATE'
          ? 'MEDIUM PRIORITY'
          : 'EXPLORE';

    gaps.push({
      topic: want.topic,
      audienceDemand: want.urgency,
      existingCoverage,
      avgHistoricalViews: avgViews,
      priority,
      rationale:
        existingCoverage === 'NONE'
          ? `${want.sharePct}% of analyzed comments ask about "${want.topic}", with 0 dedicated videos published yet.`
          : `${want.sharePct}% of analyzed comments focus on "${want.topic}", while UripTani only has ${related.length} post(s) covering it${avgViews ? ` averaging ${(avgViews / 1000).toFixed(0)}K views` : ''}.`,
      basisNote: "Based only on UripTani's own content and comment data (no external competitor API connected).",
    });
  }

  return gaps;
}

/** Views gained per calendar day, in the shape the trend chart reads. */
export function computeViewGainSeries(gains: ViewGainPoint[]): DailyTrendPoint[] {
  const byDate = new Map<string, DailyTrendPoint>();
  for (const { date, platform, views } of gains) {
    const point = byDate.get(date) ?? {
      date,
      tiktokViews: 0,
      instagramViews: 0,
      threadsViews: 0,
      youtubeViews: 0,
      totalViews: 0,
    };
    point[`${platform}Views`] += views;
    point.totalViews += views;
    byDate.set(date, point);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function computeViewsTrendSeries(
  items: ContentItem[]
): DailyTrendPoint[] {
  const byDate = new Map<
    string,
    { tiktokViews: number; instagramViews: number; threadsViews: number; youtubeViews: number }
  >();

  for (const item of items) {
    const date = item.publishedAt.slice(0, 10);
    const cur = byDate.get(date) ?? {
      tiktokViews: 0,
      instagramViews: 0,
      threadsViews: 0,
      youtubeViews: 0,
    };
    const views = item.views ?? 0;
    if (item.platform === 'tiktok') cur.tiktokViews += views;
    if (item.platform === 'instagram') cur.instagramViews += views;
    if (item.platform === 'threads') cur.threadsViews += views;
    if (item.platform === 'youtube') cur.youtubeViews += views;
    byDate.set(date, cur);
  }

  return Array.from(byDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, v]) => ({
      date,
      ...v,
      totalViews: v.tiktokViews + v.instagramViews + v.threadsViews + v.youtubeViews,
    }));
}
