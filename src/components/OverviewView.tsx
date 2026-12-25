import {
  Activity,
  ArrowUpRight,
  Award,
  Eye,
  Film,
  Flame,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type {
  AudienceWantItem,
  ContentDNASummary,
  ContentItem,
  DailyTrendPoint,
  DataMode,
  HookPerformanceRow,
  PillarBreakdownMetric,
  PlatformComparisonMetric,
} from '../types/uripTani';
import {
  formatCompactNumber,
  formatShortDate,
  platformLabel,
} from '../utils/formatters';
import { PLATFORMS } from '../utils/platforms';
import { AnimatedMetricNumber } from './AnimatedMetricNumber';
import {
  ContentPillarChart,
  PlatformComparisonBars,
  ViewsTrendChart,
} from './Charts';
import type { NavRoute } from './Sidebar';

interface OverviewViewProps {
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

const TREND_MODES = [
  { id: 'publish', label: 'Per tanggal posting' },
  { id: 'gain', label: 'Tambahan per hari' },
] as const;

const KPI_CARD_CLASSES =
  'group bg-white border border-slate-200/80 rounded-2xl p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-emerald-400/50 hover:shadow-[0_10px_24px_-12px_rgba(16,185,129,0.28)] motion-reduce:transition-none motion-reduce:hover:translate-y-0';

export function OverviewView({
  dataMode,
  liveDiagnosticsSlot,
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
  const [selectedTrend, setTrendMode] = useState<'publish' | 'gain'>('publish');
  const trendMode = dataMode === 'live' ? selectedTrend : 'publish';
  const topRanked = [...items]
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
    .slice(0, 5);

  const questionHook = hookRows.find((h) => h.hookType === 'Question');
  const statementHook = hookRows.find((h) => h.hookType === 'Statement');
  const topPillar = pillarBreakdown[0];
  const analyzedCount = items.filter((i) => i.analyzed).length;

  return (
    <div className="space-y-6">
      {liveDiagnosticsSlot}

      {/* KPI Command Strip */}
      <section aria-label="Key performance indicators">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          <div className={KPI_CARD_CLASSES}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Total Views</span>
              <span className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                <Eye className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-bold font-mono-num text-slate-900 tracking-tight">
              <AnimatedMetricNumber value={kpis.totalViews} format="compact" />
            </div>
            <div className="text-[11px] text-slate-500">
              {dataMode === 'live'
                ? `Live API · ${kpis.connectedPlatformCount}/${PLATFORMS.length} active`
                : `Demo snapshot · ${kpis.connectedPlatformCount} platforms`}
            </div>
          </div>

          <div className={KPI_CARD_CLASSES}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Avg Engagement</span>
              <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-bold font-mono-num text-emerald-600 tracking-tight">
              <AnimatedMetricNumber value={kpis.avgEngagementRate} format="percent" />
            </div>
            <div className="text-[11px] text-slate-500">
              Normalized (reach / views)
            </div>
          </div>

          <div className={KPI_CARD_CLASSES}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Follower Growth</span>
              <span className="w-7 h-7 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
                <Users className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-bold font-mono-num text-slate-900 tracking-tight">
              {kpis.totalFollowerGrowth === null ? (
                <span className="text-slate-400">–</span>
              ) : (
                <AnimatedMetricNumber
                  value={kpis.totalFollowerGrowth}
                  format="compact"
                  prefix={kpis.totalFollowerGrowth > 0 ? '+' : ''}
                />
              )}
            </div>
            <div className="text-[11px] text-slate-500">
              {items.length === 0
                ? 'Hubungkan akun dulu'
                : kpis.totalFollowerGrowth === null
                  ? 'Mulai terhitung setelah sync di hari kedua'
                  : kpis.followerGrowthSince
                    ? `Sejak ${formatShortDate(kpis.followerGrowthSince)}`
                    : 'Dari data per konten'}
            </div>
          </div>

          <div className={KPI_CARD_CLASSES}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Published Posts</span>
              <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Film className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-bold font-mono-num text-slate-900 tracking-tight">
              <AnimatedMetricNumber value={kpis.publishedCount} format="integer" />
            </div>
            <div className="text-[11px] text-slate-500">
              {items.length === 0
                ? '0 live posts synced yet'
                : `${analyzedCount}/${items.length} analyzed`}
            </div>
          </div>

          <div className={KPI_CARD_CLASSES}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">Top Performer</span>
              <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Award className="w-3.5 h-3.5" />
              </span>
            </div>
            {kpis.bestContent ? (
              <button
                type="button"
                onClick={() => onSelectContent(kpis.bestContent!)}
                className="text-left block w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 rounded-md"
              >
                <div className="text-sm font-semibold text-slate-900 group-hover:text-emerald-600 transition-colors line-clamp-1">
                  {kpis.bestContent.title}
                </div>
                <div className="text-xs font-mono-num text-slate-500 mt-1 flex items-center justify-between gap-1">
                  <span>
                    <AnimatedMetricNumber
                      value={kpis.bestContent.views ?? 0}
                      format="compact"
                    />{' '}
                    views · {platformLabel(kpis.bestContent.platform)}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </button>
            ) : (
              <div className="text-sm text-slate-400">No published posts</div>
            )}
          </div>
        </div>
      </section>

      {/* Modern Obsidian Command Banner */}
      <section
        aria-label="Period summary insight"
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#0D2B28] text-white p-6 shadow-md"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-[#10B981]/20 blur-3xl"
        />
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#10B981]/15 text-[#34D399] border border-[#10B981]/30">
              <Flame className="w-3.5 h-3.5" />
              <span>Executive Analytics Pulse</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-200 font-mono-num">
                {items.length} posts indexed
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-display text-white leading-snug tracking-tight">
              {topPillar
                ? `${topPillar.pillar} content leads with ${topPillar.shareOfViewsPct}% of total views — powered by ${contentDna.hook} hooks.`
                : 'Connect your social accounts to unlock live cross-platform analytics.'}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
              {items.length === 0 ? (
                'Connect YouTube, Instagram, Threads, or TikTok above to see real metrics.'
              ) : questionHook && statementHook ? (
                <>
                  Question hooks averaged{' '}
                  <span className="font-mono-num font-semibold text-[#34D399]">
                    {formatCompactNumber(questionHook.avgViews)}
                  </span>{' '}
                  views &amp;{' '}
                  <span className="font-mono-num font-semibold text-[#34D399]">
                    {questionHook.avgRetention === null ? 'N/A' : `${questionHook.avgRetention}%`}
                  </span>{' '}
                  retention ({questionHook.sampleSize} posts), compared with statement hooks at{' '}
                  <span className="font-mono-num text-white">
                    {formatCompactNumber(statementHook.avgViews)}
                  </span>{' '}
                  views.
                </>
              ) : (
                `Top-performing pattern favors ${contentDna.duration} ${contentDna.format} videos around ${contentDna.bestTopic}.`
              )}
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-3 lg:items-end">
            <div className="text-xs text-slate-300 lg:text-right flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#34D399]" />
              <span>
                {items.length === 0
                  ? 'Next step: connect an account'
                  : `Sweet spot format: ${contentDna.duration}`}
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('connections-accounts')}
                className="px-4 py-2 bg-[#10B981] text-[#0B1120] text-xs font-bold rounded-xl hover:bg-[#34D399] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Manage Accounts</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('analytics-cross-platform')}
                className="px-4 py-2 border border-white/20 bg-white/5 text-white text-xs font-medium rounded-xl hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                Cross-Platform
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 studio-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900">
                Performance Trend
              </h3>
              <p className="text-xs text-slate-500">
                {trendMode === 'gain'
                  ? 'Views baru yang didapat setiap hari'
                  : 'Total views, dikelompokkan menurut tanggal posting'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics-cross-platform')}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Cross-platform detail</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {dataMode === 'live' && (
            <div className="inline-flex bg-slate-100 p-0.5 rounded-lg" role="group" aria-label="Pilih data grafik">
              {TREND_MODES.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={trendMode === id}
                  onClick={() => setTrendMode(id)}
                  className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    trendMode === id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {trendMode === 'gain' && viewGainSeries.length === 0 ? (
            <p className="text-sm text-slate-500 py-16 text-center">
              Belum ada riwayat harian. Grafik ini mulai terisi sehari setelah data pertama tersimpan di database.
            </p>
          ) : (
            <ViewsTrendChart data={trendMode === 'gain' ? viewGainSeries : trendSeries} />
          )}
        </div>

        <div className="xl:col-span-5 studio-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900">
                Platform Comparison
              </h3>
              <p className="text-xs text-slate-500">
                Normalized with explicit ER basis per platform API
              </p>
            </div>
          </div>
          <PlatformComparisonBars platforms={platformComparison} />
        </div>
      </div>

      {/* Bottom Grid: Content Pillars, Top Content, Audience Wants */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 studio-card p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold font-display text-slate-900">
              Content Pillars
            </h3>
            <p className="text-xs text-slate-500">
              Share of views &amp; engagement by pillar
            </p>
          </div>
          <ContentPillarChart pillars={pillarBreakdown} />
        </div>

        <div className="lg:col-span-5 studio-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold font-display text-slate-900">
                Top Content
              </h3>
              <p className="text-xs text-slate-500">
                Click any post for detailed metrics
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('content-top')}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 whitespace-nowrap"
            >
              View all
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {topRanked.length === 0 ? (
              <div className="py-6 text-xs text-slate-500">
                No synced posts yet. Connect a live account above.
              </div>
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
                  <img
                    src={item.thumbnailUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-14 h-10 object-cover rounded-lg shrink-0 bg-slate-100 ring-1 ring-slate-200/70"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {platformLabel(item.platform)} · {item.analysis?.hookType ?? 'Unanalyzed'} ·{' '}
                      {formatShortDate(item.publishedAt)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono-num font-bold text-slate-900">
                      {formatCompactNumber(item.views)}
                    </div>
                    <div className="text-[11px] font-mono-num font-medium text-emerald-600">
                      {item.engagementRate !== null ? `${item.engagementRate}% ER` : 'N/A'}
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
                Audience Wants
              </h3>
              <p className="text-xs text-slate-500">
                Recurring comment questions
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('audience-questions')}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 whitespace-nowrap"
            >
              Details
            </button>
          </div>

          <div className="space-y-3">
            {audienceWants.length === 0 ? (
              <div className="py-6 text-xs text-slate-500">
                No audience comment questions synced yet.
              </div>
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
                      className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#0EA5E9]"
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
