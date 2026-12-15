import { ExternalLink, RefreshCw, X } from 'lucide-react';
import { useState } from 'react';
import type { AudienceComment, ContentItem } from '../types/uripTani';
import {
  formatCompactNumber,
  formatDuration,
  formatPercent,
  formatShortDate,
  platformLabel,
} from '../utils/formatters';

interface ContentDetailModalProps {
  item: ContentItem | null;
  comments: AudienceComment[];
  onClose: () => void;
  onUpdateAnalysis: (itemId: string, patch: Partial<ContentItem>) => void;
}

export function ContentDetailModal({
  item,
  comments,
  onClose,
  onUpdateAnalysis,
}: ContentDetailModalProps) {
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
        throw new Error(data.error || 'Failed to analyze content');
      }
      if (data.cached) {
        setAnalysisStatusNote(
          `Served from cached analysis (${data.analysisVersion}, ${data.model}) — skipped duplicate model call.`
        );
      } else {
        setAnalysisStatusNote(
          `Fresh Gemini analysis (${data.analysisVersion}, ${data.model}) saved.`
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
          ? 'Analysis request timed out. Please retry.'
          : err instanceof Error
            ? err.message
            : 'Unable to reach Gemini analysis service.'
      );
    } finally {
      setAnalyzing(false);
    }
  }

  const metricCells = [
    { label: 'Views', value: formatCompactNumber(item.views), source: 'First-party' },
    { label: 'Likes', value: formatCompactNumber(item.likes), source: 'First-party' },
    { label: 'Comments', value: formatCompactNumber(item.comments), source: 'First-party' },
    { label: 'Shares', value: formatCompactNumber(item.shares), source: 'First-party' },
    { label: 'Saves', value: formatCompactNumber(item.saves), source: item.saves === null ? 'Unavailable' : 'First-party' },
    { label: 'Reach', value: formatCompactNumber(item.reach), source: item.reach === null ? 'Unavailable' : 'First-party' },
    { label: 'Retention', value: formatPercent(item.retentionRate), source: item.retentionRate === null ? 'Unavailable' : 'First-party' },
    {
      label: 'Engagement Rate',
      value: formatPercent(item.engagementRate, 2),
      source: item.engagementFormula === 'reach_based' ? 'Derived (Reach)' : 'Derived (Views)',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F2419]/60 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Content detail: ${item.title}`}
    >
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-3xl bg-[#FAF7F2] h-full overflow-y-auto shadow-2xl border-l border-[#0F2419]/15">
        <div className="sticky top-0 z-10 bg-white border-b border-[#0F2419]/10 px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-[#4A5D52]">
              {platformLabel(item.platform)} · {item.contentType} · {formatShortDate(item.publishedAt)}
            </div>
            <h2 className="text-lg font-bold font-display text-[#0F2419] truncate">
              {item.title}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 text-xs font-medium text-[#0F2419] border border-[#0F2419]/15 rounded-lg hover:bg-[#F5F0E8] inline-flex items-center gap-1.5"
            >
              <span>Source</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close content detail"
              className="p-2 text-[#4A5D52] hover:text-[#0F2419] rounded-lg hover:bg-[#F5F0E8]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Header media + metadata */}
          <div className="bg-white border border-[#0F2419]/10 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
            <div className="md:col-span-5">
              <img
                src={item.thumbnailUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="w-full h-48 md:h-full object-cover rounded-lg bg-[#F5F0E8]"
              />
            </div>
            <div className="md:col-span-7 space-y-3">
              <div className="text-xs text-[#4A5D52]">
                Duration <span className="font-mono-num text-[#0F2419]">{formatDuration(item.duration)}</span>
                <span aria-hidden="true"> · </span>
                Follower delta{' '}
                <span className="font-mono-num text-[#2D6A4F]">
                  {item.followerChange !== null ? `+${item.followerChange}` : 'N/A (API)'}
                </span>
              </div>
              <p className="text-sm text-[#0F2419] leading-relaxed">{item.caption}</p>
              <div className="text-xs text-[#4A5D52]">{item.hashtags.join(' ')}</div>

              <div className="pt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => handleRunGeminiAnalysis(false)}
                  className="px-3 py-1.5 text-xs font-medium bg-[#F5F0E8] text-[#0F2419] border border-[#0F2419]/15 rounded-lg hover:bg-[#EDE5D8] disabled:opacity-60 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${analyzing ? 'animate-spin' : ''}`} />
                  <span>Verify Cached Analysis</span>
                </button>
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => handleRunGeminiAnalysis(true)}
                  className="px-3 py-1.5 text-xs font-medium bg-[#2D6A4F] text-white rounded-lg hover:bg-[#0F2419] disabled:opacity-60"
                >
                  Re-analyze (v1.3)
                </button>
              </div>
              {analysisStatusNote && (
                <p className="text-xs text-[#2D6A4F]">{analysisStatusNote}</p>
              )}
              {analysisError && (
                <p className="text-xs text-[#B91C1C]">{analysisError}</p>
              )}
            </div>
          </div>

          {/* Performance Metrics */}
          <section className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold font-display text-[#0F2419]">
                Performance Metrics
              </h3>
              <span className="text-[11px] text-[#4A5D52]">
                Unavailable API fields are shown as N/A (API)
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1">
              {metricCells.map((cell) => (
                <div key={cell.label} className="border-t border-[#0F2419]/8 pt-2.5">
                  <div className="text-[11px] text-[#4A5D52]">{cell.label}</div>
                  <div className="text-lg font-bold font-mono-num text-[#0F2419] mt-0.5">
                    {cell.value}
                  </div>
                  <div className="text-[10px] text-[#4A5D52]">{cell.source}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Content Analysis & AI Verdict */}
          {item.analysis && (
            <>
              <section className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold font-display text-[#0F2419]">
                    Content Intelligence Breakdown
                  </h3>
                  <span className="text-[11px] font-mono-num text-[#4A5D52]">
                    {item.analysis.model} · {item.analysis.analysisVersion}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-xs">
                  <div>
                    <span className="text-[#4A5D52] block">Pillar</span>
                    <span className="font-semibold text-[#0F2419]">
                      {item.analysis.parentPillar} / {item.analysis.contentPillar}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#4A5D52] block">Topic</span>
                    <span className="font-semibold text-[#0F2419]">{item.analysis.topic}</span>
                  </div>
                  <div>
                    <span className="text-[#4A5D52] block">Hook Type</span>
                    <span className="font-semibold text-[#2D6A4F]">{item.analysis.hookType}</span>
                  </div>
                  <div>
                    <span className="text-[#4A5D52] block">Format &amp; Style</span>
                    <span className="font-semibold text-[#0F2419]">
                      {item.analysis.format} · {item.analysis.visualStyle}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#4A5D52] block">Tone &amp; Pacing</span>
                    <span className="font-semibold text-[#0F2419]">
                      {item.analysis.tone} · {item.analysis.audio.speechPacing}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#4A5D52] block">CTA</span>
                    <span className="font-semibold text-[#0F2419]">{item.analysis.cta}</span>
                  </div>
                </div>

                <div className="border-t border-[#0F2419]/8 pt-3 space-y-2 text-xs">
                  <div className="font-semibold text-[#0F2419]">Narrative Structure</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#4A5D52]">
                    <div>
                      <span className="font-medium text-[#0F2419]">Hook:</span>{' '}
                      {item.analysis.structure.hook}
                    </div>
                    <div>
                      <span className="font-medium text-[#0F2419]">Explanation:</span>{' '}
                      {item.analysis.structure.explanation}
                    </div>
                    <div>
                      <span className="font-medium text-[#0F2419]">Payoff:</span>{' '}
                      {item.analysis.structure.payoff}
                    </div>
                    <div>
                      <span className="font-medium text-[#0F2419]">Visual Subject:</span>{' '}
                      {item.analysis.visual.mainSubject} ({item.analysis.visual.environment})
                    </div>
                  </div>
                </div>
              </section>

              <section className="bg-[#0F2419] text-[#F5F0E8] rounded-xl p-5 space-y-4">
                <div>
                  <div className="text-xs text-[#F4A522] font-medium">
                    AI Verdict · Why It Performed
                  </div>
                  <p className="text-sm text-white mt-1 leading-relaxed">
                    {item.analysis.aiVerdict}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10 text-xs">
                  <div className="space-y-1.5">
                    <div className="font-semibold text-[#F4A522]">What to Repeat</div>
                    <ul className="space-y-1 text-[#F5F0E8]/90 list-disc pl-4">
                      {item.analysis.whatToRepeat.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-semibold text-white">What to Improve</div>
                    <ul className="space-y-1 text-[#F5F0E8]/90 list-disc pl-4">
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
          <section className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold font-display text-[#0F2419]">
              Audience Comment Themes ({relatedComments.length} sampled)
            </h3>
            {relatedComments.length === 0 ? (
              <p className="text-xs text-[#4A5D52]">
                No comment threads sampled for this post yet.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="text-xs text-[#4A5D52]">
                  Dominant themes:{' '}
                  {Array.from(themeCounts.entries())
                    .map(([theme, cnt]) => `${theme} (${cnt})`)
                    .join(' · ')}
                </div>
                <div className="divide-y divide-[#0F2419]/8">
                  {relatedComments.map((c) => (
                    <div key={c.id} className="py-2 text-xs space-y-0.5">
                      <div className="flex items-center justify-between text-[#4A5D52]">
                        <span className="font-medium text-[#0F2419]">{c.authorHandle}</span>
                        <span>
                          {c.theme} · {c.intent}
                        </span>
                      </div>
                      <p className="text-[#0F2419]">{c.body}</p>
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
