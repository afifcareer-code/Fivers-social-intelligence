import { NextRequest, NextResponse } from 'next/server';
import { buildDiagnosticsReport } from '@/src/server/diagnostics';
import { SESSION_COOKIE_NAME } from '@/src/server/oauthHelpers';

export async function GET(req: NextRequest) {
  const sessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return NextResponse.json(buildDiagnosticsReport(sessionCookie, req));
}
