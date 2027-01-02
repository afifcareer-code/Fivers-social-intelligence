import type { Platform } from '../types/uripTani';
import { isDatabaseConfigured, query } from './db';
import { decryptPayload, encryptPayload } from './oauthHelpers';
import { validateVideoUrl } from './r2Storage';

export interface NotificationSettings {
  telegramBotTokenConfigured: boolean;
  telegramChatId: string;
  webhookUrl: string;
  notifyOnPublish: boolean;
  notifyOnFail: boolean;
}

interface SettingsRow {
  workspace_id: string;
  telegram_bot_token: string | null;
  telegram_chat_id: string | null;
  webhook_url: string | null;
  notify_on_publish: boolean;
  notify_on_fail: boolean;
}

interface DecryptedNotificationConfig {
  telegramBotToken: string | null;
  telegramChatId: string | null;
  webhookUrl: string | null;
  notifyOnPublish: boolean;
  notifyOnFail: boolean;
}

async function loadRawNotificationConfig(
  workspaceId: string
): Promise<DecryptedNotificationConfig> {
  if (!isDatabaseConfigured()) {
    return {
      telegramBotToken: null,
      telegramChatId: null,
      webhookUrl: null,
      notifyOnPublish: true,
      notifyOnFail: true,
    };
  }
  const [row] = await query<SettingsRow>(
    `SELECT * FROM workspace_settings WHERE workspace_id = $1`,
    [workspaceId]
  );
  if (!row) {
    return {
      telegramBotToken: null,
      telegramChatId: null,
      webhookUrl: null,
      notifyOnPublish: true,
      notifyOnFail: true,
    };
  }
  const decryptedToken = row.telegram_bot_token
    ? decryptPayload<{ token: string }>(row.telegram_bot_token)?.token ?? null
    : null;
  return {
    telegramBotToken: decryptedToken,
    telegramChatId: row.telegram_chat_id?.trim() || null,
    webhookUrl: row.webhook_url?.trim() || null,
    notifyOnPublish: row.notify_on_publish ?? true,
    notifyOnFail: row.notify_on_fail ?? true,
  };
}

export async function getNotificationSettings(
  workspaceId: string
): Promise<NotificationSettings> {
  const cfg = await loadRawNotificationConfig(workspaceId);
  return {
    telegramBotTokenConfigured: Boolean(cfg.telegramBotToken),
    telegramChatId: cfg.telegramChatId ?? '',
    webhookUrl: cfg.webhookUrl ?? '',
    notifyOnPublish: cfg.notifyOnPublish,
    notifyOnFail: cfg.notifyOnFail,
  };
}

export async function saveNotificationSettings(
  workspaceId: string,
  input: {
    telegramBotToken?: string | null; // undefined = keep existing, '' = clear
    telegramChatId?: string;
    webhookUrl?: string;
    notifyOnPublish?: boolean;
    notifyOnFail?: boolean;
  }
): Promise<NotificationSettings> {
  if (!isDatabaseConfigured()) {
    throw new Error('Database belum terhubung di server.');
  }

  const webhookTrimmed = (input.webhookUrl ?? '').trim();
  if (webhookTrimmed) {
    const check = validateVideoUrl(webhookTrimmed);
    if (!check.ok) {
      throw new Error(`Webhook URL tidak valid: ${check.error}`);
    }
  }

  const existing = await loadRawNotificationConfig(workspaceId);
  let nextTokenEncrypted: string | null = null;
  if (input.telegramBotToken === undefined) {
    nextTokenEncrypted = existing.telegramBotToken
      ? encryptPayload({ token: existing.telegramBotToken })
      : null;
  } else if (input.telegramBotToken && input.telegramBotToken.trim()) {
    nextTokenEncrypted = encryptPayload({ token: input.telegramBotToken.trim() });
  } else {
    nextTokenEncrypted = null;
  }

  const nextChatId =
    input.telegramChatId !== undefined
      ? input.telegramChatId.trim() || null
      : existing.telegramChatId;
  const nextWebhook =
    input.webhookUrl !== undefined ? webhookTrimmed || null : existing.webhookUrl;
  const nextOnPublish = input.notifyOnPublish ?? existing.notifyOnPublish;
  const nextOnFail = input.notifyOnFail ?? existing.notifyOnFail;

  await query(
    `INSERT INTO workspace_settings
      (workspace_id, telegram_bot_token, telegram_chat_id, webhook_url, notify_on_publish, notify_on_fail, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, now())
     ON CONFLICT (workspace_id) DO UPDATE
       SET telegram_bot_token = EXCLUDED.telegram_bot_token,
           telegram_chat_id = EXCLUDED.telegram_chat_id,
           webhook_url = EXCLUDED.webhook_url,
           notify_on_publish = EXCLUDED.notify_on_publish,
           notify_on_fail = EXCLUDED.notify_on_fail,
           updated_at = now()`,
    [
      workspaceId,
      nextTokenEncrypted,
      nextChatId,
      nextWebhook,
      nextOnPublish,
      nextOnFail,
    ]
  );

  return getNotificationSettings(workspaceId);
}

async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const resp = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          disable_web_page_preview: false,
        }),
      }
    );
    if (!resp.ok) {
      const body = await resp.text().catch(() => '');
      return { ok: false, error: `Telegram error (${resp.status}): ${body.slice(0, 120)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Telegram request failed' };
  }
}

async function sendWebhookEvent(
  webhookUrl: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; error?: string }> {
  const check = validateVideoUrl(webhookUrl);
  if (!check.ok) return { ok: false, error: check.error };
  try {
    const resp = await fetch(check.normalized, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      return { ok: false, error: `Webhook error (${resp.status})` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Webhook request failed' };
  }
}

/** Sends a test notification to verify Telegram Bot and/or Webhook configuration. */
export async function sendTestNotification(
  workspaceId: string
): Promise<{ sent: string[]; errors: string[] }> {
  const cfg = await loadRawNotificationConfig(workspaceId);
  const sent: string[] = [];
  const errors: string[] = [];

  const text =
    '✅ Tes Notifikasi — Fivers Social Media Analytics\n\nKoneksi notifikasi otomatis Anda berhasil! Anda akan menerima laporan saat konten terjadwal berhasil diterbitkan atau mengalami kendala.';

  if (cfg.telegramBotToken && cfg.telegramChatId) {
    const res = await sendTelegramMessage(cfg.telegramBotToken, cfg.telegramChatId, text);
    if (res.ok) sent.push('Telegram');
    else errors.push(res.error || 'Telegram gagal');
  }

  if (cfg.webhookUrl) {
    const res = await sendWebhookEvent(cfg.webhookUrl, {
      event: 'test',
      app: 'Fivers Social Media Analytics',
      message: text,
      timestamp: new Date().toISOString(),
    });
    if (res.ok) sent.push('Webhook');
    else errors.push(res.error || 'Webhook gagal');
  }

  if (sent.length === 0 && errors.length === 0) {
    errors.push('Belum ada Telegram Bot atau Webhook URL yang diisi.');
  }

  return { sent, errors };
}

/** Fires non-blocking Telegram/Webhook notifications after a scheduled publish completes. */
export async function notifyPublishOutcome(params: {
  workspaceId: string;
  platform: Platform;
  title: string;
  ok: boolean;
  publishedUrl?: string | null;
  errorMessage?: string | null;
}): Promise<void> {
  try {
    const cfg = await loadRawNotificationConfig(params.workspaceId);
    if (params.ok && !cfg.notifyOnPublish) return;
    if (!params.ok && !cfg.notifyOnFail) return;

    const platformName =
      params.platform.charAt(0).toUpperCase() + params.platform.slice(1);
    const text = params.ok
      ? `✅ Konten Terbit di ${platformName}\n\nJudul: ${params.title}${params.publishedUrl ? `\nLink: ${params.publishedUrl}` : ''}`
      : `⚠️ Gagal Terbit di ${platformName}\n\nJudul: ${params.title}\nAlasan: ${params.errorMessage || 'Kesalahan tidak diketahui'}`;

    const tasks: Promise<unknown>[] = [];
    if (cfg.telegramBotToken && cfg.telegramChatId) {
      tasks.push(sendTelegramMessage(cfg.telegramBotToken, cfg.telegramChatId, text));
    }
    if (cfg.webhookUrl) {
      tasks.push(
        sendWebhookEvent(cfg.webhookUrl, {
          event: params.ok ? 'publish_succeeded' : 'publish_failed',
          platform: params.platform,
          title: params.title,
          publishedUrl: params.publishedUrl ?? null,
          errorMessage: params.errorMessage ?? null,
          timestamp: new Date().toISOString(),
        })
      );
    }
    if (tasks.length > 0) {
      await Promise.allSettled(tasks);
    }
  } catch (err) {
    console.error('[notificationService] Failed to send publish alert:', err);
  }
}
