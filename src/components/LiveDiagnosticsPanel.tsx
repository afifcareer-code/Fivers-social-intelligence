import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Link2,
  LogIn,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type { LiveDiagnosticsReport, Platform } from '../types/uripTani';
import { platformLabel } from '../utils/formatters';
import { COPY, type Lang } from '../utils/i18n';

interface LiveDiagnosticsPanelProps {
  lang?: Lang;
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
  onSwitchToDemo?: () => void;
  onOpenGuide?: () => void;
}

const PLATFORM_DOTS: Record<Platform, string> = {
  tiktok: 'bg-cyan-500',
  instagram: 'bg-pink-500',
  youtube: 'bg-red-500',
  threads: 'bg-slate-800',
};

export function LiveDiagnosticsPanel({
  lang = 'id',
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
}: LiveDiagnosticsPanelProps) {
  const t = COPY[lang];
  const connectedCount =
    diagnostics?.platforms.filter((p) => p.oauthConnected).length ?? 0;

  return (
    <section
      aria-label={t.connections.heading}
      className="studio-card p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </span>
            <h2 className="text-base font-bold font-display text-slate-900">
              {t.connections.heading}
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              {t.connections.connectedCount(connectedCount, 5)}
            </span>
            {lastSyncedLabel && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                <Clock className="w-3 h-3 text-slate-500" />
                <span>{lastSyncedLabel}</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 max-w-2xl">
            {t.connections.subheading}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onToggleAutoSync && (
            <button
              type="button"
              onClick={onToggleAutoSync}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                autoSyncEnabled
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              {autoSyncEnabled ? t.connections.autoSyncOn : t.connections.autoSyncOff}
            </button>
          )}
          <button
            type="button"
            disabled={checkingHealth}
            onClick={onRunHealthCheck}
            className="px-3.5 py-1.5 bg-[#090E1A] text-white text-xs font-semibold rounded-xl hover:bg-emerald-500 hover:text-[#090E1A] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
            <span>{checkingHealth ? t.connections.checking : t.connections.checkBtn}</span>
          </button>
        </div>
      </div>

      {oauthFeedback && (
        <div
          role="status"
          className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800"
        >
          {oauthFeedback}
        </div>
      )}

      {/* 5-Platform Clean Connection Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
        {(diagnostics?.platforms ?? []).map((p) => {
          const isReady = p.state === 'ready_synced' || p.state === 'connected_pending_sync';
          const isError = p.state === 'sync_error' || p.state === 'token_expired';
          const isSyncingThis = syncingPlatform === p.platform;

          const statusLabel =
            p.state === 'ready_synced' || p.state === 'connected_pending_sync'
              ? t.status.connected
              : p.state === 'token_expired'
                ? t.status.expired
                : p.state === 'sync_error'
                  ? t.status.error
                  : p.state === 'needs_oauth'
                    ? t.status.disconnected
                    : t.status.setupNeeded;

          return (
            <article
              key={p.platform}
              className="border border-slate-200/80 rounded-2xl p-4 flex flex-col justify-between gap-3 bg-slate-50/50"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <span className={`w-2 h-2 rounded-full ${PLATFORM_DOTS[p.platform]}`} />
                      <span>{platformLabel(p.platform)}</span>
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {p.connectedHandle ?? p.expectedHandle}
                    </div>
                  </div>
                </div>

                <div
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                    isReady
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : isError
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  {isReady ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : isError ? (
                    <XCircle className="w-3 h-3" />
                  ) : (
                    <AlertTriangle className="w-3 h-3 text-amber-500" />
                  )}
                  <span>{statusLabel}</span>
                </div>

                {p.lastError && (
                  <p className="text-[11px] text-red-700 bg-red-50 border border-red-100 rounded-lg p-2 leading-snug">
                    {p.lastError}
                  </p>
                )}

                {/* Collapsible Developer Technical Details */}
                <details className="group pt-1">
                  <summary className="text-[10.5px] text-slate-400 hover:text-slate-600 cursor-pointer inline-flex items-center gap-1 list-none">
                    <ChevronDown className="w-3 h-3 transition-transform group-open:rotate-180" />
                    <span>{lang === 'id' ? 'Info teknis' : 'Tech info'}</span>
                  </summary>
                  <div className="mt-2 p-2 rounded-lg bg-white border border-slate-200 text-[10px] text-slate-500 space-y-1 break-all">
                    <div>
                      <span className="font-semibold text-slate-700">Server:</span>{' '}
                      {p.envConfigured ? 'Ready' : `Missing ${p.missingEnvVars.join(', ')}`}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Callback:</span>{' '}
                      <span className="font-mono-num">{p.callbackUrl}</span>
                    </div>
                  </div>
                </details>
              </div>

              {p.oauthConnected ? (
                <div className="grid grid-cols-2 gap-1.5">
                  {onSyncPlatform && (
                    <button
                      type="button"
                      disabled={isSyncingThis}
                      onClick={() => onSyncPlatform(p.platform)}
                      className="px-2 py-1.5 text-[11px] font-semibold rounded-lg bg-[#090E1A] text-white hover:bg-emerald-500 hover:text-[#090E1A] disabled:opacity-50 inline-flex items-center justify-center gap-1 transition-colors"
                    >
                      <RefreshCw className={`w-3 h-3 ${isSyncingThis ? 'animate-spin' : ''}`} />
                      <span>{t.status.syncAction}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDisconnectPlatform(p.platform)}
                    className={`px-2 py-1.5 text-[11px] font-medium border border-slate-200 rounded-lg text-slate-700 hover:bg-white transition-colors ${
                      onSyncPlatform ? '' : 'col-span-2'
                    }`}
                  >
                    {t.status.disconnectAction}
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {p.platform === 'youtube' && onConnectYouTubeWithGoogle && (
                    <button
                      type="button"
                      disabled={connectingGoogleYouTube}
                      onClick={onConnectYouTubeWithGoogle}
                      className="w-full px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-[#090E1A] text-white hover:bg-emerald-500 hover:text-[#090E1A] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <LogIn className="w-3 h-3" />
                      <span>{lang === 'id' ? 'Masuk Google' : 'Google Login'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={connectingPlatform === p.platform}
                    onClick={() => onConnectPlatform(p.platform)}
                    className={`w-full px-2.5 py-1.5 text-[11px] font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors ${
                      p.envConfigured
                        ? 'bg-emerald-500 text-[#090E1A] hover:bg-emerald-400'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Link2 className="w-3 h-3" />
                    <span>
                      {connectingPlatform === p.platform
                        ? '...'
                        : p.state === 'token_expired'
                          ? t.status.reconnectAction
                          : t.status.connectAction}
                    </span>
                  </button>
                </div>
              )}
            </article>
          );
        })}

        {/* 5th Platform Slot: Facebook (Coming Soon) */}
        <article className="border border-dashed border-slate-300 rounded-2xl p-4 flex flex-col justify-between gap-3 bg-slate-50/30">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <span className="w-2 h-2 rounded-full bg-blue-500" />
              <span>Facebook</span>
            </div>
            <div className="text-xs text-slate-500">Halaman Facebook</div>
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              <span>{t.status.comingSoon}</span>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              {t.connections.facebookNote}
            </p>
          </div>
          <button
            type="button"
            disabled
            className="w-full px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-slate-100 text-slate-400 cursor-not-allowed"
          >
            {t.status.comingSoon}
          </button>
        </article>
      </div>
    </section>
  );
}
