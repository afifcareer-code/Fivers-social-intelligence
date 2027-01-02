import {
  Bell,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  Upload,
  UserCircle2,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type {
  DataMode,
  LiveDiagnosticsReport,
  Platform,
  SocialAccount,
  SyncLogEntry,
} from '../types/uripTani';
import { platformLabel } from '../utils/formatters';
import type { Lang } from '../utils/i18n';
import { buildSampleStudioCsvTemplate } from '../utils/studioCsvImporter';
import { ApiConnectionGuide } from './ApiConnectionGuide';
import { LiveDiagnosticsPanel } from './LiveDiagnosticsPanel';

interface SocialAccountsViewProps {
  lang?: Lang;
  dataMode: DataMode;
  accounts: SocialAccount[];
  syncLogs: SyncLogEntry[];
  syncing: boolean;
  syncingPlatform?: Platform | null;
  diagnostics: LiveDiagnosticsReport | null;
  checkingHealth: boolean;
  connectingPlatform: Platform | null;
  connectingGoogleYouTube: boolean;
  oauthFeedback: string | null;
  lastSyncedLabel?: string;
  autoSyncEnabled?: boolean;
  onToggleAutoSync?: () => void;
  onSyncNow: () => void;
  onSyncPlatform?: (platform: Platform) => void;
  onImportStudioCsv?: (params: {
    platform: Platform;
    rawText: string;
    handle?: string;
    followers?: number;
  }) => void;
  onToggleDemoConnection?: (platform: Platform) => void;
  onRunHealthCheck: () => void;
  onConnectPlatform: (platform: Platform) => void;
  onConnectYouTubeWithGoogle: () => void;
  onDisconnectPlatform: (platform: Platform) => void;
  onChangeDataMode?: (mode: DataMode) => void;
}

export function SocialAccountsView({
  lang = 'id',
  accounts,
  syncLogs,
  syncing,
  syncingPlatform = null,
  diagnostics,
  checkingHealth,
  connectingPlatform,
  connectingGoogleYouTube,
  oauthFeedback,
  lastSyncedLabel,
  autoSyncEnabled,
  onToggleAutoSync,
  onSyncNow,
  onSyncPlatform,
  onImportStudioCsv,
  onRunHealthCheck,
  onConnectPlatform,
  onConnectYouTubeWithGoogle,
  onDisconnectPlatform,
}: SocialAccountsViewProps) {
  const isId = lang === 'id';
  const youtubeDiag = diagnostics?.platforms.find((p) => p.platform === 'youtube');

  const [importPlatform, setImportPlatform] = useState<Platform>('tiktok');
  const [importHandle, setImportHandle] = useState('');
  const [importFollowers, setImportFollowers] = useState('');
  const [importNote, setImportNote] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !onImportStudioCsv) return;
    setImportNote(null);
    setImportError(null);

    try {
      const text = await file.text();
      const parsedFollowers = importFollowers.trim()
        ? Number(importFollowers.replace(/[^0-9]/g, ''))
        : undefined;
      onImportStudioCsv({
        platform: importPlatform,
        rawText: text,
        handle: importHandle.trim() || undefined,
        followers:
          parsedFollowers !== undefined && Number.isFinite(parsedFollowers)
            ? parsedFollowers
            : undefined,
      });
      setImportNote(
        isId
          ? `Berhasil mengimpor "${file.name}" ke Data Live (${platformLabel(importPlatform)}).`
          : `Successfully imported "${file.name}" into Live Data (${platformLabel(importPlatform)}).`
      );
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : isId
            ? 'Gagal membaca file CSV/JSON analitik.'
            : 'Failed to read analytics CSV/JSON file.'
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleDownloadTemplate() {
    const csv = buildSampleStudioCsvTemplate(importPlatform);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `template_${importPlatform}_studio_analytics.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Unified 5-Platform Connection Panel */}
      <LiveDiagnosticsPanel
        lang={lang}
        accounts={accounts}
        diagnostics={diagnostics}
        checkingHealth={checkingHealth}
        syncingPlatform={syncingPlatform}
        connectingPlatform={connectingPlatform}
        connectingGoogleYouTube={connectingGoogleYouTube}
        oauthFeedback={oauthFeedback}
        lastSyncedLabel={lastSyncedLabel}
        autoSyncEnabled={autoSyncEnabled}
        onToggleAutoSync={onToggleAutoSync}
        onRunHealthCheck={onRunHealthCheck}
        onSyncPlatform={onSyncPlatform}
        onConnectPlatform={onConnectPlatform}
        onConnectYouTubeWithGoogle={onConnectYouTubeWithGoogle}
        onDisconnectPlatform={onDisconnectPlatform}
      />

      {/* Studio CSV / JSON Importer (only shown when feature flag enabled) */}
      {onImportStudioCsv && (
        <section className="studio-card p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <h2 className="text-base font-bold font-display text-slate-900">
                  {isId ? 'Impor Data Studio (CSV / JSON)' : 'Import Studio Data (CSV / JSON)'}
                </h2>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {isId
                  ? 'Unggah file ekspor dari TikTok Studio, Meta Business Suite, atau YouTube Studio untuk melengkapi data performa.'
                  : 'Upload official exports from TikTok Studio, Meta Business Suite, or YouTube Studio to enrich performance data.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700 rounded-xl hover:bg-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {isId
                  ? `Unduh Contoh CSV (${platformLabel(importPlatform)})`
                  : `Download Sample CSV (${platformLabel(importPlatform)})`}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <label className="text-xs text-slate-600 space-y-1">
              <span>{isId ? 'Platform Tujuan' : 'Target Platform'}</span>
              <select
                value={importPlatform}
                onChange={(e) => setImportPlatform(e.target.value as Platform)}
                className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value="tiktok">TikTok</option>
                <option value="instagram">Instagram</option>
                <option value="youtube">YouTube</option>
                <option value="threads">Threads</option>
              </select>
            </label>

            <label className="text-xs text-slate-600 space-y-1">
              <span>{isId ? 'Nama Akun (Opsional)' : 'Account Handle (Optional)'}</span>
              <input
                type="text"
                value={importHandle}
                onChange={(e) => setImportHandle(e.target.value)}
                placeholder="@username"
                className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </label>

            <label className="text-xs text-slate-600 space-y-1">
              <span>
                {isId ? 'Total Pengikut (Opsional)' : 'Current Followers (Optional)'}
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={importFollowers}
                onChange={(e) => setImportFollowers(e.target.value)}
                placeholder={isId ? 'Masukkan angka' : 'Enter number'}
                className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </label>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.json,text/csv,application/json"
                onChange={(e) => void handleFileUpload(e)}
                className="hidden"
                id="studio-csv-upload"
              />
              <label
                htmlFor="studio-csv-upload"
                className="w-full px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-xl hover:bg-emerald-700 cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isId ? 'Pilih File CSV / JSON' : 'Choose CSV / JSON'}</span>
              </label>
            </div>
          </div>

          {importNote && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {importNote}
            </div>
          )}
          {importError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {importError}
            </div>
          )}
        </section>
      )}

      {/* Clean Sync History */}
      <section className="studio-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold font-display text-slate-900">
              {isId ? 'Riwayat Pembaruan Data' : 'Data Refresh History'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isId
                ? 'Status pembaruan terbaru untuk setiap platform.'
                : 'Latest data refresh status for each connected platform.'}
            </p>
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={onSyncNow}
            className="px-4 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-xl hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>
              {syncing
                ? isId
                  ? 'Memperbarui...'
                  : 'Refreshing...'
                : isId
                  ? 'Perbarui Semua Akun'
                  : 'Refresh All Accounts'}
            </span>
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
          {(
            [
              { id: 'tiktok', dot: 'bg-cyan-500' },
              { id: 'instagram', dot: 'bg-pink-500' },
              { id: 'youtube', dot: 'bg-red-500' },
              { id: 'threads', dot: 'bg-slate-800' },
            ] as const
          ).map(({ id, dot }) => {
            const platLogs = syncLogs.filter((l) => l.platform === id);
            const latest = platLogs[0];
            const diag = diagnostics?.platforms.find((d) => d.platform === id);
            const isConnected = Boolean(diag?.oauthConnected);
            const isSyncingThis = syncingPlatform === id;

            return (
              <article
                key={id}
                className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <span className={`w-2 h-2 rounded-full ${dot}`} />
                      <span>{platformLabel(id)}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        latest
                          ? latest.status === 'error'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-white text-slate-500 border-slate-200'
                      }`}
                    >
                      {latest
                        ? latest.status === 'error'
                          ? isId
                            ? 'Gagal'
                            : 'Failed'
                          : isId
                            ? 'Berhasil'
                            : 'Updated'
                        : isId
                          ? 'Belum Ada'
                          : 'No Logs'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/60">
                    <div>
                      <div className="text-[10px] text-slate-500">
                        {isId ? 'Konten' : 'Posts'}
                      </div>
                      <div className="text-base font-bold font-mono-num text-slate-900">
                        {latest ? latest.itemsSynced : 'N/A'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">
                        {isId ? 'Riwayat' : 'Runs'}
                      </div>
                      <div className="text-base font-bold font-mono-num text-slate-900">
                        {platLogs.length}x
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500 leading-snug line-clamp-2 min-h-[2rem]">
                    {latest
                      ? latest.message
                      : isId
                        ? 'Belum ada pembaruan data untuk platform ini.'
                        : 'No data refresh recorded for this platform yet.'}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono-num text-slate-400 truncate">
                    {latest ? latest.syncedAt : '—'}
                  </span>
                  {isConnected && onSyncPlatform && (
                    <button
                      type="button"
                      disabled={isSyncingThis || syncing}
                      onClick={() => onSyncPlatform(id)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[10.5px] font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-700 disabled:opacity-50 inline-flex items-center gap-1 transition-colors shrink-0"
                    >
                      <RefreshCw className={`w-3 h-3 ${isSyncingThis ? 'animate-spin' : ''}`} />
                      <span>{isId ? 'Perbarui' : 'Refresh'}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}

          {/* Facebook Coming Soon card */}
          <article className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/30 p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <span className="w-2 h-2 rounded-full bg-blue-500" />
                  <span>Facebook</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                  {isId ? 'Segera Hadir' : 'Coming Soon'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 leading-snug">
                {isId
                  ? 'Sinkronisasi langsung Halaman Facebook sedang disiapkan.'
                  : 'Direct Facebook Page refresh is coming soon.'}
              </div>
            </div>
            <div className="pt-2 border-t border-slate-200/60 text-[10px] font-mono-num text-slate-400">
              N/A
            </div>
          </article>
        </div>
      </section>

      {/* Collapsed Admin/Developer Setup Guide (hidden by default for non-IT users) */}
      <details className="group">
        <summary className="list-none cursor-pointer inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors">
          <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
          <span>
            {isId
              ? 'Pengaturan Teknis (Khusus Admin / Developer)'
              : 'Technical Setup Guide (Admin / Developer Only)'}
          </span>
        </summary>
        <div className="mt-3">
          <ApiConnectionGuide
            lang={lang}
            diagnostics={diagnostics}
            connectingGoogleYouTube={connectingGoogleYouTube}
            youtubeConnected={Boolean(youtubeDiag?.oauthConnected)}
            onConnectYouTubeWithGoogle={onConnectYouTubeWithGoogle}
          />
        </div>
      </details>
    </div>
  );
}

interface SettingsViewProps {
  lang?: Lang;
  dataMode: DataMode;
  userEmail: string | null;
  autoSyncEnabled?: boolean;
  lastSyncedLabel?: string;
  onToggleAutoSync?: () => void;
  onChangeLang?: (lang: Lang) => void;
  onChangeDataMode?: (mode: DataMode) => void;
  onSignOut: () => void;
}

export function SettingsView({
  lang = 'id',
  userEmail,
  autoSyncEnabled = true,
  lastSyncedLabel,
  onToggleAutoSync,
  onChangeLang,
  onSignOut,
}: SettingsViewProps) {
  const isId = lang === 'id';

  return (
    <div className="max-w-4xl space-y-5">
      {/* 1. Akun & Profil */}
      <section className="studio-card p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-center shrink-0">
              <UserCircle2 className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold font-display text-slate-900">
                {isId ? 'Akun & Profil' : 'Account & Profile'}
              </h2>
              <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
                {userEmail
                  ? isId
                    ? `Anda masuk sebagai ${userEmail}. Semua akun sosial media yang terhubung dan riwayat performa ikut tersimpan pada akun ini di perangkat mana pun.`
                    : `Signed in as ${userEmail}. All connected social accounts and performance history stay synced with this account across devices.`
                  : isId
                    ? 'Anda belum masuk dengan akun Google. Saat ini pengaturan disimpan di browser ini.'
                    : 'Not signed in with a Google account yet. Settings are currently saved in this browser.'}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{userEmail ? (isId ? 'Aktif' : 'Active') : isId ? 'Lokal' : 'Local'}</span>
          </span>
        </div>

        {userEmail && (
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-500">
              {isId ? 'Ingin berganti akun Google?' : 'Want to switch Google accounts?'}
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              {isId ? 'Keluar dari Akun' : 'Sign Out'}
            </button>
          </div>
        )}
      </section>

      {/* 2. Bahasa Aplikasi */}
      <section className="studio-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200/70 flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5 text-sky-600" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold font-display text-slate-900">
              {isId ? 'Bahasa Tampilan' : 'Display Language'}
            </h3>
            <p className="text-xs text-slate-500">
              {isId
                ? 'Pilih bahasa yang paling nyaman untuk menu, ringkasan, dan label metrik.'
                : 'Choose your preferred language for menus, summaries, and metric labels.'}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/70 shrink-0">
          <button
            type="button"
            onClick={() => onChangeLang?.('id')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              lang === 'id'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Indonesia (ID)
          </button>
          <button
            type="button"
            onClick={() => onChangeLang?.('en')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              lang === 'en'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            English (EN)
          </button>
        </div>
      </section>

      {/* 3. Pembaruan Data Otomatis */}
      <section className="studio-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5 text-amber-600" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold font-display text-slate-900">
              {isId ? 'Pembaruan Data Otomatis' : 'Automatic Data Refresh'}
            </h3>
            <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
              {isId
                ? 'Saat aktif, dashboard otomatis memperbarui angka tayangan, suka, komentar, dan pengikut terbaru dari akun yang sudah terhubung.'
                : 'When enabled, the dashboard automatically refreshes the latest views, likes, comments, and followers from your connected accounts.'}
            </p>
            {lastSyncedLabel && (
              <p className="text-[11px] font-medium text-emerald-700 pt-0.5">
                {lastSyncedLabel}
              </p>
            )}
          </div>
        </div>

        {onToggleAutoSync && (
          <button
            type="button"
            role="switch"
            aria-checked={autoSyncEnabled}
            onClick={onToggleAutoSync}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors shrink-0 ${
              autoSyncEnabled
                ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {autoSyncEnabled
              ? isId
                ? 'Aktif'
                : 'On'
              : isId
                ? 'Nonaktif'
                : 'Off'}
          </button>
        )}
      </section>

      {/* 4. Notifikasi Otomatis Jadwal Konten (Telegram / Webhook) */}
      <NotificationSettingsCard lang={lang} />

      {/* 5. Privasi & Keaslian Data */}
      <section className="studio-card p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold font-display text-slate-900">
              {isId ? 'Sumber Data & Privasi' : 'Data Source & Privacy'}
            </h3>
            <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
              {isId
                ? 'Semua angka di dashboard diambil langsung dari akun resmi yang Anda hubungkan (TikTok, Instagram, YouTube, dan Threads) tanpa data contoh/dummy. Jika suatu platform belum menyediakan metrik tertentu, nilainya ditampilkan apa adanya sebagai N/A.'
                : 'All numbers in this dashboard come directly from the official accounts you connect (TikTok, Instagram, YouTube, and Threads) with zero dummy data. Metrics not provided by a platform appear transparently as N/A.'}
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-slate-500">
            {isId
              ? 'Ingin tahu bagaimana data akun Anda dilindungi?'
              : 'Want to learn how your account data is protected?'}
          </span>
          <a
            href="/privacy"
            className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:text-emerald-800"
          >
            <span>{isId ? 'Baca Kebijakan Privasi' : 'Read Privacy Policy'}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>
    </div>
  );
}

function NotificationSettingsCard({ lang }: { lang: Lang }) {
  const isId = lang === 'id';
  const [loaded, setLoaded] = useState(false);
  const [dbReady, setDbReady] = useState(true);
  const [botTokenConfigured, setBotTokenConfigured] = useState(false);
  const [botTokenInput, setBotTokenInput] = useState('');
  const [chatId, setChatId] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [notifyOnPublish, setNotifyOnPublish] = useState(true);
  const [notifyOnFail, setNotifyOnFail] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/settings/notifications')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            settings?: {
              telegramBotTokenConfigured?: boolean;
              telegramChatId?: string;
              webhookUrl?: string;
              notifyOnPublish?: boolean;
              notifyOnFail?: boolean;
            };
            databaseConfigured?: boolean;
          } | null
        ) => {
          if (!active || !data?.settings) return;
          setDbReady(data.databaseConfigured !== false);
          setBotTokenConfigured(Boolean(data.settings.telegramBotTokenConfigured));
          setChatId(data.settings.telegramChatId ?? '');
          setWebhookUrl(data.settings.webhookUrl ?? '');
          setNotifyOnPublish(data.settings.notifyOnPublish !== false);
          setNotifyOnFail(data.settings.notifyOnFail !== false);
        }
      )
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const payload: Record<string, unknown> = {
        telegramChatId: chatId.trim(),
        webhookUrl: webhookUrl.trim(),
        notifyOnPublish,
        notifyOnFail,
      };
      if (botTokenInput.trim()) {
        payload.telegramBotToken = botTokenInput.trim();
      }
      const resp = await fetch('/api/settings/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await resp.json()) as {
        settings?: { telegramBotTokenConfigured?: boolean };
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Gagal menyimpan notifikasi.');
      setBotTokenConfigured(Boolean(data.settings?.telegramBotTokenConfigured));
      setBotTokenInput('');
      setMessage({
        type: 'ok',
        text: isId
          ? 'Pengaturan notifikasi berhasil disimpan.'
          : 'Notification settings saved.',
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setMessage(null);
    try {
      const resp = await fetch('/api/settings/notifications', { method: 'POST' });
      const data = (await resp.json()) as { sent?: string[]; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Tes notifikasi gagal.');
      setMessage({
        type: 'ok',
        text: isId
          ? `Notifikasi tes terkirim ke: ${(data.sent ?? []).join(', ')}.`
          : `Test alert sent to: ${(data.sent ?? []).join(', ')}.`,
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Tes notifikasi gagal.',
      });
    } finally {
      setTesting(false);
    }
  }

  return (
    <section className="studio-card p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-50 border border-violet-200/70 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5 text-violet-600" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold font-display text-slate-900">
              {isId ? 'Notifikasi Otomatis (Telegram / Webhook)' : 'Publish Alerts (Telegram / Webhook)'}
            </h3>
            <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
              {isId
                ? 'Terima pesan otomatis ke Telegram atau Webhook setiap kali konten terjadwal berhasil terbit atau mengalami kendala, tanpa perlu memantau dashboard.'
                : 'Receive automatic Telegram or Webhook alerts whenever scheduled videos publish or fail, without watching the dashboard.'}
            </p>
          </div>
        </div>
        {botTokenConfigured && (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700">
            {isId ? 'Bot Tersimpan' : 'Bot Saved'}
          </span>
        )}
      </div>

      {loaded && (
        <form onSubmit={handleSave} className="space-y-3.5 text-xs pt-2 border-t border-slate-100">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-medium text-slate-600">
                {isId ? 'Telegram Bot Token (dari @BotFather)' : 'Telegram Bot Token (@BotFather)'}
              </span>
              <input
                type="password"
                value={botTokenInput}
                onChange={(e) => setBotTokenInput(e.target.value)}
                placeholder={
                  botTokenConfigured
                    ? isId
                      ? '•••••••• (sudah tersimpan — isi untuk ganti)'
                      : '•••••••• (saved — enter to replace)'
                    : '123456789:ABCdef...'
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-slate-600">
                {isId ? 'Telegram Chat ID (Anda / Grup)' : 'Telegram Chat ID (User / Group)'}
              </span>
              <input
                type="text"
                value={chatId}
                onChange={(e) => setChatId(e.target.value)}
                placeholder="Contoh: 123456789 atau -100123456789"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-mono-num"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-medium text-slate-600">
              {isId ? 'Webhook URL Opsional (Discord / n8n / Make / Zapier)' : 'Optional Webhook URL (Discord / n8n / Make)'}
            </span>
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://hook.example.com/..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
            />
          </label>

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
              <input
                type="checkbox"
                checked={notifyOnPublish}
                onChange={(e) => setNotifyOnPublish(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              <span>{isId ? 'Kabari saat konten berhasil terbit' : 'Alert when post publishes'}</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
              <input
                type="checkbox"
                checked={notifyOnFail}
                onChange={(e) => setNotifyOnFail(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              <span>{isId ? 'Kabari jika terjadi gagal terbit' : 'Alert on publish failure'}</span>
            </label>
          </div>

          {message && (
            <div
              className={`rounded-xl px-3 py-2 text-xs border ${
                message.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {message.text}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={testing || !dbReady}
              onClick={() => void handleTest()}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>{isId ? 'Kirim Tes Notifikasi' : 'Send Test Alert'}</span>
            </button>
            <button
              type="submit"
              disabled={saving || !dbReady}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isId ? 'Simpan Notifikasi' : 'Save Alerts'}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
