import { NextRequest, NextResponse } from 'next/server';
import {
  generateContentStrategy,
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
      { error: 'Rate limit reached. Please wait before regenerating your strategy.' },
      { status: 429 }
    );
  }

  let body: {
    context?: AnalystContextPayload;
    focusGoal?: unknown;
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const context = body.context;
  const focusGoal =
    typeof body.focusGoal === 'string' ? body.focusGoal.trim().slice(0, 300) : undefined;

  if (!context || typeof context.totalPublished !== 'number') {
    return NextResponse.json({ error: 'Missing grounded analytics context.' }, { status: 400 });
  }

  try {
    const result = await generateContentStrategy({ context, focusGoal });
    return NextResponse.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Strategy generation failed.';
    const status = msg.includes('GEMINI_API_KEY') ? 503 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
