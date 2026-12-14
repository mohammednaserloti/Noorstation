
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

interface RemoteManifest {
  version: string;
  buildNumber: number;
  bundleUrl: string;
}

export type ApplyUpdateHandler = () => Promise<void>;

let initialized = false;
let updateDownloaded = false;

/**
 * Initializes OTA updates on native platforms.
 * Downloads updates silently and applies them only
 * when the user presses the update button.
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

  // Confirm current bundle readiness immediately.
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
    const res = await fetch(manifestUrl, {
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!res.ok) return;

    const remote = (await res.json()) as Partial<RemoteManifest>;

    if (
      !Number.isSafeInteger(remote.buildNumber) ||
      remote.buildNumber! <= currentBuild ||
      typeof remote.version !== 'string' ||
      !remote.version.trim() ||
      typeof remote.bundleUrl !== 'string' ||
      !remote.bundleUrl.startsWith('https://')
    ) {
      return;
    }

    // Check whether this version is already active.
    const current = await CapacitorUpdater.current()
      .catch(() => null);

    if (current?.bundle?.version === remote.version) {
      return;
    }

    // Check whether this version is already downloaded.
    const listed = await CapacitorUpdater.list()
      .catch(() => ({ bundles: [] }));

    const existing = listed.bundles.find(
      (bundle) =>
        bundle.version === remote.version &&
        bundle.status === 'success',
    );

    if (existing) {
      updateDownloaded = true;

      onUpdateReady?.(
        async () => {
          if (!updateDownloaded) return;

          await CapacitorUpdater.set({
            id: existing.id,
          });

          updateDownloaded = false;
        },
        remote.version,
      );

      return;
    }

    // Download update without activating it.
    const downloaded = await CapacitorUpdater.download({
      url: remote.bundleUrl,
      version: remote.version,
    });

    updateDownloaded = true;

    // Wait for user confirmation before applying.
    onUpdateReady?.(
      async () => {
        if (!updateDownloaded) return;

        await CapacitorUpdater.set({
          id: downloaded.id,
        });

        updateDownloaded = false;
      },
      remote.version,
    );

  } catch (error) {
    console.error('OTA update check failed:', error);
  } finally {
    window.clearTimeout(timer);
  }
}
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

interface RemoteManifest {
  version: string;
  buildNumber: number;
  bundleUrl: string;
}

export type ApplyUpdateHandler = () => Promise<void>;

let initialized = false;
let updateDownloaded = false;

/**
 * Initializes OTA updates on native platforms.
 * Downloads updates silently and applies them only
 * when the user presses the update button.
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

  // Confirm current bundle readiness immediately.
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
    const res = await fetch(manifestUrl, {
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!res.ok) return;

    const remote = (await res.json()) as Partial<RemoteManifest>;

    if (
      !Number.isSafeInteger(remote.buildNumber) ||
      remote.buildNumber! <= currentBuild ||
      typeof remote.version !== 'string' ||
      !remote.version.trim() ||
      typeof remote.bundleUrl !== 'string' ||
      !remote.bundleUrl.startsWith('https://')
    ) {
      return;
    }

    // Check whether this version is already active.
    const current = await CapacitorUpdater.current()
      .catch(() => null);

    if (current?.bundle?.version === remote.version) {
      return;
    }

    // Check whether this version is already downloaded.
    const listed = await CapacitorUpdater.list()
      .catch(() => ({ bundles: [] }));

    const existing = listed.bundles.find(
      (bundle) =>
        bundle.version === remote.version &&
        bundle.status === 'success',
    );

    if (existing) {
      updateDownloaded = true;

      onUpdateReady?.(
        async () => {
          if (!updateDownloaded) return;

          await CapacitorUpdater.set({
            id: existing.id,
          });

          updateDownloaded = false;
        },
        remote.version,
      );

      return;
    }

    // Download update without activating it.
    const downloaded = await CapacitorUpdater.download({
      url: remote.bundleUrl,
      version: remote.version,
    });

    updateDownloaded = true;

    // Wait for user confirmation before applying.
    onUpdateReady?.(
      async () => {
        if (!updateDownloaded) return;

        await CapacitorUpdater.set({
          id: downloaded.id,
        });

        updateDownloaded = false;
      },
      remote.version,
    );

  } catch (error) {
    console.error('OTA update check failed:', error);
  } finally {
    window.clearTimeout(timer);
  }
}
