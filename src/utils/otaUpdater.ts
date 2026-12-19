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

export type OtaCheckState =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'update_ready'
  | 'up_to_date'
  | 'unconfigured'
  | 'offline'
  | 'error';

export interface OtaCheckStatus {
  state: OtaCheckState;
  messageAr: string;
  currentBuild: number;
  manifestUrl?: string;
  remoteVersion?: string;
  remoteBuild?: number;
}

let initialized = false;
let isChecking = false;
let pollTimerId: number | null = null;
let lastCallback: ((info: OtaUpdateInfo) => void) | undefined;
const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000; // Every 4 hours while open

function getOtaEnv(): { manifestUrl?: string; currentBuild: number } {
  const rawUrl = import.meta.env.VITE_OTA_MANIFEST_URL as string | undefined;
  const manifestUrl = rawUrl && rawUrl.trim().startsWith('https://') ? rawUrl.trim() : undefined;
  const currentBuild = Number(import.meta.env.VITE_APP_BUILD_NUMBER || 0);
  return {
    manifestUrl,
    currentBuild: Number.isSafeInteger(currentBuild) && currentBuild > 0 ? currentBuild : 0,
  };
}

function withCacheBuster(url: string, key: string, val: string | number): string {
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}${key}=${encodeURIComponent(String(val))}`;
}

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

export function getInitialOtaStatus(): OtaCheckStatus {
  const { manifestUrl, currentBuild } = getOtaEnv();
  if (!manifestUrl || currentBuild <= 0) {
    return {
      state: 'unconfigured',
      currentBuild,
      manifestUrl,
      messageAr:
        'هذا الإصدار لا يحتوي رابط تحديثات OTA (يظهر الرابط تلقائياً داخل ملف APK المبني عبر GitHub Actions).',
    };
  }
  return {
    state: 'idle',
    currentBuild,
    manifestUrl,
    messageAr: `رقم البناء المثبّت: #${currentBuild} — جاهز لفحص التحديثات.`,
  };
}

/**
 * Initializes OTA updates on native platforms and update notification checks on web.
 * Downloads native updates in the background and alerts the phone with an OS notification.
 * Applies updates only when the user presses the button.
 */
export async function initLiveUpdater(
  onUpdateReady?: (info: OtaUpdateInfo) => void,
): Promise<void> {
  lastCallback = onUpdateReady;
  if (initialized) return;
  initialized = true;

  if (Capacitor.isNativePlatform()) {
    try {
      await CapacitorUpdater.notifyAppReady();
    } catch (error) {
      console.error('OTA readiness error:', error);
    }
  }

  const { manifestUrl, currentBuild } = getOtaEnv();
  if (!manifestUrl || currentBuild <= 0) {
    return;
  }

  const runCheck = () => {
    void checkAndDownloadUpdate(manifestUrl, currentBuild, lastCallback);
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

/**
 * Manual check triggered by the user from inside the Updates modal.
 * Returns detailed Arabic status explaining whether an update is ready, up-to-date, or why checking failed.
 */
export async function checkForUpdatesNow(
  onProgress?: (status: OtaCheckStatus) => void,
  onUpdateReady?: (info: OtaUpdateInfo) => void,
): Promise<OtaCheckStatus> {
  const { manifestUrl, currentBuild } = getOtaEnv();
  if (!manifestUrl || currentBuild <= 0) {
    const status = getInitialOtaStatus();
    onProgress?.(status);
    return status;
  }

  if (onUpdateReady) lastCallback = onUpdateReady;

  const checkingStatus: OtaCheckStatus = {
    state: 'checking',
    currentBuild,
    manifestUrl,
    messageAr: 'جاري الاتصال بخادم التحديثات...',
  };
  onProgress?.(checkingStatus);

  const result = await checkAndDownloadUpdate(
    manifestUrl,
    currentBuild,
    onUpdateReady || lastCallback,
    onProgress,
  );
  onProgress?.(result);
  return result;
}

async function checkAndDownloadUpdate(
  manifestUrl: string,
  currentBuild: number,
  onUpdateReady?: (info: OtaUpdateInfo) => void,
  onProgress?: (status: OtaCheckStatus) => void,
): Promise<OtaCheckStatus> {
  if (isChecking) {
    return {
      state: 'checking',
      currentBuild,
      manifestUrl,
      messageAr: 'يوجد فحص تحديثات قيد التنفيذ بالفعل...',
    };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      state: 'offline',
      currentBuild,
      manifestUrl,
      messageAr: 'لا يوجد اتصال بالإنترنت حالياً. أعد المحاولة عند توفر الشبكة.',
    };
  }

  isChecking = true;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 20000);

  try {
    const bustUrl = withCacheBuster(manifestUrl, 't', Date.now());
    const response = await fetch(bustUrl, {
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      if (response.status === 404) {
        return {
          state: 'error',
          currentBuild,
          manifestUrl,
          messageAr:
            'ملف التحديثات غير موجود على GitHub Pages (خطأ 404). تأكد من تفعيل Settings > Pages > Source: GitHub Actions ثم إعادة تشغيل البناء.',
        };
      }
      return {
        state: 'error',
        currentBuild,
        manifestUrl,
        messageAr: `تعذر قراءة ملف التحديثات (رمز الخادم: ${response.status}).`,
      };
    }

    const remote = (await response.json()) as Partial<RemoteManifest>;
    const remoteBuildNumber = remote.buildNumber;

    if (
      typeof remoteBuildNumber !== 'number' ||
      !Number.isSafeInteger(remoteBuildNumber) ||
      typeof remote.version !== 'string' ||
      !remote.version.trim() ||
      typeof remote.bundleUrl !== 'string' ||
      !remote.bundleUrl.startsWith('https://')
    ) {
      return {
        state: 'error',
        currentBuild,
        manifestUrl,
        messageAr: 'صيغة ملف التحديثات (update.json) غير صالحة.',
      };
    }

    if (remoteBuildNumber <= currentBuild) {
      return {
        state: 'up_to_date',
        currentBuild,
        manifestUrl,
        remoteVersion: remote.version.trim(),
        remoteBuild: remoteBuildNumber,
        messageAr: `أنت تستخدم أحدث نسخة متاحة (البناء #${currentBuild} — الإصدار المنشور #${remoteBuildNumber}).`,
      };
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
      return {
        state: 'update_ready',
        currentBuild,
        manifestUrl,
        remoteVersion: validRemote.version,
        remoteBuild: validRemote.buildNumber,
        messageAr: `يتوفر تحديث جديد (${validRemote.version}) — اضغط «تطبيق التحديث الآن».`,
      };
    }

    // Check the currently active bundle on native Android.
    const current = await CapacitorUpdater.current().catch(() => null);
    if (current?.bundle?.version === validRemote.version) {
      return {
        state: 'up_to_date',
        currentBuild,
        manifestUrl,
        remoteVersion: validRemote.version,
        remoteBuild: validRemote.buildNumber,
        messageAr: `تم تطبيق أحدث تحديث بالفعل (${validRemote.version}).`,
      };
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
      return {
        state: 'update_ready',
        currentBuild,
        manifestUrl,
        remoteVersion: validRemote.version,
        remoteBuild: validRemote.buildNumber,
        messageAr: `التحديث (${validRemote.version}) محمّل وجاهز للتطبيق الآن!`,
      };
    }

    onProgress?.({
      state: 'downloading',
      currentBuild,
      manifestUrl,
      remoteVersion: validRemote.version,
      remoteBuild: validRemote.buildNumber,
      messageAr: `تم العثور على التحديث (${validRemote.version}) — جاري التحميل في الخلفية...`,
    });

    // Clear the manifest fetch timeout before downloading the larger zip bundle
    window.clearTimeout(timer);

    const downloadUrl = withCacheBuster(validRemote.bundleUrl, 'b', validRemote.buildNumber);
    const downloaded = await CapacitorUpdater.download({
      url: downloadUrl,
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

    return {
      state: 'update_ready',
      currentBuild,
      manifestUrl,
      remoteVersion: validRemote.version,
      remoteBuild: validRemote.buildNumber,
      messageAr: `اكتمل تحميل التحديث (${validRemote.version}) — اضغط «تطبيق التحديث الآن».`,
    };
  } catch (error) {
    console.error('OTA update check failed:', error);
    const rawMsg = error instanceof Error ? error.message : 'خطأ غير معروف';
    const isAbort = error instanceof Error && error.name === 'AbortError';
    return {
      state: 'error',
      currentBuild,
      manifestUrl,
      messageAr: isAbort
        ? 'انتهت مهلة الاتصال بخادم التحديثات. تحقق من سرعة الإنترنت ثم أعد المحاولة.'
        : `تعذر جلب التحديث: ${rawMsg}`,
    };
  } finally {
    window.clearTimeout(timer);
    isChecking = false;
  }
}
