import { randomUUID } from 'node:crypto';
import type {
  CreateScheduledPostInput,
  PostPrivacy,
  ScheduledPost,
  ScheduledPostStatus,
  ScheduledPostTarget,
  TargetPublishStatus,
} from '../types/scheduler';
import type { Platform } from '../types/uripTani';
import { isDatabaseConfigured, query } from './db';

interface PostRow {
  id: string;
  workspace_id: string;
  title: string;
  video_url: string;
  video_key: string | null;
  video_mime_type: string;
  video_size_bytes: string | number | null;
  master_caption: string;
  master_hashtags: string[] | string;
  status: ScheduledPostStatus;
  scheduled_at: string | Date;
  created_at: string | Date;
}

interface TargetRow {
  id: string;
  post_id: string;
  platform: Platform;
  custom_title: string;
  custom_caption: string;
  custom_hashtags: string[] | string;
  privacy: PostPrivacy;
  scheduled_at: string | Date;
  status: TargetPublishStatus;
  published_url: string | null;
  platform_post_id: string | null;
  error_message: string | null;
  retry_count: number;
  published_at: string | Date | null;
}

function toIso(val: string | Date | null): string | null {
  if (!val) return null;
  return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
}

function parseTags(raw: string[] | string | null | undefined): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function mapTarget(row: TargetRow): ScheduledPostTarget {
  return {
    id: row.id,
    postId: row.post_id,
    platform: row.platform,
    customTitle: row.custom_title,
    customCaption: row.custom_caption,
    customHashtags: parseTags(row.custom_hashtags),
    privacy: row.privacy,
    scheduledAt: toIso(row.scheduled_at) ?? new Date().toISOString(),
    status: row.status,
    publishedUrl: row.published_url,
    platformPostId: row.platform_post_id,
    errorMessage: row.error_message,
    retryCount: Number(row.retry_count ?? 0),
    publishedAt: toIso(row.published_at),
  };
}

function mapPost(row: PostRow, targets: ScheduledPostTarget[]): ScheduledPost {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    title: row.title,
    videoUrl: row.video_url,
    videoKey: row.video_key,
    videoMimeType: row.video_mime_type,
    videoSizeBytes:
      row.video_size_bytes !== null && row.video_size_bytes !== undefined
        ? Number(row.video_size_bytes)
        : null,
    masterCaption: row.master_caption,
    masterHashtags: parseTags(row.master_hashtags),
    status: row.status,
    scheduledAt: toIso(row.scheduled_at) ?? new Date().toISOString(),
    createdAt: toIso(row.created_at) ?? new Date().toISOString(),
    targets,
  };
}

export function deriveAggregatePostStatus(
  targets: Pick<ScheduledPostTarget, 'status'>[]
): ScheduledPostStatus {
  if (targets.length === 0) return 'draft';
  if (targets.some((t) => t.status === 'publishing')) return 'publishing';
  if (targets.every((t) => t.status === 'published')) return 'published';
  if (targets.every((t) => t.status === 'failed')) return 'failed';
  if (targets.some((t) => t.status === 'published')) return 'partial';
  return 'scheduled';
}

export async function listScheduledPosts(workspaceId: string): Promise<ScheduledPost[]> {
  if (!isDatabaseConfigured()) return [];
  const posts = await query<PostRow>(
    `SELECT * FROM scheduled_posts WHERE workspace_id = $1 ORDER BY scheduled_at DESC LIMIT 100`,
    [workspaceId]
  );
  if (posts.length === 0) return [];
  const ids = posts.map((p) => p.id);
  const targets = await query<TargetRow>(
    `SELECT * FROM scheduled_post_targets WHERE post_id = ANY($1::uuid[]) ORDER BY scheduled_at ASC`,
    [ids]
  );
  const byPost = new Map<string, ScheduledPostTarget[]>();
  for (const row of targets) {
    const arr = byPost.get(row.post_id) ?? [];
    arr.push(mapTarget(row));
    byPost.set(row.post_id, arr);
  }
  return posts.map((p) => mapPost(p, byPost.get(p.id) ?? []));
}

export async function getScheduledPostById(
  workspaceId: string,
  postId: string
): Promise<ScheduledPost | null> {
  if (!isDatabaseConfigured()) return null;
  const rows = await query<PostRow>(
    `SELECT * FROM scheduled_posts WHERE id = $1 AND workspace_id = $2`,
    [postId, workspaceId]
  );
  if (rows.length === 0) return null;
  const targets = await query<TargetRow>(
    `SELECT * FROM scheduled_post_targets WHERE post_id = $1 ORDER BY scheduled_at ASC`,
    [postId]
  );
  return mapPost(rows[0], targets.map(mapTarget));
}

export async function createScheduledPost(
  workspaceId: string,
  input: CreateScheduledPostInput
): Promise<ScheduledPost> {
  const postId = randomUUID();
  const postStatus: ScheduledPostStatus =
    input.targets.length > 0 ? 'scheduled' : 'draft';

  await query(
    `INSERT INTO scheduled_posts
      (id, workspace_id, title, video_url, video_key, video_mime_type, video_size_bytes, master_caption, master_hashtags, status, scheduled_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)`,
    [
      postId,
      workspaceId,
      input.title.trim(),
      input.videoUrl.trim(),
      input.videoKey ?? null,
      input.videoMimeType ?? 'video/mp4',
      input.videoSizeBytes ?? null,
      input.masterCaption,
      JSON.stringify(input.masterHashtags),
      postStatus,
      input.scheduledAt,
    ]
  );

  const createdTargets: ScheduledPostTarget[] = [];
  for (const t of input.targets) {
    const targetId = randomUUID();
    const targetScheduledAt = t.scheduledAt || input.scheduledAt;
    const customTitle = (t.customTitle ?? input.title).trim();
    const customCaption = t.customCaption ?? input.masterCaption;
    const customHashtags = t.customHashtags ?? input.masterHashtags;
    const privacy: PostPrivacy = t.privacy ?? 'public';

    await query(
      `INSERT INTO scheduled_post_targets
        (id, post_id, platform, custom_title, custom_caption, custom_hashtags, privacy, scheduled_at, status)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, 'scheduled')`,
      [
        targetId,
        postId,
        t.platform,
        customTitle,
        customCaption,
        JSON.stringify(customHashtags),
        privacy,
        targetScheduledAt,
      ]
    );

    createdTargets.push({
      id: targetId,
      postId,
      platform: t.platform,
      customTitle,
      customCaption,
      customHashtags,
      privacy,
      scheduledAt: targetScheduledAt,
      status: 'scheduled',
      publishedUrl: null,
      platformPostId: null,
      errorMessage: null,
      retryCount: 0,
      publishedAt: null,
    });
  }

  return {
    id: postId,
    workspaceId,
    title: input.title.trim(),
    videoUrl: input.videoUrl.trim(),
    videoKey: input.videoKey ?? null,
    videoMimeType: input.videoMimeType ?? 'video/mp4',
    videoSizeBytes: input.videoSizeBytes ?? null,
    masterCaption: input.masterCaption,
    masterHashtags: input.masterHashtags,
    status: postStatus,
    scheduledAt: input.scheduledAt,
    createdAt: new Date().toISOString(),
    targets: createdTargets,
  };
}

export async function deleteScheduledPost(
  workspaceId: string,
  postId: string
): Promise<boolean> {
  if (!isDatabaseConfigured()) return false;
  const rows = await query<{ id: string }>(
    `DELETE FROM scheduled_posts WHERE id = $1 AND workspace_id = $2 RETURNING id`,
    [postId, workspaceId]
  );
  return rows.length > 0;
}

export interface DuePublishTarget {
  workspaceId: string;
  post: ScheduledPost;
  target: ScheduledPostTarget;
}

export async function listDuePublishTargets(
  now: Date = new Date()
): Promise<DuePublishTarget[]> {
  if (!isDatabaseConfigured()) return [];
  const targetRows = await query<TargetRow & { workspace_id: string }>(
    `SELECT t.*, p.workspace_id
       FROM scheduled_post_targets t
       JOIN scheduled_posts p ON p.id = t.post_id
      WHERE (t.status = 'scheduled' OR (t.status = 'failed' AND t.retry_count < 3))
        AND t.scheduled_at <= $1
      ORDER BY t.scheduled_at ASC
      LIMIT 25`,
    [now.toISOString()]
  );
  if (targetRows.length === 0) return [];

  const postIds = Array.from(new Set(targetRows.map((r) => r.post_id)));
  const postRows = await query<PostRow>(
    `SELECT * FROM scheduled_posts WHERE id = ANY($1::uuid[])`,
    [postIds]
  );
  const postMap = new Map(postRows.map((p) => [p.id, p]));

  const out: DuePublishTarget[] = [];
  for (const row of targetRows) {
    const pRow = postMap.get(row.post_id);
    if (!pRow) continue;
    const target = mapTarget(row);
    out.push({
      workspaceId: row.workspace_id,
      post: mapPost(pRow, [target]),
      target,
    });
  }
  return out;
}

export async function updateTargetPublishOutcome(params: {
  targetId: string;
  postId: string;
  status: TargetPublishStatus;
  publishedUrl?: string | null;
  platformPostId?: string | null;
  errorMessage?: string | null;
  incrementRetry?: boolean;
}): Promise<void> {
  if (!isDatabaseConfigured()) return;
  await query(
    `UPDATE scheduled_post_targets
        SET status = $2,
            published_url = COALESCE($3, published_url),
            platform_post_id = COALESCE($4, platform_post_id),
            error_message = $5,
            retry_count = CASE WHEN $6 THEN retry_count + 1 ELSE retry_count END,
            published_at = CASE WHEN $2 = 'published' THEN now() ELSE published_at END
      WHERE id = $1`,
    [
      params.targetId,
      params.status,
      params.publishedUrl ?? null,
      params.platformPostId ?? null,
      params.errorMessage ?? null,
      Boolean(params.incrementRetry),
    ]
  );

  const siblings = await query<{ status: TargetPublishStatus }>(
    `SELECT status FROM scheduled_post_targets WHERE post_id = $1`,
    [params.postId]
  );
  const aggregate = deriveAggregatePostStatus(siblings);
  await query(`UPDATE scheduled_posts SET status = $2 WHERE id = $1`, [
    params.postId,
    aggregate,
  ]);
}
