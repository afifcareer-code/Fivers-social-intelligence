import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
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
  connectingPlatform: Platform | null;
  connectingGoogleYouTube?: boolean;
  oauthFeedback: string | null;
  onRunHealthCheck: () => void;
  onConnectPlatform: (platform: Platform) => void;
  onConnectYouTubeWithGoogle?: () => void;
  onDisconnectPlatform: (platform: Platform) => void;
  onSwitchToDemo: () => void;
  onOpenGuide?: () => void;
}

export function LiveDiagnosticsPanel({
  diagnostics,
  checkingHealth,
  connectingPlatform,
  connectingGoogleYouTube = false,
  oauthFeedback,
  onRunHealthCheck,
  onConnectPlatform,
  onConnectYouTubeWithGoogle,
  onDisconnectPlatform,
  onSwitchToDemo,
  onOpenGuide,
}: LiveDiagnosticsPanelProps) {
  const connectedCount =
    diagnostics?.platforms.filter((p) => p.oauthConnected).length ?? 0;

  const geminiBadgeText =
    diagnostics?.geminiReachable === true
      ? 'LIVE OK'
      : diagnostics?.geminiReachable === false
        ? 'UNAVAILABLE'
        : diagnostics?.geminiConfigured
          ? 'READY'
          : 'NOT CONFIGURED';

  const geminiBadgeColor =
    diagnostics?.geminiReachable === false || diagnostics?.geminiConfigured === false
      ? 'text-[#B91C1C]'
      : 'text-[#2D6A4F]';

  return (
    <section
      aria-label="Live integration diagnostics"
      className="bg-white border border-[#0F2419]/12 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#2D6A4F]" />
            <h2 className="text-base font-bold font-display text-[#0F2419]">
              Live System &amp; API Diagnostics ({connectedCount}/3 Platforms Connected)
            </h2>
          </div>
          <p className="text-xs text-[#4A5D52]">
            Real runtime status across Gemini AI and official social platform connectors — showing exactly what is active vs waiting for credentials or Sign-In.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={checkingHealth}
            onClick={onRunHealthCheck}
            className="px-3.5 py-2 bg-[#2D6A4F] text-white text-xs font-semibold rounded-lg hover:bg-[#0F2419] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
            <span>{checkingHealth ? 'Checking Live APIs...' : 'Run Live Health Check'}</span>
          </button>
          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="px-3.5 py-2 text-xs font-medium bg-[#FAF7F2] border border-[#0F2419]/15 text-[#0F2419] rounded-lg hover:bg-[#EDE5D8] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#2D6A4F]" />
              <span>API Setup Guide</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSwitchToDemo}
            className="px-3.5 py-2 text-xs font-medium border border-[#0F2419]/15 text-[#0F2419] rounded-lg hover:bg-[#FAF7F2] whitespace-nowrap"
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

      {/* Gemini AI Health Row */}
      <div className="bg-[#FAF7F2] border border-[#0F2419]/10 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          {diagnostics?.geminiReachable === false || diagnostics?.geminiConfigured === false ? (
            <XCircle className="w-4 h-4 text-[#B91C1C] shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] shrink-0" />
          )}
          <div className="min-w-0">
            <div className="font-semibold text-[#0F2419]">
              Gemini AI Analyst &amp; Strategy Engine (Server-side)
            </div>
            <div className="text-[#4A5D52] break-words">
              {diagnostics?.geminiError
                ? diagnostics.geminiError
                : diagnostics?.geminiReachable === true
                  ? `Verified live response in ${diagnostics.geminiLatencyMs}ms`
                  : diagnostics?.geminiConfigured
                    ? 'Server API key configured — click "Run Live Health Check" to verify live latency'
                    : 'Checking server status...'}
            </div>
          </div>
        </div>
        <span className={`font-mono-num font-semibold shrink-0 ${geminiBadgeColor}`}>
          {geminiBadgeText}
        </span>
      </div>

      {/* Per-Platform Live Connector Diagnostics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {(diagnostics?.platforms ?? []).map((p) => {
          const isReady = p.state === 'ready_synced' || p.state === 'connected_pending_sync';
          const isError = p.state === 'sync_error';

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
                          : p.state === 'needs_oauth'
                            ? 'Needs OAuth Login'
                            : p.state === 'sync_error'
                              ? 'API Error'
                              : p.platform === 'youtube'
                                ? 'Google Sign-In / Secrets'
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
                    {p.oauthConnected ? 'Active' : 'Not authenticated'}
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
                <button
                  type="button"
                  onClick={() => onDisconnectPlatform(p.platform)}
                  className="w-full px-3 py-1.5 text-xs font-medium border border-[#0F2419]/15 rounded-lg text-[#0F2419] hover:bg-white transition-colors"
                >
                  Disconnect {platformLabel(p.platform)}
                </button>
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
                          ? `Connect ${platformLabel(p.platform)}`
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
