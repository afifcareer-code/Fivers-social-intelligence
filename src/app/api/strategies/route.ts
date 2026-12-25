import { NextRequest, NextResponse } from 'next/server';
import { readSession, rejectSignedOut } from '@/src/server/liveSession';
import { isAllowedRequestOrigin } from '@/src/server/oauthHelpers';
import { loadLatestStrategy, saveStrategy } from '@/src/server/userStore';
import type { StrategyDayRecommendation } from '@/src/types/uripTani';

export async function GET(req: NextRequest) {
  const session = readSession(req);
  const rejected = rejectSignedOut(session);
  if (rejected) return rejected;
  return NextResponse.json({
    strategy: session?.workspaceId ? await loadLatestStrategy(session.workspaceId) : null,
  });
}

export async function POST(req: NextRequest) {
  if (!isAllowedRequestOrigin(req.headers.get('origin'), req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }
  const session = readSession(req);
  const rejected = rejectSignedOut(session);
  if (rejected) return rejected;
  if (!session?.workspaceId) {
    return NextResponse.json({ error: 'Database belum terhubung.' }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as {
    summary?: unknown;
    items?: unknown;
  } | null;
  const items = Array.isArray(body?.items) ? body.items.slice(0, 7) : [];
  if (items.length === 0) {
    return NextResponse.json({ error: 'Strategi masih kosong.' }, { status: 400 });
  }
  await saveStrategy(
    session.workspaceId,
    String(body?.summary ?? '').trim().slice(0, 2000),
    items as StrategyDayRecommendation[]
  );
  return NextResponse.json({ ok: true });
}
