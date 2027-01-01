import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type ShiftCode = 'A' | 'B' | 'C' | 'D' | 'day';
export type LogCategory = 'fault' | 'out_of_service' | 'change' | 'resolved';
export type LogStatus = 'open' | 'confirmed' | 'out_of_service' | 'resolved';
export type LogSeverity = 'low' | 'medium' | 'high' | 'critical';

export const SHIFT_OPTIONS: Array<{ id: ShiftCode; labelAr: string }> = [
  { id: 'A', labelAr: 'شفت A' },
  { id: 'B', labelAr: 'شفت B' },
  { id: 'C', labelAr: 'شفت C' },
  { id: 'D', labelAr: 'شفت D' },
  { id: 'day', labelAr: 'دوام نهاري' },
];

export const SHIFT_LABELS: Record<ShiftCode, string> = {
  A: 'شفت A',
  B: 'شفت B',
  C: 'شفت C',
  D: 'شفت D',
  day: 'دوام نهاري',
};

export const CATEGORY_LABELS: Record<LogCategory, string> = {
  fault: 'عطل / خلل',
  out_of_service: 'خارج الخدمة / عزل',
  change: 'تغيير تشغيلي',
  resolved: 'تم الإصلاح',
};

export const STATUS_LABELS: Record<LogStatus, string> = {
  open: 'بلاغ مفتوح',
  confirmed: 'مؤكد من المشرف',
  out_of_service: 'خارج الخدمة',
  resolved: 'تم الحل',
};

export const SEVERITY_LABELS: Record<LogSeverity, string> = {
  low: 'بسيط',
  medium: 'متوسط',
  high: 'مرتفع',
  critical: 'حرج',
};

export type ReportAccessRole =
  | 'shift_supervisor'
  | 'report_supervisor'
  | 'section_head'
  | 'department_head'
  | 'station_manager';
export type AssignedShiftCode = 'A' | 'B' | 'C' | 'D' | 'all';

export const ALL_REPORT_ACCESS_ROLES: ReportAccessRole[] = [
  'shift_supervisor',
  'report_supervisor',
  'section_head',
  'department_head',
  'station_manager',
];

export const OVERSIGHT_REPORT_ROLES: ReportAccessRole[] = [
  'station_manager',
  'department_head',
  'section_head',
  'report_supervisor',
];

export function isOversightReportRole(role: string): boolean {
  return (
    role === 'station_manager' ||
    role === 'department_head' ||
    role === 'section_head' ||
    role === 'report_supervisor'
  );
}

export function parseReportAccessRole(val: unknown): ReportAccessRole {
  if (
    val === 'station_manager' ||
    val === 'department_head' ||
    val === 'section_head' ||
    val === 'report_supervisor'
  ) {
    return val;
  }
  return 'shift_supervisor';
}

export const REPORT_ROLE_LABELS: Record<'owner' | ReportAccessRole | 'viewer', string> = {
  owner: 'مالك النظام (تحكم كامل)',
  station_manager: 'مدير المحطة المسؤول',
  department_head: 'مدير قسم',
  section_head: 'مسؤول شعبة',
  report_supervisor: 'مشرف تقارير فقط',
  shift_supervisor: 'مسؤول شفت (قسم)',
  viewer: 'مشاهدة فقط',
};

export const REPORT_ROLE_ORDER: Record<ReportAccessRole, number> = {
  station_manager: 0,
  department_head: 1,
  section_head: 2,
  report_supervisor: 3,
  shift_supervisor: 4,
};

export interface ReportAccessRecord {
  email: string;
  role: ReportAccessRole;
  assignedShift: AssignedShiftCode;
  label: string;
  addedByUid: string;
  createdAtMs: number | null;
  updatedAtMs: number | null;
}

export interface UserReportPermission {
  isOwner: boolean;
  canWriteReports: boolean;
  hasReportRole: boolean;
  isOffDutyShift: boolean;
  role: 'owner' | ReportAccessRole | 'viewer';
  assignedShift: AssignedShiftCode | null;
  label: string;
}

export const OWNER_ADMIN_EMAIL = 'mohammednaserloti@gmail.com';
export const SHIFT_ROTATION_ORDER: Array<'A' | 'B' | 'C' | 'D'> = ['B', 'C', 'D', 'A'];
const SHIFT_ANCHOR_UTC_MS = Date.UTC(2027, 0, 1); // 2027-01-01 07:00 AM Baghdad = Shift B
const OPERATIONAL_DAY_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getSavedUserShift(): ShiftCode {
  return getCurrentShiftAuto();
}

export function saveUserShift(_shift: ShiftCode): void {
  // Shift schedule is fixed automatically (07:00 -> 07:00 Baghdad time).
}

function formatBaghdadYmd(date: Date): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Baghdad',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value ?? '2027';
    const m = parts.find((p) => p.type === 'month')?.value ?? '01';
    const d = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${y}-${m}-${d}`;
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

/** Operational day runs from 07:00 AM Baghdad to next day 06:59 AM Baghdad. */
export function getIraqOperationalDayKey(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() - OPERATIONAL_DAY_OFFSET_MS);
  return formatBaghdadYmd(shifted);
}

/** Alias kept for existing callers — uses operational 07:00→07:00 day boundary. */
export function getIraqDayKey(date: Date = new Date()): string {
  return getIraqOperationalDayKey(date);
}

/** Fixed rotating shift: 2027-01-01 (07:00 → next day 07:00) = Shift B, cycle B → C → D → A. */
export function getCurrentShiftAuto(date: Date = new Date()): 'A' | 'B' | 'C' | 'D' {
  const dayKey = getIraqOperationalDayKey(date);
  const [yStr, mStr, dStr] = dayKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return 'C';
  const curUtcMs = Date.UTC(y, m - 1, d);
  const diffDays = Math.round((curUtcMs - SHIFT_ANCHOR_UTC_MS) / DAY_MS);
  const idx = ((diffDays % 4) + 4) % 4;
  return SHIFT_ROTATION_ORDER[idx];
}

export function getNextDayKey(dayKey: string): string {
  const [yStr, mStr, dStr] = dayKey.split('-');
  const dt = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr) + 1));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getShiftWindowLabelAr(date: Date = new Date()): string {
  const startDay = getIraqOperationalDayKey(date);
  const endDay = getNextDayKey(startDay);
  return `7:00 ص (${startDay}) إلى 7:00 ص (${endDay})`;
}

export function formatIraqTimeShort(ms: number | null): string {
  if (!ms) return '';
  try {
    return new Intl.DateTimeFormat('ar-IQ', {
      timeZone: 'Asia/Baghdad',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      month: 'numeric',
      day: 'numeric',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString();
  }
}

function getSafeAuthorName(user: User): string {
  const base = user.displayName?.trim() || user.email?.split('@')[0]?.trim() || 'مشغل';
  return base.slice(0, 80);
}

export interface StationLogRecord {
  id: string;
  authorUid: string;
  authorName: string;
  shift: ShiftCode;
  category: LogCategory;
  status: LogStatus;
  severity: LogSeverity;
  equipmentId: string;
  equipmentName: string;
  title: string;
  details: string;
  dayKey: string;
  updatedByName: string;
  createdAtMs: number | null;
  updatedAtMs: number | null;
}

export interface ShiftHandoverRecord {
  id: string;
  authorUid: string;
  authorName: string;
  shift: ShiftCode;
  dayKey: string;
  summary: string;
  openIssuesCount: number;
  acknowledged: boolean;
  acknowledgedByUid: string;
  acknowledgedByName: string;
  createdAtMs: number | null;
  updatedAtMs: number | null;
}

export interface FieldLessonRecord {
  id: string;
  authorUid: string;
  authorName: string;
  shift: ShiftCode;
  unit: string;
  equipmentId: string;
  problem: string;
  cause: string;
  solution: string;
  createdAtMs: number | null;
  updatedAtMs: number | null;
}

export interface LeaderboardRecord {
  ownerId: string;
  displayName: string;
  shift: ShiftCode;
  challengeBestScore: number;
  totalRounds: number;
  reportsCount: number;
  lessonsCount: number;
  badgesCount: number;
  updatedAtMs: number | null;
}

export interface DailyStationBrief {
  dayKey: string;
  openCount: number;
  outOfServiceCount: number;
  changesCount: number;
  resolvedCount: number;
  latestTitle: string | null;
  latestSeverity: LogSeverity | null;
}

function asShift(val: unknown): ShiftCode {
  return val === 'A' || val === 'B' || val === 'C' || val === 'D' || val === 'day' ? val : 'A';
}

function asCategory(val: unknown): LogCategory {
  return val === 'fault' || val === 'out_of_service' || val === 'change' || val === 'resolved'
    ? val
    : 'fault';
}

function asStatus(val: unknown): LogStatus {
  return val === 'open' || val === 'confirmed' || val === 'out_of_service' || val === 'resolved'
    ? val
    : 'open';
}

function asSeverity(val: unknown): LogSeverity {
  return val === 'low' || val === 'medium' || val === 'high' || val === 'critical'
    ? val
    : 'medium';
}

function tsToMs(val: unknown): number | null {
  return val instanceof Timestamp ? val.toMillis() : null;
}

export function checkIsOwnerAdmin(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.trim().toLowerCase() === OWNER_ADMIN_EMAIL;
}

export async function fetchUserReportPermission(
  user: User | null,
  activeShiftOverride?: 'A' | 'B' | 'C' | 'D',
): Promise<UserReportPermission> {
  if (!user || !user.emailVerified) {
    return {
      isOwner: false,
      canWriteReports: false,
      hasReportRole: false,
      isOffDutyShift: false,
      role: 'viewer',
      assignedShift: null,
      label: '',
    };
  }
  if (checkIsOwnerAdmin(user)) {
    return {
      isOwner: true,
      canWriteReports: true,
      hasReportRole: true,
      isOffDutyShift: false,
      role: 'owner',
      assignedShift: 'all',
      label: 'مالك النظام',
    };
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    if (adminSnap.exists()) {
      return {
        isOwner: false,
        canWriteReports: true,
        hasReportRole: true,
        isOffDutyShift: false,
        role: 'station_manager',
        assignedShift: 'all',
        label: 'مشرف',
      };
    }
  } catch {
    // Ignore optional admin lookup failure
  }
  const activeShift = activeShiftOverride ?? getCurrentShiftAuto();
  const emailLower = user.email?.trim().toLowerCase() ?? '';
  if (emailLower) {
    try {
      const accessSnap = await getDoc(doc(db, 'reportAccess', emailLower));
      if (accessSnap.exists()) {
        const data = accessSnap.data() as Record<string, unknown>;
        const role = parseReportAccessRole(data.role);
        const rawShift = String(data.assignedShift ?? 'all');
        const assignedShift: AssignedShiftCode = isOversightReportRole(role)
          ? 'all'
          : rawShift === 'A' || rawShift === 'B' || rawShift === 'C' || rawShift === 'D'
            ? rawShift
            : 'all';
        const allowedToday =
          isOversightReportRole(role) || assignedShift === 'all' || assignedShift === activeShift;
        return {
          isOwner: false,
          canWriteReports: allowedToday,
          hasReportRole: true,
          isOffDutyShift: !allowedToday,
          role,
          assignedShift,
          label: String(data.label ?? ''),
        };
      }
    } catch {
      // Fall through to viewer
    }
  }
  return {
    isOwner: false,
    canWriteReports: false,
    hasReportRole: false,
    isOffDutyShift: false,
    role: 'viewer',
    assignedShift: null,
    label: '',
  };
}

export async function checkIsSupervisor(user: User | null): Promise<boolean> {
  const perm = await fetchUserReportPermission(user);
  return perm.canWriteReports;
}

const EMAIL_DOC_REGEX = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/;

export function subscribeReportAccessList(
  onData: (records: ReportAccessRecord[]) => void,
  onError?: (msg: string) => void,
): () => void {
  const path = 'reportAccess';
  const q = query(
    collection(db, path),
    where('role', 'in', ALL_REPORT_ACCESS_ROLES),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ReportAccessRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const role = parseReportAccessRole(data.role);
        const rawShift = String(data.assignedShift ?? 'all');
        const assignedShift: AssignedShiftCode = isOversightReportRole(role)
          ? 'all'
          : rawShift === 'A' || rawShift === 'B' || rawShift === 'C' || rawShift === 'D'
            ? rawShift
            : 'all';
        return {
          email: String(data.email ?? d.id),
          role,
          assignedShift,
          label: String(data.label ?? ''),
          addedByUid: String(data.addedByUid ?? ''),
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      });
      items.sort((a, b) => {
        if (REPORT_ROLE_ORDER[a.role] !== REPORT_ROLE_ORDER[b.role]) {
          return REPORT_ROLE_ORDER[a.role] - REPORT_ROLE_ORDER[b.role];
        }
        return a.email.localeCompare(b.email);
      });
      onData(items);
    },
    (err) => {
      console.warn('Report access list subscription error:', err);
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
      onError?.(`تعذر تحميل قائمة المسؤولين.${code ? ` (${code})` : ''}`);
    },
  );
}

export async function upsertReportAccess(
  ownerUser: User,
  input: {
    email: string;
    role: ReportAccessRole;
    assignedShift: AssignedShiftCode;
    label: string;
  },
): Promise<void> {
  if (!checkIsOwnerAdmin(ownerUser)) throw new Error('OWNER_ONLY');
  const emailLower = input.email.trim().toLowerCase();
  if (!EMAIL_DOC_REGEX.test(emailLower) || emailLower.length > 254) {
    throw new Error('INVALID_EMAIL');
  }
  const cleanLabel = input.label.trim().slice(0, 80);
  const path = `reportAccess/${emailLower}`;
  const ref = doc(db, 'reportAccess', emailLower);
  const assignedShift: AssignedShiftCode = isOversightReportRole(input.role)
    ? 'all'
    : input.assignedShift;
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        email: emailLower,
        role: input.role,
        assignedShift,
        label: cleanLabel,
        addedByUid: ownerUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        role: input.role,
        assignedShift,
        label: cleanLabel,
        addedByUid: ownerUser.uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeReportAccess(email: string): Promise<void> {
  const emailLower = email.trim().toLowerCase();
  const path = `reportAccess/${emailLower}`;
  try {
    await deleteDoc(doc(db, 'reportAccess', emailLower));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeStationLogs(
  onData: (records: StationLogRecord[]) => void,
  onError?: (msg: string) => void,
): () => void {
  const path = 'stationLogs';
  const q = query(
    collection(db, path),
    where('dayKey', '>=', '2000-01-01'),
    orderBy('dayKey', 'desc'),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: StationLogRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          authorUid: String(data.authorUid ?? ''),
          authorName: String(data.authorName ?? 'مشغل'),
          shift: asShift(data.shift),
          category: asCategory(data.category),
          status: asStatus(data.status),
          severity: asSeverity(data.severity),
          equipmentId: String(data.equipmentId ?? ''),
          equipmentName: String(data.equipmentName ?? ''),
          title: String(data.title ?? ''),
          details: String(data.details ?? ''),
          dayKey: String(data.dayKey ?? ''),
          updatedByName: String(data.updatedByName ?? ''),
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      });
      items.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
      onData(items);
    },
    (err) => {
      console.warn('Station logs subscription error:', err);
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
      onError?.(`تعذر تحميل سجل المحطة المشترك حالياً.${code ? ` (${code})` : ''}`);
    },
  );
}

export async function createStationLog(
  user: User,
  input: {
    shift: ShiftCode;
    category: LogCategory;
    severity: LogSeverity;
    equipmentId: string;
    equipmentName: string;
    title: string;
    details: string;
    isSupervisor: boolean;
  },
): Promise<void> {
  if (!user.emailVerified) throw new Error('EMAIL_NOT_VERIFIED');
  const title = input.title.trim().slice(0, 120);
  const details = input.details.trim().slice(0, 600);
  if (!title) throw new Error('INVALID_INPUT');

  const path = 'stationLogs';
  const authorName = getSafeAuthorName(user);
  const initialStatus: LogStatus =
    input.category === 'out_of_service'
      ? 'out_of_service'
      : input.category === 'resolved'
        ? 'resolved'
        : input.isSupervisor
          ? 'confirmed'
          : 'open';

  try {
    await addDoc(collection(db, path), {
      authorUid: user.uid,
      authorName,
      shift: input.shift,
      category: input.category,
      status: initialStatus,
      severity: input.severity,
      equipmentId: input.equipmentId.trim().slice(0, 64),
      equipmentName: input.equipmentName.trim().slice(0, 100),
      title,
      details,
      dayKey: getIraqDayKey(),
      updatedByName: authorName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStationLogStatus(
  user: User,
  record: StationLogRecord,
  nextStatus: LogStatus,
  nextCategory?: LogCategory,
): Promise<void> {
  if (!user.emailVerified) throw new Error('EMAIL_NOT_VERIFIED');
  const path = `stationLogs/${record.id}`;
  const updatedByName = getSafeAuthorName(user);
  try {
    await updateDoc(doc(db, 'stationLogs', record.id), {
      status: nextStatus,
      category: nextCategory ?? (nextStatus === 'resolved' ? 'resolved' : nextStatus === 'out_of_service' ? 'out_of_service' : record.category),
      updatedByName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStationLog(logId: string): Promise<void> {
  const path = `stationLogs/${logId}`;
  try {
    await deleteDoc(doc(db, 'stationLogs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeShiftHandovers(
  onData: (records: ShiftHandoverRecord[]) => void,
  onError?: (msg: string) => void,
): () => void {
  const path = 'shiftHandovers';
  const q = query(
    collection(db, path),
    where('dayKey', '>=', '2000-01-01'),
    orderBy('dayKey', 'desc'),
    limit(25),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ShiftHandoverRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          authorUid: String(data.authorUid ?? ''),
          authorName: String(data.authorName ?? 'مشغل'),
          shift: asShift(data.shift),
          dayKey: String(data.dayKey ?? ''),
          summary: String(data.summary ?? ''),
          openIssuesCount: Math.max(0, Math.min(200, Number(data.openIssuesCount ?? 0))),
          acknowledged: Boolean(data.acknowledged),
          acknowledgedByUid: String(data.acknowledgedByUid ?? ''),
          acknowledgedByName: String(data.acknowledgedByName ?? ''),
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      });
      items.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
      onData(items);
    },
    (err) => {
      console.warn('Shift handovers subscription error:', err);
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
      onError?.(`تعذر تحميل سجل تسليم واستلام الشفت.${code ? ` (${code})` : ''}`);
    },
  );
}

export async function createShiftHandover(
  user: User,
  shift: ShiftCode,
  summary: string,
  openIssuesCount: number,
): Promise<void> {
  if (!user.emailVerified) throw new Error('EMAIL_NOT_VERIFIED');
  const cleanSummary = summary.trim().slice(0, 600);
  if (!cleanSummary) throw new Error('INVALID_INPUT');
  const path = 'shiftHandovers';
  try {
    await addDoc(collection(db, path), {
      authorUid: user.uid,
      authorName: getSafeAuthorName(user),
      shift,
      dayKey: getIraqDayKey(),
      summary: cleanSummary,
      openIssuesCount: Math.max(0, Math.min(200, Math.round(openIssuesCount))),
      acknowledged: false,
      acknowledgedByUid: '',
      acknowledgedByName: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acknowledgeShiftHandover(
  user: User,
  handoverId: string,
): Promise<void> {
  if (!user.emailVerified) throw new Error('EMAIL_NOT_VERIFIED');
  const path = `shiftHandovers/${handoverId}`;
  try {
    await updateDoc(doc(db, 'shiftHandovers', handoverId), {
      acknowledged: true,
      acknowledgedByUid: user.uid,
      acknowledgedByName: getSafeAuthorName(user),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeFieldLessons(
  onData: (records: FieldLessonRecord[]) => void,
  onError?: (msg: string) => void,
): () => void {
  const path = 'lessons';
  const q = query(
    collection(db, path),
    where('unit', '>', ''),
    orderBy('unit', 'asc'),
    limit(80),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: FieldLessonRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          authorUid: String(data.authorUid ?? ''),
          authorName: String(data.authorName ?? 'مشغل'),
          shift: asShift(data.shift),
          unit: String(data.unit ?? 'عام'),
          equipmentId: String(data.equipmentId ?? ''),
          problem: String(data.problem ?? ''),
          cause: String(data.cause ?? ''),
          solution: String(data.solution ?? ''),
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      });
      items.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
      onData(items);
    },
    (err) => {
      console.warn('Lessons subscription error:', err);
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
      onError?.(`تعذر تحميل مكتبة الدروس المستفادة.${code ? ` (${code})` : ''}`);
    },
  );
}

export async function createFieldLesson(
  user: User,
  input: {
    shift: ShiftCode;
    unit: string;
    equipmentId: string;
    problem: string;
    cause: string;
    solution: string;
  },
): Promise<void> {
  if (!user.emailVerified) throw new Error('EMAIL_NOT_VERIFIED');
  const unit = input.unit.trim().slice(0, 80) || 'المحطة العامة';
  const problem = input.problem.trim().slice(0, 300);
  const cause = input.cause.trim().slice(0, 400);
  const solution = input.solution.trim().slice(0, 600);
  if (!problem || !cause || !solution) throw new Error('INVALID_INPUT');
  const path = 'lessons';
  try {
    await addDoc(collection(db, path), {
      authorUid: user.uid,
      authorName: getSafeAuthorName(user),
      shift: input.shift,
      unit,
      equipmentId: input.equipmentId.trim().slice(0, 64),
      problem,
      cause,
      solution,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFieldLesson(lessonId: string): Promise<void> {
  const path = `lessons/${lessonId}`;
  try {
    await deleteDoc(doc(db, 'lessons', lessonId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchLeaderboard(): Promise<LeaderboardRecord[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('challengeBestScore', '>=', 0),
      orderBy('challengeBestScore', 'desc'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        ownerId: String(data.ownerId ?? d.id),
        displayName: String(data.displayName ?? 'مشغل'),
        shift: asShift(data.shift),
        challengeBestScore: Math.max(0, Number(data.challengeBestScore ?? 0)),
        totalRounds: Math.max(0, Number(data.totalRounds ?? 0)),
        reportsCount: Math.max(0, Number(data.reportsCount ?? 0)),
        lessonsCount: Math.max(0, Number(data.lessonsCount ?? 0)),
        badgesCount: Math.max(0, Number(data.badgesCount ?? 0)),
        updatedAtMs: tsToMs(data.updatedAt),
      };
    });
  } catch (error) {
    console.warn('Leaderboard fetch failed:', error);
    return [];
  }
}

export async function upsertLeaderboardEntry(
  user: User,
  patch: {
    shift?: ShiftCode;
    challengeBestScore?: number;
    totalRounds?: number;
    incrementReports?: number;
    incrementLessons?: number;
    badgesCount?: number;
  },
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `leaderboard/${user.uid}`;
  const ref = doc(db, 'leaderboard', user.uid);
  const displayName = getSafeAuthorName(user);
  const activeShift = patch.shift ?? getSavedUserShift();
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        displayName,
        shift: activeShift,
        challengeBestScore: Math.max(0, Math.min(100000, Math.round(patch.challengeBestScore ?? 0))),
        totalRounds: Math.max(0, Math.min(100000, Math.round(patch.totalRounds ?? 0))),
        reportsCount: Math.max(0, Math.min(10000, Math.round(patch.incrementReports ?? 0))),
        lessonsCount: Math.max(0, Math.min(10000, Math.round(patch.incrementLessons ?? 0))),
        badgesCount: Math.max(0, Math.min(20, Math.round(patch.badgesCount ?? 0))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = existing.data() as Record<string, unknown>;
      const prevScore = Math.max(0, Number(prev.challengeBestScore ?? 0));
      const prevRounds = Math.max(0, Number(prev.totalRounds ?? 0));
      const prevReports = Math.max(0, Number(prev.reportsCount ?? 0));
      const prevLessons = Math.max(0, Number(prev.lessonsCount ?? 0));
      const prevBadges = Math.max(0, Number(prev.badgesCount ?? 0));
      await updateDoc(ref, {
        displayName,
        shift: activeShift,
        challengeBestScore: Math.min(
          100000,
          Math.max(prevScore, Math.round(patch.challengeBestScore ?? prevScore)),
        ),
        totalRounds: Math.min(
          100000,
          Math.max(prevRounds, Math.round(patch.totalRounds ?? prevRounds)),
        ),
        reportsCount: Math.min(10000, prevReports + Math.round(patch.incrementReports ?? 0)),
        lessonsCount: Math.min(10000, prevLessons + Math.round(patch.incrementLessons ?? 0)),
        badgesCount: Math.min(20, Math.max(prevBadges, Math.round(patch.badgesCount ?? prevBadges))),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn('Leaderboard update skipped:', error);
  }
}

export async function fetchTodayStationBrief(user: User | null): Promise<DailyStationBrief | null> {
  if (!user || !user.emailVerified) return null;
  const dayKey = getIraqDayKey();
  try {
    const q = query(collection(db, 'stationLogs'), where('dayKey', '==', dayKey), limit(40));
    const snap = await getDocs(q);
    let openCount = 0;
    let outOfServiceCount = 0;
    let changesCount = 0;
    let resolvedCount = 0;
    let latestTitle: string | null = null;
    let latestSeverity: LogSeverity | null = null;
    let latestMs = -1;

    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const status = asStatus(data.status);
      const category = asCategory(data.category);
      if (status === 'resolved' || category === 'resolved') resolvedCount += 1;
      else if (status === 'out_of_service' || category === 'out_of_service') outOfServiceCount += 1;
      else if (category === 'change') changesCount += 1;
      else openCount += 1;

      const ms = tsToMs(data.createdAt) ?? 0;
      if (ms >= latestMs) {
        latestMs = ms;
        latestTitle = String(data.title ?? '').trim() || null;
        latestSeverity = asSeverity(data.severity);
      }
    }

    return {
      dayKey,
      openCount,
      outOfServiceCount,
      changesCount,
      resolvedCount,
      latestTitle,
      latestSeverity,
    };
  } catch (error) {
    console.warn('Daily station brief fetch skipped:', error);
    return null;
  }
}

export async function fetchMyContributionCounts(
  user: User | null,
): Promise<{ reports: number; lessons: number }> {
  if (!user || !user.emailVerified) return { reports: 0, lessons: 0 };
  try {
    const snap = await getDoc(doc(db, 'leaderboard', user.uid));
    if (!snap.exists()) return { reports: 0, lessons: 0 };
    const data = snap.data() as Record<string, unknown>;
    return {
      reports: Math.max(0, Number(data.reportsCount ?? 0)),
      lessons: Math.max(0, Number(data.lessonsCount ?? 0)),
    };
  } catch {
    return { reports: 0, lessons: 0 };
  }
}

export type ProductionUnit = 'bpd' | 'm3d' | 'kbpd';

export const PRODUCTION_UNIT_LABELS: Record<ProductionUnit, string> = {
  bpd: 'برميل/يوم (bpd)',
  m3d: 'م³/يوم (m³/d)',
  kbpd: 'ألف برميل/يوم (kbpd)',
};

export interface WellReading {
  wellNumber: number;
  pressure: string;
  production: string;
  note: string;
}

export interface DailyProductionReportRecord {
  dayKey: string;
  activeWellsCount: number;
  wells: WellReading[];
  totalProduction: number;
  productionUnit: ProductionUnit;
  notes: string;
  updatedByUid: string;
  updatedByName: string;
  updatedAtMs: number | null;
}

function asProductionUnit(val: unknown): ProductionUnit {
  return val === 'm3d' || val === 'kbpd' ? val : 'bpd';
}

export function subscribeDailyProductionReport(
  dayKey: string,
  onData: (record: DailyProductionReportRecord | null) => void,
  onError?: (msg: string) => void,
): () => void {
  const path = `dailyProductionReports/${dayKey}`;
  return onSnapshot(
    doc(db, 'dailyProductionReports', dayKey),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const rawWells = Array.isArray(data.wells) ? data.wells : [];
      const wells: WellReading[] = rawWells.slice(0, 24).map((w) => {
        const obj = (w && typeof w === 'object' ? w : {}) as Record<string, unknown>;
        return {
          wellNumber: Math.max(1, Math.min(99, Math.round(Number(obj.wellNumber ?? 1)))),
          pressure: String(obj.pressure ?? '').slice(0, 24),
          production: String(obj.production ?? '').slice(0, 24),
          note: String(obj.note ?? '').slice(0, 80),
        };
      });
      onData({
        dayKey: String(data.dayKey ?? dayKey),
        activeWellsCount: Math.max(0, Math.min(50, Math.round(Number(data.activeWellsCount ?? wells.length)))),
        wells,
        totalProduction: Math.max(0, Number(data.totalProduction ?? 0)),
        productionUnit: asProductionUnit(data.productionUnit),
        notes: String(data.notes ?? '').slice(0, 500),
        updatedByUid: String(data.updatedByUid ?? ''),
        updatedByName: String(data.updatedByName ?? ''),
        updatedAtMs: tsToMs(data.updatedAt),
      });
    },
    (err) => {
      console.warn('Daily production report subscription error:', err);
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
      onError?.(`تعذر تحميل تقرير الآبار والإنتاج.${code ? ` (${code})` : ''}`);
    },
  );
}

export async function saveDailyProductionReport(
  user: User,
  input: {
    dayKey: string;
    activeWellsCount: number;
    wells: WellReading[];
    totalProduction: number;
    productionUnit: ProductionUnit;
    notes: string;
  },
): Promise<void> {
  if (!user.emailVerified) throw new Error('EMAIL_NOT_VERIFIED');
  const cleanWells: WellReading[] = input.wells.slice(0, 24).map((w) => ({
    wellNumber: Math.max(1, Math.min(99, Math.round(Number(w.wellNumber) || 1))),
    pressure: String(w.pressure ?? '').trim().slice(0, 24),
    production: String(w.production ?? '').trim().slice(0, 24),
    note: String(w.note ?? '').trim().slice(0, 80),
  }));
  const cleanTotal = Math.max(0, Math.min(10000000, Number(input.totalProduction) || 0));
  const cleanCount = Math.max(0, Math.min(50, Math.round(Number(input.activeWellsCount) || cleanWells.length)));
  const cleanNotes = String(input.notes ?? '').trim().slice(0, 500);
  const path = `dailyProductionReports/${input.dayKey}`;
  const ref = doc(db, 'dailyProductionReports', input.dayKey);
  const updatedByName = getSafeAuthorName(user);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        dayKey: input.dayKey,
        activeWellsCount: cleanCount,
        wells: cleanWells,
        totalProduction: cleanTotal,
        productionUnit: input.productionUnit,
        notes: cleanNotes,
        updatedByUid: user.uid,
        updatedByName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        activeWellsCount: cleanCount,
        wells: cleanWells,
        totalProduction: cleanTotal,
        productionUnit: input.productionUnit,
        notes: cleanNotes,
        updatedByUid: user.uid,
        updatedByName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
