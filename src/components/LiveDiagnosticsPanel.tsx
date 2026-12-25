import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Link2,
  LogIn,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type { LiveDiagnosticsReport, Platform } from '../types/uripTani';
import { platformLabel } from '../utils/formatters';

interface LiveDiagnosticsPanelProps {
  diagnostics: LiveDiagnosticsReport | null;
  checkingHealth: boolean;
  syncingPlatform?: Platform | null;
  connectingPlatform: Platform | null;
  connectingGoogleYouTube?: boolean;
  oauthFeedback: string | null;
  lastSyncedLabel?: string;
  autoSyncEnabled?: boolean;
  onToggleAutoSync?: () => void;
  onRunHealthCheck: () => void;
  onSyncPlatform?: (platform: Platform) => void;
  onConnectPlatform: (platform: Platform) => void;
  onConnectYouTubeWithGoogle?: () => void;
  onDisconnectPlatform: (platform: Platform) => void;
  onSwitchToDemo: () => void;
  onOpenGuide?: () => void;
}

export function LiveDiagnosticsPanel({
  diagnostics,
  checkingHealth,
  syncingPlatform = null,
  connectingPlatform,
  connectingGoogleYouTube = false,
  oauthFeedback,
  lastSyncedLabel,
  autoSyncEnabled,
  onToggleAutoSync,
  onRunHealthCheck,
  onSyncPlatform,
  onConnectPlatform,
  onConnectYouTubeWithGoogle,
  onDisconnectPlatform,
  onSwitchToDemo,
  onOpenGuide,
}: LiveDiagnosticsPanelProps) {
  const connectedCount =
    diagnostics?.platforms.filter((p) => p.oauthConnected).length ?? 0;

  return (
    <section
      aria-label="Live integration diagnostics"
      className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </span>
            <h2 className="text-base font-bold font-display text-slate-900">
              Live Platform Telemetry &amp; Sync ({connectedCount}/3 Active)
            </h2>
            {lastSyncedLabel && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 border border-slate-200 text-slate-700">
                <Clock className="w-3 h-3 text-emerald-600" />
                <span>{lastSyncedLabel}</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Tarik dan perbarui metrik performa konten langsung dari API resmi TikTok, Instagram, dan YouTube (atau perkaya lewat impor CSV Studio di menu Accounts).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onToggleAutoSync && (
            <button
              type="button"
              onClick={onToggleAutoSync}
              className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                autoSyncEnabled
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              Auto-Sync 15m: {autoSyncEnabled ? 'ON' : 'OFF'}
            </button>
          )}
          <button
            type="button"
            disabled={checkingHealth}
            onClick={onRunHealthCheck}
            className="px-3.5 py-2 bg-[#0B1120] text-white text-xs font-semibold rounded-xl hover:bg-[#10B981] hover:text-[#0B1120] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
            <span>{checkingHealth ? 'Checking APIs...' : 'Check API Status'}</span>
          </button>
          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="px-3.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-800 rounded-xl hover:bg-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
              <span>Setup &amp; Import CSV</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSwitchToDemo}
            className="px-3.5 py-2 text-xs font-medium border border-slate-200 text-slate-700 rounded-xl hover:bg-slate-50 whitespace-nowrap"
          >
            View Data Demo
          </button>
        </div>
      </div>

      {oauthFeedback && (
        <div
          role="status"
          className="bg-[#FAF7F2] border border-[#8B5E3C]/30 rounded-lg p-3 text-xs text-[#0F2419]"
        >
          {oauthFeedback}
        </div>
      )}

      {/* Per-Platform Live Connector Diagnostics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {(diagnostics?.platforms ?? []).map((p) => {
          const isReady = p.state === 'ready_synced' || p.state === 'connected_pending_sync';
          const isError = p.state === 'sync_error' || p.state === 'token_expired';
          const isSyncingThis = syncingPlatform === p.platform;

          return (
            <article
              key={p.platform}
              className="border border-[#0F2419]/10 rounded-lg p-4 flex flex-col justify-between space-y-3 bg-[#FAF7F2]/60"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-[#4A5D52]">{platformLabel(p.platform)}</div>
                    <div className="text-sm font-bold font-display text-[#0F2419]">
                      {p.connectedHandle ?? p.expectedHandle}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                      isReady
                        ? 'text-[#2D6A4F]'
                        : isError
                          ? 'text-[#B91C1C]'
                          : 'text-[#8B5E3C]'
                    }`}
                  >
                    {isReady ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : isError ? (
                      <XCircle className="w-3.5 h-3.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {p.state === 'ready_synced'
                        ? 'Connected & Synced'
                        : p.state === 'connected_pending_sync'
                          ? 'OAuth Connected'
                          : p.state === 'token_expired'
                            ? 'Token Expired'
                            : p.state === 'needs_oauth'
                              ? 'Needs OAuth Login'
                              : p.state === 'sync_error'
                                ? 'API Error'
                                : p.platform === 'youtube'
                                  ? 'Google Sign-In / OAuth'
                                  : 'Missing Env Vars'}
                    </span>
                  </span>
                </div>

                <div className="text-[11px] text-[#4A5D52] space-y-1">
                  <div>
                    <span className="font-medium text-[#0F2419]">Env Secrets:</span>{' '}
                    {p.envConfigured
                      ? 'Configured'
                      : `Missing ${p.missingEnvVars.join(', ')}`}
                  </div>
                  <div>
                    <span className="font-medium text-[#0F2419]">OAuth Session:</span>{' '}
                    {p.oauthConnected
                      ? p.hasRefreshToken
                        ? 'Active (Auto-refresh enabled)'
                        : 'Active (1h Google Popup session)'
                      : p.state === 'token_expired'
                        ? 'Expired — reconnect required'
                        : 'Not authenticated'}
                  </div>
                  <div className="break-all">
                    <span className="font-medium text-[#0F2419]">Callback URL:</span>{' '}
                    <span className="font-mono-num">{p.callbackUrl}</span>
                  </div>
                </div>

                {p.lastError && (
                  <p className="text-[11px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded p-2">
                    {p.lastError}
                  </p>
                )}

                <p className="text-[11px] text-[#4A5D52] leading-snug">{p.apiLimitations}</p>
              </div>

              {p.oauthConnected ? (
                <div className="grid grid-cols-2 gap-1.5">
                  {onSyncPlatform && (
                    <button
                      type="button"
                      disabled={isSyncingThis}
                      onClick={() => onSyncPlatform(p.platform)}
                      className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-[#2D6A4F] text-white hover:bg-[#0F2419] disabled:opacity-50 inline-flex items-center justify-center gap-1 transition-colors"
                    >
                      <RefreshCw className={`w-3 h-3 ${isSyncingThis ? 'animate-spin' : ''}`} />
                      <span>{isSyncingThis ? 'Syncing...' : 'Sync Data'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDisconnectPlatform(p.platform)}
                    className={`px-2.5 py-1.5 text-xs font-medium border border-[#0F2419]/15 rounded-lg text-[#0F2419] hover:bg-white transition-colors ${
                      onSyncPlatform ? '' : 'col-span-2'
                    }`}
                  >
                    Disconnect
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {p.platform === 'youtube' && onConnectYouTubeWithGoogle && (
                    <button
                      type="button"
                      disabled={connectingGoogleYouTube}
                      onClick={onConnectYouTubeWithGoogle}
                      className="w-full px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2419] text-white hover:bg-[#2D6A4F] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <LogIn className="w-3.5 h-3.5 text-[#F4A522]" />
                      <span>
                        {connectingGoogleYouTube
                          ? 'Authorizing Google...'
                          : p.state === 'token_expired'
                            ? 'Reconnect Google (YouTube)'
                            : 'Sign in with Google (YouTube)'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={connectingPlatform === p.platform}
                    onClick={() => onConnectPlatform(p.platform)}
                    className={`w-full px-3 py-1.5 text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors ${
                      p.envConfigured && p.platform !== 'youtube'
                        ? 'bg-[#2D6A4F] text-white hover:bg-[#0F2419]'
                        : 'bg-white border border-[#0F2419]/15 text-[#0F2419] hover:bg-[#EDE5D8]'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>
                      {connectingPlatform === p.platform
                        ? 'Waiting for OAuth...'
                        : p.envConfigured
                          ? p.state === 'token_expired'
                            ? `Reconnect ${platformLabel(p.platform)}`
                            : `Connect ${platformLabel(p.platform)}`
                          : `Check ${platformLabel(p.platform)} Setup`}
                    </span>
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
