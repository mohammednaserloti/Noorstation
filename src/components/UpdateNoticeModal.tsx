import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  APK_DOWNLOAD_URL,
  APK_NOTICE_SEEN_STORAGE_KEY,
  APK_REQUIRED_NOTICE_AR,
  APP_UPDATE_DATE_AR,
  APP_UPDATE_SUMMARY_AR,
  APP_UPDATE_TITLE_AR,
  APP_UPDATE_VERSION,
  PREVIOUS_UPDATE_NOTES,
  PREVIOUS_UPDATE_NOTES_VERSION,
  STATION_UPDATE_NOTES,
} from '../data/updateNotes';
import {
  checkForUpdatesNow,
  getInitialOtaStatus,
  subscribeOtaStatus,
  type OtaCheckStatus,
  type OtaUpdateInfo,
} from '../utils/otaUpdater';
import {
  getUpdateNotificationPermission,
  isNotificationEnabledPref,
  notifyPhoneAboutUpdate,
  requestUpdateNotificationPermission,
  setNotificationEnabledPref,
  type UpdateNotificationPermission,
} from '../utils/updateNotifications';

interface UpdateNoticeModalProps {
  appIconUrl: string;
  readyOtaUpdate: OtaUpdateInfo | null;
  onUpdateFound?: (info: OtaUpdateInfo) => void;
  onDismiss: () => void;
}

export const UpdateNoticeModal: React.FC<UpdateNoticeModalProps> = ({
  appIconUrl,
  readyOtaUpdate,
  onUpdateFound,
  onDismiss,
}) => {
  const [showPrevious, setShowPrevious] = useState(false);
  const [permission, setPermission] = useState<UpdateNotificationPermission>('default');
  const [notifPrefEnabled, setNotifPrefEnabled] = useState<boolean>(() =>
    isNotificationEnabledPref(),
  );
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [otaStatus, setOtaStatus] = useState<OtaCheckStatus>(() => getInitialOtaStatus());
  const [checkingOta, setCheckingOta] = useState(false);
  const [showApkNotice, setShowApkNotice] = useState<boolean>(() => {
    if (!APK_REQUIRED_NOTICE_AR) return false;
    try {
      const seenKey = APK_DOWNLOAD_URL || APP_UPDATE_VERSION;
      return window.localStorage.getItem(APK_NOTICE_SEEN_STORAGE_KEY) !== seenKey;
    } catch {
      return false;
    }
  });

  const dismissApkNotice = () => {
    try {
      window.localStorage.setItem(APK_NOTICE_SEEN_STORAGE_KEY, APK_DOWNLOAD_URL || APP_UPDATE_VERSION);
    } catch {
      // Ignore storage quota/privacy failures
    }
    setShowApkNotice(false);
  };

  const handleManualOtaCheck = async () => {
    setCheckingOta(true);
    try {
      const result = await checkForUpdatesNow(
        (progress) => setOtaStatus(progress),
        (info) => onUpdateFound?.(info),
      );
      setOtaStatus(result);
    } finally {
      setCheckingOta(false);
    }
  };

  useEffect(() => {
    let active = true;
    void getUpdateNotificationPermission().then((perm) => {
      if (active) setPermission(perm);
    });
    const unsubscribe = subscribeOtaStatus((status) => {
      if (!active) return;
      setOtaStatus(status);
      setCheckingOta(status.state === 'checking' || status.state === 'downloading');
    });
    if (getInitialOtaStatus().state === 'idle') {
      void handleManualOtaCheck();
    }
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleEnableNotifications = async () => {
    setBusy(true);
    setFeedbackMsg(null);
    try {
      const next = await requestUpdateNotificationPermission();
      setPermission(next);
      if (next === 'granted') {
        setNotifPrefEnabled(true);
        setNotificationEnabledPref(true);
        const sent = await notifyPhoneAboutUpdate({
          version: readyOtaUpdate?.version || APP_UPDATE_VERSION,
          title: `تم تفعيل إشعارات محطة النور (${APP_UPDATE_VERSION})`,
          body: 'ستصلك إشعارات التحديثات الجديدة فور توفرها على هذا الهاتف.',
          force: true,
        });
        setFeedbackMsg(
          sent
            ? 'تم تفعيل الإشعارات وإرسال إشعار تجريبي إلى هاتفك.'
            : 'تم تفعيل الإشعارات بنجاح.',
        );
      } else if (next === 'denied') {
        setFeedbackMsg(
          'تم رفض إذن الإشعارات. يمكنك تفعيله يدوياً من إعدادات التطبيق أو المتصفح في هاتفك.',
        );
      } else {
        setFeedbackMsg('هذا المتصفح لا يدعم إشعارات النظام مباشرةً.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePref = () => {
    const next = !notifPrefEnabled;
    setNotifPrefEnabled(next);
    setNotificationEnabledPref(next);
    setFeedbackMsg(next ? 'تم تفعيل تنبيهات التحديثات.' : 'تم إيقاف تنبيهات التحديثات مؤقتاً.');
  };

  const handleSendTest = async () => {
    setBusy(true);
    setFeedbackMsg(null);
    try {
      const sent = await notifyPhoneAboutUpdate({
        version: readyOtaUpdate?.version || APP_UPDATE_VERSION,
        title: `تحديث محطة النور (${APP_UPDATE_VERSION})`,
        body: APP_UPDATE_SUMMARY_AR,
        force: true,
      });
      setFeedbackMsg(
        sent
          ? 'تم إرسال إشعار التحديث التجريبي إلى شريط إشعارات هاتفك.'
          : 'تعذر عرض الإشعار الآن، تأكد من السماح بالإشعارات في إعدادات الجهاز.',
      );
    } finally {
      setBusy(false);
    }
  };

  const isNotificationsActive = permission === 'granted' && notifPrefEnabled;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-stone-950/90 p-3 sm:p-5">
      <div className="flex w-full max-w-2xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-amber-500/45 bg-stone-900/98 shadow-2xl text-right">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-stone-800 bg-stone-950/70 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={appIconUrl}
              alt="شعار محطة نور"
              referrerPolicy="no-referrer"
              className="h-11 w-11 shrink-0 rounded-xl bg-white object-cover shadow"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-amber-300">
                  رسالة التحديثات المفصلة
                </h2>
                <span
                  dir="ltr"
                  className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono-num text-[10px] font-bold text-amber-200"
                >
                  v{APP_UPDATE_VERSION}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-stone-400 truncate">
                محطة عزل غاز نور · {APP_UPDATE_DATE_AR}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="shrink-0 rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer transition-colors"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-4 space-y-3">
          {/* Pending Downloaded OTA Update Banner */}
          {readyOtaUpdate && (
            <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/35 p-3.5 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-emerald-300">
                    <Download className="h-4 w-4 shrink-0" />
                    <span>
                      تحديث جديد جاهز للتطبيق الآن ({readyOtaUpdate.version})
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-emerald-100/85 leading-relaxed">
                    {readyOtaUpdate.releaseSummary ||
                      'تم تحميل النسخة الأحدث في الخلفية ويمكنك تثبيتها فوراً دون إعادة تنزيل التطبيق.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void readyOtaUpdate.apply();
                  }}
                  className="shrink-0 min-h-[38px] rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-emerald-400 cursor-pointer transition-colors whitespace-nowrap"
                >
                  تطبيق التحديث الآن
                </button>
              </div>
              {readyOtaUpdate.notes && readyOtaUpdate.notes.length > 0 && (
                <div className="space-y-1.5 border-t border-emerald-500/25 pt-2.5">
                  {readyOtaUpdate.notes.map((n, i) => (
                    <div key={`${n.title}-${i}`} className="text-[11px] text-emerald-100/90 leading-relaxed">
                      <span className="font-bold text-emerald-300">{n.title}: </span>
                      <span>{n.detail}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* One-time APK Reinstall Notice for Native Features (OneSignal Push & Alarm Tones) */}
          {showApkNotice && APK_REQUIRED_NOTICE_AR && (
            <div className="rounded-xl border border-amber-500/45 bg-amber-950/35 p-3.5 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="space-y-0.5 flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-amber-300">
                      <Download className="h-4 w-4 shrink-0" />
                      <span>تنبيه مهم لمستخدمي نسخة APK القديمة</span>
                    </div>
                    <button
                      type="button"
                      onClick={dismissApkNotice}
                      aria-label="إخفاء تنبيه نسخة APK نهائياً"
                      className="rounded-lg p-1 text-amber-300/80 hover:bg-amber-900/50 hover:text-amber-100 cursor-pointer shrink-0"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-[11px] sm:text-xs text-amber-100/90 leading-relaxed">
                    {APK_REQUIRED_NOTICE_AR}
                  </p>
                </div>
                {APK_DOWNLOAD_URL && APK_DOWNLOAD_URL.startsWith('https://') && (
                  <a
                    href={APK_DOWNLOAD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={dismissApkNotice}
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[38px] rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>تحميل النسخة الجديدة</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Manual Live OTA Update Check & Diagnostics Card */}
          <div className="rounded-xl border border-stone-700/80 bg-stone-950/75 p-3 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-stone-100">
                  <RefreshCw className={`h-3.5 w-3.5 text-amber-400 shrink-0 ${checkingOta ? 'animate-spin' : ''}`} />
                  <span>فحص التحديثات المباشر (OTA)</span>
                  {otaStatus.currentBuild > 0 && (
                    <span
                      dir="ltr"
                      className="rounded border border-stone-700 bg-stone-900 px-1.5 py-0.5 font-mono-num text-[10px] text-stone-300"
                    >
                      #{otaStatus.currentBuild}
                    </span>
                  )}
                </div>
                <p
                  className={`text-[11px] leading-relaxed ${
                    otaStatus.state === 'error'
                      ? 'text-red-300'
                      : otaStatus.state === 'update_ready'
                        ? 'text-emerald-300'
                        : otaStatus.state === 'up_to_date'
                          ? 'text-sky-300'
                          : 'text-stone-400'
                  }`}
                >
                  {otaStatus.messageAr}
                </p>
              </div>
              <button
                type="button"
                disabled={checkingOta}
                onClick={() => {
                  void handleManualOtaCheck();
                }}
                className="shrink-0 flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/15 px-3 py-1.5 text-[11px] sm:text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50 cursor-pointer transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checkingOta ? 'animate-spin' : ''}`} />
                <span>{checkingOta ? 'جاري الفحص...' : 'فحص الآن'}</span>
              </button>
            </div>
            {(otaStatus.activeManifestUrl || otaStatus.manifestUrl) && (
              <div
                dir="ltr"
                className="truncate rounded-md bg-stone-900/90 px-2 py-1 font-mono-num text-[10px] text-stone-500"
                title={otaStatus.activeManifestUrl || otaStatus.manifestUrl}
              >
                {otaStatus.activeManifestUrl || otaStatus.manifestUrl}
              </div>
            )}
            {otaStatus.fallbackManifestUrl &&
              otaStatus.fallbackManifestUrl !== otaStatus.activeManifestUrl && (
                <div
                  dir="ltr"
                  className="truncate rounded-md bg-stone-900/60 px-2 py-0.5 font-mono-num text-[9.5px] text-stone-600"
                  title={otaStatus.fallbackManifestUrl}
                >
                  backup: {otaStatus.fallbackManifestUrl}
                </div>
              )}
          </div>

          {/* Phone Notifications Control Card */}
          <div className="rounded-xl border border-stone-700/80 bg-stone-950/75 p-3 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="flex items-start gap-2.5">
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                    isNotificationsActive
                      ? 'border-amber-500/45 bg-amber-500/15 text-amber-300'
                      : 'border-stone-700 bg-stone-900 text-stone-400'
                  }`}
                >
                  {isNotificationsActive ? (
                    <BellRing className="h-4 w-4" />
                  ) : (
                    <BellOff className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-stone-100">
                    إشعارات التحديثات للهاتف
                  </div>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    {isNotificationsActive
                      ? 'مفعّلة · يصلك إشعار على الهاتف عند توفر تحديث جديد.'
                      : permission === 'denied'
                        ? 'مرفوضة من إعدادات الجهاز · يرجى السماح بها يدوياً.'
                        : permission === 'unsupported'
                          ? 'غير مدعومة في هذه البيئة.'
                          : 'فعّلها ليصلك إشعار فوري عند توفر أي تحديث جديد.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 justify-end">
                {permission === 'granted' ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        void handleSendTest();
                      }}
                      className="rounded-lg border border-amber-500/45 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/20 disabled:opacity-50 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      تجربة الإشعار
                    </button>
                    <button
                      type="button"
                      onClick={handleTogglePref}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                        notifPrefEnabled
                          ? 'border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700'
                          : 'border-amber-500/50 bg-amber-500 text-stone-950 font-bold hover:bg-amber-400'
                      }`}
                    >
                      {notifPrefEnabled ? 'إيقاف مؤقت' : 'إعادة تفعيل'}
                    </button>
                  </>
                ) : permission === 'default' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      void handleEnableNotifications();
                    }}
                    className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] sm:text-xs font-bold text-stone-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    <span>تفعيل الإشعارات</span>
                  </button>
                ) : null}
              </div>
            </div>

            {feedbackMsg && (
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{feedbackMsg}</span>
              </div>
            )}
          </div>

          {/* Release Summary */}
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-amber-300">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{APP_UPDATE_TITLE_AR}</span>
            </div>
            <p className="text-[11px] sm:text-xs text-stone-200 leading-relaxed">
              {APP_UPDATE_SUMMARY_AR}
            </p>
          </div>

          {/* Detailed Release Notes */}
          <div className="space-y-2.5">
            {STATION_UPDATE_NOTES.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-xl border border-stone-800/90 bg-stone-950/65 p-3"
              >
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 font-mono-num text-xs font-bold text-amber-300">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-stone-700 bg-stone-800/90 px-1.5 py-0.5 text-[10px] font-semibold text-stone-300">
                      {item.category}
                    </span>
                    <div className="text-xs sm:text-sm font-bold text-amber-200 leading-snug">
                      {item.title}
                    </div>
                  </div>
                  {item.detail && (
                    <p className="text-[11px] sm:text-xs text-stone-300 leading-relaxed">
                      {item.detail}
                    </p>
                  )}
                  {item.highlights && item.highlights.length > 0 && (
                    <ul className="space-y-1 pt-0.5 pr-3.5 list-disc text-[11px] text-stone-300/95 leading-relaxed marker:text-amber-400/80">
                      {item.highlights.map((hl) => (
                        <li key={hl}>{hl}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Collapsible Previous Release Notes */}
          <div className="rounded-xl border border-stone-800 bg-stone-950/45 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowPrevious((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold text-stone-300 hover:bg-stone-900/70 cursor-pointer transition-colors"
            >
              <span>تحديثات الإصدار السابق ({PREVIOUS_UPDATE_NOTES_VERSION})</span>
              {showPrevious ? (
                <ChevronUp className="h-4 w-4 text-stone-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-stone-400" />
              )}
            </button>
            {showPrevious && (
              <div className="border-t border-stone-800 px-3.5 py-3 space-y-2">
                {PREVIOUS_UPDATE_NOTES.map((prev) => (
                  <div key={prev.id} className="space-y-0.5">
                    <div className="text-[11px] font-bold text-stone-200">{prev.title}</div>
                    <p className="text-[11px] text-stone-400 leading-relaxed">{prev.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-stone-800 bg-stone-950/80 px-4 py-3 sm:px-6">
          <span className="text-center sm:text-right text-[11px] text-stone-400">
            {STATION_UPDATE_NOTES.length} تحديثات تفصيلية في الإصدار {APP_UPDATE_VERSION}
          </span>
          <button
            type="button"
            onClick={onDismiss}
            className="w-full sm:w-auto min-h-[44px] rounded-xl bg-amber-500 px-6 py-2.5 text-xs sm:text-sm font-bold text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors shadow-lg shadow-amber-500/15"
          >
            متابعة إلى المحطة
          </button>
        </div>
      </div>
    </div>
  );
};
