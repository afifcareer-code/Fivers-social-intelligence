import {
  Bookmark,
  CalendarClock,
  Clock,
  Flame,
  Hash,
  MessageCircle,
  Share2,
  Sparkles,
  Type,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ContentItem, Platform } from '../types/uripTani';
import {
  computeFullAlgorithmSignals,
  DAY_FULL_LABELS,
  DAY_LABELS,
  TIME_SLOTS,
  type HeatmapCell,
} from '../utils/algorithmSignals';
import { formatCompactNumber, platformLabel } from '../utils/formatters';
import type { Lang } from '../utils/i18n';

interface AlgorithmSignalsPanelProps {
  items: ContentItem[];
  platform?: Platform;
  lang?: Lang;
  mode?: 'full' | 'timing' | 'keywords';
}

export function AlgorithmSignalsPanel({
  items,
  platform,
  lang = 'id',
  mode = 'full',
}: AlgorithmSignalsPanelProps) {
  const isId = lang === 'id';
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);

  const signals = useMemo(() => computeFullAlgorithmSignals(items), [items]);
  const { postingTimes, hashtags, titleKeywords, duration, rates, bestFormat } = signals;

  if (items.length === 0) {
    return (
      <div className="studio-card p-8 text-center space-y-2">
        <div className="text-sm font-bold font-display text-slate-900">
          {isId ? 'Belum ada data untuk analisa pola algoritma' : 'No data for algorithm signals yet'}
        </div>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          {isId
            ? 'Hubungkan akun dan perbarui data konten Anda agar sistem bisa menghitung jam tayang terbaik, hashtag terkuat, dan pola judul.'
            : 'Connect an account and refresh your posts to compute best posting times, top hashtags, and title patterns.'}
        </p>
      </div>
    );
  }

  const bestSlot = postingTimes.bestSlot;
  const bestTimeLabel = bestSlot
    ? `${DAY_FULL_LABELS[lang][bestSlot.dayIndex]}, ${TIME_SLOTS[bestSlot.slotIndex].range} WIB`
    : 'N/A';
  const bestDurationLabel =
    duration.hasDurationData && duration.bestBucket ? duration.bestBucket.id : 'N/A';
  const top3Tags = hashtags.topHashtags.slice(0, 3).map((t) => t.tag);
  const top3Keywords = titleKeywords.topKeywords.slice(0, 3).map((k) => k.keyword);

  const maxTagViews = Math.max(1, ...hashtags.topHashtags.map((t) => t.avgViews));
  const maxKwViews = Math.max(1, ...titleKeywords.topKeywords.map((k) => k.avgViews));
  const maxDurViews = Math.max(1, ...duration.buckets.map((b) => b.avgViews));

  const showTiming = mode === 'full' || mode === 'timing';
  const showKeywords = mode === 'full' || mode === 'keywords';

  return (
    <div className="space-y-5">
      {/* Next Content Cheat-Sheet Hero */}
      {showTiming && (
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#090E1A] via-[#0F172A] to-[#0D2B28] text-white p-6 space-y-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-emerald-500/20 blur-3xl"
          />
          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                <Sparkles className="w-3 h-3" />
                <span>
                  {isId ? 'Resep Konten Berikutnya · Data Asli API' : 'Next Content Cheat-Sheet · Real API Data'}
                </span>
              </div>
              <h3 className="text-lg font-bold font-display text-white">
                {platform
                  ? isId
                    ? `Pola Algoritma Terkuat di ${platformLabel(platform)}`
                    : `Strongest ${platformLabel(platform)} Algorithm Signals`
                  : isId
                    ? 'Pola Algoritma Terkuat Lintas Platform'
                    : 'Strongest Cross-Platform Algorithm Signals'}
              </h3>
            </div>
            <span className="text-xs font-mono-num text-slate-300 bg-white/10 px-3 py-1 rounded-full">
              {items.length} {isId ? 'konten dianalisa' : 'posts analyzed'}
            </span>
          </div>

          <div className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5 space-y-1">
              <div className="text-[11px] text-slate-300 inline-flex items-center gap-1">
                <CalendarClock className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isId ? 'Jam Upload Terbaik' : 'Best Upload Window'}</span>
              </div>
              <div className="text-sm font-bold text-white">{bestTimeLabel}</div>
              <div className="text-[10.5px] text-emerald-300 font-mono-num">
                {bestSlot
                  ? `${isId ? 'Rata-rata' : 'Avg'} ${formatCompactNumber(bestSlot.avgViews)} ${isId ? 'tayangan' : 'views'}`
                  : 'N/A'}
              </div>
            </div>

            <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5 space-y-1">
              <div className="text-[11px] text-slate-300 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                <span>{isId ? 'Durasi & Format Ideal' : 'Ideal Length & Format'}</span>
              </div>
              <div className="text-sm font-bold text-white">
                {bestDurationLabel !== 'N/A'
                  ? `${bestDurationLabel}${bestFormat ? ` · ${bestFormat.type}` : ''}`
                  : bestFormat
                    ? bestFormat.type
                    : 'N/A'}
              </div>
              <div className="text-[10.5px] text-slate-300">
                {duration.hasDurationData
                  ? isId
                    ? 'Berdasarkan tayangan tertinggi'
                    : 'Based on highest avg views'
                  : isId
                    ? 'Durasi: N/A (tidak dibuka API)'
                    : 'Duration: N/A (not in API)'}
              </div>
            </div>

            <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5 space-y-1">
              <div className="text-[11px] text-slate-300 inline-flex items-center gap-1">
                <Hash className="w-3.5 h-3.5 text-pink-400" />
                <span>{isId ? 'Top 3 Hashtag' : 'Top 3 Hashtags'}</span>
              </div>
              <div className="text-sm font-bold text-white truncate">
                {top3Tags.length > 0 ? top3Tags.join(' ') : 'N/A'}
              </div>
              <div className="text-[10.5px] text-slate-300">
                {hashtags.bestCountBucket
                  ? isId
                    ? `Jumlah ideal: ${hashtags.bestCountBucket.id} hashtag`
                    : `Ideal count: ${hashtags.bestCountBucket.id} tags`
                  : 'N/A'}
              </div>
            </div>

            <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5 space-y-1">
              <div className="text-[11px] text-slate-300 inline-flex items-center gap-1">
                <Type className="w-3.5 h-3.5 text-amber-300" />
                <span>{isId ? 'Keyword Judul Terkuat' : 'Strongest Title Keywords'}</span>
              </div>
              <div className="text-sm font-bold text-white truncate">
                {top3Keywords.length > 0 ? top3Keywords.join(', ') : 'N/A'}
              </div>
              <div className="text-[10.5px] text-slate-300">
                {titleKeywords.bestLengthBucket
                  ? isId
                    ? `Panjang judul terbaik: ${
                        titleKeywords.bestLengthBucket.id === 'short'
                          ? 'Pendek (<40)'
                          : titleKeywords.bestLengthBucket.id === 'medium'
                            ? 'Sedang (40-80)'
                            : 'Panjang (>80)'
                      }`
                    : `Best length: ${titleKeywords.bestLengthBucket.id}`
                  : 'N/A'}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Algorithm Rate Signals + Upload Cadence */}
      {showTiming && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="studio-card p-4 space-y-1">
            <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <Share2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isId ? 'Rasio Bagikan (Viral)' : 'Share Rate (Virality)'}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-slate-900">
              {rates.shareRatePct !== null ? `${rates.shareRatePct}%` : 'N/A'}
            </div>
            <div className="text-[10.5px] text-slate-400">
              {isId ? 'Bagikan per 100 tayangan' : 'Shares per 100 views'}
            </div>
          </div>

          <div className="studio-card p-4 space-y-1">
            <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <MessageCircle className="w-3.5 h-3.5 text-sky-500" />
              <span>{isId ? 'Rasio Komentar (Diskusi)' : 'Comment Rate'}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-slate-900">
              {rates.commentRatePct !== null ? `${rates.commentRatePct}%` : 'N/A'}
            </div>
            <div className="text-[10.5px] text-slate-400">
              {isId ? 'Komentar per 100 tayangan' : 'Comments per 100 views'}
            </div>
          </div>

          <div className="studio-card p-4 space-y-1">
            <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <Bookmark className="w-3.5 h-3.5 text-amber-500" />
              <span>{isId ? 'Rasio Simpan (Edukasi)' : 'Save Rate'}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-slate-900">
              {rates.saveRatePct !== null ? `${rates.saveRatePct}%` : 'N/A'}
            </div>
            <div className="text-[10.5px] text-slate-400">
              {rates.saveRatePct !== null
                ? isId
                  ? 'Simpan per 100 tayangan'
                  : 'Saves per 100 views'
                : isId
                  ? 'Tidak dibuka API platform'
                  : 'Not exposed by API'}
            </div>
          </div>

          <div className="studio-card p-4 space-y-1">
            <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-rose-500" />
              <span>{isId ? 'Ritme Upload' : 'Upload Cadence'}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-slate-900">
              {postingTimes.cadencePerWeek !== null
                ? `${postingTimes.cadencePerWeek}x`
                : 'N/A'}
            </div>
            <div className="text-[10.5px] text-slate-400">
              {isId ? 'Rata-rata konten / minggu' : 'Avg posts / week'}
            </div>
          </div>
        </div>
      )}

      {/* Heatmap + Duration Sweet Spot */}
      {showTiming && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Best Posting Time Heatmap (WIB) */}
          <section className="lg:col-span-7 studio-card p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold font-display text-slate-900">
                  {isId ? 'Peta Jam & Hari Tayang Terbaik (WIB)' : 'Best Posting Time Heatmap (WIB)'}
                </h4>
                <p className="text-xs text-slate-500">
                  {isId
                    ? 'Semakin gelap hijau, semakin tinggi rata-rata tayangan pada waktu tersebut.'
                    : 'Darker emerald indicates higher average views during that window.'}
                </p>
              </div>
              {hoveredCell && hoveredCell.postCount > 0 && (
                <span className="text-[11px] font-mono-num bg-slate-900 text-white px-2.5 py-1 rounded-lg">
                  {DAY_LABELS[lang][hoveredCell.dayIndex]} {TIME_SLOTS[hoveredCell.slotIndex].range} ·{' '}
                  {formatCompactNumber(hoveredCell.avgViews)} ({hoveredCell.postCount}{' '}
                  {isId ? 'pos' : 'posts'})
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[420px] space-y-1.5">
                <div className="grid grid-cols-8 gap-1.5 text-[11px] text-slate-500 font-medium text-center">
                  <div className="text-left">{isId ? 'Jam (WIB)' : 'Time (WIB)'}</div>
                  {DAY_LABELS[lang].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>

                {TIME_SLOTS.map((slot) => (
                  <div key={slot.id} className="grid grid-cols-8 gap-1.5 items-center">
                    <div className="text-[10.5px] text-slate-500 leading-tight">
                      <div className="font-semibold text-slate-700">{slot.label[lang]}</div>
                      <div className="font-mono-num text-[9.5px] text-slate-400">
                        {slot.range}
                      </div>
                    </div>
                    {DAY_LABELS[lang].map((_, dayIdx) => {
                      const cell = postingTimes.cells.find(
                        (c) => c.dayIndex === dayIdx && c.slotIndex === slot.id
                      );
                      const count = cell?.postCount ?? 0;
                      const intensity = cell?.intensity ?? 0;
                      const bgClass =
                        count === 0
                          ? 'bg-slate-100/80 text-slate-300 border-slate-200/50'
                          : intensity >= 0.75
                            ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                            : intensity >= 0.45
                              ? 'bg-emerald-400/80 text-slate-900 border-emerald-400 font-semibold'
                              : 'bg-emerald-100 text-emerald-900 border-emerald-200';

                      return (
                        <button
                          key={`${dayIdx}-${slot.id}`}
                          type="button"
                          onMouseEnter={() => cell && setHoveredCell(cell)}
                          onMouseLeave={() => setHoveredCell(null)}
                          className={`h-11 rounded-xl border text-[10.5px] font-mono-num flex flex-col items-center justify-center transition-transform hover:scale-[1.03] ${bgClass}`}
                        >
                          <span>{count > 0 ? formatCompactNumber(cell!.avgViews) : '—'}</span>
                          {count > 0 && (
                            <span className="text-[9px] opacity-80">{count}x</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {postingTimes.sampleSize < 5 && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/70 rounded-xl px-3 py-2">
                {isId
                  ? 'Sampel masih sedikit (< 5 konten). Semakin banyak postingan tersinkron, rekomendasi jam tayang akan semakin akurat.'
                  : 'Small sample (< 5 posts). Recommendations become sharper as more posts sync.'}
              </p>
            )}
          </section>

          {/* Duration Sweet Spot */}
          <section className="lg:col-span-5 studio-card p-5 space-y-4">
            <div>
              <h4 className="text-sm font-bold font-display text-slate-900">
                {isId ? 'Durasi Video Optimal' : 'Optimal Video Duration'}
              </h4>
              <p className="text-xs text-slate-500">
                {isId
                  ? 'Perbandingan rata-rata tayangan berdasarkan panjang video.'
                  : 'Average views across video length brackets.'}
              </p>
            </div>

            {!duration.hasDurationData ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-5 text-center space-y-1.5">
                <div className="text-lg font-bold font-mono-num text-slate-400">N/A</div>
                <p className="text-xs text-slate-500">
                  {isId
                    ? 'API platform ini belum mengirim data durasi video, sehingga durasi optimal ditampilkan sebagai N/A.'
                    : 'This platform API does not expose video duration, so optimal length is shown as N/A.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {duration.buckets.map((b) => {
                  const pct = b.count > 0 ? Math.round((b.avgViews / maxDurViews) * 100) : 0;
                  const isBest = duration.bestBucket?.id === b.id;
                  return (
                    <div key={b.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
                          <span>{b.id}</span>
                          {isBest && (
                            <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-emerald-100 text-emerald-800">
                              {isId ? 'Terbaik' : 'Best'}
                            </span>
                          )}
                        </span>
                        <span className="font-mono-num text-slate-600">
                          {b.count > 0
                            ? `${formatCompactNumber(b.avgViews)} (${b.count}x)`
                            : '0x'}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isBest ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                          style={{ width: b.count > 0 ? `${Math.max(5, pct)}%` : '0%' }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Hashtag & Title Keyword Intelligence */}
      {showKeywords && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Hashtag Intelligence */}
          <section className="lg:col-span-6 studio-card p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold font-display text-slate-900">
                  {isId ? 'Performa Hashtag Terbaik' : 'Top Performing Hashtags'}
                </h4>
                <p className="text-xs text-slate-500">
                  {isId
                    ? `Diurutkan berdasarkan rata-rata tayangan (${hashtags.totalUniqueTags} hashtag unik terdeteksi).`
                    : `Ranked by average views (${hashtags.totalUniqueTags} unique hashtags detected).`}
                </p>
              </div>
              <Hash className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>

            {hashtags.topHashtags.length === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-5 text-center text-xs text-slate-500">
                {isId
                  ? 'Belum ada hashtag yang terdeteksi pada caption/tag konten (N/A).'
                  : 'No hashtags detected in post captions/tags yet (N/A).'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {hashtags.topHashtags.slice(0, 8).map((h) => {
                  const pct = Math.round((h.avgViews / maxTagViews) * 100);
                  return (
                    <div key={h.tag} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900">
                          {h.tag}{' '}
                          <span className="font-normal text-slate-400">({h.count}x)</span>
                        </span>
                        <span className="font-mono-num text-slate-700">
                          {formatCompactNumber(h.avgViews)}{' '}
                          <span className="text-emerald-600 font-semibold">
                            · {h.avgEngagement}%
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500"
                          style={{ width: `${Math.max(6, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Optimal Hashtag Count */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="text-xs font-semibold text-slate-800">
                {isId ? 'Jumlah Hashtag Ideal' : 'Optimal Hashtag Count'}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {hashtags.countBuckets.map((b) => {
                  const isBest = hashtags.bestCountBucket?.id === b.id;
                  return (
                    <div
                      key={b.id}
                      className={`rounded-xl p-2.5 border text-center ${
                        isBest
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-slate-50 border-slate-100'
                      }`}
                    >
                      <div className="text-[10.5px] font-semibold text-slate-600">
                        {b.id} tag
                      </div>
                      <div
                        className={`text-sm font-bold font-mono-num mt-0.5 ${
                          isBest ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {b.count > 0 ? formatCompactNumber(b.avgViews) : 'N/A'}
                      </div>
                      <div className="text-[10px] text-slate-400">{b.count}x</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Keyword & Title Patterns */}
          <section className="lg:col-span-6 studio-card p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold font-display text-slate-900">
                  {isId ? 'Analisa Keyword & Pola Judul' : 'Title Keyword & Structure Signals'}
                </h4>
                <p className="text-xs text-slate-500">
                  {isId
                    ? 'Kata kunci judul yang paling sering mendorong tayangan tinggi.'
                    : 'Title words and structures correlated with higher views.'}
                </p>
              </div>
              <Type className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>

            {titleKeywords.topKeywords.length === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-5 text-center text-xs text-slate-500">
                {isId
                  ? 'Belum cukup judul konten untuk mengekstrak pola kata kunci.'
                  : 'Not enough post titles to extract keyword patterns yet.'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {titleKeywords.topKeywords.slice(0, 8).map((k) => {
                  const pct = Math.round((k.avgViews / maxKwViews) * 100);
                  return (
                    <div key={k.keyword} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900">
                          &ldquo;{k.keyword}&rdquo;{' '}
                          <span className="font-normal text-slate-400">({k.count}x)</span>
                        </span>
                        <span className="font-mono-num text-slate-700">
                          {formatCompactNumber(k.avgViews)}{' '}
                          <span className="text-emerald-600 font-semibold">
                            · {k.avgEngagement}%
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-slate-800"
                          style={{ width: `${Math.max(6, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Title Structure Comparisons */}
            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-1.5">
                <div className="font-semibold text-slate-800">
                  {isId ? 'Judul Pakai Angka' : 'Titles with Numbers'}
                </div>
                <div className="flex items-center justify-between font-mono-num">
                  <span className="text-slate-500">{isId ? 'Pakai angka' : 'With number'}</span>
                  <span className="font-bold text-emerald-700">
                    {titleKeywords.hasNumber.withFeature.count > 0
                      ? formatCompactNumber(titleKeywords.hasNumber.withFeature.avgViews)
                      : 'N/A'}
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono-num">
                  <span className="text-slate-500">{isId ? 'Tanpa angka' : 'No number'}</span>
                  <span className="font-semibold text-slate-700">
                    {titleKeywords.hasNumber.withoutFeature.count > 0
                      ? formatCompactNumber(titleKeywords.hasNumber.withoutFeature.avgViews)
                      : 'N/A'}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-1.5">
                <div className="font-semibold text-slate-800">
                  {isId ? 'Kalimat Tanya vs Pernyataan' : 'Question vs Statement'}
                </div>
                <div className="flex items-center justify-between font-mono-num">
                  <span className="text-slate-500">{isId ? 'Pertanyaan / Cara' : 'Question / How'}</span>
                  <span className="font-bold text-emerald-700">
                    {titleKeywords.isQuestion.withFeature.count > 0
                      ? formatCompactNumber(titleKeywords.isQuestion.withFeature.avgViews)
                      : 'N/A'}
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono-num">
                  <span className="text-slate-500">{isId ? 'Pernyataan biasa' : 'Statement'}</span>
                  <span className="font-semibold text-slate-700">
                    {titleKeywords.isQuestion.withoutFeature.count > 0
                      ? formatCompactNumber(titleKeywords.isQuestion.withoutFeature.avgViews)
                      : 'N/A'}
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
