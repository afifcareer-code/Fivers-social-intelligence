import type { Platform } from '../types/uripTani';

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

const OAUTH_CHANNEL = 'uriptani_oauth';
const LATE_RESULT_WINDOW_MS = 10 * 60 * 1000;

type OAuthResultMessage = { type?: string; platform?: Platform; error?: string } | null;

export interface OAuthPopupCallbacks {
  onSuccess: (platform: Platform) => void;
  onError: (message: string) => void;
  onDone: () => void;
}

export async function launchPlatformOAuthPopup(
  platform: Platform,
  callbacks: OAuthPopupCallbacks
): Promise<() => void> {
  let popup: Window | null = null;
  let pollTimer: number | null = null;
  let lateTimer: number | null = null;
  let cleaned = false;
  let doneReported = false;
  const channel =
    typeof BroadcastChannel === 'function' ? new BroadcastChannel(OAUTH_CHANNEL) : null;

  const stopPolling = () => {
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  const reportDone = () => {
    if (doneReported) return;
    doneReported = true;
    callbacks.onDone();
  };

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    stopPolling();
    if (lateTimer !== null) window.clearTimeout(lateTimer);
    window.removeEventListener('message', handleMessage);
    channel?.close();
    reportDone();
  };

  const handleResult = (data: OAuthResultMessage) => {
    if (cleaned || !data?.type) return;
    if (data.platform && data.platform !== platform) return;
    if (data.type === 'OAUTH_AUTH_SUCCESS') {
      cleanup();
      callbacks.onSuccess(platform);
    } else if (data.type === 'OAUTH_AUTH_ERROR') {
      cleanup();
      callbacks.onError(data.error || `Failed to authenticate ${platform}.`);
    }
  };

  const handleMessage = (event: MessageEvent) => {
    if (!isTrustedOAuthOrigin(event.origin)) return;
    if (!popup || event.source !== popup) return;
    handleResult(event.data as OAuthResultMessage);
  };

  window.addEventListener('message', handleMessage);
  // Only same-origin pages can post here, so no extra origin check is needed.
  if (channel) {
    channel.onmessage = (event) => handleResult(event.data as OAuthResultMessage);
  }

  try {
    const res = await fetch(`/api/oauth/${platform}/start`, {
      credentials: 'include',
    });
    const data = (await res.json()) as {
      configured?: boolean;
      authUrl?: string;
      error?: string;
      missingEnvVars?: string[];
      callbackUrl?: string;
    };

    if (!res.ok || data.configured === false || !data.authUrl) {
      const missingList = data.missingEnvVars?.length
        ? ` Missing env vars: ${data.missingEnvVars.join(', ')}.`
        : '';
      const cbNote = data.callbackUrl ? ` Callback URI: ${data.callbackUrl}` : '';
      cleanup();
      callbacks.onError(`${data.error || 'OAuth is not configured.'}${missingList}${cbNote}`);
      return cleanup;
    }

    popup = window.open(data.authUrl, `oauth_${platform}`, 'width=620,height=720');
    if (!popup) {
      cleanup();
      callbacks.onError('Popup was blocked by the browser. Please allow popups for this site.');
      return cleanup;
    }

    pollTimer = window.setInterval(async () => {
      if (!popup || !popup.closed) return;
      stopPolling();
      // "closed" is also reported when the provider's page cuts the link to this window
      // while the user is still logging in. So check once, then keep listening for a while.
      try {
        const statusRes = await fetch('/api/oauth/status', { credentials: 'include' });
        if (statusRes.ok) {
          const statusData = (await statusRes.json()) as {
            platforms?: Array<{ platform: Platform; connected?: boolean }>;
          };
          const match = statusData.platforms?.find((p) => p.platform === platform);
          if (match?.connected) {
            handleResult({ type: 'OAUTH_AUTH_SUCCESS', platform });
            return;
          }
        }
      } catch {
        // Ignore transient status errors on manual popup close
      }
      if (cleaned) return;
      reportDone();
      lateTimer = window.setTimeout(cleanup, LATE_RESULT_WINDOW_MS);
    }, 500);
  } catch (err) {
    cleanup();
    callbacks.onError(
      err instanceof Error ? err.message : `Unable to start OAuth for ${platform}.`
    );
  }

  return cleanup;
}
