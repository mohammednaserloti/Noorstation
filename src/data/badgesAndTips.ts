import { ChallengeStatsDoc } from '../firebase';
import { getIraqDayKey } from '../services/sharedStationService';

export interface DailyEquipmentTip {
  equipmentId: string;
  titleAr: string;
  tag: string;
  tipAr: string;
  quickCheckAr: string;
}

export const DAILY_EQUIPMENT_TIPS: DailyEquipmentTip[] = [
  {
    equipmentId: 'sep_1',
    titleAr: 'العازلة الأولى (S1)',
    tag: 'V-101 · 10 kg/cm²',
    tipAr: 'تحقق دائماً من استقرار المستوى حول 35/60 بالزجاج البياني ومطابقته لمؤشر مسيطر Fisher 2500 لتفادي هروب النفط مع الغاز (Carry-over).',
    quickCheckAr: 'صمام التصريف وصمام الغاز بحالة Auto وهواء الأجهزة 20 psi.',
  },
  {
    equipmentId: 'sep_2',
    titleAr: 'العازلة الثانية (S2)',
    tag: 'V-102 · 5 kg/cm²',
    tipAr: 'ضغط S2 نصف ضغط S1 تقريباً لتحرير الغازات الخفيفة المتبقية قبل نزول النفط للضغط الجوي في S3.',
    quickCheckAr: 'راقب ضغط المانيفولد ومستوى S2 إذا تغيرت فتحات الدخول.',
  },
  {
    equipmentId: 'sep_3',
    titleAr: 'العازلة الثالثة (S3)',
    tag: 'V-103 · 0 kg/cm²',
    tipAr: 'ترتفع 5 أمتار لتأمين ضغط سحب كافٍ للمضخات الترددية؛ مسيطر Masoneilan 12813 هو اللي يفتح غاز المضخات تلقائياً.',
    quickCheckAr: 'المستوى حول 15/60 ولا توجد اهتزازات أو تكهّف بسحب المضخات.',
  },
  {
    equipmentId: 'scrubber',
    titleAr: 'وعاء تنقية الغاز (Scrubber)',
    tag: 'V-201',
    tipAr: 'السكربر يلتقط قطرات السائل من غاز الوقود قبل ما يوصل للمضخات الترددية، وتصريفه مهم جداً لمنع تلف المضخات.',
    quickCheckAr: 'افحص تجمع السائل وصمام التنفيس نحو الفلير الواطئ.',
  },
  {
    equipmentId: 'sep_test',
    titleAr: 'عازلة الاختبار (Test Separator)',
    tag: 'V-100 · PMS',
    tipAr: 'تُستخدم لقياس إنتاج بئر معين بدقة عبر عداد PD Meter قبل ما يندمج النفط ويا العازلة الأولى S1.',
    quickCheckAr: 'تأكد من تصفير أو قراءة عداد PMS عند بدء فحص بئر جديد.',
  },
  {
    equipmentId: 'air_header_valve',
    titleAr: 'هواء الأجهزة (Instrument Air)',
    tag: 'IA · 20 psi / 7 bar',
    tipAr: 'هواء الأجهزة هو شريان السيطرة بالمحطة — أي انخفاض بضغطه يغلق الصمامات نوع ATO ويسبب ارتفاع مستويات العازلات.',
    quickCheckAr: 'تأكد من فتح هيدر الهواء وعدم وجود تنفيس مسموع بالمنظمات.',
  },
  {
    equipmentId: 'ruhr_gas_air_valve',
    titleAr: 'صمامات منظومة الروهر الهوائية',
    tag: 'ROHER · CV',
    tipAr: 'صمامات الإنتاج والتدوير بمنظومة الروهر تعتمد مباشرة على إشارة الهواء؛ عند فتح صمام التغذية تتحرك بسلاسة لتنظيم التدفق.',
    quickCheckAr: 'راجع مؤشر الضغط واستجابة الصمام بعد التبديل.',
  },
  {
    equipmentId: 'pump_a',
    titleAr: 'المضخة الترددية A',
    tag: 'P-101 · Gas-Driven',
    tipAr: 'سرعة المضخة الترددية تتبع كمية الغاز القادمة عبر الصمام الهوائي من مسيطر مستوى S3 — كلما زاد المستوى زاد الغاز.',
    quickCheckAr: 'تأكد من سلامة صمام السحب والدفع وعدم وجود تسرب غاز.',
  },
];

export function getEquipmentOfTheDay(date: Date = new Date()): DailyEquipmentTip {
  const key = getIraqDayKey(date);
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return DAILY_EQUIPMENT_TIPS[hash % DAILY_EQUIPMENT_TIPS.length];
}

export interface HseSafetyProtocol {
  severityLabelAr: string;
  ppeAr: string[];
  actionsAr: string[];
  requiresMuster: boolean;
  permitNoteAr: string;
}

const HSE_PROTOCOLS: Record<string, HseSafetyProtocol> = {
  h2s_pump_leak: {
    severityLabelAr: 'خطر غاز H2S — أولوية قصوى',
    ppeAr: ['جهاز كشف غاز شخصي H2S', 'جهاز تنفس SCBA (عند الدخول)', 'خوذة ونظارات وقفازات'],
    actionsAr: [
      'أخلِ المنطقة فوراً باتجاه عكس الريح وتوجّه لنقطة التجمع.',
      'فعّل إنذار الموقع وبلّغ مسؤول السلامة والسيطرة فوراً.',
      'لا تقترب للمضخة أو تعزلها بدون فريق طوارئ وSCBA.',
    ],
    requiresMuster: true,
    permitNoteAr: 'يُمنع العمل بدون تصريح عمل ساخن/دخول طارئ وفحص غاز (Gas Test).',
  },
  overpressure_psv: {
    severityLabelAr: 'خطر ضغط مفرط وتنفيس PSV',
    ppeAr: ['واقي أذن (Ear Protection)', 'نظارات سلامة وخوذة', 'ملابس مقاومة للهب FRC'],
    actionsAr: [
      'حافظ على مسافة أمان من مخرج صمام الأمان PSV.',
      'راقب الضغط من غرفة السيطرة وخفّض التدفق الداخل تدريجياً.',
      'تأكد من مسار الغاز نحو الفلير العالي وعدم إغلاق صمام العزل تحت الـ PSV.',
    ],
    requiresMuster: false,
    permitNoteAr: 'راجع سجل صمامات الأمان قبل إعادة التشغيل وأبلغ المشرف.',
  },
  gas_blow_by: {
    severityLabelAr: 'خطر هروب غاز (Gas Blow-by)',
    ppeAr: ['جهاز كشف غاز', 'ملابس FRC وخوذة وقفازات'],
    actionsAr: [
      'أغلق مصدر التغذية تدريجياً أو أرجع مستوى العازلة للاستقرار فوراً.',
      'راقب ضغط الخط اللاحق والفلير لتفادي ارتفاع ضغط مفاجئ.',
    ],
    requiresMuster: false,
    permitNoteAr: 'وثّق السبب بالملاحظات بعد الاستقرار وتأكد من عدم تضرر خط التصريف.',
  },
  power_blackout: {
    severityLabelAr: 'انقطاع كهرباء كلي — وضع طوارئ',
    ppeAr: ['كشاف يدوي معتمد للمناطق الخطرة', 'خوذة وقفازات كهرباء عند الفحص'],
    actionsAr: [
      'تأكد من عمل بطاريات الـ UPS للسيطرة وراقب حالة الصمامات الآمنة (Fail-safe).',
      'لا تشغّل كل الأحمال دفعة واحدة عند عودة الطاقة أو المولد.',
      'تأكد من استمرار عمل ضاغط الهواء وإغلاق القواطع بالترتيب الصحيح.',
    ],
    requiresMuster: false,
    permitNoteAr: 'لا تلمس القواطع الكهربائية إلا بعد تصريح عزل كهربائي (LOTO) وفحص فولتية.',
  },
  air_loss: {
    severityLabelAr: 'انقطاع هواء الأجهزة (Instrument Air)',
    ppeAr: ['خوذة ونظارات سلامة', 'ملابس مقاومة للهب'],
    actionsAr: [
      'انتبه لأن الصمامات ATO تغلق فوراً عند ضياع الهواء وقد ترتفع المستويات.',
      'افحص هيدر الهواء وضاغط الهواء الاحتياطي بأسرع وقت.',
      'راقب صمامات الأمان والفلير العالي أثناء استعادة الضغط.',
    ],
    requiresMuster: false,
    permitNoteAr: 'تحقق من خلو خطوط الهواء من الماء قبل إعادة التغذية الكاملة.',
  },
};

export function getHseSafetyProtocol(faultId: string): HseSafetyProtocol | null {
  return HSE_PROTOCOLS[faultId] ?? null;
}

const LOCAL_PROCEDURES_KEY = 'noor_simu_completed_procedures_v1';

export function loadCompletedProcedures(): string[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_PROCEDURES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function markProcedureCompleted(procedureId: string): string[] {
  const prev = loadCompletedProcedures();
  if (prev.includes(procedureId)) return prev;
  const next = [...prev, procedureId];
  try {
    window.localStorage.setItem(LOCAL_PROCEDURES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export interface OperatorBadge {
  id: string;
  titleAr: string;
  descAr: string;
  earned: boolean;
  progressText: string;
}

export function computeOperatorBadges(input: {
  challengeStats: ChallengeStatsDoc | null;
  completedProcedures: string[];
  reportsCount: number;
  lessonsCount: number;
}): OperatorBadge[] {
  const cs = input.challengeStats;
  const totalRounds = cs?.totalRounds ?? 0;
  const bestQuiz = Math.max(
    cs?.bestQuiz.beginner.bestScore ?? 0,
    cs?.bestQuiz.intermediate.bestScore ?? 0,
    cs?.bestQuiz.expert.bestScore ?? 0,
  );
  const bestFaultResolved =
    (cs?.bestFaultHunt.beginner.bestResolved ?? 0) +
    (cs?.bestFaultHunt.intermediate.bestResolved ?? 0) +
    (cs?.bestFaultHunt.expert.bestResolved ?? 0);

  return [
    {
      id: 'first_round',
      titleAr: 'انطلاقة المشغل',
      descAr: 'أكمل أول جولة في قسم التحدي',
      earned: totalRounds >= 1,
      progressText: `${Math.min(1, totalRounds)}/1`,
    },
    {
      id: 'fault_hunter',
      titleAr: 'صياد الأعطال',
      descAr: 'أصلح 3 أعطال في صيد الأعطال',
      earned: bestFaultResolved >= 3,
      progressText: `${Math.min(3, bestFaultResolved)}/3`,
    },
    {
      id: 'quiz_master',
      titleAr: 'متفوق الاختبارات',
      descAr: 'حقق 700 نقطة أو أكثر في الاختبار',
      earned: bestQuiz >= 700,
      progressText: `${Math.min(700, bestQuiz)}/700`,
    },
    {
      id: 'safety_pro',
      titleAr: 'بطل التشغيل والعزل',
      descAr: 'أكمل أحد تدريبات التشغيل أو التوقف أو LOTO',
      earned: input.completedProcedures.length >= 1,
      progressText: `${Math.min(1, input.completedProcedures.length)}/1`,
    },
    {
      id: 'shift_reporter',
      titleAr: 'مشارك الشفت',
      descAr: 'أضف بلاغاً واحداً في المحطة المشتركة',
      earned: input.reportsCount >= 1,
      progressText: `${Math.min(1, input.reportsCount)}/1`,
    },
    {
      id: 'field_mentor',
      titleAr: 'كاتب دروس ميدانية',
      descAr: 'شارك درساً مستفاداً في المكتبة',
      earned: input.lessonsCount >= 1,
      progressText: `${Math.min(1, input.lessonsCount)}/1`,
    },
  ];
}
