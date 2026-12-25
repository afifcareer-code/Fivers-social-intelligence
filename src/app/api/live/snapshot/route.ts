import { NextRequest, NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/src/server/db';
import { loadSnapshot } from '@/src/server/liveStore';
import { readSession, rejectSignedOut } from '@/src/server/liveSession';

/** What the database holds for this browser's workspace, without contacting any platform. */
export async function GET(req: NextRequest) {
  const session = readSession(req);
  const rejected = rejectSignedOut(session);
  if (rejected) return rejected;
  if (!session?.workspaceId || !isDatabaseConfigured()) {
    return NextResponse.json({ snapshot: null });
  }
  return NextResponse.json({ snapshot: await loadSnapshot(session.workspaceId) });
}
