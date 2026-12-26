import { useState } from 'react';
import type {
  DailyTrendPoint,
  PillarBreakdownMetric,
  PlatformComparisonMetric,
} from '../types/uripTani';
import { formatCompactNumber, platformLabel } from '../utils/formatters';
import type { Lang } from '../utils/i18n';

export function ViewsTrendChart({
  data,
  lang = 'id',
}: {
  data: DailyTrendPoint[];
  lang?: Lang;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-400">
        {lang === 'id'
          ? 'Belum ada data tren harian untuk filter ini.'
          : 'No time-series data available for the active filter.'}
      </div>
    );
  }

  const width = 680;
  const height = 220;
  const padLeft = 48;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(10, ...data.map((d) => d.totalViews));

  const xFor = (idx: number) =>
    data.length === 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (data.length - 1)) * plotW;

  const yFor = (val: number) => padTop + plotH - (val / maxVal) * plotH;

  const buildPath = (getter: (d: DailyTrendPoint) => number) =>
    data
      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(getter(d)).toFixed(1)}`)
      .join(' ');

  const totalLinePath = buildPath((d) => d.totalViews);
  const totalAreaPath =
    data.length > 1
      ? `${totalLinePath} L ${xFor(data.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="space-y-3" data-testid="views-trend-chart">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <span className="w-3 h-0.5 bg-emerald-500 rounded-full inline-block" />
            {lang === 'id' ? 'Total Tayangan' : 'Total Views'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 inline-block" />
            TikTok
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-pink-500 inline-block" />
            Instagram
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-800 inline-block" />
            Threads
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />
            YouTube
          </span>
        </div>
        {activePoint ? (
          <div className="font-mono-num text-[11px] bg-slate-900 text-white px-2.5 py-1 rounded-lg">
            {activePoint.date} · {formatCompactNumber(activePoint.totalViews)} (TT{' '}
            {formatCompactNumber(activePoint.tiktokViews)} / IG{' '}
            {formatCompactNumber(activePoint.instagramViews)} / TH{' '}
            {formatCompactNumber(activePoint.threadsViews)} / YT{' '}
            {formatCompactNumber(activePoint.youtubeViews)})
          </div>
        ) : (
          <span className="text-[11px] text-slate-400">
            {lang === 'id'
              ? 'Arahkan kursor ke grafik untuk rincian'
              : 'Hover chart to inspect breakdown'}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-56 overflow-visible"
        role="img"
        aria-label={
          lang === 'id'
            ? 'Tren tayangan TikTok, Instagram, Threads, dan YouTube'
            : 'Views over time across TikTok, Instagram, Threads, and YouTube'
        }
      >
        <defs>
          <linearGradient id="totalViewsAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {gridTicks.map((ratio) => {
          const y = padTop + plotH - ratio * plotH;
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="rgba(15,23,42,0.07)"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px]"
                style={{ fontFamily: 'JetBrains Mono, monospace' }}
              >
                {formatCompactNumber(Math.round(maxVal * ratio))}
              </text>
            </g>
          );
        })}

        {totalAreaPath && <path d={totalAreaPath} fill="url(#totalViewsAreaGrad)" />}

        <path
          d={totalLinePath}
          fill="none"
          stroke="#10B981"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        <path
          d={buildPath((d) => d.tiktokViews)}
          fill="none"
          stroke="#06B6D4"
          strokeWidth={1.6}
          strokeDasharray="4 2"
        />
        <path
          d={buildPath((d) => d.instagramViews)}
          fill="none"
          stroke="#EC4899"
          strokeWidth={1.6}
        />
        <path
          d={buildPath((d) => d.threadsViews)}
          fill="none"
          stroke="#1E293B"
          strokeWidth={1.6}
        />
        <path
          d={buildPath((d) => d.youtubeViews)}
          fill="none"
          stroke="#EF4444"
          strokeWidth={1.6}
        />

        {data.map((d, i) => {
          const cx = xFor(i);
          const cy = yFor(d.totalViews);
          const showLabel =
            i === 0 || i === data.length - 1 || i % Math.max(1, Math.floor(data.length / 4)) === 0;
          return (
            <g key={d.date}>
              {showLabel && (
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-slate-400 text-[10px]"
                  style={{ fontFamily: 'JetBrains Mono, monospace' }}
                >
                  {d.date.slice(5)}
                </text>
              )}
              {hoveredIdx === i && (
                <line
                  x1={cx}
                  y1={padTop}
                  x2={cx}
                  y2={padTop + plotH}
                  stroke="rgba(16,185,129,0.35)"
                  strokeDasharray="3 3"
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={hoveredIdx === i ? 5 : 3}
                fill={hoveredIdx === i ? '#090E1A' : '#10B981'}
                stroke="#FFFFFF"
                strokeWidth={2}
              />
              <rect
                x={cx - 14}
                y={padTop}
                width={28}
                height={plotH}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function PlatformComparisonBars({
  platforms,
  lang = 'id',
}: {
  platforms: PlatformComparisonMetric[];
  lang?: Lang;
}) {
  const maxViews = Math.max(1, ...platforms.map((p) => p.totalViews));

  return (
    <div className="space-y-4">
      {platforms.map((p) => {
        const pct = Math.round((p.totalViews / maxViews) * 100);
        const barColor =
          p.platform === 'tiktok'
            ? '#06B6D4'
            : p.platform === 'instagram'
              ? '#EC4899'
              : p.platform === 'threads'
                ? '#1E293B'
                : '#EF4444';

        const basisText = p.engagementBasisNote.toLowerCase().includes('reach')
          ? lang === 'id'
            ? 'Berbasis jangkauan'
            : 'Reach-based ER'
          : lang === 'id'
            ? 'Berbasis tayangan'
            : 'Views-based ER';

        return (
          <div key={p.platform} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: barColor }}
                />
                <span className="font-semibold text-slate-900">
                  {platformLabel(p.platform)}
                </span>
                <span className="text-xs text-slate-500 truncate">
                  {p.postCount} {lang === 'id' ? 'konten' : 'posts'}
                </span>
              </div>
              <div className="font-mono-num text-xs text-slate-900 whitespace-nowrap shrink-0">
                <span className="font-bold">{formatCompactNumber(p.totalViews)}</span>{' '}
                {lang === 'id' ? 'tayangan' : 'views'} ·{' '}
                <span className="text-emerald-600 font-semibold">{p.avgEngagementRate}%</span>
              </div>
            </div>
            <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: barColor }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="truncate">{basisText}</span>
              <span className="font-mono-num whitespace-nowrap shrink-0">
                {lang === 'id' ? 'Retensi' : 'Retention'}:{' '}
                {p.avgRetentionRate !== null ? `${p.avgRetentionRate}%` : '—'}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ContentPillarChart({
  pillars,
  lang = 'id',
}: {
  pillars: PillarBreakdownMetric[];
  lang?: Lang;
}) {
  const palette = ['#10B981', '#06B6D4', '#EC4899', '#6366F1', '#F59E0B'];

  if (pillars.length === 0) {
    return (
      <p className="text-xs text-slate-400 py-4">
        {lang === 'id'
          ? 'Kategori topik akan muncul setelah data konten masuk.'
          : 'Topic breakdown will appear once content is synced.'}
      </p>
    );
  }

  return (
    <div className="space-y-3.5">
      <div className="h-3 w-full flex gap-0.5 rounded-full overflow-hidden bg-slate-100">
        {pillars.map((p, idx) => (
          <div
            key={p.pillar}
            style={{
              width: `${p.shareOfViewsPct}%`,
              backgroundColor: palette[idx % palette.length],
            }}
            title={`${p.pillar}: ${p.shareOfViewsPct}%`}
          />
        ))}
      </div>

      <div className="divide-y divide-slate-100">
        {pillars.map((p, idx) => (
          <div
            key={p.pillar}
            className="py-2 flex items-center justify-between gap-3 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: palette[idx % palette.length] }}
              />
              <span className="font-semibold text-slate-900 truncate">{p.pillar}</span>
              <span className="text-slate-400 whitespace-nowrap">
                · {p.postCount}
              </span>
            </div>
            <div className="font-mono-num text-slate-700 whitespace-nowrap shrink-0">
              <span className="font-bold text-slate-900">{p.shareOfViewsPct}%</span> ·{' '}
              <span className="text-emerald-600">{p.avgEngagementRate}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
