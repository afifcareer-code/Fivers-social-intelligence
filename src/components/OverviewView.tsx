import { ArrowUpRight, Flame, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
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
    totalFollowerGrowth: number;
    publishedCount: number;
    bestContent: ContentItem | null;
    connectedPlatformCount: number;
  };
  trendSeries: DailyTrendPoint[];
  platformComparison: PlatformComparisonMetric[];
  pillarBreakdown: PillarBreakdownMetric[];
  hookRows: HookPerformanceRow[];
  contentDna: ContentDNASummary;
  audienceWants: AudienceWantItem[];
  onSelectContent: (item: ContentItem) => void;
  onNavigate: (route: NavRoute) => void;
}

const KPI_CARD_CLASSES =
  'group bg-white border border-[#0F2419]/10 rounded-xl p-4 space-y-1.5 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-[#2D6A4F]/35 hover:bg-[#FCFBF8] hover:shadow-[0_6px_18px_-8px_rgba(15,36,25,0.14)] motion-reduce:transition-none motion-reduce:hover:translate-y-0';

export function OverviewView({
  dataMode,
  liveDiagnosticsSlot,
  items,
  kpis,
  trendSeries,
  platformComparison,
  pillarBreakdown,
  hookRows,
  contentDna,
  audienceWants,
  onSelectContent,
  onNavigate,
}: OverviewViewProps) {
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

      {/* KPI Strip — Section 19 */}
      <section aria-label="Key performance indicators">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          <div className={KPI_CARD_CLASSES}>
            <div className="text-xs text-[#4A5D52] transition-colors duration-200 group-hover:text-[#0F2419]">
              Total Views
            </div>
            <div className="text-2xl font-bold font-mono-num text-[#0F2419]">
              <AnimatedMetricNumber value={kpis.totalViews} format="compact" />
            </div>
            <div className="text-[11px] text-[#4A5D52]">
              {dataMode === 'live'
                ? `Live OAuth API · ${kpis.connectedPlatformCount}/3 connected`
                : `First-party API total · ${kpis.connectedPlatformCount} platforms`}
            </div>
          </div>

          <div className={KPI_CARD_CLASSES}>
            <div className="text-xs text-[#4A5D52] transition-colors duration-200 group-hover:text-[#0F2419]">
              Avg Engagement Rate
            </div>
            <div className="text-2xl font-bold font-mono-num text-[#2D6A4F]">
              <AnimatedMetricNumber value={kpis.avgEngagementRate} format="percent" />
            </div>
            <div className="text-[11px] text-[#4A5D52]">
              Derived (reach/views normalized)
            </div>
          </div>

          <div className={KPI_CARD_CLASSES}>
            <div className="text-xs text-[#4A5D52] transition-colors duration-200 group-hover:text-[#0F2419]">
              Follower Growth
            </div>
            <div className="text-2xl font-bold font-mono-num text-[#0F2419]">
              <AnimatedMetricNumber
                value={kpis.totalFollowerGrowth}
                format="compact"
                prefix="+"
              />
            </div>
            <div className="text-[11px] text-[#4A5D52]">
              {items.length === 0
                ? 'Waiting for connected OAuth metrics'
                : 'TikTok & YouTube attributed'}
            </div>
          </div>

          <div className={KPI_CARD_CLASSES}>
            <div className="text-xs text-[#4A5D52] transition-colors duration-200 group-hover:text-[#0F2419]">
              Published Content
            </div>
            <div className="text-2xl font-bold font-mono-num text-[#0F2419]">
              <AnimatedMetricNumber value={kpis.publishedCount} format="integer" />
            </div>
            <div className="text-[11px] text-[#4A5D52]">
              {items.length === 0
                ? 'No live posts synced yet'
                : `${analyzedCount}/${items.length} analyzed via Gemini`}
            </div>
          </div>

          <div className={KPI_CARD_CLASSES}>
            <div className="text-xs text-[#4A5D52] transition-colors duration-200 group-hover:text-[#0F2419] flex items-center justify-between gap-2">
              <span>Best Performing Content</span>
              {kpis.bestContent && (
                <ArrowUpRight className="w-3.5 h-3.5 text-[#4A5D52] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#2D6A4F]" />
              )}
            </div>
            {kpis.bestContent ? (
              <button
                type="button"
                onClick={() => onSelectContent(kpis.bestContent!)}
                className="text-left block w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D6A4F]/40 rounded-md"
              >
                <div className="text-sm font-semibold text-[#0F2419] group-hover:text-[#2D6A4F] transition-colors duration-200 line-clamp-1">
                  {kpis.bestContent.title}
                </div>
                <div className="text-xs font-mono-num text-[#8B5E3C] mt-1">
                  <AnimatedMetricNumber
                    value={kpis.bestContent.views ?? 0}
                    format="compact"
                  />{' '}
                  views · {platformLabel(kpis.bestContent.platform)}
                </div>
              </button>
            ) : (
              <div className="text-sm text-[#4A5D52]">No published posts</div>
            )}
          </div>
        </div>
      </section>

      {/* Prominent AI Executive Insight — Section 19 & 22 */}
      <section
        aria-label="AI period insight"
        className="bg-[#0F2419] text-[#F5F0E8] rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
      >
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center gap-2 text-xs text-[#F4A522] font-medium">
            <Flame className="w-4 h-4" />
            <span>This Period · AI Interpretation</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#F5F0E8]/70">
              {items.length > 0
                ? `Based on ${items.length} synced videos`
                : 'Live mode · 0 videos synced yet'}
            </span>
          </div>
          <h2 className="text-xl font-bold font-display text-white leading-snug">
            {topPillar
              ? `${topPillar.pillar} educational content drove ${topPillar.shareOfViewsPct}% of UripTani views, led by ${contentDna.hook} hooks.`
              : 'No live content synced yet — connect at least one platform to generate real insights.'}
          </h2>
          <p className="text-sm text-[#F5F0E8]/85 leading-relaxed">
            {items.length === 0 ? (
              'Demo data is strictly separated from Data Live. Connect TikTok, Instagram, or YouTube above once server OAuth credentials are configured, or switch to the Data Demo tab to inspect preloaded @urip.tani analytics.'
            ) : questionHook && statementHook ? (
              <>
                Question-based hooks averaged{' '}
                <span className="font-mono-num text-[#F4A522]">
                  {formatCompactNumber(questionHook.avgViews)}
                </span>{' '}
                views and{' '}
                <span className="font-mono-num text-[#F4A522]">
                  {questionHook.avgRetention ?? 'N/A'}%
                </span>{' '}
                retention ({questionHook.sampleSize} videos), outperforming statement hooks at{' '}
                <span className="font-mono-num">
                  {formatCompactNumber(statementHook.avgViews)}
                </span>{' '}
                views ({statementHook.sampleSize} videos).
              </>
            ) : (
              `Top-performing Content DNA favors ${contentDna.duration} ${contentDna.format} videos around ${contentDna.bestTopic}.`
            )}
          </p>
        </div>

        <div className="lg:col-span-4 flex flex-col gap-3 lg:items-end">
          <div className="text-xs text-[#F5F0E8]/80 lg:text-right">
            {items.length === 0
              ? 'Recommended next step: Run Live Health Check or connect OAuth in Social Accounts.'
              : `Recommended next step: Increase practical poultry feed & startup-cost shorts at ${contentDna.duration}.`}
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('ai-strategy')}
              className="px-4 py-2 bg-[#F4A522] text-[#0F2419] text-xs font-semibold rounded-lg hover:bg-[#F4A522]/90 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Open Strategy Generator</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ai-analyst')}
              className="px-4 py-2 border border-white/20 text-white text-xs font-medium rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              Ask AI Analyst
            </button>
          </div>
        </div>
      </section>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold font-display text-[#0F2419]">
                Performance Trend
              </h3>
              <p className="text-xs text-[#4A5D52]">
                Daily views by publish date across connected channels
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics-cross-platform')}
              className="text-xs font-medium text-[#2D6A4F] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Cross-platform detail</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <ViewsTrendChart data={trendSeries} />
        </div>

        <div className="xl:col-span-5 bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold font-display text-[#0F2419]">
                Platform Comparison
              </h3>
              <p className="text-xs text-[#4A5D52]">
                Normalized with explicit ER basis per platform API
              </p>
            </div>
          </div>
          <PlatformComparisonBars platforms={platformComparison} />
        </div>
      </div>

      {/* Bottom Grid: Content Pillars, Top Content, Audience Topics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold font-display text-[#0F2419]">
              Content Pillars
            </h3>
            <p className="text-xs text-[#4A5D52]">
              Share of views &amp; engagement by UripTani pillar
            </p>
          </div>
          <ContentPillarChart pillars={pillarBreakdown} />
        </div>

        <div className="lg:col-span-5 bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold font-display text-[#0F2419]">
                Top Content
              </h3>
              <p className="text-xs text-[#4A5D52]">
                Click any video for full AI diagnostics
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('content-top')}
              className="text-xs font-medium text-[#2D6A4F] hover:underline whitespace-nowrap"
            >
              View all
            </button>
          </div>

          <div className="divide-y divide-[#0F2419]/8">
            {topRanked.length === 0 ? (
              <div className="py-6 text-xs text-[#4A5D52]">
                No synced posts yet. Connect a live account above or switch to Data Demo to inspect sample posts.
              </div>
            ) : (
              topRanked.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectContent(item)}
                  className="w-full py-2.5 flex items-center gap-3 text-left hover:bg-[#FAF7F2] rounded-lg px-1.5 -mx-1.5 transition-colors"
                >
                  <span className="w-5 text-xs font-mono-num font-semibold text-[#8B5E3C] shrink-0">
                    #{idx + 1}
                  </span>
                  <img
                    src={item.thumbnailUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-14 h-10 object-cover rounded-md shrink-0 bg-[#F5F0E8]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[#0F2419] truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[#4A5D52] truncate">
                      {platformLabel(item.platform)} · {item.analysis?.hookType ?? 'Unanalyzed'} ·{' '}
                      {formatShortDate(item.publishedAt)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono-num font-semibold text-[#0F2419]">
                      {formatCompactNumber(item.views)}
                    </div>
                    <div className="text-[11px] font-mono-num text-[#2D6A4F]">
                      {item.engagementRate !== null ? `${item.engagementRate}% ER` : 'N/A'}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-3 bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold font-display text-[#0F2419]">
                Audience Wants
              </h3>
              <p className="text-xs text-[#4A5D52]">
                Recurring comment questions
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('audience-questions')}
              className="text-xs font-medium text-[#2D6A4F] hover:underline whitespace-nowrap"
            >
              Details
            </button>
          </div>

          <div className="divide-y divide-[#0F2419]/8">
            {audienceWants.length === 0 ? (
              <div className="py-6 text-xs text-[#4A5D52]">
                No audience comment questions synced yet.
              </div>
            ) : (
              audienceWants.map((want) => (
                <div key={want.rank} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0F2419]">
                      {want.rank}. {want.topic}
                    </span>
                    <span className="font-mono-num text-[#2D6A4F] font-semibold">
                      {want.sharePct}%
                    </span>
                  </div>
                  <p className="text-[11px] text-[#4A5D52] line-clamp-2">
                    "{want.exampleQuestion}"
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
