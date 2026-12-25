import { NextRequest, NextResponse } from 'next/server';
import { buildDiagnosticsReport } from '@/src/server/diagnostics';
import { readSession, rejectSignedOut, resolveSession } from '@/src/server/liveSession';

export async function GET(req: NextRequest) {
  const session = readSession(req);
  const rejected = rejectSignedOut(session);
  if (rejected) return rejected;
  return NextResponse.json(buildDiagnosticsReport(await resolveSession(session), req));
}
