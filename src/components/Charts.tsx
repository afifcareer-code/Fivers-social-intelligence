import { useState } from 'react';
import type {
  DailyTrendPoint,
  PillarBreakdownMetric,
  PlatformComparisonMetric,
} from '../types/uripTani';
import { formatCompactNumber, platformLabel } from '../utils/formatters';

export function ViewsTrendChart({ data }: { data: DailyTrendPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-[#4A5D52]">
        No time-series data available for the active filter.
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

  const maxVal = Math.max(
    10,
    ...data.map((d) => d.totalViews)
  );

  const xFor = (idx: number) =>
    data.length === 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (data.length - 1)) * plotW;

  const yFor = (val: number) => padTop + plotH - (val / maxVal) * plotH;

  const buildPath = (getter: (d: DailyTrendPoint) => number) =>
    data
      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(getter(d)).toFixed(1)}`)
      .join(' ');

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="space-y-3" data-testid="views-trend-chart">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#4A5D52]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#2D6A4F] inline-block" />
            Total Views
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#0F2419] inline-block" />
            TikTok
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#8B5E3C] inline-block" />
            Instagram
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#6D5BD0] inline-block" />
            Threads
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#F4A522] inline-block" />
            YouTube
          </span>
        </div>
        {activePoint ? (
          <div className="font-mono-num text-[#0F2419]">
            {activePoint.date} · Total {formatCompactNumber(activePoint.totalViews)} (TT{' '}
            {formatCompactNumber(activePoint.tiktokViews)} / IG{' '}
            {formatCompactNumber(activePoint.instagramViews)} / TH{' '}
            {formatCompactNumber(activePoint.threadsViews)} / YT{' '}
            {formatCompactNumber(activePoint.youtubeViews)})
          </div>
        ) : (
          <span>Hover points to inspect daily platform breakdown</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-56 overflow-visible"
        role="img"
        aria-label="Views over time across TikTok, Instagram, Threads, and YouTube"
      >
        {gridTicks.map((ratio) => {
          const y = padTop + plotH - ratio * plotH;
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="rgba(15,36,25,0.08)"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-[#4A5D52] text-[10px]"
                style={{ fontFamily: 'JetBrains Mono, monospace' }}
              >
                {formatCompactNumber(Math.round(maxVal * ratio))}
              </text>
            </g>
          );
        })}

        <path
          d={buildPath((d) => d.totalViews)}
          fill="none"
          stroke="#2D6A4F"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        <path
          d={buildPath((d) => d.tiktokViews)}
          fill="none"
          stroke="#0F2419"
          strokeWidth={1.75}
          strokeDasharray="4 2"
        />
        <path
          d={buildPath((d) => d.instagramViews)}
          fill="none"
          stroke="#8B5E3C"
          strokeWidth={1.75}
        />
        <path
          d={buildPath((d) => d.threadsViews)}
          fill="none"
          stroke="#6D5BD0"
          strokeWidth={1.75}
        />
        <path
          d={buildPath((d) => d.youtubeViews)}
          fill="none"
          stroke="#F4A522"
          strokeWidth={1.75}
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
                  className="fill-[#4A5D52] text-[10px]"
                  style={{ fontFamily: 'JetBrains Mono, monospace' }}
                >
                  {d.date.slice(5)}
                </text>
              )}
              <circle
                cx={cx}
                cy={cy}
                r={hoveredIdx === i ? 5 : 3}
                fill={hoveredIdx === i ? '#F4A522' : '#2D6A4F'}
                stroke="#FFFFFF"
                strokeWidth={1.5}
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
}: {
  platforms: PlatformComparisonMetric[];
}) {
  const maxViews = Math.max(1, ...platforms.map((p) => p.totalViews));

  return (
    <div className="space-y-4">
      {platforms.map((p) => {
        const pct = Math.round((p.totalViews / maxViews) * 100);
        const barColor =
          p.platform === 'tiktok'
            ? '#0F2419'
            : p.platform === 'instagram'
              ? '#8B5E3C'
              : p.platform === 'threads'
                ? '#6D5BD0'
                : '#F4A522';
        return (
          <div key={p.platform} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold text-[#0F2419]">
                  {platformLabel(p.platform)}
                </span>
                <span className="text-xs text-[#4A5D52] truncate">
                  {p.handle} · {p.postCount} posts
                </span>
              </div>
              <div className="font-mono-num text-xs text-[#0F2419] whitespace-nowrap shrink-0">
                {formatCompactNumber(p.totalViews)} views · {p.avgEngagementRate}% ER
              </div>
            </div>
            <div className="h-2.5 w-full bg-[#F5F0E8] rounded-sm overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: barColor }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#4A5D52]">
              <span className="truncate">{p.engagementBasisNote}</span>
              <span className="font-mono-num whitespace-nowrap shrink-0">
                Avg Retention:{' '}
                {p.avgRetentionRate !== null ? `${p.avgRetentionRate}%` : 'N/A (API)'}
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
}: {
  pillars: PillarBreakdownMetric[];
}) {
  const palette = ['#2D6A4F', '#8B5E3C', '#F4A522', '#0F2419', '#6B8F71'];

  if (pillars.length === 0) {
    return (
      <p className="text-sm text-[#4A5D52]">
        No analyzed content pillars available.
      </p>
    );
  }

  return (
    <div className="space-y-3.5">
      <div className="h-3.5 w-full flex rounded-sm overflow-hidden bg-[#F5F0E8]">
        {pillars.map((p, idx) => (
          <div
            key={p.pillar}
            style={{
              width: `${p.shareOfViewsPct}%`,
              backgroundColor: palette[idx % palette.length],
            }}
            title={`${p.pillar}: ${p.shareOfViewsPct}% of views`}
          />
        ))}
      </div>

      <div className="divide-y divide-[#0F2419]/8">
        {pillars.map((p, idx) => (
          <div
            key={p.pillar}
            className="py-2 flex items-center justify-between gap-3 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: palette[idx % palette.length] }}
              />
              <span className="font-medium text-[#0F2419] truncate">{p.pillar}</span>
              <span className="text-[#4A5D52] whitespace-nowrap">
                · {p.postCount} posts
              </span>
            </div>
            <div className="font-mono-num text-[#0F2419] whitespace-nowrap shrink-0">
              {p.shareOfViewsPct}% views · {p.avgEngagementRate}% ER
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
