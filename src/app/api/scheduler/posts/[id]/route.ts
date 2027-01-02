import { NextResponse, type NextRequest } from 'next/server';
import { isDatabaseConfigured } from '@/src/server/db';
import { readSession, rejectSignedOut, resolveSession } from '@/src/server/liveSession';
import { saveToken } from '@/src/server/liveStore';
import { notifyPublishOutcome } from '@/src/server/notificationService';
import { publishTargetToPlatform } from '@/src/server/publisherService';
import { deleteR2Object } from '@/src/server/r2Storage';
import {
  claimTargetForManualPublish,
  deleteScheduledPost,
  getScheduledPostById,
  updateScheduledPost,
  updateTargetPublishOutcome,
} from '@/src/server/schedulerStore';
import type { UpdateScheduledPostInput } from '@/src/types/scheduler';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = readSession(req);
  const denied = rejectSignedOut(session);
  if (denied) return denied;

  const { id } = await context.params;
  if (!isDatabaseConfigured() || !session?.workspaceId) {
    return NextResponse.json({ error: 'Database belum terhubung.' }, { status: 503 });
  }

  const { deleted, videoKey } = await deleteScheduledPost(session.workspaceId, id);
  if (!deleted) {
    return NextResponse.json({ error: 'Jadwal tidak ditemukan.' }, { status: 404 });
  }

  // Clean up orphaned video file in Cloudflare R2
  if (videoKey) {
    await deleteR2Object(videoKey);
  }

  return NextResponse.json({ ok: true });
}

/** Edit title, caption, hashtags, scheduled time, or target platforms before publish. */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = readSession(req);
  const denied = rejectSignedOut(session);
  if (denied) return denied;

  const { id } = await context.params;
  if (!isDatabaseConfigured() || !session?.workspaceId) {
    return NextResponse.json({ error: 'Database belum terhubung.' }, { status: 503 });
  }

  try {
    const body = (await req.json()) as UpdateScheduledPostInput;
    if (body.title !== undefined && !body.title.trim()) {
      return NextResponse.json({ error: 'Judul konten tidak boleh kosong.' }, { status: 400 });
    }
    if (body.scheduledAt !== undefined && Number.isNaN(new Date(body.scheduledAt).getTime())) {
      return NextResponse.json({ error: 'Waktu jadwal tidak valid.' }, { status: 400 });
    }

    const updated = await updateScheduledPost(session.workspaceId, id, {
      title: body.title,
      masterCaption: body.masterCaption,
      masterHashtags: Array.isArray(body.masterHashtags) ? body.masterHashtags : undefined,
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt).toISOString() : undefined,
      targets: Array.isArray(body.targets) ? body.targets : undefined,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Jadwal tidak ditemukan.' }, { status: 404 });
    }
    return NextResponse.json({ post: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memperbarui jadwal konten.' },
      { status: 500 }
    );
  }
}

/** Manually trigger publish-now or retry failed targets for a scheduled post. */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rawSession = readSession(req);
  const denied = rejectSignedOut(rawSession);
  if (denied) return denied;

  const session = await resolveSession(rawSession);
  const { id } = await context.params;

  if (!isDatabaseConfigured() || !session?.workspaceId) {
    return NextResponse.json({ error: 'Database belum terhubung.' }, { status: 503 });
  }

  const post = await getScheduledPostById(session.workspaceId, id);
  if (!post) {
    return NextResponse.json({ error: 'Jadwal tidak ditemukan.' }, { status: 404 });
  }

  const targetsToRun = post.targets.filter(
    (t) => t.status === 'scheduled' || t.status === 'failed'
  );
  for (const target of targetsToRun) {
    // Atomic claim prevents duplicate publish if cron picked up the same target concurrently
    const claimed = await claimTargetForManualPublish(target.id);
    if (!claimed) continue;

    const bundle = session.tokens[target.platform];
    if (!bundle) {
      const errorMessage = `Akun ${target.platform} belum terhubung. Hubungkan di Pengaturan > Koneksi Akun.`;
      await updateTargetPublishOutcome({
        targetId: target.id,
        postId: post.id,
        status: 'failed',
        errorMessage,
        incrementRetry: true,
      });
      await notifyPublishOutcome({
        workspaceId: session.workspaceId,
        platform: target.platform,
        title: target.customTitle || post.title,
        ok: false,
        errorMessage,
      });
      continue;
    }

    const outcome = await publishTargetToPlatform(post, target, bundle);
    if (outcome.updatedBundle.accessToken !== bundle.accessToken) {
      await saveToken(session.workspaceId, target.platform, outcome.updatedBundle);
    }

    await updateTargetPublishOutcome({
      targetId: target.id,
      postId: post.id,
      status: outcome.ok ? 'published' : 'failed',
      publishedUrl: outcome.publishedUrl,
      platformPostId: outcome.platformPostId,
      errorMessage: outcome.errorMessage,
      incrementRetry: !outcome.ok,
    });

    await notifyPublishOutcome({
      workspaceId: session.workspaceId,
      platform: target.platform,
      title: target.customTitle || post.title,
      ok: outcome.ok,
      publishedUrl: outcome.publishedUrl,
      errorMessage: outcome.errorMessage,
    });
  }

  const updated = await getScheduledPostById(session.workspaceId, id);
  return NextResponse.json({ post: updated });
}
