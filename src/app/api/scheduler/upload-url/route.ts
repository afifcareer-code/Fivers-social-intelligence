import { NextResponse, type NextRequest } from 'next/server';
import { readSession, rejectSignedOut } from '@/src/server/liveSession';
import {
  createR2VideoUploadUrl,
  getMissingR2EnvVars,
  isR2Configured,
} from '@/src/server/r2Storage';

export async function GET(req: NextRequest) {
  const session = readSession(req);
  const denied = rejectSignedOut(session);
  if (denied) return denied;

  return NextResponse.json({
    configured: isR2Configured(),
    missingEnvVars: getMissingR2EnvVars(),
  });
}

export async function POST(req: NextRequest) {
  const session = readSession(req);
  const denied = rejectSignedOut(session);
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      filename?: string;
      contentType?: string;
      sizeBytes?: number;
    };

    if (!body.filename) {
      return NextResponse.json({ error: 'Nama file video wajib diisi.' }, { status: 400 });
    }

    const result = await createR2VideoUploadUrl({
      workspaceId: session?.workspaceId ?? 'local',
      filename: body.filename,
      contentType: body.contentType || 'video/mp4',
      sizeBytes: body.sizeBytes,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal membuat URL upload R2.' },
      { status: 400 }
    );
  }
}
