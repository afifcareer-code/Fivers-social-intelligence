# Fivers Social Intelligence (UripTani)

Cross-platform social media analytics and content intelligence workspace across **TikTok**, **Instagram**, **Threads**, and **YouTube** with dual isolated modes (**Data Demo** and **Data Live**).

## Local Development

```bash
npm install
npm run dev
```

Before pushing or deploying, run:

```bash
npm run check
```

(`npm run check` runs TypeScript check, unit tests, and the Next.js production build.)

## Deploy to Vercel (same flow as Fivers-Labs)

1. Push directly to `main` on GitHub (`afifcareer-code/Fivers-social-intelligence`).
2. Import the repository in Vercel (region is preconfigured to `sin1` in `vercel.json`).
3. Set Environment Variables in **Project Settings → Environment Variables** (see `.env.example`):
   - `APP_URL`: your production URL (e.g. `https://your-app.vercel.app`)
   - `TOKEN_ENCRYPTION_KEY` (**required**): strong random secret for encrypting OAuth session cookies. Without it every platform login is refused in production
   - Optional OAuth credentials per platform:
     - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` (YouTube Data + Analytics API, and app sign-in). Register both redirect URIs: `/api/oauth/youtube/callback` and `/api/oauth/google/callback`
     - `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET` & `INSTAGRAM_LOGIN_CONFIG_ID` (Instagram API with Unified login; Meta app ID and secret, plus a Facebook Login for Business configuration)
     - `THREADS_APP_ID` & `THREADS_APP_SECRET` (Threads API; separate values inside the same Meta app)
     - `TIKTOK_CLIENT_KEY` & `TIKTOK_CLIENT_SECRET` (TikTok Display API v2)
   - Optional: `YOUTUBE_API_KEY` (reads public YouTube comments)
   - Optional: `META_GRAPH_VERSION` (defaults to `v25.0`)
   - `DATABASE_URL` (Neon Postgres): connect a Neon database to the project under **Storage** and Vercel fills it in. Tables are created on first use. With a database everyone signs in with Google and sees only their own accounts. It stores content, comments, encrypted platform tokens, and daily history, and lets `/api/cron/sync` refresh every account hourly (schedule in `vercel.json`). Without it there is no sign-in and data stays in the browser
   - Optional AI (when enabled): `GEMINI_API_KEY` & `GEMINI_MODEL` (defaults to `gemini-2.5-flash`)
4. Trigger **Deploy / Redeploy**.

## GitHub Workflow

Same as `Fivers-Labs`:
- Single default branch: `main`
- No GitHub Actions workflows required
- Run `npm run check` locally, then commit and push straight to `origin/main` so Vercel auto-deploys.
