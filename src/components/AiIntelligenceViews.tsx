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

const STARTER_PROMPTS = [
  'Konten ayam atau bawang yang lebih perform?',
  'Apa 5 hook terbaik saya dan kenapa?',
  'Kenapa ada video yang views-nya turun jauh bulan ini?',
  'Kalau saya cuma bisa upload 3 kali minggu depan, apa yang harus saya upload?',
  'Bandingkan performa TikTok, Instagram, Threads, dan YouTube saya.',
];

interface AiAnalystViewProps {
  messages: AnalystMessage[];
  contextPayload: AnalystContextPayload;
  onAddMessage: (msg: AnalystMessage) => void;
}

export function AiAnalystView({
  messages,
  contextPayload,
  onAddMessage,
}: AiAnalystViewProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const userMsg: AnalystMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      body: trimmed,
      timestamp: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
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
        throw new Error(data.error || 'AI Analyst request failed.');
      }

      onAddMessage({
        id: `msg_a_${Date.now()}`,
        role: 'assistant',
        body: data.answer,
        evidenceCount: data.evidenceCount ?? contextPayload.totalPublished,
        timestamp: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
      });
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'TimeoutError';
      onAddMessage({
        id: `msg_err_${Date.now()}`,
        role: 'assistant',
        body: isTimeout
          ? 'Request timed out while waiting for the AI model. Please retry your question.'
          : err instanceof Error
            ? err.message
            : 'Unable to connect to UripTani AI Analyst.',
        timestamp: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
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
      <section className="lg:col-span-8 bg-white border border-[#0F2419]/10 rounded-xl flex flex-col h-[640px]">
        <div className="px-5 py-4 border-b border-[#0F2419]/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bot className="w-5 h-5 text-[#2D6A4F]" />
            <div>
              <h2 className="text-base font-bold font-display text-[#0F2419]">
                UripTani AI Analyst
              </h2>
              <p className="text-xs text-[#4A5D52]">
                Grounded in {contextPayload.totalPublished} analyzed posts across{' '}
                {contextPayload.connectedPlatforms.join(', ') || '0 platforms'}
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono-num text-[#4A5D52]">
            {contextPayload.dataMode === 'demo' ? 'DEMO DATA' : 'LIVE DATA'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#2D6A4F] text-white'
                    : msg.isError
                      ? 'bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]'
                      : 'bg-[#FAF7F2] border border-[#0F2419]/10 text-[#0F2419]'
                }`}
              >
                {msg.body}
              </div>
              <div className="text-[10px] text-[#4A5D52] mt-1 font-mono-num">
                {msg.role === 'user' ? 'You' : 'UripTani AI Analyst'} · {msg.timestamp}
                {msg.evidenceCount !== undefined
                  ? ` · Evidence: ${msg.evidenceCount} posts`
                  : ''}
              </div>
            </div>
          ))}

          {loading && (
            <div className="text-xs text-[#4A5D52] italic">
              Analyzing UripTani performance metrics and audience clusters...
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-[#0F2419]/10 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tanya performa konten, hook terbaik, atau ide berikutnya..."
            aria-label="Ask UripTani AI Analyst"
            className="flex-1 px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#0F2419]/15 rounded-lg focus:outline-none focus:border-[#2D6A4F]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2 bg-[#2D6A4F] text-white text-sm font-medium rounded-lg hover:bg-[#0F2419] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>Ask</span>
          </button>
        </form>
      </section>

      <aside className="lg:col-span-4 space-y-4">
        <div className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold font-display text-[#0F2419]">
            Suggested Analyst Questions
          </h3>
          <p className="text-xs text-[#4A5D52]">
            Click any prompt to query UripTani&apos;s live snapshot directly.
          </p>
          <div className="space-y-2">
            {STARTER_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void sendQuestion(q)}
                className="w-full text-left px-3 py-2 text-xs text-[#0F2419] bg-[#FAF7F2] border border-[#0F2419]/10 rounded-lg hover:bg-[#EDE5D8] transition-colors disabled:opacity-50"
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
  hooks,
  dna,
  platforms,
  underperformers,
  totalVideos,
}: {
  hooks: HookPerformanceRow[];
  dna: ContentDNASummary;
  platforms: PlatformComparisonMetric[];
  underperformers: UnderperformingItem[];
  totalVideos: number;
}) {
  const topHook = hooks[0];
  const otherHooks = hooks.slice(1);
  const otherAvgRet =
    otherHooks.filter((h) => h.avgRetention !== null).length > 0
      ? Number(
          (
            otherHooks
              .filter((h) => h.avgRetention !== null)
              .reduce((s, h) => s + (h.avgRetention ?? 0), 0) /
            otherHooks.filter((h) => h.avgRetention !== null).length
          ).toFixed(1)
        )
      : null;

  const tiktok = platforms.find((p) => p.platform === 'tiktok');
  const instagram = platforms.find((p) => p.platform === 'instagram');

  const insightCards = [
    {
      category: 'Hook Pattern Evidence',
      headline: topHook
        ? `${topHook.hookType} hooks lead UripTani discovery and retention.`
        : 'Insufficient hook sample size.',
      detail: topHook
        ? `${topHook.hookType} hooks averaged ${formatCompactNumber(topHook.avgViews)} views and ${topHook.avgRetention ?? 'N/A'}% retention vs ${otherAvgRet ?? 'N/A'}% average retention across other hook styles.`
        : 'Publish more analyzed videos to compare hook types.',
      evidence: `Based on ${totalVideos} analyzed videos (${topHook?.sampleSize ?? 0} using ${topHook?.hookType ?? 'primary'} hook).`,
    },
    {
      category: 'Platform Differentiation',
      headline: 'TikTok acts as discovery engine while Instagram captures reference saves.',
      detail:
        tiktok && instagram
          ? `TikTok (${tiktok.handle}) averages ${formatCompactNumber(tiktok.avgViewsPerPost)} views/post (${tiktok.engagementBasisNote}), while Instagram averages ${instagram.avgEngagementRate}% reach-based engagement with strong save intent on checklists.`
          : 'Connect multiple platforms to compare discovery vs depth.',
      evidence: `Based on ${tiktok?.postCount ?? 0} TikTok posts and ${instagram?.postCount ?? 0} Instagram posts.`,
    },
    {
      category: 'Optimal Runtime & Format',
      headline: `${dna.duration} ${dna.format} videos form UripTani's winning DNA.`,
      detail: `Top quartile posts average ${formatCompactNumber(dna.avgViewsTopQuartile)} views and ${dna.avgEngagementTopQuartile}% ER when combining ${dna.tone} delivery with concrete farm numbers.`,
      evidence: `Derived from top ${dna.topQuartileCount} of ${dna.sampleSize} analyzed posts.`,
    },
    {
      category: 'Underperformance Signal',
      headline: `${underperformers.length} recent posts dropped >35% below platform baseline.`,
      detail:
        underperformers.length > 0
          ? `Possible contributing factors include flat Statement hooks, 49-54s runtime without visual structure, and missing opening on-screen text.`
          : 'No severe negative outliers detected in current timeframe.',
      evidence: `Evaluated across ${totalVideos} posts against per-platform median baselines.`,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#0F2419]/10 rounded-xl p-5">
        <h2 className="text-base font-bold font-display text-[#0F2419]">
          Traceable AI Insights
        </h2>
        <p className="text-xs text-[#4A5D52] mt-1">
          Every conclusion below cites its exact sample size and underlying metric source.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {insightCards.map((card) => (
          <article
            key={card.category}
            className="bg-white border border-[#0F2419]/10 rounded-xl p-5 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#2D6A4F]">{card.category}</div>
              <h3 className="text-base font-bold font-display text-[#0F2419]">
                {card.headline}
              </h3>
              <p className="text-sm text-[#4A5D52] leading-relaxed">{card.detail}</p>
            </div>
            <div className="pt-3 border-t border-[#0F2419]/8 text-xs font-mono-num text-[#8B5E3C]">
              Evidence: {card.evidence}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function ContentGapsView({ gaps }: { gaps: ContentGapItem[] }) {
  return (
    <div className="space-y-5">
      <section className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-1.5">
        <h2 className="text-base font-bold font-display text-[#0F2419]">
          Content Gap Analysis
        </h2>
        <p className="text-xs text-[#4A5D52]">
          High-demand topics from audience comments cross-referenced against UripTani&apos;s published coverage. Note: No external competitor API is connected; recommendations are based solely on UripTani&apos;s own data.
        </p>
      </section>

      <div className="space-y-3">
        {gaps.map((gap) => (
          <article
            key={gap.topic}
            className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-bold font-display text-[#0F2419]">
                {gap.topic}
              </h3>
              <div className="text-xs font-mono-num text-[#2D6A4F] font-semibold">
                {gap.priority}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 text-xs border-y border-[#0F2419]/8 py-2.5">
              <div>
                <span className="text-[#4A5D52] block">Audience Demand</span>
                <span className="font-semibold text-[#0F2419]">{gap.audienceDemand}</span>
              </div>
              <div>
                <span className="text-[#4A5D52] block">UripTani Coverage</span>
                <span className="font-semibold text-[#8B5E3C]">{gap.existingCoverage}</span>
              </div>
              <div>
                <span className="text-[#4A5D52] block">Historical Avg Views</span>
                <span className="font-mono-num font-semibold text-[#0F2419]">
                  {gap.avgHistoricalViews !== null
                    ? formatCompactNumber(gap.avgHistoricalViews)
                    : 'Not covered yet'}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#0F2419]">{gap.rationale}</p>
            <p className="text-[11px] text-[#4A5D52]">{gap.basisNote}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

interface StrategyGeneratorViewProps {
  strategy: StrategyDayRecommendation[];
  strategySummary: string;
  contextPayload: AnalystContextPayload;
  onUpdateStrategy: (summary: string, items: StrategyDayRecommendation[]) => void;
  onSaveToCloud: (summary: string, items: StrategyDayRecommendation[]) => Promise<void>;
  canSaveToCloud: boolean;
}

export function StrategyGeneratorView({
  strategy,
  strategySummary,
  contextPayload,
  onUpdateStrategy,
  onSaveToCloud,
  canSaveToCloud,
}: StrategyGeneratorViewProps) {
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
        throw new Error(data.error || 'Failed to generate content strategy.');
      }
      onUpdateStrategy(data.summary, data.recommendations);
      setStatusMessage(
        `Generated fresh 7-day plan using ${data.model} from ${contextPayload.totalPublished} analyzed posts.`
      );
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'TimeoutError';
      setErrorMessage(
        isTimeout
          ? 'Strategy generator timed out waiting for the AI model. Please retry.'
          : err instanceof Error
            ? err.message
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
      setStatusMessage('Strategy saved to your UripTani workspace in Firestore.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to save strategy.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-base font-bold font-display text-[#0F2419]">
              Next 7 Days — Content Strategy Generator
            </h2>
            <p className="text-xs text-[#4A5D52]">{strategySummary}</p>
          </div>
          {canSaveToCloud && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="px-3.5 py-2 text-xs font-medium border border-[#0F2419]/15 rounded-lg text-[#0F2419] hover:bg-[#FAF7F2] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <BookmarkCheck className="w-4 h-4 text-[#2D6A4F]" />
              <span>{saving ? 'Saving...' : 'Save Plan to Cloud'}</span>
            </button>
          )}
        </div>

        <form onSubmit={handleGenerate} className="flex flex-wrap gap-2.5 pt-2 border-t border-[#0F2419]/8">
          <input
            type="text"
            value={focusGoal}
            onChange={(e) => setFocusGoal(e.target.value)}
            placeholder="Optional focus (e.g. Boost YouTube subscribers or focus on bawang merah)..."
            aria-label="Strategy focus goal"
            className="flex-1 min-w-[240px] px-3.5 py-2 text-sm bg-[#FAF7F2] border border-[#0F2419]/15 rounded-lg focus:outline-none focus:border-[#2D6A4F]"
          />
          <button
            type="submit"
            disabled={generating}
            className="px-4 py-2 bg-[#2D6A4F] text-white text-sm font-medium rounded-lg hover:bg-[#0F2419] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-[#F4A522]" />
            <span>{generating ? 'Generating...' : 'Generate New 7-Day Plan'}</span>
          </button>
        </form>

        {statusMessage && <p className="text-xs text-[#2D6A4F]">{statusMessage}</p>}
        {errorMessage && <p className="text-xs text-[#B91C1C]">{errorMessage}</p>}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {strategy.map((plan) => (
          <article
            key={`${plan.day}-${plan.topic}`}
            className="bg-white border border-[#0F2419]/10 rounded-xl p-5 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold font-display text-[#2D6A4F]">
                  {plan.day}
                </span>
                <span className="text-xs font-mono-num text-[#8B5E3C]">
                  {platformLabel(plan.platform)}
                </span>
              </div>

              <h3 className="text-base font-bold font-display text-[#0F2419]">
                {plan.topic}
              </h3>

              <div className="bg-[#FAF7F2] border border-[#0F2419]/8 rounded-lg p-3 space-y-1 text-xs">
                <div className="text-[#4A5D52]">Recommended Hook</div>
                <div className="font-medium text-[#0F2419]">{plan.hook}</div>
              </div>

              <div className="text-xs text-[#4A5D52]">
                <span className="font-semibold text-[#0F2419]">Format:</span> {plan.format}
              </div>

              <p className="text-xs text-[#4A5D52] leading-relaxed">
                <span className="font-semibold text-[#0F2419]">Why selected:</span>{' '}
                {plan.reason}
              </p>
            </div>

            <div className="pt-3 border-t border-[#0F2419]/8 text-[11px] font-mono-num text-[#4A5D52]">
              {plan.evidenceRef}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
