import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  IncomingPushMessage,
  initOneSignalPush,
  requestOneSignalPushPermission,
} from './oneSignalPush';

export type UpdateNotificationPermission = 'granted' | 'denied' | 'default' | 'unsupported';

const UPDATE_CHANNEL_ID = 'noor_simu_updates';
const NOTIF_PREF_KEY = 'noor_simu_update_notif_enabled';
const LAST_NOTIFIED_VERSION_KEY = 'noor_simu_last_notified_version';
const SW_PATH = './notifications-sw.js';

let nativeChannelReady = false;
let nativeListenerAttached = false;
let webSwRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;
let tapListeners: Array<(version?: string) => void> = [];

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota/privacy mode failures
  }
}

export function isNotificationEnabledPref(): boolean {
  return readStorage(NOTIF_PREF_KEY) !== 'false';
}

export function setNotificationEnabledPref(enabled: boolean): void {
  writeStorage(NOTIF_PREF_KEY, enabled ? 'true' : 'false');
}

function emitNotificationTap(version?: string): void {
  for (const listener of tapListeners) {
    try {
      listener(version);
    } catch {
      // Keep other listeners running
    }
  }
}

function mapCapPerm(display?: string): UpdateNotificationPermission {
  if (display === 'granted') return 'granted';
  if (display === 'denied') return 'denied';
  return 'default';
}

async function ensureNativeChannel(): Promise<void> {
  if (!Capacitor.isNativePlatform() || nativeChannelReady) return;
  try {
    await LocalNotifications.createChannel({
      id: UPDATE_CHANNEL_ID,
      name: 'تحديثات محطة النور',
      description: 'إشعارات توفر الإصدارات الجديدة والتحسينات في تطبيق NOOR SIMU',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
    nativeChannelReady = true;
  } catch (err) {
    console.warn('Could not create native notification channel:', err);
  }
}

async function ensureWebServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (Capacitor.isNativePlatform()) return null;
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (!window.isSecureContext) return null;

  if (!webSwRegistrationPromise) {
    webSwRegistrationPromise = navigator.serviceWorker
      .register(SW_PATH)
      .then((reg) => reg)
      .catch((err) => {
        console.warn('Notification service worker registration skipped:', err);
        return null;
      });
  }

  return webSwRegistrationPromise;
}

export async function initUpdateNotificationSystem(
  onNotificationTap?: (version?: string) => void,
  onPushMessage?: (msg: IncomingPushMessage) => void,
): Promise<void> {
  if (onNotificationTap && !tapListeners.includes(onNotificationTap)) {
    tapListeners.push(onNotificationTap);
  }

  void initOneSignalPush({
    onOpenUpdates: (version) => emitNotificationTap(version),
    onMessage: onPushMessage,
  });

  if (Capacitor.isNativePlatform()) {
    await ensureNativeChannel();
    if (!nativeListenerAttached) {
      nativeListenerAttached = true;
      try {
        await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
          const extra = event.notification?.extra as { version?: string } | undefined;
          emitNotificationTap(extra?.version);
        });
      } catch (err) {
        console.warn('Failed to attach native notification tap listener:', err);
      }
    }
    return;
  }

  // Web / Mobile browser: register lightweight notification SW and listen for clicks
  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event) => {
      const data = event.data as { type?: string; version?: string } | undefined;
      if (data?.type === 'OPEN_UPDATES_DIALOG') {
        emitNotificationTap(data.version);
      }
    });
    void ensureWebServiceWorker();
  }
}

export async function getUpdateNotificationPermission(): Promise<UpdateNotificationPermission> {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      return mapCapPerm(status.display);
    } catch {
      return 'unsupported';
    }
  }

  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestUpdateNotificationPermission(): Promise<UpdateNotificationPermission> {
  if (Capacitor.isNativePlatform()) {
    try {
      await ensureNativeChannel();
      const status = await LocalNotifications.requestPermissions();
      const mapped = mapCapPerm(status.display);
      if (mapped === 'granted') {
        setNotificationEnabledPref(true);
        void requestOneSignalPushPermission();
      }
      return mapped;
    } catch {
      return 'unsupported';
    }
  }

  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }

  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      setNotificationEnabledPref(true);
      await ensureWebServiceWorker();
      void requestOneSignalPushPermission();
    }
    return result;
  } catch {
    return 'denied';
  }
}

export interface NotifyUpdateOptions {
  version: string;
  title: string;
  body: string;
  /** If true, sends even if this version was notified before (e.g. test notification). */
  force?: boolean;
}

export async function notifyPhoneAboutUpdate(options: NotifyUpdateOptions): Promise<boolean> {
  if (!options.force && !isNotificationEnabledPref()) return false;

  if (!options.force && readStorage(LAST_NOTIFIED_VERSION_KEY) === options.version) {
    return false;
  }

  const perm = await getUpdateNotificationPermission();
  if (perm !== 'granted') return false;

  const notificationId = Math.abs(
    options.version.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 17),
  ) % 2147483000 || 1001;

  if (Capacitor.isNativePlatform()) {
    try {
      await ensureNativeChannel();
      await LocalNotifications.schedule({
        notifications: [
          {
            id: options.force ? Math.floor(Date.now() % 1000000) : notificationId,
            title: options.title,
            body: options.body,
            channelId: UPDATE_CHANNEL_ID,
            schedule: { at: new Date(Date.now() + 250) },
            extra: {
              type: 'OPEN_UPDATES_DIALOG',
              version: options.version,
            },
          },
        ],
      });
      if (!options.force) writeStorage(LAST_NOTIFIED_VERSION_KEY, options.version);
      return true;
    } catch (err) {
      console.warn('Native notification schedule failed:', err);
      return false;
    }
  }

  // Web / Mobile browser notification (ServiceWorker preferred for Android Chrome)
  try {
    const reg = await ensureWebServiceWorker();
    if (reg && 'showNotification' in reg) {
      await reg.showNotification(options.title, {
        body: options.body,
        dir: 'rtl',
        lang: 'ar',
        tag: options.force ? `noor-simu-test-${Date.now()}` : `noor-simu-update-${options.version}`,
        icon: './assets/aistudio/icon_05b049dc.jpg',
        badge: './assets/aistudio/icon_05b049dc.jpg',
        data: {
          type: 'OPEN_UPDATES_DIALOG',
          version: options.version,
          url: './?showUpdates=1',
        },
      });
      if (!options.force) writeStorage(LAST_NOTIFIED_VERSION_KEY, options.version);
      return true;
    }

    const n = new Notification(options.title, {
      body: options.body,
      dir: 'rtl',
      lang: 'ar',
      tag: options.force ? `noor-simu-test-${Date.now()}` : `noor-simu-update-${options.version}`,
      icon: './assets/aistudio/icon_05b049dc.jpg',
    });
    n.onclick = () => {
      window.focus();
      emitNotificationTap(options.version);
      n.close();
    };
    if (!options.force) writeStorage(LAST_NOTIFIED_VERSION_KEY, options.version);
    return true;
  } catch (err) {
    console.warn('Web notification display failed:', err);
    return false;
  }
}

export function clearUpdateNotificationListeners(): void {
  tapListeners = [];
}
