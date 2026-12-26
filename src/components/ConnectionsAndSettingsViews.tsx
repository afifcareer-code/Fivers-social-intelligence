import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Link2,
  RefreshCw,
  ShieldCheck,
  Unplug,
  Upload,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { POSTGRES_ENTITY_MAP, POSTGRES_SCHEMA_DDL } from '../db/postgresSchema';
import type {
  DataMode,
  LiveDiagnosticsReport,
  Platform,
  SocialAccount,
  SyncLogEntry,
} from '../types/uripTani';
import { formatCompactNumber, platformLabel } from '../utils/formatters';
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
      <LiveDiagnosticsPanel
        lang={lang}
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

      {/* OAuth Connection Header */}
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold font-display text-slate-900">
              {isId ? 'Akun Sosial Media Terhubung' : 'Connected Social Accounts'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isId
                ? 'Menampilkan status akun resmi yang terhubung melalui API/OAuth.'
                : 'Showing official accounts connected via platform API/OAuth.'}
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
                  ? 'Menyinkronkan...'
                  : 'Syncing All Platforms...'
                : isId
                  ? 'Sinkronkan Semua Akun'
                  : 'Sync All Platforms'}
            </span>
          </button>
        </div>
      </section>

      {/* Account Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {accounts.map((acc) => {
          const isConnected = acc.status === 'connected';
          const diag = diagnostics?.platforms.find((d) => d.platform === acc.platform);
          const hasOAuth = Boolean(diag?.oauthConnected);
          const isSyncingThis = syncingPlatform === acc.platform;

          return (
            <article
              key={acc.id}
              className="studio-card p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500">
                      {platformLabel(acc.platform)}
                    </div>
                    <h3 className="text-base font-bold font-display text-slate-900 truncate">
                      {acc.handle}
                    </h3>
                  </div>
                  <div
                    className={`text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 ${
                      isConnected ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {isConnected
                        ? isId
                          ? 'Aktif'
                          : 'Active'
                        : isId
                          ? 'Belum Terhubung'
                          : 'Disconnected'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs border-y border-slate-100 py-2.5">
                  <div>
                    <span className="text-slate-500 block">
                      {isId ? 'Pengikut' : 'Followers'}
                    </span>
                    <span className="font-mono-num font-bold text-slate-900">
                      {!isConnected ? 'N/A' : formatCompactNumber(acc.followers)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">
                      {isId ? 'Sumber Data' : 'Data Source'}
                    </span>
                    <span className="font-medium text-slate-900">
                      {hasOAuth
                        ? 'OAuth API'
                        : isConnected
                          ? 'Studio CSV'
                          : isId
                            ? 'Belum Ada'
                            : 'Not Connected'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1 text-[11px] text-slate-500">
                  <div>
                    {isId ? 'Sinkron terakhir:' : 'Last sync:'} {acc.lastSyncAt}
                  </div>
                  <div>
                    {isId ? 'Sinkron berikutnya:' : 'Next sync:'} {acc.nextSyncAt}
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {acc.apiCapabilities.notes}
                </p>
              </div>

              {hasOAuth ? (
                <div className="grid grid-cols-2 gap-2">
                  {onSyncPlatform && (
                    <button
                      type="button"
                      disabled={isSyncingThis || syncing}
                      onClick={() => onSyncPlatform(acc.platform)}
                      className="px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-1.5"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isSyncingThis ? 'animate-spin' : ''}`}
                      />
                      <span>
                        {isSyncingThis
                          ? isId
                            ? 'Proses...'
                            : 'Syncing...'
                          : isId
                            ? 'Sinkron'
                            : 'Sync'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDisconnectPlatform(acc.platform)}
                    className={`px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-1.5 ${
                      onSyncPlatform ? '' : 'col-span-2'
                    }`}
                  >
                    <Unplug className="w-3.5 h-3.5" />
                    <span>{isId ? 'Putus' : 'Disconnect'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={connectingPlatform === acc.platform}
                  onClick={() => onConnectPlatform(acc.platform)}
                  className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>
                    {connectingPlatform === acc.platform
                      ? isId
                        ? 'Menunggu OAuth...'
                        : 'Waiting for OAuth...'
                      : diag?.envConfigured
                        ? isId
                          ? `Hubungkan ${platformLabel(acc.platform)}`
                          : `Connect ${platformLabel(acc.platform)}`
                        : isId
                          ? `Cek Setup ${platformLabel(acc.platform)}`
                          : `Check ${platformLabel(acc.platform)} Setup`}
                  </span>
                </button>
              )}
            </article>
          );
        })}
      </section>

      {/* Studio CSV / JSON Importer & Metric Enricher */}
      {onImportStudioCsv && (
        <section className="studio-card p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <h2 className="text-base font-bold font-display text-slate-900">
                  {isId
                    ? 'Impor & Perkaya Analitik Studio (CSV / JSON)'
                    : 'Import & Enrich Studio Analytics (CSV / JSON)'}
                </h2>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {isId ? (
                  <>
                    Gunakan fitur ini untuk memuat data ekspor resmi dari{' '}
                    <span className="font-semibold text-slate-800">
                      TikTok Studio, Meta Business Suite (Instagram), atau YouTube Studio
                    </span>{' '}
                    sekaligus melengkapi metrik yang tidak dibuka API gratis (seperti{' '}
                    <span className="font-semibold text-slate-800">
                      Disimpan &amp; Retensi TikTok
                    </span>
                    ).
                  </>
                ) : (
                  <>
                    Import official exports from{' '}
                    <span className="font-semibold text-slate-800">
                      TikTok Studio, Meta Business Suite (Instagram), or YouTube Studio
                    </span>{' '}
                    to fill metrics unavailable on free APIs (like{' '}
                    <span className="font-semibold text-slate-800">
                      TikTok Saves &amp; Retention %
                    </span>
                    ).
                  </>
                )}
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
              <span>{isId ? 'Handle Akun (Opsional)' : 'Account Handle (Optional)'}</span>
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
                {isId ? 'Total Pengikut Saat Ini (Opsional)' : 'Current Followers (Optional)'}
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

      <ApiConnectionGuide
        lang={lang}
        diagnostics={diagnostics}
        connectingGoogleYouTube={connectingGoogleYouTube}
        youtubeConnected={Boolean(youtubeDiag?.oauthConnected)}
        onConnectYouTubeWithGoogle={onConnectYouTubeWithGoogle}
      />

      {/* Sync History Logs */}
      <section className="studio-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-base font-bold font-display text-slate-900">
            {isId ? 'Riwayat Sinkronisasi (API Live)' : 'Synchronization History (Live API)'}
          </h3>
        </div>
        {syncLogs.length === 0 ? (
          <div className="px-5 py-6 text-xs text-slate-500">
            {isId
              ? 'Belum ada riwayat sinkronisasi. Hubungkan platform melalui OAuth lalu klik Sinkronkan.'
              : 'No sync history yet. Connect a platform via OAuth and click Sync.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {syncLogs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-900">
                    {platformLabel(log.platform)} ·{' '}
                    <span
                      className={
                        log.status === 'error' ? 'text-rose-600' : 'text-emerald-600'
                      }
                    >
                      {log.status === 'synced'
                        ? isId
                          ? 'Berhasil'
                          : 'Synced'
                        : log.status}
                    </span>
                  </div>
                  <div className="text-slate-500">{log.message}</div>
                </div>
                <div className="font-mono-num text-slate-500 whitespace-nowrap">
                  {log.itemsSynced} {isId ? 'konten' : 'items'} · {log.syncedAt}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

interface SettingsViewProps {
  lang?: Lang;
  dataMode: DataMode;
  userEmail: string | null;
  onChangeDataMode?: (mode: DataMode) => void;
  onSignOut: () => void;
}

export function SettingsView({
  lang = 'id',
  userEmail,
  onSignOut,
}: SettingsViewProps) {
  const isId = lang === 'id';
  const [showDdl, setShowDdl] = useState(false);

  return (
    <div className="space-y-6">
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold font-display text-slate-900">
              {isId ? 'Workspace Data Live' : 'Live Data Workspace'}
            </h2>
            <p className="text-xs text-slate-500 max-w-2xl">
              {isId
                ? 'Workspace ini berjalan penuh pada data nyata dari koneksi OAuth resmi (TikTok, Instagram, YouTube, Threads).'
                : 'This workspace runs exclusively on real data from official OAuth connections (TikTok, Instagram, YouTube, Threads).'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700">
            <ShieldCheck className="w-4 h-4" />
            <span>{isId ? 'Hanya Data Asli' : 'Live Only'}</span>
          </span>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div>
            <div className="font-semibold text-slate-900">
              {isId ? 'Akun Pengguna' : 'Account'}
            </div>
            <div className="text-slate-500">
              {userEmail
                ? isId
                  ? `Masuk sebagai ${userEmail}. Akun terhubung, riwayat, dan strategi yang disimpan ikut akun ini di perangkat mana pun.`
                  : `Signed in as ${userEmail}. Connected accounts, history, and saved strategies follow this account across devices.`
                : isId
                  ? 'Database belum terhubung, jadi data hanya tersimpan di browser ini.'
                  : 'Database is not connected, so data is stored locally in this browser.'}
            </div>
          </div>
          {userEmail && (
            <button
              type="button"
              onClick={onSignOut}
              className="px-3.5 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold hover:bg-slate-50 transition-colors"
            >
              {isId ? 'Keluar' : 'Sign Out'}
            </button>
          )}
        </div>
      </section>

      {/* PostgreSQL-Ready Data Model Reference */}
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-600" />
            <div>
              <h3 className="text-base font-bold font-display text-slate-900">
                {isId
                  ? 'Skema Database PostgreSQL (13 Tabel Inti)'
                  : 'PostgreSQL-Ready Normalized Schema (13 Core Tables)'}
              </h3>
              <p className="text-xs text-slate-500">
                {isId
                  ? 'Struktur tabel relasional yang terindeks untuk penyimpanan data analitik.'
                  : 'Indexed relational entities ready for external PostgreSQL deployment.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowDdl((prev) => !prev)}
            className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 transition-colors"
          >
            {showDdl
              ? isId
                ? 'Sembunyikan SQL DDL'
                : 'Hide SQL DDL'
              : isId
                ? 'Lihat SQL DDL'
                : 'Inspect SQL DDL'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 bg-slate-50">
                <th className="py-2.5 px-3 font-semibold">{isId ? 'Tabel' : 'Table'}</th>
                <th className="py-2.5 px-3 font-semibold">{isId ? 'Fungsi' : 'Purpose'}</th>
                <th className="py-2.5 px-3 font-semibold">
                  {isId ? 'Kolom Indeks' : 'Indexed Columns'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {POSTGRES_ENTITY_MAP.map((row) => (
                <tr key={row.table}>
                  <td className="py-2.5 px-3 font-mono-num font-semibold text-slate-900">
                    {row.table}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{row.purpose}</td>
                  <td className="py-2.5 px-3 font-mono-num text-emerald-700">
                    {row.indexedColumns.join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showDdl && (
          <pre className="p-4 bg-slate-900 text-slate-100 rounded-xl text-[11px] font-mono-num overflow-x-auto max-h-96">
            {POSTGRES_SCHEMA_DDL}
          </pre>
        )}
      </section>
    </div>
  );
}
