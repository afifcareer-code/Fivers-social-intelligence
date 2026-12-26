import {
  AlertCircle,
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Eye,
  Film,
  Heart,
  MessageCircle,
  Radio,
  Share2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AccountInsightsPanel } from './AccountInsightsPanel';
import type {
  AccountInsightDay,
  AudienceComment,
  ContentItem,
  CrossPlatformGroup,
  FollowerSnapshot,
  Platform,
  PlatformComparisonMetric,
  SocialAccount,
} from '../types/uripTani';
import {
  formatCompactNumber,
  formatDuration,
  formatPercent,
  formatShortDate,
  platformLabel,
} from '../utils/formatters';
import { computeMedianViews, getOutlierMultiplier } from '../utils/algorithmSignals';
import { COPY, type Lang } from '../utils/i18n';
import { AlgorithmSignalsPanel } from './AlgorithmSignalsPanel';
import { PlatformComparisonBars } from './Charts';

const PLATFORM_THEME: Record<
  Platform,
  {
    dot: string;
    stroke: string;
    gradientId: string;
    badgeBg: string;
    barBg: string;
  }
> = {
  tiktok: {
    dot: 'bg-cyan-500',
    stroke: '#06B6D4',
    gradientId: 'platAreaTiktok',
    badgeBg: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    barBg: 'bg-cyan-500',
  },
  instagram: {
    dot: 'bg-pink-500',
    stroke: '#EC4899',
    gradientId: 'platAreaInstagram',
    badgeBg: 'bg-pink-50 text-pink-700 border-pink-200',
    barBg: 'bg-pink-500',
  },
  youtube: {
    dot: 'bg-red-500',
    stroke: '#EF4444',
    gradientId: 'platAreaYoutube',
    badgeBg: 'bg-red-50 text-red-700 border-red-200',
    barBg: 'bg-red-500',
  },
  threads: {
    dot: 'bg-slate-800',
    stroke: '#1E293B',
    gradientId: 'platAreaThreads',
    badgeBg: 'bg-slate-100 text-slate-700 border-slate-200',
    barBg: 'bg-slate-800',
  },
};

function formatWatchTimeTotal(seconds: number | null, lang: Lang): string {
  if (seconds === null || !Number.isFinite(seconds)) return 'N/A';
  if (seconds < 60) return `${Math.round(seconds)}${lang === 'id' ? ' dtk' : 's'}`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) {
    const remSec = Math.round(seconds % 60);
    return lang === 'id' ? `${mins}m ${remSec}d` : `${mins}m ${remSec}s`;
  }
  const hrs = Math.floor(mins / 60);
  const remMin = mins % 60;
  return lang === 'id' ? `${hrs}j ${remMin}m` : `${hrs}h ${remMin}m`;
}

function SinglePlatformTrendChart({
  platform,
  items,
  lang,
}: {
  platform: Platform;
  items: ContentItem[];
  lang: Lang;
}) {
  const isId = lang === 'id';
  const theme = PLATFORM_THEME[platform];
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points = useMemo(() => {
    const byDate = new Map<string, { date: string; views: number; posts: number }>();
    for (const item of items) {
      const key = item.publishedAt ? item.publishedAt.slice(0, 10) : '';
      if (!key) continue;
      const cur = byDate.get(key) ?? { date: key, views: 0, posts: 0 };
      cur.views += item.views ?? 0;
      cur.posts += 1;
      byDate.set(key, cur);
    }
    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [items]);

  if (points.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-xs text-slate-400">
        {isId
          ? 'Belum ada data tayangan harian dari API untuk platform ini.'
          : 'No daily view data returned by the API for this platform yet.'}
      </div>
    );
  }

  const width = 680;
  const height = 210;
  const padLeft = 48;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const maxVal = Math.max(10, ...points.map((p) => p.views));

  const xFor = (idx: number) =>
    points.length === 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (points.length - 1)) * plotW;
  const yFor = (val: number) => padTop + plotH - (val / maxVal) * plotH;

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.views).toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 1
      ? `${linePath} L ${xFor(points.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const active = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
          <span className={`w-2.5 h-2.5 rounded-full ${theme.dot}`} />
          <span>
            {isId ? 'Tayangan per Tanggal Publikasi' : 'Views by Publish Date'}
          </span>
        </span>
        {active ? (
          <span className="font-mono-num text-[11px] bg-slate-900 text-white px-2.5 py-1 rounded-lg">
            {active.date} · {formatCompactNumber(active.views)}{' '}
            {isId ? 'tayangan' : 'views'} ({active.posts}{' '}
            {isId ? 'konten' : active.posts === 1 ? 'post' : 'posts'})
          </span>
        ) : (
          <span className="text-[11px] text-slate-400">
            {isId
              ? 'Arahkan kursor ke titik grafik untuk detail'
              : 'Hover points to inspect daily views'}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-52 overflow-visible"
        role="img"
        aria-label={`${platformLabel(platform)} ${isId ? 'tren tayangan' : 'views trend'}`}
      >
        <defs>
          <linearGradient id={theme.gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.stroke} stopOpacity="0.22" />
            <stop offset="100%" stopColor={theme.stroke} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {ticks.map((ratio) => {
          const val = Math.round(maxVal * ratio);
          const y = yFor(val);
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                fontSize="10"
                fill="#64748B"
                className="font-mono-num"
              >
                {formatCompactNumber(val)}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill={`url(#${theme.gradientId})`} />}
        {points.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke={theme.stroke}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {hoveredIdx !== null && (
          <line
            x1={xFor(hoveredIdx)}
            x2={xFor(hoveredIdx)}
            y1={padTop}
            y2={padTop + plotH}
            stroke="#94A3B8"
            strokeDasharray="3 3"
          />
        )}

        {points.map((p, idx) => {
          const cx = xFor(idx);
          const cy = yFor(p.views);
          const isHovered = hoveredIdx === idx;
          const showLabel =
            points.length <= 7 ||
            idx === 0 ||
            idx === points.length - 1 ||
            idx % Math.ceil(points.length / 6) === 0;

          return (
            <g key={p.date}>
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 5.5 : 3.5}
                fill={isHovered ? theme.stroke : '#FFFFFF'}
                stroke={theme.stroke}
                strokeWidth="2"
              />
              <rect
                x={cx - Math.max(12, plotW / Math.max(points.length, 1) / 2)}
                y={padTop}
                width={Math.max(24, plotW / Math.max(points.length, 1))}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
              {showLabel && (
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#64748B"
                  className="font-mono-num"
                >
                  {p.date.slice(5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

interface CrossPlatformViewProps {
  lang?: Lang;
  groups: CrossPlatformGroup[];
  comparison: PlatformComparisonMetric[];
  onSelectContent: (item: ContentItem) => void;
}

export function CrossPlatformView({
  lang = 'id',
  groups,
  comparison,
  onSelectContent,
}: CrossPlatformViewProps) {
  const t = COPY[lang];

  return (
    <div className="space-y-6">
      <section className="studio-card p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold font-display text-slate-900">
            {t.overview.comparisonTitle}
          </h2>
          <p className="text-xs text-slate-500">{t.overview.comparisonSub}</p>
        </div>
        <PlatformComparisonBars platforms={comparison} lang={lang} />
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold font-display text-slate-900">
            {lang === 'id'
              ? `Konten yang Sama di Beberapa Platform (${groups.length})`
              : `Matched Cross-Platform Series (${groups.length})`}
          </h2>
          <p className="text-xs text-slate-500">
            {lang === 'id'
              ? 'Lihat di platform mana sebuah topik bekerja paling maksimal'
              : 'See where the same or adapted content performed best'}
          </p>
        </div>

        {groups.length === 0 ? (
          <div className="studio-card p-8 text-center text-sm text-slate-500">
            {lang === 'id'
              ? 'Hubungkan minimal dua platform untuk membandingkan performa konten yang sama.'
              : 'Connect at least two platforms to compare matched cross-platform posts.'}
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map((group) => (
              <article key={group.groupId} className="studio-card p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    {group.topic && group.topic !== 'General' && (
                      <div className="text-xs text-slate-500">{group.topic}</div>
                    )}
                    <h3 className="text-base font-bold font-display text-slate-900">
                      {group.canonicalTitle}
                    </h3>
                  </div>
                  <div className="text-xs font-mono-num text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                    {lang === 'id' ? 'Tayangan tertinggi' : 'Top views'}:{' '}
                    {platformLabel(group.bestPlatformByViews)} ·{' '}
                    {lang === 'id' ? 'Interaksi tertinggi' : 'Top ER'}:{' '}
                    {platformLabel(group.bestPlatformByEngagement)}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectContent(item)}
                      className="text-left border border-slate-200/80 rounded-xl p-3.5 hover:bg-slate-50 transition-colors space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {platformLabel(item.platform)}
                        </span>
                        <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                          <span>{item.contentType}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                        <div>
                          <div className="text-[10px] text-slate-500">{t.platform.tableViews}</div>
                          <div className="font-mono-num font-bold text-slate-900">
                            {formatCompactNumber(item.views)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">{t.platform.tableEng}</div>
                          <div className="font-mono-num font-bold text-emerald-600">
                            {formatPercent(item.engagementRate, 2)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">
                            {t.platform.tableRetention}
                          </div>
                          <div className="font-mono-num font-bold text-slate-900">
                            {formatPercent(item.retentionRate)}
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

interface PlatformDetailViewProps {
  lang?: Lang;
  platform: Platform;
  account: SocialAccount | undefined;
  items: ContentItem[];
  comments?: AudienceComment[];
  followerHistory?: FollowerSnapshot[];
  accountInsights?: AccountInsightDay[];
  onSelectContent: (item: ContentItem) => void;
  onGoConnections: () => void;
}

type PlatformSubPage = 'overview' | 'algorithm' | 'engagement' | 'content' | 'audience';
type ContentSortKey = 'views' | 'newest' | 'engagement' | 'comments' | 'shares';

export function PlatformDetailView({
  lang = 'id',
  platform,
  account,
  items,
  comments = [],
  followerHistory = [],
  accountInsights = [],
  onSelectContent,
  onGoConnections,
}: PlatformDetailViewProps) {
  const t = COPY[lang];
  const isId = lang === 'id';
  const theme = PLATFORM_THEME[platform];
  const [subTab, setSubTab] = useState<PlatformSubPage>('overview');
  const [sortBy, setSortBy] = useState<ContentSortKey>('views');

  const platItems = useMemo(
    () => items.filter((i) => i.platform === platform),
    [items, platform]
  );
  const platComments = useMemo(
    () => comments.filter((c) => c.platform === platform),
    [comments, platform]
  );

  const sortedByViews = useMemo(
    () => [...platItems].sort((a, b) => (b.views ?? 0) - (a.views ?? 0)),
    [platItems]
  );

  const sortedContent = useMemo(() => {
    const copy = [...platItems];
    if (sortBy === 'newest') {
      return copy.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    }
    if (sortBy === 'engagement') {
      return copy.sort((a, b) => (b.engagementRate ?? 0) - (a.engagementRate ?? 0));
    }
    if (sortBy === 'comments') {
      return copy.sort((a, b) => (b.comments ?? 0) - (a.comments ?? 0));
    }
    if (sortBy === 'shares') {
      return copy.sort((a, b) => (b.shares ?? 0) - (a.shares ?? 0));
    }
    return copy.sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  }, [platItems, sortBy]);

  const followerDelta = useMemo(() => {
    const snaps = followerHistory
      .filter((s) => s.platform === platform)
      .sort((a, b) => a.date.localeCompare(b.date));
    if (snaps.length < 2) return null;
    return snaps[snaps.length - 1].followers - snaps[0].followers;
  }, [followerHistory, platform]);

  if (!account || account.status !== 'connected') {
    return (
      <div className="studio-card p-8 max-w-lg mx-auto text-center space-y-4">
        <span className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </span>
        <h2 className="text-lg font-bold font-display text-slate-900">
          {t.platform.disconnectedTitle(platformLabel(platform))}
        </h2>
        <p className="text-sm text-slate-500 leading-relaxed">
          {t.platform.disconnectedDesc(platformLabel(platform))}
        </p>
        <button
          type="button"
          onClick={onGoConnections}
          className="px-4 py-2 bg-[#090E1A] text-white text-sm font-semibold rounded-xl hover:bg-emerald-500 hover:text-[#090E1A] transition-colors"
        >
          {t.platform.connectBtn}
        </button>
      </div>
    );
  }

  // Real API aggregations — return null -> N/A when platform API doesn't expose field
  const totalViews = platItems.reduce((s, i) => s + (i.views ?? 0), 0);
  const avgViewsPerPost = platItems.length > 0 ? Math.round(totalViews / platItems.length) : 0;

  const reachItems = platItems.filter((i) => i.reach !== null);
  const totalReach =
    reachItems.length > 0
      ? reachItems.reduce((s, i) => s + (i.reach ?? 0), 0)
      : null;

  const watchItems = platItems.filter((i) => i.watchTime !== null);
  const totalWatchSec =
    watchItems.length > 0
      ? watchItems.reduce((s, i) => s + (i.watchTime ?? 0), 0)
      : null;

  const avgWatchItems = platItems.filter((i) => i.averageWatchDuration !== null);
  const avgWatchSec =
    avgWatchItems.length > 0
      ? Math.round(
          avgWatchItems.reduce((s, i) => s + (i.averageWatchDuration ?? 0), 0) /
            avgWatchItems.length
        )
      : null;

  const retItems = platItems.filter((i) => i.retentionRate !== null);
  const avgRet =
    retItems.length > 0
      ? Number(
          (
            retItems.reduce((s, i) => s + (i.retentionRate ?? 0), 0) /
            retItems.length
          ).toFixed(1)
        )
      : null;

  const erItems = platItems.filter((i) => i.engagementRate !== null);
  const avgEng =
    erItems.length > 0
      ? Number(
          (
            erItems.reduce((s, i) => s + (i.engagementRate ?? 0), 0) / erItems.length
          ).toFixed(2)
        )
      : null;
  const maxEng =
    erItems.length > 0 ? Math.max(...erItems.map((i) => i.engagementRate ?? 0)) : null;
  const minEng =
    erItems.length > 0 ? Math.min(...erItems.map((i) => i.engagementRate ?? 0)) : null;

  const totalLikes = platItems.reduce((s, i) => s + (i.likes ?? 0), 0);
  const totalComments = platItems.reduce((s, i) => s + (i.comments ?? 0), 0);
  const shareItems = platItems.filter((i) => i.shares !== null);
  const totalShares =
    shareItems.length > 0
      ? shareItems.reduce((s, i) => s + (i.shares ?? 0), 0)
      : null;
  const saveItems = platItems.filter((i) => i.saves !== null);
  const totalSaves =
    saveItems.length > 0
      ? saveItems.reduce((s, i) => s + (i.saves ?? 0), 0)
      : null;

  const totalInteractions =
    totalLikes + totalComments + (totalShares ?? 0) + (totalSaves ?? 0);

  // Content format breakdown from real item.contentType
  const formatGroups = Array.from(
    platItems
      .reduce((acc, item) => {
        const key = item.contentType || (isId ? 'Lainnya' : 'Other');
        const cur = acc.get(key) ?? { type: key, count: 0, views: 0 };
        cur.count += 1;
        cur.views += item.views ?? 0;
        acc.set(key, cur);
        return acc;
      }, new Map<string, { type: string; count: number; views: number }>())
      .values()
  ).sort((a, b) => b.views - a.views);

  const topByInteraction = [...platItems]
    .sort((a, b) => {
      const ia = (a.likes ?? 0) + (a.comments ?? 0) + (a.shares ?? 0) + (a.saves ?? 0);
      const ib = (b.likes ?? 0) + (b.comments ?? 0) + (b.shares ?? 0) + (b.saves ?? 0);
      return ib - ia;
    })
    .slice(0, 5);

  const contentMap = new Map(platItems.map((i) => [i.id, i]));

  const apiCoverage = [
    { label: isId ? 'Tayangan' : 'Views', available: platItems.some((i) => i.views !== null) },
    { label: isId ? 'Jangkauan' : 'Reach', available: totalReach !== null },
    { label: isId ? 'Waktu Tonton' : 'Watch Time', available: totalWatchSec !== null || avgWatchSec !== null },
    { label: isId ? 'Retensi' : 'Retention', available: avgRet !== null },
    { label: isId ? 'Suka & Komentar' : 'Likes & Comments', available: platItems.length > 0 },
    { label: isId ? 'Dibagikan' : 'Shares', available: totalShares !== null },
    { label: isId ? 'Disimpan' : 'Saves', available: totalSaves !== null },
    { label: isId ? 'Teks Komentar' : 'Comment Threads', available: platComments.length > 0 },
  ];

  const platMedian = computeMedianViews(platItems);

  const subTabs: Array<{ id: PlatformSubPage; label: string }> = [
    { id: 'overview', label: isId ? 'Ringkasan' : 'Overview' },
    { id: 'algorithm', label: isId ? 'Pola Algoritma' : 'Algorithm Signals' },
    { id: 'engagement', label: isId ? 'Interaksi' : 'Engagement' },
    { id: 'content', label: `${isId ? 'Konten' : 'Content'} (${platItems.length})` },
    { id: 'audience', label: isId ? 'Pemirsa' : 'Audience' },
  ];

  return (
    <div className="space-y-5">
      {/* Studio Platform Hero Header + 6-KPI Strip */}
      <section className="studio-card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${theme.badgeBg}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${theme.dot}`} />
                <span>{platformLabel(platform)}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t.status.connected}</span>
              </span>
              <span>·</span>
              <span>{account.lastSyncAt}</span>
            </div>
            <h2 className="text-xl font-bold font-display text-slate-900">
              {account.handle}
            </h2>
          </div>

          <div className="inline-flex flex-wrap items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 gap-0.5">
            {subTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  subTab === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 6 Creator-Studio KPI Cards (Real API or transparent N/A) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-4 border-t border-slate-100">
          <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100">
            <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <Users className="w-3 h-3" />
              <span>{t.platform.followers}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
              {formatCompactNumber(account.followers)}
            </div>
            <div className="text-[10.5px] text-slate-400 mt-0.5 font-mono-num">
              {followerDelta !== null
                ? `${followerDelta >= 0 ? '+' : ''}${formatCompactNumber(followerDelta)}`
                : isId
                  ? 'Perubahan: N/A'
                  : 'Delta: N/A'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100">
            <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <Eye className="w-3 h-3" />
              <span>{t.platform.totalViews}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
              {formatCompactNumber(totalViews)}
            </div>
            <div className="text-[10.5px] text-slate-400 mt-0.5 font-mono-num">
              {isId ? 'Rata-rata' : 'Avg'} {formatCompactNumber(avgViewsPerPost)}/{isId ? 'pos' : 'post'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100">
            <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <Radio className="w-3 h-3" />
              <span>{isId ? 'Jangkauan' : 'Reach'}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
              {totalReach !== null ? formatCompactNumber(totalReach) : 'N/A'}
            </div>
            <div className="text-[10.5px] text-slate-400 mt-0.5">
              {totalReach !== null
                ? `${reachItems.length} ${isId ? 'konten' : 'posts'}`
                : isId
                  ? 'Tidak dibuka API'
                  : 'Not in API'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100">
            <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{isId ? 'Waktu Tonton' : 'Watch Time'}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
              {totalWatchSec !== null
                ? formatWatchTimeTotal(totalWatchSec, lang)
                : avgWatchSec !== null
                  ? formatDuration(avgWatchSec)
                  : 'N/A'}
            </div>
            <div className="text-[10.5px] text-slate-400 mt-0.5 font-mono-num">
              {avgWatchSec !== null
                ? `${isId ? 'Rata-rata' : 'Avg'} ${formatDuration(avgWatchSec)}`
                : isId
                  ? 'Rata-rata: N/A'
                  : 'Avg: N/A'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/60">
            <div className="text-[11px] text-emerald-700 inline-flex items-center gap-1 font-medium">
              <Heart className="w-3 h-3" />
              <span>{t.platform.avgEng}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-emerald-700 mt-1">
              {avgEng !== null ? `${avgEng}%` : 'N/A'}
            </div>
            <div className="text-[10.5px] text-emerald-700/75 mt-0.5">
              {platItems[0]?.engagementFormula === 'reach_based'
                ? isId
                  ? 'Basis Jangkauan'
                  : 'Reach-based'
                : isId
                  ? 'Basis Tayangan'
                  : 'Views-based'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100">
            <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              <span>{t.platform.avgRetention}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
              {avgRet !== null ? `${avgRet}%` : 'N/A'}
            </div>
            <div className="text-[10.5px] text-slate-400 mt-0.5">
              {avgRet !== null
                ? `${retItems.length} ${isId ? 'konten' : 'posts'}`
                : isId
                  ? 'Tidak dibuka API'
                  : 'Not in API'}
            </div>
          </div>
        </div>
      </section>

      {/* SUB-PAGE 1: RINGKASAN (OVERVIEW) */}
      {(subTab === 'overview' || subTab === 'audience') && (
        <AccountInsightsPanel
          platform={platform}
          insights={accountInsights}
          followers={account.followers}
          lang={lang}
        />
      )}
      {subTab === 'overview' && (
        <div className="space-y-5">
          {/* Trend Chart */}
          <section className="studio-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold font-display text-slate-900">
                  {isId
                    ? `Tren Tayangan ${platformLabel(platform)}`
                    : `${platformLabel(platform)} Views Trend`}
                </h3>
                <p className="text-xs text-slate-500">
                  {isId
                    ? 'Pergerakan tayangan berdasarkan data asli yang ditarik dari API'
                    : 'Views distribution derived directly from synced platform posts'}
                </p>
              </div>
              <span className="text-xs font-mono-num text-slate-500">
                {platItems.length} {isId ? 'konten' : 'posts'}
              </span>
            </div>
            <SinglePlatformTrendChart platform={platform} items={platItems} lang={lang} />
          </section>

          {/* 2-Column Visual Breakdown: Format Mix + Quick Engagement */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-6 studio-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold font-display text-slate-900">
                    {isId ? 'Performa per Format Konten' : 'Performance by Format'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isId
                      ? 'Proporsi tayangan dari tiap jenis konten yang terbit'
                      : 'Share of total views across published content formats'}
                  </p>
                </div>
                <Film className="w-4 h-4 text-slate-400" />
              </div>

              {formatGroups.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">{t.overview.noPostsYet}</p>
              ) : (
                <div className="space-y-3">
                  {formatGroups.map((g) => {
                    const sharePct =
                      totalViews > 0 ? Math.round((g.views / totalViews) * 100) : 0;
                    const avgV = g.count > 0 ? Math.round(g.views / g.count) : 0;
                    return (
                      <div key={g.type} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800">
                            {g.type}{' '}
                            <span className="font-normal text-slate-400">
                              ({g.count} {isId ? 'konten' : 'posts'})
                            </span>
                          </span>
                          <span className="font-mono-num text-slate-700">
                            {formatCompactNumber(g.views)} ·{' '}
                            <span className="text-slate-400">
                              {isId ? 'rata-rata' : 'avg'} {formatCompactNumber(avgV)}
                            </span>
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${theme.barBg}`}
                            style={{ width: `${Math.max(4, sharePct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="lg:col-span-6 studio-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold font-display text-slate-900">
                    {isId ? 'Ringkasan Interaksi' : 'Interaction Summary'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isId
                      ? 'Total respon audiens pada semua konten aktif'
                      : 'Combined audience reactions across synced posts'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('engagement')}
                  className="text-xs font-semibold text-emerald-600 hover:underline"
                >
                  {isId ? 'Lihat rincian' : 'View details'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 text-rose-500" />
                    <span>{isId ? 'Suka' : 'Likes'}</span>
                  </div>
                  <div className="text-lg font-bold font-mono-num text-slate-900 mt-1">
                    {formatCompactNumber(totalLikes)}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <MessageCircle className="w-3.5 h-3.5 text-sky-500" />
                    <span>{isId ? 'Komentar' : 'Comments'}</span>
                  </div>
                  <div className="text-lg font-bold font-mono-num text-slate-900 mt-1">
                    {formatCompactNumber(totalComments)}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isId ? 'Dibagikan' : 'Shares'}</span>
                  </div>
                  <div className="text-lg font-bold font-mono-num text-slate-900 mt-1">
                    {totalShares !== null ? formatCompactNumber(totalShares) : 'N/A'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                  <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Bookmark className="w-3.5 h-3.5 text-amber-500" />
                    <span>{isId ? 'Disimpan' : 'Saves'}</span>
                  </div>
                  <div className="text-lg font-bold font-mono-num text-slate-900 mt-1">
                    {totalSaves !== null ? formatCompactNumber(totalSaves) : 'N/A'}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Top Performing Content Strip */}
          <section className="studio-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold font-display text-slate-900">
                  {t.platform.tabBest}
                </h3>
                <p className="text-xs text-slate-500">
                  {isId
                    ? 'Klik salah satu konten untuk melihat metrik lengkapnya'
                    : 'Click any post to open its complete breakdown'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('content')}
                className="text-xs font-semibold text-emerald-600 hover:underline"
              >
                {t.overview.seeAll}
              </button>
            </div>

            {sortedByViews.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">{t.overview.noPostsYet}</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {sortedByViews.slice(0, 6).map((item, idx) => {
                  const mult = getOutlierMultiplier(item.views, platMedian, platItems.length);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectContent(item)}
                      className="text-left border border-slate-200/80 rounded-xl p-3 hover:border-emerald-300 hover:bg-slate-50/70 transition-all flex items-start gap-3"
                    >
                      <div className="relative shrink-0">
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-16 h-14 object-cover rounded-lg bg-slate-100"
                          />
                        ) : (
                          <div className="w-16 h-14 rounded-lg bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-400">
                            #{idx + 1}
                          </div>
                        )}
                        <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center">
                          {idx + 1}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="text-xs font-semibold text-slate-900 line-clamp-2">
                            {item.title}
                          </div>
                          {mult !== null && mult >= 1.8 && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {mult}×
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono-num text-slate-500">
                          {formatCompactNumber(item.views)} {t.overview.viewsLabel} ·{' '}
                          <span className="text-emerald-600 font-semibold">
                            {formatPercent(item.engagementRate, 1)}
                          </span>
                        </div>
                        <div className="text-[10.5px] font-mono-num text-slate-400">
                          ♥ {formatCompactNumber(item.likes)} · 💬{' '}
                          {formatCompactNumber(item.comments)} · ↗{' '}
                          {item.shares !== null ? formatCompactNumber(item.shares) : 'N/A'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SUB-PAGE 2: POLA ALGORITMA */}
      {subTab === 'algorithm' && (
        <AlgorithmSignalsPanel
          items={platItems}
          platform={platform}
          lang={lang}
          mode="full"
        />
      )}

      {/* SUB-PAGE 2: INTERAKSI (ENGAGEMENT) */}
      {subTab === 'engagement' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: isId ? 'Total Suka' : 'Total Likes',
                value: totalLikes,
                color: 'bg-rose-500',
                icon: <Heart className="w-4 h-4 text-rose-500" />,
              },
              {
                label: isId ? 'Total Komentar' : 'Total Comments',
                value: totalComments,
                color: 'bg-sky-500',
                icon: <MessageCircle className="w-4 h-4 text-sky-500" />,
              },
              {
                label: isId ? 'Total Dibagikan' : 'Total Shares',
                value: totalShares,
                color: 'bg-emerald-500',
                icon: <Share2 className="w-4 h-4 text-emerald-600" />,
              },
              {
                label: isId ? 'Total Disimpan' : 'Total Saves',
                value: totalSaves,
                color: 'bg-amber-500',
                icon: <Bookmark className="w-4 h-4 text-amber-500" />,
              },
            ].map((stat) => {
              const pct =
                stat.value !== null && totalInteractions > 0
                  ? Math.round((stat.value / totalInteractions) * 100)
                  : 0;
              const avgPerPost =
                stat.value !== null && platItems.length > 0
                  ? Math.round(stat.value / platItems.length)
                  : null;

              return (
                <article key={stat.label} className="studio-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">{stat.label}</span>
                    {stat.icon}
                  </div>
                  <div className="text-2xl font-bold font-mono-num text-slate-900">
                    {stat.value !== null ? formatCompactNumber(stat.value) : 'N/A'}
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono-num">
                      <span>
                        {avgPerPost !== null
                          ? `${isId ? 'Rata-rata' : 'Avg'} ${formatCompactNumber(avgPerPost)}/${isId ? 'pos' : 'post'}`
                          : isId
                            ? 'Tidak dibuka API'
                            : 'Not in API'}
                      </span>
                      <span>{stat.value !== null ? `${pct}%` : 'N/A'}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${stat.color}`}
                        style={{ width: stat.value !== null ? `${Math.max(4, pct)}%` : '0%' }}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* ER Spread + Top Interacted Posts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-5 studio-card p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold font-display text-slate-900">
                  {isId ? 'Rentang Rasio Interaksi (ER)' : 'Engagement Rate Range'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isId
                    ? 'Perbandingan ER terendah, rata-rata, dan tertinggi di akun ini.'
                    : 'Lowest, average, and highest engagement rate on this account.'}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                  <div className="text-[11px] text-slate-500">
                    {isId ? 'Terendah' : 'Lowest'}
                  </div>
                  <div className="text-lg font-bold font-mono-num text-slate-700 mt-0.5">
                    {minEng !== null ? `${minEng.toFixed(2)}%` : 'N/A'}
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200/70 p-3">
                  <div className="text-[11px] text-emerald-700 font-medium">
                    {isId ? 'Rata-rata' : 'Average'}
                  </div>
                  <div className="text-lg font-bold font-mono-num text-emerald-700 mt-0.5">
                    {avgEng !== null ? `${avgEng.toFixed(2)}%` : 'N/A'}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                  <div className="text-[11px] text-slate-500">
                    {isId ? 'Tertinggi' : 'Highest'}
                  </div>
                  <div className="text-lg font-bold font-mono-num text-slate-900 mt-0.5">
                    {maxEng !== null ? `${maxEng.toFixed(2)}%` : 'N/A'}
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-100">
                {isId
                  ? `Total interaksi tercatat: ${formatCompactNumber(totalInteractions)} dari ${platItems.length} konten.`
                  : `Total recorded interactions: ${formatCompactNumber(totalInteractions)} across ${platItems.length} posts.`}
              </div>
            </section>

            <section className="lg:col-span-7 studio-card p-5 space-y-3">
              <h3 className="text-sm font-bold font-display text-slate-900">
                {isId ? 'Konten dengan Interaksi Terbanyak' : 'Most Engaged Posts'}
              </h3>
              {topByInteraction.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">{t.overview.noPostsYet}</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {topByInteraction.map((item) => {
                    const totalInt =
                      (item.likes ?? 0) +
                      (item.comments ?? 0) +
                      (item.shares ?? 0) +
                      (item.saves ?? 0);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectContent(item)}
                        className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 rounded-lg px-2 -mx-2 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] font-mono-num text-slate-400">
                            ♥ {formatCompactNumber(item.likes)} · 💬{' '}
                            {formatCompactNumber(item.comments)} · ↗{' '}
                            {item.shares !== null ? formatCompactNumber(item.shares) : 'N/A'} · 🔖{' '}
                            {item.saves !== null ? formatCompactNumber(item.saves) : 'N/A'}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-bold font-mono-num text-slate-900">
                            {formatCompactNumber(totalInt)}
                          </div>
                          <div className="text-[10.5px] font-mono-num text-emerald-600 font-semibold">
                            {formatPercent(item.engagementRate, 2)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* SUB-PAGE 3: KONTEN (CONTENT) */}
      {subTab === 'content' && (
        <section className="studio-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold font-display text-slate-900">
                {platformLabel(platform)} · {t.platform.tabContent}
              </h3>
              <p className="text-xs text-slate-500">
                {isId
                  ? 'Klik judul konten untuk membuka detail lengkap'
                  : 'Click any post to open full metrics'}
              </p>
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ContentSortKey)}
              aria-label={isId ? 'Urutkan konten' : 'Sort content'}
              className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
            >
              <option value="views">{isId ? 'Tayangan Tertinggi' : 'Most Views'}</option>
              <option value="newest">{isId ? 'Terbaru' : 'Newest'}</option>
              <option value="engagement">{isId ? 'Interaksi Tertinggi' : 'Highest ER'}</option>
              <option value="comments">{isId ? 'Komentar Terbanyak' : 'Most Comments'}</option>
              <option value="shares">{isId ? 'Dibagikan Terbanyak' : 'Most Shares'}</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-4 font-semibold">{t.platform.tableContent}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{t.platform.tableViews}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{isId ? 'Suka' : 'Likes'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{isId ? 'Komentar' : 'Comments'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{isId ? 'Bagikan' : 'Shares'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{isId ? 'Simpan' : 'Saves'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{t.platform.tableRetention}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{t.platform.tableEng}</th>
                  <th className="py-2.5 px-4 font-semibold text-right">{t.platform.tableDate}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedContent.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 max-w-[280px]">
                      <button
                        type="button"
                        onClick={() => onSelectContent(item)}
                        className="flex items-center gap-3 text-left group w-full"
                      >
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-12 h-9 object-cover rounded-lg shrink-0 bg-slate-100"
                          />
                        ) : (
                          <div className="w-12 h-9 rounded-lg bg-slate-100 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 group-hover:text-emerald-600 line-clamp-1">
                            {item.title}
                          </div>
                          <div className="text-[10.5px] text-slate-400">
                            {item.contentType} · {formatDuration(item.duration)}
                          </div>
                        </div>
                      </button>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-900 font-semibold">
                      {formatCompactNumber(item.views)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                      {formatCompactNumber(item.likes)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                      {formatCompactNumber(item.comments)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                      {item.shares !== null ? formatCompactNumber(item.shares) : 'N/A'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                      {item.saves !== null ? formatCompactNumber(item.saves) : 'N/A'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                      {item.retentionRate !== null ? formatPercent(item.retentionRate) : 'N/A'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-emerald-600 font-semibold">
                      {formatPercent(item.engagementRate, 2)}
                    </td>
                    <td className="py-3 px-4 text-right text-xs text-slate-500 whitespace-nowrap">
                      {formatShortDate(item.publishedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SUB-PAGE 4: PEMIRSA (AUDIENCE) */}
      {subTab === 'audience' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="studio-card p-5 space-y-1">
              <div className="text-xs text-slate-500">{t.platform.followers}</div>
              <div className="text-2xl font-bold font-mono-num text-slate-900">
                {formatCompactNumber(account.followers)}
              </div>
              <div className="text-[11px] text-slate-400">
                {isId ? 'Total pengikut aktif saat ini' : 'Current active followers'}
              </div>
            </div>

            <div className="studio-card p-5 space-y-1">
              <div className="text-xs text-slate-500">
                {isId ? 'Pertumbuhan Pengikut' : 'Follower Growth'}
              </div>
              <div className="text-2xl font-bold font-mono-num text-emerald-600">
                {followerDelta !== null
                  ? `${followerDelta >= 0 ? '+' : ''}${formatCompactNumber(followerDelta)}`
                  : 'N/A'}
              </div>
              <div className="text-[11px] text-slate-400">
                {followerDelta !== null
                  ? isId
                    ? 'Berdasarkan catatan sinkronisasi'
                    : 'Based on recorded snapshots'
                  : isId
                    ? 'Butuh minimal 2 kali catatan harian'
                    : 'Needs at least 2 recorded days'}
              </div>
            </div>

            <div className="studio-card p-5 space-y-1">
              <div className="text-xs text-slate-500">
                {isId ? 'Komentar Tersimpan' : 'Synced Comments'}
              </div>
              <div className="text-2xl font-bold font-mono-num text-slate-900">
                {platComments.length > 0 ? platComments.length : 'N/A'}
              </div>
              <div className="text-[11px] text-slate-400">
                {platComments.length > 0
                  ? isId
                    ? 'Komentar terbaru dari audiens'
                    : 'Latest audience comments'
                  : isId
                    ? 'Belum ada teks komentar dari API'
                    : 'No comment text returned by API'}
              </div>
            </div>
          </div>

          {/* Real Comments for this Platform */}
          <section className="studio-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-bold font-display text-slate-900">
                {isId
                  ? `Komentar Terbaru di ${platformLabel(platform)}`
                  : `Latest ${platformLabel(platform)} Comments`}
              </h3>
            </div>
            {platComments.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                {isId
                  ? `Belum ada teks komentar yang tersedia dari API ${platformLabel(platform)} (tampil sebagai N/A).`
                  : `No comment threads available from the ${platformLabel(platform)} API yet (shown as N/A).`}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {platComments.slice(0, 12).map((c) => {
                  const post = contentMap.get(c.contentId);
                  return (
                    <div key={c.id} className="px-5 py-3.5 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{c.authorHandle}</span>
                        <span className="text-slate-400 font-mono-num">
                          {formatShortDate(c.publishedAt)}
                        </span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">{c.body}</p>
                      {post && (
                        <button
                          type="button"
                          onClick={() => onSelectContent(post)}
                          className="text-[11px] text-emerald-700 hover:underline truncate max-w-full block"
                        >
                          {isId ? 'Pada konten:' : 'On post:'} {post.title}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Transparent API Data Availability Matrix */}
          <section className="studio-card p-5 space-y-3">
            <div>
              <h3 className="text-sm font-bold font-display text-slate-900">
                {isId
                  ? `Ketersediaan Data API ${platformLabel(platform)}`
                  : `${platformLabel(platform)} API Data Availability`}
              </h3>
              <p className="text-xs text-slate-500">
                {isId
                  ? 'Semua angka di halaman ini murni dari API resmi. Metrik yang belum disediakan API otomatis ditandai N/A.'
                  : 'All metrics on this page come directly from official APIs. Unsupported fields are marked N/A.'}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {apiCoverage.map((row) => (
                <div
                  key={row.label}
                  className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                    row.available
                      ? 'bg-emerald-50/70 border-emerald-200/70 text-emerald-800'
                      : 'bg-slate-50 border-slate-200/70 text-slate-500'
                  }`}
                >
                  <span className="font-medium truncate">{row.label}</span>
                  <span className="font-mono-num text-[10.5px] font-bold shrink-0">
                    {row.available ? (isId ? 'Aktif' : 'Live') : 'N/A'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
