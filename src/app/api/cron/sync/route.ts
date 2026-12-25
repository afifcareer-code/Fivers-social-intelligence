import { handleSchedule } from '@vercel/schedules';
import { isDatabaseConfigured } from '@/src/server/db';
import { listDueAccounts, saveLogs, saveSyncResult, saveToken } from '@/src/server/liveStore';
import { syncPlatform } from '@/src/server/liveSync';

/** Runs hourly from vercel.json. It has no public URL; only Vercel's scheduler can call it. */
export const POST = handleSchedule(async () => {
  if (!isDatabaseConfigured()) return;

  for (const { workspaceId, platform, bundle } of await listDueAccounts()) {
    const outcome = await syncPlatform(platform, bundle);
    try {
      if (outcome.result) {
        await saveSyncResult(workspaceId, outcome.result, outcome.bundle);
      } else {
        await saveToken(workspaceId, platform, outcome.bundle);
      }
      await saveLogs(workspaceId, [outcome.log]);
      console.log(`${platform}: ${outcome.log.message}`);
    } catch (err) {
      console.error(`${platform}: could not store the hourly sync`, err);
    }
  }
});
