import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export type AttendanceCycleMode = 'daily' | 'shift_on_off';

export type AttendanceToneId = 'default' | 'chime' | 'bell' | 'alert' | 'vibrate';

export interface AttendanceToneOption {
  id: AttendanceToneId;
  labelAr: string;
  descAr: string;
  channelId: string;
  /** Android raw resource filename without path (Capacitor accepts filename with extension) */
  androidSound?: string;
  /** Web preview audio URL relative to public root */
  previewUrl?: string;
  vibrateOnly?: boolean;
}

export const ATTENDANCE_TONES: AttendanceToneOption[] = [
  {
    id: 'default',
    labelAr: 'افتراضية',
    descAr: 'نغمة الهاتف الأساسية',
    channelId: 'noor_simu_att_default_v4',
    previewUrl: './sounds/alarm_chime.wav',
  },
  {
    id: 'chime',
    labelAr: 'رنين هادئ',
    descAr: 'نغمة لطيفة وواضحة',
    channelId: 'noor_simu_att_chime_v4',
    androidSound: 'alarm_chime.wav',
    previewUrl: './sounds/alarm_chime.wav',
  },
  {
    id: 'bell',
    labelAr: 'جرس عمل',
    descAr: 'رنتان واضحتان',
    channelId: 'noor_simu_att_bell_v4',
    androidSound: 'alarm_bell.wav',
    previewUrl: './sounds/alarm_bell.wav',
  },
  {
    id: 'alert',
    labelAr: 'تنبيه قوي',
    descAr: 'مناسب لأجواء الموقع',
    channelId: 'noor_simu_att_alert_v4',
    androidSound: 'alarm_alert.wav',
    previewUrl: './sounds/alarm_alert.wav',
  },
  {
    id: 'vibrate',
    labelAr: 'اهتزاز فقط',
    descAr: 'بدون صوت',
    channelId: 'noor_simu_att_vibrate_v4',
    androidSound: 'alarm_silent.wav',
    vibrateOnly: true,
  },
];

const LEGACY_CHANNEL_IDS = [
  'noor_simu_att_default',
  'noor_simu_att_chime',
  'noor_simu_att_bell',
  'noor_simu_att_alert',
  'noor_simu_att_vibrate',
  'noor_simu_att_default_v2',
  'noor_simu_att_chime_v2',
  'noor_simu_att_bell_v2',
  'noor_simu_att_alert_v2',
  'noor_simu_att_vibrate_v2',
  'noor_simu_att_default_v3',
  'noor_simu_att_chime_v3',
  'noor_simu_att_bell_v3',
  'noor_simu_att_alert_v3',
  'noor_simu_att_vibrate_v3',
];

export interface AttendanceAlarmSlot {
  id: 1 | 2 | 3 | 4;
  label: string;
  enabled: boolean;
  /** 24h local time string in HH:MM format */
  time: string;
  /** Allowed grace period after the punch time (minutes) */
  graceMinutes: number;
  /** Minutes before grace period expires to send the second reminder */
  remindBeforeEndMinutes: number;
}

export interface AttendanceSettings {
  masterEnabled: boolean;
  cycleMode: AttendanceCycleMode;
  /** Local YYYY-MM-DD start date (used for shift_on_off and optional start for daily) */
  startDate: string;
  /** Used when cycleMode === 'shift_on_off' (e.g. 7 for 7/7) */
  workDays: number;
  /** Used when cycleMode === 'shift_on_off' (e.g. 7 for 7/7) */
  restDays: number;
  /** Selected ringtone/vibration option */
  toneId: AttendanceToneId;
  alarms: [
    AttendanceAlarmSlot,
    AttendanceAlarmSlot,
    AttendanceAlarmSlot,
    AttendanceAlarmSlot,
  ];
}

export type AttendancePermissionState = 'granted' | 'denied' | 'default' | 'unsupported';
export type ExactAlarmPermissionState = 'granted' | 'denied' | 'unsupported';

export interface AttendanceOccurrence {
  id: number;
  slotId: 1 | 2 | 3 | 4;
  kind: 'start' | 'grace';
  label: string;
  at: Date;
  title: string;
  body: string;
}

export interface AttendanceSyncResult {
  scheduledCount: number;
  permission: AttendancePermissionState;
  exactAlarm: ExactAlarmPermissionState;
  nextOccurrence: AttendanceOccurrence | null;
  isNative: boolean;
  errorMessage?: string;
}

export interface AlarmComputedPreview {
  valid: boolean;
  startStr: string;
  endStr: string;
  reminderStr: string | null;
  hasReminder: boolean;
  startMinutes: number;
  graceMinutes: number;
  remindBeforeEndMinutes: number;
  endMinutesTotal: number;
  reminderMinutesTotal: number;
  wrapsEndNextDay: boolean;
  wrapsRemNextDay: boolean;
}

const STORAGE_KEY = 'noor_simu_attendance_alarms_v1';
const ATTENDANCE_ID_BASE = 90000000;
const ATTENDANCE_ID_END = 90009999;
const MAX_SCHEDULED_NOTIFICATIONS = 120;
const MAX_SCAN_DAYS = 180;
const WEB_SW_PATH = './notifications-sw.js';

const readyChannels = new Set<string>();
let legacyChannelsCleaned = false;
let activePreviewAudio: HTMLAudioElement | null = null;

export function getToneOption(toneId: AttendanceToneId): AttendanceToneOption {
  return ATTENDANCE_TONES.find((t) => t.id === toneId) ?? ATTENDANCE_TONES[0];
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function getTodayLocalDateStr(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidTimeStr(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isValidDateStr(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function parseLocalDateStr(dateStr: string): Date | null {
  if (!isValidDateStr(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt;
}

function toUtcDayNumber(dt: Date): number {
  return Math.floor(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) / 86400000);
}

function formatMinutesClock(totalMinutes: number): { str: string; nextDay: boolean } {
  const nextDay = totalMinutes >= 1440;
  const norm = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return {
    str: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    nextDay,
  };
}

export function formatArabicDateTime(dt: Date): string {
  try {
    return new Intl.DateTimeFormat('ar-IQ', {
      weekday: 'long',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(dt);
  } catch {
    return `${dt.toLocaleDateString()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  }
}

export function formatArabicShortDate(dt: Date): string {
  try {
    return new Intl.DateTimeFormat('ar-IQ', {
      weekday: 'long',
      month: 'numeric',
      day: 'numeric',
    }).format(dt);
  } catch {
    return dt.toLocaleDateString();
  }
}

export function createDefaultAttendanceSettings(): AttendanceSettings {
  return {
    masterEnabled: false,
    cycleMode: 'daily',
    startDate: getTodayLocalDateStr(),
    workDays: 7,
    restDays: 7,
    toneId: 'default',
    alarms: [
      { id: 1, label: 'البصمة 1 (الدخول)', enabled: true, time: '07:00', graceMinutes: 30, remindBeforeEndMinutes: 10 },
      { id: 2, label: 'البصمة 2', enabled: false, time: '12:00', graceMinutes: 30, remindBeforeEndMinutes: 10 },
      { id: 3, label: 'البصمة 3', enabled: false, time: '16:00', graceMinutes: 30, remindBeforeEndMinutes: 10 },
      { id: 4, label: 'البصمة 4 (الخروج)', enabled: true, time: '19:00', graceMinutes: 30, remindBeforeEndMinutes: 10 },
    ],
  };
}

function sanitizeSlot(raw: unknown, fallback: AttendanceAlarmSlot): AttendanceAlarmSlot {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const label =
    typeof obj.label === 'string' && obj.label.trim().length > 0
      ? obj.label.trim().slice(0, 40)
      : fallback.label;
  const graceMinutes = clampInt(obj.graceMinutes, 0, 240, fallback.graceMinutes);
  const rawRemind = clampInt(obj.remindBeforeEndMinutes, 0, 240, fallback.remindBeforeEndMinutes);
  const remindBeforeEndMinutes = graceMinutes > 0 ? Math.min(rawRemind, Math.max(0, graceMinutes - 1)) : 0;
  return {
    id: fallback.id,
    label,
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : fallback.enabled,
    time: isValidTimeStr(obj.time) ? obj.time : fallback.time,
    graceMinutes,
    remindBeforeEndMinutes,
  };
}

function isValidToneId(val: unknown): val is AttendanceToneId {
  return ATTENDANCE_TONES.some((t) => t.id === val);
}

export function sanitizeAttendanceSettings(raw: unknown): AttendanceSettings {
  const defaults = createDefaultAttendanceSettings();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;
  const rawAlarms = Array.isArray(obj.alarms) ? obj.alarms : [];
  return {
    masterEnabled: typeof obj.masterEnabled === 'boolean' ? obj.masterEnabled : defaults.masterEnabled,
    cycleMode: obj.cycleMode === 'shift_on_off' ? 'shift_on_off' : 'daily',
    startDate: isValidDateStr(obj.startDate) && parseLocalDateStr(obj.startDate) ? obj.startDate : defaults.startDate,
    workDays: clampInt(obj.workDays, 1, 60, defaults.workDays),
    restDays: clampInt(obj.restDays, 0, 60, defaults.restDays),
    toneId: isValidToneId(obj.toneId) ? obj.toneId : defaults.toneId,
    alarms: [
      sanitizeSlot(rawAlarms[0], defaults.alarms[0]),
      sanitizeSlot(rawAlarms[1], defaults.alarms[1]),
      sanitizeSlot(rawAlarms[2], defaults.alarms[2]),
      sanitizeSlot(rawAlarms[3], defaults.alarms[3]),
    ],
  };
}

export function loadAttendanceSettings(): AttendanceSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultAttendanceSettings();
    return sanitizeAttendanceSettings(JSON.parse(raw));
  } catch {
    return createDefaultAttendanceSettings();
  }
}

export function saveAttendanceSettings(settings: AttendanceSettings): AttendanceSettings {
  const clean = sanitizeAttendanceSettings(settings);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    console.log('[AttendanceAlarm] Saved', {
      masterEnabled: clean.masterEnabled,
      cycleMode: clean.cycleMode,
      startDate: clean.startDate,
      toneId: clean.toneId,
      enabledAlarms: clean.alarms.filter((a) => a.enabled).map((a) => `${a.label} @ ${a.time}`),
      timeZone: (() => {
        try {
          return Intl.DateTimeFormat().resolvedOptions().timeZone;
        } catch {
          return 'unknown';
        }
      })(),
      utcOffsetMin: -new Date().getTimezoneOffset(),
    });
  } catch (err) {
    console.warn('[AttendanceAlarm] Save failed (localStorage unavailable):', err);
  }
  return clean;
}

export function hasAnyEnabledAlarm(settings: AttendanceSettings): boolean {
  return settings.masterEnabled && settings.alarms.some((a) => a.enabled);
}

export function isAttendanceWorkDay(date: Date, settings: AttendanceSettings): boolean {
  if (settings.cycleMode === 'daily') {
    return true;
  }

  const start = parseLocalDateStr(settings.startDate);
  if (!start) return false;
  const diff = toUtcDayNumber(date) - toUtcDayNumber(start);
  if (diff < 0) return false;

  const work = clampInt(settings.workDays, 1, 60, 7);
  const rest = clampInt(settings.restDays, 0, 60, 7);
  const period = work + rest;
  if (period <= 0) return false;
  return (diff % period) < work;
}

export function getCycleDayStatus(
  settings: AttendanceSettings,
  now: Date = new Date(),
): 'active' | 'rest' | 'before_start' {
  if (settings.cycleMode === 'daily') return 'active';
  const start = parseLocalDateStr(settings.startDate);
  if (!start) return 'before_start';
  const diff = toUtcDayNumber(now) - toUtcDayNumber(start);
  if (diff < 0) return 'before_start';
  return isAttendanceWorkDay(now, settings) ? 'active' : 'rest';
}

export function computeAlarmPreview(slot: AttendanceAlarmSlot): AlarmComputedPreview {
  if (!isValidTimeStr(slot.time)) {
    return {
      valid: false,
      startStr: '--:--',
      endStr: '--:--',
      reminderStr: null,
      hasReminder: false,
      startMinutes: 0,
      graceMinutes: 0,
      remindBeforeEndMinutes: 0,
      endMinutesTotal: 0,
      reminderMinutesTotal: 0,
      wrapsEndNextDay: false,
      wrapsRemNextDay: false,
    };
  }
  const [h, m] = slot.time.split(':').map(Number);
  const startMinutes = h * 60 + m;
  const graceMinutes = clampInt(slot.graceMinutes, 0, 240, 30);
  const rawRemind = clampInt(slot.remindBeforeEndMinutes, 0, 240, 10);
  const remindBeforeEndMinutes = graceMinutes > 0 ? Math.min(rawRemind, Math.max(0, graceMinutes - 1)) : 0;
  const endMinutesTotal = startMinutes + graceMinutes;
  const hasReminder = graceMinutes > 0 && remindBeforeEndMinutes > 0 && remindBeforeEndMinutes < graceMinutes;
  const reminderMinutesTotal = startMinutes + (graceMinutes - remindBeforeEndMinutes);

  const endFmt = formatMinutesClock(endMinutesTotal);
  const remFmt = formatMinutesClock(reminderMinutesTotal);
  return {
    valid: true,
    startStr: slot.time,
    endStr: endFmt.str,
    reminderStr: hasReminder ? remFmt.str : null,
    hasReminder,
    startMinutes,
    graceMinutes,
    remindBeforeEndMinutes,
    endMinutesTotal,
    reminderMinutesTotal,
    wrapsEndNextDay: endFmt.nextDay,
    wrapsRemNextDay: hasReminder ? remFmt.nextDay : false,
  };
}

export function buildUpcomingAttendanceOccurrences(
  settings: AttendanceSettings,
  now: Date = new Date(),
  maxScanDays: number = MAX_SCAN_DAYS,
  maxNotifications: number = MAX_SCHEDULED_NOTIFICATIONS,
): AttendanceOccurrence[] {
  const clean = sanitizeAttendanceSettings(settings);
  const enabledSlots = clean.alarms.filter((s) => s.enabled);
  if (enabledSlots.length === 0) return [];

  const minTriggerMs = now.getTime() + 5000;
  const collected: Omit<AttendanceOccurrence, 'id'>[] = [];
  const baseDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

  for (let offset = 0; offset < maxScanDays; offset++) {
    const dayDate = new Date(baseDay.getFullYear(), baseDay.getMonth(), baseDay.getDate() + offset, 0, 0, 0, 0);
    if (!isAttendanceWorkDay(dayDate, clean)) continue;

    for (const slot of enabledSlots) {
      const preview = computeAlarmPreview(slot);
      if (!preview.valid) continue;

      const y = dayDate.getFullYear();
      const mo = dayDate.getMonth();
      const d = dayDate.getDate();
      const startAt = new Date(y, mo, d, Math.floor(preview.startMinutes / 60), preview.startMinutes % 60, 0, 0);
      if (startAt.getTime() > minTriggerMs) {
        const graceNote =
          preview.graceMinutes > 0
            ? ` (مدة السماحية ${preview.graceMinutes} دقيقة وتنتهي الساعة ${preview.endStr})`
            : '';
        collected.push({
          slotId: slot.id,
          kind: 'start',
          label: slot.label,
          at: startAt,
          title: `حان وقت ${slot.label}`,
          body: `لا تنسَ تسجيل البصمة الآن الساعة ${preview.startStr}${graceNote}.`,
        });
      }

      if (preview.hasReminder && preview.reminderStr) {
        const remAt = new Date(
          y,
          mo,
          d,
          Math.floor(preview.reminderMinutesTotal / 60),
          preview.reminderMinutesTotal % 60,
          0,
          0,
        );
        if (remAt.getTime() > minTriggerMs) {
          collected.push({
            slotId: slot.id,
            kind: 'grace',
            label: slot.label,
            at: remAt,
            title: `تنبيه قبل انتهاء سماحية ${slot.label}`,
            body: `تبقى ${preview.remindBeforeEndMinutes} دقيقة فقط قبل انتهاء مهلة البصمة الساعة ${preview.endStr}!`,
          });
        }
      }
    }

    if (collected.length >= maxNotifications * 2) break;
  }

  collected.sort((a, b) => a.at.getTime() - b.at.getTime());
  return collected.slice(0, maxNotifications).map((item, idx) => ({
    ...item,
    id: ATTENDANCE_ID_BASE + idx,
  }));
}

export function findNextActiveWorkDay(settings: AttendanceSettings, now: Date = new Date()): Date | null {
  const clean = sanitizeAttendanceSettings(settings);
  const baseDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  for (let offset = 0; offset < MAX_SCAN_DAYS; offset++) {
    const dayDate = new Date(baseDay.getFullYear(), baseDay.getMonth(), baseDay.getDate() + offset, 0, 0, 0, 0);
    if (isAttendanceWorkDay(dayDate, clean)) return dayDate;
  }
  return null;
}

let activeAlarmRepeatTimer: number | null = null;

export function stopAttendanceAlarmAudio(): void {
  if (activeAlarmRepeatTimer !== null) {
    window.clearInterval(activeAlarmRepeatTimer);
    activeAlarmRepeatTimer = null;
  }
  if (activePreviewAudio) {
    try {
      activePreviewAudio.pause();
      activePreviewAudio.currentTime = 0;
    } catch {
      // Ignore audio reset error
    }
    activePreviewAudio = null;
  }
  try {
    if ('vibrate' in navigator) navigator.vibrate(0);
  } catch {
    // Ignore vibrate stop error
  }
}

export function previewAttendanceTone(toneId: AttendanceToneId): void {
  const option = getToneOption(toneId);
  if (activePreviewAudio) {
    try {
      activePreviewAudio.pause();
      activePreviewAudio.currentTime = 0;
    } catch {
      // Ignore audio reset error
    }
    activePreviewAudio = null;
  }

  if (option.vibrateOnly) {
    console.log('[AttendanceAlarm] Audio: vibrate-only mode', { toneId });
    try {
      if ('vibrate' in navigator) {
        navigator.vibrate([260, 120, 260, 120, 260]);
      }
    } catch {
      // Ignore unsupported vibrate
    }
    return;
  }

  if (option.previewUrl) {
    try {
      const audio = new Audio(option.previewUrl);
      audio.volume = 1.0;
      activePreviewAudio = audio;
      console.log('[AttendanceAlarm] Audio: playing file', {
        toneId,
        url: option.previewUrl,
      });
      void audio
        .play()
        .then(() => {
          console.log('[AttendanceAlarm] Audio: playback started', { toneId });
        })
        .catch((err) => {
          console.warn('[AttendanceAlarm] Audio: file playback blocked/failed, using fallback beep', err);
          playFallbackBeep();
        });
      return;
    } catch (err) {
      console.warn('[AttendanceAlarm] Audio: constructor failed, using fallback beep', err);
      playFallbackBeep();
      return;
    }
  }

  playFallbackBeep();
}

let sharedFallbackAudioCtx: AudioContext | null = null;

function getFallbackAudioCtx(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      console.warn('[AttendanceAlarm] Audio: AudioContext unsupported');
      return null;
    }
    if (!sharedFallbackAudioCtx || sharedFallbackAudioCtx.state === 'closed') {
      sharedFallbackAudioCtx = new AudioCtx();
    }
    if (sharedFallbackAudioCtx.state === 'suspended') {
      void sharedFallbackAudioCtx.resume().catch(() => {});
    }
    return sharedFallbackAudioCtx;
  } catch {
    return null;
  }
}

export function unlockAttendanceAudio(): void {
  const ctx = getFallbackAudioCtx();
  console.log('[AttendanceAlarm] Audio unlock', { state: ctx?.state ?? 'unavailable' });
}

export function ringAttendanceAlarmForeground(toneId: AttendanceToneId): void {
  console.log('[AttendanceAlarm] Foreground ring started (auto-stops after 4 rings)', {
    toneId,
    at: new Date().toString(),
  });
  stopAttendanceAlarmAudio();
  previewAttendanceTone(toneId);
  try {
    if ('vibrate' in navigator) {
      navigator.vibrate([320, 140, 320, 140, 320]);
    }
  } catch {
    // Ignore vibrate unsupported
  }
  let ringsLeft = 4;
  activeAlarmRepeatTimer = window.setInterval(() => {
    ringsLeft -= 1;
    if (ringsLeft <= 0) {
      stopAttendanceAlarmAudio();
      return;
    }
    previewAttendanceTone(toneId);
  }, 4500);
}

function playFallbackBeep(): void {
  try {
    const ctx = getFallbackAudioCtx();
    if (!ctx) return;
    const playNow = () => {
      console.log('[AttendanceAlarm] Audio: fallback beep playing', { ctxState: ctx.state });
      const now = ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        const start = now + i * 0.28;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i === 0 ? 784 : 988, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.22, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.24);
      }
    };
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(playNow)
        .catch((err) => console.warn('[AttendanceAlarm] Audio: fallback context resume blocked', err));
    } else {
      playNow();
    }
  } catch (err) {
    console.warn('[AttendanceAlarm] Audio: fallback beep failed', err);
  }
}

function mapNativePerm(display?: string): AttendancePermissionState {
  if (display === 'granted') return 'granted';
  if (display === 'denied') return 'denied';
  return 'default';
}

async function cleanupLegacyChannels(): Promise<void> {
  if (!Capacitor.isNativePlatform() || legacyChannelsCleaned) return;
  legacyChannelsCleaned = true;
  for (const oldId of LEGACY_CHANNEL_IDS) {
    try {
      await LocalNotifications.deleteChannel({ id: oldId });
    } catch {
      // Ignore if channel does not exist
    }
  }
}

async function ensureToneChannel(toneId: AttendanceToneId): Promise<AttendanceToneOption> {
  const tone = getToneOption(toneId);
  if (!Capacitor.isNativePlatform() || readyChannels.has(tone.channelId)) return tone;
  await cleanupLegacyChannels();
  try {
    await LocalNotifications.createChannel({
      id: tone.channelId,
      name: `منبه البصمة (${tone.labelAr})`,
      description: 'تنبيهات أوقات بصمة الدوام وقبل انتهاء مدة السماحية (تعمل بدون إنترنت)',
      // Standard Android API 26+ importance: 4 = HIGH (heads-up + sound), 3 = DEFAULT (no popup chime hijack)
      importance: tone.vibrateOnly ? 3 : 4,
      visibility: 1,
      vibration: true,
      lights: true,
      ...(tone.androidSound ? { sound: tone.androidSound } : {}),
    });
    readyChannels.add(tone.channelId);
  } catch (err) {
    console.warn('Could not create attendance notification channel:', err);
  }
  return tone;
}

export interface ReceivedAttendanceEvent {
  slotId?: number;
  kind?: 'start' | 'grace';
  title?: string;
  body?: string;
}

/**
 * Listens for Capacitor native local notifications arriving while the app is open,
 * so the ringing modal and alarm audio trigger immediately on Android too.
 */
export async function registerAttendanceAlarmListener(
  onAlarmReceived: (evt: ReceivedAttendanceEvent) => void,
): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }
  try {
    const handle = await LocalNotifications.addListener('localNotificationReceived', (notif) => {
      const extra = (notif.extra && typeof notif.extra === 'object' ? notif.extra : {}) as Record<
        string,
        unknown
      >;
      if (extra.type !== 'ATTENDANCE_ALARM') return;
      onAlarmReceived({
        slotId: typeof extra.slotId === 'number' ? extra.slotId : undefined,
        kind: extra.kind === 'grace' ? 'grace' : 'start',
        title: typeof notif.title === 'string' ? notif.title : undefined,
        body: typeof notif.body === 'string' ? notif.body : undefined,
      });
    });
    return () => {
      void handle.remove().catch(() => {});
    };
  } catch {
    return () => {};
  }
}

export async function checkExactAlarmPermission(): Promise<ExactAlarmPermissionState> {
  if (!Capacitor.isNativePlatform()) return 'unsupported';
  try {
    const status = await LocalNotifications.checkExactNotificationSetting();
    return status.exact_alarm === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

export async function openExactAlarmSettings(): Promise<ExactAlarmPermissionState> {
  if (!Capacitor.isNativePlatform()) return 'unsupported';
  try {
    const status = await LocalNotifications.changeExactNotificationSetting();
    return status.exact_alarm === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

export async function getAttendancePermission(): Promise<AttendancePermissionState> {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      return mapNativePerm(status.display);
    } catch {
      return 'unsupported';
    }
  }
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export async function requestAttendancePermission(toneId: AttendanceToneId = 'default'): Promise<AttendancePermissionState> {
  if (Capacitor.isNativePlatform()) {
    try {
      await ensureToneChannel(toneId);
      const status = await LocalNotifications.requestPermissions();
      return mapNativePerm(status.display);
    } catch {
      return 'unsupported';
    }
  }
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export async function cancelScheduledAttendanceNotifications(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const toCancel = pending.notifications
      .filter((n) => n.id >= ATTENDANCE_ID_BASE && n.id <= ATTENDANCE_ID_END)
      .map((n) => ({ id: n.id }));
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
    }
  } catch (err) {
    console.warn('Failed to cancel previous attendance alarms:', err);
  }
}

export async function syncAttendanceNotifications(
  settings: AttendanceSettings,
  options?: { requestPermission?: boolean; onlyIfLowPending?: boolean },
): Promise<AttendanceSyncResult> {
  const clean = saveAttendanceSettings(settings);
  const upcoming = clean.masterEnabled ? buildUpcomingAttendanceOccurrences(clean) : [];
  const nextOccurrence = upcoming[0] ?? null;
  const tz = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return 'unknown';
    }
  })();

  if (!Capacitor.isNativePlatform()) {
    let permission = await getAttendancePermission();
    if (options?.requestPermission && permission === 'default') {
      permission = await requestAttendancePermission(clean.toneId);
    }
    console.log('[AttendanceAlarm] Scheduled (WEB - foreground timer only)', {
      masterEnabled: clean.masterEnabled,
      permission,
      upcomingCount: upcoming.length,
      nextLocal: nextOccurrence ? nextOccurrence.at.toString() : null,
      nextIso: nextOccurrence ? nextOccurrence.at.toISOString() : null,
      timeZone: tz,
      note: 'Web browsers cannot guarantee background ringing when screen is off or tab is closed; use Android APK for background alarms.',
    });
    return {
      scheduledCount: upcoming.length,
      permission,
      exactAlarm: 'unsupported',
      nextOccurrence,
      isNative: false,
    };
  }

  const tone = await ensureToneChannel(clean.toneId);
  let permission = await getAttendancePermission();
  if (options?.requestPermission && permission !== 'granted') {
    permission = await requestAttendancePermission(clean.toneId);
  }
  const exactAlarm = await checkExactAlarmPermission();
  console.log('[AttendanceAlarm] Permission (NATIVE)', {
    permission,
    exactAlarm,
    channelId: tone.channelId,
    androidSound: tone.androidSound ?? '(device default)',
    timeZone: tz,
  });

  if (options?.onlyIfLowPending && clean.masterEnabled && upcoming.length > 0 && permission === 'granted') {
    try {
      const pending = await LocalNotifications.getPending();
      const attPendingCount = pending.notifications.filter(
        (n) => n.id >= ATTENDANCE_ID_BASE && n.id <= ATTENDANCE_ID_END,
      ).length;
      if (attPendingCount >= Math.min(24, upcoming.length)) {
        return {
          scheduledCount: attPendingCount,
          permission,
          exactAlarm,
          nextOccurrence,
          isNative: true,
        };
      }
    } catch {
      // Proceed with full sync if getPending fails
    }
  }

  await cancelScheduledAttendanceNotifications();

  if (!clean.masterEnabled || upcoming.length === 0 || permission !== 'granted') {
    console.log('[AttendanceAlarm] Scheduled (NATIVE skipped)', {
      masterEnabled: clean.masterEnabled,
      upcomingCount: upcoming.length,
      permission,
    });
    return {
      scheduledCount: 0,
      permission,
      exactAlarm,
      nextOccurrence: clean.masterEnabled ? nextOccurrence : null,
      isNative: true,
    };
  }

  try {
    await LocalNotifications.schedule({
      notifications: upcoming.map((occ) => ({
        id: occ.id,
        title: occ.title,
        body: occ.body,
        channelId: tone.channelId,
        ...(tone.androidSound ? { sound: tone.androidSound } : {}),
        autoCancel: true,
        schedule: {
          at: occ.at,
          allowWhileIdle: true,
        },
        extra: {
          type: 'ATTENDANCE_ALARM',
          slotId: occ.slotId,
          kind: occ.kind,
        },
      })),
    });
    console.log('[AttendanceAlarm] Scheduled (NATIVE OK)', {
      count: upcoming.length,
      nextLocal: nextOccurrence ? nextOccurrence.at.toString() : null,
      nextIso: nextOccurrence ? nextOccurrence.at.toISOString() : null,
      timeZone: tz,
      exactAlarm,
    });
    return {
      scheduledCount: upcoming.length,
      permission,
      exactAlarm,
      nextOccurrence,
      isNative: true,
    };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    console.warn('[AttendanceAlarm] Scheduled (NATIVE FAILED):', err);
    return {
      scheduledCount: 0,
      permission,
      exactAlarm,
      nextOccurrence,
      isNative: true,
      errorMessage,
    };
  }
}

export async function sendTestAttendanceNotification(
  slot?: AttendanceAlarmSlot,
  toneId: AttendanceToneId = 'default',
  options?: { skipAudioPreview?: boolean },
): Promise<{
  ok: boolean;
  permission: AttendancePermissionState;
}> {
  const label = slot?.label || 'البصمة 1';
  const grace = slot?.graceMinutes ?? 30;
  const tone = getToneOption(toneId);
  const title = `تجربة منبه ${label}`;
  const body =
    grace > 0
      ? `تم ضبط النغمة (${tone.labelAr}). سيصلك تنبيه عند وقت البصمة وآخر قبل انتهاء السماحية (${grace} دقيقة).`
      : `تم ضبط النغمة (${tone.labelAr}) وسيعمل المنبه حتى عند إغلاق التطبيق.`;

  if (Capacitor.isNativePlatform()) {
    await ensureToneChannel(toneId);
    let permission = await getAttendancePermission();
    if (permission !== 'granted') {
      permission = await requestAttendancePermission(toneId);
    }
    console.log('[AttendanceAlarm] Test notification (NATIVE)', { permission, channelId: tone.channelId });
    if (permission !== 'granted') return { ok: false, permission };
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: ATTENDANCE_ID_END,
            title,
            body,
            channelId: tone.channelId,
            ...(tone.androidSound ? { sound: tone.androidSound } : {}),
            autoCancel: true,
            schedule: { at: new Date(Date.now() + 800), allowWhileIdle: true },
            extra: { type: 'ATTENDANCE_ALARM_TEST' },
          },
        ],
      });
      if (!options?.skipAudioPreview) {
        previewAttendanceTone(toneId);
      }
      return { ok: true, permission };
    } catch (err) {
      console.warn('[AttendanceAlarm] Test notification (NATIVE FAILED):', err);
      return { ok: false, permission };
    }
  }

  if (!options?.skipAudioPreview) {
    previewAttendanceTone(toneId);
  }

  let permission = await getAttendancePermission();
  if (permission === 'default') {
    permission = await requestAttendancePermission(toneId);
  }
  console.log('[AttendanceAlarm] Test notification (WEB)', { permission, toneId });
  if (permission !== 'granted') return { ok: false, permission };

  try {
    if ('serviceWorker' in navigator && window.isSecureContext) {
      const reg = await navigator.serviceWorker.register(WEB_SW_PATH);
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          dir: 'rtl',
          lang: 'ar',
          silent: Boolean(tone.vibrateOnly),
          tag: `noor-simu-attendance-test-${Date.now()}`,
          icon: './assets/aistudio/icon_05b049dc.jpg',
          badge: './assets/aistudio/icon_05b049dc.jpg',
        });
        return { ok: true, permission };
      }
    }
    new Notification(title, {
      body,
      dir: 'rtl',
      lang: 'ar',
      silent: Boolean(tone.vibrateOnly),
      icon: './assets/aistudio/icon_05b049dc.jpg',
    });
    return { ok: true, permission };
  } catch (err) {
    console.warn('Web test attendance alarm failed:', err);
    return { ok: false, permission };
  }
}
