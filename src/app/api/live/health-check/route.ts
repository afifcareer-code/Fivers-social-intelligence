import { NextRequest, NextResponse } from 'next/server';
import { buildDiagnosticsReport } from '@/src/server/diagnostics';
import { probeGeminiLive } from '@/src/server/geminiService';
import { readSession, rejectSignedOut, resolveSession } from '@/src/server/liveSession';
import { isAllowedRequestOrigin } from '@/src/server/oauthHelpers';

export async function POST(req: NextRequest) {
  const session = readSession(req);
  const origin = req.headers.get('origin');
  if (session && origin && !isAllowedRequestOrigin(origin, req)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }
  const rejected = rejectSignedOut(session);
  if (rejected) return rejected;
  const [resolved, geminiProbe] = await Promise.all([resolveSession(session), probeGeminiLive()]);
  return NextResponse.json(buildDiagnosticsReport(resolved, req, geminiProbe));
}
