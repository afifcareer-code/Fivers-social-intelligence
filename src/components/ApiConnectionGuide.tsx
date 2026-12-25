import { BookOpen, Check, Copy, KeyRound, LogIn } from 'lucide-react';
import { useState } from 'react';
import type { LiveDiagnosticsReport, Platform } from '../types/uripTani';

interface ApiConnectionGuideProps {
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
  steps: string[];
  dataNotes: string;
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
    steps: [
      'Di Google Cloud Console, aktifkan "YouTube Data API v3" dan "YouTube Analytics API".',
      'Buat OAuth Client ID (Web application), lalu tempel Callback URL di samping ke Authorized redirect URIs.',
      'Ubah publishing status menjadi "In production". Selama masih "Testing", login putus setiap 7 hari.',
      'Isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di Vercel, Redeploy, lalu klik Connect YouTube.',
      'Alternatif: tombol "Sign in with Google (YouTube)" hanya bertahan sekitar 1 jam dan butuh domain ini di Firebase Authorized domains.',
    ],
    dataNotes:
      'Returns channel subscribers, video titles, views, likes, comment counts, and live comment threads. Saves metric stays N/A (not exposed by YouTube API).',
  },
  {
    platform: 'tiktok',
    title: 'TikTok Display API v2',
    handle: '@urip.tani',
    portalName: 'TikTok for Developers',
    envVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
    scopes: ['user.info.basic', 'user.info.stats', 'video.list'],
    steps: [
      'Buat aplikasi di developers.tiktok.com, lalu buat Sandbox di dalamnya. Sandbox tidak perlu menunggu review.',
      'Di Sandbox, tambahkan produk Login Kit dan scope: user.info.basic, user.info.stats, video.list.',
      'Tempel Callback URL di samping ke Login Kit > Redirect URI, lalu tambahkan @urip.tani sebagai Target user.',
      'Isi TIKTOK_CLIENT_KEY dan TIKTOK_CLIENT_SECRET (yang dari Sandbox) di Vercel, Redeploy, lalu klik Connect TikTok.',
    ],
    dataNotes:
      'Returns profile follower count, video list, views, likes, comments count, and shares. Unique reach, saves, and comment text threads are unavailable via Display API.',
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
    steps: [
      'Pastikan @urip.tani adalah akun Professional (Creator atau Business) dan ada di portofolio bisnis Meta. Facebook Page tidak diperlukan.',
      'Di developers.facebook.com, buat aplikasi Instagram, hubungkan ke portofolio bisnis, lalu buat Configuration di Facebook Login for Business: token system user tanpa kedaluwarsa, aset Instagram accounts.',
      'Tempel Callback URL di samping ke Facebook Login for Business > Settings > Valid OAuth Redirect URIs.',
      'Isi INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET (App ID dan App secret di App settings > Basic), dan INSTAGRAM_LOGIN_CONFIG_ID di Vercel, Redeploy, lalu klik Connect Instagram.',
    ],
    dataNotes:
      'Returns followers, Reels/media insights (reach, views, likes, comments, saves, shares), and media comments. Retention curve stays N/A.',
  },
  {
    platform: 'threads',
    title: 'Threads API',
    handle: '@urip.tani',
    portalName: 'Meta App Dashboard',
    envVars: ['THREADS_APP_ID', 'THREADS_APP_SECRET'],
    scopes: ['threads_basic', 'threads_manage_insights', 'threads_read_replies'],
    steps: [
      'Di aplikasi Meta yang sama dengan Instagram, buka use case "Access the Threads API" dan tambahkan izin threads_manage_insights serta threads_read_replies.',
      'Di Settings use case itu, tempel Callback URL di samping ke Redirect Callback URLs.',
      'Di App roles > Roles, tambahkan @urip.tani sebagai Threads Tester, lalu terima undangannya di Threads: Settings > Account > Website permissions.',
      'Isi THREADS_APP_ID dan THREADS_APP_SECRET (nilai khusus Threads, berbeda dari milik Instagram) di Vercel, Redeploy, lalu klik Connect Threads.',
    ],
    dataNotes:
      'Returns followers, posts, views, likes, replies, and shares (including reposts and quotes), plus reply text. Reach, saves, and retention are not provided.',
  },
];

export function ApiConnectionGuide({
  diagnostics,
  connectingGoogleYouTube,
  youtubeConnected,
  onConnectYouTubeWithGoogle,
}: ApiConnectionGuideProps) {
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
      aria-label="API connection guidance"
      className="bg-white border border-[#0F2419]/12 rounded-xl p-5 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#2D6A4F]" />
            <h2 className="text-base font-bold font-display text-[#0F2419]">
              Panduan Koneksi API &amp; Google Sign-In
            </h2>
          </div>
          <p className="text-xs text-[#4A5D52] leading-relaxed">
            Untuk menghubungkan data asli ke mode <span className="font-semibold text-[#0F2419]">Data Live</span>: isi dulu <span className="font-mono-num">TOKEN_ENCRYPTION_KEY</span> (teks acak panjang), lalu kredensial tiap platform di <span className="font-semibold text-[#2D6A4F]">Vercel &gt; Settings &gt; Environment Variables</span>, dan Redeploy.
          </p>
        </div>

        {!youtubeConfigured && (
          <button
            type="button"
            disabled={connectingGoogleYouTube || youtubeConnected}
            onClick={onConnectYouTubeWithGoogle}
            className="px-4 py-2 bg-[#0F2419] text-white text-xs font-semibold rounded-lg hover:bg-[#2D6A4F] disabled:opacity-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5 text-[#F4A522]" />
            <span>
              {youtubeConnected
                ? 'YouTube Connected via Google'
                : connectingGoogleYouTube
                  ? 'Authorizing Google...'
                  : 'Sign in with Google (YouTube)'}
            </span>
          </button>
        )}
      </div>

      {/* Platform Guide Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#0F2419]/10 pb-3">
        {PLATFORM_GUIDES.map((guide) => {
          const isSelected = activeTab === guide.platform;
          return (
            <button
              key={guide.platform}
              type="button"
              onClick={() => setActiveTab(guide.platform)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                isSelected
                  ? 'bg-[#2D6A4F] text-white'
                  : 'bg-[#FAF7F2] text-[#0F2419] border border-[#0F2419]/12 hover:bg-[#EDE5D8]'
              }`}
            >
              {guide.title} ({guide.handle})
            </button>
          );
        })}
      </div>

      {/* Selected Platform Steps & Secrets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
        <div className="lg:col-span-7 space-y-3">
          <div className="font-semibold text-[#0F2419]">
            Langkah Setup — {selectedGuide.portalName}
          </div>
          <ol className="space-y-2 text-[#4A5D52] list-decimal list-inside leading-relaxed">
            {selectedGuide.steps.map((step, idx) => (
              <li key={idx} className="text-[#0F2419]/90">
                {step}
              </li>
            ))}
          </ol>
          <p className="text-[11px] text-[#4A5D52] bg-[#FAF7F2] border border-[#0F2419]/10 rounded-lg p-3">
            <span className="font-semibold text-[#0F2419]">Cakupan Data API:</span>{' '}
            {selectedGuide.dataNotes}
          </p>
        </div>

        <div className="lg:col-span-5 space-y-3 bg-[#FAF7F2] border border-[#0F2419]/10 rounded-lg p-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#0F2419] inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#8B5E3C]" />
                <span>Redirect / Callback URL</span>
              </span>
              <button
                type="button"
                onClick={() => handleCopy('cb', callbackUrl)}
                className="px-2 py-1 text-[11px] font-medium bg-white border border-[#0F2419]/15 rounded hover:bg-[#EDE5D8] inline-flex items-center gap-1"
              >
                {copiedKey === 'cb' ? (
                  <>
                    <Check className="w-3 h-3 text-[#2D6A4F]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy URL</span>
                  </>
                )}
              </button>
            </div>
            <div className="p-2 bg-white border border-[#0F2419]/10 rounded font-mono-num text-[11px] text-[#0F2419] break-all">
              {callbackUrl}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-semibold text-[#0F2419]">
              Environment Variables (Vercel)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selectedGuide.envVars.map((envVar) => (
                <button
                  key={envVar}
                  type="button"
                  onClick={() => handleCopy(envVar, envVar)}
                  className="px-2.5 py-1 bg-white border border-[#0F2419]/15 rounded font-mono-num text-[11px] text-[#0F2419] hover:bg-[#EDE5D8] inline-flex items-center gap-1"
                >
                  <span>{envVar}</span>
                  {copiedKey === envVar ? (
                    <Check className="w-3 h-3 text-[#2D6A4F]" />
                  ) : (
                    <Copy className="w-3 h-3 text-[#4A5D52]" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-semibold text-[#0F2419]">Required OAuth Scopes</div>
            <div className="text-[11px] font-mono-num text-[#4A5D52] break-all">
              {selectedGuide.scopes.join(', ')}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
