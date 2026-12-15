import 'dotenv/config';
import dns from 'node:dns';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { getConnector } from './src/connectors/index.ts';
import {
  analyzeContentWithGemini,
  askUripTaniAnalyst,
  generateContentStrategy,
  probeGeminiLive,
  type AnalystContextPayload,
} from './src/server/geminiService.ts';
import {
  fetchInstagramLiveSnapshot,
  fetchTikTokLiveSnapshot,
  fetchYouTubeLiveSnapshot,
} from './src/server/liveConnectors.ts';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  getAppUrl,
  getOAuthCallbackUri,
  isAllowedRequestOrigin,
  readSession,
  removePlatformToken,
  renderOAuthCallbackHtml,
  savePlatformToken,
} from './src/server/oauthHelpers.ts';
import {
  buildOAuthAuthorizeUrl,
  exchangeOAuthCode,
  getOAuthConfigStatuses,
} from './src/server/oauthRegistry.ts';
import type {
  AudienceComment,
  ContentItem,
  LiveDiagnosticsReport,
  LivePlatformDiagnostic,
  Platform,
  SocialAccount,
  SyncLogEntry,
} from './src/types/uripTani.ts';

dns.setDefaultResultOrder('ipv4first');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT']) || 3000;

const BASE_SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/api/oauth',
};

const EXPECTED_HANDLES: Record<Platform, string> = {
  tiktok: '@urip.tani',
  instagram: '@urip.tani',
  youtube: 'UripTani.Brebes',
};

// Lightweight per-IP sliding window rate limiter for AI endpoints
const rateBucket = new Map<string, number[]>();
function checkRateLimit(ip: string, limit = 25, windowMs = 60_000): boolean {
  const now = Date.now();
  const timestamps = (rateBucket.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (timestamps.length >= limit) {
    rateBucket.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBucket.set(ip, timestamps);
  return true;
}

function buildDiagnosticsReport(
  sessionId: string | undefined,
  geminiProbe?: {
    configured: boolean;
    reachable: boolean;
    latencyMs: number;
    error: string | null;
  }
): LiveDiagnosticsReport {
  const appUrl = getAppUrl();
  const oauthConfigs = getOAuthConfigStatuses(appUrl);
  const session = readSession(sessionId);
  const geminiKey = process.env['GEMINI_API_KEY']?.trim();
  const geminiConfigured = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY');

  const platforms: LivePlatformDiagnostic[] = (['tiktok', 'instagram', 'youtube'] as Platform[]).map(
    (platform) => {
      const cfg = oauthConfigs.find((c) => c.platform === platform)!;
      const tokenBundle = session?.tokens?.[platform];
      const connector = getConnector(platform);
      const envConfigured = cfg.configured;
      const oauthConnected = Boolean(tokenBundle?.accessToken);

      let state: LivePlatformDiagnostic['state'] = 'missing_env';
      if (tokenBundle?.lastError) {
        state = 'sync_error';
      } else if (oauthConnected && tokenBundle?.connectedHandle) {
        state = 'ready_synced';
      } else if (oauthConnected) {
        state = 'connected_pending_sync';
      } else if (envConfigured) {
        state = 'needs_oauth';
      }

      return {
        platform,
        expectedHandle: EXPECTED_HANDLES[platform],
        envConfigured,
        missingEnvVars: envConfigured ? [] : cfg.requiredEnvVars,
        oauthConnected,
        connectedHandle: tokenBundle?.connectedHandle ?? null,
        callbackUrl: getOAuthCallbackUri(platform),
        state,
        lastError: tokenBundle?.lastError ?? null,
        apiLimitations: connector.getCapabilities().notes,
      };
    }
  );

  return {
    checkedAt: new Date().toISOString(),
    geminiConfigured: geminiProbe ? geminiProbe.configured : geminiConfigured,
    geminiReachable: geminiProbe ? geminiProbe.reachable : null,
    geminiLatencyMs: geminiProbe ? geminiProbe.latencyMs : null,
    geminiError: geminiProbe
      ? geminiProbe.error
      : geminiConfigured
        ? null
        : 'GEMINI_API_KEY is not configured in Settings > Secrets.',
    platforms,
  };
}

async function startServer() {
  const app = express();
  // Trust Nginx reverse proxy so Secure cookies emit cleanly
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'uriptani-social-intelligence' });
  });

  app.get('/api/oauth/status', (req, res) => {
    const appUrl = getAppUrl();
    const session = readSession(req.cookies?.[SESSION_COOKIE_NAME] as string | undefined);
    const platforms = getOAuthConfigStatuses(appUrl).map((p) => ({
      ...p,
      connected: Boolean(session?.tokens?.[p.platform]?.accessToken),
      connectedHandle: session?.tokens?.[p.platform]?.connectedHandle ?? null,
      callbackUrl: getOAuthCallbackUri(p.platform),
    }));
    res.json({ platforms });
  });

  app.get('/api/oauth/:platform/start', (req, res) => {
    const platform = req.params.platform as Platform;
    if (!['instagram', 'tiktok', 'youtube'].includes(platform)) {
      res.status(400).json({ error: 'Unsupported platform' });
      return;
    }

    const { state, nonce } = createOAuthState(platform);
    const result = buildOAuthAuthorizeUrl(platform, state);
    if ('error' in result) {
      res.json({
        configured: false,
        error: result.error,
        missingEnvVars: result.missingEnvVars,
        callbackUrl: getOAuthCallbackUri(platform),
        modeHint:
          'Configure server environment variables in Settings > Secrets to enable live OAuth, or switch to Data Demo.',
      });
      return;
    }

    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    res.json({ configured: true, authUrl: result.url, state });
  });

  app.post('/api/oauth/youtube/google-token', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }

    const accessToken =
      typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';
    if (!accessToken || accessToken.length > 4096) {
      res.status(400).json({ error: 'Missing or invalid Google access token.' });
      return;
    }

    try {
      const infoRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
      );
      if (!infoRes.ok) {
        res.status(401).json({
          error: 'Google access token could not be verified. Please sign in again.',
        });
        return;
      }

      const info = (await infoRes.json()) as {
        scope?: string;
        expires_in?: string | number;
      };
      const scopes = String(info.scope ?? '');
      if (!scopes.includes('youtube')) {
        res.status(400).json({
          error:
            'Google Sign-In succeeded, but YouTube read permission was not granted. Please allow YouTube access on the consent popup.',
        });
        return;
      }

      const expiresInSec = Number(info.expires_in ?? 3600);
      const existingSid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
      const sessionId = savePlatformToken(existingSid, {
        platform: 'youtube',
        accessToken,
        expiresAt: Number.isFinite(expiresInSec) ? Date.now() + expiresInSec * 1000 : undefined,
        connectedAt: new Date().toISOString(),
        lastError: null,
      });

      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_SESSION_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.json({ ok: true, platform: 'youtube' });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Unable to verify Google Sign-In YouTube token.',
      });
    }
  });

  app.get(['/api/oauth/:platform/callback', '/api/oauth/:platform/callback/'], async (req, res) => {
    const platform = req.params.platform as Platform;
    if (!['instagram', 'tiktok', 'youtube'].includes(platform)) {
      res.status(400).type('html').send(renderOAuthCallbackHtml(false, 'youtube', 'Unsupported platform'));
      return;
    }

    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    if (error || !code || !consumeOAuthState(platform, state, stateNonce)) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, platform, error || 'Invalid or expired OAuth state'));
      return;
    }

    try {
      const tokens = await exchangeOAuthCode(platform, code);
      const existingSid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
      const sessionId = savePlatformToken(existingSid, {
        platform,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: tokens.expiresAt,
        connectedAt: new Date().toISOString(),
        lastError: null,
      });

      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_SESSION_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true, platform));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'OAuth token exchange failed';
      // Avoid 502/503/504 so reverse proxy never intercepts Set-Cookie headers
      res.status(500).type('html').send(renderOAuthCallbackHtml(false, platform, msg));
    }
  });

  app.post('/api/oauth/:platform/disconnect', (req, res) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (sid && !isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const platform = req.params.platform as Platform;
    if (!['instagram', 'tiktok', 'youtube'].includes(platform)) {
      res.status(400).json({ error: 'Unsupported platform' });
      return;
    }
    removePlatformToken(sid, platform);
    res.json({ ok: true, platform });
  });

  app.get('/api/live/diagnostics', (req, res) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    res.json(buildDiagnosticsReport(sid));
  });

  app.post('/api/live/health-check', async (req, res) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (sid && req.headers.origin && !isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const geminiProbe = await probeGeminiLive();
    res.json(buildDiagnosticsReport(sid, geminiProbe));
  });

  app.post('/api/live/sync', async (req, res) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (sid && req.headers.origin && !isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }

    const session = readSession(sid);
    if (!session) {
      res.json({
        accounts: [],
        items: [],
        comments: [],
        logs: [],
        diagnostics: buildDiagnosticsReport(sid),
      });
      return;
    }

    const requestedPlatforms: Platform[] = Array.isArray(req.body?.platforms)
      ? (req.body.platforms as Platform[]).filter((p) =>
          ['tiktok', 'instagram', 'youtube'].includes(p)
        )
      : (['tiktok', 'instagram', 'youtube'] as Platform[]);

    const accounts: SocialAccount[] = [];
    const items: ContentItem[] = [];
    const comments: AudienceComment[] = [];
    const logs: SyncLogEntry[] = [];

    for (const platform of requestedPlatforms) {
      const bundle = session.tokens[platform];
      if (!bundle?.accessToken) continue;

      try {
        const result =
          platform === 'youtube'
            ? await fetchYouTubeLiveSnapshot(bundle.accessToken)
            : platform === 'tiktok'
              ? await fetchTikTokLiveSnapshot(bundle.accessToken)
              : await fetchInstagramLiveSnapshot(bundle.accessToken);

        bundle.connectedHandle = result.account.handle;
        bundle.displayName = result.account.displayName;
        bundle.lastError = null;

        accounts.push(result.account);
        items.push(...result.items);
        comments.push(...result.comments);
        logs.push({
          id: `live_sync_${platform}_${Date.now()}`,
          platform,
          status: 'synced',
          itemsSynced: result.items.length,
          message: result.message,
          syncedAt: result.account.lastSyncAt,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : `Failed to fetch ${platform} live data`;
        bundle.lastError = msg;
        logs.push({
          id: `live_err_${platform}_${Date.now()}`,
          platform,
          status: 'error',
          itemsSynced: 0,
          message: msg,
          syncedAt: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        });
      }
    }

    res.json({
      accounts,
      items,
      comments,
      logs,
      diagnostics: buildDiagnosticsReport(sid),
    });
  });

  // Demo snapshot sync endpoint (strictly isolated from live mode)
  app.post('/api/sync', async (req, res) => {
    try {
      const requestedPlatforms = Array.isArray(req.body?.platforms)
        ? (req.body.platforms as Platform[])
        : (['tiktok', 'instagram', 'youtube'] as Platform[]);

      const now = new Date();
      const formatter = new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Jakarta',
      });
      const syncedAt = `${formatter.format(now).replace(',', '')} WIB`;
      const next = new Date(now.getTime() + 6 * 60 * 60 * 1000);
      const nextSyncAt = `${formatter.format(next).replace(',', '')} WIB`;

      const oauthStatuses = getOAuthConfigStatuses(getAppUrl());

      const results = await Promise.all(
        requestedPlatforms
          .filter((p): p is Platform => ['tiktok', 'instagram', 'youtube'].includes(p))
          .map(async (platform) => {
            const connector = getConnector(platform);
            const oauthInfo = oauthStatuses.find((s) => s.platform === platform);
            const capabilities = connector.getCapabilities();
            return {
              platform,
              status: 'synced' as const,
              mode: 'demo' as const,
              syncedAt,
              nextSyncAt,
              capabilities,
              message: oauthInfo?.configured
                ? `Refreshed ${platform} demo snapshot (OAuth ready in Data Live)`
                : `Refreshed ${platform} demo snapshot via modular connector`,
            };
          })
      );

      res.json({ syncedAt, nextSyncAt, results });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Sync failed unexpectedly',
      });
    }
  });

  app.post('/api/ai/analyst', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Rate limit reached. Please wait a moment before sending another analyst query.',
      });
      return;
    }

    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const context = req.body?.context as AnalystContextPayload | undefined;
    const history = Array.isArray(req.body?.history)
      ? (req.body.history as Array<{ role: 'user' | 'assistant'; body: string }>)
      : undefined;

    if (!question || question.length > 1500) {
      res.status(400).json({
        error: 'Please enter a valid question (1 to 1,500 characters).',
      });
      return;
    }
    if (!context || typeof context.totalPublished !== 'number') {
      res.status(400).json({ error: 'Missing grounded analytics context.' });
      return;
    }

    try {
      const result = await askUripTaniAnalyst({ question, context, history });
      res.json({
        answer: result.answer,
        model: result.model,
        evidenceCount: context.totalPublished,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gemini Analyst request failed.';
      const status = msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/ai/strategy', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Rate limit reached. Please wait before regenerating your strategy.',
      });
      return;
    }

    const context = req.body?.context as AnalystContextPayload | undefined;
    const focusGoal =
      typeof req.body?.focusGoal === 'string' ? req.body.focusGoal.trim().slice(0, 300) : undefined;

    if (!context || typeof context.totalPublished !== 'number') {
      res.status(400).json({ error: 'Missing grounded analytics context.' });
      return;
    }

    try {
      const result = await generateContentStrategy({ context, focusGoal });
      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Strategy generation failed.';
      const status = msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/ai/analyze-content', async (req, res) => {
    const item = req.body?.item as ContentItem | undefined;
    const targetVersion =
      typeof req.body?.targetVersion === 'string' ? req.body.targetVersion : 'v1.2';

    if (!item || !item.id || !item.title) {
      res.status(400).json({ error: 'Invalid content item payload.' });
      return;
    }

    try {
      const result = await analyzeContentWithGemini({ item, targetVersion });
      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Content analysis failed.';
      const status = msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  // Vite middleware in development, static dist in production
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`UripTani Social Intelligence running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
