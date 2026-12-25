import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Link2,
  RefreshCw,
  ShieldCheck,
  Trash2,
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
import { buildSampleStudioCsvTemplate } from '../utils/studioCsvImporter';
import { ApiConnectionGuide } from './ApiConnectionGuide';
import { LiveDiagnosticsPanel } from './LiveDiagnosticsPanel';

interface SocialAccountsViewProps {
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
  onClearPlatformCache?: (platform: Platform) => void;
  onToggleDemoConnection: (platform: Platform) => void;
  onRunHealthCheck: () => void;
  onConnectPlatform: (platform: Platform) => void;
  onConnectYouTubeWithGoogle: () => void;
  onDisconnectPlatform: (platform: Platform) => void;
  onChangeDataMode: (mode: DataMode) => void;
}

export function SocialAccountsView({
  dataMode,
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
  onClearPlatformCache,
  onToggleDemoConnection,
  onRunHealthCheck,
  onConnectPlatform,
  onConnectYouTubeWithGoogle,
  onDisconnectPlatform,
  onChangeDataMode,
}: SocialAccountsViewProps) {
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
        `Berhasil mengimpor & menggabungkan file "${file.name}" ke Data Live (${platformLabel(importPlatform)}).`
      );
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Gagal membaca file CSV/JSON analitik.'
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
        onSwitchToDemo={() => onChangeDataMode('demo')}
      />

      {/* OAuth Connection Header */}
      <section className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold font-display text-[#0F2419]">
              {dataMode === 'live' ? 'Live Connected Accounts' : 'Demo Snapshot Accounts'}
            </h2>
            <p className="text-xs text-[#4A5D52] mt-0.5">
              {dataMode === 'live'
                ? 'Menampilkan akun nyata dari sesi OAuth dan/atau hasil impor resmi Studio CSV. Data tersimpan otomatis di workspace Anda.'
                : 'Sedang melihat mode Data Demo. Gunakan kartu di atas atau tombol Data Live untuk menarik analitik akun asli.'}
            </p>
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={onSyncNow}
            className="px-4 py-2 bg-[#2D6A4F] text-white text-xs font-semibold rounded-lg hover:bg-[#0F2419] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing All Platforms...' : 'Sync All Platforms'}</span>
          </button>
        </div>
      </section>

      {/* Account Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {accounts.map((acc) => {
          const isConnected = acc.status === 'connected';
          const diag = diagnostics?.platforms.find((d) => d.platform === acc.platform);
          const hasOAuth = Boolean(diag?.oauthConnected);
          const isSyncingThis = syncingPlatform === acc.platform;

          return (
            <article
              key={acc.id}
              className="bg-white border border-[#0F2419]/10 rounded-xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-[#4A5D52]">
                      {platformLabel(acc.platform)}
                    </div>
                    <h3 className="text-lg font-bold font-display text-[#0F2419]">
                      {acc.handle}
                    </h3>
                  </div>
                  <div
                    className={`text-xs font-semibold inline-flex items-center gap-1 ${
                      isConnected ? 'text-[#2D6A4F]' : 'text-[#8B5E3C]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isConnected ? 'Active' : 'Disconnected'}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs border-y border-[#0F2419]/8 py-2.5">
                  <div>
                    <span className="text-[#4A5D52] block">Followers</span>
                    <span className="font-mono-num font-bold text-[#0F2419]">
                      {acc.mode === 'oauth' && !isConnected
                        ? 'N/A'
                        : formatCompactNumber(acc.followers)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#4A5D52] block">Data Source</span>
                    <span className="font-medium text-[#0F2419]">
                      {acc.mode === 'demo'
                        ? 'Demo Snapshot'
                        : hasOAuth
                          ? 'Live OAuth API'
                          : isConnected
                            ? 'Studio CSV Snapshot'
                            : 'Not Connected'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1 text-[11px] text-[#4A5D52]">
                  <div>Last sync: {acc.lastSyncAt}</div>
                  <div>Next sync: {acc.nextSyncAt}</div>
                </div>

                <p className="text-[11px] text-[#4A5D52] leading-relaxed">
                  {acc.apiCapabilities.notes}
                </p>
              </div>

              {dataMode === 'demo' ? (
                <button
                  type="button"
                  onClick={() => onToggleDemoConnection(acc.platform)}
                  className={`w-full px-3 py-2 text-xs font-medium rounded-lg border transition-colors inline-flex items-center justify-center gap-1.5 ${
                    isConnected
                      ? 'border-[#0F2419]/15 text-[#0F2419] hover:bg-[#FAF7F2]'
                      : 'bg-[#2D6A4F] border-[#2D6A4F] text-white hover:bg-[#0F2419]'
                  }`}
                >
                  <Unplug className="w-3.5 h-3.5" />
                  <span>
                    {isConnected
                      ? `Disconnect ${platformLabel(acc.platform)} (Demo)`
                      : `Reconnect ${platformLabel(acc.platform)} (Demo)`}
                  </span>
                </button>
              ) : hasOAuth ? (
                <div className="grid grid-cols-2 gap-2">
                  {onSyncPlatform && (
                    <button
                      type="button"
                      disabled={isSyncingThis || syncing}
                      onClick={() => onSyncPlatform(acc.platform)}
                      className="px-3 py-2 text-xs font-semibold rounded-lg bg-[#2D6A4F] text-white hover:bg-[#0F2419] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-1.5"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncingThis ? 'animate-spin' : ''}`} />
                      <span>{isSyncingThis ? 'Syncing...' : 'Sync Now'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDisconnectPlatform(acc.platform)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border border-[#0F2419]/15 text-[#0F2419] hover:bg-[#FAF7F2] transition-colors inline-flex items-center justify-center gap-1.5 ${
                      onSyncPlatform ? '' : 'col-span-2'
                    }`}
                  >
                    <Unplug className="w-3.5 h-3.5" />
                    <span>Disconnect</span>
                  </button>
                </div>
              ) : isConnected ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={connectingPlatform === acc.platform}
                    onClick={() => onConnectPlatform(acc.platform)}
                    className="px-3 py-2 text-xs font-medium rounded-lg bg-[#2D6A4F] text-white hover:bg-[#0F2419] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Link OAuth</span>
                  </button>
                  {onClearPlatformCache && (
                    <button
                      type="button"
                      onClick={() => onClearPlatformCache(acc.platform)}
                      className="px-3 py-2 text-xs font-medium rounded-lg border border-[#0F2419]/15 text-[#0F2419] hover:bg-[#FAF7F2] transition-colors inline-flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear CSV</span>
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={connectingPlatform === acc.platform}
                  onClick={() => onConnectPlatform(acc.platform)}
                  className="w-full px-3 py-2 text-xs font-medium rounded-lg bg-[#2D6A4F] text-white hover:bg-[#0F2419] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>
                    {connectingPlatform === acc.platform
                      ? 'Waiting for OAuth...'
                      : diag?.envConfigured
                        ? `Connect ${platformLabel(acc.platform)}`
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
        <section className="bg-white border border-[#0F2419]/12 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#2D6A4F]" />
                <h2 className="text-base font-bold font-display text-[#0F2419]">
                  Impor &amp; Perkaya Analitik Studio (CSV / JSON)
                </h2>
              </div>
              <p className="text-xs text-[#4A5D52] leading-relaxed">
                Gunakan fitur ini untuk langsung memuat data analitik asli dari{' '}
                <span className="font-semibold text-[#0F2419]">
                  TikTok Studio, Meta Business Suite (Instagram), atau YouTube Studio
                </span>{' '}
                tanpa harus menunggu persetujuan App Review developer, sekaligus melengkapi metrik yang tidak dibuka API gratis (seperti{' '}
                <span className="font-medium text-[#0F2419]">Saves &amp; Retention % TikTok</span>).
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="px-3 py-1.5 text-xs font-medium bg-[#FAF7F2] border border-[#0F2419]/15 text-[#0F2419] rounded-lg hover:bg-[#EDE5D8] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#2D6A4F]" />
              <span>Download Contoh CSV ({platformLabel(importPlatform)})</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <label className="text-xs text-[#4A5D52] space-y-1">
              <span>Platform Tujuan</span>
              <select
                value={importPlatform}
                onChange={(e) => setImportPlatform(e.target.value as Platform)}
                className="w-full px-3 py-2 text-xs font-medium text-[#0F2419] bg-[#FAF7F2] border border-[#0F2419]/15 rounded-lg"
              >
                <option value="tiktok">TikTok (@urip.tani)</option>
                <option value="instagram">Instagram (@urip.tani)</option>
                <option value="youtube">YouTube (UripTani.Brebes)</option>
              </select>
            </label>

            <label className="text-xs text-[#4A5D52] space-y-1">
              <span>Handle Akun (Opsional)</span>
              <input
                type="text"
                value={importHandle}
                onChange={(e) => setImportHandle(e.target.value)}
                placeholder={importPlatform === 'youtube' ? 'UripTani.Brebes' : '@urip.tani'}
                className="w-full px-3 py-2 text-xs text-[#0F2419] bg-[#FAF7F2] border border-[#0F2419]/15 rounded-lg"
              />
            </label>

            <label className="text-xs text-[#4A5D52] space-y-1">
              <span>Total Followers Saat Ini (Opsional)</span>
              <input
                type="text"
                inputMode="numeric"
                value={importFollowers}
                onChange={(e) => setImportFollowers(e.target.value)}
                placeholder="Contoh: 118400"
                className="w-full px-3 py-2 text-xs text-[#0F2419] bg-[#FAF7F2] border border-[#0F2419]/15 rounded-lg"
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
                className="w-full px-4 py-2 bg-[#2D6A4F] text-white text-xs font-semibold rounded-lg hover:bg-[#0F2419] cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Pilih File CSV / JSON</span>
              </label>
            </div>
          </div>

          {importNote && (
            <div className="p-3 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#065F46]">
              {importNote}
            </div>
          )}
          {importError && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              {importError}
            </div>
          )}
        </section>
      )}

      <ApiConnectionGuide
        diagnostics={diagnostics}
        connectingGoogleYouTube={connectingGoogleYouTube}
        youtubeConnected={Boolean(youtubeDiag?.oauthConnected)}
        onConnectYouTubeWithGoogle={onConnectYouTubeWithGoogle}
      />

      {/* Sync History Logs */}
      <section className="bg-white border border-[#0F2419]/10 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#0F2419]/10">
          <h3 className="text-base font-bold font-display text-[#0F2419]">
            Synchronization History ({dataMode === 'live' ? 'Live API & Studio' : 'Demo'})
          </h3>
        </div>
        {syncLogs.length === 0 ? (
          <div className="px-5 py-6 text-xs text-[#4A5D52]">
            Belum ada riwayat sinkronisasi Live. Hubungkan platform via OAuth lalu klik Sync Now, atau unggah file CSV Studio di atas.
          </div>
        ) : (
          <div className="divide-y divide-[#0F2419]/8">
            {syncLogs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-[#0F2419]">
                    {platformLabel(log.platform)} ·{' '}
                    <span className={log.status === 'error' ? 'text-[#B91C1C]' : 'text-[#2D6A4F]'}>
                      {log.status === 'synced' ? 'Synced' : log.status}
                    </span>
                  </div>
                  <div className="text-[#4A5D52]">{log.message}</div>
                </div>
                <div className="font-mono-num text-[#4A5D52] whitespace-nowrap">
                  {log.itemsSynced} items · {log.syncedAt}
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
  dataMode: DataMode;
  isSignedIn: boolean;
  signingIn?: boolean;
  userEmail: string | null;
  onChangeDataMode: (mode: DataMode) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function SettingsView({
  dataMode,
  isSignedIn,
  signingIn = false,
  userEmail,
  onChangeDataMode,
  onSignIn,
  onSignOut,
}: SettingsViewProps) {
  const [showDdl, setShowDdl] = useState(false);

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold font-display text-[#0F2419]">
              Data Mode &amp; Strict Isolation
            </h2>
            <p className="text-xs text-[#4A5D52] max-w-2xl">
              Data Demo and Data Live are strictly isolated and never blended. Currently viewing{' '}
              <span className="font-semibold text-[#0F2419]">
                {dataMode === 'demo' ? 'DATA DEMO' : 'DATA LIVE'}
              </span>
              .
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeDataMode('demo')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${
                dataMode === 'demo'
                  ? 'bg-[#0F2419] text-white border-[#0F2419]'
                  : 'border-[#0F2419]/15 text-[#0F2419] hover:bg-[#FAF7F2]'
              }`}
            >
              Use Data Demo
            </button>
            <button
              type="button"
              onClick={() => onChangeDataMode('live')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${
                dataMode === 'live'
                  ? 'bg-[#2D6A4F] text-white border-[#2D6A4F]'
                  : 'border-[#0F2419]/15 text-[#0F2419] hover:bg-[#FAF7F2]'
              }`}
            >
              Use Data Live
            </button>
            <ShieldCheck className="w-5 h-5 text-[#2D6A4F] shrink-0 ml-1" />
          </div>
        </div>

        <div className="pt-3 border-t border-[#0F2419]/8 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div>
            <div className="font-semibold text-[#0F2419]">
              Cloud Workspace Persistence (Firestore)
            </div>
            <div className="text-[#4A5D52]">
              {isSignedIn
                ? `Signed in as ${userEmail}. Connected account metadata, sync logs, saved strategies, and analyst threads persist across sessions.`
                : 'Sign in with Google to save connected account metadata, sync logs, and custom preferences to the cloud.'}
            </div>
          </div>
          {isSignedIn ? (
            <button
              type="button"
              onClick={onSignOut}
              className="px-3.5 py-2 border border-[#0F2419]/15 rounded-lg text-[#0F2419] font-medium hover:bg-[#FAF7F2]"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignIn}
              className="px-3.5 py-2 bg-[#2D6A4F] text-white rounded-lg font-medium hover:bg-[#0F2419] disabled:opacity-60"
            >
              {signingIn ? 'Signing in...' : 'Sign In with Google'}
            </button>
          )}
        </div>
      </section>

      {/* PostgreSQL-Ready Data Model Reference */}
      <section className="bg-white border border-[#0F2419]/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#2D6A4F]" />
            <div>
              <h3 className="text-base font-bold font-display text-[#0F2419]">
                PostgreSQL-Ready Normalized Schema (13 Core Tables)
              </h3>
              <p className="text-xs text-[#4A5D52]">
                Indexed relational entities ready for external PostgreSQL deployment alongside Firestore cloud sync.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowDdl((prev) => !prev)}
            className="px-3 py-1.5 text-xs font-medium border border-[#0F2419]/15 rounded-lg hover:bg-[#FAF7F2]"
          >
            {showDdl ? 'Hide SQL DDL' : 'Inspect SQL DDL'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#0F2419]/10 text-[#4A5D52] bg-[#FAF7F2]">
                <th className="py-2 px-3 font-medium">Table</th>
                <th className="py-2 px-3 font-medium">Purpose</th>
                <th className="py-2 px-3 font-medium">Indexed Columns</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F2419]/8">
              {POSTGRES_ENTITY_MAP.map((row) => (
                <tr key={row.table}>
                  <td className="py-2 px-3 font-mono-num font-semibold text-[#0F2419]">
                    {row.table}
                  </td>
                  <td className="py-2 px-3 text-[#4A5D52]">{row.purpose}</td>
                  <td className="py-2 px-3 font-mono-num text-[#2D6A4F]">
                    {row.indexedColumns.join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showDdl && (
          <pre className="p-4 bg-[#0F2419] text-[#F5F0E8] rounded-lg text-[11px] font-mono-num overflow-x-auto max-h-96">
            {POSTGRES_SCHEMA_DDL}
          </pre>
        )}
      </section>
    </div>
  );
}
