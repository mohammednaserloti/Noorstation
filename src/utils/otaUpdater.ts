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
  fallbackManifestUrl?: string;
  activeManifestUrl?: string;
  remoteVersion?: string;
  remoteBuild?: number;
}

type OtaStatusListener = (status: OtaCheckStatus) => void;

let initialized = false;
let isChecking = false;
let pollTimerId: number | null = null;
let lastCallback: ((info: OtaUpdateInfo) => void) | undefined;
let latestStatus: OtaCheckStatus | null = null;
const statusListeners = new Set<OtaStatusListener>();
const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000; // Every 4 hours while open

function getOtaEnv(): {
  manifestUrls: string[];
  manifestUrl?: string;
  fallbackManifestUrl?: string;
  currentBuild: number;
} {
  const rawPrimary = import.meta.env.VITE_OTA_MANIFEST_URL as string | undefined;
  const rawFallback = import.meta.env.VITE_OTA_FALLBACK_MANIFEST_URL as string | undefined;
  const manifestUrl =
    rawPrimary && rawPrimary.trim().startsWith('https://') ? rawPrimary.trim() : undefined;
  const fallbackManifestUrl =
    rawFallback && rawFallback.trim().startsWith('https://') ? rawFallback.trim() : undefined;

  const manifestUrls: string[] = [];
  if (manifestUrl) manifestUrls.push(manifestUrl);
  if (fallbackManifestUrl && fallbackManifestUrl !== manifestUrl) {
    manifestUrls.push(fallbackManifestUrl);
  }

  const currentBuild = Number(import.meta.env.VITE_APP_BUILD_NUMBER || 0);
  return {
    manifestUrls,
    manifestUrl,
    fallbackManifestUrl,
    currentBuild: Number.isSafeInteger(currentBuild) && currentBuild > 0 ? currentBuild : 0,
  };
}

function publishStatus(status: OtaCheckStatus): OtaCheckStatus {
  latestStatus = status;
  for (const listener of statusListeners) {
    try {
      listener(status);
    } catch {
      // Ignore individual subscriber errors
    }
  }
  return status;
}

export function subscribeOtaStatus(listener: OtaStatusListener): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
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
  if (latestStatus) return latestStatus;
  const { manifestUrls, manifestUrl, fallbackManifestUrl, currentBuild } = getOtaEnv();
  if (manifestUrls.length === 0 || currentBuild <= 0) {
    return {
      state: 'unconfigured',
      currentBuild,
      manifestUrl,
      fallbackManifestUrl,
      messageAr:
        'هذا الإصدار لا يحتوي رابط تحديثات OTA (يجب تثبيت أحدث ملف APK المبني من GitHub Actions مرة واحدة لتفعيل التحديثات التلقائية).',
    };
  }
  return {
    state: 'idle',
    currentBuild,
    manifestUrl,
    fallbackManifestUrl,
    messageAr: `رقم البناء المثبّت: #${currentBuild} — جاهز لفحص التحديثات.`,
  };
}

export interface ActiveBundleInfo {
  platform: 'android' | 'ios' | 'web';
  isNative: boolean;
  currentBuild: number;
  activeBundleId: string;
  activeBundleVersion: string;
  isBuiltin: boolean;
}

export async function getActiveNativeBundleInfo(): Promise<ActiveBundleInfo> {
  const { currentBuild } = getOtaEnv();
  const isNative = Capacitor.isNativePlatform();
  const platformName = Capacitor.getPlatform();
  const platform: ActiveBundleInfo['platform'] =
    platformName === 'android' ? 'android' : platformName === 'ios' ? 'ios' : 'web';
  if (!isNative) {
    return {
      platform,
      isNative: false,
      currentBuild,
      activeBundleId: 'web',
      activeBundleVersion: 'live-web',
      isBuiltin: true,
    };
  }
  try {
    const res = await CapacitorUpdater.current();
    const id = res?.bundle?.id || 'builtin';
    const version = res?.bundle?.version || 'builtin';
    return {
      platform,
      isNative: true,
      currentBuild,
      activeBundleId: id,
      activeBundleVersion: version,
      isBuiltin: id === 'builtin',
    };
  } catch {
    return {
      platform,
      isNative: true,
      currentBuild,
      activeBundleId: 'unknown',
      activeBundleVersion: 'unknown',
      isBuiltin: true,
    };
  }
}

export async function clearUiCacheAndReload(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {
    // Ignore cache API errors
  }
  if (Capacitor.isNativePlatform()) {
    try {
      await CapacitorUpdater.reset();
      return;
    } catch {
      // Fallback to normal reload
    }
  }
  window.location.reload();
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

  const { manifestUrls, manifestUrl, fallbackManifestUrl, currentBuild } = getOtaEnv();
  if (manifestUrls.length === 0 || currentBuild <= 0) {
    publishStatus(getInitialOtaStatus());
    return;
  }

  const runCheck = () => {
    void checkAndDownloadUpdate(
      manifestUrls,
      manifestUrl,
      fallbackManifestUrl,
      currentBuild,
      lastCallback,
    );
  };

  // Check shortly after startup
  window.setTimeout(runCheck, 2500);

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
  const { manifestUrls, manifestUrl, fallbackManifestUrl, currentBuild } = getOtaEnv();
  if (manifestUrls.length === 0 || currentBuild <= 0) {
    const status = publishStatus(getInitialOtaStatus());
    onProgress?.(status);
    return status;
  }

  if (onUpdateReady) lastCallback = onUpdateReady;

  const checkingStatus = publishStatus({
    state: 'checking',
    currentBuild,
    manifestUrl,
    fallbackManifestUrl,
    messageAr: 'جاري الاتصال بخادم التحديثات...',
  });
  onProgress?.(checkingStatus);

  const result = await checkAndDownloadUpdate(
    manifestUrls,
    manifestUrl,
    fallbackManifestUrl,
    currentBuild,
    onUpdateReady || lastCallback,
    onProgress,
  );
  onProgress?.(result);
  return result;
}

async function fetchValidManifestFromUrls(
  manifestUrls: string[],
  signal: AbortSignal,
): Promise<
  | { ok: true; remote: RemoteManifest; activeManifestUrl: string }
  | { ok: false; statusCode?: number; errorMessage: string; isAbort: boolean }
> {
  let lastStatusCode: number | undefined;
  let lastErrorMessage = 'تعذر الوصول إلى ملف التحديثات (update.json).';
  let lastIsAbort = false;

  for (const url of manifestUrls) {
    try {
      const bustUrl = withCacheBuster(url, 't', Date.now());
      const response = await fetch(bustUrl, {
        cache: 'no-store',
        signal,
      });

      if (!response.ok) {
        lastStatusCode = response.status;
        lastErrorMessage =
          response.status === 404
            ? 'ملف التحديثات غير موجود على الخادم (خطأ 404).'
            : `تعذر قراءة ملف التحديثات (رمز الخادم: ${response.status}).`;
        continue;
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
        lastStatusCode = undefined;
        lastErrorMessage = 'صيغة ملف التحديثات (update.json) غير صالحة.';
        continue;
      }

      return {
        ok: true,
        activeManifestUrl: url,
        remote: {
          version: remote.version.trim(),
          buildNumber: remoteBuildNumber,
          bundleUrl: remote.bundleUrl,
          releaseTitle:
            typeof remote.releaseTitle === 'string' ? remote.releaseTitle.trim() : undefined,
          releaseSummary:
            typeof remote.releaseSummary === 'string' ? remote.releaseSummary.trim() : undefined,
          releaseDate:
            typeof remote.releaseDate === 'string' ? remote.releaseDate.trim() : undefined,
          notes: sanitizeNotes(remote.notes),
        },
      };
    } catch (error) {
      const isAbort = error instanceof Error && error.name === 'AbortError';
      lastIsAbort = isAbort;
      lastErrorMessage = isAbort
        ? 'انتهت مهلة الاتصال بخادم التحديثات.'
        : error instanceof Error
          ? error.message
          : 'خطأ غير معروف';
      if (isAbort) break;
    }
  }

  return {
    ok: false,
    statusCode: lastStatusCode,
    errorMessage: lastErrorMessage,
    isAbort: lastIsAbort,
  };
}

async function checkAndDownloadUpdate(
  manifestUrls: string[],
  manifestUrl: string | undefined,
  fallbackManifestUrl: string | undefined,
  currentBuild: number,
  onUpdateReady?: (info: OtaUpdateInfo) => void,
  onProgress?: (status: OtaCheckStatus) => void,
): Promise<OtaCheckStatus> {
  if (isChecking) {
    return (
      latestStatus ?? {
        state: 'checking',
        currentBuild,
        manifestUrl,
        fallbackManifestUrl,
        messageAr: 'يوجد فحص تحديثات قيد التنفيذ بالفعل...',
      }
    );
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return publishStatus({
      state: 'offline',
      currentBuild,
      manifestUrl,
      fallbackManifestUrl,
      messageAr: 'لا يوجد اتصال بالإنترنت حالياً. أعد المحاولة عند توفر الشبكة.',
    });
  }

  isChecking = true;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 20000);

  try {
    const manifestResult = await fetchValidManifestFromUrls(manifestUrls, controller.signal);
    if (!manifestResult.ok) {
      const detail = manifestResult.isAbort
        ? 'انتهت مهلة الاتصال بخادم التحديثات. تحقق من سرعة الإنترنت ثم أعد المحاولة.'
        : manifestResult.statusCode === 404
          ? 'ملف التحديثات غير موجود على خوادم GitHub (خطأ 404). تأكد من أن المستودع عام (Public) وأن البناء الأخير قد اكتمل على الفرع الرئيسي.'
          : manifestResult.errorMessage;
      return publishStatus({
        state: 'error',
        currentBuild,
        manifestUrl,
        fallbackManifestUrl,
        messageAr: detail,
      });
    }

    const { remote: validRemote, activeManifestUrl } = manifestResult;

    if (validRemote.buildNumber <= currentBuild) {
      return publishStatus({
        state: 'up_to_date',
        currentBuild,
        manifestUrl,
        fallbackManifestUrl,
        activeManifestUrl,
        remoteVersion: validRemote.version,
        remoteBuild: validRemote.buildNumber,
        messageAr: `أنت تستخدم أحدث نسخة متاحة (البناء #${currentBuild} — الإصدار المنشور #${validRemote.buildNumber}).`,
      });
    }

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
      return publishStatus({
        state: 'update_ready',
        currentBuild,
        manifestUrl,
        fallbackManifestUrl,
        activeManifestUrl,
        remoteVersion: validRemote.version,
        remoteBuild: validRemote.buildNumber,
        messageAr: `يتوفر تحديث جديد (${validRemote.version}) — اضغط «تطبيق التحديث الآن».`,
      });
    }

    // Check the currently active bundle on native Android.
    const current = await CapacitorUpdater.current().catch(() => null);
    if (current?.bundle?.version === validRemote.version) {
      return publishStatus({
        state: 'up_to_date',
        currentBuild,
        manifestUrl,
        fallbackManifestUrl,
        activeManifestUrl,
        remoteVersion: validRemote.version,
        remoteBuild: validRemote.buildNumber,
        messageAr: `تم تطبيق أحدث تحديث بالفعل (${validRemote.version}).`,
      });
    }

    // Check whether this version was downloaded before (note: CapacitorUpdater stores freshly downloaded bundles as 'pending').
    const listed = await CapacitorUpdater.list().catch(() => ({ bundles: [] }));
    const existing = listed.bundles.find(
      (bundle) =>
        bundle.version === validRemote.version &&
        (bundle.status === 'pending' || bundle.status === 'success'),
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
      return publishStatus({
        state: 'update_ready',
        currentBuild,
        manifestUrl,
        fallbackManifestUrl,
        activeManifestUrl,
        remoteVersion: validRemote.version,
        remoteBuild: validRemote.buildNumber,
        messageAr: `التحديث (${validRemote.version}) محمّل وجاهز للتطبيق الآن!`,
      });
    }

    // Clean up any failed previous download attempt for the same version before retrying.
    for (const bad of listed.bundles) {
      if (bad.version === validRemote.version && bad.status === 'error') {
        await CapacitorUpdater.delete({ id: bad.id }).catch(() => undefined);
      }
    }

    const downloadingStatus = publishStatus({
      state: 'downloading',
      currentBuild,
      manifestUrl,
      fallbackManifestUrl,
      activeManifestUrl,
      remoteVersion: validRemote.version,
      remoteBuild: validRemote.buildNumber,
      messageAr: `تم العثور على التحديث (${validRemote.version}) — جاري التحميل في الخلفية...`,
    });
    onProgress?.(downloadingStatus);

    // Clear the manifest fetch timeout before downloading the larger zip bundle
    window.clearTimeout(timer);

    const downloadUrl = withCacheBuster(validRemote.bundleUrl, 'b', validRemote.buildNumber);
    const downloaded = await CapacitorUpdater.download({
      url: downloadUrl,
      version: validRemote.version,
    });

    if (downloaded.status === 'error') {
      await CapacitorUpdater.delete({ id: downloaded.id }).catch(() => undefined);
      throw new Error('فشل فك ضغط حزمة التحديث (bundle.zip) على الهاتف.');
    }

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

    return publishStatus({
      state: 'update_ready',
      currentBuild,
      manifestUrl,
      fallbackManifestUrl,
      activeManifestUrl,
      remoteVersion: validRemote.version,
      remoteBuild: validRemote.buildNumber,
      messageAr: `اكتمل تحميل التحديث (${validRemote.version}) — اضغط «تطبيق التحديث الآن».`,
    });
  } catch (error) {
    console.error('OTA update check failed:', error);
    const rawMsg = error instanceof Error ? error.message : 'خطأ غير معروف';
    const isAbort = error instanceof Error && error.name === 'AbortError';
    return publishStatus({
      state: 'error',
      currentBuild,
      manifestUrl,
      fallbackManifestUrl,
      messageAr: isAbort
        ? 'انتهت مهلة الاتصال بخادم التحديثات. تحقق من سرعة الإنترنت ثم أعد المحاولة.'
        : `تعذر جلب التحديث: ${rawMsg}`,
    });
  } finally {
    window.clearTimeout(timer);
    isChecking = false;
  }
}
