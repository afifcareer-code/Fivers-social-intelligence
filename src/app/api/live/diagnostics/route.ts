import { NextRequest, NextResponse } from 'next/server';
import { buildDiagnosticsReport } from '@/src/server/diagnostics';
import { resolveSession } from '@/src/server/liveSession';
import { SESSION_COOKIE_NAME } from '@/src/server/oauthHelpers';

export async function GET(req: NextRequest) {
  const sessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return NextResponse.json(buildDiagnosticsReport(await resolveSession(sessionCookie), req));
}
