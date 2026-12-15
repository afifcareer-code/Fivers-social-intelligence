import type { Platform } from '../types/uripTani';

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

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
  let cleaned = false;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
    window.removeEventListener('message', handleMessage);
    callbacks.onDone();
  };

  const handleMessage = (event: MessageEvent) => {
    if (!isTrustedOAuthOrigin(event.origin)) return;
    if (!popup || event.source !== popup) return;
    const data = event.data as { type?: string; platform?: Platform; error?: string } | null;
    if (!data?.type) return;

    if (data.type === 'OAUTH_AUTH_SUCCESS') {
      cleanup();
      callbacks.onSuccess(data.platform ?? platform);
    } else if (data.type === 'OAUTH_AUTH_ERROR') {
      cleanup();
      callbacks.onError(data.error || `Failed to authenticate ${platform}.`);
    }
  };

  window.addEventListener('message', handleMessage);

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
      cleanup();
      // Re-check session status in case COOP severed window.opener
      try {
        const statusRes = await fetch('/api/oauth/status', { credentials: 'include' });
        if (statusRes.ok) {
          const statusData = (await statusRes.json()) as {
            platforms?: Array<{ platform: Platform; connected?: boolean }>;
          };
          const match = statusData.platforms?.find((p) => p.platform === platform);
          if (match?.connected) {
            callbacks.onSuccess(platform);
          }
        }
      } catch {
        // Ignore transient status errors on manual popup close
      }
    }, 500);
  } catch (err) {
    cleanup();
    callbacks.onError(
      err instanceof Error ? err.message : `Unable to start OAuth for ${platform}.`
    );
  }

  return cleanup;
}
