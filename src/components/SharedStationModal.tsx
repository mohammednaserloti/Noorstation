import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  FileText,
  Loader2,
  Lock,
  Navigation,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import {
  acknowledgeShiftHandover,
  AssignedShiftCode,
  CATEGORY_LABELS,
  checkIsOwnerAdmin,
  createFieldLesson,
  createShiftHandover,
  createStationLog,
  DailyProductionReportRecord,
  deleteFieldLesson,
  deleteStationLog,
  fetchUserReportPermission,
  FieldLessonRecord,
  formatIraqTimeShort,
  getCurrentShiftAuto,
  getIraqOperationalDayKey,
  getShiftWindowLabelAr,
  isOversightReportRole,
  LogCategory,
  LogSeverity,
  removeReportAccess,
  REPORT_ROLE_LABELS,
  ReportAccessRecord,
  ReportAccessRole,
  SEVERITY_LABELS,
  SHIFT_LABELS,
  ShiftCode,
  ShiftHandoverRecord,
  StationLogRecord,
  STATUS_LABELS,
  subscribeDailyProductionReport,
  subscribeFieldLessons,
  subscribeReportAccessList,
  subscribeShiftHandovers,
  subscribeStationLogs,
  updateStationLogStatus,
  upsertLeaderboardEntry,
  upsertReportAccess,
  UserReportPermission,
} from '../services/sharedStationService';
import {
  findEquipmentOption,
  JUMPABLE_EQUIPMENT_IDS,
  LESSON_UNIT_OPTIONS,
  STATION_EQUIPMENT_OPTIONS,
  SUB_LOCATION_CHIPS,
} from '../data/stationEquipmentList';
import { CustomSelectSheet, SelectSheetOption } from './CustomSelectSheet';
import { DailyProductionSection, ProductionDraftState } from './DailyProductionSection';

export type SharedStationTab = 'report' | 'logs' | 'handover' | 'lessons' | 'settings';

interface SharedStationModalProps {
  open: boolean;
  initialTab?: SharedStationTab;
  user: User | null;
  emailVerified: boolean;
  onClose: () => void;
  onOpenAccount: () => void;
  onJumpToEquipment?: (equipmentId: string) => void;
  onDataChanged?: () => void;
}

const EQUIPMENT_SHEET_OPTIONS: SelectSheetOption[] = STATION_EQUIPMENT_OPTIONS.map((opt) => ({
  value: opt.id,
  label: opt.label,
  group: opt.group,
  keywords: opt.keywords,
}));

const LESSON_UNIT_SHEET_OPTIONS: SelectSheetOption[] = LESSON_UNIT_OPTIONS.map((opt) => ({
  value: opt.value,
  label: opt.label,
  group: opt.group,
}));

const CATEGORY_STYLES: Record<LogCategory, string> = {
  fault: 'border-red-500/70 bg-red-500/20 text-red-200',
  out_of_service: 'border-amber-500/70 bg-amber-500/20 text-amber-200',
  change: 'border-sky-500/70 bg-sky-500/20 text-sky-200',
  resolved: 'border-emerald-500/70 bg-emerald-500/20 text-emerald-200',
};

const SEVERITY_STYLES: Record<LogSeverity, string> = {
  low: 'border-stone-500/70 bg-stone-500/20 text-stone-200',
  medium: 'border-sky-500/70 bg-sky-500/20 text-sky-200',
  high: 'border-amber-500/70 bg-amber-500/20 text-amber-200',
  critical: 'border-red-500/70 bg-red-500/20 text-red-200',
};

/* -------------------------------------------------------------------------- */
/* Isolated Memoized Forms (Prevents typing lag by isolating input state)     */
/* -------------------------------------------------------------------------- */

interface StationLogDraft {
  category: LogCategory;
  severity: LogSeverity;
  equipmentId: string;
  subLocation: string;
  title: string;
  details: string;
}

const INITIAL_LOG_DRAFT: StationLogDraft = {
  category: 'fault',
  severity: 'medium',
  equipmentId: '',
  subLocation: '',
  title: '',
  details: '',
};

interface StationLogFormProps {
  user: User;
  activeShift: ShiftCode;
  isAuthorizedWriter: boolean;
  draft: StationLogDraft;
  onDraftChange: React.Dispatch<React.SetStateAction<StationLogDraft>>;
  onSuccess: () => void;
  onError: (msg: string) => void;
}

const StationLogForm: React.FC<StationLogFormProps> = React.memo(
  ({ user, activeShift, isAuthorizedWriter, draft, onDraftChange, onSuccess, onError }) => {
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!draft.title.trim()) {
        onError('يرجى كتابة عنوان البلاغ قبل النشر.');
        return;
      }
      setSubmitting(true);
      try {
        const equip = findEquipmentOption(draft.equipmentId);
        const baseName = equip && equip.id ? equip.label : 'المحطة العامة';
        const cleanSub = draft.subLocation.trim();
        const combinedEquipName = cleanSub ? `${baseName} — ${cleanSub}` : baseName;

        await createStationLog(user, {
          shift: activeShift,
          category: draft.category,
          severity: draft.severity,
          equipmentId: draft.equipmentId,
          equipmentName: combinedEquipName.slice(0, 100),
          title: draft.title,
          details: draft.details,
          isSupervisor: isAuthorizedWriter,
        });
        await upsertLeaderboardEntry(user, { shift: activeShift, incrementReports: 1 });
        onDraftChange(INITIAL_LOG_DRAFT);
        onSuccess();
      } catch (err) {
        console.warn('Create station log failed:', err);
        onError('تعذر حفظ البلاغ — تأكد من الاتصال بالإنترنت ومن صلاحية حسابك لإضافة التقارير.');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-2xl border border-amber-500/45 bg-stone-900 p-3.5 space-y-3"
      >
        {/* 1) Category quick tap chips */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-black text-stone-300">نوع البلاغ</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {(Object.keys(CATEGORY_LABELS) as LogCategory[]).map((k) => {
              const active = draft.category === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => onDraftChange((prev) => ({ ...prev, category: k }))}
                  className={`min-h-[38px] rounded-xl border px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? CATEGORY_STYLES[k]
                      : 'border-stone-800 bg-stone-950 text-stone-400 hover:border-stone-600'
                  }`}
                >
                  {CATEGORY_LABELS[k]}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2) Severity quick tap chips */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-black text-stone-300">درجة الأهمية</div>
          <div className="grid grid-cols-4 gap-1.5">
            {(Object.keys(SEVERITY_LABELS) as LogSeverity[]).map((k) => {
              const active = draft.severity === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => onDraftChange((prev) => ({ ...prev, severity: k }))}
                  className={`min-h-[36px] rounded-xl border px-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? SEVERITY_STYLES[k]
                      : 'border-stone-800 bg-stone-950 text-stone-400 hover:border-stone-600'
                  }`}
                >
                  {SEVERITY_LABELS[k]}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3) Equipment custom searchable picker */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-black text-stone-300">
            مكان العطل / المعدة (مع بحث سريع)
          </div>
          <CustomSelectSheet
            value={draft.equipmentId}
            onChange={(val) => onDraftChange((prev) => ({ ...prev, equipmentId: val }))}
            options={EQUIPMENT_SHEET_OPTIONS}
            title="اختر مكان العطل أو المعدة"
            placeholder="عام / المحطة بالكامل"
            searchable
          />
        </div>

        {/* 4) Quick sub-location detail chips + custom text */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-black text-stone-300">
            الجزء الدقيق داخل المعدة (اختياري)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SUB_LOCATION_CHIPS.map((chip) => {
              const active = draft.subLocation === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() =>
                    onDraftChange((prev) => ({
                      ...prev,
                      subLocation: active ? '' : chip,
                    }))
                  }
                  className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold cursor-pointer transition-colors ${
                    active
                      ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                      : 'border-stone-800 bg-stone-950 text-stone-400 hover:border-stone-600'
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            maxLength={40}
            value={draft.subLocation}
            onChange={(e) => onDraftChange((prev) => ({ ...prev, subLocation: e.target.value }))}
            placeholder="أو اكتب موقعاً أدق (مثلاً: فلنجة الدخول، البيرنگ الخلفي...)"
            className="w-full min-h-[38px] rounded-xl border border-stone-700 bg-stone-950 px-3 text-xs text-white placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
          />
        </div>

        {/* 5) Title & Optional Details */}
        <input
          type="text"
          maxLength={120}
          value={draft.title}
          onChange={(e) => onDraftChange((prev) => ({ ...prev, title: e.target.value }))}
          placeholder="عنوان مختصر (مثلاً: تهريب خفيف بميكانيكال سيل P-101A)"
          className="w-full min-h-[42px] rounded-xl border border-stone-700 bg-stone-950 px-3 text-xs text-white placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
        />
        <textarea
          rows={3}
          maxLength={600}
          value={draft.details}
          onChange={(e) => onDraftChange((prev) => ({ ...prev, details: e.target.value }))}
          placeholder="ملاحظات أو تفاصيل إضافية (اختياري)..."
          className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
        />

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 text-xs font-black text-white hover:bg-sky-500 disabled:opacity-60 cursor-pointer"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>نشر البلاغ في التقرير اليومي ({SHIFT_LABELS[activeShift]})</span>
        </button>
      </form>
    );
  },
);

interface ShiftHandoverFormProps {
  user: User;
  activeShift: ShiftCode;
  openIssuesCount: number;
  summary: string;
  onSummaryChange: (value: string) => void;
  onSuccess: () => void;
  onError: (msg: string) => void;
}

const ShiftHandoverForm: React.FC<ShiftHandoverFormProps> = React.memo(
  ({ user, activeShift, openIssuesCount, summary, onSummaryChange, onSuccess, onError }) => {
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!summary.trim()) return;
      setSubmitting(true);
      try {
        await createShiftHandover(user, activeShift, summary, openIssuesCount);
        onSummaryChange('');
        onSuccess();
      } catch {
        onError('تعذر حفظ تسليم الشفت — تأكد من الصلاحية والاتصال.');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-2xl border border-amber-500/40 bg-stone-900 p-3.5 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-black text-amber-300">
            تسليم {SHIFT_LABELS[activeShift]} (تلقائي)
          </span>
          <span className="text-[11px] text-stone-400">
            المشاكل المفتوحة حالياً:{' '}
            <strong className="font-mono-num text-white">{openIssuesCount}</strong>
          </span>
        </div>
        <textarea
          rows={3}
          maxLength={600}
          value={summary}
          onChange={(e) => onSummaryChange(e.target.value)}
          placeholder="اكتب أهم ملاحظات الشفت، المعدات اللي تحتاج متابعة، أو أي عمل صيانة مستمر..."
          className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={submitting || !summary.trim()}
          className="flex w-full min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 text-xs font-black text-stone-950 hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardCheck className="h-4 w-4" />}
          <span>إرسال تسليم الشفت</span>
        </button>
      </form>
    );
  },
);

interface LessonDraft {
  unit: string;
  equipmentId: string;
  problem: string;
  cause: string;
  solution: string;
}

const INITIAL_LESSON_DRAFT: LessonDraft = {
  unit: 'العازلات',
  equipmentId: '',
  problem: '',
  cause: '',
  solution: '',
};

const INITIAL_PRODUCTION_DRAFT: ProductionDraftState = {
  activeWellsCount: '',
  wells: [],
  totalProduction: '',
  totalManualOverride: false,
  productionUnit: 'bpd',
  notes: '',
  editing: false,
};

interface FieldLessonFormProps {
  user: User;
  activeShift: ShiftCode;
  draft: LessonDraft;
  onDraftChange: React.Dispatch<React.SetStateAction<LessonDraft>>;
  onSuccess: () => void;
  onError: (msg: string) => void;
}

const FieldLessonForm: React.FC<FieldLessonFormProps> = React.memo(
  ({ user, activeShift, draft, onDraftChange, onSuccess, onError }) => {
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!draft.problem.trim() || !draft.cause.trim() || !draft.solution.trim()) {
        onError('يرجى ملء المشكلة والسبب والحل.');
        return;
      }
      setSubmitting(true);
      try {
        await createFieldLesson(user, {
          shift: activeShift,
          unit: draft.unit,
          equipmentId: draft.equipmentId,
          problem: draft.problem,
          cause: draft.cause,
          solution: draft.solution,
        });
        await upsertLeaderboardEntry(user, { shift: activeShift, incrementLessons: 1 });
        onDraftChange(INITIAL_LESSON_DRAFT);
        onSuccess();
      } catch {
        onError('تعذر حفظ الدرس المستفاد.');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-2xl border border-emerald-500/40 bg-stone-900 p-3.5 space-y-2.5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="space-y-1">
            <div className="text-[11px] font-bold text-stone-300">الوحدة</div>
            <CustomSelectSheet
              value={draft.unit}
              onChange={(val) => onDraftChange((prev) => ({ ...prev, unit: val }))}
              options={LESSON_UNIT_SHEET_OPTIONS}
              title="اختر الوحدة"
            />
          </div>
          <div className="space-y-1">
            <div className="text-[11px] font-bold text-stone-300">المعدة (اختياري)</div>
            <CustomSelectSheet
              value={draft.equipmentId}
              onChange={(val) => onDraftChange((prev) => ({ ...prev, equipmentId: val }))}
              options={EQUIPMENT_SHEET_OPTIONS}
              title="اختر المعدة المرتبطة"
              placeholder="عام / غير محدد"
              searchable
            />
          </div>
        </div>
        <input
          type="text"
          maxLength={300}
          value={draft.problem}
          onChange={(e) => onDraftChange((prev) => ({ ...prev, problem: e.target.value }))}
          placeholder="المشكلة اللي صارت..."
          className="w-full min-h-[40px] rounded-xl border border-stone-700 bg-stone-950 px-3 text-xs text-white placeholder:text-stone-500 focus:border-emerald-400 focus:outline-none"
        />
        <input
          type="text"
          maxLength={400}
          value={draft.cause}
          onChange={(e) => onDraftChange((prev) => ({ ...prev, cause: e.target.value }))}
          placeholder="السبب الحقيقي..."
          className="w-full min-h-[40px] rounded-xl border border-stone-700 bg-stone-950 px-3 text-xs text-white placeholder:text-stone-500 focus:border-emerald-400 focus:outline-none"
        />
        <textarea
          rows={2}
          maxLength={600}
          value={draft.solution}
          onChange={(e) => onDraftChange((prev) => ({ ...prev, solution: e.target.value }))}
          placeholder="شلون انحلّت وشلون نتفاداها مستقبلاً..."
          className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-white placeholder:text-stone-500 focus:border-emerald-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={submitting}
          className="flex w-full min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-black text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wrench className="h-4 w-4" />}
          <span>حفظ في مكتبة الدروس</span>
        </button>
      </form>
    );
  },
);

const SECTION_CHIPS: string[] = [
  'قسم العمليات',
  'قسم الإنتاج',
  'قسم السيطرة والنظم',
  'قسم الكهرباء',
  'قسم الميكانيك',
  'قسم الصيانة',
  'قسم السلامة والإطفاء',
];

interface ReportAccessSettingsTabProps {
  ownerUser: User;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

const ReportAccessSettingsTab: React.FC<ReportAccessSettingsTabProps> = React.memo(
  ({ ownerUser, onNotice, onError }) => {
    const [accessList, setAccessList] = useState<ReportAccessRecord[]>([]);
    const [loadingList, setLoadingList] = useState(true);
    const [email, setEmail] = useState('');
    const [role, setRole] = useState<ReportAccessRole>('shift_supervisor');
    const [assignedShift, setAssignedShift] = useState<AssignedShiftCode>('B');
    const [section, setSection] = useState('');
    const [personName, setPersonName] = useState('');
    const [saving, setSaving] = useState(false);
    const emailInputRef = React.useRef<HTMLInputElement>(null);

    useEffect(() => {
      setLoadingList(true);
      const unsub = subscribeReportAccessList(
        (items) => {
          setAccessList(items);
          setLoadingList(false);
        },
        (msg) => {
          onError(msg);
          setLoadingList(false);
        },
      );
      return unsub;
    }, [onError]);

    const oversightMembers = useMemo(
      () => accessList.filter((e) => isOversightReportRole(e.role)),
      [accessList],
    );

    const shiftGroups = useMemo(
      () =>
        (['A', 'B', 'C', 'D', 'all'] as AssignedShiftCode[]).map((sh) => ({
          shift: sh,
          title: sh === 'all' ? 'مسؤولو جميع الشفتات' : `مسؤولو شفت ${sh}`,
          items: accessList.filter(
            (e) => e.role === 'shift_supervisor' && e.assignedShift === sh,
          ),
        })),
      [accessList],
    );

    const isOversightRole = isOversightReportRole(role);
    const showDeptPicker =
      role === 'shift_supervisor' || role === 'section_head' || role === 'department_head';

    const jumpAddToShift = (sh: AssignedShiftCode) => {
      setRole('shift_supervisor');
      setAssignedShift(sh);
      emailInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => emailInputRef.current?.focus(), 120);
    };

    const handleAdd = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!email.trim()) {
        onError('اكتب إيميل الموظف المسؤول.');
        return;
      }
      setSaving(true);
      try {
        const cleanSection = section.trim();
        const cleanName = personName.trim();
        const combinedLabel = isOversightRole
          ? [cleanSection, cleanName].filter(Boolean).join(' — ') || REPORT_ROLE_LABELS[role]
          : [cleanSection, cleanName].filter(Boolean).join(' — ');

        await upsertReportAccess(ownerUser, {
          email,
          role,
          assignedShift: isOversightRole ? 'all' : assignedShift,
          label: combinedLabel.slice(0, 80),
        });
        setEmail('');
        setPersonName('');
        onNotice(
          isOversightRole
            ? `تمت إضافة ${REPORT_ROLE_LABELS[role]} (صلاحية تقارير فقط بدون تحكم بالتطبيق).`
            : `تمت إضافة مسؤول قسم إلى ${assignedShift === 'all' ? 'جميع الشفتات' : `شفت ${assignedShift}`} — يگدر يعدّل التقارير فقط في يوم دوام شفته.`,
        );
      } catch (err) {
        const code = err instanceof Error ? err.message : '';
        if (code === 'INVALID_EMAIL') {
          onError('صيغة الإيميل غير صحيحة.');
        } else {
          onError('تعذر حفظ الصلاحية — تأكد من الاتصال بالإنترنت.');
        }
      } finally {
        setSaving(false);
      }
    };

    const ROLE_BUTTONS: Array<{ id: ReportAccessRole; title: string; subtitle: string; activeCls: string }> = [
      {
        id: 'shift_supervisor',
        title: 'مسؤول شفت (قسم)',
        subtitle: 'يكتب فقط بيوم دوام شفته',
        activeCls: 'border-sky-400 bg-sky-500/20 text-sky-200',
      },
      {
        id: 'report_supervisor',
        title: 'مشرف تقارير فقط',
        subtitle: 'إدارة التقارير يومياً بدون تحكم بالتطبيق',
        activeCls: 'border-emerald-400 bg-emerald-500/20 text-emerald-200',
      },
      {
        id: 'section_head',
        title: 'مسؤول شعبة',
        subtitle: 'متابعة وتقارير يومياً فقط',
        activeCls: 'border-violet-400 bg-violet-500/20 text-violet-200',
      },
      {
        id: 'department_head',
        title: 'مدير قسم',
        subtitle: 'متابعة وتقارير يومياً فقط',
        activeCls: 'border-amber-400 bg-amber-500/20 text-amber-200',
      },
      {
        id: 'station_manager',
        title: 'مدير المحطة المسؤول',
        subtitle: 'إشراف كامل على التقارير فقط',
        activeCls: 'border-orange-400 bg-orange-500/20 text-orange-200',
      },
    ];

    const getRoleBadgeClass = (r: ReportAccessRole) => {
      switch (r) {
        case 'station_manager':
          return 'bg-orange-500/20 text-orange-200 border-orange-500/40';
        case 'department_head':
          return 'bg-amber-500/20 text-amber-200 border-amber-500/40';
        case 'section_head':
          return 'bg-violet-500/20 text-violet-200 border-violet-500/40';
        case 'report_supervisor':
          return 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40';
        default:
          return 'bg-sky-500/20 text-sky-200 border-sky-500/40';
      }
    };

    return (
      <div className="space-y-3.5">
        <div className="rounded-2xl border border-amber-500/40 bg-amber-950/20 p-3 text-xs text-amber-100 leading-relaxed">
          <div className="flex items-center gap-1.5 font-black text-amber-300 mb-1">
            <Settings className="h-4 w-4" />
            <span>إعدادات خاصة بالمالك فقط</span>
          </div>
          تظهر لحسابك فقط (<span className="font-mono-num">{ownerUser.email}</span>).
          كل الأدوار أدناه <strong>صلاحيتها على التقارير وتسليم الشفت فقط</strong> بدون أي تحكم بإعدادات التطبيق أو إضافة مسؤولين آخرين. ومَن يُضاف بصفة <strong>مسؤول شفت</strong> لا يستطيع إضافة أو تعديل التقارير إلا في يوم دوام شفته.
        </div>

        <form
          onSubmit={(e) => void handleAdd(e)}
          className="rounded-2xl border border-stone-800 bg-stone-900 p-3.5 space-y-3"
        >
          <div className="text-xs font-black text-white">إضافة صلاحية تقارير جديدة</div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {ROLE_BUTTONS.map((opt) => {
              const active = role === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRole(opt.id)}
                  className={`flex flex-col items-start justify-center rounded-xl border p-2 text-right cursor-pointer transition-colors ${
                    active
                      ? opt.activeCls
                      : 'border-stone-800 bg-stone-950 text-stone-300 hover:border-stone-600'
                  }`}
                >
                  <span className="text-[11px] font-black leading-tight">{opt.title}</span>
                  <span className="text-[9px] text-stone-400 mt-0.5 leading-tight">{opt.subtitle}</span>
                </button>
              );
            })}
          </div>

          {isOversightRole && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 px-3 py-2 text-[11px] text-emerald-200 leading-relaxed">
              هذا الدور خاص بـ <strong>التقارير والمتابعة فقط</strong> كل أيام الأسبوع (بدون قفل استراحة)، ولا يملك أي صلاحية للتحكم بالتطبيق أو تعديل قائمة المسؤولين.
            </div>
          )}

          {role === 'shift_supervisor' && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-stone-300">
                اختر الشفت (مسؤول الشفت يكتب فقط في يوم دوامه)
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {(['A', 'B', 'C', 'D', 'all'] as AssignedShiftCode[]).map((sh) => (
                  <button
                    key={sh}
                    type="button"
                    onClick={() => setAssignedShift(sh)}
                    className={`min-h-[38px] rounded-xl border text-[11px] font-bold cursor-pointer ${
                      assignedShift === sh
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-stone-800 bg-stone-950 text-stone-400'
                    }`}
                  >
                    {sh === 'all' ? 'الكل' : `شفت ${sh}`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {showDeptPicker && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-stone-300">
                {role === 'shift_supervisor' ? 'القسم داخل الشفت (اختياري)' : 'القسم / الشعبة (اختياري)'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SECTION_CHIPS.map((chip) => {
                  const active = section === chip;
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setSection(active ? '' : chip)}
                      className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold cursor-pointer transition-colors ${
                        active
                          ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                          : 'border-stone-800 bg-stone-950 text-stone-400 hover:border-stone-600'
                      }`}
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                maxLength={35}
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="أو اكتب اسم القسم أو الشعبة يدوياً..."
                className="w-full min-h-[38px] rounded-xl border border-stone-700 bg-stone-950 px-3 text-xs text-white placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          )}

          <input
            ref={emailInputRef}
            type="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="supervisor@gmail.com"
            className="w-full min-h-[42px] rounded-xl border border-stone-700 bg-stone-950 px-3 text-left text-xs text-white placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
          />

          <input
            type="text"
            maxLength={40}
            value={personName}
            onChange={(e) => setPersonName(e.target.value)}
            placeholder={
              isOversightRole
                ? `اسم ${REPORT_ROLE_LABELS[role]} (اختياري)`
                : 'اسم مسؤول القسم (مثلاً: م. علي) — اختياري'
            }
            className="w-full min-h-[40px] rounded-xl border border-stone-700 bg-stone-950 px-3 text-xs text-white placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
          />

          <button
            type="submit"
            disabled={saving || !email.trim()}
            className="flex w-full min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 text-xs font-black text-stone-950 hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            <span>
              {isOversightRole
                ? `إضافة ${REPORT_ROLE_LABELS[role]}`
                : `إضافة مسؤول إلى ${assignedShift === 'all' ? 'جميع الشفتات' : `شفت ${assignedShift}`}`}
            </span>
          </button>
        </form>

        <div className="space-y-3">
          <div className="text-xs font-black text-stone-300">
            القائمة المصرّح لها بإدارة التقارير ({accessList.length})
          </div>

          {loadingList ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-stone-400">
              <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
              <span>جاري تحميل القائمة...</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Oversight & Management Group (Report-only, any day) */}
              <div className="rounded-2xl border border-amber-500/35 bg-amber-950/10 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="text-xs font-black text-amber-300">
                    إدارة المحطة والمشرفون على التقارير فقط ({oversightMembers.length})
                  </span>
                </div>
                {oversightMembers.length === 0 ? (
                  <div className="px-1 text-[11px] text-stone-400">
                    لم يُضَف مدير محطة أو مدير قسم أو مسؤول شعبة أو مشرف تقارير بعد.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {oversightMembers.map((entry) => (
                      <div
                        key={entry.email}
                        className="flex items-center justify-between gap-2 rounded-xl border border-stone-800 bg-stone-900 px-3 py-2"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex rounded-md border px-1.5 py-0.5 text-[9px] font-black ${getRoleBadgeClass(entry.role)}`}
                            >
                              {REPORT_ROLE_LABELS[entry.role]}
                            </span>
                            <span className="text-xs font-bold text-white truncate">
                              {entry.label || REPORT_ROLE_LABELS[entry.role]}
                            </span>
                          </div>
                          <div dir="ltr" className="text-right text-[11px] font-mono-num text-stone-400 truncate">
                            {entry.email}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void removeReportAccess(entry.email)
                              .then(() => onNotice(`تمت إزالة صلاحية ${entry.email}`))
                              .catch(() => onError('تعذر حذف الصلاحية.'))
                          }
                          aria-label="إزالة"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-700 text-stone-400 hover:border-red-500 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Per-Shift Supervisor Groups (Multiple Supervisors per Shift) */}
              {shiftGroups
                .filter((g) => g.shift !== 'all' || g.items.length > 0)
                .map((group) => (
                  <div
                    key={group.shift}
                    className="rounded-2xl border border-stone-800 bg-stone-900/60 p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 px-1">
                      <span className="text-xs font-black text-sky-300">
                        {group.title} ({group.items.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => jumpAddToShift(group.shift)}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        <span>إضافة مسؤول</span>
                      </button>
                    </div>
                    {group.items.length === 0 ? (
                      <div className="px-1 text-[11px] text-stone-500">
                        لا يوجد مسؤولون مضافون لهذا الشفت بعد.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {group.items.map((entry) => (
                          <div
                            key={entry.email}
                            className="flex items-center justify-between gap-2 rounded-xl border border-stone-800 bg-stone-950/90 px-3 py-2"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-white truncate">
                                  {entry.label || 'مسؤول شفت'}
                                </span>
                              </div>
                              <div dir="ltr" className="text-right text-[11px] font-mono-num text-stone-400 truncate">
                                {entry.email}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void removeReportAccess(entry.email)
                                  .then(() => onNotice(`تمت إزالة صلاحية ${entry.email}`))
                                  .catch(() => onError('تعذر حذف الصلاحية.'))
                              }
                              aria-label="إزالة"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-700 text-stone-400 hover:border-red-500 hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    );
  },
);

/* -------------------------------------------------------------------------- */
/* Main SharedStationModal                                                    */
/* -------------------------------------------------------------------------- */

export const SharedStationModal: React.FC<SharedStationModalProps> = React.memo(
  ({
    open,
    initialTab = 'report',
    user,
    emailVerified,
    onClose,
    onOpenAccount,
    onJumpToEquipment,
    onDataChanged,
  }) => {
    const [tab, setTab] = useState<SharedStationTab>(initialTab);
    const [permission, setPermission] = useState<UserReportPermission>({
      isOwner: false,
      canWriteReports: false,
      hasReportRole: false,
      isOffDutyShift: false,
      role: 'viewer',
      assignedShift: null,
      label: '',
    });

    const [logs, setLogs] = useState<StationLogRecord[]>([]);
    const [handovers, setHandovers] = useState<ShiftHandoverRecord[]>([]);
    const [lessons, setLessons] = useState<FieldLessonRecord[]>([]);
    const [productionReport, setProductionReport] = useState<DailyProductionReportRecord | null>(null);
    const [logDraft, setLogDraft] = useState<StationLogDraft>(INITIAL_LOG_DRAFT);
    const [handoverDraft, setHandoverDraft] = useState('');
    const [lessonDraft, setLessonDraft] = useState<LessonDraft>(INITIAL_LESSON_DRAFT);
    const [productionDraft, setProductionDraft] = useState<ProductionDraftState>(INITIAL_PRODUCTION_DRAFT);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [showLogForm, setShowLogForm] = useState(false);
    const [showLessonForm, setShowLessonForm] = useState(false);
    const [lessonSearch, setLessonSearch] = useState('');

    // Fixed automatic shift (07:00 AM -> 07:00 AM Baghdad; 2027-01-01 = Shift B)
    const activeShift = useMemo(() => (open ? getCurrentShiftAuto() : getCurrentShiftAuto()), [open]);
    const todayKey = useMemo(() => (open ? getIraqOperationalDayKey() : getIraqOperationalDayKey()), [open]);
    const shiftWindowLabel = useMemo(() => (open ? getShiftWindowLabelAr() : ''), [open]);

    const canUseShared = Boolean(user && emailVerified);
    const isOwner = checkIsOwnerAdmin(user);
    const canWriteReports = permission.canWriteReports || isOwner;

    useEffect(() => {
      if (open) {
        setTab(initialTab === 'settings' && !isOwner ? 'report' : initialTab);
        setErrorMsg(null);
        setNotice(null);
      }
    }, [open, initialTab, isOwner]);

    useEffect(() => {
      if (!open || !canUseShared || !user) return;
      setLoading(true);
      let active = true;
      void fetchUserReportPermission(user, activeShift).then((perm) => {
        if (active) setPermission(perm);
      });

      const unsubLogs = subscribeStationLogs(
        (items) => {
          setLogs(items);
          setLoading(false);
        },
        (msg) => {
          setErrorMsg(msg);
          setLoading(false);
        },
      );
      const unsubHandovers = subscribeShiftHandovers(
        (items) => setHandovers(items),
        (msg) => {
          setErrorMsg(msg);
          setLoading(false);
        },
      );
      const unsubLessons = subscribeFieldLessons(
        (items) => setLessons(items),
        (msg) => {
          setErrorMsg(msg);
          setLoading(false);
        },
      );
      const unsubProduction = subscribeDailyProductionReport(
        todayKey,
        (doc) => setProductionReport(doc),
        (msg) => setErrorMsg(msg),
      );

      return () => {
        active = false;
        unsubLogs();
        unsubHandovers();
        unsubLessons();
        unsubProduction();
      };
    }, [open, canUseShared, user, todayKey, activeShift]);

    const showTempNotice = useCallback((msg: string) => {
      setNotice(msg);
      window.setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 3400);
    }, []);

    const showError = useCallback((msg: string) => {
      setErrorMsg(msg);
    }, []);

    const todayLogs = useMemo(() => logs.filter((l) => l.dayKey === todayKey), [logs, todayKey]);
    const openFaults = useMemo(
      () =>
        logs.filter(
          (l) =>
            l.status !== 'resolved' &&
            l.category !== 'resolved' &&
            l.category === 'fault' &&
            l.status !== 'out_of_service',
        ),
      [logs],
    );
    const outOfService = useMemo(
      () =>
        logs.filter(
          (l) =>
            l.status === 'out_of_service' ||
            (l.category === 'out_of_service' && l.status !== 'resolved'),
        ),
      [logs],
    );
    const todayChanges = useMemo(
      () => todayLogs.filter((l) => l.category === 'change' && l.status !== 'resolved'),
      [todayLogs],
    );
    const todayResolved = useMemo(
      () => todayLogs.filter((l) => l.status === 'resolved' || l.category === 'resolved'),
      [todayLogs],
    );

    const filteredLessons = useMemo(() => {
      const q = lessonSearch.trim().toLowerCase();
      if (!q) return lessons;
      return lessons.filter(
        (l) =>
          l.problem.toLowerCase().includes(q) ||
          l.cause.toLowerCase().includes(q) ||
          l.solution.toLowerCase().includes(q) ||
          l.unit.toLowerCase().includes(q),
      );
    }, [lessons, lessonSearch]);

    const handleLogSuccess = useCallback(() => {
      setShowLogForm(false);
      setErrorMsg(null);
      showTempNotice('تم نشر البلاغ ومشاركته في التقرير اليومي.');
      onDataChanged?.();
    }, [showTempNotice, onDataChanged]);

    const handleHandoverSuccess = useCallback(() => {
      setErrorMsg(null);
      showTempNotice('تم حفظ تسليم الشفت بنجاح.');
    }, [showTempNotice]);

    const handleLessonSuccess = useCallback(() => {
      setShowLessonForm(false);
      setErrorMsg(null);
      showTempNotice('تم حفظ الدرس المستفاد في المكتبة المشتركة.');
      onDataChanged?.();
    }, [showTempNotice, onDataChanged]);

    if (!open) return null;

    const handleCopyReport = async () => {
      const prodLines: string[] = productionReport
        ? [
            `الآبار الداخلة بالعمل: ${productionReport.activeWellsCount}`,
            `الإنتاج الكلي للمحطة: ${productionReport.totalProduction.toLocaleString('en-US')} ${productionReport.productionUnit}`,
            ...(productionReport.wells.length > 0
              ? productionReport.wells.map(
                  (w) =>
                    `  • بئر ${w.wellNumber}: الضغط ${w.pressure || '—'} | الإنتاج ${w.production || '—'}`,
                )
              : []),
            ...(productionReport.notes ? [`ملاحظة الإنتاج: ${productionReport.notes}`] : []),
          ]
        : ['الآبار والإنتاج الكلي: لم تُسجَّل قراءات اليوم بعد.'];

      const fmtDetail = (d: string) => (d.trim() ? `: ${d.trim()}` : '');

      const lines: string[] = [
        `التقرير اليومي لمحطة عزل غاز نور`,
        `اليوم التشغيلي: ${todayKey} (${shiftWindowLabel})`,
        `الشفت الفعّال: ${SHIFT_LABELS[activeShift]}`,
        `——————————————————`,
        ...prodLines,
        `——————————————————`,
        `1) الأعطال المفتوحة (${openFaults.length}):`,
        ...(openFaults.length > 0
          ? openFaults.map(
              (f) =>
                `- [${SHIFT_LABELS[f.shift]}] ${f.title} (${f.equipmentName || 'عام'})${fmtDetail(f.details)}`,
            )
          : ['- لا توجد أعطال مفتوحة حالياً.']),
        ``,
        `2) المعدات خارج الخدمة / المعزولة (${outOfService.length}):`,
        ...(outOfService.length > 0
          ? outOfService.map(
              (f) =>
                `- [${SHIFT_LABELS[f.shift]}] ${f.title} (${f.equipmentName || 'عام'})${fmtDetail(f.details)}`,
            )
          : ['- لا توجد معدات خارج الخدمة.']),
        ``,
        `3) التعديلات الجديدة اليوم (${todayChanges.length}):`,
        ...(todayChanges.length > 0
          ? todayChanges.map((f) => `- [${SHIFT_LABELS[f.shift]}] ${f.title}${fmtDetail(f.details)}`)
          : ['- لا توجد تعديلات مسجلة اليوم.']),
        ``,
        `4) ما تم إصلاحه اليوم (${todayResolved.length}):`,
        ...(todayResolved.length > 0
          ? todayResolved.map((f) => `- ${f.title} (${f.updatedByName || f.authorName})`)
          : ['- لا توجد إصلاحات مسجلة اليوم.']),
      ];
      try {
        await navigator.clipboard.writeText(lines.join('\n'));
        showTempNotice('تم نسخ التقرير اليومي — جاهز للإرسال بالواتساب أو للإدارة.');
      } catch {
        showTempNotice('تعذر النسخ التلقائي من المتصفح.');
      }
    };

    const tabs: Array<{ id: SharedStationTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
      { id: 'report', label: 'التقرير', icon: FileText },
      { id: 'logs', label: `البلاغات (${logs.length})`, icon: AlertTriangle },
      { id: 'handover', label: 'التسليم', icon: ClipboardCheck },
      { id: 'lessons', label: `الدروس (${lessons.length})`, icon: BookOpen },
      ...(isOwner ? [{ id: 'settings' as const, label: 'المسؤولون', icon: Settings }] : []),
    ];

    return (
      <div
        dir="rtl"
        onClick={onClose}
        className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-stone-950/92 p-2 sm:p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-sky-500/50 bg-stone-950 text-stone-100 shadow-2xl"
        >
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 bg-stone-900 px-4 py-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <FileText className="h-5 w-5 text-sky-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-black text-white truncate">
                  المحطة المشتركة — سجل الواقع اليومي
                </h2>
                {canWriteReports ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    {REPORT_ROLE_LABELS[isOwner ? 'owner' : permission.role]}
                  </span>
                ) : permission.isOffDutyShift && permission.assignedShift ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                    <Lock className="h-3 w-3" />
                    يوم استراحة (شفت {permission.assignedShift}) — عرض فقط
                  </span>
                ) : (
                  canUseShared && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-stone-800 px-2 py-0.5 text-[10px] font-bold text-stone-300">
                      <Lock className="h-3 w-3" />
                      عرض فقط
                    </span>
                  )
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-400">
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-black text-amber-300">
                  <Clock className="h-3 w-3" />
                  الشفت الحالي: {SHIFT_LABELS[activeShift]}
                </span>
                <span className="font-mono-num">{shiftWindowLabel}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-stone-300 hover:bg-red-900/70 hover:text-white cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Auth Gate */}
          {!canUseShared ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
              <ShieldCheck className="h-12 w-12 text-sky-400" />
              <div className="space-y-1.5 max-w-md">
                <h3 className="text-base font-black text-white">
                  سجّل الدخول لفتح المحطة المشتركة
                </h3>
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                  لمتابعة تقارير الشفتات اليومية، تسليم واستلام الشفت، ومكتبة الدروس المستفادة، سجّل الدخول بحساب مفعّل.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAccount();
                }}
                className="min-h-[44px] rounded-xl bg-sky-600 px-6 text-sm font-bold text-white hover:bg-sky-500 cursor-pointer"
              >
                تسجيل الدخول / تفعيل الحساب
              </button>
            </div>
          ) : (
            <>
              {/* Navigation Tabs */}
              <div
                className={`grid gap-1 border-b border-stone-800 bg-stone-900/70 p-1.5 text-[11px] sm:text-xs ${
                  isOwner ? 'grid-cols-5' : 'grid-cols-4'
                }`}
              >
                {tabs.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setErrorMsg(null);
                      }}
                      className={`flex min-h-[38px] items-center justify-center gap-1 rounded-xl px-1 font-bold cursor-pointer transition-colors ${
                        active ? 'bg-sky-600 text-white' : 'text-stone-300 hover:bg-stone-800'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5 overscroll-contain">
                {notice && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/60 bg-emerald-950/45 px-3 py-2 text-xs font-bold text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>{notice}</span>
                  </div>
                )}

                {errorMsg && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-red-500/60 bg-red-950/45 px-3 py-2 text-xs font-bold text-red-200">
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
                      <span>{errorMsg}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setErrorMsg(null)}
                      className="text-red-300 hover:text-white cursor-pointer"
                      aria-label="إخفاء الخطأ"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {loading && tab !== 'settings' && (
                  <div className="flex items-center justify-center gap-2 py-8 text-xs text-stone-400">
                    <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
                    <span>جاري تحميل بيانات المحطة المشتركة...</span>
                  </div>
                )}

                {/* TAB 1: Daily Report */}
                {!loading && tab === 'report' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="rounded-xl border border-red-500/40 bg-red-950/25 p-2.5 text-center">
                        <div className="font-mono-num text-xl font-black text-red-300">
                          {openFaults.length}
                        </div>
                        <div className="text-[11px] font-bold text-red-200">أعطال مفتوحة</div>
                      </div>
                      <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-2.5 text-center">
                        <div className="font-mono-num text-xl font-black text-amber-300">
                          {outOfService.length}
                        </div>
                        <div className="text-[11px] font-bold text-amber-200">خارج الخدمة</div>
                      </div>
                      <div className="rounded-xl border border-sky-500/40 bg-sky-950/25 p-2.5 text-center">
                        <div className="font-mono-num text-xl font-black text-sky-300">
                          {todayChanges.length}
                        </div>
                        <div className="text-[11px] font-bold text-sky-200">تعديلات اليوم</div>
                      </div>
                      <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-2.5 text-center">
                        <div className="font-mono-num text-xl font-black text-emerald-300">
                          {todayResolved.length}
                        </div>
                        <div className="text-[11px] font-bold text-emerald-200">تم إصلاحه اليوم</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {canWriteReports ? (
                        <button
                          type="button"
                          onClick={() => {
                            setTab('logs');
                            setShowLogForm(true);
                          }}
                          className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 text-xs font-black text-stone-950 hover:bg-amber-400 cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                          <span>إضافة بلاغ أو تغيير جديد</span>
                        </button>
                      ) : (
                        <div className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] ${
                          permission.isOffDutyShift
                            ? 'border-amber-500/45 bg-amber-950/30 text-amber-200'
                            : 'border-stone-800 bg-stone-900 text-stone-300'
                        }`}>
                          <Lock className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                          <span>
                            {permission.isOffDutyShift && permission.assignedShift
                              ? `اليوم يوم استراحتك (دوامك: شفت ${permission.assignedShift} — الشفت الفعّال اليوم: ${SHIFT_LABELS[activeShift]}). الإضافة والتعديل متاحة في يوم دوامك فقط.`
                              : 'إضافة التقارير متاحة لمسؤولي الشفت المناوب اليوم أو المشرفين على التقارير فقط.'}
                          </span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleCopyReport()}
                        className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800 px-3.5 text-xs font-bold text-stone-100 hover:bg-stone-700 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5 text-sky-400" />
                        <span>نسخ التقرير للإرسال</span>
                      </button>
                    </div>

                    {user && (
                      <DailyProductionSection
                        dayKey={todayKey}
                        user={user}
                        canWrite={canWriteReports}
                        savedReport={productionReport}
                        draft={productionDraft}
                        onDraftChange={setProductionDraft}
                        onSaved={showTempNotice}
                        onError={showError}
                      />
                    )}

                    {[
                      {
                        title: '1) الأعطال المفتوحة حالياً',
                        items: openFaults,
                        tone: 'border-red-500/40 bg-red-950/15',
                        empty: 'لا توجد أعطال مفتوحة حالياً.',
                      },
                      {
                        title: '2) المعدات خارج الخدمة / المعزولة',
                        items: outOfService,
                        tone: 'border-amber-500/40 bg-amber-950/15',
                        empty: 'لا توجد معدات خارج الخدمة.',
                      },
                      {
                        title: '3) التعديلات الجديدة اليوم',
                        items: todayChanges,
                        tone: 'border-sky-500/40 bg-sky-950/15',
                        empty: 'لا توجد تعديلات مسجلة اليوم.',
                      },
                      {
                        title: '4) ما تم إصلاحه وإرجاعه اليوم',
                        items: todayResolved,
                        tone: 'border-emerald-500/40 bg-emerald-950/15',
                        empty: 'لا توجد إصلاحات مسجلة اليوم.',
                      },
                    ].map((sec) => (
                      <div key={sec.title} className={`rounded-2xl border p-3 space-y-2 ${sec.tone}`}>
                        <h3 className="text-xs font-black text-white">{sec.title}</h3>
                        {sec.items.length === 0 ? (
                          <p className="text-[11px] text-stone-400">{sec.empty}</p>
                        ) : (
                          <div className="space-y-1.5">
                            {sec.items.map((item) => (
                              <div
                                key={item.id}
                                className="rounded-xl border border-stone-800 bg-stone-950/80 px-3 py-2 text-xs space-y-1"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-bold text-stone-100">{item.title}</span>
                                  <span className="text-[10px] font-bold text-amber-300">
                                    {SHIFT_LABELS[item.shift]} · {item.authorName}
                                  </span>
                                </div>
                                {item.details.trim() && (
                                  <p className="text-[11px] text-stone-300 leading-relaxed">
                                    {item.details}
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-stone-400">
                                  <span>
                                    {item.equipmentName || 'المحطة العامة'} ·{' '}
                                    {STATUS_LABELS[item.status]}
                                  </span>
                                  {item.equipmentId &&
                                    JUMPABLE_EQUIPMENT_IDS.has(item.equipmentId) &&
                                    onJumpToEquipment && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onClose();
                                          onJumpToEquipment(item.equipmentId);
                                        }}
                                        className="inline-flex items-center gap-1 font-bold text-sky-300 hover:text-sky-200 cursor-pointer"
                                      >
                                        <Navigation className="h-3 w-3" />
                                        <span>إظهار بالمجسم</span>
                                      </button>
                                    )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* TAB 2: Station Logs */}
                {!loading && tab === 'logs' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-stone-300">
                        {canWriteReports
                          ? 'عندك صلاحية إضافة البلاغات وتحديث حالتها.'
                          : permission.isOffDutyShift && permission.assignedShift
                            ? `يوم استراحتك (دوامك: شفت ${permission.assignedShift} — الفعّال اليوم: ${SHIFT_LABELS[activeShift]}). التعديل مقفول حتى يصادف دوامك.`
                            : 'وضع القراءة فقط — متاح لمسؤولي الشفت المناوب اليوم والمشرفين على التقارير فقط.'}
                      </span>
                      {canWriteReports && (
                        <button
                          type="button"
                          onClick={() => setShowLogForm((v) => !v)}
                          className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl bg-amber-500 px-3 text-xs font-black text-stone-950 hover:bg-amber-400 cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                          <span>{showLogForm ? 'إخفاء النموذج' : 'بلاغ جديد'}</span>
                        </button>
                      )}
                    </div>

                    {canWriteReports && showLogForm && user && (
                      <StationLogForm
                        user={user}
                        activeShift={activeShift}
                        isAuthorizedWriter={canWriteReports}
                        draft={logDraft}
                        onDraftChange={setLogDraft}
                        onSuccess={handleLogSuccess}
                        onError={showError}
                      />
                    )}

                    {logs.length === 0 ? (
                      <div className="rounded-2xl border border-stone-800 bg-stone-900/50 p-6 text-center text-xs text-stone-400">
                        لا توجد بلاغات مسجلة حتى الآن.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {logs.map((rec) => (
                          <div
                            key={rec.id}
                            className="rounded-2xl border border-stone-800 bg-stone-900 p-3 space-y-2"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-black text-white">{rec.title}</span>
                                  <span
                                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                      rec.status === 'resolved'
                                        ? 'bg-emerald-500/20 text-emerald-300'
                                        : rec.status === 'out_of_service'
                                          ? 'bg-amber-500/20 text-amber-300'
                                          : rec.status === 'confirmed'
                                            ? 'bg-sky-500/20 text-sky-300'
                                            : 'bg-red-500/20 text-red-300'
                                    }`}
                                  >
                                    {STATUS_LABELS[rec.status]}
                                  </span>
                                  <span className="rounded-md bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-300">
                                    {CATEGORY_LABELS[rec.category]}
                                  </span>
                                </div>
                                <div className="text-[10px] text-stone-400 mt-0.5">
                                  {rec.equipmentName || 'المحطة العامة'} · {SHIFT_LABELS[rec.shift]}{' '}
                                  · {rec.authorName} · {formatIraqTimeShort(rec.createdAtMs)}
                                </div>
                              </div>

                              {rec.equipmentId &&
                                JUMPABLE_EQUIPMENT_IDS.has(rec.equipmentId) &&
                                onJumpToEquipment && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onJumpToEquipment(rec.equipmentId);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/50 px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-900 cursor-pointer shrink-0"
                                  >
                                    <Navigation className="h-3 w-3" />
                                    <span>عرض</span>
                                  </button>
                                )}
                            </div>

                            {rec.details.trim() && (
                              <p className="text-xs text-stone-200 leading-relaxed">{rec.details}</p>
                            )}

                            {canWriteReports && user && (
                              <div className="flex flex-wrap items-center gap-1.5 border-t border-stone-800 pt-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateStationLogStatus(user, rec, 'confirmed')
                                      .then(() => showTempNotice('تم تأكيد البلاغ.'))
                                      .catch(() => showError('تعذر تحديث البلاغ.'))
                                  }
                                  className="rounded-lg bg-sky-700/80 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-sky-600 cursor-pointer"
                                >
                                  تأكيد رسمي
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateStationLogStatus(
                                      user,
                                      rec,
                                      'out_of_service',
                                      'out_of_service',
                                    )
                                      .then(() => showTempNotice('تم التحديث إلى خارج الخدمة.'))
                                      .catch(() => showError('تعذر تحديث البلاغ.'))
                                  }
                                  className="rounded-lg bg-amber-600/90 px-2.5 py-1 text-[10px] font-bold text-stone-950 hover:bg-amber-500 cursor-pointer"
                                >
                                  خارج الخدمة
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateStationLogStatus(user, rec, 'resolved', 'resolved')
                                      .then(() => showTempNotice('تم إغلاق البلاغ كـ تم الإصلاح.'))
                                      .catch(() => showError('تعذر تحديث البلاغ.'))
                                  }
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-500 cursor-pointer"
                                >
                                  تم الإصلاح
                                </button>
                                {(isOwner || rec.authorUid === user.uid) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void deleteStationLog(rec.id)
                                        .then(() => showTempNotice('تم حذف السجل.'))
                                        .catch(() => showError('تعذر حذف السجل.'))
                                    }
                                    className="mr-auto rounded-lg border border-stone-700 p-1 text-stone-400 hover:border-red-500 hover:text-red-300 cursor-pointer"
                                    aria-label="حذف"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: Shift Handover */}
                {!loading && tab === 'handover' && (
                  <div className="space-y-3">
                    {canWriteReports && user ? (
                      <ShiftHandoverForm
                        user={user}
                        activeShift={activeShift}
                        openIssuesCount={openFaults.length + outOfService.length}
                        summary={handoverDraft}
                        onSummaryChange={setHandoverDraft}
                        onSuccess={handleHandoverSuccess}
                        onError={showError}
                      />
                    ) : (
                      <div className={`flex items-center gap-2 rounded-2xl border p-3 text-xs ${
                        permission.isOffDutyShift
                          ? 'border-amber-500/45 bg-amber-950/30 text-amber-200'
                          : 'border-stone-800 bg-stone-900/70 text-stone-300'
                      }`}>
                        <Lock className="h-4 w-4 text-amber-400 shrink-0" />
                        <span>
                          {permission.isOffDutyShift && permission.assignedShift
                            ? `اليوم يوم استراحتك (دوامك: شفت ${permission.assignedShift} — الشفت الفعّال اليوم: ${SHIFT_LABELS[activeShift]}). تسليم واستلام الشفت مفعّل في يوم دوامك فقط.`
                            : 'كتابة واستلام الشفت متاحة لمسؤولي الشفت المناوب اليوم والمشرفين على التقارير فقط.'}
                        </span>
                      </div>
                    )}

                    <div className="space-y-2">
                      {handovers.length === 0 ? (
                        <div className="rounded-2xl border border-stone-800 bg-stone-900/50 p-6 text-center text-xs text-stone-400">
                          لا توجد ملاحظات تسليم واستلام شفت بعد.
                        </div>
                      ) : (
                        handovers.map((h) => (
                          <div
                            key={h.id}
                            className="rounded-2xl border border-stone-800 bg-stone-900 p-3 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-black text-white">
                                {SHIFT_LABELS[h.shift]} · {h.authorName}
                              </span>
                              <span className="text-[10px] text-stone-400">
                                {h.dayKey} · {formatIraqTimeShort(h.createdAtMs)}
                              </span>
                            </div>
                            <p className="text-xs text-stone-200 leading-relaxed whitespace-pre-wrap">
                              {h.summary}
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-800 pt-2">
                              {h.acknowledged ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>تم الاستلام بواسطة: {h.acknowledgedByName}</span>
                                </span>
                              ) : canWriteReports && user ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void acknowledgeShiftHandover(user, h.id)
                                      .then(() =>
                                        showTempNotice(
                                          'تم تسجيل استلامك واطلاعك على ملاحظات الشفت.',
                                        ),
                                      )
                                      .catch(() => showError('تعذر تسجيل الاستلام.'))
                                  }
                                  className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-[11px] font-black text-white hover:bg-emerald-500 cursor-pointer"
                                >
                                  تم الاطلاع والاستلام
                                </button>
                              ) : (
                                <span className="text-[10px] text-stone-400">بانتظار استلام المسؤول</span>
                              )}
                              <span className="text-[10px] text-stone-400">
                                مفتوحة وقت التسليم: {h.openIssuesCount}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 4: Field Lessons */}
                {!loading && tab === 'lessons' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[180px]">
                        <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                        <input
                          type="text"
                          value={lessonSearch}
                          onChange={(e) => setLessonSearch(e.target.value)}
                          placeholder="ابحث بالمشكلة أو السبب أو الوحدة..."
                          className="w-full min-h-[38px] rounded-xl border border-stone-700 bg-stone-900 pr-9 pl-3 text-xs text-white focus:border-sky-400 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowLessonForm((v) => !v)}
                        className="flex min-h-[38px] items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-black text-white hover:bg-emerald-500 cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        <span>{showLessonForm ? 'إخفاء' : 'إضافة درس'}</span>
                      </button>
                    </div>

                    {showLessonForm && user && (
                      <FieldLessonForm
                        user={user}
                        activeShift={activeShift}
                        draft={lessonDraft}
                        onDraftChange={setLessonDraft}
                        onSuccess={handleLessonSuccess}
                        onError={showError}
                      />
                    )}

                    {filteredLessons.length === 0 ? (
                      <div className="rounded-2xl border border-stone-800 bg-stone-900/50 p-6 text-center text-xs text-stone-400">
                        لا توجد دروس مستفادة مطابقة حالياً. شارك أول تجربة حل عطل تفيد بيها بقية الشفتات.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {filteredLessons.map((ls) => (
                          <div
                            key={ls.id}
                            className="rounded-2xl border border-stone-800 bg-stone-900 p-3 space-y-1.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-black text-amber-300">{ls.unit}</span>
                              <div className="flex items-center gap-2 text-[10px] text-stone-400">
                                <span>
                                  {SHIFT_LABELS[ls.shift]} · {ls.authorName}
                                </span>
                                {ls.equipmentId &&
                                  JUMPABLE_EQUIPMENT_IDS.has(ls.equipmentId) &&
                                  onJumpToEquipment && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onClose();
                                        onJumpToEquipment(ls.equipmentId);
                                      }}
                                      className="text-sky-300 hover:underline font-bold cursor-pointer"
                                    >
                                      الموقع
                                    </button>
                                  )}
                                {(isOwner || user?.uid === ls.authorUid) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void deleteFieldLesson(ls.id)
                                        .then(() => showTempNotice('تم حذف الدرس.'))
                                        .catch(() => showError('تعذر حذف الدرس.'))
                                    }
                                    className="text-stone-500 hover:text-red-300 cursor-pointer"
                                    aria-label="حذف الدرس"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <div>
                              <span className="font-bold text-red-300">المشكلة: </span>
                              <span className="text-stone-100">{ls.problem}</span>
                            </div>
                            <div>
                              <span className="font-bold text-amber-200">السبب: </span>
                              <span className="text-stone-200">{ls.cause}</span>
                            </div>
                            <div>
                              <span className="font-bold text-emerald-300">الحل: </span>
                              <span className="text-stone-200">{ls.solution}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 5: Owner-Only Report Access Management */}
                {tab === 'settings' && isOwner && user && (
                  <ReportAccessSettingsTab
                    ownerUser={user}
                    onNotice={showTempNotice}
                    onError={showError}
                  />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  },
);
