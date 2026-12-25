import { useState } from 'react';
import type {
  AudienceComment,
  AudienceWantItem,
  CommentThemeCluster,
  Platform,
} from '../types/uripTani';
import { formatShortDate, platformLabel } from '../utils/formatters';

export function CommentsFeedView({ comments }: { comments: AudienceComment[] }) {
  const [platformFilter, setPlatformFilter] = useState<Platform | 'all'>('all');
  const [intentFilter, setIntentFilter] = useState<string>('all');

  const filtered = comments.filter((c) => {
    if (platformFilter !== 'all' && c.platform !== platformFilter) return false;
    if (intentFilter !== 'all' && c.intent !== intentFilter) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <section className="bg-white border border-[#0F2419]/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold font-display text-[#0F2419]">
            Analyzed Audience Comments ({filtered.length})
          </h2>
          <p className="text-xs text-[#4A5D52]">
            Comments ingested via platform APIs and classified by theme and audience intent
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter comments by platform"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as Platform | 'all')}
            className="px-3 py-1.5 text-xs bg-[#FAF7F2] border border-[#0F2419]/15 rounded-lg"
          >
            <option value="all">All Platforms</option>
            <option value="tiktok">TikTok</option>
            <option value="instagram">Instagram</option>
            <option value="threads">Threads</option>
            <option value="youtube">YouTube</option>
          </select>

          <select
            aria-label="Filter comments by intent"
            value={intentFilter}
            onChange={(e) => setIntentFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#FAF7F2] border border-[#0F2419]/15 rounded-lg"
          >
            <option value="all">All Intents</option>
            <option value="question">Question</option>
            <option value="request">Content Request</option>
            <option value="pain_point">Pain Point</option>
            <option value="positive">Positive</option>
            <option value="confusion">Confusion</option>
          </select>
        </div>
      </section>

      <section className="bg-white border border-[#0F2419]/10 rounded-xl divide-y divide-[#0F2419]/8">
        {filtered.length === 0 ? (
          <div className="p-6 text-xs text-[#4A5D52]">
            No comments available for the current mode or filter. In Data Live mode, YouTube, Instagram, and Threads sync comments once connected via OAuth (TikTok Display API does not expose comment text).
          </div>
        ) : (
          filtered.map((comment) => (
            <div key={comment.id} className="p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5D52]">
                <div className="font-medium text-[#0F2419]">
                  {comment.authorHandle} · {platformLabel(comment.platform)} ·{' '}
                  <span className="text-[#2D6A4F]">{comment.theme}</span> ({comment.intent})
                </div>
                <div className="font-mono-num">
                  {comment.likeCount} likes · {formatShortDate(comment.publishedAt)}
                </div>
              </div>
              <p className="text-sm text-[#0F2419]">{comment.body}</p>
              <div className="text-[11px] text-[#4A5D52]">
                On: {comment.contentTitle}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

export function AudienceTopicsView({
  clusters,
}: {
  clusters: CommentThemeCluster[];
}) {
  return (
    <div className="space-y-5">
      <section className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-1.5">
        <h2 className="text-base font-bold font-display text-[#0F2419]">
          Comment Theme Clusters
        </h2>
        <p className="text-xs text-[#4A5D52]">
          Recurring terminology, questions, and pain points grouped from {clusters.reduce((s, c) => s + c.count, 0)} analyzed comments.
        </p>
      </section>

      {clusters.length === 0 ? (
        <section className="bg-white border border-[#0F2419]/10 rounded-xl p-6 text-xs text-[#4A5D52]">
          No comment clusters yet. Connect YouTube or Instagram OAuth in Data Live, or switch to Data Demo to inspect clustered comments.
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {clusters.map((cluster) => (
            <article
              key={cluster.theme}
              className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-base font-bold font-display text-[#0F2419]">
                  {cluster.theme}
                </h3>
                <span className="font-mono-num text-sm font-bold text-[#2D6A4F]">
                  {cluster.sharePct}% ({cluster.count})
                </span>
              </div>
              <div className="h-2 bg-[#F5F0E8] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#2D6A4F]"
                  style={{ width: `${Math.min(100, cluster.sharePct * 3)}%` }}
                />
              </div>
              <div className="text-xs text-[#4A5D52]">
                Primary intent: <span className="font-medium text-[#0F2419]">{cluster.topIntent}</span> · Keywords: {cluster.keywords.join(', ')}
              </div>
              {cluster.sampleQuestions.length > 0 && (
                <div className="pt-2 border-t border-[#0F2419]/8 space-y-1 text-xs text-[#0F2419]">
                  {cluster.sampleQuestions.map((q, i) => (
                    <p key={i} className="text-[#4A5D52]">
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
}: {
  audienceWants: AudienceWantItem[];
  onOpenStrategy: () => void;
}) {
  return (
    <div className="space-y-5">
      <section className="bg-[#0F2419] text-[#F5F0E8] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs text-[#F4A522] font-medium">
            Audience Wants · Direct Input to Strategy Engine
          </div>
          <h2 className="text-xl font-bold font-display text-white">
            What Your Audience Repeatedly Asks About
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenStrategy}
          className="px-4 py-2 bg-[#F4A522] text-[#0F2419] text-xs font-semibold rounded-lg hover:bg-[#F4A522]/90"
        >
          Turn Into 7-Day Strategy
        </button>
      </section>

      <section className="bg-white border border-[#0F2419]/10 rounded-xl divide-y divide-[#0F2419]/8">
        {audienceWants.length === 0 ? (
          <div className="p-6 text-xs text-[#4A5D52]">
            No recurring audience questions extracted yet. Sync YouTube or Instagram comments in Data Live, or explore Data Demo.
          </div>
        ) : (
          audienceWants.map((item) => (
            <div
              key={item.rank}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-sm font-bold text-[#8B5E3C]">
                    #{item.rank}
                  </span>
                  <h3 className="text-base font-bold font-display text-[#0F2419]">
                    {item.topic}
                  </h3>
                  <span className="text-xs text-[#4A5D52]">
                    · Priority: {item.urgency}
                  </span>
                </div>
                <p className="text-xs text-[#4A5D52]">
                  Representative question: &ldquo;{item.exampleQuestion}&rdquo;
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-lg font-mono-num font-bold text-[#2D6A4F]">
                  {item.sharePct}%
                </div>
                <div className="text-[11px] text-[#4A5D52]">
                  {item.commentCount} comments
                </div>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
