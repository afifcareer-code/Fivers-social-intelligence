import { ArrowUpRight, AlertCircle } from 'lucide-react';
import type {
  ContentItem,
  CrossPlatformGroup,
  Platform,
  PlatformComparisonMetric,
  SocialAccount,
} from '../types/uripTani';
import {
  formatCompactNumber,
  formatPercent,
  formatShortDate,
  platformLabel,
} from '../utils/formatters';
import { PlatformComparisonBars } from './Charts';

interface CrossPlatformViewProps {
  groups: CrossPlatformGroup[];
  comparison: PlatformComparisonMetric[];
  onSelectContent: (item: ContentItem) => void;
}

export function CrossPlatformView({
  groups,
  comparison,
  onSelectContent,
}: CrossPlatformViewProps) {
  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 className="text-base font-bold font-display text-[#0F2419]">
              Normalized Platform Overview
            </h2>
            <p className="text-xs text-[#4A5D52]">
              Raw views are never compared in isolation — each platform shows its official Engagement Rate denominator.
            </p>
          </div>
        </div>
        <PlatformComparisonBars platforms={comparison} />
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold font-display text-[#0F2419]">
            Matched Cross-Platform Content ({groups.length} multi-platform series)
          </h2>
          <p className="text-xs text-[#4A5D52]">
            Same or adapted content published across TikTok, Instagram, Threads, and YouTube Shorts
          </p>
        </div>

        {groups.length === 0 ? (
          <div className="bg-white border border-[#0F2419]/10 rounded-xl p-8 text-center text-sm text-[#4A5D52]">
            Connect at least two platforms to compare matched cross-platform performance.
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map((group) => (
              <article
                key={group.groupId}
                className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs text-[#4A5D52]">
                      {group.topic} · Hook: {group.hookType}
                    </div>
                    <h3 className="text-base font-bold font-display text-[#0F2419]">
                      {group.canonicalTitle}
                    </h3>
                  </div>
                  <div className="text-xs font-mono-num text-[#2D6A4F]">
                    Discovery leader: {platformLabel(group.bestPlatformByViews)} · ER leader:{' '}
                    {platformLabel(group.bestPlatformByEngagement)}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectContent(item)}
                      className="text-left border border-[#0F2419]/10 rounded-lg p-3.5 hover:bg-[#FAF7F2] transition-colors space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0F2419]">
                          {platformLabel(item.platform)}
                        </span>
                        <span className="text-[11px] text-[#4A5D52] inline-flex items-center gap-1">
                          <span>{item.contentType}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[#0F2419]/8 text-xs">
                        <div>
                          <div className="text-[10px] text-[#4A5D52]">Views</div>
                          <div className="font-mono-num font-semibold text-[#0F2419]">
                            {formatCompactNumber(item.views)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#4A5D52]">Engagement</div>
                          <div className="font-mono-num font-semibold text-[#2D6A4F]">
                            {formatPercent(item.engagementRate, 2)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#4A5D52]">Retention</div>
                          <div className="font-mono-num font-semibold text-[#0F2419]">
                            {formatPercent(item.retentionRate)}
                          </div>
                        </div>
                      </div>
                      <div className="text-[10px] text-[#4A5D52]">
                        {item.engagementFormula === 'reach_based'
                          ? 'Reach-based ER'
                          : 'Views-based ER (Reach N/A)'}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="bg-[#FAF7F2] border border-[#0F2419]/10 rounded-lg p-3.5 text-xs text-[#0F2419]">
                  <span className="font-semibold text-[#2D6A4F]">AI Insight: </span>
                  {group.insightSummary}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

interface PlatformDetailViewProps {
  platform: Platform;
  account: SocialAccount | undefined;
  items: ContentItem[];
  onSelectContent: (item: ContentItem) => void;
  onGoConnections: () => void;
}

export function PlatformDetailView({
  platform,
  account,
  items,
  onSelectContent,
  onGoConnections,
}: PlatformDetailViewProps) {
  const platItems = items
    .filter((i) => i.platform === platform)
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0));

  if (!account || account.status !== 'connected') {
    return (
      <div className="bg-white border border-[#0F2419]/10 rounded-xl p-8 max-w-xl mx-auto text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-[#8B5E3C] mx-auto" />
        <h2 className="text-lg font-bold font-display text-[#0F2419]">
          {platformLabel(platform)} is currently disconnected
        </h2>
        <p className="text-sm text-[#4A5D52]">
          The rest of UripTani Social Intelligence remains active. Reconnect {account?.handle ?? platformLabel(platform)} in Social Accounts to resume platform telemetry.
        </p>
        <button
          type="button"
          onClick={onGoConnections}
          className="px-4 py-2 bg-[#2D6A4F] text-white text-sm font-medium rounded-lg hover:bg-[#0F2419] transition-colors"
        >
          Manage Social Accounts
        </button>
      </div>
    );
  }

  const totalViews = platItems.reduce((s, i) => s + (i.views ?? 0), 0);
  const avgEng =
    platItems.length > 0
      ? Number(
          (
            platItems.reduce((s, i) => s + (i.engagementRate ?? 0), 0) /
            platItems.length
          ).toFixed(2)
        )
      : 0;
  const retItems = platItems.filter((i) => i.retentionRate !== null);
  const avgRet =
    retItems.length > 0
      ? Number(
          (
            retItems.reduce((s, i) => s + (i.retentionRate ?? 0), 0) /
            retItems.length
          ).toFixed(1)
        )
      : null;

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#4A5D52]">
              {platformLabel(platform)} · {account.mode === 'demo' ? 'Demo Mode' : 'Official OAuth'} · Last sync {account.lastSyncAt}
            </div>
            <h2 className="text-lg font-bold font-display text-[#0F2419]">
              {account.handle} ({formatCompactNumber(account.followers)} followers)
            </h2>
          </div>
          <span className="text-xs font-medium text-[#2D6A4F]">Connected</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-[#0F2419]/8">
          <div>
            <div className="text-xs text-[#4A5D52]">Published Posts</div>
            <div className="text-xl font-bold font-mono-num text-[#0F2419]">{platItems.length}</div>
          </div>
          <div>
            <div className="text-xs text-[#4A5D52]">Total Views</div>
            <div className="text-xl font-bold font-mono-num text-[#0F2419]">
              {formatCompactNumber(totalViews)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#4A5D52]">Avg Engagement Rate</div>
            <div className="text-xl font-bold font-mono-num text-[#2D6A4F]">{avgEng}%</div>
          </div>
          <div>
            <div className="text-xs text-[#4A5D52]">Avg Retention Rate</div>
            <div className="text-xl font-bold font-mono-num text-[#0F2419]">
              {avgRet !== null ? `${avgRet}%` : 'N/A (API)'}
            </div>
          </div>
        </div>

        <div className="text-xs text-[#4A5D52] bg-[#FAF7F2] border border-[#0F2419]/8 rounded-lg p-3">
          API Transparency: {account.apiCapabilities.notes}
        </div>
      </section>

      <section className="bg-white border border-[#0F2419]/10 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#0F2419]/10">
          <h3 className="text-base font-bold font-display text-[#0F2419]">
            {platformLabel(platform)} Content Performance
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#0F2419]/10 text-xs text-[#4A5D52] bg-[#FAF7F2]">
                <th className="py-2.5 px-4 font-medium">Content</th>
                <th className="py-2.5 px-3 font-medium">Pillar &amp; Hook</th>
                <th className="py-2.5 px-3 font-medium text-right">Views</th>
                <th className="py-2.5 px-3 font-medium text-right">Engagement</th>
                <th className="py-2.5 px-3 font-medium text-right">Retention</th>
                <th className="py-2.5 px-4 font-medium text-right">Published</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F2419]/8">
              {platItems.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-[#FAF7F2] transition-colors"
                >
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onSelectContent(item)}
                      className="flex items-center gap-3 text-left group"
                    >
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-12 h-9 object-cover rounded shrink-0"
                      />
                      <span className="font-medium text-[#0F2419] group-hover:text-[#2D6A4F] line-clamp-1">
                        {item.title}
                      </span>
                    </button>
                  </td>
                  <td className="py-3 px-3 text-xs text-[#4A5D52]">
                    {item.analysis?.contentPillar ?? 'N/A'} · {item.analysis?.hookType ?? 'N/A'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num text-[#0F2419]">
                    {formatCompactNumber(item.views)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num text-[#2D6A4F]">
                    {formatPercent(item.engagementRate, 2)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num text-[#0F2419]">
                    {formatPercent(item.retentionRate)}
                  </td>
                  <td className="py-3 px-4 text-right text-xs text-[#4A5D52] whitespace-nowrap">
                    {formatShortDate(item.publishedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
