import type { ScheduledPost, ScheduledPostTarget } from '../types/scheduler';
import type { PlatformTokenBundle } from './oauthHelpers';
import { ensureFreshPlatformToken, META_GRAPH_VERSION } from './oauthRegistry';
import { validateVideoUrl } from './r2Storage';

const MAX_YOUTUBE_UPLOAD_BYTES = 256 * 1024 * 1024; // 256 MB streaming cap

export interface PublishOutcome {
  ok: boolean;
  publishedUrl: string | null;
  platformPostId: string | null;
  errorMessage: string | null;
  updatedBundle: PlatformTokenBundle;
}

function buildCaptionText(target: ScheduledPostTarget): string {
  const base = target.customCaption.trim();
  const tags = target.customHashtags
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t.startsWith('#') ? t : `#${t}`));
  if (tags.length === 0) return base;
  const missingTags = tags.filter((tag) => !base.toLowerCase().includes(tag.toLowerCase()));
  if (missingTags.length === 0) return base;
  return base ? `${base}\n\n${missingTags.join(' ')}` : missingTags.join(' ');
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function publishInstagramReels(
  post: ScheduledPost,
  target: ScheduledPostTarget,
  token: string
): Promise<{ platformPostId: string; publishedUrl: string | null }> {
  // 1. Resolve IG Business/Creator User ID
  const meResp = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/me/accounts?fields=instagram_business_account&access_token=${encodeURIComponent(token)}`
  );
  const meData = (await meResp.json()) as {
    data?: Array<{ instagram_business_account?: { id?: string } }>;
    error?: { message?: string };
  };
  let igUserId = meData.data?.find((d) => d.instagram_business_account?.id)
    ?.instagram_business_account?.id;

  if (!igUserId) {
    // Fallback for direct IG user token
    const directResp = await fetch(
      `https://graph.instagram.com/me?fields=id,username&access_token=${encodeURIComponent(token)}`
    );
    const directData = (await directResp.json()) as { id?: string; error?: { message?: string } };
    igUserId = directData.id;
    if (!igUserId) {
      throw new Error(
        meData.error?.message ||
          directData.error?.message ||
          'Akun Instagram Business/Creator tidak ditemukan.'
      );
    }
  }

  const caption = buildCaptionText(target);
  const createParams = new URLSearchParams({
    media_type: 'REELS',
    video_url: post.videoUrl,
    caption,
    share_to_feed: 'true',
    access_token: token,
  });

  const createResp = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${igUserId}/media`,
    { method: 'POST', body: createParams }
  );
  const createData = (await createResp.json()) as {
    id?: string;
    error?: { message?: string };
  };
  if (!createResp.ok || !createData.id) {
    throw new Error(
      createData.error?.message ||
        'Gagal membuat container Instagram Reels. Pastikan izin instagram_content_publish aktif dan URL video publik.'
    );
  }

  // 2. Poll container processing status (up to ~45s)
  for (let i = 0; i < 15; i++) {
    await sleep(3000);
    const statusResp = await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${createData.id}?fields=status_code,status&access_token=${encodeURIComponent(token)}`
    );
    const statusData = (await statusResp.json()) as {
      status_code?: string;
      status?: string;
    };
    if (statusData.status_code === 'FINISHED') break;
    if (statusData.status_code === 'ERROR' || statusData.status_code === 'EXPIRED') {
      throw new Error(
        `Instagram gagal memproses video (${statusData.status || statusData.status_code}).`
      );
    }
  }

  // 3. Publish container
  const pubResp = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${igUserId}/media_publish`,
    {
      method: 'POST',
      body: new URLSearchParams({
        creation_id: createData.id,
        access_token: token,
      }),
    }
  );
  const pubData = (await pubResp.json()) as { id?: string; error?: { message?: string } };
  if (!pubResp.ok || !pubData.id) {
    throw new Error(pubData.error?.message || 'Gagal menerbitkan Instagram Reels.');
  }

  // Fetch permalink if available
  let publishedUrl: string | null = null;
  try {
    const linkResp = await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${pubData.id}?fields=permalink&access_token=${encodeURIComponent(token)}`
    );
    const linkData = (await linkResp.json()) as { permalink?: string };
    publishedUrl = linkData.permalink ?? null;
  } catch {
    // Ignore permalink lookup failure
  }

  return { platformPostId: pubData.id, publishedUrl };
}

async function publishThreadsVideo(
  post: ScheduledPost,
  target: ScheduledPostTarget,
  token: string
): Promise<{ platformPostId: string; publishedUrl: string | null }> {
  const meResp = await fetch(
    `https://graph.threads.net/v1.0/me?fields=id,username&access_token=${encodeURIComponent(token)}`
  );
  const meData = (await meResp.json()) as {
    id?: string;
    error?: { message?: string };
  };
  if (!meResp.ok || !meData.id) {
    throw new Error(meData.error?.message || 'Akun Threads tidak ditemukan.');
  }

  const text = buildCaptionText(target).slice(0, 500);
  const createResp = await fetch(
    `https://graph.threads.net/v1.0/${meData.id}/threads`,
    {
      method: 'POST',
      body: new URLSearchParams({
        media_type: 'VIDEO',
        video_url: post.videoUrl,
        text,
        access_token: token,
      }),
    }
  );
  const createData = (await createResp.json()) as {
    id?: string;
    error?: { message?: string };
  };
  if (!createResp.ok || !createData.id) {
    throw new Error(
      createData.error?.message ||
        'Gagal membuat postingan Threads. Pastikan izin threads_content_publish aktif.'
    );
  }

  // Poll Threads video container status
  for (let i = 0; i < 15; i++) {
    await sleep(3000);
    const stResp = await fetch(
      `https://graph.threads.net/v1.0/${createData.id}?fields=status,error_message&access_token=${encodeURIComponent(token)}`
    );
    const stData = (await stResp.json()) as { status?: string; error_message?: string };
    if (stData.status === 'FINISHED') break;
    if (stData.status === 'ERROR' || stData.status === 'EXPIRED') {
      throw new Error(stData.error_message || `Threads gagal memproses video (${stData.status}).`);
    }
  }

  const pubResp = await fetch(
    `https://graph.threads.net/v1.0/${meData.id}/threads_publish`,
    {
      method: 'POST',
      body: new URLSearchParams({
        creation_id: createData.id,
        access_token: token,
      }),
    }
  );
  const pubData = (await pubResp.json()) as { id?: string; error?: { message?: string } };
  if (!pubResp.ok || !pubData.id) {
    throw new Error(pubData.error?.message || 'Gagal menerbitkan postingan Threads.');
  }

  let publishedUrl: string | null = null;
  try {
    const linkResp = await fetch(
      `https://graph.threads.net/v1.0/${pubData.id}?fields=permalink&access_token=${encodeURIComponent(token)}`
    );
    const linkData = (await linkResp.json()) as { permalink?: string };
    publishedUrl = linkData.permalink ?? null;
  } catch {
    // Ignore
  }

  return { platformPostId: pubData.id, publishedUrl };
}

async function publishYouTubeShort(
  post: ScheduledPost,
  target: ScheduledPostTarget,
  token: string
): Promise<{ platformPostId: string; publishedUrl: string }> {
  const videoResp = await fetch(post.videoUrl);
  if (!videoResp.ok || !videoResp.body) {
    throw new Error(`Tidak dapat mengunduh file video dari storage (${videoResp.status}).`);
  }

  const headerLen = Number(videoResp.headers.get('content-length') || '0');
  const contentLength =
    Number.isFinite(headerLen) && headerLen > 0
      ? headerLen
      : post.videoSizeBytes && post.videoSizeBytes > 0
        ? post.videoSizeBytes
        : 0;

  if (contentLength > MAX_YOUTUBE_UPLOAD_BYTES) {
    await videoResp.body.cancel().catch(() => {});
    throw new Error('Ukuran video melebihi batas streaming YouTube (256 MB).');
  }

  const mimeType = post.videoMimeType || videoResp.headers.get('content-type') || 'video/mp4';

  const baseTitle = (target.customTitle || post.title).trim();
  const titleWithShorts = baseTitle.toLowerCase().includes('#shorts')
    ? baseTitle.slice(0, 100)
    : `${baseTitle.slice(0, 92)} #Shorts`;

  const description = buildCaptionText(target);
  const tags = target.customHashtags
    .map((t) => t.replace(/^#/, '').trim())
    .filter(Boolean);

  const initHeaders: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json; charset=UTF-8',
    'X-Upload-Content-Type': mimeType,
  };
  if (contentLength > 0) {
    initHeaders['X-Upload-Content-Length'] = String(contentLength);
  }

  const initResp = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: initHeaders,
      body: JSON.stringify({
        snippet: {
          title: titleWithShorts,
          description,
          tags,
          categoryId: '22',
        },
        status: {
          privacyStatus: target.privacy,
          selfDeclaredMadeForKids: false,
        },
      }),
    }
  );

  if (!initResp.ok) {
    await videoResp.body.cancel().catch(() => {});
    const errText = await initResp.text();
    throw new Error(
      `YouTube menolak inisialisasi upload (${initResp.status}). Pastikan izin youtube.upload aktif. ${errText.slice(0, 160)}`
    );
  }

  const uploadLocation = initResp.headers.get('location');
  if (!uploadLocation) {
    await videoResp.body.cancel().catch(() => {});
    throw new Error('YouTube tidak mengembalikan URL resumable upload.');
  }

  const uploadHeaders: Record<string, string> = {
    'Content-Type': mimeType,
  };
  if (contentLength > 0) {
    uploadHeaders['Content-Length'] = String(contentLength);
  }

  // Stream the video directly from R2 to YouTube without loading the entire file into RAM.
  const uploadInit: RequestInit & { duplex?: 'half' } = {
    method: 'PUT',
    headers: uploadHeaders,
    body: videoResp.body,
    duplex: 'half',
  };
  const uploadResp = await fetch(uploadLocation, uploadInit);

  const uploadData = (await uploadResp.json()) as {
    id?: string;
    error?: { message?: string };
  };
  if (!uploadResp.ok || !uploadData.id) {
    throw new Error(
      uploadData.error?.message || `Upload video ke YouTube gagal (${uploadResp.status}).`
    );
  }

  return {
    platformPostId: uploadData.id,
    publishedUrl: `https://youtube.com/shorts/${uploadData.id}`,
  };
}

async function publishTikTokVideo(
  post: ScheduledPost,
  target: ScheduledPostTarget,
  token: string
): Promise<{ platformPostId: string; publishedUrl: string | null }> {
  // Default to TikTok Inbox/Draft endpoint (works without Public Direct Post audit);
  // set TIKTOK_DIRECT_POST=true after TikTok App Audit passes.
  const useDirectPost = process.env['TIKTOK_DIRECT_POST'] === 'true';
  const endpoint = useDirectPost
    ? 'https://open.tiktokapis.com/v2/post/publish/video/init/'
    : 'https://open.tiktokapis.com/v2/post/publish/inbox/video/init/';

  const privacyLevel =
    target.privacy === 'public'
      ? 'PUBLIC_TO_EVERYONE'
      : target.privacy === 'unlisted'
        ? 'MUTUAL_FOLLOW_FRIENDS'
        : 'SELF_ONLY';

  const body = useDirectPost
    ? {
        post_info: {
          title: buildCaptionText(target).slice(0, 2200),
          privacy_level: privacyLevel,
        },
        source_info: {
          source: 'PULL_FROM_URL',
          video_url: post.videoUrl,
        },
      }
    : {
        source_info: {
          source: 'PULL_FROM_URL',
          video_url: post.videoUrl,
        },
      };

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(body),
  });

  const data = (await resp.json()) as {
    data?: { publish_id?: string };
    error?: { code?: string; message?: string };
  };

  if (!resp.ok || (data.error?.code && data.error.code !== 'ok') || !data.data?.publish_id) {
    throw new Error(
      data.error?.message ||
        `TikTok Content Posting API gagal (${data.error?.code || resp.status}). Pastikan izin video.upload/video.publish aktif dan domain R2 sudah diverifikasi di TikTok Developer Portal.`
    );
  }

  return {
    platformPostId: data.data.publish_id,
    publishedUrl: null,
  };
}

export async function publishTargetToPlatform(
  post: ScheduledPost,
  target: ScheduledPostTarget,
  bundle: PlatformTokenBundle
): Promise<PublishOutcome> {
  const urlCheck = validateVideoUrl(post.videoUrl);
  if (!urlCheck.ok) {
    return {
      ok: false,
      publishedUrl: null,
      platformPostId: null,
      errorMessage: urlCheck.error,
      updatedBundle: bundle,
    };
  }

  let activeBundle = bundle;
  try {
    const refreshed = await ensureFreshPlatformToken(target.platform, bundle);
    activeBundle = refreshed.bundle;
    if (refreshed.expiredWithoutRefresh) {
      return {
        ok: false,
        publishedUrl: null,
        platformPostId: null,
        errorMessage: 'Token platform kedaluwarsa. Sambung ulang akun di Pengaturan.',
        updatedBundle: activeBundle,
      };
    }
  } catch (err) {
    return {
      ok: false,
      publishedUrl: null,
      platformPostId: null,
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Token platform kedaluwarsa. Sambung ulang akun di Pengaturan.',
      updatedBundle: activeBundle,
    };
  }

  const safePost: ScheduledPost = { ...post, videoUrl: urlCheck.normalized };

  try {
    let result: { platformPostId: string; publishedUrl: string | null };
    if (target.platform === 'instagram') {
      result = await publishInstagramReels(safePost, target, activeBundle.accessToken);
    } else if (target.platform === 'threads') {
      result = await publishThreadsVideo(safePost, target, activeBundle.accessToken);
    } else if (target.platform === 'youtube') {
      result = await publishYouTubeShort(safePost, target, activeBundle.accessToken);
    } else {
      result = await publishTikTokVideo(safePost, target, activeBundle.accessToken);
    }

    return {
      ok: true,
      publishedUrl: result.publishedUrl,
      platformPostId: result.platformPostId,
      errorMessage: null,
      updatedBundle: activeBundle,
    };
  } catch (err) {
    return {
      ok: false,
      publishedUrl: null,
      platformPostId: null,
      errorMessage:
        err instanceof Error ? err.message : `Gagal menerbitkan ke ${target.platform}.`,
      updatedBundle: activeBundle,
    };
  }
}

/** Runs async jobs with bounded parallelism so cron workers never time out sequentially. */
export async function runBoundedConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  const queue = [...items];
  const workers = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length > 0) {
      const next = queue.shift();
      if (next === undefined) break;
      await worker(next);
    }
  });
  await Promise.allSettled(workers);
}
