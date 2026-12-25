import { NextRequest, NextResponse } from 'next/server';
import {
  askUripTaniAnalyst,
  type AnalystContextPayload,
} from '@/src/server/geminiService';
import { readSession, rejectSignedOut } from '@/src/server/liveSession';
import { checkRateLimit, getClientIp } from '@/src/server/oauthHelpers';

export async function POST(req: NextRequest) {
  const rejected = rejectSignedOut(readSession(req));
  if (rejected) return rejected;
  const clientIp = getClientIp(req);
  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      { error: 'Rate limit reached. Please wait a moment before sending another analyst query.' },
      { status: 429 }
    );
  }

  let body: {
    question?: unknown;
    context?: AnalystContextPayload;
    history?: unknown;
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const question = typeof body.question === 'string' ? body.question.trim() : '';
  const context = body.context;
  const history = Array.isArray(body.history)
    ? (body.history as Array<{ role: 'user' | 'assistant'; body: string }>)
    : undefined;

  if (!question || question.length > 1500) {
    return NextResponse.json(
      { error: 'Please enter a valid question (1 to 1,500 characters).' },
      { status: 400 }
    );
  }
  if (!context || typeof context.totalPublished !== 'number') {
    return NextResponse.json({ error: 'Missing grounded analytics context.' }, { status: 400 });
  }

  try {
    const result = await askUripTaniAnalyst({ question, context, history });
    return NextResponse.json({
      answer: result.answer,
      model: result.model,
      evidenceCount: context.totalPublished,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Gemini Analyst request failed.';
    const status = msg.includes('GEMINI_API_KEY') ? 503 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
