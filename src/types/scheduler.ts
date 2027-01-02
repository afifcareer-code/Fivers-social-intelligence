import type { Platform } from './uripTani';

export type PostPrivacy = 'public' | 'unlisted' | 'private';

export type TargetPublishStatus =
  | 'scheduled'
  | 'publishing'
  | 'published'
  | 'failed';

export type ScheduledPostStatus =
  | 'draft'
  | 'scheduled'
  | 'publishing'
  | 'published'
  | 'partial'
  | 'failed';

export interface ScheduledPostTarget {
  id: string;
  postId: string;
  platform: Platform;
  customTitle: string;
  customCaption: string;
  customHashtags: string[];
  privacy: PostPrivacy;
  scheduledAt: string; // ISO UTC
  status: TargetPublishStatus;
  publishedUrl: string | null;
  platformPostId: string | null;
  errorMessage: string | null;
  retryCount: number;
  publishedAt: string | null;
}

export interface ScheduledPost {
  id: string;
  workspaceId: string;
  title: string;
  videoUrl: string;
  videoKey: string | null;
  videoMimeType: string;
  videoSizeBytes: number | null;
  masterCaption: string;
  masterHashtags: string[];
  status: ScheduledPostStatus;
  scheduledAt: string; // ISO UTC
  createdAt: string;
  targets: ScheduledPostTarget[];
}

export interface CreateScheduledTargetInput {
  platform: Platform;
  customTitle?: string;
  customCaption?: string;
  customHashtags?: string[];
  privacy?: PostPrivacy;
  scheduledAt?: string; // ISO UTC, defaults to post.scheduledAt
}

export interface CreateScheduledPostInput {
  title: string;
  videoUrl: string;
  videoKey?: string | null;
  videoMimeType?: string;
  videoSizeBytes?: number | null;
  masterCaption: string;
  masterHashtags: string[];
  scheduledAt: string; // ISO UTC
  targets: CreateScheduledTargetInput[];
}

export interface UpdateScheduledPostInput {
  title?: string;
  masterCaption?: string;
  masterHashtags?: string[];
  scheduledAt?: string; // ISO UTC
  targets?: CreateScheduledTargetInput[];
}
