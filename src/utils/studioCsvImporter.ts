import type {
  ContentItem,
  ParentPillar,
  Platform,
  SocialAccount,
} from '../types/uripTani';
import {
  assignCrossPlatformGroups,
  computeEngagementRate,
} from './analyticsEngine';

/** Excel with Indonesian regional settings saves CSV with ";" instead of ",". */
function detectDelimiter(text: string): string {
  const headerLine = (text.split('\n')[0] ?? '').replace(/"[^"]*"/g, '');
  const count = (d: string) => headerLine.split(d).length - 1;
  return [',', ';', '\t'].reduce((best, d) => (count(d) > count(best) ? d : best), ',');
}

function parseCsvRows(csvText: string): string[][] {
  const cleaned = csvText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const delimiter = detectDelimiter(cleaned);
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

function parseFlexibleNumber(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === '-' || trimmed.toLowerCase() === 'n/a' || trimmed.toLowerCase() === 'null') {
    return null;
  }

  // Handle compact suffixes (e.g., 12.4K, 1.2M) or percentages (54.2%)
  const clean = trimmed.replace(/%/g, '').replace(/,/g, '').trim();
  const suffixMatch = clean.match(/^([+-]?\d+(?:\.\d+)?)\s*([kmb])$/i);
  if (suffixMatch) {
    const base = Number(suffixMatch[1]);
    const mult =
      suffixMatch[2].toLowerCase() === 'k'
        ? 1_000
        : suffixMatch[2].toLowerCase() === 'm'
          ? 1_000_000
          : 1_000_000_000;
    return Number.isFinite(base) ? Math.round(base * mult) : null;
  }

  // Handle HH:MM:SS duration strings when passed to duration parser
  const num = Number(clean);
  return Number.isFinite(num) ? num : null;
}

/** Whole-number metrics: "30.902" is thirty thousand in Indonesian exports, "1,2 rb" is 1200. */
function parseCount(raw: string | undefined): number | null {
  if (!raw) return null;
  const text = raw.trim().toLowerCase();
  const local = text.match(/^(\d+(?:[.,]\d+)?)\s*(rb|ribu|jt|juta)$/);
  if (local) {
    const mult = local[2] === 'rb' || local[2] === 'ribu' ? 1_000 : 1_000_000;
    return Math.round(Number(local[1].replace(',', '.')) * mult);
  }
  if (/^[+-]?\d{1,3}(\.\d{3})+$/.test(text)) return Number(text.replace(/\./g, ''));
  return parseFlexibleNumber(text);
}

/** Percentages and hours: a single comma is a decimal comma, as in "54,5%". */
function parseDecimal(raw: string | undefined): number | null {
  if (!raw) return null;
  const text = raw.replace(/%/g, '').trim();
  return parseFlexibleNumber(/^[+-]?\d+,\d+$/.test(text) ? text.replace(',', '.') : text);
}

function parseDurationToSeconds(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? Math.round(raw) : null;
  const str = String(raw).trim();
  if (!str) return null;

  if (str.includes(':')) {
    const parts = str.split(':').map((p) => Number(p.trim()));
    if (parts.some((n) => !Number.isFinite(n))) return null;
    if (parts.length === 3) return Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]);
    if (parts.length === 2) return Math.round(parts[0] * 60 + parts[1]);
  }

  const secMatch = str.match(/^(\d+(?:\.\d+)?)\s*s(?:ec)?$/i);
  if (secMatch) return Math.round(Number(secMatch[1]));

  return parseFlexibleNumber(str);
}

function parseFlexibleDateIso(raw: string | undefined, fallbackIso: string): string {
  if (!raw || !raw.trim()) return fallbackIso;
  const trimmed = raw
    .trim()
    .replace(/\bmei\b/i, 'May')
    .replace(/\b(agu|agt|agustus)\b/i, 'Aug')
    .replace(/\b(okt|oktober)\b/i, 'Oct')
    .replace(/\b(des|desember)\b/i, 'Dec')
    .replace(/\bjanuari\b/i, 'Jan')
    .replace(/\bfebruari\b/i, 'Feb')
    .replace(/\bmaret\b/i, 'Mar')
    .replace(/\bjuni\b/i, 'Jun')
    .replace(/\bjuli\b/i, 'Jul');
  const hasYear = /\d{4}/.test(trimmed);
  const parsed = new Date(hasYear ? trimmed : `${trimmed} ${new Date().getFullYear()}`);
  if (!Number.isNaN(parsed.getTime())) {
    // TikTok writes "December 14" without a year: use the latest one that is not in the future.
    if (!hasYear && parsed.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
      parsed.setFullYear(parsed.getFullYear() - 1);
    }
    return parsed.toISOString();
  }
  // Support DD/MM/YYYY or DD-MM-YYYY
  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmy) {
    const [, d, m, y] = dmy;
    const candidate = new Date(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T12:00:00Z`);
    if (!Number.isNaN(candidate.getTime())) {
      return candidate.toISOString();
    }
  }
  return fallbackIso;
}

/** The first 32 bits of a TikTok video ID are its upload time in Unix seconds. */
function tiktokDateFromId(id: string): string | null {
  if (!/^\d{18,20}$/.test(id)) return null;
  const ms = Number(BigInt(id) >> BigInt(32)) * 1000;
  return ms > Date.UTC(2016, 0, 1) && ms <= Date.now() ? new Date(ms).toISOString() : null;
}

function extractPlatformContentIdFromUrl(url: string, fallbackIdx: number): string {
  const ytMatch =
    url.match(/(?:v=|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{6,})/)?.[1];
  if (ytMatch) return ytMatch;

  const ttMatch = url.match(/\/video\/(\d+)/)?.[1];
  if (ttMatch) return ttMatch;

  const igMatch = url.match(/\/(?:reel|reels|p)\/([A-Za-z0-9_-]+)/)?.[1];
  if (igMatch) return igMatch;

  return `import_${Date.now()}_${fallbackIdx}`;
}

function inferPillarLocal(text: string): ParentPillar {
  const lower = text.toLowerCase();
  if (/(ayam|telur|pakan|kandang|ternak)/.test(lower)) return 'Livestock';
  if (/(bawang|padi|sawah|tanah|pupuk|tani|panen)/.test(lower)) return 'Agriculture';
  if (/(pov|pagi|desa|hidup)/.test(lower)) return 'Farmer Lifestyle';
  if (/(tips|cara|mitos|tutorial|panduan|belajar)/.test(lower)) return 'Educational';
  return 'Agriculture';
}

function inferHookLocal(title: string): 'Question' | 'Problem' | 'POV' | 'Statement' {
  const trimmed = title.trim();
  if (trimmed.includes('?') || /^(kenapa|berapa|bagaimana|apa|gimana|why|how|what)/i.test(trimmed)) {
    return 'Question';
  }
  if (/^pov/i.test(trimmed)) return 'POV';
  if (/(cara|tips|solusi|hindari|jangan|masalah|rugi)/i.test(trimmed)) return 'Problem';
  return 'Statement';
}

function formatWibNow(): string {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  });
  return `${formatter.format(new Date()).replace(',', '')} WIB`;
}

export interface StudioImportOptions {
  platform: Platform;
  handle?: string;
  followers?: number;
}

export interface StudioImportResult {
  platform: Platform;
  importedItems: ContentItem[];
  accountPatch: Partial<SocialAccount>;
  summaryMessage: string;
}

export function parseStudioAnalyticsCsv(
  rawText: string,
  options: StudioImportOptions
): StudioImportResult {
  const nowIso = new Date().toISOString();
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('File kosong. Pilih file CSV atau JSON hasil ekspor analitik platform.');
  }

  let records: Array<Record<string, string>> = [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsedJson = JSON.parse(trimmed) as unknown;
    const arr = Array.isArray(parsedJson)
      ? parsedJson
      : typeof parsedJson === 'object' &&
          parsedJson !== null &&
          'items' in parsedJson &&
          Array.isArray((parsedJson as { items: unknown[] }).items)
        ? (parsedJson as { items: unknown[] }).items
        : [];
    records = arr
      .filter((r): r is Record<string, unknown> => typeof r === 'object' && r !== null)
      .map((r) => {
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(r)) {
          out[k.toLowerCase().trim()] = v === null || v === undefined ? '' : String(v);
        }
        return out;
      });
  } else {
    const rows = parseCsvRows(trimmed);
    if (rows.length < 2) {
      throw new Error('CSV minimal harus memiliki 1 baris header dan 1 baris data konten.');
    }
    const headers = rows[0].map((h) => h.toLowerCase().replace(/\s+/g, ' ').trim());
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const rec: Record<string, string> = {};
      headers.forEach((h, idx) => {
        if (h) rec[h] = row[idx] ?? '';
      });
      // Skip YouTube Studio "Total" aggregate row
      const firstVal = (row[0] ?? '').toLowerCase().trim();
      if (firstVal === 'total' || firstVal === 'jumlah') continue;
      records.push(rec);
    }
  }

  if (records.length === 0) {
    throw new Error('Tidak ada baris konten valid yang ditemukan pada file tersebut.');
  }

  const pick = (rec: Record<string, string>, aliases: string[]): string | undefined => {
    for (const alias of aliases) {
      if (rec[alias] !== undefined && rec[alias] !== '') {
        return rec[alias];
      }
    }
    // Partial header match for localized exports
    const keys = Object.keys(rec);
    for (const alias of aliases) {
      // Short aliases match by accident: "id" is inside "video title".
      if (alias.length < 4) continue;
      const foundKey = keys.find((k) => k.includes(alias));
      if (foundKey && rec[foundKey] !== '') {
        return rec[foundKey];
      }
    }
    return undefined;
  };

  const defaultHandle =
    options.handle?.trim() ||
    (options.platform === 'youtube' ? 'UripTani.Brebes' : '@urip.tani');
  const accountId = `live_${options.platform}_studio`;

  const importedItems: ContentItem[] = [];

  records.forEach((rec, idx) => {
    const url =
      pick(rec, [
        'video link',
        'permalink',
        'url',
        'link',
        'post url',
        'share_url',
        'tautan',
      ]) || '';

    const idFromUrl = extractPlatformContentIdFromUrl(url, idx);
    const rawId = !idFromUrl.startsWith('import_')
      ? idFromUrl
      : pick(rec, [
          'content',
          'konten',
          'video id',
          'post id',
          'id postingan',
          'id',
          'platformcontentid',
          'media id',
        ]) || idFromUrl;

    const caption =
      pick(rec, [
        'description',
        'caption',
        'video description',
        'deskripsi',
        'keterangan',
      ]) || '';

    const title =
      pick(rec, [
        'video title',
        'title',
        'judul video',
        'judul',
        'post title',
      ]) ||
      caption.split('\n')[0]?.slice(0, 80) ||
      `${options.platform.toUpperCase()} Post #${idx + 1}`;

    const publishedRaw = pick(rec, [
      'video publish time',
      'publish time',
      'post time',
      'publishedat',
      'published at',
      'date',
      'timestamp',
      'tanggal',
      'waktu publikasi',
      'waktu penerbitan',
      'waktu posting',
    ]);
    const publishedAt =
      (options.platform === 'tiktok' ? tiktokDateFromId(rawId) : null) ??
      parseFlexibleDateIso(publishedRaw, nowIso);

    const views = parseCount(
      pick(rec, [
        'total views',
        'views',
        'plays',
        'video views',
        'penayangan',
        'tayangan',
      ])
    );
    const likes = parseCount(
      pick(rec, ['total likes', 'likes', 'like count', 'suka'])
    );
    const comments = parseCount(
      pick(rec, ['total comments', 'comments', 'comment count', 'komentar'])
    );
    const shares = parseCount(
      pick(rec, ['total shares', 'shares', 'share count', 'bagikan', 'dibagikan'])
    );
    const saves = parseCount(
      pick(rec, ['saves', 'saved', 'favorites', 'total saves', 'disimpan', 'simpan'])
    );
    const reach = parseCount(
      pick(rec, ['reach', 'accounts reached', 'unique viewers', 'jangkauan'])
    );
    const impressions = parseCount(
      pick(rec, ['impressions', 'tayangan impresi'])
    );
    const duration = parseDurationToSeconds(
      pick(rec, ['duration', 'video duration', 'durasi', 'length'])
    );

    const watchTimeHours = parseDecimal(
      pick(rec, ['watch time (hours)', 'waktu tonton (jam)'])
    );
    const watchTimeDirectSec = parseFlexibleNumber(
      pick(rec, ['watch time (seconds)', 'watchtime', 'total play time'])
    );
    const watchTime =
      watchTimeDirectSec !== null
        ? Math.round(watchTimeDirectSec)
        : watchTimeHours !== null
          ? Math.round(watchTimeHours * 3600)
          : null;

    const averageWatchDuration = parseDurationToSeconds(
      pick(rec, [
        'average view duration',
        'average watch time',
        'avg watch time',
        'rata-rata durasi tonton',
      ])
    );

    const retentionRate = parseDecimal(
      pick(rec, [
        'average percentage viewed (%)',
        'average percentage viewed',
        'watched full video (%)',
        'watched full video',
        'retention rate',
        'retention',
        'retensi',
      ])
    );

    const followerChange = parseCount(
      pick(rec, [
        'subscribers',
        'subscriber',
        'new followers',
        'follows',
        'follower change',
        'subscribers gained',
        'pengikut baru',
      ])
    );

    // Skip rows with no meaningful title and zero metrics
    if (views === null && likes === null && comments === null && !url && !caption) {
      return;
    }

    const er = computeEngagementRate({
      likes,
      comments,
      shares,
      saves,
      reach,
      views,
    });

    const pillar = inferPillarLocal(`${title} ${caption}`);
    const hookType = inferHookLocal(title);
    const contentType: ContentItem['contentType'] =
      options.platform === 'instagram'
        ? 'Reels'
        : options.platform === 'youtube'
          ? duration !== null && duration > 180
            ? 'Long Video'
            : 'YouTube Shorts'
          : 'Short Video';

    const resolvedUrl =
      url ||
      (options.platform === 'youtube' && rawId && !rawId.startsWith('import_')
        ? `https://www.youtube.com/watch?v=${rawId}`
        : `https://www.${options.platform}.com`);

    importedItems.push({
      id: `live_${options.platform}_${rawId}`,
      platform: options.platform,
      platformContentId: rawId,
      accountId,
      crossPlatformGroupId: null,
      title,
      caption: caption || title,
      description: caption || title,
      contentType,
      publishedAt,
      url: resolvedUrl,
      thumbnailUrl: '',
      mediaUrl: null,
      duration,
      views,
      likes,
      comments,
      shares,
      saves,
      reach,
      impressions,
      watchTime,
      averageWatchDuration,
      retentionRate,
      completionRate: retentionRate,
      followerChange,
      engagementRate: er.rate,
      engagementFormula: er.formula,
      hashtags: (caption || title).match(/#[\w]+/g) ?? [],
      mentions: (caption || title).match(/@[\w.]+/g) ?? [],
      analyzed: false,
      analysisVersion: null,
      analysis: {
        parentPillar: pillar,
        contentPillar: pillar,
        topic: title,
        format: contentType,
        hookType,
        hookText: title,
        durationCategory:
          duration === null
            ? '15-30 seconds'
            : duration < 15
              ? 'Under 15s'
              : duration <= 30
                ? '15-30 seconds'
                : duration <= 60
                  ? '31-60 seconds'
                  : 'Over 60s',
        tone: 'Authentic',
        cta: options.platform === 'instagram' ? 'Save' : 'Comment',
        visualStyle: contentType,
        audienceIntent: 'Practical Knowledge',
        structure: {
          hook: title,
          problem: null,
          context: `Imported from official ${options.platform.toUpperCase()} Studio export`,
          explanation: (caption || title).slice(0, 140),
          demonstration: null,
          story: null,
          payoff: 'First-party Studio export metrics',
          cta: options.platform === 'instagram' ? 'Save' : 'Comment',
        },
        visual: {
          mainSubject: title,
          environment: `${options.platform.toUpperCase()} Studio Export`,
          cameraAngle: 'Standard',
          shotType: contentType,
          cameraMovement: 'Standard',
          visualComposition: 'Standard',
          people: defaultHandle,
          animals: null,
          farmingActivities: pillar,
          objects: [],
          onScreenText: null,
          visualStyle: contentType,
        },
        audio: {
          speech: true,
          voiceover: false,
          music: null,
          soundEffects: false,
          speechPacing: 'Moderate',
          tone: 'Authentic',
        },
        aiVerdict: `Official ${options.platform.toUpperCase()} Studio analytics record.`,
        whatToRepeat: ['Track performance velocity across periodic syncs'],
        whatToImprove: ['Compare against platform median views and engagement'],
        analysisVersion: 'studio-csv-v1',
        model: 'first-party-studio-export',
        analyzedAt: nowIso,
      },
    });
  });

  if (importedItems.length === 0) {
    throw new Error(
      'Format kolom CSV tidak dikenali. Pastikan terdapat kolom judul/caption dan metrik seperti Views/Likes.'
    );
  }

  return {
    platform: options.platform,
    importedItems,
    accountPatch: {
      platform: options.platform,
      handle: defaultHandle,
      displayName: defaultHandle,
      status: 'connected',
      mode: 'oauth',
      ...(typeof options.followers === 'number' && options.followers >= 0
        ? { followers: Math.round(options.followers) }
        : {}),
      lastSyncAt: `${formatWibNow()} (Studio CSV)`,
      nextSyncAt: 'Manual / OAuth Sync',
    },
    summaryMessage: `Imported ${importedItems.length} ${options.platform.toUpperCase()} content analytics records.`,
  };
}

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 48);
}

/**
 * Merges newly fetched OAuth or imported CSV items with existing live items:
 * - Preserves non-null enriched metrics (e.g. Studio CSV saves/retention on top of TikTok OAuth items)
 * - Preserves cached AI analysis if an item was already analyzed
 * - Replaces other platforms untouched
 */
export function mergePlatformContentItems(
  existingAllPlatforms: ContentItem[],
  platform: Platform,
  incomingPlatformItems: ContentItem[],
  mode: 'oauth_refresh' | 'csv_enrich'
): ContentItem[] {
  const otherPlatforms = existingAllPlatforms.filter((i) => i.platform !== platform);
  const existingForPlatform = existingAllPlatforms.filter((i) => i.platform === platform);

  const byId = new Map<string, ContentItem>();
  const byTitleKey = new Map<string, ContentItem>();
  for (const item of existingForPlatform) {
    byId.set(item.platformContentId, item);
    const tk = normalizeTitleKey(item.title);
    if (tk.length >= 6) byTitleKey.set(tk, item);
  }

  const mergedPlatformMap = new Map<string, ContentItem>();

  if (mode === 'csv_enrich') {
    for (const oldItem of existingForPlatform) {
      mergedPlatformMap.set(oldItem.platformContentId, oldItem);
    }
  }

  for (const incoming of incomingPlatformItems) {
    const matched =
      byId.get(incoming.platformContentId) ??
      byTitleKey.get(normalizeTitleKey(incoming.title));

    if (!matched) {
      mergedPlatformMap.set(incoming.platformContentId, incoming);
      continue;
    }

    const canonicalId =
      mode === 'csv_enrich' && !matched.platformContentId.startsWith('import_')
        ? matched.platformContentId
        : incoming.platformContentId;

    const views = incoming.views ?? matched.views;
    const likes = incoming.likes ?? matched.likes;
    const comments = incoming.comments ?? matched.comments;
    const shares = incoming.shares ?? matched.shares;
    const saves = incoming.saves ?? matched.saves;
    const reach = incoming.reach ?? matched.reach;
    const er = computeEngagementRate({
      likes,
      comments,
      shares,
      saves,
      reach,
      views,
    });

    const combined: ContentItem = {
      ...matched,
      ...incoming,
      id: `live_${platform}_${canonicalId}`,
      platformContentId: canonicalId,
      // A CSV date can be missing or lack a time, so keep the date that is already there.
      publishedAt: mode === 'csv_enrich' ? matched.publishedAt : incoming.publishedAt,
      thumbnailUrl: incoming.thumbnailUrl || matched.thumbnailUrl,
      url:
        incoming.url && !incoming.url.endsWith('.com')
          ? incoming.url
          : matched.url || incoming.url,
      duration: incoming.duration ?? matched.duration,
      views,
      likes,
      comments,
      shares,
      saves,
      reach,
      impressions: incoming.impressions ?? matched.impressions,
      watchTime: incoming.watchTime ?? matched.watchTime,
      averageWatchDuration:
        incoming.averageWatchDuration ?? matched.averageWatchDuration,
      retentionRate: incoming.retentionRate ?? matched.retentionRate,
      completionRate: incoming.completionRate ?? matched.completionRate,
      followerChange: incoming.followerChange ?? matched.followerChange,
      engagementRate: er.rate,
      engagementFormula: er.formula,
      analyzed: matched.analyzed || incoming.analyzed,
      analysisVersion: matched.analyzed
        ? matched.analysisVersion
        : incoming.analysisVersion,
      analysis: matched.analyzed && matched.analysis ? matched.analysis : incoming.analysis,
    };

    mergedPlatformMap.set(canonicalId, combined);
  }

  const combinedAll = [...otherPlatforms, ...Array.from(mergedPlatformMap.values())].map(
    (item) => ({
      ...item,
      crossPlatformGroupId: null,
    })
  );

  return assignCrossPlatformGroups(combinedAll);
}

export function buildSampleStudioCsvTemplate(platform: Platform): string {
  if (platform === 'tiktok') {
    return [
      'Video title,Video link,Post time,Duration,Total views,Total likes,Total comments,Total shares,Saves,Watched full video (%),New followers',
      '"Kenapa ayam makan banyak tapi telur sedikit?",https://www.tiktok.com/@urip.tani/video/744100001,2026-12-20,24,185400,11200,640,2150,1890,54.5,420',
    ].join('\n');
  }
  if (platform === 'instagram') {
    return [
      'Post ID,Permalink,Description,Publish time,Views,Reach,Likes,Comments,Shares,Saves',
      '18045001,https://www.instagram.com/reel/DD123ABC/,"Checklist pakan ayam petelur hemat biaya #uriptani",2026-12-20,94200,78500,4310,285,940,1620',
    ].join('\n');
  }
  return [
    'Content,Video title,Video publish time,Duration,Views,Likes,Comments,Shares,Average percentage viewed (%),Subscribers',
    'dQw4w9WgXcQ,"Rahasia bibit bawang merah Brebes tahan hujan",2026-12-20,38,62400,3150,210,540,61.2,185',
  ].join('\n');
}
