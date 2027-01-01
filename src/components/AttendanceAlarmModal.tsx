import React, { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Calendar,
  Clock,
  Fingerprint,
  Info,
  Save,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ATTENDANCE_TONES,
  type AttendanceAlarmSlot,
  type AttendancePermissionState,
  type AttendanceSettings,
  type AttendanceToneId,
  type ExactAlarmPermissionState,
  buildUpcomingAttendanceOccurrences,
  checkExactAlarmPermission,
  computeAlarmPreview,
  findNextActiveWorkDay,
  formatArabicDateTime,
  formatArabicShortDate,
  getAttendancePermission,
  getCycleDayStatus,
  getToneOption,
  openExactAlarmSettings,
  previewAttendanceTone,
  sendTestAttendanceNotification,
  syncAttendanceNotifications,
  unlockAttendanceAudio,
} from '../utils/attendanceAlarms';
import type { DailyStationBrief } from '../services/sharedStationService';

interface AttendanceAlarmModalProps {
  open: boolean;
  settings: AttendanceSettings;
  dailyBrief?: DailyStationBrief | null;
  onOpenSharedStation?: () => void;
  onSaveSettings: (next: AttendanceSettings) => void;
  onSavedToast?: (message: string, tone: 'ok' | 'warn') => void;
  onTestAlarmNow?: (label: string, timeStr: string, toneId: AttendanceToneId) => void;
  onClose: () => void;
}

const SHIFT_PRESETS: Array<{ label: string; workDays: number; restDays: number }> = [
  { label: '7 / 7', workDays: 7, restDays: 7 },
  { label: '14 / 14', workDays: 14, restDays: 14 },
  { label: '4 / 4', workDays: 4, restDays: 4 },
  { label: '10 / 10', workDays: 10, restDays: 10 },
];

export const AttendanceAlarmModal: React.FC<AttendanceAlarmModalProps> = ({
  open,
  settings,
  dailyBrief = null,
  onOpenSharedStation,
  onSaveSettings,
  onSavedToast,
  onTestAlarmNow,
  onClose,
}) => {
  const [draft, setDraft] = useState<AttendanceSettings>(settings);
  const [permission, setPermission] = useState<AttendancePermissionState>('default');
  const [exactAlarm, setExactAlarm] = useState<ExactAlarmPermissionState>('unsupported');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [inlineMsg, setInlineMsg] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null);

  const isNative = Capacitor.isNativePlatform();

  useEffect(() => {
    if (!open) return;
    setDraft(settings);
    setInlineMsg(null);
    let cancelled = false;
    let permStatus: PermissionStatus | null = null;
    const refreshPerms = () => {
      void getAttendancePermission().then((nextPerm) => {
        if (cancelled) return;
        setPermission(nextPerm);
        if (nextPerm === 'granted') {
          setInlineMsg((prev) => (prev?.tone === 'err' ? null : prev));
        }
      });
      if (isNative) {
        void checkExactAlarmPermission().then((nextExact) => {
          if (cancelled) return;
          setExactAlarm(nextExact);
        });
      }
    };
    refreshPerms();
    const onVis = () => {
      if (document.visibilityState === 'visible') refreshPerms();
    };
    const onFocus = () => refreshPerms();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onFocus);
    window.addEventListener('pageshow', onFocus);
    if (!isNative && typeof navigator !== 'undefined' && 'permissions' in navigator) {
      void navigator.permissions
        .query({ name: 'notifications' as PermissionName })
        .then((status) => {
          if (cancelled) return;
          permStatus = status;
          status.onchange = () => refreshPerms();
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pageshow', onFocus);
      if (permStatus) permStatus.onchange = null;
    };
  }, [open, settings, isNative]);

  useEffect(() => {
    if (!open) return;
    const needsWatch = permission === 'denied' || (isNative && exactAlarm === 'denied');
    if (!needsWatch) return;
    const timer = window.setInterval(() => {
      void getAttendancePermission().then((nextPerm) => {
        setPermission(nextPerm);
        if (nextPerm === 'granted') {
          setInlineMsg((prev) => (prev?.tone === 'err' ? null : prev));
        }
      });
      if (isNative) {
        void checkExactAlarmPermission().then(setExactAlarm);
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [open, permission, exactAlarm, isNative]);

  const cycleStatus = useMemo(() => getCycleDayStatus(draft), [draft]);
  const upcoming = useMemo(
    () => (draft.masterEnabled ? buildUpcomingAttendanceOccurrences(draft) : []),
    [draft],
  );
  const nextOccurrence = upcoming[0] ?? null;
  const nextWorkDay = useMemo(() => findNextActiveWorkDay(draft), [draft]);

  if (!open) return null;

  const updateSlot = (id: 1 | 2 | 3 | 4, patch: Partial<AttendanceAlarmSlot>) => {
    setDraft((prev) => {
      const updated = prev.alarms.map((slot) => {
        if (slot.id !== id) return slot;
        const merged: AttendanceAlarmSlot = { ...slot, ...patch };
        if (merged.graceMinutes < 0) merged.graceMinutes = 0;
        if (merged.graceMinutes > 240) merged.graceMinutes = 240;
        if (merged.remindBeforeEndMinutes < 0) merged.remindBeforeEndMinutes = 0;
        if (merged.graceMinutes === 0) {
          merged.remindBeforeEndMinutes = 0;
        } else if (merged.remindBeforeEndMinutes >= merged.graceMinutes) {
          merged.remindBeforeEndMinutes = Math.max(0, merged.graceMinutes - 1);
        }
        return merged;
      }) as AttendanceSettings['alarms'];
      // If user explicitly turned a slot ON, automatically turn on the master switch so they never think it's active while muted
      const shouldAutoEnable = patch.enabled === true && !prev.masterEnabled;
      return {
        ...prev,
        masterEnabled: shouldAutoEnable ? true : prev.masterEnabled,
        alarms: updated,
      };
    });
  };

  const handleSelectTone = (toneId: AttendanceToneId) => {
    unlockAttendanceAudio();
    setDraft((p) => ({ ...p, toneId }));
    previewAttendanceTone(toneId);
  };

  const handleSave = async () => {
    unlockAttendanceAudio();
    setSaving(true);
    try {
      const result = await syncAttendanceNotifications(draft, {
        requestPermission: draft.masterEnabled,
      });
      setPermission(result.permission);
      setExactAlarm(result.exactAlarm);
      onSaveSettings(draft);

      let msg = 'تم حفظ إعدادات منبه البصمة.';
      let tone: 'ok' | 'warn' = 'ok';
      if (!draft.masterEnabled) {
        msg = 'المنبه العام متوقف — فعّل الزر الأخضر بأعلى النافذة حتى يدق المنبه.';
        tone = 'warn';
      } else if (!draft.alarms.some((a) => a.enabled)) {
        msg = 'تم الحفظ، لكن لا يوجد أي منبه مفعّل حالياً.';
        tone = 'warn';
      } else if (result.errorMessage) {
        msg = `تعذر جدولة المنبه على الجهاز: ${result.errorMessage}`;
        tone = 'warn';
      } else if (result.permission !== 'granted') {
        msg = isNative
          ? 'تم الحفظ — يرجى تفعيل إذن الإشعارات من إعدادات الهاتف.'
          : 'تم حفظ إعدادات البصمة على الجهاز.';
        tone = 'warn';
      } else if (isNative && result.exactAlarm === 'denied') {
        msg = 'تم الحفظ، لكن إذن «المنبّهات والتذكيرات» متوقف — فعّله من إعدادات التطبيق حتى يدق المنبه بدقة.';
        tone = 'warn';
      } else if (result.nextOccurrence) {
        msg = `تم حفظ وتفعيل المنبهات (${getToneOption(draft.toneId).labelAr}) · أقرب تنبيه: ${formatArabicDateTime(result.nextOccurrence.at)}`;
      } else {
        msg = `تم حفظ وتفعيل ${result.scheduledCount} تنبيه بصمة بنجاح.`;
      }

      onSavedToast?.(msg, tone);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDisableAll = async () => {
    const nextDraft: AttendanceSettings = { ...draft, masterEnabled: false };
    setSaving(true);
    try {
      await syncAttendanceNotifications(nextDraft, { requestPermission: false });
      onSaveSettings(nextDraft);
      onSavedToast?.('تم إيقاف جميع منبهات البصمة مؤقتاً.', 'ok');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    unlockAttendanceAudio();
    const activeSlot = draft.alarms.find((a) => a.enabled) ?? draft.alarms[0];
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setTesting(true);
    setInlineMsg(null);
    try {
      onTestAlarmNow?.(activeSlot.label, timeStr, draft.toneId);
      const res = await sendTestAttendanceNotification(activeSlot, draft.toneId, {
        skipAudioPreview: Boolean(onTestAlarmNow),
      });
      console.log('[AttendanceAlarm] Test result', res);
      setPermission(res.permission);
      if (res.ok) {
        setInlineMsg({
          tone: 'ok',
          text: `تم تشغيل المنبه والإشعار فوراً بنغمة «${getToneOption(draft.toneId).labelAr}».`,
        });
      } else if (res.permission === 'denied') {
        setInlineMsg({
          tone: 'err',
          text: 'الصوت اشتغل داخل التطبيق، بس إذن الإشعارات مرفوض. فعّله لتطبيق NOOR SIMU من إعدادات الهاتف.',
        });
      } else {
        setInlineMsg({
          tone: 'warn',
          text: 'تم تشغيل الصوت والتنبيه داخل التطبيق الآن. الإشعار بالخلفية يتطلب تطبيق الأندرويد مع إذن الإشعارات.',
        });
      }
    } finally {
      setTesting(false);
    }
  };

  const enabledCount = draft.alarms.filter((a) => a.enabled).length;

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-stone-950/88 p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-500/55 bg-stone-950 text-stone-100 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 bg-stone-900 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 border border-amber-500/50 text-amber-300">
              <Fingerprint className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white truncate">
                منبه بصمة الدوام
              </h2>
              <p className="text-[11px] text-stone-400 truncate">
                يومي أو شفتات · 4 منبهات · بدون إنترنت
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, masterEnabled: !p.masterEnabled }))}
              className={`flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-extrabold cursor-pointer transition-colors ${
                draft.masterEnabled
                  ? 'border-emerald-400 bg-emerald-500 text-stone-950'
                  : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
              title={draft.masterEnabled ? 'إيقاف عام لمنبهات البصمة' : 'تفعيل عام لمنبهات البصمة'}
            >
              {draft.masterEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
              <span>{draft.masterEnabled ? 'مفعّل' : 'متوقف'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-stone-300 hover:bg-red-900/70 hover:text-white cursor-pointer"
              aria-label="إغلاق نافذة منبه البصمة"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5">
          {onOpenSharedStation && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSharedStation();
              }}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-sky-500/45 bg-sky-950/35 px-3 py-2 text-right hover:bg-sky-900/40 cursor-pointer transition-colors"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-black text-sky-200">ملخص اليوم بالمحطة المشتركة</div>
                <div className="text-[10px] text-stone-300 truncate">
                  {dailyBrief
                    ? `أعطال مفتوحة: ${dailyBrief.openCount} · خارج الخدمة: ${dailyBrief.outOfServiceCount} · إصلاحات: ${dailyBrief.resolvedCount}`
                    : 'اضغط لمراجعة آخر البلاغات والتعديلات وتسليم الشفت'}
                </div>
              </div>
              <span className="shrink-0 rounded-lg bg-sky-600 px-2.5 py-1 text-[10px] font-bold text-white">
                فتح التقرير
              </span>
            </button>
          )}
          {/* Live Status Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-stone-800 bg-stone-900 p-3 flex items-center gap-2.5">
              <div
                className={`h-3 w-3 rounded-full shrink-0 ${
                  cycleStatus === 'active'
                    ? 'bg-emerald-400'
                    : cycleStatus === 'before_start'
                      ? 'bg-amber-400'
                      : 'bg-stone-500'
                }`}
              />
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-stone-400">حالة اليوم</div>
                <div className="text-xs sm:text-sm font-black text-white truncate">
                  {cycleStatus === 'active'
                    ? draft.cycleMode === 'daily'
                      ? 'دوام يومي (المنبه فعّال)'
                      : 'اليوم يوم دوام (المنبه فعّال)'
                    : cycleStatus === 'before_start'
                      ? 'لم يبدأ تاريخ الشفت بعد'
                      : 'اليوم استراحة / خارج الشفت'}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-stone-800 bg-stone-900 p-3 flex items-center gap-2.5">
              <Clock className="h-4 w-4 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-stone-400">أقرب تنبيه قادم</div>
                <div className="text-xs font-extrabold text-amber-200 truncate">
                  {!draft.masterEnabled
                    ? 'المنبه العام متوقف'
                    : enabledCount === 0
                      ? 'فعّل منبهاً واحداً على الأقل'
                      : nextOccurrence
                        ? `${nextOccurrence.label} · ${formatArabicDateTime(nextOccurrence.at)}`
                        : nextWorkDay
                          ? formatArabicShortDate(nextWorkDay)
                          : 'لا توجد مواعيد قادمة'}
                </div>
              </div>
            </div>
          </div>

          {!draft.masterEnabled && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl border border-amber-500/70 bg-amber-950/55 px-3 py-2.5 text-[11px] text-amber-100 leading-relaxed">
              <div className="flex items-start gap-2">
                <BellOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  المنبه العام <strong>متوقف حالياً</strong> — حتى لو أكو منبهات بالأسفل مفعّلة، ما راح يدق المنبه إلا بعد ما تفعّل المفتاح العام.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  unlockAttendanceAudio();
                  setDraft((p) => ({ ...p, masterEnabled: true }));
                }}
                className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-black text-stone-950 hover:bg-emerald-400 cursor-pointer whitespace-nowrap"
              >
                تفعيل الآن
              </button>
            </div>
          )}

          {isNative && exactAlarm === 'denied' && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl border border-amber-500/60 bg-amber-950/45 px-3 py-2.5 text-[11px] text-amber-100 leading-relaxed">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  إذن <strong>«المنبّهات والتذكيرات» (Alarms &amp; reminders)</strong> غير مفعّل — بدونه قد يتأخر المنبه أو لا يدق عند إغلاق الشاشة.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  void openExactAlarmSettings().then(setExactAlarm);
                }}
                className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-stone-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
              >
                تفعيل المنبّه الدقيق
              </button>
            </div>
          )}

          {isNative && (
            <div className="flex items-start gap-2 rounded-xl border border-stone-700/80 bg-stone-900/70 px-3 py-2 text-[11px] text-stone-300 leading-relaxed">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                لضمان الرنين الواضح في وقته: ارفع صوت <strong>الإشعارات</strong> في الهاتف (ليس وضع الصامت)، واجعل إعداد البطارية للتطبيق على <strong>«غير مقيّد»</strong> حتى لا يوقفه النظام في الخلفية.
              </span>
            </div>
          )}

          {permission === 'denied' && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/60 bg-red-950/50 px-3 py-2 text-[11px] text-red-200 leading-relaxed">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>
                إذن الإشعارات مرفوض. افتح إعدادات الهاتف ← التطبيقات ← <strong>NOOR SIMU</strong> ← الإشعارات لتفعيله.
              </span>
            </div>
          )}

          {/* Mode Selector: Daily vs Shift On/Off ONLY */}
          <div className="rounded-2xl border border-stone-800 bg-stone-900 p-3 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
              <Calendar className="h-4 w-4" />
              <span>نظام الدوام</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-950 p-1 border border-stone-800">
              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, cycleMode: 'daily' }))}
                className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
                  draft.cycleMode === 'daily'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-300 hover:bg-stone-800'
                }`}
              >
                يومي
              </button>
              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, cycleMode: 'shift_on_off' }))}
                className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
                  draft.cycleMode === 'shift_on_off'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-300 hover:bg-stone-800'
                }`}
              >
                دوام واستراحة (شفتات)
              </button>
            </div>

            {draft.cycleMode === 'daily' ? (
              <p className="text-[11px] text-stone-400">
                تتكرر المنبهات المفعّلة تلقائياً كل يوم بنفس الأوقات.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="block font-bold text-stone-300">تاريخ أول يوم دوام</span>
                  <input
                    type="date"
                    dir="ltr"
                    value={draft.startDate}
                    onChange={(e) => setDraft((p) => ({ ...p, startDate: e.target.value }))}
                    className="w-full min-h-[42px] rounded-xl border border-stone-700 bg-stone-950 px-3 font-mono-num text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </label>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-stone-300">دوام / استراحة</span>
                    <div className="flex gap-1">
                      {SHIFT_PRESETS.map((preset) => {
                        const active =
                          draft.workDays === preset.workDays && draft.restDays === preset.restDays;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            dir="ltr"
                            onClick={() =>
                              setDraft((p) => ({
                                ...p,
                                workDays: preset.workDays,
                                restDays: preset.restDays,
                              }))
                            }
                            className={`rounded-md border px-1.5 py-0.5 font-mono-num text-[10px] font-bold cursor-pointer ${
                              active
                                ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                                : 'border-stone-700 bg-stone-950 text-stone-400 hover:text-white'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center justify-between rounded-xl border border-stone-700 bg-stone-950 px-2.5 min-h-[42px]">
                      <span className="text-[11px] text-emerald-300 font-bold">دوام</span>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        dir="ltr"
                        value={draft.workDays}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            workDays: Math.max(1, Math.min(60, Number(e.target.value) || 1)),
                          }))
                        }
                        className="w-12 bg-transparent text-center font-mono-num text-sm font-bold text-white focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-stone-700 bg-stone-950 px-2.5 min-h-[42px]">
                      <span className="text-[11px] text-stone-400 font-bold">استراحة</span>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        dir="ltr"
                        value={draft.restDays}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            restDays: Math.max(0, Math.min(60, Number(e.target.value) || 0)),
                          }))
                        }
                        className="w-12 bg-transparent text-center font-mono-num text-sm font-bold text-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Ringtone / Tone Selector */}
          <div className="rounded-2xl border border-stone-800 bg-stone-900 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                <Volume2 className="h-4 w-4" />
                <span>نغمة المنبه</span>
              </div>
              <button
                type="button"
                onClick={() => previewAttendanceTone(draft.toneId)}
                className="flex min-h-[30px] items-center gap-1 rounded-lg border border-stone-700 bg-stone-950 px-2.5 text-[11px] font-bold text-amber-200 hover:border-amber-400 cursor-pointer"
              >
                {draft.toneId === 'vibrate' ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                <span>استماع</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {ATTENDANCE_TONES.map((t) => {
                const selected = draft.toneId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTone(t.id)}
                    className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-center cursor-pointer transition-colors ${
                      selected
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-stone-700 bg-stone-950 text-stone-300 hover:border-stone-500'
                    }`}
                  >
                    <span className="text-[11px] font-extrabold leading-tight">{t.labelAr}</span>
                    <span className="text-[9px] text-stone-400 mt-0.5 leading-tight">{t.descAr}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4 Alarm Slots */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs px-0.5">
              <span className="font-black text-white">المنبهات الأربعة ({enabledCount}/4 مفعّل)</span>
              <span className="text-[10px] text-stone-400">تنبيه بالوقت + تنبيه قبل انتهاء السماحية</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {draft.alarms.map((slot) => {
                const preview = computeAlarmPreview(slot);
                return (
                  <div
                    key={slot.id}
                    className={`rounded-2xl border p-3 space-y-2.5 ${
                      slot.enabled && draft.masterEnabled
                        ? 'border-emerald-500/55 bg-stone-900'
                        : 'border-stone-800 bg-stone-900/55 opacity-85'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono-num text-xs font-black ${
                            slot.enabled && draft.masterEnabled
                              ? 'bg-emerald-500 text-stone-950'
                              : 'bg-stone-800 text-stone-400'
                          }`}
                        >
                          {slot.id}
                        </span>
                        <input
                          type="text"
                          value={slot.label}
                          maxLength={40}
                          onChange={(e) => updateSlot(slot.id, { label: e.target.value })}
                          className="w-full min-w-0 rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-xs sm:text-sm font-bold text-white hover:border-stone-700 focus:border-amber-400 focus:bg-stone-950 focus:outline-none"
                          aria-label={`اسم المنبه ${slot.id}`}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => updateSlot(slot.id, { enabled: !slot.enabled })}
                        className={`min-h-[34px] shrink-0 rounded-lg border px-2.5 text-[11px] font-extrabold cursor-pointer transition-colors ${
                          slot.enabled
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                            : 'border-stone-700 bg-stone-950 text-stone-400 hover:text-stone-200'
                        }`}
                      >
                        {slot.enabled ? 'مفعّل' : 'متوقف'}
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <label className="space-y-1">
                        <span className="block text-[10px] font-bold text-stone-400">وقت البصمة</span>
                        <input
                          type="time"
                          dir="ltr"
                          value={slot.time}
                          onChange={(e) => updateSlot(slot.id, { time: e.target.value })}
                          className="w-full min-h-[40px] rounded-xl border border-stone-700 bg-stone-950 px-2 text-center font-mono-num text-xs sm:text-sm font-bold text-white focus:border-amber-400 focus:outline-none"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="block text-[10px] font-bold text-stone-400">السماحية (دقيقة)</span>
                        <input
                          type="number"
                          min={0}
                          max={240}
                          step={5}
                          dir="ltr"
                          value={slot.graceMinutes}
                          onChange={(e) =>
                            updateSlot(slot.id, { graceMinutes: Number(e.target.value) || 0 })
                          }
                          className="w-full min-h-[40px] rounded-xl border border-stone-700 bg-stone-950 px-2 text-center font-mono-num text-xs sm:text-sm font-bold text-amber-300 focus:border-amber-400 focus:outline-none"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="block text-[10px] font-bold text-stone-400">قبل الانتهاء (د)</span>
                        <input
                          type="number"
                          min={0}
                          max={Math.max(0, slot.graceMinutes - 1)}
                          step={1}
                          dir="ltr"
                          disabled={slot.graceMinutes <= 1}
                          value={slot.remindBeforeEndMinutes}
                          onChange={(e) =>
                            updateSlot(slot.id, {
                              remindBeforeEndMinutes: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full min-h-[40px] rounded-xl border border-stone-700 bg-stone-950 px-2 text-center font-mono-num text-xs sm:text-sm font-bold text-sky-300 focus:border-amber-400 focus:outline-none disabled:opacity-45"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-950 border border-stone-800 px-2.5 py-1.5 text-[10px] sm:text-[11px]">
                      <div className="flex items-center gap-1.5 text-emerald-300 font-semibold">
                        <BellRing className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          تذكير 1: <strong className="font-mono-num">{preview.startStr}</strong>
                        </span>
                      </div>
                      {preview.hasReminder && preview.reminderStr ? (
                        <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
                          <Info className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            تذكير أخير:{' '}
                            <strong className="font-mono-num">
                              {preview.reminderStr}
                              {preview.wrapsRemNextDay ? ' (+1)' : ''}
                            </strong>{' '}
                            <span className="text-stone-400">
                              (تنتهي {preview.endStr}
                              {preview.wrapsEndNextDay ? ' +1' : ''})
                            </span>
                          </span>
                        </div>
                      ) : (
                        <span className="text-stone-500">بدون تذكير قبل الانتهاء</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {inlineMsg && (
            <div
              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-semibold leading-relaxed ${
                inlineMsg.tone === 'ok'
                  ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-200'
                  : inlineMsg.tone === 'warn'
                    ? 'border-amber-500/60 bg-amber-950/45 text-amber-200'
                    : 'border-red-500/60 bg-red-950/50 text-red-200'
              }`}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{inlineMsg.text}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-800 bg-stone-900 px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={testing}
              onClick={() => void handleTest()}
              className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800 px-3 text-xs font-bold text-stone-100 hover:bg-stone-700 cursor-pointer disabled:opacity-50"
            >
              <BellRing className="h-4 w-4 text-amber-400" />
              <span>{testing ? 'جاري...' : 'تجربة المنبه الآن'}</span>
            </button>

            {draft.masterEnabled && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDisableAll()}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-950 px-3 text-xs font-bold text-stone-300 hover:border-red-500/60 hover:text-red-200 cursor-pointer disabled:opacity-50"
              >
                <BellOff className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">إيقاف الكل</span>
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="flex min-h-[42px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-5 text-xs sm:text-sm font-black text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ وإغلاق'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
