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
 * Initializes silent in-app OTA updates on Capacitor native Android.
 * Always calls notifyAppReady() immediately so newly installed bundles never roll back.
 * Checks the GitHub Pages update.json manifest quietly in the background without ever blocking offline usage.
 */
export async function initLiveUpdater(
  onUpdateReady?: (applyNow: ApplyUpdateHandler, version: string) => void,
): Promise<void> {
  if (initialized) return;
  initialized = true;

  if (!Capacitor.isNativePlatform()) {
    return;
  }

  // Must confirm readiness promptly on every native launch to prevent rollback
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // Ignore if plugin unavailable
  }

  const manifestUrl = import.meta.env.VITE_OTA_MANIFEST_URL as string | undefined;
  const currentBuild = Number(import.meta.env.VITE_APP_BUILD_NUMBER || 0);

  if (!manifestUrl || !Number.isFinite(currentBuild) || currentBuild <= 0) {
    return;
  }

  // Defer background network check slightly so startup video and 3D scene load smoothly
  window.setTimeout(() => {
    void checkAndDownloadUpdate(manifestUrl, currentBuild, onUpdateReady);
  }, 3000);
}

async function checkAndDownloadUpdate(
  manifestUrl: string,
  currentBuild: number,
  onUpdateReady?: (applyNow: ApplyUpdateHandler, version: string) => void,
): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(manifestUrl, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) return;

    const remote = (await res.json()) as Partial<RemoteManifest>;
    if (
      typeof remote.buildNumber !== 'number' ||
      remote.buildNumber <= currentBuild ||
      typeof remote.version !== 'string' ||
      typeof remote.bundleUrl !== 'string'
    ) {
      return;
    }

    // Avoid re-downloading if already running or already queued locally
    const current = await CapacitorUpdater.current().catch(() => null);
    if (current?.bundle?.version === remote.version) {
      return;
    }

    const listed = await CapacitorUpdater.list().catch(() => ({ bundles: [] }));
    const existing = listed.bundles.find(
      (b) => b.version === remote.version && b.status === 'success',
    );

    if (existing) {
      await CapacitorUpdater.next({ id: existing.id });
      onUpdateReady?.(
        () => CapacitorUpdater.set({ id: existing.id }),
        remote.version,
      );
      return;
    }

    const downloaded = await CapacitorUpdater.download({
      url: remote.bundleUrl,
      version: remote.version,
    });

    await CapacitorUpdater.next({ id: downloaded.id });
    onUpdateReady?.(
      () => CapacitorUpdater.set({ id: downloaded.id }),
      remote.version,
    );
  } catch {
    // Silent failure when offline or endpoint unreachable
  } finally {
    window.clearTimeout(timer);
  }
}
