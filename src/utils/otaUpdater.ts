import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { notifyPhoneAboutUpdate } from './updateNotifications';

export interface RemoteUpdateNote {
  title: string;
  detail: string;
}

interface RemoteManifest {
  version: string;
  buildNumber: number;
  bundleUrl: string;
  releaseTitle?: string;
  releaseSummary?: string;
  releaseDate?: string;
  notes?: RemoteUpdateNote[];
}

export type ApplyUpdateHandler = () => Promise<void>;

export interface OtaUpdateInfo {
  version: string;
  buildNumber?: number;
  releaseTitle?: string;
  releaseSummary?: string;
  releaseDate?: string;
  notes?: RemoteUpdateNote[];
  apply: ApplyUpdateHandler;
}

let initialized = false;
let isChecking = false;
let pollTimerId: number | null = null;
const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000; // Every 4 hours while open

function sanitizeNotes(raw: unknown): RemoteUpdateNote[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned: RemoteUpdateNote[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === 'object' &&
      'title' in item &&
      'detail' in item &&
      typeof item.title === 'string' &&
      typeof item.detail === 'string' &&
      item.title.trim() &&
      item.detail.trim()
    ) {
      cleaned.push({
        title: item.title.trim().slice(0, 140),
        detail: item.detail.trim().slice(0, 600),
      });
    }
  }
  return cleaned.length > 0 ? cleaned.slice(0, 20) : undefined;
}

function buildNotificationCopy(remote: RemoteManifest): { title: string; body: string } {
  const title =
    typeof remote.releaseTitle === 'string' && remote.releaseTitle.trim()
      ? `تحديث جديد (${remote.version}): ${remote.releaseTitle.trim()}`.slice(0, 90)
      : `تحديث جديد لمحطة النور (${remote.version})`;
  const body =
    typeof remote.releaseSummary === 'string' && remote.releaseSummary.trim()
      ? remote.releaseSummary.trim().slice(0, 220)
      : 'تم تحميل التحديث الجديد في الخلفية. اضغط للاطلاع على تفاصيل التحديث وتطبيقه الآن.';
  return { title, body };
}

/**
 * Initializes OTA updates on native platforms and update notification checks on web.
 * Downloads native updates in the background and alerts the phone with an OS notification.
 * Applies updates only when the user presses the button.
 */
export async function initLiveUpdater(
  onUpdateReady?: (info: OtaUpdateInfo) => void,
): Promise<void> {
  if (initialized) return;
  initialized = true;

  if (Capacitor.isNativePlatform()) {
    try {
      await CapacitorUpdater.notifyAppReady();
    } catch (error) {
      console.error('OTA readiness error:', error);
    }
  }

  const manifestUrl = import.meta.env.VITE_OTA_MANIFEST_URL as string | undefined;
  const currentBuild = Number(import.meta.env.VITE_APP_BUILD_NUMBER || 0);

  if (!manifestUrl || !Number.isSafeInteger(currentBuild) || currentBuild <= 0) {
    return;
  }

  const runCheck = () => {
    void checkAndDownloadUpdate(manifestUrl, currentBuild, onUpdateReady);
  };

  // Check shortly after startup
  window.setTimeout(runCheck, 3000);

  // Re-check whenever user brings the app back to the foreground
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      runCheck();
    }
  });

  // Periodic background check while the app remains open
  if (pollTimerId === null) {
    pollTimerId = window.setInterval(runCheck, CHECK_INTERVAL_MS);
  }
}

async function checkAndDownloadUpdate(
  manifestUrl: string,
  currentBuild: number,
  onUpdateReady?: (info: OtaUpdateInfo) => void,
): Promise<void> {
  if (isChecking) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }

  isChecking = true;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(manifestUrl, {
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) return;

    const remote = (await response.json()) as Partial<RemoteManifest>;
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

    const validRemote: RemoteManifest = {
      version: remote.version.trim(),
      buildNumber: remoteBuildNumber,
      bundleUrl: remote.bundleUrl,
      releaseTitle: typeof remote.releaseTitle === 'string' ? remote.releaseTitle.trim() : undefined,
      releaseSummary:
        typeof remote.releaseSummary === 'string' ? remote.releaseSummary.trim() : undefined,
      releaseDate: typeof remote.releaseDate === 'string' ? remote.releaseDate.trim() : undefined,
      notes: sanitizeNotes(remote.notes),
    };

    const notifCopy = buildNotificationCopy(validRemote);

    if (!Capacitor.isNativePlatform()) {
      // On web browsers, surface the update info & send notification, reload on apply.
      onUpdateReady?.({
        version: validRemote.version,
        buildNumber: validRemote.buildNumber,
        releaseTitle: validRemote.releaseTitle,
        releaseSummary: validRemote.releaseSummary,
        releaseDate: validRemote.releaseDate,
        notes: validRemote.notes,
        apply: async () => {
          window.location.reload();
        },
      });
      await notifyPhoneAboutUpdate({
        version: validRemote.version,
        title: notifCopy.title,
        body: notifCopy.body,
      });
      return;
    }

    // Check the currently active bundle on native Android.
    const current = await CapacitorUpdater.current().catch(() => null);
    if (current?.bundle?.version === validRemote.version) {
      return;
    }

    // Check whether this version was downloaded before.
    const listed = await CapacitorUpdater.list().catch(() => ({ bundles: [] }));
    const existing = listed.bundles.find(
      (bundle) => bundle.version === validRemote.version && bundle.status === 'success',
    );

    if (existing) {
      onUpdateReady?.({
        version: validRemote.version,
        buildNumber: validRemote.buildNumber,
        releaseTitle: validRemote.releaseTitle,
        releaseSummary: validRemote.releaseSummary,
        releaseDate: validRemote.releaseDate,
        notes: validRemote.notes,
        apply: async () => {
          await CapacitorUpdater.set({ id: existing.id });
        },
      });
      await notifyPhoneAboutUpdate({
        version: validRemote.version,
        title: notifCopy.title,
        body: notifCopy.body,
      });
      return;
    }

    // Download the update silently without interrupting the operator.
    const downloaded = await CapacitorUpdater.download({
      url: validRemote.bundleUrl,
      version: validRemote.version,
    });

    onUpdateReady?.({
      version: validRemote.version,
      buildNumber: validRemote.buildNumber,
      releaseTitle: validRemote.releaseTitle,
      releaseSummary: validRemote.releaseSummary,
      releaseDate: validRemote.releaseDate,
      notes: validRemote.notes,
      apply: async () => {
        await CapacitorUpdater.set({ id: downloaded.id });
      },
    });

    await notifyPhoneAboutUpdate({
      version: validRemote.version,
      title: notifCopy.title,
      body: notifCopy.body,
    });
  } catch (error) {
    console.error('OTA update check failed:', error);
  } finally {
    window.clearTimeout(timer);
    isChecking = false;
  }
}
