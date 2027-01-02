import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';

export const R2_REQUIRED_ENV_VARS = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET_NAME',
  'R2_PUBLIC_URL',
] as const;

export function getMissingR2EnvVars(): string[] {
  return R2_REQUIRED_ENV_VARS.filter((k) => !process.env[k]?.trim());
}

export function isR2Configured(): boolean {
  return getMissingR2EnvVars().length === 0;
}

const ALLOWED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-m4v',
]);

const MAX_VIDEO_BYTES = 500 * 1024 * 1024; // 500 MB generous limit on Cloudflare R2

function getR2Client(): S3Client {
  const accountId = process.env['R2_ACCOUNT_ID']!.trim();
  return new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env['R2_ACCESS_KEY_ID']!.trim(),
      secretAccessKey: process.env['R2_SECRET_ACCESS_KEY']!.trim(),
    },
  });
}

function sanitizeExt(filename: string, contentType: string): string {
  const match = filename.toLowerCase().match(/\.(mp4|mov|webm|m4v)$/);
  if (match) return match[1];
  if (contentType === 'video/quicktime') return 'mov';
  if (contentType === 'video/webm') return 'webm';
  return 'mp4';
}

export async function createR2VideoUploadUrl(params: {
  workspaceId: string;
  filename: string;
  contentType: string;
  sizeBytes?: number;
}): Promise<{
  uploadUrl: string;
  publicUrl: string;
  key: string;
  expiresInSeconds: number;
}> {
  if (!isR2Configured()) {
    throw new Error(
      `Cloudflare R2 belum dikonfigurasi (${getMissingR2EnvVars().join(', ')}).`
    );
  }

  const contentType = params.contentType.trim().toLowerCase() || 'video/mp4';
  if (!ALLOWED_VIDEO_TYPES.has(contentType)) {
    throw new Error('Format video harus MP4, MOV, atau WebM.');
  }
  if (params.sizeBytes !== undefined && params.sizeBytes > MAX_VIDEO_BYTES) {
    throw new Error('Ukuran video maksimal 500 MB.');
  }

  const ext = sanitizeExt(params.filename, contentType);
  const safeWorkspace = params.workspaceId.replace(/[^a-zA-Z0-9_-]/g, '') || 'default';
  const datePrefix = new Date().toISOString().slice(0, 10);
  const key = `videos/${safeWorkspace}/${datePrefix}/${randomUUID()}.${ext}`;

  const bucket = process.env['R2_BUCKET_NAME']!.trim();
  const publicBase = process.env['R2_PUBLIC_URL']!.trim().replace(/\/+$/, '');
  const expiresInSeconds = 900; // 15 minutes

  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: expiresInSeconds,
  });

  return {
    uploadUrl,
    publicUrl: `${publicBase}/${key}`,
    key,
    expiresInSeconds,
  };
}
