import {
  ArrowUpRight,
  CalendarClock,
  Eye,
  Film,
  Flame,
  Hash,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import type {
  AudienceWantItem,
  ContentDNASummary,
  ContentItem,
  DailyTrendPoint,
  DataMode,
  HookPerformanceRow,
  PillarBreakdownMetric,
  Platform,
  PlatformComparisonMetric,
} from '../types/uripTani';
import {
  computeFullAlgorithmSignals,
  DAY_FULL_LABELS,
  TIME_SLOTS,
} from '../utils/algorithmSignals';
import {
  formatCompactNumber,
  formatShortDate,
  platformLabel,
} from '../utils/formatters';
import { COPY, type Lang } from '../utils/i18n';
import { AnimatedMetricNumber } from './AnimatedMetricNumber';
import {
  PlatformComparisonBars,
  ViewsTrendChart,
} from './Charts';
import type { NavRoute } from './Sidebar';

interface OverviewViewProps {
  lang?: Lang;
  dataMode: DataMode;
  liveDiagnosticsSlot?: ReactNode;
  items: ContentItem[];
  kpis: {
    totalViews: number;
    avgEngagementRate: number;
    totalFollowerGrowth: number | null;
    followerGrowthSince: string | null;
    publishedCount: number;
    bestContent: ContentItem | null;
    connectedPlatformCount: number;
  };
  trendSeries: DailyTrendPoint[];
  /** Views gained per day, recorded by the database. */
  viewGainSeries: DailyTrendPoint[];
  platformComparison: PlatformComparisonMetric[];
  pillarBreakdown: PillarBreakdownMetric[];
  hookRows: HookPerformanceRow[];
  contentDna: ContentDNASummary;
  audienceWants: AudienceWantItem[];
  onSelectContent: (item: ContentItem) => void;
  onNavigate: (route: NavRoute) => void;
}

const FIVE_PLATFORMS: Array<{
  id: Platform | 'facebook';
  label: string;
  dotClass: string;
  ringClass: string;
  isComingSoon?: boolean;
}> = [
  { id: 'tiktok', label: 'TikTok', dotClass: 'bg-cyan-500', ringClass: 'hover:border-cyan-400/60' },
  { id: 'instagram', label: 'Instagram', dotClass: 'bg-pink-500', ringClass: 'hover:border-pink-400/60' },
  { id: 'youtube', label: 'YouTube', dotClass: 'bg-red-500', ringClass: 'hover:border-red-400/60' },
  { id: 'threads', label: 'Threads', dotClass: 'bg-slate-800', ringClass: 'hover:border-slate-400' },
  {
    id: 'facebook',
    label: 'Facebook',
    dotClass: 'bg-blue-500',
    ringClass: 'hover:border-blue-300',
    isComingSoon: true,
  },
];

const KPI_CARD_CLASSES =
  'bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-2 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all hover:border-emerald-300/70';

export function OverviewView({
  lang = 'id',
  items,
  kpis,
  trendSeries,
  viewGainSeries,
  platformComparison,
  pillarBreakdown,
  hookRows,
  contentDna,
  audienceWants,
  onSelectContent,
  onNavigate,
}: OverviewViewProps) {
  const t = COPY[lang];
  const isId = lang === 'id';
  const [trendMode, setTrendMode] = useState<'publish' | 'gain'>('publish');

  const topRanked = [...items]
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
    .slice(0, 5);

  const facebookFromIg = items.filter(
    (i) => i.platform === 'instagram' && typeof i.facebookViews === 'number'
  );
  const facebookViewsTotal = facebookFromIg.reduce((sum, i) => sum + (i.facebookViews ?? 0), 0);
  const algoSignals = useMemo(() => computeFullAlgorithmSignals(items), [items]);
  const topPlatform = useMemo(() => {
    const connected = platformComparison.filter((p) => p.connected && p.totalViews > 0);
    if (connected.length === 0) return null;
    return [...connected].sort((a, b) => b.totalViews - a.totalViews)[0];
  }, [platformComparison]);
  const topPlatformSharePct =
    topPlatform && kpis.totalViews > 0
      ? Math.round((topPlatform.totalViews / kpis.totalViews) * 100)
      : null;

  const bestSlot = algoSignals.postingTimes.bestSlot;
  const bestTimeLabel = bestSlot
    ? `${DAY_FULL_LABELS[lang][bestSlot.dayIndex]}, ${TIME_SLOTS[bestSlot.slotIndex].range} WIB`
    : 'N/A';

  const activeTrendSeries = trendMode === 'gain' ? viewGainSeries : trendSeries;

  return (
    <div className="space-y-6">
      {/* 1. Five-Platform Snapshot Strip (General -> Drill down) */}
      <section aria-label={t.overview.stripTitle} className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold font-display text-slate-900">
              {t.overview.stripTitle}
            </h2>
            <p className="text-xs text-slate-500">{t.overview.stripSub}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('connections-accounts')}
            className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1"
          >
            <span>{t.overview.manageConnections}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {FIVE_PLATFORMS.map((meta) => {
            const stats =
              meta.id === 'facebook'
                ? undefined
                : platformComparison.find((p) => p.platform === meta.id);
            const isConnected = Boolean(stats?.connected);

            return (
              <button
                key={meta.id}
                type="button"
                onClick={() => {
                  if (meta.isComingSoon) {
                    onNavigate('connections-accounts');
                    return;
                  }
                  onNavigate(
                    isConnected
                      ? (`analytics-${meta.id}` as NavRoute)
                      : 'connections-accounts'
                  );
                }}
                className={`text-left bg-white border border-slate-200/80 rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:-translate-y-0.5 hover:shadow-sm ${meta.ringClass} flex flex-col justify-between gap-2.5`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />
                    <span>{meta.label}</span>
                  </span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      meta.isComingSoon
                        ? 'bg-blue-300'
                        : isConnected
                          ? 'bg-emerald-500'
                          : 'bg-slate-300'
                    }`}
                  />
                </div>

                {meta.isComingSoon && facebookFromIg.length > 0 ? (
                  <div className="space-y-0.5">
                    <div className="text-lg font-bold font-mono-num text-slate-900 leading-tight">
                      {formatCompactNumber(facebookViewsTotal)}
                    </div>
                    <div className="text-[10.5px] text-slate-500 truncate">
                      {isId ? 'Tayangan dari share IG' : 'Views from IG shares'}
                    </div>
                  </div>
                ) : meta.isComingSoon ? (
                  <div className="space-y-0.5">
                    <div className="text-[11px] font-semibold text-blue-600">
                      {t.status.comingSoon}
                    </div>
                    <div className="text-[10.5px] text-slate-400">
                      {isId ? 'Crosspost via IG aktif' : 'Crosspost via IG'}
                    </div>
                  </div>
                ) : isConnected && stats ? (
                  <div className="space-y-0.5">
                    <div className="text-lg font-bold font-mono-num text-slate-900 leading-tight">
                      {formatCompactNumber(stats.totalViews)}
                    </div>
                    <div className="text-[10.5px] text-slate-500 truncate">
                      {formatCompactNumber(stats.followers)} {t.overview.followersLabel} ·{' '}
                      {stats.postCount} {t.overview.postsLabel}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    <div className="text-[11px] font-semibold text-slate-400">
                      {t.status.disconnected}
                    </div>
                    <div className="text-[10.5px] text-emerald-600 font-medium">
                      + {t.status.connectAction}
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Clean 4-Card Creator KPI Strip */}
      <section aria-label="Ringkasan metrik utama">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className={KPI_CARD_CLASSES}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                {t.overview.kpiViews}
              </span>
              <span className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                <Eye className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl sm:text-[26px] font-bold font-mono-num text-slate-900 tracking-tight">
              <AnimatedMetricNumber value={kpis.totalViews} format="compact" />
            </div>
            <div className="text-[11.5px] text-slate-500">{t.overview.kpiSubViews}</div>
          </div>

          <div className={KPI_CARD_CLASSES}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                {t.overview.kpiEngagement}
              </span>
              <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl sm:text-[26px] font-bold font-mono-num text-emerald-600 tracking-tight">
              <AnimatedMetricNumber value={kpis.avgEngagementRate} format="percent" />
            </div>
            <div className="text-[11.5px] text-slate-500">{t.overview.kpiSubEng}</div>
          </div>

          <div className={KPI_CARD_CLASSES}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                {t.overview.kpiFollowers}
              </span>
              <span className="w-7 h-7 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
                <Users className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl sm:text-[26px] font-bold font-mono-num text-slate-900 tracking-tight">
              {kpis.totalFollowerGrowth === null ? (
                <span className="text-slate-400">N/A</span>
              ) : (
                <AnimatedMetricNumber
                  value={kpis.totalFollowerGrowth}
                  format="compact"
                  prefix={kpis.totalFollowerGrowth >= 0 ? '+' : ''}
                />
              )}
            </div>
            <div className="text-[11.5px] text-slate-500">
              {kpis.followerGrowthSince
                ? `${isId ? 'Sejak' : 'Since'} ${formatShortDate(kpis.followerGrowthSince)}`
                : isId
                  ? 'Butuh min. 2 hari pencatatan'
                  : 'Needs at least 2 recorded days'}
            </div>
          </div>

          <div className={KPI_CARD_CLASSES}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                {t.overview.kpiPosts}
              </span>
              <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Film className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl sm:text-[26px] font-bold font-mono-num text-slate-900 tracking-tight">
              <AnimatedMetricNumber value={kpis.publishedCount} format="integer" />
            </div>
            <div className="text-[11.5px] text-slate-500">
              {kpis.bestContent ? (
                <button
                  type="button"
                  onClick={() => onSelectContent(kpis.bestContent!)}
                  className="text-emerald-600 hover:underline truncate max-w-full block text-left font-medium"
                >
                  {t.overview.bestLabel}: {kpis.bestContent.title}
                </button>
              ) : (
                t.overview.kpiSubPosts
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Real-Data Highlight Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#090E1A] via-[#0F172A] to-[#0D2B28] text-white p-6 shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-emerald-500/20 blur-3xl"
        />
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-8 space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
              <Flame className="w-3.5 h-3.5" />
              <span>{t.overview.highlightBadge}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold font-display text-white leading-snug tracking-tight">
              {items.length === 0
                ? t.overview.highlightEmptyTitle
                : topPlatform && topPlatformSharePct !== null
                  ? isId
                    ? `${platformLabel(topPlatform.platform)} menyumbang ${topPlatformSharePct}% total tayanganmu${
                        bestSlot ? ` · Jam terkuat: ${bestTimeLabel}` : ''
                      }.`
                    : `${platformLabel(topPlatform.platform)} drives ${topPlatformSharePct}% of your total views${
                        bestSlot ? ` · Peak window: ${bestTimeLabel}` : ''
                      }.`
                  : t.overview.highlightEmptyTitle}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
              {items.length === 0 ? (
                t.overview.highlightEmptyBody
              ) : (
                <>
                  {isId ? 'Format terbaik saat ini:' : 'Strongest format:'}{' '}
                  <span className="font-semibold text-emerald-300">
                    {algoSignals.bestFormat?.type ?? 'N/A'}
                  </span>
                  {algoSignals.hashtags.topHashtags.length > 0 && (
                    <>
                      {' '}· {isId ? 'Hashtag terkuat:' : 'Top hashtag:'}{' '}
                      <span className="font-mono-num font-semibold text-white">
                        {algoSignals.hashtags.topHashtags[0].tag}
                      </span>
                    </>
                  )}
                  {algoSignals.titleKeywords.topKeywords.length > 0 && (
                    <>
                      {' '}· {isId ? 'Keyword judul:' : 'Top keyword:'}{' '}
                      <span className="font-semibold text-white">
                        &ldquo;{algoSignals.titleKeywords.topKeywords[0].keyword}&rdquo;
                      </span>
                    </>
                  )}
                </>
              )}
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-2.5">
            <button
              type="button"
              onClick={() =>
                onNavigate(items.length === 0 ? 'connections-accounts' : 'content-dna')
              }
              className="px-4 py-2 bg-emerald-400 text-[#090E1A] text-xs font-bold rounded-xl hover:bg-emerald-300 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {items.length === 0
                  ? t.overview.highlightEmptyCta
                  : isId
                    ? 'Lihat Pola Algoritma'
                    : 'View Algorithm Signals'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('analytics-cross-platform')}
              className="px-4 py-2 border border-white/20 bg-white/5 text-white text-xs font-medium rounded-xl hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              {t.overview.highlightCompareCta}
            </button>
          </div>
        </div>
      </section>

      {/* 4. Visual Analytics Bento Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 studio-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900">
                {t.overview.trendTitle}
              </h3>
              <p className="text-xs text-slate-500">{t.overview.trendSub}</p>
            </div>
            <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/70">
              <button
                type="button"
                onClick={() => setTrendMode('publish')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all ${
                  trendMode === 'publish'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {isId ? 'Per Posting' : 'By Publish Date'}
              </button>
              <button
                type="button"
                onClick={() => setTrendMode('gain')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all ${
                  trendMode === 'gain'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {isId ? 'Kenaikan Harian' : 'Daily Gain'}
              </button>
            </div>
          </div>
          <ViewsTrendChart data={activeTrendSeries} lang={lang} />
        </div>

        <div className="xl:col-span-5 studio-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900">
                {t.overview.comparisonTitle}
              </h3>
              <p className="text-xs text-slate-500">{t.overview.comparisonSub}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics-cross-platform')}
              className="text-xs font-semibold text-emerald-600 hover:underline whitespace-nowrap"
            >
              {t.overview.viewDetail}
            </button>
          </div>
          <PlatformComparisonBars platforms={platformComparison} lang={lang} />
        </div>
      </div>

      {/* 5. Content & Audience Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 studio-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900">
                {isId ? 'Sinyal Algoritma Cepat' : 'Quick Algorithm Signals'}
              </h3>
              <p className="text-xs text-slate-500">
                {isId
                  ? 'Panduan cepat untuk konten berikutnya'
                  : 'Quick cheat-sheet for your next post'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('content-dna')}
              className="text-xs font-semibold text-emerald-600 hover:underline whitespace-nowrap"
            >
              {t.overview.viewDetail}
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 inline-flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isId ? 'Jam Terbaik' : 'Best Time'}</span>
              </span>
              <span className="font-semibold text-slate-900 text-right">{bestTimeLabel}</span>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 inline-flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-sky-600" />
                <span>{isId ? 'Format & Durasi' : 'Format & Length'}</span>
              </span>
              <span className="font-semibold text-slate-900 text-right">
                {algoSignals.bestFormat?.type ?? 'N/A'}
                {algoSignals.duration.bestBucket ? ` · ${algoSignals.duration.bestBucket.id}` : ''}
              </span>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-1.5">
              <div className="text-slate-500 inline-flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5 text-pink-500" />
                <span>{isId ? 'Top Hashtag' : 'Top Hashtags'}</span>
              </div>
              {algoSignals.hashtags.topHashtags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {algoSignals.hashtags.topHashtags.slice(0, 4).map((h) => (
                    <span
                      key={h.tag}
                      className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-medium text-slate-800"
                    >
                      {h.tag}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="text-slate-400 font-mono-num">N/A</div>
              )}
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 flex items-center justify-between gap-2">
              <span className="text-slate-500">
                {isId ? 'Ritme Upload' : 'Upload Cadence'}
              </span>
              <span className="font-mono-num font-bold text-emerald-700">
                {algoSignals.postingTimes.cadencePerWeek !== null
                  ? `${algoSignals.postingTimes.cadencePerWeek}x / ${isId ? 'minggu' : 'week'}`
                  : 'N/A'}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 studio-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900">
                {t.overview.topContentTitle}
              </h3>
              <p className="text-xs text-slate-500">{t.overview.topContentSub}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('content-top')}
              className="text-xs font-semibold text-emerald-600 hover:underline whitespace-nowrap"
            >
              {t.overview.seeAll}
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {topRanked.length === 0 ? (
              <div className="py-6 text-xs text-slate-500">{t.overview.noPostsYet}</div>
            ) : (
              topRanked.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectContent(item)}
                  className="w-full py-2.5 flex items-center gap-3 text-left hover:bg-slate-50 rounded-xl px-2 -mx-2 transition-colors"
                >
                  <span className="w-6 h-6 rounded-md bg-slate-100 text-[11px] font-mono-num font-bold text-slate-700 flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  {item.thumbnailUrl ? (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-12 h-9 object-cover rounded-lg shrink-0 bg-slate-100 ring-1 ring-slate-200/70"
                    />
                  ) : (
                    <div className="w-12 h-9 rounded-lg bg-slate-100 shrink-0 flex items-center justify-center text-[10px] font-bold text-slate-400">
                      {platformLabel(item.platform).slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {platformLabel(item.platform)} · {formatShortDate(item.publishedAt)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono-num font-bold text-slate-900">
                      {formatCompactNumber(item.views)}
                    </div>
                    <div className="text-[11px] font-mono-num font-medium text-emerald-600">
                      {item.engagementRate !== null ? `${item.engagementRate}%` : '—'}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-3 studio-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900">
                {t.overview.audienceTitle}
              </h3>
              <p className="text-xs text-slate-500">{t.overview.audienceSub}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('audience-questions')}
              className="text-xs font-semibold text-emerald-600 hover:underline whitespace-nowrap"
            >
              {t.overview.viewDetail}
            </button>
          </div>

          <div className="space-y-3">
            {audienceWants.length === 0 ? (
              <div className="py-6 text-xs text-slate-500">{t.overview.noQuestionsYet}</div>
            ) : (
              audienceWants.map((want) => (
                <div key={want.rank} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900 truncate">
                      {want.rank}. {want.topic}
                    </span>
                    <span className="font-mono-num text-emerald-600 font-bold shrink-0">
                      {want.sharePct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500"
                      style={{ width: `${Math.min(100, Math.max(8, want.sharePct * 2.5))}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 line-clamp-2">
                    &ldquo;{want.exampleQuestion}&rdquo;
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
