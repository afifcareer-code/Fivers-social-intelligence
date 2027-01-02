import { NextResponse, type NextRequest } from 'next/server';
import { isDatabaseConfigured } from '@/src/server/db';
import { readSession, rejectSignedOut } from '@/src/server/liveSession';
import {
  getMissingR2EnvVars,
  isR2Configured,
  isR2DevPublicUrl,
  validateVideoUrl,
} from '@/src/server/r2Storage';
import {
  createScheduledPost,
  listScheduledPosts,
} from '@/src/server/schedulerStore';
import type { CreateScheduledPostInput } from '@/src/types/scheduler';

export async function GET(req: NextRequest) {
  const session = readSession(req);
  const denied = rejectSignedOut(session);
  if (denied) return denied;

  const dbReady = isDatabaseConfigured();
  const workspaceId = session?.workspaceId;
  const posts =
    dbReady && workspaceId ? await listScheduledPosts(workspaceId) : [];

  return NextResponse.json({
    posts,
    databaseConfigured: dbReady,
    r2Configured: isR2Configured(),
    missingR2EnvVars: getMissingR2EnvVars(),
    isR2DevDomain: isR2DevPublicUrl(),
  });
}

export async function POST(req: NextRequest) {
  const session = readSession(req);
  const denied = rejectSignedOut(session);
  if (denied) return denied;

  try {
    const body = (await req.json()) as Partial<CreateScheduledPostInput>;
    if (!body.title?.trim()) {
      return NextResponse.json({ error: 'Judul konten wajib diisi.' }, { status: 400 });
    }
    if (!body.videoUrl?.trim()) {
      return NextResponse.json({ error: 'Video belum diunggah atau URL video kosong.' }, { status: 400 });
    }
    const urlCheck = validateVideoUrl(body.videoUrl);
    if (!urlCheck.ok) {
      return NextResponse.json({ error: urlCheck.error }, { status: 400 });
    }
    if (!body.scheduledAt || Number.isNaN(new Date(body.scheduledAt).getTime())) {
      return NextResponse.json({ error: 'Waktu jadwal tidak valid.' }, { status: 400 });
    }
    if (!Array.isArray(body.targets) || body.targets.length === 0) {
      return NextResponse.json({ error: 'Pilih minimal 1 platform tujuan.' }, { status: 400 });
    }

    if (!isDatabaseConfigured() || !session?.workspaceId) {
      return NextResponse.json(
        { error: 'Database belum terhubung di server.' },
        { status: 503 }
      );
    }

    const post = await createScheduledPost(session.workspaceId, {
      title: body.title.trim(),
      videoUrl: urlCheck.normalized,
      videoKey: body.videoKey ?? null,
      videoMimeType: body.videoMimeType ?? 'video/mp4',
      videoSizeBytes: body.videoSizeBytes ?? null,
      masterCaption: body.masterCaption ?? '',
      masterHashtags: Array.isArray(body.masterHashtags) ? body.masterHashtags : [],
      scheduledAt: new Date(body.scheduledAt).toISOString(),
      targets: body.targets,
    });

    return NextResponse.json({ post }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menyimpan jadwal konten.' },
      { status: 500 }
    );
  }
}
