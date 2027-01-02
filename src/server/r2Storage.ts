import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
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

export function isR2DevPublicUrl(url?: string | null): boolean {
  const target = (url || process.env['R2_PUBLIC_URL'] || '').trim().toLowerCase();
  if (!target) return false;
  try {
    return new URL(target).hostname.endsWith('.r2.dev');
  } catch {
    return target.includes('.r2.dev');
  }
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  ) {
    return true;
  }
  // IPv6 private/link-local
  if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:')) {
    return true;
  }
  // IPv4 private / loopback / link-local / metadata ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Validates that a video URL is a safe public HTTPS URL (prevents SSRF against
 * localhost, private RFC1918 networks, or cloud metadata endpoints).
 */
export function validateVideoUrl(
  rawUrl: string
):
  | { ok: true; normalized: string; error?: undefined }
  | { ok: false; error: string; normalized?: undefined } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'URL video tidak boleh kosong.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Format URL video tidak valid.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'URL video wajib menggunakan HTTPS.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URL video tidak boleh mengandung kredensial.' };
  }
  if (isPrivateOrBlockedHost(parsed.hostname)) {
    return { ok: false, error: 'Host URL video tidak diizinkan (alamat internal/privat).' };
  }
  return { ok: true, normalized: parsed.toString() };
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

/**
 * Deletes an uploaded video object from Cloudflare R2 when a scheduled post is deleted.
 * Fails silently with a server log so DB cleanup is never blocked by transient R2 errors.
 */
export async function deleteR2Object(key: string | null | undefined): Promise<void> {
  if (!key?.trim() || !isR2Configured()) return;
  try {
    const client = getR2Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: process.env['R2_BUCKET_NAME']!.trim(),
        Key: key.trim(),
      })
    );
  } catch (err) {
    console.error('[r2Storage] Failed to delete R2 object:', key, err);
  }
}
