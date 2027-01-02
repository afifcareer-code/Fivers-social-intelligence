import { handleSchedule } from '@vercel/schedules';
import { isDatabaseConfigured } from '@/src/server/db';
import { loadTokens, saveToken } from '@/src/server/liveStore';
import { notifyPublishOutcome } from '@/src/server/notificationService';
import {
  publishTargetToPlatform,
  runBoundedConcurrency,
} from '@/src/server/publisherService';
import {
  claimDuePublishTargets,
  updateTargetPublishOutcome,
} from '@/src/server/schedulerStore';

/**
 * Runs every 15 minutes from vercel.json to publish due scheduled posts.
 * Protected by @vercel/schedules (not callable as a public unauthenticated URL).
 * Uses atomic FOR UPDATE SKIP LOCKED claiming + bounded concurrency (3) to avoid
 * duplicate publishes and sequential 45s polling timeouts.
 */
export const POST = handleSchedule(async () => {
  if (!isDatabaseConfigured()) return;

  const due = await claimDuePublishTargets(new Date(), 20);
  if (due.length === 0) return;

  const tokenCache = new Map<string, Promise<Awaited<ReturnType<typeof loadTokens>>>>();

  await runBoundedConcurrency(due, 3, async ({ workspaceId, post, target }) => {
    let tokensPromise = tokenCache.get(workspaceId);
    if (!tokensPromise) {
      tokensPromise = loadTokens(workspaceId);
      tokenCache.set(workspaceId, tokensPromise);
    }
    const tokens = await tokensPromise;

    const bundle = tokens[target.platform];
    if (!bundle) {
      const errorMessage = `Akun ${target.platform} tidak terhubung saat jadwal tiba.`;
      await updateTargetPublishOutcome({
        targetId: target.id,
        postId: post.id,
        status: 'failed',
        errorMessage,
        incrementRetry: true,
      });
      await notifyPublishOutcome({
        workspaceId,
        platform: target.platform,
        title: target.customTitle || post.title,
        ok: false,
        errorMessage,
      });
      return;
    }

    const outcome = await publishTargetToPlatform(post, target, bundle);
    if (outcome.updatedBundle.accessToken !== bundle.accessToken) {
      await saveToken(workspaceId, target.platform, outcome.updatedBundle);
      tokens[target.platform] = outcome.updatedBundle;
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
      workspaceId,
      platform: target.platform,
      title: target.customTitle || post.title,
      ok: outcome.ok,
      publishedUrl: outcome.publishedUrl,
      errorMessage: outcome.errorMessage,
    });

    console.log(
      `[cron/publish] ${target.platform} post=${post.id} status=${outcome.ok ? 'published' : 'failed'}`
    );
  });
});
