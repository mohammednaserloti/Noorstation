
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

interface RemoteManifest {
  version: string;
  buildNumber: number;
  bundleUrl: string;
}

export type ApplyUpdateHandler = () => Promise<void>;

let initialized = false;

/**
 * Initializes OTA updates on native platforms.
 * Downloads updates in the background.
 * Applies updates only when the user presses the button.
 */
export async function initLiveUpdater(
  onUpdateReady?: (
    applyNow: ApplyUpdateHandler,
    version: string,
  ) => void,
): Promise<void> {
  if (initialized) return;
  initialized = true;

  if (!Capacitor.isNativePlatform()) return;

  // Confirm that the current app bundle is ready.
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch (error) {
    console.error('OTA readiness error:', error);
  }

  const manifestUrl = import.meta.env
    .VITE_OTA_MANIFEST_URL as string | undefined;

  const currentBuild = Number(
    import.meta.env.VITE_APP_BUILD_NUMBER || 0,
  );

  if (
    !manifestUrl ||
    !Number.isSafeInteger(currentBuild) ||
    currentBuild <= 0
  ) {
    return;
  }

  // Check for updates after startup.
  window.setTimeout(() => {
    void checkAndDownloadUpdate(
      manifestUrl,
      currentBuild,
      onUpdateReady,
    );
  }, 3000);
}

async function checkAndDownloadUpdate(
  manifestUrl: string,
  currentBuild: number,
  onUpdateReady?: (
    applyNow: ApplyUpdateHandler,
    version: string,
  ) => void,
): Promise<void> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.onLine === false
  ) {
    return;
  }

  const controller = new AbortController();

  const timer = window.setTimeout(
    () => controller.abort(),
    8000,
  );

  try {
    const response = await fetch(manifestUrl, {
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) return;

    const remote =
      (await response.json()) as Partial<RemoteManifest>;

    const remoteBuildNumber = remote.buildNumber;

    if (
      typeof remoteBuildNumber !== 'number' ||
      !Number.isSafeInteger(remoteBuildNumber) ||
      remoteBuildNumber <= currentBuild ||
      typeof remote.version !== 'string' ||
      !remote.version.trim() ||
      typeof remote.bundleUrl !== 'string' ||
      !remote.bundleUrl.startsWith('https://')
    ) {
      return;
    }

    // Check the currently active bundle.
    const current = await CapacitorUpdater.current()
      .catch(() => null);

    if (current?.bundle?.version === remote.version) {
      return;
    }

    // Check whether this version was downloaded before.
    const listed = await CapacitorUpdater.list()
      .catch(() => ({ bundles: [] }));

    const existing = listed.bundles.find(
      (bundle) =>
        bundle.version === remote.version &&
        bundle.status === 'success',
    );

    if (existing) {
      onUpdateReady?.(
        async () => {
          await CapacitorUpdater.set({
            id: existing.id,
          });
        },
        remote.version,
      );

      return;
    }

    // Download the update without activating it.
    const downloaded = await CapacitorUpdater.download({
      url: remote.bundleUrl,
      version: remote.version,
    });

    // Show the update button only after download completes.
    onUpdateReady?.(
      async () => {
        await CapacitorUpdater.set({
          id: downloaded.id,
        });
      },
      remote.version,
    );

  } catch (error) {
    console.error('OTA update check failed:', error);
  } finally {
    window.clearTimeout(timer);
  }
}
