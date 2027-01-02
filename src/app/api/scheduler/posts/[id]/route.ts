import { NextResponse, type NextRequest } from 'next/server';
import { isDatabaseConfigured } from '@/src/server/db';
import { readSession, rejectSignedOut, resolveSession } from '@/src/server/liveSession';
import { saveToken } from '@/src/server/liveStore';
import { publishTargetToPlatform } from '@/src/server/publisherService';
import {
  deleteScheduledPost,
  getScheduledPostById,
  updateTargetPublishOutcome,
} from '@/src/server/schedulerStore';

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

  const deleted = await deleteScheduledPost(session.workspaceId, id);
  if (!deleted) {
    return NextResponse.json({ error: 'Jadwal tidak ditemukan.' }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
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

  const targetsToRun = post.targets.filter((t) => t.status !== 'published');
  for (const target of targetsToRun) {
    const bundle = session.tokens[target.platform];
    if (!bundle) {
      await updateTargetPublishOutcome({
        targetId: target.id,
        postId: post.id,
        status: 'failed',
        errorMessage: `Akun ${target.platform} belum terhubung. Hubungkan di Pengaturan > Koneksi Akun.`,
        incrementRetry: true,
      });
      continue;
    }

    await updateTargetPublishOutcome({
      targetId: target.id,
      postId: post.id,
      status: 'publishing',
      errorMessage: null,
    });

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
  }

  const updated = await getScheduledPostById(session.workspaceId, id);
  return NextResponse.json({ post: updated });
}
