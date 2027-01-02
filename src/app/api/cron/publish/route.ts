import { handleSchedule } from '@vercel/schedules';
import { isDatabaseConfigured } from '@/src/server/db';
import { loadTokens, saveToken } from '@/src/server/liveStore';
import { publishTargetToPlatform } from '@/src/server/publisherService';
import {
  listDuePublishTargets,
  updateTargetPublishOutcome,
} from '@/src/server/schedulerStore';

/**
 * Runs every 15 minutes from vercel.json to publish due scheduled posts.
 * Protected by @vercel/schedules (not callable as a public unauthenticated URL).
 */
export const POST = handleSchedule(async () => {
  if (!isDatabaseConfigured()) return;

  const due = await listDuePublishTargets(new Date());
  if (due.length === 0) return;

  const tokenCache = new Map<string, Awaited<ReturnType<typeof loadTokens>>>();

  for (const { workspaceId, post, target } of due) {
    let tokens = tokenCache.get(workspaceId);
    if (!tokens) {
      tokens = await loadTokens(workspaceId);
      tokenCache.set(workspaceId, tokens);
    }

    const bundle = tokens[target.platform];
    if (!bundle) {
      await updateTargetPublishOutcome({
        targetId: target.id,
        postId: post.id,
        status: 'failed',
        errorMessage: `Akun ${target.platform} tidak terhubung saat jadwal tiba.`,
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

    console.log(
      `[cron/publish] ${target.platform} post=${post.id} status=${outcome.ok ? 'published' : 'failed'}`
    );
  }
});
