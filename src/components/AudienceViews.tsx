import { Search } from 'lucide-react';
import { useState } from 'react';
import type {
  AudienceComment,
  AudienceWantItem,
  CommentThemeCluster,
  ContentItem,
  Platform,
} from '../types/uripTani';
import { formatShortDate, platformLabel } from '../utils/formatters';
import type { Lang } from '../utils/i18n';

const INTENT_LABELS: Record<string, { id: string; en: string }> = {
  question: { id: 'Pertanyaan', en: 'Question' },
  request: { id: 'Permintaan Konten', en: 'Content Request' },
  pain_point: { id: 'Keluhan / Masalah', en: 'Pain Point' },
  positive: { id: 'Positif', en: 'Positive' },
  confusion: { id: 'Bingung', en: 'Confusion' },
  negative: { id: 'Negatif', en: 'Negative' },
  product_interest: { id: 'Minat Produk', en: 'Product Interest' },
};

const URGENCY_LABELS: Record<string, { id: string; en: string }> = {
  High: { id: 'Tinggi', en: 'High' },
  Medium: { id: 'Sedang', en: 'Medium' },
  Low: { id: 'Rendah', en: 'Low' },
};

const PLATFORM_DOTS: Record<Platform, string> = {
  tiktok: 'bg-cyan-500',
  instagram: 'bg-pink-500',
  youtube: 'bg-red-500',
  threads: 'bg-slate-800',
};

export function CommentsFeedView({
  comments,
  items = [],
  onSelectContent,
  lang = 'id',
}: {
  comments: AudienceComment[];
  items?: ContentItem[];
  onSelectContent?: (item: ContentItem) => void;
  lang?: Lang;
}) {
  const [platformFilter, setPlatformFilter] = useState<Platform | 'all'>('all');
  const [intentFilter, setIntentFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  const itemMap = new Map(items.map((i) => [i.id, i]));

  const filtered = comments.filter((c) => {
    if (platformFilter !== 'all' && c.platform !== platformFilter) return false;
    if (intentFilter !== 'all' && c.intent !== intentFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const hay = `${c.body} ${c.authorHandle} ${c.contentTitle} ${c.theme}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <section className="studio-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold font-display text-slate-900">
            {lang === 'id'
              ? `Komentar Audiens (${filtered.length})`
              : `Audience Comments (${filtered.length})`}
          </h2>
          <p className="text-xs text-slate-500">
            {lang === 'id'
              ? 'Komentar dari platform yang terhubung, dikelompokkan otomatis berdasarkan topik dan maksudnya'
              : 'Comments synced from connected platforms, grouped by topic and intent'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'id' ? 'Cari komentar...' : 'Search comments...'}
              aria-label={lang === 'id' ? 'Cari komentar' : 'Search comments'}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:border-emerald-500 focus:bg-white"
            />
          </div>

          <select
            aria-label={lang === 'id' ? 'Filter platform' : 'Filter by platform'}
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as Platform | 'all')}
            className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-xl"
          >
            <option value="all">{lang === 'id' ? 'Semua Platform' : 'All Platforms'}</option>
            <option value="tiktok">TikTok</option>
            <option value="instagram">Instagram</option>
            <option value="threads">Threads</option>
            <option value="youtube">YouTube</option>
          </select>

          <select
            aria-label={lang === 'id' ? 'Filter jenis komentar' : 'Filter by intent'}
            value={intentFilter}
            onChange={(e) => setIntentFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-xl"
          >
            <option value="all">{lang === 'id' ? 'Semua Jenis' : 'All Intents'}</option>
            <option value="question">{INTENT_LABELS.question[lang]}</option>
            <option value="request">{INTENT_LABELS.request[lang]}</option>
            <option value="pain_point">{INTENT_LABELS.pain_point[lang]}</option>
            <option value="positive">{INTENT_LABELS.positive[lang]}</option>
            <option value="confusion">{INTENT_LABELS.confusion[lang]}</option>
          </select>
        </div>
      </section>

      <section className="studio-card divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {lang === 'id'
              ? 'Belum ada komentar untuk filter ini. YouTube, Instagram, dan Threads menyinkronkan komentar otomatis setelah terhubung (API resmi TikTok belum membuka teks komentar).'
              : 'No comments available for the current filter. YouTube, Instagram, and Threads sync comments automatically once connected.'}
          </div>
        ) : (
          filtered.map((comment) => {
            const linkedPost = itemMap.get(comment.contentId);
            return (
              <div
                key={comment.id}
                className="p-4 sm:p-5 space-y-1.5 hover:bg-slate-50/60 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                    <span className={`w-2 h-2 rounded-full ${PLATFORM_DOTS[comment.platform]}`} />
                    <span>{comment.authorHandle}</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-600">{platformLabel(comment.platform)}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {comment.theme}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {INTENT_LABELS[comment.intent]?.[lang] ?? comment.intent}
                    </span>
                  </div>
                  <div className="font-mono-num text-[11px]">
                    {comment.likeCount} {lang === 'id' ? 'suka' : 'likes'} ·{' '}
                    {formatShortDate(comment.publishedAt)}
                  </div>
                </div>
                <p className="text-sm text-slate-900 leading-relaxed">{comment.body}</p>
                <div className="text-[11px] text-slate-400">
                  {lang === 'id' ? 'Pada konten:' : 'On:'}{' '}
                  {linkedPost && onSelectContent ? (
                    <button
                      type="button"
                      onClick={() => onSelectContent(linkedPost)}
                      className="text-emerald-700 hover:underline font-medium"
                    >
                      {comment.contentTitle}
                    </button>
                  ) : (
                    <span>{comment.contentTitle}</span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}

export function AudienceTopicsView({
  clusters,
  lang = 'id',
}: {
  clusters: CommentThemeCluster[];
  lang?: Lang;
}) {
  const totalCount = clusters.reduce((s, c) => s + c.count, 0);

  return (
    <div className="space-y-5">
      <section className="studio-card p-5 space-y-1">
        <h2 className="text-base font-bold font-display text-slate-900">
          {lang === 'id' ? 'Topik yang Paling Ramai' : 'Top Comment Themes'}
        </h2>
        <p className="text-xs text-slate-500">
          {lang === 'id'
            ? `Dikelompokkan dari ${totalCount} komentar yang sudah tersinkronisasi.`
            : `Grouped from ${totalCount} synced audience comments.`}
        </p>
      </section>

      {clusters.length === 0 ? (
        <section className="studio-card p-8 text-center text-xs text-slate-500">
          {lang === 'id'
            ? 'Belum ada topik komentar. Hubungkan YouTube, Instagram, atau Threads untuk membaca suara audiens.'
            : 'No comment clusters yet. Connect YouTube, Instagram, or Threads to analyze audience voices.'}
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {clusters.map((cluster) => (
            <article key={cluster.theme} className="studio-card p-5 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-base font-bold font-display text-slate-900">
                  {cluster.theme}
                </h3>
                <span className="font-mono-num text-sm font-bold text-emerald-600">
                  {cluster.sharePct}% ({cluster.count})
                </span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500"
                  style={{ width: `${Math.min(100, cluster.sharePct * 3)}%` }}
                />
              </div>
              <div className="text-xs text-slate-500">
                {lang === 'id' ? 'Maksud utama:' : 'Primary intent:'}{' '}
                <span className="font-semibold text-slate-900">
                  {INTENT_LABELS[cluster.topIntent]?.[lang] ?? cluster.topIntent}
                </span>
                {cluster.keywords.length > 0 && (
                  <>
                    {' '}· {lang === 'id' ? 'Kata kunci:' : 'Keywords:'}{' '}
                    {cluster.keywords.join(', ')}
                  </>
                )}
              </div>
              {cluster.sampleQuestions.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                  {cluster.sampleQuestions.map((q, i) => (
                    <p key={i} className="text-slate-500 italic">
                      &ldquo;{q}&rdquo;
                    </p>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function AudienceQuestionsView({
  audienceWants,
  onOpenStrategy,
  lang = 'id',
}: {
  audienceWants: AudienceWantItem[];
  onOpenStrategy?: () => void;
  lang?: Lang;
}) {
  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#090E1A] via-[#0F172A] to-[#0D2B28] text-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-emerald-300 font-semibold">
            {lang === 'id'
              ? 'Masukan Langsung untuk Ide Konten'
              : 'Direct Input for Content Ideas'}
          </div>
          <h2 className="text-xl font-bold font-display text-white">
            {lang === 'id'
              ? 'Pertanyaan yang Paling Sering Ditanyakan'
              : 'What Your Audience Repeatedly Asks'}
          </h2>
        </div>
        {onOpenStrategy && (
          <button
            type="button"
            onClick={onOpenStrategy}
            className="px-4 py-2 bg-emerald-400 text-[#090E1A] text-xs font-bold rounded-xl hover:bg-emerald-300 transition-colors"
          >
            {lang === 'id' ? 'Jadikan Rencana 7 Hari' : 'Turn Into 7-Day Plan'}
          </button>
        )}
      </section>

      <section className="studio-card divide-y divide-slate-100">
        {audienceWants.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {lang === 'id'
              ? 'Belum ada pertanyaan berulang yang ditemukan. Hubungkan YouTube, Instagram, atau Threads untuk menarik komentar.'
              : 'No recurring audience questions found yet. Connect YouTube, Instagram, or Threads to sync comments.'}
          </div>
        ) : (
          audienceWants.map((item) => (
            <div
              key={item.rank}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-slate-100 font-mono-num text-xs font-bold text-slate-700 inline-flex items-center justify-center">
                    {item.rank}
                  </span>
                  <h3 className="text-base font-bold font-display text-slate-900">
                    {item.topic}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                    {lang === 'id' ? 'Prioritas:' : 'Priority:'}{' '}
                    {URGENCY_LABELS[item.urgency]?.[lang] ?? item.urgency}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {lang === 'id' ? 'Contoh pertanyaan:' : 'Example question:'} &ldquo;{item.exampleQuestion}&rdquo;
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-lg font-mono-num font-bold text-emerald-600">
                  {item.sharePct}%
                </div>
                <div className="text-[11px] text-slate-500">
                  {item.commentCount} {lang === 'id' ? 'komentar' : 'comments'}
                </div>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
