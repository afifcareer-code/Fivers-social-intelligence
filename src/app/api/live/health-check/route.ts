import { NextRequest, NextResponse } from 'next/server';
import { buildDiagnosticsReport } from '@/src/server/diagnostics';
import { probeGeminiLive } from '@/src/server/geminiService';
import { resolveSession } from '@/src/server/liveSession';
import {
  SESSION_COOKIE_NAME,
  isAllowedRequestOrigin,
} from '@/src/server/oauthHelpers';

export async function POST(req: NextRequest) {
  const sessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const origin = req.headers.get('origin');
  if (sessionCookie && origin && !isAllowedRequestOrigin(origin, req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }
  const [session, geminiProbe] = await Promise.all([
    resolveSession(sessionCookie),
    probeGeminiLive(),
  ]);
  return NextResponse.json(buildDiagnosticsReport(session, req, geminiProbe));
}
