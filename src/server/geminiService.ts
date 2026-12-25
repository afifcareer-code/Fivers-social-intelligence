import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { ContentItem, Platform, StrategyDayRecommendation } from '../types/uripTani';
import { PLATFORMS } from '../utils/platforms';

async function withGeminiRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('429') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
    }
  }
  throw lastError;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiProbeError(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Gemini live check failed.';
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } };
      if (parsed.error?.message) {
        return `Gemini API (${parsed.error.code ?? parsed.error.status ?? 'Error'}): ${parsed.error.message}`;
      }
    } catch {
      // Keep raw message if not JSON
    }
  }
  return raw;
}

export async function probeGeminiLive(): Promise<{
  configured: boolean;
  reachable: boolean;
  latencyMs: number;
  error: string | null;
}> {
  const start = Date.now();
  try {
    const ai = getGeminiClient();
    const resp = await withGeminiRetry(
      () =>
        ai.models.generateContent({
          model: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
          contents: 'Reply with OK.',
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
      1
    );
    const ok = Boolean(resp.text?.trim());
    return {
      configured: true,
      reachable: ok,
      latencyMs: Date.now() - start,
      error: ok ? null : 'Empty response returned from Gemini API.',
    };
  } catch (err) {
    const msg = formatGeminiProbeError(err);
    return {
      configured: !msg.includes('not configured'),
      reachable: false,
      latencyMs: Date.now() - start,
      error: msg,
    };
  }
}

export interface AnalystContextPayload {
  totalPublished: number;
  connectedPlatforms: string[];
  dataMode: 'demo' | 'live';
  kpis: {
    totalViews: number;
    avgEngagementRate: number;
    totalFollowerGrowth: number | null;
  };
  platformBreakdown: Array<{
    platform: string;
    handle: string;
    postCount: number;
    totalViews: number;
    avgViewsPerPost: number;
    avgEngagementRate: number;
    avgRetentionRate: number | null;
    engagementBasisNote: string;
  }>;
  hookPerformance: Array<{
    hookType: string;
    avgViews: number;
    avgRetention: number | null;
    avgEngagement: number;
    sampleSize: number;
  }>;
  contentDna: {
    hook: string;
    duration: string;
    tone: string;
    format: string;
    mainSubjects: string;
    cta: string;
    bestTopic: string;
    sampleSize: number;
  };
  audienceWants: Array<{
    rank: number;
    topic: string;
    sharePct: number;
    exampleQuestion: string;
  }>;
  underperformers: Array<{
    title: string;
    platform: string;
    actualViews: number;
    expectedViews: number;
    variancePct: number;
    contributingFactors: string[];
  }>;
  topContentSummary: Array<{
    title: string;
    platform: string;
    pillar: string;
    topic: string;
    hookType: string;
    views: number | null;
    engagementRate: number | null;
    retentionRate: number | null;
    followerChange: number | null;
    duration: number | null;
  }>;
}

export async function askUripTaniAnalyst(params: {
  question: string;
  context: AnalystContextPayload;
  history?: Array<{ role: 'user' | 'assistant'; body: string }>;
}): Promise<{ answer: string; model: string }> {
  const ai = getGeminiClient();
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  const systemInstruction = `You are UripTani AI Analyst, the senior social media & content intelligence strategist for UripTani (an Indonesian agriculture and livestock creator brand from Brebes, Central Java covering rice farming/sawah, red shallots/bawang merah, layer chickens/ayam petelur, farmer lifestyle, and practical farming education).

Strict Rules:
1. Answer ONLY using the provided grounded UripTani account dataset below. Cite exact numbers, percentages, sample sizes, and content titles from the data.
2. Clearly distinguish first-party metrics vs derived metrics (e.g., reach-based vs views-based engagement rate) vs AI interpretation.
3. For underperformance or causal explanations, use evidence-hedged language ("Strong correlation", "Possible contributing factor", "Insufficient evidence") — never claim unproven causation as absolute fact.
4. Match the user's language naturally (Indonesian when the user asks in Indonesian, English when asked in English), keeping a modern, authentic, Gen Z-friendly Indonesian creator-strategist tone without corporate jargon.
5. Keep answers structured, concise, and actionable so the creator knows exactly what to produce next.

CONNECTED URIPTANI DATA SNAPSHOT (Mode: ${params.context.dataMode.toUpperCase()}):
${JSON.stringify(params.context)}`;

  const conversationTurns =
    params.history
      ?.slice(-6)
      .map((m) => `${m.role === 'user' ? 'User' : 'Analyst'}: ${m.body}`)
      .join('\n\n') ?? '';

  const prompt = conversationTurns
    ? `Previous context:\n${conversationTurns}\n\nCurrent question: ${params.question}`
    : params.question;

  const response = await withGeminiRetry(() =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );

  const text = response.text?.trim();
  if (!text) {
    throw new Error('Empty response returned from Gemini Analyst.');
  }

  return { answer: text, model };
}

export async function generateContentStrategy(params: {
  context: AnalystContextPayload;
  focusGoal?: string;
}): Promise<{
  summary: string;
  recommendations: StrategyDayRecommendation[];
  model: string;
}> {
  const ai = getGeminiClient();
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  const prompt = `Generate a Next 7 Days publishing strategy (Monday, Wednesday, Friday) for UripTani based strictly on the historical performance, Content DNA, Audience Wants, and Underperforming patterns below.
${params.focusGoal ? `Creator focus request: ${params.focusGoal}` : ''}

Ground every single recommendation in real numbers from this snapshot:
${JSON.stringify(params.context)}`;

  const response = await withGeminiRetry(() =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction:
          'You are the UripTani Content Strategy Engine. Output valid JSON matching the schema. Write topics and hooks in natural Indonesian (authentic Brebes/Java farmer tone) and reasons/evidence in clear English or Indonesian with exact sample sizes and metrics.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: '2-sentence strategic rationale grounded in UripTani metrics.',
            },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  day: { type: Type.STRING },
                  topic: { type: Type.STRING },
                  hook: { type: Type.STRING },
                  format: { type: Type.STRING },
                  platform: {
                    type: Type.STRING,
                    description: 'One of: tiktok, instagram, youtube',
                  },
                  reason: { type: Type.STRING },
                  evidenceRef: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    })
  );

  const raw = (response.text ?? '{}').trim();
  const parsed = JSON.parse(raw) as {
    summary?: string;
    recommendations?: Array<{
      day?: string;
      topic?: string;
      hook?: string;
      format?: string;
      platform?: string;
      reason?: string;
      evidenceRef?: string;
    }>;
  };

  const validPlatforms = new Set<string>(PLATFORMS);
  const recommendations: StrategyDayRecommendation[] = (
    parsed.recommendations ?? []
  )
    .slice(0, 7)
    .map((item, idx) => ({
      day: item.day || ['Monday', 'Wednesday', 'Friday'][idx] || `Day ${idx + 1}`,
      topic: item.topic || 'Practical Layer Chicken Feed Breakdown',
      hook: item.hook || 'Kenapa biaya pakan bisa turun tanpa nurunin telur?',
      format: item.format || 'Farm POV · 20-25s Short',
      platform: validPlatforms.has(String(item.platform).toLowerCase())
        ? (String(item.platform).toLowerCase() as Platform)
        : 'tiktok',
      reason: item.reason || 'Aligned with UripTani top-performing Content DNA.',
      evidenceRef:
        item.evidenceRef ||
        `Based on ${params.context.totalPublished} analyzed posts.`,
    }));

  if (recommendations.length === 0) {
    throw new Error('Strategy generator returned no recommendations.');
  }

  return {
    summary:
      parsed.summary ||
      `Generated from ${params.context.totalPublished} analyzed UripTani posts and audience question clusters.`,
    recommendations,
    model,
  };
}

export async function analyzeContentWithGemini(params: {
  item: ContentItem;
  targetVersion: string;
}): Promise<{
  cached: boolean;
  analysisVersion: string;
  model: string;
  aiVerdict: string;
  whatToRepeat: string[];
  whatToImprove: string[];
  contentPillar: string;
  topic: string;
  hookType: string;
  tone: string;
}> {
  // Section 23: Never re-send already-analyzed content on the same analysisVersion
  if (
    params.item.analyzed &&
    params.item.analysis &&
    params.item.analysisVersion === params.targetVersion
  ) {
    return {
      cached: true,
      analysisVersion: params.item.analysisVersion,
      model: params.item.analysis.model,
      aiVerdict: params.item.analysis.aiVerdict,
      whatToRepeat: params.item.analysis.whatToRepeat,
      whatToImprove: params.item.analysis.whatToImprove,
      contentPillar: params.item.analysis.contentPillar,
      topic: params.item.analysis.topic,
      hookType: params.item.analysis.hookType,
      tone: params.item.analysis.tone,
    };
  }

  const ai = getGeminiClient();
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  const response = await withGeminiRetry(() =>
    ai.models.generateContent({
      model,
      contents: `Analyze this UripTani social media post and return structured diagnostic intelligence:
Title: ${params.item.title}
Platform: ${params.item.platform}
Duration (sec): ${params.item.duration ?? 'unknown'}
Caption: ${params.item.caption}
Views: ${params.item.views ?? 'null'}
Likes: ${params.item.likes ?? 'null'}
Comments: ${params.item.comments ?? 'null'}
Shares: ${params.item.shares ?? 'null'}
Saves: ${params.item.saves ?? 'null'}
Retention Rate: ${params.item.retentionRate ?? 'null'}%
Engagement Rate: ${params.item.engagementRate ?? 'null'}% (${params.item.engagementFormula})`,
      config: {
        systemInstruction:
          'You are UripTani Content Intelligence. Classify the content pillar, topic, hookType, tone, and write an evidence-based aiVerdict, 2-3 whatToRepeat items, and 1-2 whatToImprove items. Never invent missing metrics.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            contentPillar: { type: Type.STRING },
            topic: { type: Type.STRING },
            hookType: { type: Type.STRING },
            tone: { type: Type.STRING },
            aiVerdict: { type: Type.STRING },
            whatToRepeat: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            whatToImprove: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    contentPillar?: string;
    topic?: string;
    hookType?: string;
    tone?: string;
    aiVerdict?: string;
    whatToRepeat?: string[];
    whatToImprove?: string[];
  };

  return {
    cached: false,
    analysisVersion: params.targetVersion,
    model,
    contentPillar:
      parsed.contentPillar || params.item.analysis?.contentPillar || 'Agriculture',
    topic: parsed.topic || params.item.analysis?.topic || params.item.title,
    hookType: parsed.hookType || params.item.analysis?.hookType || 'Question',
    tone: parsed.tone || params.item.analysis?.tone || 'Casual Educational',
    aiVerdict:
      parsed.aiVerdict ||
      'Analysis completed using published metadata and engagement signals.',
    whatToRepeat: parsed.whatToRepeat ?? [],
    whatToImprove: parsed.whatToImprove ?? [],
  };
}
