import { NextResponse, type NextRequest } from 'next/server';
import { isDatabaseConfigured } from '@/src/server/db';
import { readSession, rejectSignedOut } from '@/src/server/liveSession';
import {
  getNotificationSettings,
  saveNotificationSettings,
  sendTestNotification,
} from '@/src/server/notificationService';

export async function GET(req: NextRequest) {
  const session = readSession(req);
  const denied = rejectSignedOut(session);
  if (denied) return denied;

  if (!isDatabaseConfigured() || !session?.workspaceId) {
    return NextResponse.json({
      settings: {
        telegramBotTokenConfigured: false,
        telegramChatId: '',
        webhookUrl: '',
        notifyOnPublish: true,
        notifyOnFail: true,
      },
      databaseConfigured: false,
    });
  }

  const settings = await getNotificationSettings(session.workspaceId);
  return NextResponse.json({ settings, databaseConfigured: true });
}

export async function PUT(req: NextRequest) {
  const session = readSession(req);
  const denied = rejectSignedOut(session);
  if (denied) return denied;

  if (!isDatabaseConfigured() || !session?.workspaceId) {
    return NextResponse.json({ error: 'Database belum terhubung di server.' }, { status: 503 });
  }

  try {
    const body = (await req.json()) as {
      telegramBotToken?: string | null;
      telegramChatId?: string;
      webhookUrl?: string;
      notifyOnPublish?: boolean;
      notifyOnFail?: boolean;
    };
    const settings = await saveNotificationSettings(session.workspaceId, body);
    return NextResponse.json({ settings });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan notifikasi.' },
      { status: 400 }
    );
  }
}

/** Sends a test notification to the configured Telegram Bot and/or Webhook URL. */
export async function POST(req: NextRequest) {
  const session = readSession(req);
  const denied = rejectSignedOut(session);
  if (denied) return denied;

  if (!isDatabaseConfigured() || !session?.workspaceId) {
    return NextResponse.json({ error: 'Database belum terhubung di server.' }, { status: 503 });
  }

  const result = await sendTestNotification(session.workspaceId);
  if (result.sent.length === 0) {
    return NextResponse.json(
      { error: result.errors.join(' · ') || 'Gagal mengirim notifikasi tes.' },
      { status: 400 }
    );
  }
  return NextResponse.json(result);
}
