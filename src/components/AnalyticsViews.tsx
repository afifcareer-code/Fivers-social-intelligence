import { AlertCircle, ArrowUpRight, Clock, Eye, Heart, Users } from 'lucide-react';
import { useState } from 'react';
import type {
  ContentItem,
  CrossPlatformGroup,
  Platform,
  PlatformComparisonMetric,
  SocialAccount,
} from '../types/uripTani';
import {
  formatCompactNumber,
  formatDuration,
  formatPercent,
  formatShortDate,
  platformLabel,
} from '../utils/formatters';
import { COPY, type Lang } from '../utils/i18n';
import { PlatformComparisonBars } from './Charts';

interface CrossPlatformViewProps {
  lang?: Lang;
  groups: CrossPlatformGroup[];
  comparison: PlatformComparisonMetric[];
  onSelectContent: (item: ContentItem) => void;
}

export function CrossPlatformView({
  lang = 'id',
  groups,
  comparison,
  onSelectContent,
}: CrossPlatformViewProps) {
  const t = COPY[lang];

  return (
    <div className="space-y-6">
      <section className="studio-card p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold font-display text-slate-900">
            {t.overview.comparisonTitle}
          </h2>
          <p className="text-xs text-slate-500">{t.overview.comparisonSub}</p>
        </div>
        <PlatformComparisonBars platforms={comparison} lang={lang} />
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold font-display text-slate-900">
            {lang === 'id'
              ? `Konten yang Sama di Beberapa Platform (${groups.length})`
              : `Matched Cross-Platform Series (${groups.length})`}
          </h2>
          <p className="text-xs text-slate-500">
            {lang === 'id'
              ? 'Lihat di platform mana sebuah topik bekerja paling maksimal'
              : 'See where the same or adapted content performed best'}
          </p>
        </div>

        {groups.length === 0 ? (
          <div className="studio-card p-8 text-center text-sm text-slate-500">
            {lang === 'id'
              ? 'Hubungkan minimal dua platform untuk membandingkan performa konten yang sama.'
              : 'Connect at least two platforms to compare matched cross-platform posts.'}
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map((group) => (
              <article key={group.groupId} className="studio-card p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500">
                      {group.topic} · Hook: {group.hookType}
                    </div>
                    <h3 className="text-base font-bold font-display text-slate-900">
                      {group.canonicalTitle}
                    </h3>
                  </div>
                  <div className="text-xs font-mono-num text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                    {lang === 'id' ? 'Tayangan tertinggi' : 'Top views'}:{' '}
                    {platformLabel(group.bestPlatformByViews)} ·{' '}
                    {lang === 'id' ? 'Interaksi tertinggi' : 'Top ER'}:{' '}
                    {platformLabel(group.bestPlatformByEngagement)}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectContent(item)}
                      className="text-left border border-slate-200/80 rounded-xl p-3.5 hover:bg-slate-50 transition-colors space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {platformLabel(item.platform)}
                        </span>
                        <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                          <span>{item.contentType}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                        <div>
                          <div className="text-[10px] text-slate-500">{t.platform.tableViews}</div>
                          <div className="font-mono-num font-bold text-slate-900">
                            {formatCompactNumber(item.views)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">{t.platform.tableEng}</div>
                          <div className="font-mono-num font-bold text-emerald-600">
                            {formatPercent(item.engagementRate, 2)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">
                            {t.platform.tableRetention}
                          </div>
                          <div className="font-mono-num font-bold text-slate-900">
                            {formatPercent(item.retentionRate)}
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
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
  lang?: Lang;
  platform: Platform;
  account: SocialAccount | undefined;
  items: ContentItem[];
  onSelectContent: (item: ContentItem) => void;
  onGoConnections: () => void;
}

export function PlatformDetailView({
  lang = 'id',
  platform,
  account,
  items,
  onSelectContent,
  onGoConnections,
}: PlatformDetailViewProps) {
  const t = COPY[lang];
  const [subTab, setSubTab] = useState<'overview' | 'content'>('overview');

  const platItems = items
    .filter((i) => i.platform === platform)
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0));

  if (!account || account.status !== 'connected') {
    return (
      <div className="studio-card p-8 max-w-lg mx-auto text-center space-y-4">
        <span className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </span>
        <h2 className="text-lg font-bold font-display text-slate-900">
          {t.platform.disconnectedTitle(platformLabel(platform))}
        </h2>
        <p className="text-sm text-slate-500 leading-relaxed">
          {t.platform.disconnectedDesc(platformLabel(platform))}
        </p>
        <button
          type="button"
          onClick={onGoConnections}
          className="px-4 py-2 bg-[#090E1A] text-white text-sm font-semibold rounded-xl hover:bg-emerald-500 hover:text-[#090E1A] transition-colors"
        >
          {t.platform.connectBtn}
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
  const avgWatchItems = platItems.filter((i) => i.averageWatchDuration !== null);
  const avgWatchSec =
    avgWatchItems.length > 0
      ? Math.round(
          avgWatchItems.reduce((s, i) => s + (i.averageWatchDuration ?? 0), 0) /
            avgWatchItems.length
        )
      : null;

  return (
    <div className="space-y-5">
      {/* Platform Header Card */}
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-2 text-xs text-slate-500">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>{t.status.connected}</span>
              <span>·</span>
              <span>{account.lastSyncAt}</span>
            </div>
            <h2 className="text-xl font-bold font-display text-slate-900">
              {platformLabel(platform)} — {account.handle}
            </h2>
          </div>

          <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80">
            <button
              type="button"
              onClick={() => setSubTab('overview')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                subTab === 'overview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.platform.tabOverview}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('content')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                subTab === 'content'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.platform.tabContent} ({platItems.length})
            </button>
          </div>
        </div>

        {/* Creator-Friendly 4–5 Metrics Strip matching real IG/TT/YT Analytics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-100">
          <div className="p-3 rounded-xl bg-slate-50/80">
            <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <Users className="w-3 h-3" />
              <span>{t.platform.followers}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
              {formatCompactNumber(account.followers)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50/80">
            <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <Eye className="w-3 h-3" />
              <span>{t.platform.totalViews}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
              {formatCompactNumber(totalViews)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50/70">
            <div className="text-[11px] text-emerald-700 inline-flex items-center gap-1">
              <Heart className="w-3 h-3" />
              <span>{t.platform.avgEng}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-emerald-700 mt-1">
              {avgEng}%
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50/80">
            <div className="text-[11px] text-slate-500">{t.platform.avgRetention}</div>
            <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
              {avgRet !== null ? `${avgRet}%` : '—'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50/80 col-span-2 sm:col-span-1">
            <div className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{t.platform.avgWatch}</span>
            </div>
            <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
              {avgWatchSec !== null ? formatDuration(avgWatchSec) : '—'}
            </div>
          </div>
        </div>
      </section>

      {subTab === 'overview' && (
        <section className="studio-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold font-display text-slate-900">
              {t.platform.tabBest}
            </h3>
            <button
              type="button"
              onClick={() => setSubTab('content')}
              className="text-xs font-semibold text-emerald-600 hover:underline"
            >
              {t.overview.seeAll}
            </button>
          </div>
          {platItems.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">{t.overview.noPostsYet}</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {platItems.slice(0, 6).map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectContent(item)}
                  className="text-left border border-slate-200/80 rounded-xl p-3 hover:border-emerald-300 hover:bg-slate-50/60 transition-all flex items-start gap-3"
                >
                  {item.thumbnailUrl ? (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-16 h-12 object-cover rounded-lg shrink-0 bg-slate-100"
                    />
                  ) : (
                    <div className="w-16 h-12 rounded-lg bg-slate-100 shrink-0 flex items-center justify-center text-xs font-bold text-slate-400">
                      #{idx + 1}
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-xs font-semibold text-slate-900 line-clamp-2">
                      {item.title}
                    </div>
                    <div className="text-[11px] font-mono-num text-slate-500">
                      {formatCompactNumber(item.views)} {t.overview.viewsLabel} ·{' '}
                      <span className="text-emerald-600 font-semibold">
                        {formatPercent(item.engagementRate, 1)}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {subTab === 'content' && (
        <section className="studio-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold font-display text-slate-900">
              {platformLabel(platform)} · {t.platform.tabContent}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-4 font-medium">{t.platform.tableContent}</th>
                  <th className="py-2.5 px-3 font-medium">{t.platform.tableTopic}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{t.platform.tableViews}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{t.platform.tableEng}</th>
                  <th className="py-2.5 px-3 font-medium text-right">{t.platform.tableRetention}</th>
                  <th className="py-2.5 px-4 font-medium text-right">{t.platform.tableDate}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {platItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectContent(item)}
                        className="flex items-center gap-3 text-left group"
                      >
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-12 h-9 object-cover rounded-lg shrink-0 bg-slate-100"
                          />
                        ) : (
                          <div className="w-12 h-9 rounded-lg bg-slate-100 shrink-0" />
                        )}
                        <span className="font-medium text-slate-900 group-hover:text-emerald-600 line-clamp-1">
                          {item.title}
                        </span>
                      </button>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500">
                      {item.analysis?.contentPillar ?? '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-900">
                      {formatCompactNumber(item.views)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-emerald-600 font-semibold">
                      {formatPercent(item.engagementRate, 2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-700">
                      {item.retentionRate !== null ? formatPercent(item.retentionRate) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right text-xs text-slate-500 whitespace-nowrap">
                      {formatShortDate(item.publishedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
