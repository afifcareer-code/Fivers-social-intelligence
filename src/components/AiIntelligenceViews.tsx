import { Bot, Send, Sparkles, BookmarkCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { AnalystContextPayload } from '../server/geminiService';
import type {
  AnalystMessage,
  ContentDNASummary,
  ContentGapItem,
  HookPerformanceRow,
  PlatformComparisonMetric,
  StrategyDayRecommendation,
  UnderperformingItem,
} from '../types/uripTani';
import { formatCompactNumber, platformLabel } from '../utils/formatters';
import type { Lang } from '../utils/i18n';

const STARTER_PROMPTS: Record<Lang, string[]> = {
  id: [
    'Konten mana yang paling tinggi tayangan dan interaksinya?',
    'Apa 5 hook terbaik saya dan kenapa berhasil?',
    'Kenapa ada video yang tayangannya turun jauh bulan ini?',
    'Kalau saya cuma bisa upload 3 kali minggu depan, apa yang harus saya buat?',
    'Bandingkan performa TikTok, Instagram, Threads, dan YouTube saya.',
  ],
  en: [
    'Which content topics get the highest views and engagement?',
    'What are my top 5 hooks and why do they work?',
    'Why did some videos drop significantly in views this month?',
    'If I can only post 3 times next week, what should I publish?',
    'Compare my TikTok, Instagram, Threads, and YouTube performance.',
  ],
};

interface AiAnalystViewProps {
  lang?: Lang;
  messages: AnalystMessage[];
  contextPayload: AnalystContextPayload;
  onAddMessage: (msg: AnalystMessage) => void;
}

export function AiAnalystView({
  lang = 'id',
  messages,
  contextPayload,
  onAddMessage,
}: AiAnalystViewProps) {
  const isId = lang === 'id';
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const userMsg: AnalystMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      body: trimmed,
      timestamp: new Date().toLocaleTimeString(isId ? 'id-ID' : 'en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    onAddMessage(userMsg);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/analyst', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(45_000),
        body: JSON.stringify({
          question: trimmed,
          context: contextPayload,
          history: messages.map((m) => ({ role: m.role, body: m.body })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error || (isId ? 'Permintaan ke AI Analis gagal.' : 'AI Analyst request failed.')
        );
      }

      onAddMessage({
        id: `msg_a_${Date.now()}`,
        role: 'assistant',
        body: data.answer,
        evidenceCount: data.evidenceCount ?? contextPayload.totalPublished,
        timestamp: new Date().toLocaleTimeString(isId ? 'id-ID' : 'en-GB', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'TimeoutError';
      onAddMessage({
        id: `msg_err_${Date.now()}`,
        role: 'assistant',
        body: isTimeout
          ? isId
            ? 'Waktu tunggu habis saat menghubungi model AI. Silakan coba kirim ulang pertanyaan.'
            : 'Request timed out while waiting for the AI model. Please retry your question.'
          : err instanceof Error
            ? err.message
            : isId
              ? 'Tidak dapat terhubung ke UripTani AI Analis.'
              : 'Unable to connect to UripTani AI Analyst.',
        timestamp: new Date().toLocaleTimeString(isId ? 'id-ID' : 'en-GB', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuestion(input);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-8 studio-card flex flex-col h-[640px] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200/70 flex items-center justify-center">
              <Bot className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-base font-bold font-display text-slate-900">
                {isId ? 'UripTani AI Analis' : 'UripTani AI Analyst'}
              </h2>
              <p className="text-xs text-slate-500">
                {isId
                  ? `Berdasarkan ${contextPayload.totalPublished} postingan yang dianalisis di ${
                      contextPayload.connectedPlatforms.join(', ') || '0 platform'
                    }`
                  : `Grounded in ${contextPayload.totalPublished} analyzed posts across ${
                      contextPayload.connectedPlatforms.join(', ') || '0 platforms'
                    }`}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            {isId ? 'DATA LIVE' : 'LIVE DATA'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/50">
          {messages.length === 0 && (
            <div className="h-full flex items-center justify-center text-center px-6">
              <div className="space-y-2 max-w-sm">
                <p className="text-sm font-semibold text-slate-800">
                  {isId ? 'Tanyakan performa kontenmu' : 'Ask about your content performance'}
                </p>
                <p className="text-xs text-slate-500">
                  {isId
                    ? 'Pilih salah satu pertanyaan di sebelah kanan atau ketik pertanyaanmu sendiri.'
                    : 'Pick a suggested prompt on the right or type your own question.'}
                </p>
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed shadow-sm ${
                  msg.role === 'user'
                    ? 'bg-emerald-600 text-white'
                    : msg.isError
                      ? 'bg-rose-50 border border-rose-200 text-rose-800'
                      : 'bg-white border border-slate-200/80 text-slate-800'
                }`}
              >
                {msg.body}
              </div>
              <div className="text-[10px] text-slate-400 mt-1 px-1 font-mono-num">
                {msg.role === 'user'
                  ? isId
                    ? 'Kamu'
                    : 'You'
                  : isId
                    ? 'AI Analis'
                    : 'AI Analyst'}{' '}
                · {msg.timestamp}
                {msg.evidenceCount !== undefined
                  ? isId
                    ? ` · Bukti: ${msg.evidenceCount} pos`
                    : ` · Evidence: ${msg.evidenceCount} posts`
                  : ''}
              </div>
            </div>
          ))}

          {loading && (
            <div className="text-xs text-slate-500 italic px-1">
              {isId
                ? 'Menganalisis metrik performa dan pola audiens...'
                : 'Analyzing performance metrics and audience clusters...'}
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-slate-100 bg-white flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isId
                ? 'Tanya performa konten, hook terbaik, atau ide berikutnya...'
                : 'Ask about content performance, top hooks, or next ideas...'
            }
            aria-label={isId ? 'Tanya AI Analis' : 'Ask UripTani AI Analyst'}
            className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-xl hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>{isId ? 'Kirim' : 'Ask'}</span>
          </button>
        </form>
      </section>

      <aside className="lg:col-span-4 space-y-4">
        <div className="studio-card p-5 space-y-3">
          <h3 className="text-sm font-bold font-display text-slate-900">
            {isId ? 'Pertanyaan Rekomendasi' : 'Suggested Analyst Questions'}
          </h3>
          <p className="text-xs text-slate-500">
            {isId
              ? 'Klik pertanyaan di bawah untuk langsung menganalisis data live.'
              : 'Click any prompt to query your live analytics snapshot directly.'}
          </p>
          <div className="space-y-2">
            {STARTER_PROMPTS[lang].map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void sendQuestion(q)}
                className="w-full text-left px-3.5 py-2.5 text-xs text-slate-700 bg-slate-50 border border-slate-200/80 rounded-xl hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-800 transition-colors disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}

export function InsightsView({
  lang = 'id',
  hooks,
  dna,
  platforms,
  underperformers,
  totalVideos,
}: {
  lang?: Lang;
  hooks: HookPerformanceRow[];
  dna: ContentDNASummary;
  platforms: PlatformComparisonMetric[];
  underperformers: UnderperformingItem[];
  totalVideos: number;
}) {
  const isId = lang === 'id';
  const topHook = hooks[0];
  const otherHooks = hooks.slice(1);
  const otherWithRet = otherHooks.filter((h) => h.avgRetention !== null);
  const otherAvgRet =
    otherWithRet.length > 0
      ? Number(
          (
            otherWithRet.reduce((s, h) => s + (h.avgRetention ?? 0), 0) /
            otherWithRet.length
          ).toFixed(1)
        )
      : null;

  const tiktok = platforms.find((p) => p.platform === 'tiktok');
  const instagram = platforms.find((p) => p.platform === 'instagram');

  const insightCards = [
    {
      category: isId ? 'Bukti Pola Hook' : 'Hook Pattern Evidence',
      headline: topHook
        ? isId
          ? `Hook "${topHook.hookType}" paling unggul untuk jangkauan dan retensi.`
          : `${topHook.hookType} hooks lead discovery and retention.`
        : isId
          ? 'Sampel hook belum mencukupi.'
          : 'Insufficient hook sample size.',
      detail: topHook
        ? isId
          ? `Hook ${topHook.hookType} rata-rata meraih ${formatCompactNumber(topHook.avgViews)} tayangan dan retensi ${topHook.avgRetention ?? 'N/A'}% vs rata-rata ${otherAvgRet ?? 'N/A'}% pada gaya hook lainnya.`
          : `${topHook.hookType} hooks averaged ${formatCompactNumber(topHook.avgViews)} views and ${topHook.avgRetention ?? 'N/A'}% retention vs ${otherAvgRet ?? 'N/A'}% average retention across other hook styles.`
        : isId
          ? 'Tambahkan lebih banyak konten untuk membandingkan gaya hook.'
          : 'Publish more analyzed videos to compare hook types.',
      evidence: isId
        ? `Berdasarkan ${totalVideos} konten yang dianalisis (${topHook?.sampleSize ?? 0} memakai hook ${topHook?.hookType ?? 'utama'}).`
        : `Based on ${totalVideos} analyzed videos (${topHook?.sampleSize ?? 0} using ${topHook?.hookType ?? 'primary'} hook).`,
    },
    {
      category: isId ? 'Perbandingan Platform' : 'Platform Differentiation',
      headline: isId
        ? 'TikTok mendorong jangkauan baru, sementara Instagram kuat di simpanan.'
        : 'TikTok acts as discovery engine while Instagram captures reference saves.',
      detail:
        tiktok && instagram
          ? isId
            ? `TikTok (${tiktok.handle}) rata-rata meraih ${formatCompactNumber(tiktok.avgViewsPerPost)} tayangan/konten, sedangkan Instagram rata-rata ${instagram.avgEngagementRate}% interaksi berbasis jangkauan.`
            : `TikTok (${tiktok.handle}) averages ${formatCompactNumber(tiktok.avgViewsPerPost)} views/post (${tiktok.engagementBasisNote}), while Instagram averages ${instagram.avgEngagementRate}% reach-based engagement with strong save intent on checklists.`
          : isId
            ? 'Hubungkan lebih dari satu platform untuk membandingkan pola jangkauan vs interaksi.'
            : 'Connect multiple platforms to compare discovery vs depth.',
      evidence: isId
        ? `Berdasarkan ${tiktok?.postCount ?? 0} pos TikTok dan ${instagram?.postCount ?? 0} pos Instagram.`
        : `Based on ${tiktok?.postCount ?? 0} TikTok posts and ${instagram?.postCount ?? 0} Instagram posts.`,
    },
    {
      category: isId ? 'Durasi & Format Terbaik' : 'Optimal Runtime & Format',
      headline: isId
        ? `Video ${dna.format} berdurasi ${dna.duration} menjadi format paling efektif.`
        : `${dna.duration} ${dna.format} videos form the winning DNA.`,
      detail: isId
        ? `Konten kuartil atas rata-rata meraih ${formatCompactNumber(dna.avgViewsTopQuartile)} tayangan dan ER ${dna.avgEngagementTopQuartile}% dengan gaya penyampaian ${dna.tone}.`
        : `Top quartile posts average ${formatCompactNumber(dna.avgViewsTopQuartile)} views and ${dna.avgEngagementTopQuartile}% ER when combining ${dna.tone} delivery with concrete numbers.`,
      evidence: isId
        ? `Diambil dari ${dna.topQuartileCount} konten terbaik dari ${dna.sampleSize} sampel.`
        : `Derived from top ${dna.topQuartileCount} of ${dna.sampleSize} analyzed posts.`,
    },
    {
      category: isId ? 'Sinyal Performa Turun' : 'Underperformance Signal',
      headline: isId
        ? `${underperformers.length} konten terbaru turun >35% di bawah rata-rata platform.`
        : `${underperformers.length} recent posts dropped >35% below platform baseline.`,
      detail:
        underperformers.length > 0
          ? isId
            ? 'Kemungkinan penyebabnya meliputi pembuka (hook) yang kurang kuat, alur visual yang datar, atau tidak adanya teks pancingan di detik pertama.'
            : 'Possible contributing factors include flat Statement hooks, longer runtime without visual structure, and missing opening on-screen text.'
          : isId
            ? 'Tidak ada konten dengan penurunan ekstrem pada periode saat ini.'
            : 'No severe negative outliers detected in current timeframe.',
      evidence: isId
        ? `Dievaluasi dari ${totalVideos} konten terhadap median tiap platform.`
        : `Evaluated across ${totalVideos} posts against per-platform median baselines.`,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="studio-card p-5">
        <h2 className="text-base font-bold font-display text-slate-900">
          {isId ? 'Insight AI Terukur' : 'Traceable AI Insights'}
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          {isId
            ? 'Setiap kesimpulan di bawah menyertakan jumlah sampel dan sumber metrik aslinya.'
            : 'Every conclusion below cites its exact sample size and underlying metric source.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {insightCards.map((card) => (
          <article
            key={card.category}
            className="studio-card p-5 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2">
              <div className="text-xs font-semibold text-emerald-600">{card.category}</div>
              <h3 className="text-base font-bold font-display text-slate-900">
                {card.headline}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">{card.detail}</p>
            </div>
            <div className="pt-3 border-t border-slate-100 text-xs font-mono-num text-slate-500">
              {isId ? 'Bukti:' : 'Evidence:'} {card.evidence}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function ContentGapsView({
  lang = 'id',
  gaps,
}: {
  lang?: Lang;
  gaps: ContentGapItem[];
}) {
  const isId = lang === 'id';

  return (
    <div className="space-y-5">
      <section className="studio-card p-5 space-y-1.5">
        <h2 className="text-base font-bold font-display text-slate-900">
          {isId ? 'Analisis Peluang Topik (Content Gap)' : 'Content Gap Analysis'}
        </h2>
        <p className="text-xs text-slate-500">
          {isId
            ? 'Topik yang banyak diminta di komentar dibandingkan dengan konten yang sudah kamu terbitkan. Rekomendasi murni dari data akunmu sendiri (tanpa API kompetitor eksternal).'
            : 'High-demand topics from audience comments cross-referenced against your published coverage. Based solely on your own account data.'}
        </p>
      </section>

      {gaps.length === 0 ? (
        <div className="studio-card p-8 text-center text-xs text-slate-500">
          {isId
            ? 'Belum ada peluang topik yang terdeteksi. Sinkronkan lebih banyak konten dan komentar untuk melihat analisisnya.'
            : 'No content gaps detected yet. Sync more posts and comments to generate gap insights.'}
        </div>
      ) : (
        <div className="space-y-3">
          {gaps.map((gap) => (
            <article key={gap.topic} className="studio-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-bold font-display text-slate-900">
                  {gap.topic}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {gap.priority}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs border-y border-slate-100 py-3">
                <div>
                  <span className="text-slate-500 block">
                    {isId ? 'Minat Audiens' : 'Audience Demand'}
                  </span>
                  <span className="font-semibold text-slate-900">{gap.audienceDemand}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">
                    {isId ? 'Cakupan Saat Ini' : 'Current Coverage'}
                  </span>
                  <span className="font-semibold text-amber-700">{gap.existingCoverage}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">
                    {isId ? 'Rata-rata Tayangan Historis' : 'Historical Avg Views'}
                  </span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {gap.avgHistoricalViews !== null
                      ? formatCompactNumber(gap.avgHistoricalViews)
                      : isId
                        ? 'Belum dibahas'
                        : 'Not covered yet'}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed">{gap.rationale}</p>
              <p className="text-[11px] text-slate-500">{gap.basisNote}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

interface StrategyGeneratorViewProps {
  lang?: Lang;
  strategy: StrategyDayRecommendation[];
  strategySummary: string;
  contextPayload: AnalystContextPayload;
  onUpdateStrategy: (summary: string, items: StrategyDayRecommendation[]) => void;
  onSaveToCloud: (summary: string, items: StrategyDayRecommendation[]) => Promise<void>;
  canSaveToCloud: boolean;
}

export function StrategyGeneratorView({
  lang = 'id',
  strategy,
  strategySummary,
  contextPayload,
  onUpdateStrategy,
  onSaveToCloud,
  canSaveToCloud,
}: StrategyGeneratorViewProps) {
  const isId = lang === 'id';
  const [focusGoal, setFocusGoal] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/ai/strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(45_000),
        body: JSON.stringify({ context: contextPayload, focusGoal }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error ||
            (isId ? 'Gagal membuat strategi konten.' : 'Failed to generate content strategy.')
        );
      }
      onUpdateStrategy(data.summary, data.recommendations);
      setStatusMessage(
        isId
          ? `Rencana 7 hari baru berhasil dibuat (${data.model}) dari ${contextPayload.totalPublished} postingan.`
          : `Generated fresh 7-day plan using ${data.model} from ${contextPayload.totalPublished} analyzed posts.`
      );
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'TimeoutError';
      setErrorMessage(
        isTimeout
          ? isId
            ? 'Pembuatan strategi melebihi batas waktu. Silakan coba lagi.'
            : 'Strategy generator timed out waiting for the AI model. Please retry.'
          : err instanceof Error
            ? err.message
            : isId
              ? 'Tidak dapat terhubung ke layanan AI Strategi.'
              : 'Unable to reach Gemini Strategy Generator.'
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await onSaveToCloud(strategySummary, strategy);
      setStatusMessage(
        isId ? 'Strategi berhasil disimpan ke akunmu.' : 'Strategy saved to your account.'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : isId
            ? 'Gagal menyimpan strategi.'
            : 'Failed to save strategy.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-base font-bold font-display text-slate-900">
              {isId
                ? 'Rencana Konten 7 Hari ke Depan'
                : 'Next 7 Days — Content Strategy Generator'}
            </h2>
            <p className="text-xs text-slate-500">{strategySummary}</p>
          </div>
          {canSaveToCloud && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="px-3.5 py-2 text-xs font-semibold border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <BookmarkCheck className="w-4 h-4 text-emerald-600" />
              <span>
                {saving
                  ? isId
                    ? 'Menyimpan...'
                    : 'Saving...'
                  : isId
                    ? 'Simpan ke Akun'
                    : 'Save Plan to Cloud'}
              </span>
            </button>
          )}
        </div>

        <form
          onSubmit={handleGenerate}
          className="flex flex-wrap gap-2.5 pt-3 border-t border-slate-100"
        >
          <input
            type="text"
            value={focusGoal}
            onChange={(e) => setFocusGoal(e.target.value)}
            placeholder={
              isId
                ? 'Fokus opsional (misal: tambah subscriber YouTube atau fokus topik tertentu)...'
                : 'Optional focus (e.g. Boost YouTube subscribers or focus on a topic)...'
            }
            aria-label={isId ? 'Fokus tujuan strategi' : 'Strategy focus goal'}
            className="flex-1 min-w-[240px] px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={generating}
            className="px-4 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-xl hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>
              {generating
                ? isId
                  ? 'Membuat rencana...'
                  : 'Generating...'
                : isId
                  ? 'Buat Rencana 7 Hari Baru'
                  : 'Generate New 7-Day Plan'}
            </span>
          </button>
        </form>

        {statusMessage && <p className="text-xs text-emerald-700">{statusMessage}</p>}
        {errorMessage && <p className="text-xs text-rose-600">{errorMessage}</p>}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {strategy.map((plan) => (
          <article
            key={`${plan.day}-${plan.topic}`}
            className="studio-card p-5 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold font-display text-emerald-700">
                  {plan.day}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                  {platformLabel(plan.platform)}
                </span>
              </div>

              <h3 className="text-base font-bold font-display text-slate-900">
                {plan.topic}
              </h3>

              <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-1 text-xs">
                <div className="text-slate-500">
                  {isId ? 'Hook Rekomendasi' : 'Recommended Hook'}
                </div>
                <div className="font-medium text-slate-900">{plan.hook}</div>
              </div>

              <div className="text-xs text-slate-600">
                <span className="font-semibold text-slate-900">Format:</span> {plan.format}
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-900">
                  {isId ? 'Alasan dipilih:' : 'Why selected:'}
                </span>{' '}
                {plan.reason}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 text-[11px] font-mono-num text-slate-400">
              {plan.evidenceRef}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
