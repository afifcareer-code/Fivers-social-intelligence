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
import type { Lang } from '../utils/i18n';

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

  const timeframes: Array<{ id: TimeframeFilter; label: string }> =
    lang === 'id'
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

          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'id'
                  ? 'Cari judul, topik, atau tagar...'
                  : 'Search title, topic, or hashtag...'
              }
              aria-label={lang === 'id' ? 'Cari konten' : 'Search content'}
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
            />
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
              <option value="all">{lang === 'id' ? 'Semua Platform' : 'All Platforms'}</option>
              <option value="tiktok">TikTok</option>
              <option value="instagram">Instagram</option>
              <option value="threads">Threads</option>
              <option value="youtube">YouTube</option>
            </select>
          </label>

          <label className="text-xs text-slate-500 space-y-1">
            <span>{lang === 'id' ? 'Kategori' : 'Topic Pillar'}</span>
            <select
              value={pillar}
              onChange={(e) => setPillar(e.target.value as ParentPillar | 'all')}
              className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
            >
              <option value="all">{lang === 'id' ? 'Semua Kategori' : 'All Pillars'}</option>
              <option value="Livestock">{lang === 'id' ? 'Peternakan' : 'Livestock'}</option>
              <option value="Agriculture">{lang === 'id' ? 'Pertanian' : 'Agriculture'}</option>
              <option value="Farmer Lifestyle">{lang === 'id' ? 'Keseharian' : 'Lifestyle'}</option>
              <option value="Educational">{lang === 'id' ? 'Edukasi' : 'Educational'}</option>
              <option value="Entertainment">{lang === 'id' ? 'Hiburan' : 'Entertainment'}</option>
            </select>
          </label>

          <label className="text-xs text-slate-500 space-y-1">
            <span>{lang === 'id' ? 'Format' : 'Format'}</span>
            <select
              value={contentType}
              onChange={(e) =>
                setContentType(e.target.value as ContentItem['contentType'] | 'all')
              }
              className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
            >
              <option value="all">{lang === 'id' ? 'Semua Format' : 'All Formats'}</option>
              <option value="Short Video">Short Video</option>
              <option value="Reels">Reels</option>
              <option value="YouTube Shorts">YouTube Shorts</option>
              <option value="Long Video">{lang === 'id' ? 'Video Panjang' : 'Long Video'}</option>
              <option value="Carousel">Carousel</option>
              <option value="Thread">Thread</option>
            </select>
          </label>

          <label className="text-xs text-slate-500 space-y-1">
            <span>{lang === 'id' ? 'Urutkan' : 'Sort By'}</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ContentSortField)}
              className="w-full px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
            >
              <option value="views">{lang === 'id' ? 'Tayangan' : 'Views'}</option>
              <option value="engagementRate">{lang === 'id' ? 'Interaksi (%)' : 'Engagement Rate'}</option>
              <option value="shares">{lang === 'id' ? 'Bagikan' : 'Shares'}</option>
              <option value="saves">{lang === 'id' ? 'Simpan' : 'Saves'}</option>
              <option value="comments">{lang === 'id' ? 'Komentar' : 'Comments'}</option>
              <option value="retentionRate">{lang === 'id' ? 'Retensi' : 'Retention Rate'}</option>
              <option value="followerChange">{lang === 'id' ? 'Pengikut Baru' : 'Follower Growth'}</option>
            </select>
          </label>
        </div>
      </section>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="studio-card p-10 text-center space-y-1.5">
          <div className="text-sm font-semibold text-slate-900">
            {lang === 'id' ? 'Belum ada konten yang cocok' : 'No matching content found'}
          </div>
          <p className="text-xs text-slate-500">
            {lang === 'id'
              ? 'Coba perluas filter waktu/platform, atau hubungkan akun di menu Koneksi Akun.'
              : 'Try widening your filters or connect an account in Connections.'}
          </p>
        </div>
      ) : mode === 'top' ? (
        <div className="space-y-3" data-testid="top-content-list">
          {filtered.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectContent(item)}
              className="w-full text-left studio-card p-4 hover:border-emerald-300 hover:bg-slate-50/50 transition-all grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
            >
              <div className="md:col-span-5 flex items-center gap-3.5 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-slate-100 text-xs font-mono-num font-bold text-slate-700 flex items-center justify-center shrink-0">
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
                  <div className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${PLATFORM_DOTS[item.platform]}`} />
                    <span>{platformLabel(item.platform)}</span>
                    <span>·</span>
                    <span>{formatDuration(item.duration)}</span>
                  </div>
                </div>
              </div>

              <div className="md:col-span-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <div className="text-[10px] text-slate-500">
                    {lang === 'id' ? 'Tayangan' : 'Views'}
                  </div>
                  <div className="font-mono-num font-bold text-slate-900">
                    {formatCompactNumber(item.views)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">
                    {lang === 'id' ? 'Interaksi' : 'ER'}
                  </div>
                  <div className="font-mono-num font-bold text-emerald-600">
                    {formatPercent(item.engagementRate, 2)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">
                    {lang === 'id' ? 'Retensi' : 'Retention'}
                  </div>
                  <div className="font-mono-num font-bold text-slate-900">
                    {item.retentionRate !== null ? formatPercent(item.retentionRate) : '—'}
                  </div>
                </div>
              </div>

              <div className="md:col-span-4 text-xs text-slate-500 line-clamp-2">
                {item.analysis?.aiVerdict ?? (lang === 'id' ? 'Menunggu analisa' : 'Pending analysis')}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="studio-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-4 font-medium">{lang === 'id' ? 'Konten' : 'Content'}</th>
                  <th className="py-2.5 px-3 font-medium">Platform</th>
                  <th className="py-2.5 px-3 font-medium">{lang === 'id' ? 'Topik' : 'Topic'}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{lang === 'id' ? 'Tayangan' : 'Views'}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{lang === 'id' ? 'Interaksi' : 'ER'}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{lang === 'id' ? 'Bagikan' : 'Shares'}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{lang === 'id' ? 'Simpan' : 'Saves'}</th>
                  <th className="py-2.5 px-4 font-medium text-right">{lang === 'id' ? 'Tanggal' : 'Date'}</th>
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
                    <td className="py-3 px-3 text-xs text-slate-500">
                      {item.analysis?.parentPillar ?? '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-900">
                      {formatCompactNumber(item.views)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-emerald-600 font-semibold">
                      {formatPercent(item.engagementRate, 2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                      {formatCompactNumber(item.shares)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                      {formatCompactNumber(item.saves)}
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
  onSelectContent,
  lang = 'id',
}: {
  underperformers: UnderperformingItem[];
  onSelectContent: (item: ContentItem) => void;
  lang?: Lang;
}) {
  return (
    <div className="space-y-5">
      <section className="studio-card p-5 space-y-1">
        <h2 className="text-base font-bold font-display text-slate-900">
          {lang === 'id'
            ? 'Konten yang Perlu Evaluasi'
            : 'Posts Below Baseline'}
        </h2>
        <p className="text-xs text-slate-500">
          {lang === 'id'
            ? 'Menampilkan postingan dengan tayangan minimal 35% di bawah rata-rata platformnya agar mudah diperbaiki.'
            : 'Posts performing at least 35% below their platform median views.'}
        </p>
      </section>

      {underperformers.length === 0 ? (
        <div className="studio-card p-8 text-center text-sm text-slate-500">
          {lang === 'id'
            ? 'Tidak ada konten yang turun jauh dari rata-rata platform saat ini.'
            : 'No significant underperforming posts detected right now.'}
        </div>
      ) : (
        <div className="space-y-4">
          {underperformers.map((entry) => (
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
                      {platformLabel(entry.content.platform)} · {formatDuration(entry.content.duration)}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-6 text-right shrink-0">
                  <div>
                    <div className="text-[11px] text-slate-500">
                      {lang === 'id' ? 'Rata-rata Normal' : 'Baseline'}
                    </div>
                    <div className="text-sm font-mono-num font-semibold text-slate-900">
                      {formatCompactNumber(entry.expectedViews)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">
                      {lang === 'id' ? 'Aktual' : 'Actual'}
                    </div>
                    <div className="text-sm font-mono-num font-semibold text-slate-900">
                      {formatCompactNumber(entry.actualViews)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">
                      {lang === 'id' ? 'Selisih' : 'Delta'}
                    </div>
                    <div className="text-base font-mono-num font-bold text-red-600">
                      {entry.variancePct}%
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3.5 space-y-1.5">
                <div className="text-xs font-semibold text-slate-900">
                  {lang === 'id' ? 'Faktor yang Mungkin Memengaruhi' : 'Possible Factors'}
                </div>
                <ul className="text-xs text-slate-600 space-y-1 list-disc pl-4">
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

export function ContentDNAView({
  dna,
  lang = 'id',
}: {
  dna: ContentDNASummary;
  lang?: Lang;
}) {
  const traits = [
    { label: lang === 'id' ? 'Pola Pembuka (Hook)' : 'Hook Pattern', value: dna.hook },
    { label: lang === 'id' ? 'Durasi Paling Pas' : 'Duration Sweet Spot', value: dna.duration },
    { label: lang === 'id' ? 'Gaya Bahasa' : 'Voice & Tone', value: dna.tone },
    { label: lang === 'id' ? 'Format Visual' : 'Visual Format', value: dna.format },
    { label: lang === 'id' ? 'Subjek Utama' : 'Main Subjects', value: dna.mainSubjects },
    { label: lang === 'id' ? 'Ajakan (CTA)' : 'Primary CTA', value: dna.cta },
    { label: lang === 'id' ? 'Topik Paling Kuat' : 'Best Topic', value: dna.bestTopic },
  ];

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#090E1A] via-[#0F172A] to-[#0D2B28] text-white p-6 space-y-2.5">
        <div className="text-xs text-emerald-300 font-semibold">
          {lang === 'id'
            ? 'Pola Konten Terbaik · Dihitung Otomatis'
            : 'Winning Content DNA · Computed Automatically'}
        </div>
        <h2 className="text-2xl font-bold font-display text-white">
          {lang === 'id'
            ? 'Ciri Khas Konten yang Paling Disukai Audiensmu'
            : 'What Your Best-Performing Content Has in Common'}
        </h2>
        <p className="text-sm text-slate-300 max-w-3xl">
          {lang === 'id' ? (
            <>
              Dari {dna.topQuartileCount} konten terbaik (total {dna.sampleSize} konten), rata-rata meraih{' '}
              <span className="font-mono-num text-emerald-300 font-semibold">
                {formatCompactNumber(dna.avgViewsTopQuartile)}
              </span>{' '}
              tayangan dan{' '}
              <span className="font-mono-num text-emerald-300 font-semibold">
                {dna.avgEngagementTopQuartile}%
              </span>{' '}
              interaksi.
            </>
          ) : (
            <>
              Derived from the top {dna.topQuartileCount} of {dna.sampleSize} posts, averaging{' '}
              <span className="font-mono-num text-emerald-300 font-semibold">
                {formatCompactNumber(dna.avgViewsTopQuartile)}
              </span>{' '}
              views and{' '}
              <span className="font-mono-num text-emerald-300 font-semibold">
                {dna.avgEngagementTopQuartile}%
              </span>{' '}
              engagement rate.
            </>
          )}
        </p>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {traits.map((trait, idx) => (
          <div
            key={trait.label}
            className={`studio-card p-5 space-y-1.5 ${
              idx === traits.length - 1 ? 'sm:col-span-2 lg:col-span-3' : ''
            }`}
          >
            <div className="text-xs text-slate-500">{trait.label}</div>
            <div className="text-lg font-bold font-display text-slate-900">
              {trait.value}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

export function HookIntelligenceView({
  hooks,
  lang = 'id',
}: {
  hooks: HookPerformanceRow[];
  lang?: Lang;
}) {
  return (
    <div className="space-y-5">
      <section className="studio-card p-5 space-y-1">
        <h2 className="text-base font-bold font-display text-slate-900">
          {lang === 'id' ? 'Performa Kalimat Pembuka (Hook)' : 'Hook Performance Matrix'}
        </h2>
        <p className="text-xs text-slate-500">
          {lang === 'id'
            ? 'Membandingkan jenis pembuka video terhadap rata-rata tayangan, retensi, dan interaksi.'
            : 'Opening hook patterns correlated against average views, retention, and engagement.'}
        </p>
      </section>

      <section className="studio-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4 font-medium">{lang === 'id' ? 'Jenis Hook' : 'Hook Type'}</th>
                <th className="py-3 px-3 font-medium text-right">{lang === 'id' ? 'Rata-rata Tayangan' : 'Avg Views'}</th>
                <th className="py-3 px-3 font-medium text-right">{lang === 'id' ? 'Retensi' : 'Avg Retention'}</th>
                <th className="py-3 px-3 font-medium text-right">{lang === 'id' ? 'Interaksi' : 'Avg ER'}</th>
                <th className="py-3 px-3 font-medium text-right">{lang === 'id' ? 'Jumlah Konten' : 'Sample'}</th>
                <th className="py-3 px-4 font-medium">{lang === 'id' ? 'Status Pola' : 'Confidence'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hooks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                    {lang === 'id'
                      ? 'Belum ada data hook. Hubungkan akun untuk mulai menganalisa.'
                      : 'No hook data yet. Connect an account to start analyzing.'}
                  </td>
                </tr>
              ) : (
                hooks.map((row) => (
                  <tr key={row.hookType} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {row.hookType}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-900">
                      {formatCompactNumber(row.avgViews)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                      {row.avgRetention !== null ? `${row.avgRetention}%` : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-emerald-600 font-semibold">
                      {row.avgEngagement}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                      {row.sampleSize}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      {row.statisticallyMeaningful
                        ? lang === 'id'
                          ? 'Pola cukup kuat (≥ 3 konten)'
                          : 'Consistent pattern (n ≥ 3)'
                        : lang === 'id'
                          ? 'Masih awal (< 3 konten)'
                          : 'Exploratory (small sample)'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
