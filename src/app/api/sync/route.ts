import { NextRequest, NextResponse } from 'next/server';
import { getConnector } from '@/src/connectors';
import { getAppUrl } from '@/src/server/oauthHelpers';
import { getOAuthConfigStatuses } from '@/src/server/oauthRegistry';
import type { Platform } from '@/src/types/uripTani';

export async function POST(req: NextRequest) {
  try {
    let body: { platforms?: unknown } = {};
    try {
      body = (await req.json()) as { platforms?: unknown };
    } catch {
      body = {};
    }

    const requestedPlatforms = Array.isArray(body.platforms)
      ? (body.platforms as Platform[])
      : (['tiktok', 'instagram', 'youtube'] as Platform[]);

    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta',
    });
    const syncedAt = `${formatter.format(now).replace(',', '')} WIB`;
    const next = new Date(now.getTime() + 6 * 60 * 60 * 1000);
    const nextSyncAt = `${formatter.format(next).replace(',', '')} WIB`;

    const oauthStatuses = getOAuthConfigStatuses(getAppUrl(req));

    const results = await Promise.all(
      requestedPlatforms
        .filter((p): p is Platform => ['tiktok', 'instagram', 'youtube'].includes(p))
        .map(async (platform) => {
          const connector = getConnector(platform);
          const oauthInfo = oauthStatuses.find((s) => s.platform === platform);
          const capabilities = connector.getCapabilities();
          return {
            platform,
            status: 'synced' as const,
            mode: 'demo' as const,
            syncedAt,
            nextSyncAt,
            capabilities,
            message: oauthInfo?.configured
              ? `Refreshed ${platform} demo snapshot (OAuth ready in Data Live)`
              : `Refreshed ${platform} demo snapshot via modular connector`,
          };
        })
    );

    return NextResponse.json({ syncedAt, nextSyncAt, results });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Sync failed unexpectedly' },
      { status: 500 }
    );
  }
}
