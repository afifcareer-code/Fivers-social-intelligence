import type { BreakdownRow, RetentionPoint } from '../types/uripTani';

/**
 * Extra reports on top of posts and followers. Every one of them is optional: a platform that
 * refuses a report only costs that report, never the sync.
 */
export interface AccountInsight {
  date: string;
  metrics: Record<string, number>;
  breakdowns: Record<string, BreakdownRow[]>;
}

/** Early in a month the last week is still read, so the previous month gets its final days. */
const MIN_HISTORY_DAYS = 7;
const TOP_ROWS = 10;
/** Instagram and Threads share audience numbers only from this follower count. */
const DEMOGRAPHICS_MIN_FOLLOWERS = 100;
const YOUTUBE_VIDEO_REPORT_DAYS = 90;

async function readJson<T>(label: string, url: string, init?: RequestInit): Promise<T | null> {
  try {
    const resp = await fetch(url, init);
    const json = (await resp.json()) as T & { error?: { message?: string } };
    if (!resp.ok || json.error) {
      console.warn(`${label}: ${json.error?.message ?? resp.status}`);
      return null;
    }
    return json;
  } catch (err) {
    console.warn(`${label}: ${err instanceof Error ? err.message : 'request failed'}`);
    return null;
  }
}

/** This month's days in Jakarta, oldest first, with their start and end as Unix seconds. */
export function reportDays(now: Date): Array<{ date: string; since: number; until: number }> {
  const format = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' });
  const count = Math.max(MIN_HISTORY_DAYS, Number(format.format(now).slice(8)));
  return Array.from({ length: count }, (_, i) => {
    const date = format.format(new Date(now.getTime() - (count - 1 - i) * 86_400_000));
    const since = Date.parse(`${date}T00:00:00+07:00`) / 1000;
    return { date, since, until: Math.min(since + 86_400, Math.floor(now.getTime() / 1000)) };
  });
}

function topRows(rows: BreakdownRow[]): BreakdownRow[] {
  return rows.filter((r) => r.value > 0).sort((a, b) => b.value - a.value).slice(0, TOP_ROWS);
}

interface MetaMetric {
  name: string;
  values?: Array<{ value?: number }>;
  total_value?: {
    value?: number;
    breakdowns?: Array<{ results?: Array<{ dimension_values?: string[]; value?: number }> }>;
  };
  link_total_values?: Array<{ value?: number }>;
}

/** Meta answers each metric in one of three shapes. */
export function metaValue(metric: MetaMetric): number | null {
  if (typeof metric.total_value?.value === 'number') return metric.total_value.value;
  const list = metric.values ?? metric.link_total_values;
  if (!list) return null;
  return list.reduce((sum, entry) => sum + (entry.value ?? 0), 0);
}

function metaBreakdown(metric: MetaMetric | undefined): BreakdownRow[] {
  const results = metric?.total_value?.breakdowns?.[0]?.results ?? [];
  return topRows(
    results.map((r) => ({ label: (r.dimension_values ?? []).join(' '), value: r.value ?? 0 }))
  );
}

function withBreakdowns(days: AccountInsight[], breakdowns: Record<string, BreakdownRow[]>) {
  const today = days[days.length - 1];
  for (const [key, rows] of Object.entries(breakdowns)) {
    if (rows.length > 0) today.breakdowns[key] = rows;
  }
  return days.filter(
    (d) => Object.keys(d.metrics).length > 0 || Object.keys(d.breakdowns).length > 0
  );
}

async function metaDays(
  label: string,
  now: Date,
  url: (since: number, until: number) => string
): Promise<AccountInsight[]> {
  const days = reportDays(now);
  const results: AccountInsight[] = [];
  // Six at a time, so a full month does not arrive at Meta as one burst.
  for (let i = 0; i < days.length; i += 6) {
    results.push(
      ...(await Promise.all(
        days.slice(i, i + 6).map(async ({ date, since, until }) => {
          const json = await readJson<{ data?: MetaMetric[] }>(`${label} ${date}`, url(since, until));
          const metrics: Record<string, number> = {};
          for (const metric of json?.data ?? []) {
            const value = metaValue(metric);
            if (value !== null) metrics[metric.name] = value;
          }
          return { date, metrics, breakdowns: {} };
        })
      ))
    );
  }
  return results;
}

async function metaDemographics(
  label: string,
  followers: number,
  url: (breakdown: string) => string
): Promise<Record<string, BreakdownRow[]>> {
  if (followers < DEMOGRAPHICS_MIN_FOLLOWERS) return {};
  const keys = { country: 'countries', city: 'cities', age: 'ages', gender: 'genders' };
  const entries = await Promise.all(
    Object.entries(keys).map(async ([breakdown, key]) => {
      const json = await readJson<{ data?: MetaMetric[] }>(`${label} ${breakdown}`, url(breakdown));
      return [key, metaBreakdown(json?.data?.[0])] as const;
    })
  );
  return Object.fromEntries(entries);
}

export async function fetchInstagramAccountInsights(
  baseUrl: string,
  accessToken: string,
  followers: number,
  now: Date
): Promise<AccountInsight[]> {
  const token = encodeURIComponent(accessToken);
  const [days, demographics] = await Promise.all([
    metaDays(
      'instagram account',
      now,
      (since, until) =>
        `${baseUrl}/insights?metric=reach,views,profile_links_taps,accounts_engaged,total_interactions&period=day&metric_type=total_value&since=${since}&until=${until}&access_token=${token}`
    ),
    metaDemographics(
      'instagram followers',
      followers,
      (breakdown) =>
        `${baseUrl}/insights?metric=follower_demographics&period=lifetime&metric_type=total_value&breakdown=${breakdown}&access_token=${token}`
    ),
  ]);
  return withBreakdowns(days, demographics);
}

/** `encodedToken` is the token as it goes into a URL. */
export async function fetchThreadsAccountInsights(
  baseUrl: string,
  encodedToken: string,
  followers: number,
  now: Date
): Promise<AccountInsight[]> {
  const [days, demographics] = await Promise.all([
    metaDays(
      'threads account',
      now,
      (since, until) =>
        `${baseUrl}/me/threads_insights?metric=views,likes,replies,reposts,quotes,clicks&since=${since}&until=${until}&access_token=${encodedToken}`
    ),
    metaDemographics(
      'threads followers',
      followers,
      (breakdown) =>
        `${baseUrl}/me/threads_insights?metric=follower_demographics&breakdown=${breakdown}&access_token=${encodedToken}`
    ),
  ]);
  return withBreakdowns(days, demographics);
}

async function youtubeReport(
  accessToken: string,
  label: string,
  query: Record<string, string>,
  startDate: string,
  now: Date
): Promise<Array<Array<string | number>>> {
  const params = new URLSearchParams({
    ids: 'channel==MINE',
    startDate,
    endDate: now.toISOString().slice(0, 10),
    ...query,
  });
  const json = await readJson<{ rows?: Array<Array<string | number>> }>(
    `youtube ${label}`,
    `https://youtubeanalytics.googleapis.com/v2/reports?${params.toString()}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  return json?.rows ?? [];
}

const YOUTUBE_DAILY = [
  'views',
  'estimatedMinutesWatched',
  'likes',
  'shares',
  'subscribersGained',
  'subscribersLost',
];

export async function fetchYouTubeChannelInsights(
  accessToken: string,
  now: Date
): Promise<AccountInsight[]> {
  const dates = reportDays(now).map((d) => d.date);
  const report = (label: string, query: Record<string, string>) =>
    youtubeReport(accessToken, label, query, dates[0], now);
  const ranked = async (label: string, dimensions: string) =>
    topRows(
      (
        await report(label, { dimensions, metrics: 'views', sort: '-views', maxResults: '25' })
      ).map((row) => ({ label: String(row[0]), value: Number(row[1]) || 0 }))
    );
  const [daily, trafficSources, countries, devices, ages] = await Promise.all([
    report('daily', { dimensions: 'day', metrics: YOUTUBE_DAILY.join(',') }),
    ranked('traffic', 'insightTrafficSourceType'),
    ranked('countries', 'country'),
    ranked('devices', 'deviceType'),
    report('demographics', { dimensions: 'ageGroup,gender', metrics: 'viewerPercentage' }),
  ]);
  const ageGender = topRows(
    ages.map((row) => ({ label: `${row[0]} ${row[1]}`, value: Number(row[2]) || 0 }))
  );
  // YouTube runs a few days behind, so the newest days have no row yet.
  const byDate = new Map(daily.map((row) => [String(row[0]), row]));
  const days = dates.map((date) => {
    const row = byDate.get(date);
    const metrics: Record<string, number> = {};
    if (row) YOUTUBE_DAILY.forEach((name, i) => (metrics[name] = Number(row[i + 1]) || 0));
    return { date, metrics, breakdowns: {} };
  });
  return withBreakdowns(days, { trafficSources, countries, devices, ageGender });
}

/** Keeps every fifth of the hundred points YouTube reports. */
export function sampleRetention(rows: Array<Array<string | number>>): RetentionPoint[] {
  return rows
    .map((row) => ({ at: Number(row[0]), ratio: Number(Number(row[1]).toFixed(3)) }))
    .filter((p) => Number.isFinite(p.at) && Number.isFinite(p.ratio))
    .sort((a, b) => a.at - b.at)
    .filter((_, i) => i % 5 === 0);
}

export async function fetchYouTubeVideoInsights(
  accessToken: string,
  videoId: string,
  now: Date
): Promise<{ retentionCurve?: RetentionPoint[]; trafficSources?: BreakdownRow[] }> {
  const filters = `video==${videoId}`;
  const startDate = new Date(now.getTime() - YOUTUBE_VIDEO_REPORT_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const [retention, traffic] = await Promise.all([
    youtubeReport(
      accessToken,
      `retention ${videoId}`,
      { dimensions: 'elapsedVideoTimeRatio', metrics: 'audienceWatchRatio', filters },
      startDate,
      now
    ),
    youtubeReport(
      accessToken,
      `traffic ${videoId}`,
      { dimensions: 'insightTrafficSourceType', metrics: 'views', filters },
      startDate,
      now
    ),
  ]);
  const retentionCurve = sampleRetention(retention);
  const trafficSources = topRows(
    traffic.map((row) => ({ label: String(row[0]), value: Number(row[1]) || 0 }))
  );
  return {
    ...(retentionCurve.length > 0 ? { retentionCurve } : {}),
    ...(trafficSources.length > 0 ? { trafficSources } : {}),
  };
}
