import type {
  AudienceComment,
  ContentItem,
  ParentPillar,
  Platform,
  SocialAccount,
} from '../types/uripTani.ts';
import { computeEngagementRate } from '../utils/analyticsEngine.ts';

function formatWibDateTime(date: Date): string {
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

function parseIsoDurationSeconds(iso: string | undefined): number | null {
  if (!iso) return null;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return null;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  return hours * 3600 + minutes * 60 + seconds;
}

function inferBasicPillar(text: string): ParentPillar {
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
  if (lower.includes('tips') || lower.includes('cara') || lower.includes('mitos')) {
    return 'Educational';
  }
  return 'Agriculture';
}

function inferBasicHookType(title: string): 'Question' | 'Problem' | 'POV' | 'Statement' {
  const trimmed = title.trim();
  if (trimmed.includes('?') || /^(kenapa|berapa|bagaimana|apa|gimana)/i.test(trimmed)) {
    return 'Question';
  }
  if (/^pov/i.test(trimmed)) return 'POV';
  if (/(cara|tips|solusi|hindari|jangan)/i.test(trimmed)) return 'Problem';
  return 'Statement';
}

function classifyCommentIntent(body: string): {
  intent: AudienceComment['intent'];
  sentiment: AudienceComment['sentiment'];
  theme: string;
} {
  const lower = body.toLowerCase();
  const isQuestion = body.includes('?') || /(berapa|gimana|bagaimana|kenapa|apa|kapan|dimana|boleh)/i.test(lower);
  let theme = 'General Farming';
  if (lower.includes('pakan') || lower.includes('jagung')) theme = 'Harga & Formula Pakan';
  else if (lower.includes('telur') || lower.includes('panen')) theme = 'Produksi & Panen';
  else if (lower.includes('modal') || lower.includes('biaya') || lower.includes('untung')) theme = 'Modal & Ekonomi';
  else if (lower.includes('bawang') || lower.includes('hama') || lower.includes('trotol')) theme = 'Budidaya & Hama';
  else if (lower.includes('kandang')) theme = 'Kandang & Teknis';

  return {
    intent: isQuestion ? 'question' : 'positive',
    sentiment: 'neutral',
    theme,
  };
}

export interface LiveFetchResult {
  account: SocialAccount;
  items: ContentItem[];
  comments: AudienceComment[];
  message: string;
}

export async function fetchYouTubeLiveSnapshot(accessToken: string): Promise<LiveFetchResult> {
  const now = new Date();
  const nextSync = new Date(now.getTime() + 6 * 60 * 60 * 1000);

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
      notes: 'Live YouTube Data API v3 connected. Reach, saves, and curve retention are null unless YouTube Analytics report scopes return data.',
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

  const plResp = await fetch(
    `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=15&playlistId=${encodeURIComponent(uploadsPlaylist)}`,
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
        thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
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

  const items: ContentItem[] = (vidJson.items ?? []).map((v) => {
    const title = v.snippet?.title || 'Untitled Video';
    const desc = v.snippet?.description || '';
    const duration = parseIsoDurationSeconds(v.contentDetails?.duration);
    const views = v.statistics?.viewCount !== undefined ? Number(v.statistics.viewCount) : null;
    const likes = v.statistics?.likeCount !== undefined ? Number(v.statistics.likeCount) : null;
    const comments = v.statistics?.commentCount !== undefined ? Number(v.statistics.commentCount) : null;
    const er = computeEngagementRate({
      likes,
      comments,
      shares: null,
      saves: null,
      reach: null,
      views,
    });
    const isShort = duration !== null && duration <= 60;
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
      url: `https://www.youtube.com/watch?v=${v.id}`,
      thumbnailUrl: v.snippet?.thumbnails?.high?.url || v.snippet?.thumbnails?.medium?.url || '',
      mediaUrl: null,
      duration,
      views,
      likes,
      comments,
      shares: null,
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
      hashtags: (v.snippet?.tags ?? []).slice(0, 8).map((t) => `#${t.replace(/\s+/g, '')}`),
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
          context: 'Fetched live from YouTube Data API v3',
          explanation: desc.slice(0, 140) || 'Run Gemini Analysis in Content Detail for deep breakdown.',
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
        aiVerdict: 'Live first-party YouTube Data API v3 record. Click "Re-analyze" for deep Gemini diagnostic breakdown.',
        whatToRepeat: ['Monitor live view velocity and comment questions'],
        whatToImprove: ['Run Gemini single-video analysis for hook and pacing diagnostics'],
        analysisVersion: 'live-metadata-v1',
        model: 'youtube-data-api-v3',
        analyzedAt: now.toISOString(),
      },
    };
  });

  // Fetch recent comment threads on top 3 videos
  const commentsList: AudienceComment[] = [];
  for (const item of items.slice(0, 3)) {
    try {
      const cResp = await fetch(
        `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&maxResults=10&videoId=${encodeURIComponent(item.platformContentId)}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!cResp.ok) continue;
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
        commentsList.push({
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
  }

  return {
    account,
    items,
    comments: commentsList,
    message: `Fetched ${items.length} real videos and ${commentsList.length} comment threads from YouTube (${handle}).`,
  };
}

export async function fetchTikTokLiveSnapshot(accessToken: string): Promise<LiveFetchResult> {
  const now = new Date();
  const nextSync = new Date(now.getTime() + 6 * 60 * 60 * 1000);

  const userResp = await fetch(
    'https://open.tiktokapis.com/v2/user/info/?fields=open_id,avatar_url,display_name,username,follower_count',
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const userJson = (await userResp.json()) as {
    data?: {
      user?: {
        open_id?: string;
        username?: string;
        display_name?: string;
        avatar_url?: string;
        follower_count?: number;
      };
    };
    error?: { code?: string; message?: string };
  };

  if (!userResp.ok || !userJson.data?.user) {
    throw new Error(userJson.error?.message || `TikTok user.info API returned ${userResp.status}`);
  }

  const u = userJson.data.user;
  const handle = u.username ? `@${u.username.replace(/^@/, '')}` : u.display_name || 'TikTok Account';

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
      notes: 'Live TikTok Display API v2 connected. Unique reach, saves, retention, and comment threads are not exposed by Display API v2.',
    },
  };

  const vidResp = await fetch(
    'https://open.tiktokapis.com/v2/video/list/?fields=id,title,video_description,duration,cover_image_url,share_url,create_time,like_count,comment_count,share_count,view_count',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ max_count: 15 }),
    }
  );
  const vidJson = (await vidResp.json()) as {
    data?: {
      videos?: Array<{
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
      }>;
    };
    error?: { code?: string; message?: string };
  };

  if (!vidResp.ok) {
    throw new Error(vidJson.error?.message || `TikTok video.list API returned ${vidResp.status}`);
  }

  const items: ContentItem[] = (vidJson.data?.videos ?? []).map((v) => {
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
      mentions: [],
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
          explanation: desc.slice(0, 140) || 'Run Gemini Analysis in Content Detail for deep breakdown.',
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
        aiVerdict: 'Live first-party TikTok Display API v2 record. Click "Re-analyze" for Gemini diagnostics.',
        whatToRepeat: ['Monitor live view & share rate'],
        whatToImprove: ['Run Gemini single-video analysis for hook diagnostics'],
        analysisVersion: 'live-metadata-v1',
        model: 'tiktok-display-api-v2',
        analyzedAt: now.toISOString(),
      },
    };
  });

  return {
    account,
    items,
    comments: [],
    message: `Fetched ${items.length} real videos from TikTok (${handle}). Comments API unavailable in Display API v2.`,
  };
}

export async function fetchInstagramLiveSnapshot(accessToken: string): Promise<LiveFetchResult> {
  const now = new Date();
  const nextSync = new Date(now.getTime() + 6 * 60 * 60 * 1000);

  const pagesResp = await fetch(
    `https://graph.facebook.com/v20.0/me/accounts?fields=instagram_business_account{id,username,name,profile_picture_url,followers_count}&access_token=${encodeURIComponent(accessToken)}`
  );
  const pagesJson = (await pagesResp.json()) as {
    data?: Array<{
      instagram_business_account?: {
        id: string;
        username?: string;
        name?: string;
        profile_picture_url?: string;
        followers_count?: number;
      };
    }>;
    error?: { message?: string };
  };

  if (!pagesResp.ok) {
    throw new Error(pagesJson.error?.message || `Instagram Graph API returned ${pagesResp.status}`);
  }

  const ig = pagesJson.data?.find((p) => p.instagram_business_account)?.instagram_business_account;
  if (!ig) {
    throw new Error(
      'No Instagram Business/Creator account linked to the authenticated Facebook Page (requires pages_show_list + instagram_basic).'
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
      notes: 'Live Instagram Graph API v20.0 connected. Retention curve is null (not provided by Graph API).',
    },
  };

  const mediaResp = await fetch(
    `https://graph.facebook.com/v20.0/${encodeURIComponent(ig.id)}/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count&limit=15&access_token=${encodeURIComponent(accessToken)}`
  );
  const mediaJson = (await mediaResp.json()) as {
    data?: Array<{
      id: string;
      caption?: string;
      media_type?: string;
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

  const items: ContentItem[] = [];
  const commentsList: AudienceComment[] = [];

  for (const m of mediaJson.data ?? []) {
    let reach: number | null = null;
    let saves: number | null = null;
    let shares: number | null = null;
    let views: number | null = null;

    try {
      const insResp = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(m.id)}/insights?metric=reach,saved,shares,views&access_token=${encodeURIComponent(accessToken)}`
      );
      if (insResp.ok) {
        const insJson = (await insResp.json()) as {
          data?: Array<{ name: string; values?: Array<{ value?: number }> }>;
        };
        for (const metric of insJson.data ?? []) {
          const val = metric.values?.[0]?.value ?? null;
          if (metric.name === 'reach') reach = val;
          if (metric.name === 'saved') saves = val;
          if (metric.name === 'shares') shares = val;
          if (metric.name === 'views') views = val;
        }
      }
    } catch {
      // Insights metric unavailable for certain legacy media
    }

    const caption = m.caption || '';
    const title = caption.split('\n')[0]?.slice(0, 80) || `Instagram ${m.media_type || 'Post'}`;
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

    items.push({
      id: `live_ig_${m.id}`,
      platform: 'instagram',
      platformContentId: m.id,
      accountId: account.id,
      crossPlatformGroupId: null,
      title,
      caption,
      description: caption,
      contentType: m.media_type === 'CAROUSEL_ALBUM' ? 'Carousel' : 'Reels',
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
      watchTime: null,
      averageWatchDuration: null,
      retentionRate: null,
      completionRate: null,
      followerChange: null,
      engagementRate: er.rate,
      engagementFormula: er.formula,
      hashtags: caption.match(/#[\w]+/g) ?? [],
      mentions: [],
      analyzed: false,
      analysisVersion: null,
      analysis: {
        parentPillar: pillar,
        contentPillar: pillar,
        topic: title,
        format: m.media_type === 'CAROUSEL_ALBUM' ? 'Carousel' : 'Reels',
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
          context: 'Fetched live from Instagram Graph API v20.0',
          explanation: caption.slice(0, 140) || 'Run Gemini Analysis in Content Detail for deep breakdown.',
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
        aiVerdict: 'Live first-party Instagram Graph API record. Click "Re-analyze" for Gemini diagnostics.',
        whatToRepeat: ['Monitor reach-based ER and saves'],
        whatToImprove: ['Run Gemini single-video analysis for hook diagnostics'],
        analysisVersion: 'live-metadata-v1',
        model: 'instagram-graph-api-v20',
        analyzedAt: now.toISOString(),
      },
    });
  }

  for (const item of items.slice(0, 3)) {
    try {
      const cResp = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(item.platformContentId)}/comments?fields=id,text,username,timestamp,like_count&limit=10&access_token=${encodeURIComponent(accessToken)}`
      );
      if (!cResp.ok) continue;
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
        commentsList.push({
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
  }

  return {
    account,
    items,
    comments: commentsList,
    message: `Fetched ${items.length} real media posts and ${commentsList.length} comments from Instagram (${handle}).`,
  };
}
