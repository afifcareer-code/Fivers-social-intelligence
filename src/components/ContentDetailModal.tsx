import { ExternalLink, Flame, RefreshCw, X } from 'lucide-react';
import { useState } from 'react';
import type { AudienceComment, ContentItem } from '../types/uripTani';
import {
  computeMedianViews,
  formatWibDateTime,
  getOutlierMultiplier,
} from '../utils/algorithmSignals';
import {
  formatCompactNumber,
  formatDuration,
  formatPercent,
  formatShortDate,
  platformAccentColor,
  platformLabel,
} from '../utils/formatters';
import { AI_ENABLED } from '../utils/features';
import type { Lang } from '../utils/i18n';
import { BreakdownBars } from './BreakdownBars';
import { CrossPlatformTable, PlainSummary, RetentionChart } from './ContentExplainers';

interface ContentDetailModalProps {
  lang?: Lang;
  item: ContentItem | null;
  allItems?: ContentItem[];
  comments: AudienceComment[];
  onClose: () => void;
  onUpdateAnalysis: (itemId: string, patch: Partial<ContentItem>) => void;
}

function formatWatchTime(seconds: number | null | undefined, lang: Lang): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return 'N/A';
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

export function ContentDetailModal({
  lang = 'id',
  item,
  allItems = [],
  comments,
  onClose,
  onUpdateAnalysis,
}: ContentDetailModalProps) {
  const isId = lang === 'id';
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStatusNote, setAnalysisStatusNote] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  if (!item) return null;

  const relatedComments = comments.filter((c) => c.contentId === item.id);
  const themeCounts = new Map<string, number>();
  for (const c of relatedComments) {
    themeCounts.set(c.theme, (themeCounts.get(c.theme) ?? 0) + 1);
  }

  async function handleRunGeminiAnalysis(forceNewVersion: boolean) {
    if (!item) return;
    setAnalyzing(true);
    setAnalysisError(null);
    setAnalysisStatusNote(null);

    const targetVersion = forceNewVersion ? 'v1.3' : item.analysisVersion || 'v1.2';

    try {
      const res = await fetch('/api/ai/analyze-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(45_000),
        body: JSON.stringify({ item, targetVersion }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error || (isId ? 'Gagal menganalisis konten.' : 'Failed to analyze content.')
        );
      }
      if (data.cached) {
        setAnalysisStatusNote(
          isId
            ? `Menggunakan hasil analisis tersimpan (${data.analysisVersion}, ${data.model}) — tidak memanggil ulang AI.`
            : `Served from cached analysis (${data.analysisVersion}, ${data.model}) — skipped duplicate model call.`
        );
      } else {
        setAnalysisStatusNote(
          isId
            ? `Analisis AI baru (${data.analysisVersion}, ${data.model}) berhasil disimpan.`
            : `Fresh Gemini analysis (${data.analysisVersion}, ${data.model}) saved.`
        );
        if (item.analysis) {
          onUpdateAnalysis(item.id, {
            analyzed: true,
            analysisVersion: data.analysisVersion,
            analysis: {
              ...item.analysis,
              contentPillar: data.contentPillar,
              topic: data.topic,
              tone: data.tone,
              aiVerdict: data.aiVerdict,
              whatToRepeat: data.whatToRepeat,
              whatToImprove: data.whatToImprove,
              analysisVersion: data.analysisVersion,
              model: data.model,
              analyzedAt: new Date().toISOString(),
            },
          });
        }
      }
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'TimeoutError';
      setAnalysisError(
        isTimeout
          ? isId
            ? 'Permintaan analisis melebihi batas waktu. Silakan coba lagi.'
            : 'Analysis request timed out. Please retry.'
          : err instanceof Error
            ? err.message
            : isId
              ? 'Tidak dapat terhubung ke layanan analisis AI.'
              : 'Unable to reach Gemini analysis service.'
      );
    } finally {
      setAnalyzing(false);
    }
  }

  const hint = (id: string, en: string) => (isId ? id : en);
  const number = (value: number | null | undefined) =>
    value === null || value === undefined ? null : formatCompactNumber(value);
  const percent = (value: number | null | undefined, decimals = 1) =>
    value === null || value === undefined ? null : formatPercent(value, decimals);
  const time = (value: number | null | undefined) =>
    value === null || value === undefined ? null : formatWatchTime(value, lang);

  const allCells: Array<{ label: string; value: string | null; hint: string }> = [
    { label: hint('Tayangan', 'Views'), value: number(item.views), hint: hint('berapa kali diputar', 'times played') },
    { label: hint('Jangkauan', 'Reach'), value: number(item.reach), hint: hint('jumlah akun yang melihat', 'accounts that saw it') },
    ...(item.platform === 'instagram'
      ? [{ label: hint('Tayangan Facebook', 'Facebook Views'), value: number(item.facebookViews), hint: hint('dibagikan dari Instagram', 'shared from Instagram') }]
      : []),
    { label: hint('Rata-rata Tonton', 'Avg Watch'), value: time(item.averageWatchDuration), hint: hint('lama satu orang menonton', 'how long one viewer stays') },
    { label: hint('Total Waktu Tonton', 'Total Watch Time'), value: time(item.watchTime), hint: hint('semua penonton dijumlah', 'all viewers together') },
    { label: hint('Retensi', 'Retention'), value: percent(item.retentionRate), hint: hint('rata-rata bagian video yang ditonton', 'average part of the video watched') },
    ...(item.platform === 'instagram'
      ? [{ label: hint('Dilewati < 3 dtk', 'Skipped < 3s'), value: percent(item.skipRate), hint: hint('makin kecil makin bagus', 'lower is better') }]
      : []),
    { label: hint('Suka', 'Likes'), value: number(item.likes), hint: hint('tombol hati / jempol', 'hearts or thumbs up') },
    { label: hint('Komentar', 'Comments'), value: number(item.comments), hint: hint('termasuk balasan', 'including replies') },
    { label: hint('Dibagikan', 'Shares'), value: number(item.shares), hint: hint('dikirim ke orang lain', 'sent to others') },
    { label: hint('Disimpan', 'Saves'), value: number(item.saves), hint: hint('disimpan untuk dilihat lagi', 'kept for later') },
    {
      label: hint('Pengikut Baru', 'New Followers'),
      value: item.followerChange === null ? null : `${item.followerChange >= 0 ? '+' : ''}${item.followerChange}`,
      hint: hint('dari video ini', 'from this video'),
    },
    {
      label: hint('Rasio Interaksi', 'Engagement Rate'),
      value: percent(item.engagementRate, 2),
      hint:
        item.engagementFormula === 'reach_based'
          ? hint('interaksi dibagi jangkauan', 'interactions per account reached')
          : hint('interaksi dibagi tayangan', 'interactions per view'),
    },
  ];
  const metricCells = allCells.filter((c) => c.value !== null);
  const missing = allCells.filter((c) => c.value === null).map((c) => c.label);
  const samePost = item.crossPlatformGroupId
    ? allItems.filter((i) => i.crossPlatformGroupId === item.crossPlatformGroupId)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`${isId ? 'Detail konten' : 'Content detail'}: ${item.title}`}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-3xl bg-slate-50 h-full overflow-y-auto shadow-2xl border-l border-slate-200">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span
                className="px-2.5 py-0.5 rounded-full text-white font-bold"
                style={{ backgroundColor: platformAccentColor(item.platform) }}
              >
                {platformLabel(item.platform)}
              </span>
              <span>
                {item.contentType} · {formatShortDate(item.publishedAt)}
              </span>
            </div>
            <h2 className="text-lg font-bold font-display text-slate-900 truncate">
              {item.title}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-xl hover:bg-slate-50 inline-flex items-center gap-1.5 transition-colors"
            >
              <span>{isId ? 'Buka Asli' : 'Source'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label={isId ? 'Tutup detail konten' : 'Close content detail'}
              className="p-2 text-slate-500 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <PlainSummary item={item} allItems={allItems} lang={lang} />
          {/* Header media + metadata */}
          <div className="studio-card p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
            <div className="md:col-span-5">
              <img
                src={item.thumbnailUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="w-full h-48 md:h-full object-cover rounded-xl bg-slate-100"
              />
            </div>
            <div className="md:col-span-7 space-y-3">
              {(() => {
                const samePlatform = allItems.filter((i) => i.platform === item.platform);
                const median = computeMedianViews(samePlatform);
                const mult = getOutlierMultiplier(item.views, median, samePlatform.length);
                const views = item.views ?? 0;
                const shareRate =
                  item.shares !== null && views > 0
                    ? `${((item.shares / views) * 100).toFixed(2)}%`
                    : 'N/A';
                const commentRate =
                  views > 0 ? `${(((item.comments ?? 0) / views) * 100).toFixed(2)}%` : 'N/A';
                const saveRate =
                  item.saves !== null && views > 0
                    ? `${((item.saves / views) * 100).toFixed(2)}%`
                    : 'N/A';

                return (
                  <>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                        {formatWibDateTime(item.publishedAt, lang)}
                      </span>
                      {mult !== null && (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold border ${
                            mult >= 1.5
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : mult <= 0.65
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          {mult >= 1.5 && <Flame className="w-3 h-3" />}
                          <span>
                            {mult}× {isId ? 'median akun' : 'account median'}
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-500">
                      {isId ? 'Durasi' : 'Duration'}{' '}
                      <span className="font-mono-num font-semibold text-slate-900">
                        {formatDuration(item.duration)}
                      </span>
                      <span aria-hidden="true"> · </span>
                      {isId ? 'Rasio Bagikan' : 'Share rate'}{' '}
                      <span className="font-mono-num font-semibold text-slate-900">{shareRate}</span>
                      <span aria-hidden="true"> · </span>
                      {isId ? 'Komentar' : 'Comment'}{' '}
                      <span className="font-mono-num font-semibold text-slate-900">{commentRate}</span>
                      <span aria-hidden="true"> · </span>
                      {isId ? 'Simpan' : 'Save'}{' '}
                      <span className="font-mono-num font-semibold text-slate-900">{saveRate}</span>
                    </div>
                  </>
                );
              })()}

              <p className="text-sm text-slate-800 leading-relaxed">{item.caption}</p>
              {item.hashtags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {item.hashtags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200/70 text-[11px] font-medium text-slate-700"
                    >
                      {tag.startsWith('#') ? tag : `#${tag}`}
                    </span>
                  ))}
                </div>
              )}

              {AI_ENABLED && (
                <>
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={analyzing}
                      onClick={() => void handleRunGeminiAnalysis(false)}
                      className="px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 rounded-xl hover:bg-slate-200/70 disabled:opacity-60 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${analyzing ? 'animate-spin' : ''}`} />
                      <span>{isId ? 'Cek Analisis Tersimpan' : 'Verify Cached Analysis'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={analyzing}
                      onClick={() => void handleRunGeminiAnalysis(true)}
                      className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-60 transition-colors"
                    >
                      {isId ? 'Analisis Ulang AI' : 'Re-analyze (v1.3)'}
                    </button>
                  </div>
                  {analysisStatusNote && (
                    <p className="text-xs text-emerald-700">{analysisStatusNote}</p>
                  )}
                  {analysisError && <p className="text-xs text-rose-600">{analysisError}</p>}
                </>
              )}
            </div>
          </div>

          {/* Performance Metrics */}
          <section className="studio-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold font-display text-slate-900">
                {isId ? 'Ringkasan Metrik Performa' : 'Performance Metrics'}
              </h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              {metricCells.map((cell) => (
                <div
                  key={cell.label}
                  className="rounded-xl bg-slate-50 border border-slate-100 p-3"
                >
                  <div className="text-[11px] text-slate-500">{cell.label}</div>
                  <div className="text-lg font-bold font-mono-num text-slate-900 mt-0.5">
                    {cell.value}
                  </div>
                  <div className="text-[10px] text-slate-500">{cell.hint}</div>
                </div>
              ))}
            </div>
            {missing.length > 0 && (
              <p className="text-[11px] text-slate-500">
                {isId
                  ? `Tidak diberikan ${platformLabel(item.platform)} untuk postingan ini: `
                  : `${platformLabel(item.platform)} does not report for this post: `}
                {missing.join(', ')}.
              </p>
            )}
          </section>

          {samePost.length > 1 && (
            <CrossPlatformTable posts={samePost} currentId={item.id} lang={lang} />
          )}

          {(item.retentionCurve || item.trafficSources) && (
            <section className="studio-card p-5 space-y-5">
              {item.retentionCurve && (
                <RetentionChart curve={item.retentionCurve} duration={item.duration} lang={lang} />
              )}
              {item.trafficSources && (
                <BreakdownBars
                  title={isId ? 'Penonton datang dari' : 'Where viewers came from'}
                  rows={item.trafficSources}
                  lang={lang}
                />
              )}
            </section>
          )}

          {/* Content Analysis & AI Verdict */}
          {AI_ENABLED && item.analysis && (
            <>
              <section className="studio-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold font-display text-slate-900">
                    {isId ? 'Bedah Pola Konten' : 'Content Intelligence Breakdown'}
                  </h3>
                  <span className="text-[11px] font-mono-num text-slate-400">
                    {item.analysis.model} · {item.analysis.analysisVersion}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">{isId ? 'Pilar' : 'Pillar'}</span>
                    <span className="font-semibold text-slate-900">
                      {item.analysis.parentPillar} / {item.analysis.contentPillar}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">{isId ? 'Topik' : 'Topic'}</span>
                    <span className="font-semibold text-slate-900">{item.analysis.topic}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">
                      {isId ? 'Tipe Hook' : 'Hook Type'}
                    </span>
                    <span className="font-semibold text-emerald-700">
                      {item.analysis.hookType}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">
                      {isId ? 'Format & Gaya' : 'Format & Style'}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {item.analysis.format} · {item.analysis.visualStyle}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">
                      {isId ? 'Gaya & Tempo' : 'Tone & Pacing'}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {item.analysis.tone} · {item.analysis.audio.speechPacing}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">CTA</span>
                    <span className="font-semibold text-slate-900">{item.analysis.cta}</span>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
                  <div className="font-semibold text-slate-900">
                    {isId ? 'Struktur Cerita' : 'Narrative Structure'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600">
                    <div>
                      <span className="font-semibold text-slate-900">Hook:</span>{' '}
                      {item.analysis.structure.hook}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900">
                        {isId ? 'Penjelasan:' : 'Explanation:'}
                      </span>{' '}
                      {item.analysis.structure.explanation}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900">
                        {isId ? 'Penutup:' : 'Payoff:'}
                      </span>{' '}
                      {item.analysis.structure.payoff}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900">
                        {isId ? 'Subjek Visual:' : 'Visual Subject:'}
                      </span>{' '}
                      {item.analysis.visual.mainSubject} ({item.analysis.visual.environment})
                    </div>
                  </div>
                </div>
              </section>

              <section className="bg-slate-900 text-slate-100 rounded-2xl p-5 space-y-4">
                <div>
                  <div className="text-xs text-emerald-400 font-semibold">
                    {isId
                      ? 'Kesimpulan AI · Kenapa Konten Ini Berperforma'
                      : 'AI Verdict · Why It Performed'}
                  </div>
                  <p className="text-sm text-white mt-1 leading-relaxed">
                    {item.analysis.aiVerdict}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/10 text-xs">
                  <div className="space-y-1.5">
                    <div className="font-semibold text-emerald-400">
                      {isId ? 'Yang Perlu Diulang' : 'What to Repeat'}
                    </div>
                    <ul className="space-y-1 text-slate-200 list-disc pl-4">
                      {item.analysis.whatToRepeat.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-semibold text-amber-300">
                      {isId ? 'Yang Bisa Ditingkatkan' : 'What to Improve'}
                    </div>
                    <ul className="space-y-1 text-slate-200 list-disc pl-4">
                      {item.analysis.whatToImprove.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* Audience Comment Themes for this Video */}
          <section className="studio-card p-5 space-y-3">
            <h3 className="text-sm font-bold font-display text-slate-900">
              {isId
                ? `Tema Komentar Audiens (${relatedComments.length} sampel)`
                : `Audience Comment Themes (${relatedComments.length} sampled)`}
            </h3>
            {relatedComments.length === 0 ? (
              <p className="text-xs text-slate-500">
                {isId
                  ? 'Belum ada komentar yang diambil untuk postingan ini.'
                  : 'No comment threads sampled for this post yet.'}
              </p>
            ) : (
              <div className="space-y-3">
                <div className="text-xs text-slate-500">
                  {isId ? 'Tema dominan:' : 'Dominant themes:'}{' '}
                  {Array.from(themeCounts.entries())
                    .map(([theme, cnt]) => `${theme} (${cnt})`)
                    .join(' · ')}
                </div>
                <div className="divide-y divide-slate-100">
                  {relatedComments.map((c) => (
                    <div key={c.id} className="py-2.5 text-xs space-y-0.5">
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="font-semibold text-slate-900">{c.authorHandle}</span>
                        <span>
                          {c.theme} · {c.intent}
                        </span>
                      </div>
                      <p className="text-slate-700">{c.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
