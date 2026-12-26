import { ExternalLink } from 'lucide-react';
import type { ContentItem, RetentionPoint } from '../types/uripTani';
import { computeMedianViews } from '../utils/algorithmSignals';
import { formatCompactNumber, formatDuration, platformLabel } from '../utils/formatters';
import type { Lang } from '../utils/i18n';

/** The numbers of one post said in everyday words. */
export function PlainSummary({
  item,
  allItems,
  lang,
}: {
  item: ContentItem;
  allItems: ContentItem[];
  lang: Lang;
}) {
  const isId = lang === 'id';
  const views = item.views ?? 0;
  if (views <= 0) return null;
  const platform = platformLabel(item.platform);
  const peers = allItems.filter((i) => i.platform === item.platform);
  const median = computeMedianViews(peers);
  const lines = [
    isId
      ? `Diputar ${views.toLocaleString('id-ID')} kali di ${platform}.`
      : `Played ${views.toLocaleString('en-US')} times on ${platform}.`,
  ];
  if (peers.length >= 3 && median > 0) {
    const ratio = views / median;
    const word =
      ratio >= 1.2
        ? isId ? 'di atas' : 'above'
        : ratio <= 0.8
          ? isId ? 'di bawah' : 'below'
          : isId ? 'setara dengan' : 'about the same as';
    lines.push(
      isId
        ? `Itu ${word} biasanya akun Anda (nilai tengah ${formatCompactNumber(median)}).`
        : `That is ${word} your usual (median ${formatCompactNumber(median)}).`
    );
  }
  if (item.likes !== null) {
    const perHundred = ((item.likes / views) * 100).toLocaleString(isId ? 'id-ID' : 'en-US', {
      maximumFractionDigits: 1,
    });
    lines.push(
      isId
        ? `Dari setiap 100 tayangan, sekitar ${perHundred} memberi suka.`
        : `About ${perHundred} likes for every 100 views.`
    );
  }
  if (item.averageWatchDuration !== null && item.duration) {
    lines.push(
      isId
        ? `Rata-rata ditonton ${Math.round(item.averageWatchDuration)} detik dari ${formatDuration(item.duration)}.`
        : `Watched for ${Math.round(item.averageWatchDuration)}s of ${formatDuration(item.duration)} on average.`
    );
  }
  return (
    <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
      <h3 className="text-xs font-bold text-emerald-800">{isId ? 'Artinya' : 'In short'}</h3>
      <p className="text-sm text-slate-800 leading-relaxed mt-1">{lines.join(' ')}</p>
    </section>
  );
}

/** The same video as it did on each platform. */
export function CrossPlatformTable({
  posts,
  currentId,
  lang,
}: {
  posts: ContentItem[];
  currentId: string;
  lang: Lang;
}) {
  const isId = lang === 'id';
  const sorted = [...posts].sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  const best = Math.max(1, sorted[0]?.views ?? 0);
  const cell = (value: number | null) => (value === null ? '–' : formatCompactNumber(value));
  return (
    <section className="studio-card p-5 space-y-3">
      <h3 className="text-sm font-bold font-display text-slate-900">
        {isId ? 'Video yang sama di platform lain' : 'The same video elsewhere'}
      </h3>
      <table className="w-full text-xs">
        <thead className="text-slate-500">
          <tr className="text-right">
            <th className="text-left font-medium py-1">Platform</th>
            <th className="font-medium">{isId ? 'Tayangan' : 'Views'}</th>
            <th className="font-medium">{isId ? 'Suka' : 'Likes'}</th>
            <th className="font-medium">{isId ? 'Komentar' : 'Comments'}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((post) => (
            <tr
              key={post.id}
              className={`text-right border-t border-slate-100 ${post.id === currentId ? 'bg-slate-50 font-semibold' : ''}`}
            >
              <td className="text-left py-2">
                <a href={post.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-slate-900">
                  {platformLabel(post.platform)}
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <div className="h-1 mt-1 rounded-full bg-slate-100 w-24">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${((post.views ?? 0) / best) * 100}%` }}
                  />
                </div>
              </td>
              <td className="font-mono-num">{cell(post.views)}</td>
              <td className="font-mono-num">{cell(post.likes)}</td>
              <td className="font-mono-num">{cell(post.comments)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** How many viewers are still there at each point of the video. */
export function RetentionChart({
  curve,
  duration,
  lang,
}: {
  curve: RetentionPoint[];
  duration: number | null;
  lang: Lang;
}) {
  const isId = lang === 'id';
  const top = Math.max(1, ...curve.map((p) => p.ratio));
  const points = curve.map((p) => `${p.at * 100},${40 - (p.ratio / top) * 38}`).join(' ');
  const middle = curve.find((p) => p.at >= 0.5);
  return (
    <div className="space-y-1">
      <div className="text-xs font-semibold text-slate-900">
        {isId ? 'Penonton bertahan sepanjang video' : 'Viewers staying through the video'}
      </div>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="w-full h-28 text-emerald-600" role="img">
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="flex justify-between text-[10px] text-slate-400 font-mono-num">
        <span>0s</span>
        <span>{formatDuration(duration)}</span>
      </div>
      {middle && (
        <p className="text-[11px] text-slate-500">
          {isId
            ? `Di tengah video, penontonnya sekitar ${Math.round(middle.ratio * 100)}% dari jumlah tayangan.`
            : `Halfway through, viewers are about ${Math.round(middle.ratio * 100)}% of the view count.`}
        </p>
      )}
    </div>
  );
}
