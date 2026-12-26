import type {
  AudienceComment,
  ContentItem,
  ParentPillar,
  Platform,
  SocialAccount,
} from '../types/uripTani';
import { assignCrossPlatformGroups, computeEngagementRate } from '../utils/analyticsEngine';
import {
  fetchInstagramAccountInsights,
  fetchThreadsAccountInsights,
  fetchYouTubeChannelInsights,
  fetchYouTubeVideoInsights,
  type AccountInsight,
} from './platformInsights';
import { META_GRAPH_VERSION } from './oauthRegistry';

export function formatWibDateTime(date: Date): string {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  });
  return `${formatter.format(date).replace(',', '')} WIB`;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let cursor = 0;

  async function runWorker() {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workerCount = Math.max(1, Math.min(concurrency, items.length));
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

function parseIsoDurationSeconds(iso: string | undefined): number | null {
  if (!iso) return null;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return null;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  return hours * 3600 + minutes * 60 + seconds;
}

export function inferBasicPillar(text: string): ParentPillar {
  const lower = text.toLowerCase();
  if (lower.includes('ayam') || lower.includes('telur') || lower.includes('pakan') || lower.includes('kandang')) {
    return 'Livestock';
  }
  if (lower.includes('bawang') || lower.includes('padi') || lower.includes('sawah') || lower.includes('tanah') || lower.includes('pupuk')) {
    return 'Agriculture';
  }
  if (lower.includes('pov') || lower.includes('pagi') || lower.includes('desa')) {
    return 'Farmer Lifestyle';
  }
  if (lower.includes('tips') || lower.includes('cara') || lower.includes('mitos') || lower.includes('panduan') || lower.includes('tutorial')) {
    return 'Educational';
  }
  return 'Agriculture';
}

export function inferBasicHookType(title: string): 'Question' | 'Problem' | 'POV' | 'Statement' {
  const trimmed = title.trim();
  if (trimmed.includes('?') || /^(kenapa|berapa|bagaimana|apa|gimana|kapan|siapa|mengapa|why|how|what)/i.test(trimmed)) {
    return 'Question';
  }
  if (/^pov/i.test(trimmed)) return 'POV';
  if (/(cara|tips|solusi|hindari|jangan|awas|masalah|rugi|gagal)/i.test(trimmed)) return 'Problem';
  return 'Statement';
}

function classifyCommentIntent(body: string): {
  intent: AudienceComment['intent'];
  sentiment: AudienceComment['sentiment'];
  theme: string;
} {
  const lower = body.toLowerCase();
  const isQuestion = body.includes('?') || /(berapa|gimana|bagaimana|kenapa|apa|kapan|dimana|boleh)/i.test(lower);
  const isRequest = /(tolong bahas|request|bikinin|spill|lanjut part)/i.test(lower);
  let theme = 'General Discussion';
  if (lower.includes('pakan') || lower.includes('jagung')) theme = 'Harga & Formula Pakan';
  else if (lower.includes('telur') || lower.includes('panen')) theme = 'Produksi & Panen';
  else if (lower.includes('modal') || lower.includes('biaya') || lower.includes('untung') || lower.includes('harga')) theme = 'Modal & Ekonomi';
  else if (lower.includes('bawang') || lower.includes('hama') || lower.includes('trotol') || lower.includes('pupuk')) theme = 'Budidaya & Hama';
  else if (lower.includes('kandang')) theme = 'Kandang & Teknis';

  const isNegative = /(mahal|rugi|susah|gagal|bohong|hoax)/i.test(lower);
  const isPositive = /(mantap|keren|terima kasih|makasih|bermanfaat|membantu|sukses|jos)/i.test(lower);

  return {
    intent: isRequest ? 'request' : isQuestion ? 'question' : isNegative ? 'pain_point' : 'positive',
    sentiment: isNegative ? 'negative' : isPositive ? 'positive' : 'neutral',
    theme,
  };
}

interface YouTubeVideoAnalyticsRow {
  views?: number;
  watchTimeSec?: number;
  avgViewDurationSec?: number;
  avgViewPct?: number;
  shares?: number;
  netSubscribers?: number;
}

async function fetchYouTubeAnalyticsReport(
  accessToken: string,
  videoIds: string[],
  earliestPublishedIso?: string
): Promise<{
  byVideoId: Map<string, YouTubeVideoAnalyticsRow>;
  analyticsActive: boolean;
  note: string | null;
}> {
  const byVideoId = new Map<string, YouTubeVideoAnalyticsRow>();
  if (videoIds.length === 0) {
    return { byVideoId, analyticsActive: false, note: null };
  }

  try {
    const endDate = new Date().toISOString().slice(0, 10);
    const threeYearsAgo = new Date(Date.now() - 3 * 365 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const rawEarliest = earliestPublishedIso ? earliestPublishedIso.slice(0, 10) : threeYearsAgo;
    const startDate = rawEarliest < '2015-01-01' ? threeYearsAgo : rawEarliest < threeYearsAgo ? threeYearsAgo : rawEarliest;

    const params = new URLSearchParams({
      ids: 'channel==MINE',
      startDate: startDate <= endDate ? startDate : threeYearsAgo,
      endDate,
      dimensions: 'video',
      metrics:
        'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,shares,subscribersGained,subscribersLost',
      filters: `video==${videoIds.slice(0, 50).join(',')}`,
      maxResults: '50',
    });

    const resp = await fetch(
      `https://youtubeanalytics.googleapis.com/v2/reports?${params.toString()}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const json = (await resp.json()) as {
      columnHeaders?: Array<{ name?: string }>;
      rows?: Array<Array<string | number>>;
      error?: { message?: string };
    };

    if (!resp.ok) {
      return {
        byVideoId,
        analyticsActive: false,
        note: json.error?.message
          ? `YouTube Analytics API note: ${json.error.message}`
          : 'YouTube Analytics API report scope unavailable; showing Data API v3 metrics.',
      };
    }

    const colIndex = new Map<string, number>();
    (json.columnHeaders ?? []).forEach((col, idx) => {
      if (col.name) colIndex.set(col.name, idx);
    });

    const vidIdx = colIndex.get('video');
    if (vidIdx === undefined) {
      return { byVideoId, analyticsActive: true, note: null };
    }

    for (const row of json.rows ?? []) {
      const videoId = String(row[vidIdx] ?? '');
      if (!videoId) continue;

      const getNum = (name: string): number | undefined => {
        const idx = colIndex.get(name);
        if (idx === undefined || row[idx] === undefined || row[idx] === null) return undefined;
        const n = Number(row[idx]);
        return Number.isFinite(n) ? n : undefined;
      };

      const estMinutes = getNum('estimatedMinutesWatched');
      const avgDur = getNum('averageViewDuration');
      const avgPct = getNum('averageViewPercentage');
      const shares = getNum('shares');
      const subGained = getNum('subscribersGained');
      const subLost = getNum('subscribersLost');

      byVideoId.set(videoId, {
        views: getNum('views'),
        watchTimeSec: estMinutes !== undefined ? Math.round(estMinutes * 60) : undefined,
        avgViewDurationSec: avgDur !== undefined ? Number(avgDur.toFixed(1)) : undefined,
        avgViewPct:
          avgPct !== undefined
            ? Number(Math.min(100, Math.max(0, avgPct)).toFixed(1))
            : undefined,
        shares: shares !== undefined ? Math.round(shares) : undefined,
        netSubscribers:
          subGained !== undefined || subLost !== undefined
            ? Math.round((subGained ?? 0) - (subLost ?? 0))
            : undefined,
      });
    }

    return { byVideoId, analyticsActive: true, note: null };
  } catch {
    return {
      byVideoId,
      analyticsActive: false,
      note: 'YouTube Analytics API unreachable; fell back to YouTube Data API v3.',
    };
  }
}

const MAX_ITEMS_FOR_COMMENTS = 12;

/** Newest posts that actually have comments, so requests are not spent on empty ones. */
export function pickCommentedItems(items: ContentItem[]): ContentItem[] {
  return items.filter((i) => (i.comments ?? 0) > 0).slice(0, MAX_ITEMS_FOR_COMMENTS);
}

export interface LiveFetchResult {
  account: SocialAccount;
  items: ContentItem[];
  comments: AudienceComment[];
  accountInsights?: AccountInsight[];
  message: string;
}

export async function fetchYouTubeLiveSnapshot(accessToken: string): Promise<LiveFetchResult> {
  const now = new Date();
  const nextSync = new Date(now.getTime() + 15 * 60 * 1000);

  const channelResp = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true',
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const channelJson = (await channelResp.json()) as {
    items?: Array<{
      id: string;
      snippet?: { title?: string; customUrl?: string; thumbnails?: { default?: { url?: string } } };
      statistics?: { subscriberCount?: string };
      contentDetails?: { relatedPlaylists?: { uploads?: string } };
    }>;
    error?: { message?: string };
  };

  if (!channelResp.ok) {
    throw new Error(channelJson.error?.message || `YouTube channels API returned ${channelResp.status}`);
  }

  const ch = channelJson.items?.[0];
  if (!ch) {
    throw new Error('No YouTube channel found on the authenticated Google account.');
  }

  const handle = ch.snippet?.customUrl || ch.snippet?.title || 'YouTube Channel';
  const followers = Number(ch.statistics?.subscriberCount ?? 0);
  const uploadsPlaylist = ch.contentDetails?.relatedPlaylists?.uploads;

  const account: SocialAccount = {
    id: `live_yt_${ch.id}`,
    platform: 'youtube',
    handle,
    displayName: ch.snippet?.title || handle,
    avatarUrl: ch.snippet?.thumbnails?.default?.url || '',
    status: 'connected',
    mode: 'oauth',
    followers,
    lastSyncAt: formatWibDateTime(now),
    nextSyncAt: formatWibDateTime(nextSync),
    apiCapabilities: {
      supportsReach: false,
      supportsSaves: false,
      supportsRetention: false,
      supportsComments: true,
      supportsFollowerAttribution: false,
      notes: 'Live YouTube Data API v3 connected.',
    },
  };

  if (!uploadsPlaylist) {
    return {
      account,
      items: [],
      comments: [],
      message: `Connected ${handle} (${followers.toLocaleString()} subscribers), 0 uploaded videos found.`,
    };
  }

  // Pull up to 50 latest uploads in a single page for rich 30d/90d history
  const plResp = await fetch(
    `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${encodeURIComponent(uploadsPlaylist)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const plJson = (await plResp.json()) as {
    items?: Array<{ contentDetails?: { videoId?: string } }>;
    error?: { message?: string };
  };
  if (!plResp.ok) {
    throw new Error(plJson.error?.message || `YouTube playlistItems API returned ${plResp.status}`);
  }

  const videoIds = (plJson.items ?? [])
    .map((i) => i.contentDetails?.videoId)
    .filter((id): id is string => Boolean(id));

  if (videoIds.length === 0) {
    return {
      account,
      items: [],
      comments: [],
      message: `Connected ${handle}, 0 public videos in uploads playlist.`,
    };
  }

  const vidResp = await fetch(
    `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${encodeURIComponent(videoIds.join(','))}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const vidJson = (await vidResp.json()) as {
    items?: Array<{
      id: string;
      snippet?: {
        title?: string;
        description?: string;
        publishedAt?: string;
        tags?: string[];
        thumbnails?: { maxres?: { url?: string }; high?: { url?: string }; medium?: { url?: string } };
      };
      statistics?: {
        viewCount?: string;
        likeCount?: string;
        commentCount?: string;
      };
      contentDetails?: { duration?: string };
    }>;
    error?: { message?: string };
  };

  if (!vidResp.ok) {
    throw new Error(vidJson.error?.message || `YouTube videos API returned ${vidResp.status}`);
  }

  const rawVideos = vidJson.items ?? [];
  const earliestPub = rawVideos.reduce<string | undefined>((min, v) => {
    const pub = v.snippet?.publishedAt;
    if (!pub) return min;
    return !min || pub < min ? pub : min;
  }, undefined);

  // Enrich with YouTube Analytics API v2 (retention, watch time, shares, subscriber attribution)
  const ytAnalytics = await fetchYouTubeAnalyticsReport(accessToken, videoIds, earliestPub);

  account.apiCapabilities = {
    supportsReach: false,
    supportsSaves: false,
    supportsRetention: ytAnalytics.analyticsActive,
    supportsComments: true,
    supportsFollowerAttribution: ytAnalytics.analyticsActive,
    notes: ytAnalytics.analyticsActive
      ? 'Live YouTube Data API v3 + YouTube Analytics API v2 active (views, likes, comments, shares, watch time, retention %, & net subscribers).'
      : `Live YouTube Data API v3 active. ${ytAnalytics.note ?? 'Enable YouTube Analytics API in Google Cloud Console to unlock retention %, shares, and subscriber attribution.'}`,
  };

  const items: ContentItem[] = rawVideos.map((v) => {
    const title = v.snippet?.title || 'Untitled Video';
    const desc = v.snippet?.description || '';
    const duration = parseIsoDurationSeconds(v.contentDetails?.duration);
    const reportRow = ytAnalytics.byVideoId.get(v.id);

    const views =
      v.statistics?.viewCount !== undefined
        ? Number(v.statistics.viewCount)
        : (reportRow?.views ?? null);
    const likes = v.statistics?.likeCount !== undefined ? Number(v.statistics.likeCount) : null;
    const comments = v.statistics?.commentCount !== undefined ? Number(v.statistics.commentCount) : null;
    const shares = reportRow?.shares ?? null;
    const watchTime = reportRow?.watchTimeSec ?? null;
    const averageWatchDuration = reportRow?.avgViewDurationSec ?? null;
    const retentionRate = reportRow?.avgViewPct ?? null;
    const followerChange = reportRow?.netSubscribers ?? null;

    const er = computeEngagementRate({
      likes,
      comments,
      shares,
      saves: null,
      reach: null,
      views,
    });
    // YouTube counts vertical videos up to 3 minutes as Shorts, and this channel posts vertical.
    const isShort = duration !== null && duration <= 180;
    const pillar = inferBasicPillar(`${title} ${desc}`);
    const hookType = inferBasicHookType(title);

    return {
      id: `live_yt_${v.id}`,
      platform: 'youtube',
      platformContentId: v.id,
      accountId: account.id,
      crossPlatformGroupId: null,
      title,
      caption: desc.slice(0, 240),
      description: desc,
      contentType: isShort ? 'YouTube Shorts' : 'Long Video',
      publishedAt: v.snippet?.publishedAt || now.toISOString(),
      url: isShort
        ? `https://www.youtube.com/shorts/${v.id}`
        : `https://www.youtube.com/watch?v=${v.id}`,
      thumbnailUrl:
        v.snippet?.thumbnails?.high?.url ||
        v.snippet?.thumbnails?.maxres?.url ||
        v.snippet?.thumbnails?.medium?.url ||
        '',
      mediaUrl: null,
      duration,
      views,
      likes,
      comments,
      shares,
      saves: null,
      reach: null,
      impressions: null,
      watchTime,
      averageWatchDuration,
      retentionRate,
      completionRate: null,
      followerChange,
      engagementRate: er.rate,
      engagementFormula: er.formula,
      hashtags: [
        ...(desc.match(/#[\w]+/g) ?? []),
        ...(v.snippet?.tags ?? []).slice(0, 8).map((t) => `#${t.replace(/\s+/g, '')}`),
      ].slice(0, 12),
      mentions: [],
      analyzed: false,
      analysisVersion: null,
      analysis: {
        parentPillar: pillar,
        contentPillar: pillar,
        topic: title,
        format: isShort ? 'YouTube Shorts' : 'Long-form Video',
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
        cta: 'Comment',
        visualStyle: 'Field Video',
        audienceIntent: 'Practical Knowledge',
        structure: {
          hook: title,
          problem: null,
          context: ytAnalytics.analyticsActive
            ? 'Fetched live from YouTube Data API v3 + Analytics API v2'
            : 'Fetched live from YouTube Data API v3',
          explanation: desc.slice(0, 140) || 'First-party YouTube telemetry ingested.',
          demonstration: null,
          story: null,
          payoff: 'First-party YouTube metrics',
          cta: 'Comment',
        },
        visual: {
          mainSubject: title,
          environment: 'Live YouTube Channel',
          cameraAngle: 'Standard',
          shotType: 'Video',
          cameraMovement: 'Standard',
          visualComposition: 'Standard',
          people: handle,
          animals: null,
          farmingActivities: pillar,
          objects: [],
          onScreenText: null,
          visualStyle: 'Field Video',
        },
        audio: {
          speech: true,
          voiceover: false,
          music: null,
          soundEffects: false,
          speechPacing: 'Moderate',
          tone: 'Authentic',
        },
        aiVerdict: ytAnalytics.analyticsActive
          ? 'Live YouTube Data + Analytics API v2 record (includes retention & subscriber attribution).'
          : 'Live first-party YouTube Data API v3 record.',
        whatToRepeat: ['Monitor live view velocity, retention, and comment questions'],
        whatToImprove: ['Compare performance against platform median'],
        analysisVersion: 'live-metadata-v2',
        model: ytAnalytics.analyticsActive ? 'youtube-analytics-api-v2' : 'youtube-data-api-v3',
        analyzedAt: now.toISOString(),
      },
    };
  });

  // OAuth access to comments needs a scope that can also edit them, so an API key is the
  // read-only way in. Without the key, try the login token and report if YouTube refuses.
  const commentKey = process.env['YOUTUBE_API_KEY']?.trim();
  let commentsRefused = false;
  const commentBatches = await mapWithConcurrency(pickCommentedItems(items), 4, async (item) => {
    const perVideo: AudienceComment[] = [];
    try {
      const cResp = await fetch(
        `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&maxResults=15&videoId=${encodeURIComponent(item.platformContentId)}${commentKey ? `&key=${encodeURIComponent(commentKey)}` : ''}`,
        commentKey ? {} : { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!cResp.ok) {
        commentsRefused = true;
        return perVideo;
      }
      const cJson = (await cResp.json()) as {
        items?: Array<{
          id: string;
          snippet?: {
            topLevelComment?: {
              snippet?: {
                authorDisplayName?: string;
                textOriginal?: string;
                likeCount?: number;
                publishedAt?: string;
              };
            };
          };
        }>;
      };
      for (const thread of cJson.items ?? []) {
        const sn = thread.snippet?.topLevelComment?.snippet;
        if (!sn?.textOriginal) continue;
        const classified = classifyCommentIntent(sn.textOriginal);
        perVideo.push({
          id: `live_yt_c_${thread.id}`,
          contentId: item.id,
          contentTitle: item.title,
          platform: 'youtube',
          authorHandle: sn.authorDisplayName || 'Viewer',
          body: sn.textOriginal,
          likeCount: sn.likeCount ?? 0,
          publishedAt: sn.publishedAt || now.toISOString(),
          theme: classified.theme,
          intent: classified.intent,
          sentiment: classified.sentiment,
          keywords: [],
        });
      }
    } catch {
      // Comments may be disabled on individual videos
    }
    return perVideo;
  });

  const commentsList = commentBatches.flat();

  // Retention and traffic take two reports per video, so only the newest ones get them.
  if (ytAnalytics.analyticsActive) {
    await mapWithConcurrency(items.slice(0, 20), 3, async (item) => {
      Object.assign(item, await fetchYouTubeVideoInsights(accessToken, item.platformContentId, now));
    });
  }
  const accountInsights = ytAnalytics.analyticsActive
    ? await fetchYouTubeChannelInsights(accessToken, now)
    : [];
  const analyticsBadge = ytAnalytics.analyticsActive
    ? ' (including YouTube Analytics retention & subscriber metrics)'
    : '';

  return {
    account,
    items,
    comments: commentsList,
    accountInsights,
    message: `Fetched ${items.length} videos${analyticsBadge} and ${commentsList.length} comments from YouTube (${handle}).${commentsRefused ? ' Sebagian komentar tidak bisa dibaca: isi YOUTUBE_API_KEY di server.' : ''}`,
  };
}

interface TikTokVideoRaw {
  id: string;
  title?: string;
  video_description?: string;
  duration?: number;
  cover_image_url?: string;
  share_url?: string;
  create_time?: number;
  like_count?: number;
  comment_count?: number;
  share_count?: number;
  view_count?: number;
}

/** TikTok can answer HTTP 200 and still carry an error code in the body. */
function isTikTokError(error: { code?: string } | undefined): boolean {
  return Boolean(error?.code && error.code !== 'ok');
}

export async function fetchTikTokLiveSnapshot(accessToken: string): Promise<LiveFetchResult> {
  const now = new Date();
  const nextSync = new Date(now.getTime() + 15 * 60 * 1000);

  const userResp = await fetch(
    'https://open.tiktokapis.com/v2/user/info/?fields=open_id,avatar_url,display_name,follower_count,likes_count,video_count',
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const userJson = (await userResp.json()) as {
    data?: {
      user?: {
        open_id?: string;
        display_name?: string;
        avatar_url?: string;
        follower_count?: number;
        likes_count?: number;
        video_count?: number;
      };
    };
    error?: { code?: string; message?: string };
  };

  if (!userResp.ok || !userJson.data?.user || isTikTokError(userJson.error)) {
    throw new Error(userJson.error?.message || `TikTok user.info API returned ${userResp.status}`);
  }

  const u = userJson.data.user;
  let handle = u.display_name || 'TikTok Account';

  const account: SocialAccount = {
    id: `live_tt_${u.open_id || 'me'}`,
    platform: 'tiktok',
    handle,
    displayName: u.display_name || handle,
    avatarUrl: u.avatar_url || '',
    status: 'connected',
    mode: 'oauth',
    followers: u.follower_count ?? 0,
    lastSyncAt: formatWibDateTime(now),
    nextSyncAt: formatWibDateTime(nextSync),
    apiCapabilities: {
      supportsReach: false,
      supportsSaves: false,
      supportsRetention: false,
      supportsComments: false,
      supportsFollowerAttribution: false,
      notes:
        'Live TikTok Display API v2 connected. Unique reach, saves, retention, and comment text threads are not exposed by Display API v2.',
    },
  };

  // Paginate up to 50 videos (max 20 per TikTok Display API page)
  const rawVideos: TikTokVideoRaw[] = [];
  let cursor: number | undefined;
  for (let page = 0; page < 3 && rawVideos.length < 50; page++) {
    const bodyPayload: Record<string, number> = {
      max_count: Math.min(20, 50 - rawVideos.length),
    };
    if (cursor !== undefined) {
      bodyPayload.cursor = cursor;
    }

    const vidResp = await fetch(
      'https://open.tiktokapis.com/v2/video/list/?fields=id,title,video_description,duration,cover_image_url,share_url,create_time,like_count,comment_count,share_count,view_count',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bodyPayload),
      }
    );
    const vidJson = (await vidResp.json()) as {
      data?: {
        videos?: TikTokVideoRaw[];
        cursor?: number;
        has_more?: boolean;
      };
      error?: { code?: string; message?: string };
    };

    if (!vidResp.ok || isTikTokError(vidJson.error)) {
      if (page === 0) {
        throw new Error(vidJson.error?.message || `TikTok video.list API returned ${vidResp.status}`);
      }
      break;
    }

    const batch = vidJson.data?.videos ?? [];
    rawVideos.push(...batch);
    if (!vidJson.data?.has_more || vidJson.data?.cursor === undefined || batch.length === 0) {
      break;
    }
    cursor = vidJson.data.cursor;
  }

  // "username" needs the extra user.info.profile scope, so read it from the video links instead.
  const usernameFromLink = rawVideos
    .map((v) => v.share_url?.match(/tiktok\.com\/(@[\w.]+)/)?.[1])
    .find(Boolean);
  if (usernameFromLink) {
    handle = usernameFromLink;
    account.handle = usernameFromLink;
  }

  const items: ContentItem[] = rawVideos.map((v) => {
    const title = v.title || v.video_description?.slice(0, 80) || 'TikTok Video';
    const desc = v.video_description || '';
    const views = v.view_count ?? null;
    const likes = v.like_count ?? null;
    const comments = v.comment_count ?? null;
    const shares = v.share_count ?? null;
    const duration = v.duration ?? null;
    const er = computeEngagementRate({
      likes,
      comments,
      shares,
      saves: null,
      reach: null,
      views,
    });
    const pillar = inferBasicPillar(`${title} ${desc}`);
    const hookType = inferBasicHookType(title);

    return {
      id: `live_tt_${v.id}`,
      platform: 'tiktok',
      platformContentId: v.id,
      accountId: account.id,
      crossPlatformGroupId: null,
      title,
      caption: desc,
      description: desc,
      contentType: 'Short Video',
      publishedAt: v.create_time ? new Date(v.create_time * 1000).toISOString() : now.toISOString(),
      url: v.share_url || 'https://www.tiktok.com',
      thumbnailUrl: v.cover_image_url || '',
      mediaUrl: null,
      duration,
      views,
      likes,
      comments,
      shares,
      saves: null,
      reach: null,
      impressions: null,
      watchTime: null,
      averageWatchDuration: null,
      retentionRate: null,
      completionRate: null,
      followerChange: null,
      engagementRate: er.rate,
      engagementFormula: er.formula,
      hashtags: desc.match(/#[\w]+/g) ?? [],
      mentions: desc.match(/@[\w.]+/g) ?? [],
      analyzed: false,
      analysisVersion: null,
      analysis: {
        parentPillar: pillar,
        contentPillar: pillar,
        topic: title,
        format: 'Short Video',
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
        cta: 'Comment',
        visualStyle: 'Short Video',
        audienceIntent: 'Discovery',
        structure: {
          hook: title,
          problem: null,
          context: 'Fetched live from TikTok Display API v2',
          explanation: desc.slice(0, 140) || 'First-party TikTok metrics ingested.',
          demonstration: null,
          story: null,
          payoff: 'First-party TikTok metrics',
          cta: 'Comment',
        },
        visual: {
          mainSubject: title,
          environment: 'Live TikTok Account',
          cameraAngle: 'Vertical 9:16',
          shotType: 'Short Video',
          cameraMovement: 'Handheld',
          visualComposition: 'Vertical',
          people: handle,
          animals: null,
          farmingActivities: pillar,
          objects: [],
          onScreenText: null,
          visualStyle: 'Short Video',
        },
        audio: {
          speech: true,
          voiceover: false,
          music: null,
          soundEffects: false,
          speechPacing: 'Moderate',
          tone: 'Authentic',
        },
        aiVerdict: 'Live first-party TikTok Display API v2 record.',
        whatToRepeat: ['Monitor live view & share velocity'],
        whatToImprove: ['Compare performance against platform median'],
        analysisVersion: 'live-metadata-v2',
        model: 'tiktok-display-api-v2',
        analyzedAt: now.toISOString(),
      },
    };
  });

  return {
    account,
    items,
    comments: [],
    message: `Fetched ${items.length} real videos from TikTok (${handle}).`,
  };
}

export async function fetchInstagramLiveSnapshot(accessToken: string): Promise<LiveFetchResult> {
  const now = new Date();
  const nextSync = new Date(now.getTime() + 15 * 60 * 1000);

  const accountsResp = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/me/assigned_instagram_accounts?fields=id,username,name,profile_picture_url,followers_count,media_count&access_token=${encodeURIComponent(accessToken)}`
  );
  const accountsJson = (await accountsResp.json()) as {
    data?: Array<{
      id: string;
      username?: string;
      name?: string;
      profile_picture_url?: string;
      followers_count?: number;
      media_count?: number;
    }>;
    error?: { message?: string };
  };

  if (!accountsResp.ok) {
    throw new Error(
      accountsJson.error?.message || `Instagram accounts API returned ${accountsResp.status}`
    );
  }
  const ig = accountsJson.data?.[0];
  if (!ig) {
    throw new Error(
      'Login berhasil, tapi tidak ada akun Instagram yang diizinkan. Hubungkan ulang dan centang akun Instagram-nya.'
    );
  }

  const handle = ig.username ? `@${ig.username.replace(/^@/, '')}` : ig.name || 'Instagram Account';
  const account: SocialAccount = {
    id: `live_ig_${ig.id}`,
    platform: 'instagram',
    handle,
    displayName: ig.name || handle,
    avatarUrl: ig.profile_picture_url || '',
    status: 'connected',
    mode: 'oauth',
    followers: ig.followers_count ?? 0,
    lastSyncAt: formatWibDateTime(now),
    nextSyncAt: formatWibDateTime(nextSync),
    apiCapabilities: {
      supportsReach: true,
      supportsSaves: true,
      supportsRetention: false,
      supportsComments: true,
      supportsFollowerAttribution: false,
      notes:
        'Live Instagram Graph API connected (reach, views, likes, comments, saves, shares, & Reels average watch time).',
    },
  };

  const mediaResp = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(ig.id)}/media?fields=id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count&limit=50&access_token=${encodeURIComponent(accessToken)}`
  );
  const mediaJson = (await mediaResp.json()) as {
    data?: Array<{
      id: string;
      caption?: string;
      media_type?: string;
      media_product_type?: string;
      media_url?: string;
      thumbnail_url?: string;
      permalink?: string;
      timestamp?: string;
      like_count?: number;
      comments_count?: number;
    }>;
    error?: { message?: string };
  };

  if (!mediaResp.ok) {
    throw new Error(mediaJson.error?.message || `Instagram media API returned ${mediaResp.status}`);
  }

  const rawMedia = mediaJson.data ?? [];

  // Fetch per-media insights concurrently (concurrency 6)
  const items: ContentItem[] = await mapWithConcurrency(rawMedia, 6, async (m) => {
    let reach: number | null = null;
    let saves: number | null = null;
    let shares: number | null = null;
    let views: number | null = null;
    let averageWatchDuration: number | null = null;
    let watchTime: number | null = null;

    const isReelOrVideo =
      m.media_product_type === 'REELS' || m.media_type === 'VIDEO';
    // One unsupported metric rejects the whole request, so retry with fewer metrics.
    const metricSets = [
      ...(isReelOrVideo
        ? ['reach,saved,shares,views,ig_reels_avg_watch_time,ig_reels_video_view_total_time']
        : []),
      'reach,saved,shares,views',
      'reach,saved,shares',
    ];

    const applyInsightsPayload = (
      data?: Array<{ name: string; values?: Array<{ value?: number }> }>
    ) => {
      for (const metric of data ?? []) {
        const val = metric.values?.[0]?.value ?? null;
        if (typeof val !== 'number') continue;
        if (metric.name === 'reach') reach = val;
        if (metric.name === 'saved') saves = val;
        if (metric.name === 'shares') shares = val;
        if (metric.name === 'views' || metric.name === 'plays') views = val;
        if (metric.name === 'ig_reels_avg_watch_time') {
          averageWatchDuration = Number((val / 1000).toFixed(1));
        }
        if (metric.name === 'ig_reels_video_view_total_time') {
          watchTime = Math.round(val / 1000);
        }
      }
    };

    try {
      for (const metrics of metricSets) {
        const insResp = await fetch(
          `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(m.id)}/insights?metric=${metrics}&access_token=${encodeURIComponent(accessToken)}`
        );
        if (!insResp.ok) continue;
        const insJson = (await insResp.json()) as {
          data?: Array<{ name: string; values?: Array<{ value?: number }> }>;
        };
        applyInsightsPayload(insJson.data);
        break;
      }
    } catch {
      // Insights metric unavailable for certain legacy media
    }

    // Plays on Facebook of media shared from Instagram. Meta rejects the call for media that
    // was never shared there, so it is asked for on its own.
    let facebookViews: number | undefined;
    try {
      const fbResp = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(m.id)}/insights?metric=facebook_views&access_token=${encodeURIComponent(accessToken)}`
      );
      const fbJson = (await fbResp.json()) as {
        data?: Array<{ values?: Array<{ value?: number }> }>;
        error?: { message?: string };
      };
      const val = fbJson.data?.[0]?.values?.[0]?.value;
      if (typeof val === 'number') facebookViews = val;
      else if (fbJson.error) console.warn(`facebook_views ${m.id}: ${fbJson.error.message}`);
    } catch {
      // Keep the post without Facebook plays
    }

    // Reels only, and still marked "in development" by Meta, so it is also asked for on its own.
    let skipRate: number | undefined;
    if (m.media_product_type === 'REELS') {
      try {
        const skipResp = await fetch(
          `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(m.id)}/insights?metric=reels_skip_rate&access_token=${encodeURIComponent(accessToken)}`
        );
        const skipJson = (await skipResp.json()) as {
          data?: Array<{ values?: Array<{ value?: number }> }>;
          error?: { message?: string };
        };
        const val = skipJson.data?.[0]?.values?.[0]?.value;
        if (typeof val === 'number') skipRate = Number(val.toFixed(1));
        else if (skipJson.error) console.warn(`reels_skip_rate ${m.id}: ${skipJson.error.message}`);
      } catch {
        // Keep the post without a skip rate
      }
    }

    const caption = m.caption || '';
    const title =
      caption.split('\n')[0]?.slice(0, 80) ||
      `Instagram ${m.media_type === 'CAROUSEL_ALBUM' ? 'Carousel' : 'Reels'}`;
    const likes = m.like_count ?? null;
    const comments = m.comments_count ?? null;
    const er = computeEngagementRate({
      likes,
      comments,
      shares,
      saves,
      reach,
      views,
    });
    const pillar = inferBasicPillar(caption);
    const hookType = inferBasicHookType(title);
    const contentType = m.media_type === 'CAROUSEL_ALBUM' ? 'Carousel' : 'Reels';

    return {
      id: `live_ig_${m.id}`,
      platform: 'instagram',
      platformContentId: m.id,
      accountId: account.id,
      crossPlatformGroupId: null,
      title,
      caption,
      description: caption,
      contentType,
      publishedAt: m.timestamp || now.toISOString(),
      url: m.permalink || 'https://www.instagram.com',
      thumbnailUrl: m.thumbnail_url || m.media_url || '',
      mediaUrl: m.media_url || null,
      duration: null,
      views,
      likes,
      comments,
      shares,
      saves,
      reach,
      impressions: null,
      facebookViews,
      skipRate,
      watchTime,
      averageWatchDuration,
      retentionRate: null,
      completionRate: null,
      followerChange: null,
      engagementRate: er.rate,
      engagementFormula: er.formula,
      hashtags: caption.match(/#[\w]+/g) ?? [],
      mentions: caption.match(/@[\w.]+/g) ?? [],
      analyzed: false,
      analysisVersion: null,
      analysis: {
        parentPillar: pillar,
        contentPillar: pillar,
        topic: title,
        format: contentType,
        hookType,
        hookText: title,
        durationCategory: '15-30 seconds',
        tone: 'Authentic',
        cta: 'Save',
        visualStyle: 'Instagram Media',
        audienceIntent: 'Reference',
        structure: {
          hook: title,
          problem: null,
          context: 'Fetched live from Instagram Graph API',
          explanation: caption.slice(0, 140) || 'First-party Instagram Graph metrics ingested.',
          demonstration: null,
          story: null,
          payoff: 'First-party Instagram metrics',
          cta: 'Save',
        },
        visual: {
          mainSubject: title,
          environment: 'Live Instagram Account',
          cameraAngle: 'Standard',
          shotType: m.media_type || 'REELS',
          cameraMovement: 'Standard',
          visualComposition: 'Standard',
          people: handle,
          animals: null,
          farmingActivities: pillar,
          objects: [],
          onScreenText: null,
          visualStyle: 'Instagram Media',
        },
        audio: {
          speech: true,
          voiceover: false,
          music: null,
          soundEffects: false,
          speechPacing: 'Moderate',
          tone: 'Authentic',
        },
        aiVerdict: 'Live first-party Instagram Graph API record.',
        whatToRepeat: ['Monitor reach-based Engagement Rate and save ratio'],
        whatToImprove: ['Compare save-to-reach conversion across formats'],
        analysisVersion: 'live-metadata-v2',
        model: 'instagram-graph-api',
        analyzedAt: now.toISOString(),
      },
    };
  });

  const commentBatches = await mapWithConcurrency(pickCommentedItems(items), 4, async (item) => {
    const perPost: AudienceComment[] = [];
    try {
      const cResp = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(item.platformContentId)}/comments?fields=id,text,username,timestamp,like_count&limit=15&access_token=${encodeURIComponent(accessToken)}`
      );
      if (!cResp.ok) return perPost;
      const cJson = (await cResp.json()) as {
        data?: Array<{
          id: string;
          text?: string;
          username?: string;
          timestamp?: string;
          like_count?: number;
        }>;
      };
      for (const c of cJson.data ?? []) {
        if (!c.text) continue;
        const classified = classifyCommentIntent(c.text);
        perPost.push({
          id: `live_ig_c_${c.id}`,
          contentId: item.id,
          contentTitle: item.title,
          platform: 'instagram',
          authorHandle: c.username ? `@${c.username}` : 'Viewer',
          body: c.text,
          likeCount: c.like_count ?? 0,
          publishedAt: c.timestamp || now.toISOString(),
          theme: classified.theme,
          intent: classified.intent,
          sentiment: classified.sentiment,
          keywords: [],
        });
      }
    } catch {
      // Ignore per-media comment permission edge cases
    }
    return perPost;
  });

  const commentsList = commentBatches.flat();
  const accountInsights = await fetchInstagramAccountInsights(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(ig.id)}`,
    accessToken,
    account.followers,
    now
  );

  return {
    account,
    items,
    comments: commentsList,
    accountInsights,
    message: `Fetched ${items.length} real media posts and ${commentsList.length} comments from Instagram (${handle}).`,
  };
}

const THREADS_API = 'https://graph.threads.com/v1.0';

interface ThreadsPost {
  id: string;
  media_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  text?: string;
  timestamp?: string;
}

export async function fetchThreadsLiveSnapshot(accessToken: string): Promise<LiveFetchResult> {
  const now = new Date();
  const token = encodeURIComponent(accessToken);

  const profileResp = await fetch(
    `${THREADS_API}/me?fields=id,username,name,threads_profile_picture_url&access_token=${token}`
  );
  const profile = (await profileResp.json()) as {
    id?: string;
    username?: string;
    name?: string;
    threads_profile_picture_url?: string;
    error?: { message?: string };
  };
  if (!profileResp.ok || !profile.id) {
    throw new Error(profile.error?.message || `Threads profile API returned ${profileResp.status}`);
  }

  const followers = await fetchThreadsFollowers(token);
  const handle = profile.username ? `@${profile.username}` : profile.name || 'Threads Account';
  const avatarUrl = profile.threads_profile_picture_url || '';
  const account: SocialAccount = {
    id: `live_th_${profile.id}`,
    platform: 'threads',
    handle,
    displayName: profile.name || handle,
    avatarUrl,
    status: 'connected',
    mode: 'oauth',
    followers,
    lastSyncAt: formatWibDateTime(now),
    nextSyncAt: formatWibDateTime(new Date(now.getTime() + 15 * 60 * 1000)),
    apiCapabilities: {
      supportsReach: false,
      supportsSaves: false,
      supportsRetention: false,
      supportsComments: true,
      supportsFollowerAttribution: false,
      notes:
        'Live Threads API connected (views, likes, replies, shares). Shares include reposts and quotes. Reach, saves, and retention are not provided by the API.',
    },
  };

  const postsResp = await fetch(
    `${THREADS_API}/me/threads?fields=id,media_type,media_url,thumbnail_url,permalink,text,timestamp&limit=50&access_token=${token}`
  );
  const postsJson = (await postsResp.json()) as {
    data?: ThreadsPost[];
    error?: { message?: string };
  };
  if (!postsResp.ok) {
    throw new Error(postsJson.error?.message || `Threads posts API returned ${postsResp.status}`);
  }

  // Reposts of other people's posts carry no insights of our own.
  const posts = (postsJson.data ?? []).filter((p) => p.media_type !== 'REPOST_FACADE');

  const items: ContentItem[] = await mapWithConcurrency(posts, 6, async (post) => {
    const metrics = await fetchThreadsPostMetrics(post.id, token);
    const text = post.text || '';
    const title = text.split('\n')[0]?.slice(0, 80) || 'Threads post';
    const pillar = inferBasicPillar(text);
    const hookType = inferBasicHookType(title);
    const er = computeEngagementRate({ ...metrics, saves: null, reach: null });

    return {
      id: `live_th_${post.id}`,
      platform: 'threads',
      platformContentId: post.id,
      accountId: account.id,
      crossPlatformGroupId: null,
      title,
      caption: text,
      description: text,
      contentType: 'Thread',
      publishedAt: post.timestamp || now.toISOString(),
      url: post.permalink || 'https://www.threads.com',
      thumbnailUrl:
        post.thumbnail_url || (post.media_type === 'IMAGE' && post.media_url) || avatarUrl,
      mediaUrl: post.media_url || null,
      duration: null,
      ...metrics,
      saves: null,
      reach: null,
      impressions: null,
      watchTime: null,
      averageWatchDuration: null,
      retentionRate: null,
      completionRate: null,
      followerChange: null,
      engagementRate: er.rate,
      engagementFormula: er.formula,
      hashtags: text.match(/#[\w]+/g) ?? [],
      mentions: text.match(/@[\w.]+/g) ?? [],
      analyzed: false,
      analysisVersion: null,
      analysis: {
        parentPillar: pillar,
        contentPillar: pillar,
        topic: title,
        format: 'Thread',
        hookType,
        hookText: title,
        durationCategory: 'Under 15s',
        tone: 'Authentic',
        cta: 'Reply',
        visualStyle: 'Threads Post',
        audienceIntent: 'Discussion',
        structure: {
          hook: title,
          problem: null,
          context: 'Fetched live from Threads API',
          explanation: text.slice(0, 140) || 'First-party Threads metrics ingested.',
          demonstration: null,
          story: null,
          payoff: 'First-party Threads metrics',
          cta: 'Reply',
        },
        visual: {
          mainSubject: title,
          environment: 'Live Threads Account',
          cameraAngle: 'Standard',
          shotType: post.media_type || 'TEXT_POST',
          cameraMovement: 'Standard',
          visualComposition: 'Standard',
          people: handle,
          animals: null,
          farmingActivities: pillar,
          objects: [],
          onScreenText: null,
          visualStyle: 'Threads Post',
        },
        audio: {
          speech: false,
          voiceover: false,
          music: null,
          soundEffects: false,
          speechPacing: 'No Speech',
          tone: 'Authentic',
        },
        aiVerdict: 'Live first-party Threads API record.',
        whatToRepeat: ['Monitor views and reply ratio'],
        whatToImprove: ['Compare question posts with statement posts'],
        analysisVersion: 'live-metadata-v2',
        model: 'threads-api',
        analyzedAt: now.toISOString(),
      },
    };
  });

  const commentBatches = await mapWithConcurrency(pickCommentedItems(items), 4, (item) =>
    fetchThreadsReplies(item, token, now)
  );
  const comments = commentBatches.flat();
  const accountInsights = await fetchThreadsAccountInsights(THREADS_API, token, followers, now);

  return {
    account,
    items,
    comments,
    accountInsights,
    message: `Fetched ${items.length} posts and ${comments.length} replies from Threads (${handle}).`,
  };
}

async function fetchThreadsFollowers(token: string): Promise<number> {
  try {
    const resp = await fetch(
      `${THREADS_API}/me/threads_insights?metric=followers_count&access_token=${token}`
    );
    if (!resp.ok) return 0;
    const json = (await resp.json()) as {
      data?: Array<{ total_value?: { value?: number } }>;
    };
    return json.data?.[0]?.total_value?.value ?? 0;
  } catch {
    return 0;
  }
}

async function fetchThreadsPostMetrics(
  postId: string,
  token: string
): Promise<Pick<ContentItem, 'views' | 'likes' | 'comments' | 'shares'>> {
  const found = new Map<string, number>();
  // Meta marks views and shares as "in development", so fall back to the stable metrics.
  for (const metric of ['views,likes,replies,reposts,quotes,shares', 'likes,replies,reposts,quotes']) {
    try {
      const resp = await fetch(
        `${THREADS_API}/${encodeURIComponent(postId)}/insights?metric=${metric}&access_token=${token}`
      );
      if (!resp.ok) continue;
      const json = (await resp.json()) as {
        data?: Array<{
          name: string;
          values?: Array<{ value?: number }>;
          total_value?: { value?: number };
        }>;
      };
      for (const m of json.data ?? []) {
        const value = m.values?.[0]?.value ?? m.total_value?.value;
        if (typeof value === 'number') found.set(m.name, value);
      }
      break;
    } catch {
      // Keep the post without metrics rather than failing the whole sync
    }
  }

  const shareParts = ['reposts', 'quotes', 'shares'].filter((name) => found.has(name));
  return {
    views: found.get('views') ?? null,
    likes: found.get('likes') ?? null,
    comments: found.get('replies') ?? null,
    shares: shareParts.length
      ? shareParts.reduce((sum, name) => sum + (found.get(name) ?? 0), 0)
      : null,
  };
}

async function fetchThreadsReplies(
  item: ContentItem,
  token: string,
  now: Date
): Promise<AudienceComment[]> {
  try {
    const resp = await fetch(
      `${THREADS_API}/${encodeURIComponent(item.platformContentId)}/replies?fields=id,text,username,timestamp,is_reply_owned_by_me&access_token=${token}`
    );
    if (!resp.ok) return [];
    const json = (await resp.json()) as {
      data?: Array<{
        id: string;
        text?: string;
        username?: string;
        timestamp?: string;
        is_reply_owned_by_me?: boolean;
      }>;
    };
    return (json.data ?? []).flatMap((reply) => {
      if (!reply.text || reply.is_reply_owned_by_me) return [];
      return [
        {
          id: `live_th_c_${reply.id}`,
          contentId: item.id,
          contentTitle: item.title,
          platform: 'threads' as const,
          authorHandle: reply.username ? `@${reply.username}` : 'Viewer',
          body: reply.text,
          likeCount: 0,
          publishedAt: reply.timestamp || now.toISOString(),
          ...classifyCommentIntent(reply.text),
          keywords: [],
        },
      ];
    });
  } catch {
    return [];
  }
}

export { assignCrossPlatformGroups };
