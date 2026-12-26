import type { ContentItem, Platform } from '../types/uripTani';
import type { Lang } from './i18n';

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export const DAY_LABELS: Record<Lang, string[]> = {
  id: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
};

export const DAY_FULL_LABELS: Record<Lang, string[]> = {
  id: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'],
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
};

export const TIME_SLOTS: Array<{
  id: number;
  range: string;
  label: Record<Lang, string>;
}> = [
  { id: 0, range: '00:00–06:00', label: { id: 'Dini Hari', en: 'Late Night' } },
  { id: 1, range: '06:00–12:00', label: { id: 'Pagi', en: 'Morning' } },
  { id: 2, range: '12:00–18:00', label: { id: 'Siang–Sore', en: 'Afternoon' } },
  { id: 3, range: '18:00–24:00', label: { id: 'Malam', en: 'Evening' } },
];

const STOPWORDS = new Set([
  // Indonesian
  'yang', 'dan', 'di', 'ke', 'dari', 'ini', 'itu', 'untuk', 'dengan', 'pada',
  'adalah', 'juga', 'atau', 'akan', 'bisa', 'sudah', 'belum', 'tidak', 'bukan',
  'saja', 'lagi', 'jadi', 'kalau', 'kalo', 'biar', 'agar', 'karena', 'karna',
  'tapi', 'tetapi', 'namun', 'seperti', 'dalam', 'oleh', 'saat', 'ketika',
  'saya', 'aku', 'kamu', 'anda', 'kita', 'kami', 'mereka', 'nya', 'ada',
  'buat', 'lebih', 'sangat', 'banget', 'sama', 'cuma', 'hanya', 'harus',
  'mau', 'bikin', 'terus', 'masih', 'baru', 'lebih', 'semua', 'para',
  // English
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'your', 'you', 'are',
  'was', 'were', 'have', 'has', 'had', 'not', 'but', 'all', 'can', 'will',
  'just', 'about', 'into', 'out', 'how', 'why', 'what', 'when', 'where',
  'our', 'their', 'they', 'them', 'more', 'most', 'very', 'than', 'then',
  // Generic social noise
  'fyp', 'viral', 'reels', 'shorts', 'video', 'youtube', 'tiktok', 'instagram',
  'threads', 'part', 'eps', 'episode', 'https', 'http', 'www', 'com',
]);

export function toWibParts(iso: string): {
  dayIndex: number; // 0 = Mon .. 6 = Sun
  hour: number; // 0..23
  minute: number; // 0..59
  slotIndex: number; // 0..3
} | null {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return null;
  const wib = new Date(ts + WIB_OFFSET_MS);
  const utcDay = wib.getUTCDay(); // 0=Sun..6=Sat
  const dayIndex = utcDay === 0 ? 6 : utcDay - 1;
  const hour = wib.getUTCHours();
  const minute = wib.getUTCMinutes();
  const slotIndex = Math.min(3, Math.floor(hour / 6));
  return { dayIndex, hour, minute, slotIndex };
}

export function formatWibDateTime(iso: string, lang: Lang = 'id'): string {
  const parts = toWibParts(iso);
  if (!parts) return 'N/A';
  const hh = String(parts.hour).padStart(2, '0');
  const mm = String(parts.minute).padStart(2, '0');
  return `${DAY_FULL_LABELS[lang][parts.dayIndex]}, ${hh}:${mm} WIB`;
}

export function computeMedianViews(items: ContentItem[]): number {
  const views = items
    .map((i) => i.views)
    .filter((v): v is number => v !== null && Number.isFinite(v) && v >= 0)
    .sort((a, b) => a - b);
  if (views.length === 0) return 0;
  const mid = Math.floor(views.length / 2);
  return views.length % 2 === 0
    ? Math.round((views[mid - 1] + views[mid]) / 2)
    : views[mid];
}

export function computePlatformMedians(items: ContentItem[]): Record<Platform, number> {
  const platforms: Platform[] = ['tiktok', 'instagram', 'youtube', 'threads'];
  const result: Record<Platform, number> = {
    tiktok: 0,
    instagram: 0,
    youtube: 0,
    threads: 0,
  };
  for (const p of platforms) {
    result[p] = computeMedianViews(items.filter((i) => i.platform === p));
  }
  return result;
}

export function getOutlierMultiplier(
  views: number | null,
  medianViews: number,
  sampleSize = 3
): number | null {
  if (views === null || !Number.isFinite(views) || medianViews <= 0 || sampleSize < 3) {
    return null;
  }
  return Number((views / medianViews).toFixed(1));
}

export interface HeatmapCell {
  dayIndex: number;
  slotIndex: number;
  postCount: number;
  avgViews: number;
  avgEngagement: number;
  intensity: number; // 0..1 relative to max avgViews
}

export interface PostingTimeSummary {
  cells: HeatmapCell[];
  bestSlot: HeatmapCell | null;
  overallAvgViews: number;
  cadencePerWeek: number | null;
  sampleSize: number;
}

export function computeBestPostingTimes(items: ContentItem[]): PostingTimeSummary {
  const buckets = new Map<
    string,
    { dayIndex: number; slotIndex: number; views: number; erSum: number; erCnt: number; count: number }
  >();

  let totalViews = 0;
  let validCount = 0;
  const timestamps: number[] = [];

  for (const item of items) {
    const parts = toWibParts(item.publishedAt);
    if (!parts) continue;
    const ts = new Date(item.publishedAt).getTime();
    if (Number.isFinite(ts)) timestamps.push(ts);

    const v = item.views ?? 0;
    totalViews += v;
    validCount += 1;

    const key = `${parts.dayIndex}-${parts.slotIndex}`;
    const cur = buckets.get(key) ?? {
      dayIndex: parts.dayIndex,
      slotIndex: parts.slotIndex,
      views: 0,
      erSum: 0,
      erCnt: 0,
      count: 0,
    };
    cur.views += v;
    if (item.engagementRate !== null) {
      cur.erSum += item.engagementRate;
      cur.erCnt += 1;
    }
    cur.count += 1;
    buckets.set(key, cur);
  }

  const rawCells: HeatmapCell[] = [];
  for (let d = 0; d < 7; d++) {
    for (let s = 0; s < 4; s++) {
      const b = buckets.get(`${d}-${s}`);
      rawCells.push({
        dayIndex: d,
        slotIndex: s,
        postCount: b?.count ?? 0,
        avgViews: b && b.count > 0 ? Math.round(b.views / b.count) : 0,
        avgEngagement:
          b && b.erCnt > 0 ? Number((b.erSum / b.erCnt).toFixed(2)) : 0,
        intensity: 0,
      });
    }
  }

  const maxAvg = Math.max(1, ...rawCells.map((c) => c.avgViews));
  const cells = rawCells.map((c) => ({
    ...c,
    intensity: c.postCount > 0 ? c.avgViews / maxAvg : 0,
  }));

  const populated = cells.filter((c) => c.postCount > 0);
  const multiPost = populated.filter((c) => c.postCount >= 2);
  const candidates = multiPost.length > 0 ? multiPost : populated;
  const bestSlot =
    candidates.length > 0
      ? [...candidates].sort((a, b) => b.avgViews - a.avgViews)[0]
      : null;

  let cadencePerWeek: number | null = null;
  if (timestamps.length >= 2) {
    const minTs = Math.min(...timestamps);
    const maxTs = Math.max(...timestamps);
    const spanWeeks = Math.max(1, (maxTs - minTs) / (7 * 24 * 60 * 60 * 1000));
    cadencePerWeek = Number((timestamps.length / spanWeeks).toFixed(1));
  }

  return {
    cells,
    bestSlot,
    overallAvgViews: validCount > 0 ? Math.round(totalViews / validCount) : 0,
    cadencePerWeek,
    sampleSize: validCount,
  };
}

export interface HashtagStat {
  tag: string;
  count: number;
  avgViews: number;
  avgEngagement: number;
}

export interface HashtagCountBucket {
  id: '0' | '1-3' | '4-6' | '7+';
  count: number;
  avgViews: number;
  avgEngagement: number;
}

export interface HashtagIntelligence {
  topHashtags: HashtagStat[];
  countBuckets: HashtagCountBucket[];
  bestCountBucket: HashtagCountBucket | null;
  totalUniqueTags: number;
}

export function computeHashtagIntelligence(items: ContentItem[]): HashtagIntelligence {
  const tagMap = new Map<
    string,
    { views: number; erSum: number; erCnt: number; count: number }
  >();

  const bucketMap: Record<
    HashtagCountBucket['id'],
    { views: number; erSum: number; erCnt: number; count: number }
  > = {
    '0': { views: 0, erSum: 0, erCnt: 0, count: 0 },
    '1-3': { views: 0, erSum: 0, erCnt: 0, count: 0 },
    '4-6': { views: 0, erSum: 0, erCnt: 0, count: 0 },
    '7+': { views: 0, erSum: 0, erCnt: 0, count: 0 },
  };

  for (const item of items) {
    const normalized = Array.from(
      new Set(
        (item.hashtags ?? [])
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
          .map((t) => (t.startsWith('#') ? t : `#${t}`))
      )
    );

    const v = item.views ?? 0;
    const er = item.engagementRate;

    const bKey: HashtagCountBucket['id'] =
      normalized.length === 0
        ? '0'
        : normalized.length <= 3
          ? '1-3'
          : normalized.length <= 6
            ? '4-6'
            : '7+';
    bucketMap[bKey].views += v;
    if (er !== null) {
      bucketMap[bKey].erSum += er;
      bucketMap[bKey].erCnt += 1;
    }
    bucketMap[bKey].count += 1;

    for (const tag of normalized) {
      const cur = tagMap.get(tag) ?? { views: 0, erSum: 0, erCnt: 0, count: 0 };
      cur.views += v;
      if (er !== null) {
        cur.erSum += er;
        cur.erCnt += 1;
      }
      cur.count += 1;
      tagMap.set(tag, cur);
    }
  }

  const allTags: HashtagStat[] = Array.from(tagMap.entries()).map(([tag, s]) => ({
    tag,
    count: s.count,
    avgViews: Math.round(s.views / s.count),
    avgEngagement: s.erCnt > 0 ? Number((s.erSum / s.erCnt).toFixed(2)) : 0,
  }));

  const repeated = allTags.filter((t) => t.count >= 2);
  const topHashtags = (repeated.length >= 3 ? repeated : allTags)
    .sort((a, b) => b.avgViews - a.avgViews)
    .slice(0, 10);

  const countBuckets: HashtagCountBucket[] = (['0', '1-3', '4-6', '7+'] as const).map(
    (id) => {
      const b = bucketMap[id];
      return {
        id,
        count: b.count,
        avgViews: b.count > 0 ? Math.round(b.views / b.count) : 0,
        avgEngagement: b.erCnt > 0 ? Number((b.erSum / b.erCnt).toFixed(2)) : 0,
      };
    }
  );

  const populatedBuckets = countBuckets.filter((b) => b.count > 0);
  const bestCountBucket =
    populatedBuckets.length > 0
      ? [...populatedBuckets].sort((a, b) => b.avgViews - a.avgViews)[0]
      : null;

  return {
    topHashtags,
    countBuckets,
    bestCountBucket,
    totalUniqueTags: allTags.length,
  };
}

export interface KeywordStat {
  keyword: string;
  count: number;
  avgViews: number;
  avgEngagement: number;
}

export interface TitlePatternPair {
  withFeature: { count: number; avgViews: number };
  withoutFeature: { count: number; avgViews: number };
}

export interface TitleLengthBucket {
  id: 'short' | 'medium' | 'long';
  count: number;
  avgViews: number;
}

export interface TitleKeywordSignals {
  topKeywords: KeywordStat[];
  hasNumber: TitlePatternPair;
  isQuestion: TitlePatternPair;
  lengthBuckets: TitleLengthBucket[];
  bestLengthBucket: TitleLengthBucket | null;
}

export function computeTitleKeywordSignals(items: ContentItem[]): TitleKeywordSignals {
  const kwMap = new Map<
    string,
    { views: number; erSum: number; erCnt: number; count: number }
  >();

  let numYesViews = 0;
  let numYesCnt = 0;
  let numNoViews = 0;
  let numNoCnt = 0;

  let qYesViews = 0;
  let qYesCnt = 0;
  let qNoViews = 0;
  let qNoCnt = 0;

  const lenMap: Record<TitleLengthBucket['id'], { views: number; count: number }> = {
    short: { views: 0, count: 0 },
    medium: { views: 0, count: 0 },
    long: { views: 0, count: 0 },
  };

  for (const item of items) {
    const rawTitle = (item.title || item.caption || '').trim();
    if (!rawTitle) continue;
    const v = item.views ?? 0;
    const er = item.engagementRate;

    if (/\d/.test(rawTitle)) {
      numYesViews += v;
      numYesCnt += 1;
    } else {
      numNoViews += v;
      numNoCnt += 1;
    }

    const lower = rawTitle.toLowerCase();
    const looksQuestion =
      rawTitle.includes('?') ||
      /\b(apa|kenapa|mengapa|gimana|bagaimana|berapa|kapan|cara|why|how|what)\b/.test(lower);
    if (looksQuestion) {
      qYesViews += v;
      qYesCnt += 1;
    } else {
      qNoViews += v;
      qNoCnt += 1;
    }

    const cleanTitleLen = rawTitle.replace(/#[\w]+/g, '').trim().length;
    const lenKey: TitleLengthBucket['id'] =
      cleanTitleLen < 40 ? 'short' : cleanTitleLen <= 80 ? 'medium' : 'long';
    lenMap[lenKey].views += v;
    lenMap[lenKey].count += 1;

    const words = Array.from(
      new Set(
        lower
          .replace(/https?:\/\/\S+/g, ' ')
          .replace(/#[\w]+/g, ' ')
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !STOPWORDS.has(w))
      )
    );

    for (const kw of words) {
      const cur = kwMap.get(kw) ?? { views: 0, erSum: 0, erCnt: 0, count: 0 };
      cur.views += v;
      if (er !== null) {
        cur.erSum += er;
        cur.erCnt += 1;
      }
      cur.count += 1;
      kwMap.set(kw, cur);
    }
  }

  const allKw: KeywordStat[] = Array.from(kwMap.entries()).map(([keyword, s]) => ({
    keyword,
    count: s.count,
    avgViews: Math.round(s.views / s.count),
    avgEngagement: s.erCnt > 0 ? Number((s.erSum / s.erCnt).toFixed(2)) : 0,
  }));

  const repeatedKw = allKw.filter((k) => k.count >= 2);
  const topKeywords = (repeatedKw.length >= 3 ? repeatedKw : allKw)
    .sort((a, b) => b.avgViews - a.avgViews)
    .slice(0, 10);

  const lengthBuckets: TitleLengthBucket[] = (['short', 'medium', 'long'] as const).map(
    (id) => ({
      id,
      count: lenMap[id].count,
      avgViews: lenMap[id].count > 0 ? Math.round(lenMap[id].views / lenMap[id].count) : 0,
    })
  );

  const populatedLen = lengthBuckets.filter((b) => b.count > 0);
  const bestLengthBucket =
    populatedLen.length > 0
      ? [...populatedLen].sort((a, b) => b.avgViews - a.avgViews)[0]
      : null;

  return {
    topKeywords,
    hasNumber: {
      withFeature: {
        count: numYesCnt,
        avgViews: numYesCnt > 0 ? Math.round(numYesViews / numYesCnt) : 0,
      },
      withoutFeature: {
        count: numNoCnt,
        avgViews: numNoCnt > 0 ? Math.round(numNoViews / numNoCnt) : 0,
      },
    },
    isQuestion: {
      withFeature: {
        count: qYesCnt,
        avgViews: qYesCnt > 0 ? Math.round(qYesViews / qYesCnt) : 0,
      },
      withoutFeature: {
        count: qNoCnt,
        avgViews: qNoCnt > 0 ? Math.round(qNoViews / qNoCnt) : 0,
      },
    },
    lengthBuckets,
    bestLengthBucket,
  };
}

export interface DurationBucket {
  id: '<15s' | '15-30s' | '30-60s' | '1-3m' | '>3m';
  count: number;
  avgViews: number;
  avgRetention: number | null;
}

export interface DurationSweetSpot {
  hasDurationData: boolean;
  buckets: DurationBucket[];
  bestBucket: DurationBucket | null;
}

export function computeDurationSweetSpot(items: ContentItem[]): DurationSweetSpot {
  const withDur = items.filter((i) => i.duration !== null && i.duration > 0);
  if (withDur.length === 0) {
    return { hasDurationData: false, buckets: [], bestBucket: null };
  }

  const map: Record<
    DurationBucket['id'],
    { views: number; retSum: number; retCnt: number; count: number }
  > = {
    '<15s': { views: 0, retSum: 0, retCnt: 0, count: 0 },
    '15-30s': { views: 0, retSum: 0, retCnt: 0, count: 0 },
    '30-60s': { views: 0, retSum: 0, retCnt: 0, count: 0 },
    '1-3m': { views: 0, retSum: 0, retCnt: 0, count: 0 },
    '>3m': { views: 0, retSum: 0, retCnt: 0, count: 0 },
  };

  for (const item of withDur) {
    const d = item.duration!;
    const key: DurationBucket['id'] =
      d < 15
        ? '<15s'
        : d < 30
          ? '15-30s'
          : d <= 60
            ? '30-60s'
            : d <= 180
              ? '1-3m'
              : '>3m';
    map[key].views += item.views ?? 0;
    if (item.retentionRate !== null) {
      map[key].retSum += item.retentionRate;
      map[key].retCnt += 1;
    }
    map[key].count += 1;
  }

  const buckets: DurationBucket[] = (
    ['<15s', '15-30s', '30-60s', '1-3m', '>3m'] as const
  ).map((id) => {
    const b = map[id];
    return {
      id,
      count: b.count,
      avgViews: b.count > 0 ? Math.round(b.views / b.count) : 0,
      avgRetention: b.retCnt > 0 ? Number((b.retSum / b.retCnt).toFixed(1)) : null,
    };
  });

  const populated = buckets.filter((b) => b.count > 0);
  const bestBucket =
    populated.length > 0
      ? [...populated].sort((a, b) => b.avgViews - a.avgViews)[0]
      : null;

  return { hasDurationData: true, buckets, bestBucket };
}

export interface AlgorithmRates {
  shareRatePct: number | null;
  commentRatePct: number | null;
  saveRatePct: number | null;
}

export function computeAlgorithmRates(items: ContentItem[]): AlgorithmRates {
  const totalViews = items.reduce((s, i) => s + (i.views ?? 0), 0);
  if (totalViews <= 0) {
    return { shareRatePct: null, commentRatePct: null, saveRatePct: null };
  }

  const totalComments = items.reduce((s, i) => s + (i.comments ?? 0), 0);
  const shareItems = items.filter((i) => i.shares !== null);
  const saveItems = items.filter((i) => i.saves !== null);

  const shareViews = shareItems.reduce((s, i) => s + (i.views ?? 0), 0);
  const totalShares = shareItems.reduce((s, i) => s + (i.shares ?? 0), 0);

  const saveViews = saveItems.reduce((s, i) => s + (i.views ?? 0), 0);
  const totalSaves = saveItems.reduce((s, i) => s + (i.saves ?? 0), 0);

  return {
    shareRatePct:
      shareItems.length > 0 && shareViews > 0
        ? Number(((totalShares / shareViews) * 100).toFixed(2))
        : null,
    commentRatePct: Number(((totalComments / totalViews) * 100).toFixed(2)),
    saveRatePct:
      saveItems.length > 0 && saveViews > 0
        ? Number(((totalSaves / saveViews) * 100).toFixed(2))
        : null,
  };
}

export interface FullAlgorithmSignals {
  postingTimes: PostingTimeSummary;
  hashtags: HashtagIntelligence;
  titleKeywords: TitleKeywordSignals;
  duration: DurationSweetSpot;
  rates: AlgorithmRates;
  bestFormat: { type: string; avgViews: number; count: number } | null;
  medianViews: number;
}

export function computeFullAlgorithmSignals(items: ContentItem[]): FullAlgorithmSignals {
  const postingTimes = computeBestPostingTimes(items);
  const hashtags = computeHashtagIntelligence(items);
  const titleKeywords = computeTitleKeywordSignals(items);
  const duration = computeDurationSweetSpot(items);
  const rates = computeAlgorithmRates(items);
  const medianViews = computeMedianViews(items);

  const formatMap = new Map<string, { views: number; count: number }>();
  for (const item of items) {
    const key = item.contentType || 'Video';
    const cur = formatMap.get(key) ?? { views: 0, count: 0 };
    cur.views += item.views ?? 0;
    cur.count += 1;
    formatMap.set(key, cur);
  }
  const formats = Array.from(formatMap.entries())
    .map(([type, s]) => ({
      type,
      count: s.count,
      avgViews: Math.round(s.views / s.count),
    }))
    .sort((a, b) => b.avgViews - a.avgViews);

  return {
    postingTimes,
    hashtags,
    titleKeywords,
    duration,
    rates,
    bestFormat: formats[0] ?? null,
    medianViews,
  };
}

export function buildUnderperformingReasons(
  item: ContentItem,
  variancePct: number,
  signals: FullAlgorithmSignals,
  lang: Lang = 'id'
): string[] {
  const isId = lang === 'id';
  const reasons: string[] = [];

  reasons.push(
    isId
      ? `Tayangan berada ${Math.abs(variancePct)}% di bawah median akun pada platform ini.`
      : `Views are ${Math.abs(variancePct)}% below your account median on this platform.`
  );

  const parts = toWibParts(item.publishedAt);
  const bestSlot = signals.postingTimes.bestSlot;
  if (parts && bestSlot && parts.slotIndex !== bestSlot.slotIndex) {
    const postedSlot = TIME_SLOTS[parts.slotIndex];
    const topSlot = TIME_SLOTS[bestSlot.slotIndex];
    reasons.push(
      isId
        ? `Diposting pada ${DAY_FULL_LABELS.id[parts.dayIndex]} (${postedSlot.range} WIB), di luar jam puncak Anda (${DAY_FULL_LABELS.id[bestSlot.dayIndex]} ${topSlot.range} WIB).`
        : `Published on ${DAY_FULL_LABELS.en[parts.dayIndex]} (${postedSlot.range} WIB), outside your peak window (${DAY_FULL_LABELS.en[bestSlot.dayIndex]} ${topSlot.range} WIB).`
    );
  }

  const tagCount = (item.hashtags ?? []).length;
  if (tagCount === 0 && signals.hashtags.bestCountBucket && signals.hashtags.bestCountBucket.id !== '0') {
    reasons.push(
      isId
        ? `Tidak memakai hashtag; performa terbaik Anda biasanya memakai ${signals.hashtags.bestCountBucket.id} hashtag.`
        : `Published with 0 hashtags; your top posts usually use ${signals.hashtags.bestCountBucket.id} hashtags.`
    );
  }

  if (
    item.duration !== null &&
    signals.duration.bestBucket &&
    signals.duration.hasDurationData
  ) {
    const d = item.duration;
    const itemBucket =
      d < 15
        ? '<15s'
        : d < 30
          ? '15-30s'
          : d <= 60
            ? '30-60s'
            : d <= 180
              ? '1-3m'
              : '>3m';
    if (itemBucket !== signals.duration.bestBucket.id) {
      reasons.push(
        isId
          ? `Durasi ${item.duration} detik berada di luar rentang terbaik Anda (${signals.duration.bestBucket.id}).`
          : `Duration (${item.duration}s) is outside your top-performing length (${signals.duration.bestBucket.id}).`
      );
    }
  }

  if (item.engagementRate !== null && item.engagementRate < 2) {
    reasons.push(
      isId
        ? `Rasio interaksi rendah (${item.engagementRate.toFixed(2)}%), menandakan audiens kurang terdorong menyukai/berkomentar.`
        : `Low engagement rate (${item.engagementRate.toFixed(2)}%), signaling weaker audience reaction.`
    );
  }

  return reasons.slice(0, 3);
}
