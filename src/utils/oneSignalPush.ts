import { Capacitor } from '@capacitor/core';
import OneSignal from 'onesignal-cordova-plugin';

export const ONESIGNAL_APP_ID = '386219b5-65eb-45ae-8c1e-e2e13204fb4a';
const PUSH_PROMPTED_KEY = 'noor_simu_onesignal_prompted_v1';
const WEB_SDK_URL = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';

export interface IncomingPushMessage {
  title: string;
  body: string;
  url?: string;
  version?: string;
  receivedAt: number;
}

export interface OneSignalPushCallbacks {
  onOpenUpdates?: (version?: string) => void;
  onMessage?: (msg: IncomingPushMessage) => void;
}

interface OneSignalWebSdk {
  init: (config: Record<string, unknown>) => Promise<void>;
  Notifications?: {
    permission?: boolean;
    requestPermission?: () => Promise<void>;
    addEventListener?: (
      event: string,
      cb: (event: Record<string, unknown>) => void,
    ) => void;
  };
}

declare global {
  interface Window {
    OneSignalDeferred?: Array<(sdk: OneSignalWebSdk) => void | Promise<void>>;
    OneSignal?: OneSignalWebSdk;
  }
}

let initialized = false;
let webSdkInjected = false;
let callbacksRef: OneSignalPushCallbacks = {};

function safeReadStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore quota / privacy mode errors
  }
}

function isSafeExternalUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function handlePushClickPayload(rawNotification: Record<string, unknown> | undefined): void {
  if (!rawNotification) return;

  const additionalData = (rawNotification.additionalData ?? rawNotification.data ?? {}) as Record<
    string,
    unknown
  >;
  const dataType = typeof additionalData.type === 'string' ? additionalData.type : '';
  const version = typeof additionalData.version === 'string' ? additionalData.version : undefined;

  if (dataType === 'OPEN_UPDATES_DIALOG') {
    callbacksRef.onOpenUpdates?.(version);
    return;
  }

  const title =
    typeof rawNotification.title === 'string' && rawNotification.title.trim()
      ? rawNotification.title.trim()
      : 'رسالة من إدارة محطة النور';
  const body =
    typeof rawNotification.body === 'string' ? rawNotification.body.trim() : '';
  const url = isSafeExternalUrl(rawNotification.launchURL ?? rawNotification.url ?? additionalData.url);

  if (body || title) {
    callbacksRef.onMessage?.({
      title,
      body: body || 'افتح التطبيق للاطلاع على التفاصيل.',
      url,
      version,
      receivedAt: Date.now(),
    });
  }
}

function initNativeOneSignal(): void {
  try {
    OneSignal.initialize(ONESIGNAL_APP_ID);

    OneSignal.Notifications.addEventListener('click', (event) => {
      const notif = event?.notification as unknown as Record<string, unknown> | undefined;
      handlePushClickPayload(notif);
    });

    // Prompt native Android users once after first launch so they actually receive broadcasts
    if (!safeReadStorage(PUSH_PROMPTED_KEY)) {
      window.setTimeout(() => {
        void (async () => {
          try {
            const alreadyAllowed = await OneSignal.Notifications.getPermissionAsync();
            safeWriteStorage(PUSH_PROMPTED_KEY, '1');
            if (!alreadyAllowed) {
              await OneSignal.Notifications.requestPermission(false);
            }
          } catch (err) {
            console.warn('OneSignal native permission prompt skipped:', err);
          }
        })();
      }, 2500);
    }
  } catch (err) {
    console.warn('OneSignal native init skipped:', err);
  }
}

function initWebOneSignal(): void {
  if (typeof window === 'undefined' || !window.isSecureContext) return;
  if (navigator.onLine === false) return;

  try {
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(async (sdk) => {
      try {
        await sdk.init({
          appId: ONESIGNAL_APP_ID,
          serviceWorkerPath: 'OneSignalSDKWorker.js',
          allowLocalhostAsSecureOrigin: true,
        });
        sdk.Notifications?.addEventListener?.('click', (event) => {
          const notif = (event?.notification ?? undefined) as Record<string, unknown> | undefined;
          handlePushClickPayload(notif);
        });
      } catch (err) {
        console.warn('OneSignal web init skipped:', err);
      }
    });

    if (!webSdkInjected && !document.querySelector(`script[src="${WEB_SDK_URL}"]`)) {
      webSdkInjected = true;
      const script = document.createElement('script');
      script.src = WEB_SDK_URL;
      script.defer = true;
      script.async = true;
      script.onerror = () => {
        // Silently ignore network/offline errors
      };
      document.head.appendChild(script);
    }
  } catch (err) {
    console.warn('OneSignal web setup skipped:', err);
  }
}

export async function initOneSignalPush(callbacks?: OneSignalPushCallbacks): Promise<void> {
  if (callbacks) {
    callbacksRef = {
      onOpenUpdates: callbacks.onOpenUpdates ?? callbacksRef.onOpenUpdates,
      onMessage: callbacks.onMessage ?? callbacksRef.onMessage,
    };
  }
  if (initialized) return;
  initialized = true;

  if (Capacitor.isNativePlatform()) {
    initNativeOneSignal();
    return;
  }

  initWebOneSignal();
}

export async function requestOneSignalPushPermission(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      safeWriteStorage(PUSH_PROMPTED_KEY, '1');
      return await OneSignal.Notifications.requestPermission(true);
    } catch (err) {
      console.warn('OneSignal native requestPermission failed:', err);
      return false;
    }
  }

  try {
    const sdk = window.OneSignal;
    if (sdk?.Notifications?.requestPermission) {
      await sdk.Notifications.requestPermission();
      return Boolean(sdk.Notifications.permission);
    }
  } catch (err) {
    console.warn('OneSignal web requestPermission skipped:', err);
  }
  return false;
}
