import { BookOpen, Check, Copy, KeyRound, LogIn } from 'lucide-react';
import { useState } from 'react';
import type { LiveDiagnosticsReport, Platform } from '../types/uripTani';
import type { Lang } from '../utils/i18n';

interface ApiConnectionGuideProps {
  lang?: Lang;
  diagnostics: LiveDiagnosticsReport | null;
  connectingGoogleYouTube: boolean;
  youtubeConnected: boolean;
  onConnectYouTubeWithGoogle: () => void;
}

interface PlatformGuideSpec {
  platform: Platform;
  title: string;
  handle: string;
  portalName: string;
  envVars: string[];
  scopes: string[];
  steps: Record<Lang, string[]>;
  dataNotes: Record<Lang, string>;
}

const PLATFORM_GUIDES: PlatformGuideSpec[] = [
  {
    platform: 'youtube',
    title: 'YouTube Data API v3',
    handle: 'UripTani.Brebes',
    portalName: 'Google Cloud Console',
    envVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    scopes: [
      'https://www.googleapis.com/auth/youtube.readonly',
      'https://www.googleapis.com/auth/yt-analytics.readonly',
    ],
    steps: {
      id: [
        'Di Google Cloud Console, aktifkan "YouTube Data API v3" dan "YouTube Analytics API".',
        'Buat OAuth Client ID (Web application), lalu tempel Callback URL di samping ke Authorized redirect URIs.',
        'Ubah publishing status menjadi "In production". Selama masih "Testing", login putus setiap 7 hari.',
        'Isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di Vercel, Redeploy, lalu klik Hubungkan YouTube.',
        'Alternatif: tombol "Masuk dengan Google (YouTube)" hanya bertahan sekitar 1 jam dan butuh domain ini di Firebase Authorized domains.',
      ],
      en: [
        'In Google Cloud Console, enable "YouTube Data API v3" and "YouTube Analytics API".',
        'Create an OAuth Client ID (Web application) and paste the Callback URL into Authorized redirect URIs.',
        'Set publishing status to "In production". While in "Testing", tokens expire every 7 days.',
        'Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Vercel, Redeploy, then click Connect YouTube.',
        'Alternative: "Sign in with Google (YouTube)" lasts ~1 hour and requires this domain in Firebase Authorized domains.',
      ],
    },
    dataNotes: {
      id: 'Mengambil subscriber channel, judul video, tayangan, suka, jumlah komentar, dan daftar komentar terbaru. Metrik simpanan tidak dibuka oleh API YouTube.',
      en: 'Returns channel subscribers, video titles, views, likes, comment counts, and live comment threads. Saves metric stays N/A (not exposed by YouTube API).',
    },
  },
  {
    platform: 'tiktok',
    title: 'TikTok Display API v2',
    handle: '@urip.tani',
    portalName: 'TikTok for Developers',
    envVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
    scopes: ['user.info.basic', 'user.info.stats', 'video.list'],
    steps: {
      id: [
        'Buat aplikasi di developers.tiktok.com, lalu buat Sandbox di dalamnya. Sandbox tidak perlu menunggu review.',
        'Di Sandbox, tambahkan produk Login Kit dan scope: user.info.basic, user.info.stats, video.list.',
        'Tempel Callback URL di samping ke Login Kit > Redirect URI, lalu tambahkan @urip.tani sebagai Target user.',
        'Isi TIKTOK_CLIENT_KEY dan TIKTOK_CLIENT_SECRET (yang dari Sandbox) di Vercel, Redeploy, lalu klik Hubungkan TikTok.',
      ],
      en: [
        'Create an app at developers.tiktok.com and set up a Sandbox inside it (no review wait needed).',
        'In Sandbox, add Login Kit and scopes: user.info.basic, user.info.stats, video.list.',
        'Paste the Callback URL into Login Kit > Redirect URI, then add your account as a Target user.',
        'Set TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET in Vercel, Redeploy, then click Connect TikTok.',
      ],
    },
    dataNotes: {
      id: 'Mengambil jumlah pengikut, daftar video, tayangan, suka, jumlah komentar, dan bagikan. Jangkauan unik, simpanan, dan isi teks komentar tidak dibuka Display API.',
      en: 'Returns profile follower count, video list, views, likes, comments count, and shares. Unique reach, saves, and comment text threads are unavailable via Display API.',
    },
  },
  {
    platform: 'instagram',
    title: 'Instagram Graph API',
    handle: '@urip.tani',
    portalName: 'Meta App Dashboard',
    envVars: ['INSTAGRAM_APP_ID', 'INSTAGRAM_APP_SECRET', 'INSTAGRAM_LOGIN_CONFIG_ID'],
    scopes: [
      'instagram_basic',
      'instagram_manage_insights',
      'instagram_manage_comments',
    ],
    steps: {
      id: [
        'Pastikan akun adalah Professional (Creator atau Business) dan ada di portofolio bisnis Meta. Facebook Page tidak diperlukan.',
        'Di developers.facebook.com, buat aplikasi Instagram, hubungkan ke portofolio bisnis, lalu buat Configuration di Facebook Login for Business: token system user tanpa kedaluwarsa, aset Instagram accounts.',
        'Tempel Callback URL di samping ke Facebook Login for Business > Settings > Valid OAuth Redirect URIs.',
        'Isi INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET (di App settings > Basic), dan INSTAGRAM_LOGIN_CONFIG_ID di Vercel, Redeploy, lalu klik Hubungkan Instagram.',
      ],
      en: [
        'Make sure the Instagram account is Professional (Creator or Business) in your Meta Business Portfolio.',
        'In developers.facebook.com, create an Instagram app and a Facebook Login for Business configuration with Instagram account assets.',
        'Paste the Callback URL into Facebook Login for Business > Settings > Valid OAuth Redirect URIs.',
        'Set INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET, and INSTAGRAM_LOGIN_CONFIG_ID in Vercel, Redeploy, then click Connect Instagram.',
      ],
    },
    dataNotes: {
      id: 'Mengambil pengikut, insight Reels/media (jangkauan, tayangan, suka, komentar, simpanan, bagikan), dan komentar media.',
      en: 'Returns followers, Reels/media insights (reach, views, likes, comments, saves, shares), and media comments. Retention curve stays N/A.',
    },
  },
  {
    platform: 'threads',
    title: 'Threads API',
    handle: '@urip.tani',
    portalName: 'Meta App Dashboard',
    envVars: ['THREADS_APP_ID', 'THREADS_APP_SECRET'],
    scopes: ['threads_basic', 'threads_manage_insights', 'threads_read_replies'],
    steps: {
      id: [
        'Di aplikasi Meta yang sama dengan Instagram, buka use case "Access the Threads API" dan tambahkan izin threads_manage_insights serta threads_read_replies.',
        'Di Settings use case itu, tempel Callback URL di samping ke Redirect Callback URLs.',
        'Di App roles > Roles, tambahkan akun Threads sebagai Threads Tester, lalu terima undangannya di Threads: Settings > Account > Website permissions.',
        'Isi THREADS_APP_ID dan THREADS_APP_SECRET (nilai khusus Threads, berbeda dari milik Instagram) di Vercel, Redeploy, lalu klik Hubungkan Threads.',
      ],
      en: [
        'In the same Meta app, open the "Access the Threads API" use case and add threads_manage_insights and threads_read_replies permissions.',
        'In the use case Settings, paste the Callback URL into Redirect Callback URLs.',
        'In App roles > Roles, add your account as a Threads Tester and accept the invite in Threads app settings.',
        'Set THREADS_APP_ID and THREADS_APP_SECRET in Vercel, Redeploy, then click Connect Threads.',
      ],
    },
    dataNotes: {
      id: 'Mengambil pengikut, postingan, tayangan, suka, balasan, dan bagikan (repost/quote), beserta teks balasan. Jangkauan unik dan simpanan tidak disediakan.',
      en: 'Returns followers, posts, views, likes, replies, and shares (including reposts and quotes), plus reply text. Reach, saves, and retention are not provided.',
    },
  },
];

export function ApiConnectionGuide({
  lang = 'id',
  diagnostics,
  connectingGoogleYouTube,
  youtubeConnected,
  onConnectYouTubeWithGoogle,
}: ApiConnectionGuideProps) {
  const isId = lang === 'id';
  const [activeTab, setActiveTab] = useState<Platform>('youtube');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedGuide =
    PLATFORM_GUIDES.find((g) => g.platform === activeTab) ?? PLATFORM_GUIDES[0];
  const diag = diagnostics?.platforms.find((p) => p.platform === activeTab);
  const youtubeConfigured = diagnostics?.platforms.find(
    (p) => p.platform === 'youtube'
  )?.envConfigured;
  const originFallback =
    typeof window !== 'undefined' ? window.location.origin : '';
  const callbackUrl =
    diag?.callbackUrl ?? `${originFallback}/api/oauth/${activeTab}/callback`;

  function handleCopy(key: string, value: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    }
  }

  return (
    <section
      aria-label={isId ? 'Panduan koneksi API' : 'API connection guidance'}
      className="studio-card p-5 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-bold font-display text-slate-900">
              {isId
                ? 'Panduan Koneksi API & Login Google'
                : 'API Connection Guide & Google Sign-In'}
            </h2>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            {isId ? (
              <>
                Untuk menghubungkan data asli: isi dulu{' '}
                <span className="font-mono-num text-slate-700">TOKEN_ENCRYPTION_KEY</span>{' '}
                (teks acak panjang), lalu kredensial tiap platform di{' '}
                <span className="font-semibold text-emerald-700">
                  Vercel &gt; Settings &gt; Environment Variables
                </span>
                , dan Redeploy.
              </>
            ) : (
              <>
                To connect live accounts: set{' '}
                <span className="font-mono-num text-slate-700">TOKEN_ENCRYPTION_KEY</span>{' '}
                first, add each platform&apos;s credentials in{' '}
                <span className="font-semibold text-emerald-700">
                  Vercel &gt; Settings &gt; Environment Variables
                </span>
                , then Redeploy.
              </>
            )}
          </p>
        </div>

        {!youtubeConfigured && (
          <button
            type="button"
            disabled={connectingGoogleYouTube || youtubeConnected}
            onClick={onConnectYouTubeWithGoogle}
            className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-xl hover:bg-emerald-700 disabled:opacity-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5 text-amber-300" />
            <span>
              {youtubeConnected
                ? isId
                  ? 'YouTube Terhubung via Google'
                  : 'YouTube Connected via Google'
                : connectingGoogleYouTube
                  ? isId
                    ? 'Menghubungkan Google...'
                    : 'Authorizing Google...'
                  : isId
                    ? 'Masuk dengan Google (YouTube)'
                    : 'Sign in with Google (YouTube)'}
            </span>
          </button>
        )}
      </div>

      {/* Platform Guide Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
        {PLATFORM_GUIDES.map((guide) => {
          const isSelected = activeTab === guide.platform;
          return (
            <button
              key={guide.platform}
              type="button"
              onClick={() => setActiveTab(guide.platform)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-colors ${
                isSelected
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {guide.title}
            </button>
          );
        })}
      </div>

      {/* Selected Platform Steps & Secrets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
        <div className="lg:col-span-7 space-y-3">
          <div className="font-semibold text-slate-900">
            {isId ? 'Langkah Setup' : 'Setup Steps'} — {selectedGuide.portalName}
          </div>
          <ol className="space-y-2 text-slate-600 list-decimal list-inside leading-relaxed">
            {selectedGuide.steps[lang].map((step, idx) => (
              <li key={idx} className="text-slate-700">
                {step}
              </li>
            ))}
          </ol>
          <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200/70 rounded-xl p-3">
            <span className="font-semibold text-slate-900">
              {isId ? 'Cakupan Data API:' : 'API Data Scope:'}
            </span>{' '}
            {selectedGuide.dataNotes[lang]}
          </p>
        </div>

        <div className="lg:col-span-5 space-y-3 bg-slate-50 border border-slate-200/70 rounded-xl p-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                <span>Redirect / Callback URL</span>
              </span>
              <button
                type="button"
                onClick={() => handleCopy('cb', callbackUrl)}
                className="px-2 py-1 text-[11px] font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-100 inline-flex items-center gap-1 text-slate-700"
              >
                {copiedKey === 'cb' ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span>{isId ? 'Disalin' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>{isId ? 'Salin URL' : 'Copy URL'}</span>
                  </>
                )}
              </button>
            </div>
            <div className="p-2.5 bg-white border border-slate-200 rounded-lg font-mono-num text-[11px] text-slate-800 break-all">
              {callbackUrl}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-semibold text-slate-900">
              Environment Variables (Vercel)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selectedGuide.envVars.map((envVar) => (
                <button
                  key={envVar}
                  type="button"
                  onClick={() => handleCopy(envVar, envVar)}
                  className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg font-mono-num text-[11px] text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1"
                >
                  <span>{envVar}</span>
                  {copiedKey === envVar ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3 text-slate-400" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-semibold text-slate-900">
              {isId ? 'Izin (Scopes) OAuth' : 'Required OAuth Scopes'}
            </div>
            <div className="text-[11px] font-mono-num text-slate-500 break-all">
              {selectedGuide.scopes.join(', ')}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
