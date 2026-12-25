import { NextRequest, NextResponse } from 'next/server';
import { analyzeContentWithGemini } from '@/src/server/geminiService';
import { readSession, rejectSignedOut } from '@/src/server/liveSession';
import { checkRateLimit, getClientIp } from '@/src/server/oauthHelpers';
import type { ContentItem } from '@/src/types/uripTani';

export async function POST(req: NextRequest) {
  const rejected = rejectSignedOut(readSession(req));
  if (rejected) return rejected;
  const clientIp = getClientIp(req);
  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      { error: 'Rate limit reached. Please wait before analyzing more items.' },
      { status: 429 }
    );
  }

  let body: {
    item?: ContentItem;
    targetVersion?: unknown;
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const item = body.item;
  const targetVersion =
    typeof body.targetVersion === 'string' ? body.targetVersion : 'v1.2';

  if (!item || !item.id || !item.title) {
    return NextResponse.json({ error: 'Invalid content item payload.' }, { status: 400 });
  }

  try {
    const result = await analyzeContentWithGemini({ item, targetVersion });
    return NextResponse.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Content analysis failed.';
    const status = msg.includes('GEMINI_API_KEY') ? 503 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
