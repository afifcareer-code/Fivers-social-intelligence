import { NextResponse, type NextRequest } from 'next/server';
import { isDatabaseConfigured } from '@/src/server/db';
import { readSession, rejectSignedOut } from '@/src/server/liveSession';
import {
  getSessionCookieOptions,
  renewSession,
  serializeSessionCookie,
  SESSION_COOKIE_NAME,
} from '@/src/server/oauthHelpers';
import {
  createUserWorkspace,
  listUserWorkspaces,
  userHasWorkspaceAccess,
} from '@/src/server/userStore';

export async function GET(req: NextRequest) {
  const session = readSession(req);
  const denied = rejectSignedOut(session);
  if (denied) return denied;

  if (!isDatabaseConfigured() || !session?.user?.id || !session.workspaceId) {
    return NextResponse.json({
      workspaces: [],
      activeWorkspaceId: session?.workspaceId ?? null,
    });
  }

  const workspaces = await listUserWorkspaces(
    session.user.id,
    session.user.name || 'Profil Utama'
  );
  return NextResponse.json({
    workspaces,
    activeWorkspaceId: session.workspaceId,
  });
}

/** Creates a new creator profile/brand workspace and switches the active session to it. */
export async function POST(req: NextRequest) {
  const session = readSession(req);
  const denied = rejectSignedOut(session);
  if (denied) return denied;

  if (!isDatabaseConfigured() || !session?.user?.id) {
    return NextResponse.json({ error: 'Database belum terhubung di server.' }, { status: 503 });
  }

  try {
    const body = (await req.json()) as { name?: string };
    const created = await createUserWorkspace(session.user.id, body.name ?? '');
    const workspaces = await listUserWorkspaces(
      session.user.id,
      session.user.name || 'Profil Utama'
    );

    const nextSession = renewSession({
      user: session.user,
      workspaceId: created.id,
      tokens: {},
    });

    const response = NextResponse.json(
      { workspace: created, workspaces, activeWorkspaceId: created.id },
      { status: 201 }
    );
    response.cookies.set(
      SESSION_COOKIE_NAME,
      serializeSessionCookie(nextSession),
      getSessionCookieOptions(req)
    );
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal membuat profil baru.' },
      { status: 400 }
    );
  }
}

/** Switches the active workspace/profile for the signed-in user. */
export async function PATCH(req: NextRequest) {
  const session = readSession(req);
  const denied = rejectSignedOut(session);
  if (denied) return denied;

  if (!isDatabaseConfigured() || !session?.user?.id) {
    return NextResponse.json({ error: 'Database belum terhubung di server.' }, { status: 503 });
  }

  try {
    const body = (await req.json()) as { workspaceId?: string };
    const targetId = body.workspaceId?.trim();
    if (!targetId) {
      return NextResponse.json({ error: 'workspaceId wajib diisi.' }, { status: 400 });
    }

    const allowed = await userHasWorkspaceAccess(session.user.id, targetId);
    if (!allowed) {
      return NextResponse.json({ error: 'Anda tidak memiliki akses ke profil ini.' }, { status: 403 });
    }

    const nextSession = renewSession({
      user: session.user,
      workspaceId: targetId,
      tokens: {},
    });

    const response = NextResponse.json({ ok: true, activeWorkspaceId: targetId });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      serializeSessionCookie(nextSession),
      getSessionCookieOptions(req)
    );
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal berpindah profil.' },
      { status: 400 }
    );
  }
}
