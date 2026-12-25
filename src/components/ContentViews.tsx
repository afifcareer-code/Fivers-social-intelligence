import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  ContentDNASummary,
  ContentItem,
  ContentSortField,
  HookPerformanceRow,
  ParentPillar,
  Platform,
  TimeframeFilter,
  UnderperformingItem,
} from '../types/uripTani';
import { filterAndSortContent } from '../utils/analyticsEngine';
import {
  formatCompactNumber,
  formatDuration,
  formatPercent,
  formatShortDate,
  platformLabel,
} from '../utils/formatters';

interface ContentListViewProps {
  mode: 'all' | 'top';
  dataMode?: 'demo' | 'live';
  items: ContentItem[];
  onSelectContent: (item: ContentItem) => void;
}

export function ContentListView({
  mode,
  dataMode = 'demo',
  items,
  onSelectContent,
}: ContentListViewProps) {
  const [timeframe, setTimeframe] = useState<TimeframeFilter>('all');
  const [platform, setPlatform] = useState<Platform | 'all'>('all');
  const [pillar, setPillar] = useState<ParentPillar | 'all'>('all');
  const [contentType, setContentType] = useState<ContentItem['contentType'] | 'all'>('all');
  const [sortBy, setSortBy] = useState<ContentSortField>('views');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(
    () =>
      filterAndSortContent(items, {
        timeframe,
        platform,
        pillar,
        contentType,
        searchQuery,
        sortBy,
        sortDir: 'desc',
        referenceDateIso:
          dataMode === 'demo' ? '2026-12-14T23:59:59Z' : undefined,
      }),
    [items, timeframe, platform, pillar, contentType, searchQuery, sortBy, dataMode]
  );

  const timeframes: Array<{ id: TimeframeFilter; label: string }> = [
    { id: '7d', label: 'Last 7 days' },
    { id: '30d', label: 'Last 30 days' },
    { id: '90d', label: 'Last 90 days' },
    { id: 'all', label: 'All time' },
  ];

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <section className="bg-white border border-[#0F2419]/10 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F5F0E8] rounded-lg">
            {timeframes.map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTimeframe(tf.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  timeframe === tf.id
                    ? 'bg-white text-[#0F2419] shadow-xs'
                    : 'text-[#4A5D52] hover:text-[#0F2419]'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#4A5D52] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topic, hook, or hashtag..."
              aria-label="Search content"
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#FAF7F2] border border-[#0F2419]/15 rounded-lg focus:outline-none focus:border-[#2D6A4F]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <label className="text-xs text-[#4A5D52] space-y-1">
            <span>Platform</span>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as Platform | 'all')}
              className="w-full px-2.5 py-1.5 text-sm text-[#0F2419] bg-[#FAF7F2] border border-[#0F2419]/15 rounded-lg"
            >
              <option value="all">All Platforms</option>
              <option value="tiktok">TikTok</option>
              <option value="instagram">Instagram</option>
              <option value="threads">Threads</option>
              <option value="youtube">YouTube</option>
            </select>
          </label>

          <label className="text-xs text-[#4A5D52] space-y-1">
            <span>Content Pillar</span>
            <select
              value={pillar}
              onChange={(e) => setPillar(e.target.value as ParentPillar | 'all')}
              className="w-full px-2.5 py-1.5 text-sm text-[#0F2419] bg-[#FAF7F2] border border-[#0F2419]/15 rounded-lg"
            >
              <option value="all">All Pillars</option>
              <option value="Livestock">Livestock</option>
              <option value="Agriculture">Agriculture</option>
              <option value="Farmer Lifestyle">Farmer Lifestyle</option>
              <option value="Educational">Educational</option>
              <option value="Entertainment">Entertainment</option>
            </select>
          </label>

          <label className="text-xs text-[#4A5D52] space-y-1">
            <span>Content Type</span>
            <select
              value={contentType}
              onChange={(e) =>
                setContentType(e.target.value as ContentItem['contentType'] | 'all')
              }
              className="w-full px-2.5 py-1.5 text-sm text-[#0F2419] bg-[#FAF7F2] border border-[#0F2419]/15 rounded-lg"
            >
              <option value="all">All Formats</option>
              <option value="Short Video">Short Video</option>
              <option value="Reels">Reels</option>
              <option value="YouTube Shorts">YouTube Shorts</option>
              <option value="Long Video">Long Video</option>
              <option value="Carousel">Carousel</option>
              <option value="Thread">Thread</option>
            </select>
          </label>

          <label className="text-xs text-[#4A5D52] space-y-1">
            <span>Sort By</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ContentSortField)}
              className="w-full px-2.5 py-1.5 text-sm text-[#0F2419] bg-[#FAF7F2] border border-[#0F2419]/15 rounded-lg"
            >
              <option value="views">Views</option>
              <option value="engagementRate">Engagement Rate</option>
              <option value="shares">Shares</option>
              <option value="saves">Saves</option>
              <option value="comments">Comments</option>
              <option value="retentionRate">Retention Rate</option>
              <option value="followerChange">Follower Growth</option>
            </select>
          </label>
        </div>
      </section>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#0F2419]/10 rounded-xl p-8 text-center space-y-2">
          <div className="text-sm font-semibold text-[#0F2419]">
            No matching content found
          </div>
          <p className="text-xs text-[#4A5D52]">
            Try broadening your timeframe, platform, or pillar filters.
          </p>
        </div>
      ) : mode === 'top' ? (
        <div className="space-y-3" data-testid="top-content-list">
          {filtered.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectContent(item)}
              className="w-full text-left bg-white border border-[#0F2419]/10 rounded-xl p-4 hover:bg-[#FAF7F2] transition-colors grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
            >
              <div className="md:col-span-5 flex items-center gap-3.5 min-w-0">
                <span className="w-7 text-sm font-mono-num font-bold text-[#8B5E3C] shrink-0">
                  #{idx + 1}
                </span>
                <img
                  src={item.thumbnailUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-20 h-14 object-cover rounded-lg shrink-0 bg-[#F5F0E8]"
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-bold text-[#0F2419] line-clamp-1">
                    {item.title}
                  </div>
                  <div className="text-xs text-[#4A5D52] truncate">
                    {platformLabel(item.platform)} · {item.analysis?.parentPillar ?? 'Uncategorized'} ·{' '}
                    {item.analysis?.hookType ?? 'N/A'} · {formatDuration(item.duration)}
                  </div>
                </div>
              </div>

              <div className="md:col-span-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <div className="text-[10px] text-[#4A5D52]">Views</div>
                  <div className="font-mono-num font-bold text-[#0F2419]">
                    {formatCompactNumber(item.views)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#4A5D52]">Engagement</div>
                  <div className="font-mono-num font-bold text-[#2D6A4F]">
                    {formatPercent(item.engagementRate, 2)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#4A5D52]">Retention</div>
                  <div className="font-mono-num font-bold text-[#0F2419]">
                    {formatPercent(item.retentionRate)}
                  </div>
                </div>
              </div>

              <div className="md:col-span-4 text-xs text-[#4A5D52] line-clamp-2">
                <span className="font-semibold text-[#0F2419]">AI Explanation: </span>
                {item.analysis?.aiVerdict ?? 'Pending analysis'}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="bg-white border border-[#0F2419]/10 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#0F2419]/10 text-xs text-[#4A5D52] bg-[#FAF7F2]">
                  <th className="py-2.5 px-4 font-medium">Content</th>
                  <th className="py-2.5 px-3 font-medium">Platform</th>
                  <th className="py-2.5 px-3 font-medium">Pillar &amp; Hook</th>
                  <th className="py-2.5 px-3 font-medium text-right">Views</th>
                  <th className="py-2.5 px-3 font-medium text-right">Engagement</th>
                  <th className="py-2.5 px-3 font-medium text-right">Shares</th>
                  <th className="py-2.5 px-3 font-medium text-right">Saves</th>
                  <th className="py-2.5 px-4 font-medium text-right">Published</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F2419]/8">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAF7F2] transition-colors">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectContent(item)}
                        className="flex items-center gap-3 text-left group max-w-xs"
                      >
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-12 h-9 object-cover rounded shrink-0"
                        />
                        <span className="font-medium text-[#0F2419] group-hover:text-[#2D6A4F] line-clamp-1">
                          {item.title}
                        </span>
                      </button>
                    </td>
                    <td className="py-3 px-3 text-xs text-[#0F2419] whitespace-nowrap">
                      {platformLabel(item.platform)}
                    </td>
                    <td className="py-3 px-3 text-xs text-[#4A5D52]">
                      {item.analysis?.parentPillar ?? 'N/A'} · {item.analysis?.hookType ?? 'N/A'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#0F2419]">
                      {formatCompactNumber(item.views)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#2D6A4F]">
                      {formatPercent(item.engagementRate, 2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#0F2419]">
                      {formatCompactNumber(item.shares)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-[#0F2419]">
                      {formatCompactNumber(item.saves)}
                    </td>
                    <td className="py-3 px-4 text-right text-xs text-[#4A5D52] whitespace-nowrap">
                      {formatShortDate(item.publishedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function UnderperformingView({
  underperformers,
  onSelectContent,
}: {
  underperformers: UnderperformingItem[];
  onSelectContent: (item: ContentItem) => void;
}) {
  return (
    <div className="space-y-5">
      <section className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-1.5">
        <h2 className="text-base font-bold font-display text-[#0F2419]">
          What Didn&apos;t Work? — Baseline Variance Diagnostics
        </h2>
        <p className="text-xs text-[#4A5D52]">
          Posts falling at least 35% below their platform median views. Explanations are presented transparently as possible contributing factors rather than unproven absolutes.
        </p>
      </section>

      {underperformers.length === 0 ? (
        <div className="bg-white border border-[#0F2419]/10 rounded-xl p-8 text-center text-sm text-[#4A5D52]">
          No significant underperforming outliers detected against current platform medians.
        </div>
      ) : (
        <div className="space-y-4">
          {underperformers.map((entry) => (
            <article
              key={entry.content.id}
              className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <button
                  type="button"
                  onClick={() => onSelectContent(entry.content)}
                  className="flex items-center gap-3.5 text-left group min-w-0"
                >
                  <img
                    src={entry.content.thumbnailUrl}
                    alt={entry.content.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-12 object-cover rounded-lg shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="text-base font-bold font-display text-[#0F2419] group-hover:text-[#2D6A4F]">
                      {entry.content.title}
                    </h3>
                    <div className="text-xs text-[#4A5D52]">
                      {platformLabel(entry.content.platform)} · {formatDuration(entry.content.duration)} · Hook: {entry.content.analysis?.hookType ?? 'N/A'} · Evidence: {entry.evidenceStrength}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-6 text-right shrink-0">
                  <div>
                    <div className="text-[11px] text-[#4A5D52]">Expected Baseline</div>
                    <div className="text-sm font-mono-num font-semibold text-[#0F2419]">
                      {formatCompactNumber(entry.expectedViews)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#4A5D52]">Actual Views</div>
                    <div className="text-sm font-mono-num font-semibold text-[#0F2419]">
                      {formatCompactNumber(entry.actualViews)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#4A5D52]">Performance</div>
                    <div className="text-base font-mono-num font-bold text-[#B91C1C]">
                      {entry.variancePct}%
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-[#FAF7F2] border border-[#0F2419]/8 rounded-lg p-3.5 space-y-1.5">
                <div className="text-xs font-semibold text-[#0F2419]">
                  Diagnostic Signals ({entry.evidenceStrength})
                </div>
                <ul className="text-xs text-[#4A5D52] space-y-1 list-disc pl-4">
                  {entry.contributingFactors.map((factor, i) => (
                    <li key={i}>{factor}</li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function ContentDNAView({ dna }: { dna: ContentDNASummary }) {
  const traits = [
    { label: 'Hook Pattern', value: dna.hook },
    { label: 'Duration Sweet Spot', value: dna.duration },
    { label: 'Voice & Tone', value: dna.tone },
    { label: 'Visual Format', value: dna.format },
    { label: 'Main Subjects', value: dna.mainSubjects },
    { label: 'Primary CTA', value: dna.cta },
    { label: 'Best Performing Topic', value: dna.bestTopic },
  ];

  return (
    <div className="space-y-6">
      <section className="bg-[#0F2419] text-[#F5F0E8] rounded-xl p-6 space-y-3">
        <div className="text-xs text-[#F4A522] font-medium">
          Top Content DNA · Dynamically Computed From Historical Performance
        </div>
        <h2 className="text-2xl font-bold font-display text-white">
          What UripTani&apos;s Highest-Performing Content Looks Like
        </h2>
        <p className="text-sm text-[#F5F0E8]/80 max-w-3xl">
          Derived from the top {dna.topQuartileCount} videos out of {dna.sampleSize} analyzed posts, averaging{' '}
          <span className="font-mono-num text-[#F4A522]">
            {formatCompactNumber(dna.avgViewsTopQuartile)}
          </span>{' '}
          views and{' '}
          <span className="font-mono-num text-[#F4A522]">
            {dna.avgEngagementTopQuartile}%
          </span>{' '}
          engagement rate.
        </p>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {traits.map((trait) => (
          <div
            key={trait.label}
            className={`bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-1.5 ${
              trait.label === 'Best Performing Topic' ? 'sm:col-span-2 lg:col-span-3' : ''
            }`}
          >
            <div className="text-xs text-[#4A5D52]">{trait.label}</div>
            <div className="text-lg font-bold font-display text-[#0F2419]">
              {trait.value}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

export function HookIntelligenceView({ hooks }: { hooks: HookPerformanceRow[] }) {
  return (
    <div className="space-y-5">
      <section className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-1.5">
        <h2 className="text-base font-bold font-display text-[#0F2419]">
          Hook Intelligence Matrix
        </h2>
        <p className="text-xs text-[#4A5D52]">
          Opening hook patterns correlated against average views, retention, and engagement. Patterns with sample size &lt; 3 are marked as exploratory.
        </p>
      </section>

      <section className="bg-white border border-[#0F2419]/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#0F2419]/10 text-xs text-[#4A5D52] bg-[#FAF7F2]">
                <th className="py-3 px-4 font-medium">Hook Type</th>
                <th className="py-3 px-3 font-medium text-right">Avg Views</th>
                <th className="py-3 px-3 font-medium text-right">Avg Retention</th>
                <th className="py-3 px-3 font-medium text-right">Avg Engagement</th>
                <th className="py-3 px-3 font-medium text-right">Sample Size</th>
                <th className="py-3 px-4 font-medium">Confidence Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F2419]/8">
              {hooks.map((row) => (
                <tr key={row.hookType} className="hover:bg-[#FAF7F2]">
                  <td className="py-3 px-4 font-semibold text-[#0F2419]">
                    {row.hookType}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num text-[#0F2419]">
                    {formatCompactNumber(row.avgViews)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num text-[#0F2419]">
                    {row.avgRetention !== null ? `${row.avgRetention}%` : 'N/A (API)'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num text-[#2D6A4F]">
                    {row.avgEngagement}%
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num text-[#0F2419]">
                    {row.sampleSize} videos
                  </td>
                  <td className="py-3 px-4 text-xs text-[#4A5D52]">
                    {row.statisticallyMeaningful
                      ? 'Consistent pattern (n >= 3)'
                      : 'Exploratory (small sample)'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
