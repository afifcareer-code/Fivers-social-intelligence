import { Flame, LayoutGrid, Search, Table2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  ContentDNASummary,
  ContentItem,
  ContentSortField,
  HookPerformanceRow,
  Platform,
  TimeframeFilter,
  UnderperformingItem,
} from '../types/uripTani';
import {
  buildUnderperformingReasons,
  computeFullAlgorithmSignals,
  computePlatformMedians,
  formatWibDateTime,
  getOutlierMultiplier,
} from '../utils/algorithmSignals';
import { filterAndSortContent } from '../utils/analyticsEngine';
import {
  formatCompactNumber,
  formatDuration,
  formatPercent,
  formatShortDate,
  platformLabel,
} from '../utils/formatters';
import type { Lang } from '../utils/i18n';
import { AlgorithmSignalsPanel } from './AlgorithmSignalsPanel';

const PLATFORM_DOTS: Record<Platform, string> = {
  tiktok: 'bg-cyan-500',
  instagram: 'bg-pink-500',
  youtube: 'bg-red-500',
  threads: 'bg-slate-800',
};

interface ContentListViewProps {
  lang?: Lang;
  mode: 'all' | 'top';
  dataMode?: 'demo' | 'live';
  items: ContentItem[];
  onSelectContent: (item: ContentItem) => void;
}

export function ContentListView({
  lang = 'id',
  mode,
  dataMode = 'live',
  items,
  onSelectContent,
}: ContentListViewProps) {
  const isId = lang === 'id';
  const [timeframe, setTimeframe] = useState<TimeframeFilter>('all');
  const [platform, setPlatform] = useState<Platform | 'all'>('all');
  const [hashtagFilter, setHashtagFilter] = useState<string>('all');
  const [contentType, setContentType] = useState<ContentItem['contentType'] | 'all'>('all');
  const [sortBy, setSortBy] = useState<ContentSortField>(
    mode === 'top' ? 'views' : 'publishedAt'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const availableHashtags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      for (const raw of item.hashtags ?? []) {
        const clean = raw.trim().toLowerCase();
        if (!clean) continue;
        const tag = clean.startsWith('#') ? clean : `#${clean}`;
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
      .map(([tag, count]) => ({ tag, count }));
  }, [items]);

  const platformMedians = useMemo(() => computePlatformMedians(items), [items]);
  const platformCounts = useMemo(() => {
    const map: Record<Platform, number> = { tiktok: 0, instagram: 0, youtube: 0, threads: 0 };
    for (const i of items) map[i.platform] += 1;
    return map;
  }, [items]);

  const filtered = useMemo(() => {
    const base = filterAndSortContent(items, {
      timeframe,
      platform,
      pillar: 'all',
      contentType,
      searchQuery,
      sortBy,
      sortDir: 'desc',
      referenceDateIso: dataMode === 'demo' ? '2026-12-14T23:59:59Z' : undefined,
    });
    if (hashtagFilter === 'all') return base;
    return base.filter((item) =>
      (item.hashtags ?? []).some((t) => {
        const clean = t.trim().toLowerCase();
        return (clean.startsWith('#') ? clean : `#${clean}`) === hashtagFilter;
      })
    );
  }, [items, timeframe, platform, hashtagFilter, contentType, searchQuery, sortBy, dataMode]);

  const filteredSummary = useMemo(() => {
    const totalViews = filtered.reduce((s, i) => s + (i.views ?? 0), 0);
    const erItems = filtered.filter((i) => i.engagementRate !== null);
    const avgEr =
      erItems.length > 0
        ? Number(
            (
              erItems.reduce((s, i) => s + (i.engagementRate ?? 0), 0) / erItems.length
            ).toFixed(2)
          )
        : null;
    const totalLikes = filtered.reduce((s, i) => s + (i.likes ?? 0), 0);
    return { totalViews, avgEr, totalLikes };
  }, [filtered]);

  const timeframes: Array<{ id: TimeframeFilter; label: string }> = isId
    ? [
        { id: '7d', label: '7 hari' },
        { id: '30d', label: '30 hari' },
        { id: '90d', label: '90 hari' },
        { id: 'all', label: 'Semua' },
      ]
    : [
        { id: '7d', label: 'Last 7d' },
        { id: '30d', label: 'Last 30d' },
        { id: '90d', label: 'Last 90d' },
        { id: 'all', label: 'All time' },
      ];

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <section className="studio-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/70">
            {timeframes.map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTimeframe(tf.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  timeframe === tf.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-1 justify-end min-w-[240px]">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isId ? 'Cari judul, caption, atau hashtag...' : 'Search title, caption, or hashtag...'
                }
                aria-label={isId ? 'Cari konten' : 'Search content'}
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
              />
            </div>

            {mode === 'all' && (
              <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label={isId ? 'Tampilan Galeri' : 'Gallery Grid View'}
                  className={`p-1.5 rounded-lg transition-all ${
                    viewMode === 'grid'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  aria-label={isId ? 'Tampilan Tabel' : 'Table View'}
                  className={`p-1.5 rounded-lg transition-all ${
                    viewMode === 'table'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Table2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <label className="text-xs text-slate-500 space-y-1">
            <span>Platform</span>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as Platform | 'all')}
              className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
            >
              <option value="all">{isId ? 'Semua Platform' : 'All Platforms'}</option>
              <option value="tiktok">TikTok</option>
              <option value="instagram">Instagram</option>
              <option value="threads">Threads</option>
              <option value="youtube">YouTube</option>
            </select>
          </label>

          <label className="text-xs text-slate-500 space-y-1">
            <span>Hashtag</span>
            <select
              value={hashtagFilter}
              onChange={(e) => setHashtagFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
            >
              <option value="all">{isId ? 'Semua Hashtag' : 'All Hashtags'}</option>
              {availableHashtags.map((h) => (
                <option key={h.tag} value={h.tag}>
                  {h.tag} ({h.count})
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs text-slate-500 space-y-1">
            <span>Format</span>
            <select
              value={contentType}
              onChange={(e) =>
                setContentType(e.target.value as ContentItem['contentType'] | 'all')
              }
              className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
            >
              <option value="all">{isId ? 'Semua Format' : 'All Formats'}</option>
              <option value="Short Video">Short Video</option>
              <option value="Reels">Reels</option>
              <option value="YouTube Shorts">YouTube Shorts</option>
              <option value="Long Video">{isId ? 'Video Panjang' : 'Long Video'}</option>
              <option value="Carousel">Carousel</option>
              <option value="Thread">Thread</option>
            </select>
          </label>

          <label className="text-xs text-slate-500 space-y-1">
            <span>{isId ? 'Urutkan' : 'Sort By'}</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ContentSortField)}
              className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
            >
              <option value="publishedAt">{isId ? 'Terbaru' : 'Newest'}</option>
              <option value="views">{isId ? 'Tayangan Tertinggi' : 'Most Views'}</option>
              <option value="engagementRate">{isId ? 'Interaksi (%)' : 'Engagement Rate'}</option>
              <option value="shares">{isId ? 'Bagikan' : 'Shares'}</option>
              <option value="saves">{isId ? 'Simpan' : 'Saves'}</option>
              <option value="comments">{isId ? 'Komentar' : 'Comments'}</option>
              <option value="retentionRate">{isId ? 'Retensi' : 'Retention Rate'}</option>
            </select>
          </label>
        </div>

        {/* Dynamic Filter Summary Strip */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              <strong className="font-mono-num text-slate-900">{filtered.length}</strong>{' '}
              {isId ? 'konten cocok' : 'matching posts'}
            </span>
            <span>·</span>
            <span>
              {isId ? 'Total Tayangan:' : 'Total Views:'}{' '}
              <strong className="font-mono-num text-slate-900">
                {formatCompactNumber(filteredSummary.totalViews)}
              </strong>
            </span>
            <span>·</span>
            <span>
              {isId ? 'Total Suka:' : 'Total Likes:'}{' '}
              <strong className="font-mono-num text-slate-900">
                {formatCompactNumber(filteredSummary.totalLikes)}
              </strong>
            </span>
            <span>·</span>
            <span>
              {isId ? 'Rata-rata ER:' : 'Avg ER:'}{' '}
              <strong className="font-mono-num text-emerald-600">
                {filteredSummary.avgEr !== null ? `${filteredSummary.avgEr}%` : 'N/A'}
              </strong>
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            {isId ? 'Klik konten untuk detail lengkap' : 'Click any post for full metrics'}
          </span>
        </div>
      </section>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="studio-card p-10 text-center space-y-1.5">
          <div className="text-sm font-semibold text-slate-900">
            {isId ? 'Belum ada konten yang cocok' : 'No matching content found'}
          </div>
          <p className="text-xs text-slate-500">
            {isId
              ? 'Coba perluas filter waktu/platform, atau hubungkan akun di menu Pengaturan.'
              : 'Try widening your filters or connect an account in Settings.'}
          </p>
        </div>
      ) : mode === 'top' ? (
        <div className="space-y-3" data-testid="top-content-list">
          {filtered.map((item, idx) => {
            const mult = getOutlierMultiplier(
              item.views,
              platformMedians[item.platform],
              platformCounts[item.platform]
            );
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectContent(item)}
                className="w-full text-left studio-card p-4 hover:border-emerald-300 hover:bg-slate-50/50 transition-all grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
              >
                <div className="md:col-span-5 flex items-center gap-3.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg text-xs font-mono-num font-bold flex items-center justify-center shrink-0 ${
                      idx < 3
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  {item.thumbnailUrl ? (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-20 h-14 object-cover rounded-xl shrink-0 bg-slate-100"
                    />
                  ) : (
                    <div className="w-20 h-14 rounded-xl bg-slate-100 shrink-0" />
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-bold text-slate-900 line-clamp-1">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${PLATFORM_DOTS[item.platform]}`}
                      />
                      <span>{platformLabel(item.platform)}</span>
                      <span>·</span>
                      <span>{item.contentType}</span>
                      <span>·</span>
                      <span>{formatDuration(item.duration)}</span>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-4 grid grid-cols-4 gap-2 text-xs">
                  <div>
                    <div className="text-[10px] text-slate-500">
                      {isId ? 'Tayangan' : 'Views'}
                    </div>
                    <div className="font-mono-num font-bold text-slate-900">
                      {formatCompactNumber(item.views)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">{isId ? 'Suka' : 'Likes'}</div>
                    <div className="font-mono-num font-semibold text-slate-800">
                      {formatCompactNumber(item.likes)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">
                      {isId ? 'Komentar' : 'Comments'}
                    </div>
                    <div className="font-mono-num font-semibold text-slate-800">
                      {formatCompactNumber(item.comments)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">ER</div>
                    <div className="font-mono-num font-bold text-emerald-600">
                      {formatPercent(item.engagementRate, 2)}
                    </div>
                  </div>
                </div>

                <div className="md:col-span-3 flex flex-wrap md:flex-col items-start md:items-end justify-between gap-1.5 text-xs">
                  {mult !== null && mult >= 1.8 ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <Flame className="w-3 h-3" />
                      <span>
                        {mult}× {isId ? 'rata-rata' : 'median'}
                      </span>
                    </span>
                  ) : (
                    <span className="text-[11px] font-mono-num text-slate-500">
                      ↗ {item.shares !== null ? formatCompactNumber(item.shares) : 'N/A'} · 🔖{' '}
                      {item.saves !== null ? formatCompactNumber(item.saves) : 'N/A'}
                    </span>
                  )}
                  <span className="text-[11px] text-slate-400">
                    {formatWibDateTime(item.publishedAt, lang)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((item) => {
            const mult = getOutlierMultiplier(
              item.views,
              platformMedians[item.platform],
              platformCounts[item.platform]
            );
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectContent(item)}
                className="text-left studio-card overflow-hidden hover:border-emerald-300 hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="relative aspect-video bg-slate-100 overflow-hidden">
                    {item.thumbnailUrl ? (
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-slate-400">
                        {platformLabel(item.platform)}
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-slate-900/80 text-white backdrop-blur-xs">
                      <span className={`w-1.5 h-1.5 rounded-full ${PLATFORM_DOTS[item.platform]}`} />
                      <span>{platformLabel(item.platform)}</span>
                    </span>
                    {item.duration !== null && (
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md text-[10px] font-mono-num font-semibold bg-slate-900/80 text-white">
                        {formatDuration(item.duration)}
                      </span>
                    )}
                    {mult !== null && mult >= 1.8 && (
                      <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500 text-slate-950 shadow-xs">
                        <Flame className="w-3 h-3" />
                        <span>{mult}×</span>
                      </span>
                    )}
                  </div>

                  <div className="p-4 space-y-2">
                    <div className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 line-clamp-2 leading-snug">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center justify-between gap-2">
                      <span>{item.contentType}</span>
                      <span>{formatShortDate(item.publishedAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-[10px] text-slate-400">
                      {isId ? 'Tayangan' : 'Views'}
                    </div>
                    <div className="font-mono-num font-bold text-slate-900">
                      {formatCompactNumber(item.views)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">{isId ? 'Suka' : 'Likes'}</div>
                    <div className="font-mono-num font-semibold text-slate-700">
                      {formatCompactNumber(item.likes)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400">ER</div>
                    <div className="font-mono-num font-bold text-emerald-600">
                      {formatPercent(item.engagementRate, 1)}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="studio-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-4 font-semibold">{isId ? 'Konten' : 'Content'}</th>
                  <th className="py-2.5 px-3 font-semibold">Platform</th>
                  <th className="py-2.5 px-3 font-semibold">{isId ? 'Format' : 'Format'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{isId ? 'Tayangan' : 'Views'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{isId ? 'Suka' : 'Likes'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{isId ? 'Komentar' : 'Comments'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{isId ? 'Bagikan' : 'Shares'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">ER</th>
                  <th className="py-2.5 px-4 font-semibold text-right">{isId ? 'Tanggal' : 'Date'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectContent(item)}
                        className="flex items-center gap-3 text-left group max-w-xs"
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
                        <span className="font-medium text-slate-900 group-hover:text-emerald-600 line-clamp-1">
                          {item.title}
                        </span>
                      </button>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${PLATFORM_DOTS[item.platform]}`} />
                        <span>{platformLabel(item.platform)}</span>
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                      {item.contentType} · {formatDuration(item.duration)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num font-semibold text-slate-900">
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
        </div>
      )}
    </div>
  );
}

export function UnderperformingView({
  underperformers,
  allItems = [],
  onSelectContent,
  lang = 'id',
}: {
  underperformers: UnderperformingItem[];
  allItems?: ContentItem[];
  onSelectContent: (item: ContentItem) => void;
  lang?: Lang;
}) {
  const isId = lang === 'id';
  const signalsByPlatform = useMemo(() => {
    const platforms: Platform[] = ['tiktok', 'instagram', 'youtube', 'threads'];
    const map = {} as Record<Platform, ReturnType<typeof computeFullAlgorithmSignals>>;
    for (const p of platforms) {
      map[p] = computeFullAlgorithmSignals(allItems.filter((i) => i.platform === p));
    }
    return map;
  }, [allItems]);

  return (
    <div className="space-y-5">
      <section className="studio-card p-5 space-y-1">
        <h2 className="text-base font-bold font-display text-slate-900">
          {isId ? 'Konten yang Perlu Evaluasi' : 'Posts Below Baseline'}
        </h2>
        <p className="text-xs text-slate-500">
          {isId
            ? 'Menampilkan postingan dengan tayangan minimal 35% di bawah rata-rata platformnya, dibandingkan dengan pola data asli akun Anda.'
            : 'Posts performing at least 35% below their platform median, compared against your real account patterns.'}
        </p>
      </section>

      {underperformers.length === 0 ? (
        <div className="studio-card p-8 text-center text-sm text-slate-500">
          {isId
            ? 'Tidak ada konten yang turun jauh dari rata-rata platform saat ini.'
            : 'No significant underperforming posts detected right now.'}
        </div>
      ) : (
        <div className="space-y-4">
          {underperformers.map((entry) => {
            const factualReasons = buildUnderperformingReasons(
              entry.content,
              entry.variancePct,
              signalsByPlatform[entry.content.platform],
              lang
            );
            return (
              <article key={entry.content.id} className="studio-card p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => onSelectContent(entry.content)}
                    className="flex items-center gap-3.5 text-left group min-w-0"
                  >
                    {entry.content.thumbnailUrl ? (
                      <img
                        src={entry.content.thumbnailUrl}
                        alt={entry.content.title}
                        referrerPolicy="no-referrer"
                        className="w-16 h-12 object-cover rounded-xl shrink-0 bg-slate-100"
                      />
                    ) : (
                      <div className="w-16 h-12 rounded-xl bg-slate-100 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <h3 className="text-base font-bold font-display text-slate-900 group-hover:text-emerald-600">
                        {entry.content.title}
                      </h3>
                      <div className="text-xs text-slate-500">
                        {platformLabel(entry.content.platform)} ·{' '}
                        {formatDuration(entry.content.duration)} ·{' '}
                        {formatWibDateTime(entry.content.publishedAt, lang)}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-6 text-right shrink-0">
                    <div>
                      <div className="text-[11px] text-slate-500">
                        {isId ? 'Rata-rata Normal' : 'Baseline'}
                      </div>
                      <div className="text-sm font-mono-num font-semibold text-slate-900">
                        {formatCompactNumber(entry.expectedViews)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">
                        {isId ? 'Aktual' : 'Actual'}
                      </div>
                      <div className="text-sm font-mono-num font-semibold text-slate-900">
                        {formatCompactNumber(entry.actualViews)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">
                        {isId ? 'Selisih' : 'Delta'}
                      </div>
                      <div className="text-base font-mono-num font-bold text-rose-600">
                        {entry.variancePct}%
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3.5 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-900">
                    {isId ? 'Temuan Fakta dari Data API' : 'Factual Signals from API Data'}
                  </div>
                  <ul className="text-xs text-slate-600 space-y-1 list-disc pl-4">
                    {factualReasons.map((factor, i) => (
                      <li key={i}>{factor}</li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ContentDNAView({
  items = [],
  lang = 'id',
}: {
  dna?: ContentDNASummary;
  items?: ContentItem[];
  lang?: Lang;
}) {
  return <AlgorithmSignalsPanel items={items} lang={lang} mode="timing" />;
}

export function HookIntelligenceView({
  items = [],
  lang = 'id',
}: {
  hooks?: HookPerformanceRow[];
  items?: ContentItem[];
  lang?: Lang;
}) {
  return <AlgorithmSignalsPanel items={items} lang={lang} mode="keywords" />;
}
