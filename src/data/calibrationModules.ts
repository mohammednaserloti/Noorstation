export type CalibrationModuleId =
  | 'wet_cal_2502'
  | 'level_2503'
  | 'pressure_4150k'
  | 'positioner_3582'
  | 'masoneilan_12813';

export type CalibrationFaultId =
  | 'none'
  | 'plugged_nozzle'
  | 'bellows_leak'
  | 'feedback_disconnected'
  | 'no_supply_air';

export interface CalibrationStepSpec {
  id: string;
  titleAr: string;
  instructionAr: string;
  safetyNoteAr?: string;
  checkType: 'safety_confirm' | 'zero_point' | 'mid_point' | 'span_point' | 'restore_service';
  targetInputLabel: string;
  targetInputVal: number;
  expectedOutputPsiOrPct: number;
  expectedUnit: 'psi' | '%';
  tolerance: number;
}

export interface CalibrationModuleSpec {
  id: CalibrationModuleId;
  titleAr: string;
  titleEn: string;
  targetEquipmentId: string;
  diagramKind: 'wet_cal' | 'fisher_2503' | 'fisher_4150k' | 'fisher_3582' | 'masoneilan_12813';
  supplyAirPsi: number;
  summaryAr: string;
  steps: CalibrationStepSpec[];
}

export interface CalibrationFaultQuiz {
  id: CalibrationFaultId;
  titleAr: string;
  symptomAr: string;
  affectedDevice: CalibrationModuleId;
  options: { id: string; labelAr: string }[];
  correctOptionId: string;
  explanationAr: string;
}

export const CALIBRATION_DISCLAIMER_AR =
  'مرجع تدريبي مطابق لأدلة المعايرة المعتمدة في المحطة (Fisher 4160/4150K · Fisher 2500/2503 · Fisher 2502 · Masoneilan 12800/12813 · Fisher 3582)، مع مراعاة تصريح العمل وإجراءات السلامة الميدانية.';

export const CALIBRATION_MODULES: CalibrationModuleSpec[] = [
  {
    id: 'wet_cal_2502',
    titleAr: 'معايرة مسيطر المستوى بالگاز — Fisher 2502 (Test & S2)',
    titleEn: 'Fisher 2502 Wet Level Calibration (3–15 psi)',
    targetEquipmentId: 'lc_test_2502',
    diagramKind: 'wet_cal',
    supplyAirPsi: 20,
    summaryAr:
      'إجراء Fisher 2502: عزل الطوافة وفتح Drain، ضبط الصفر بـ Hex Nut (#4) وAlignment Screw (#3) وRAISE LEVEL (#6) عند 3 psi، وضبط المدى بذراع Level Set Arm (#2) عند 15 psi.',
    steps: [
      {
        id: 'wc_1',
        titleAr: '1. عزل الطوافة وتفريغ النفط وفحص التغذية 20 psi',
        instructionAr:
          'افتح Bypass صمام النفط وأغلق صمامي العزل قبل وبعده. أغلق صمامي عزل غرفة الطوافة وافتح الـ Drain لتفريغ النفط، وتأكد من وصول هواء التغذية 20 psi على مقياس Supply (#11).',
        safetyNoteAr:
          'أجزاء Fisher 2502: (1) براغي التثبيت، (2) Level Set Arm للـ Span، (3) Alignment Screw للـ Zero، (4) Hex Nut، (5) Nozzle، (6) مقبض RAISE LEVEL، (8) مقياس الخرج، (9) PB=8.5، (10) Relay، (11) Supply.',
        checkType: 'safety_confirm',
        targetInputLabel: 'عزل الطوافة وتأمين المسار',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 0,
        expectedUnit: 'psi',
        tolerance: 0.5,
      },
      {
        id: 'wc_2',
        titleAr: '2. ضبط الصفر بالگاز (RAISE LEVEL = 0 · 0% → 3.0 psi)',
        instructionAr:
          'والطوافة فارغة (0%) ومقبض RAISE LEVEL (#6) عند 0، اضبط الصامولة السداسية Hex Nut (#4) وبرغي المحاذاة Alignment Screw (#3) حتى يستقر مقياس الخرج (#8) على 3.0 psi.',
        checkType: 'zero_point',
        targetInputLabel: 'مستوى الگاز 0%',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 3.0,
        expectedUnit: 'psi',
        tolerance: 0.35,
      },
      {
        id: 'wc_3',
        titleAr: '3. ضبط المدى بذراع Level Set Arm (#2) (100% گـاز → 15.0 psi)',
        instructionAr:
          'أغلق الـ Drain واملأ الطوافة بالگاز حتى 100% (RAISE LEVEL = 10)، أرخِ البراغي (#1) وحرّك ذراع Level Set Arm (#2) — لليسار يوسّع المدى ولليمين يضيّقه — حتى يقرأ الخرج 15.0 psi ثم شد البراغي.',
        checkType: 'span_point',
        targetInputLabel: 'مستوى الگاز 100%',
        targetInputVal: 100,
        expectedOutputPsiOrPct: 15.0,
        expectedUnit: 'psi',
        tolerance: 0.4,
      },
      {
        id: 'wc_4',
        titleAr: '4. التحقق بالمنتصف (50% → 9.0 psi) وضبط PB',
        instructionAr:
          'اضبط مستوى الگاز عند المنتصف (50%) وتأكد من قراءة 9.0 psi وضبط Proportional Band (#9) على القيمة التشغيلية (مثلاً 8.5)، ثم أعد الطوافة للخدمة.',
        checkType: 'restore_service',
        targetInputLabel: 'مستوى الگاز 50%',
        targetInputVal: 50,
        expectedOutputPsiOrPct: 9.0,
        expectedUnit: 'psi',
        tolerance: 0.45,
      },
    ],
  },
  {
    id: 'level_2503',
    titleAr: 'معايرة مسيطر المستوى بالگاز — Fisher 2500 / 2503 (S1)',
    titleEn: 'Fisher 2500 / 2503 Wet Level Calibration (3–15 psi)',
    targetEquipmentId: 'lc_sep1_2503',
    diagramKind: 'fisher_2503',
    supplyAirPsi: 20,
    summaryAr:
      'إجراء Fisher 2500/2503: عزل صمامي غرفة الطوافة وفتح الـ Drain، تهيئة Bellows (#1) وPB=100 وReset=0.01، ثم معايرة التوازن (9 psi)، الصفر (3 psi عند PB=0)، والمدى (15 psi) بالگاز.',
    steps: [
      {
        id: 'f2503_1',
        titleAr: '1. التهيئة وعزل الطوافة وتفريغ النفط من الـ Drain',
        instructionAr:
          'افتح الـ Bypass اليدوي لصمام النفط وأغلق صمامي العزل قبل وبعده. أغلق صمامي عزل غرفة الطوافة العلوي والسفلي وافتح صمام الـ Drain لتفريغ النفط، ثم اضبط هواء التغذية (Supply #5) على 20 psi، وPercent PB (#6) على 100، وReset (#4) على 0.01.',
        safetyNoteAr:
          'المكونات الرئيسية في Fisher 2500/2503: (1) Bellows، (2) Output Gauge، (3) Clamp، (4) Reset، (5) Supply Gauge 20 psi، (6) PB، (7) RAISE LEVEL، (8) Nozzle، (9) Span Adjuster، (10) Relay.',
        checkType: 'safety_confirm',
        targetInputLabel: 'عزل الطوافة وتأمين المسار',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 0,
        expectedUnit: 'psi',
        tolerance: 0.5,
      },
      {
        id: 'f2503_2',
        titleAr: '2. معايرة التوازن ونقطة المنتصف (50% گـاز → 9.0 psi)',
        instructionAr:
          'أغلق الـ Drain واملأ الطوافة بالگاز حتى منتصف التدريج (50%) مع PB=100 وReset=0.01، ثم أرخِ الـ Clamp (#3) واضبط الوضع حتى يقرأ مقياس الخرج (#2) قيمة 9.0 psi تماماً.',
        checkType: 'mid_point',
        targetInputLabel: 'مستوى الگاز 50%',
        targetInputVal: 50,
        expectedOutputPsiOrPct: 9.0,
        expectedUnit: 'psi',
        tolerance: 0.45,
      },
      {
        id: 'f2503_3',
        titleAr: '3. ضبط الصفر بالگاز (PB = 0 · مستوى 0% → 3.0 psi)',
        instructionAr:
          'حوّل Percent PB (#6) إلى 0، وأفرغ الطوافة حتى الصفر (0% مستوى)، ثم اضبط برغي/موضع الـ Nozzle (#8) حتى يقرأ مقياس الخرج (#2) قيمة 3.0 psi.',
        checkType: 'zero_point',
        targetInputLabel: 'مستوى الگاز 0%',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 3.0,
        expectedUnit: 'psi',
        tolerance: 0.35,
      },
      {
        id: 'f2503_4',
        titleAr: '4. ضبط المدى بالگاز (100% گـاز → 15.0 psi)',
        instructionAr:
          'املأ غرفة الطوافة بالگاز حتى القمة (100%) واضبط Span (#9) حتى يقرأ مقياس الخرج 15.0 psi، ثم أرجع قيم التشغيل: PB = 200% وReset = 0.05.',
        checkType: 'span_point',
        targetInputLabel: 'مستوى الگاز 100%',
        targetInputVal: 100,
        expectedOutputPsiOrPct: 15.0,
        expectedUnit: 'psi',
        tolerance: 0.4,
      },
      {
        id: 'f2503_5',
        titleAr: '5. إعادة الطوافة للخدمة ومراقبة مستوى S1 (35/60)',
        instructionAr:
          'أغلق الـ Drain وافتح صمامي عزل الطوافة العلوي والسفلي ثم افتح صمامي صمام السيطرة وأغلق الـ Bypass تدريجياً مع مراقبة استقرار S1 عند 35/60.',
        checkType: 'restore_service',
        targetInputLabel: 'العودة للخدمة',
        targetInputVal: 50,
        expectedOutputPsiOrPct: 9.0,
        expectedUnit: 'psi',
        tolerance: 0.6,
      },
    ],
  },
  {
    id: 'pressure_4150k',
    titleAr: 'معايرة وتشغيل مسيطر الغاز — Fisher 4160 / 4150K',
    titleEn: 'Fisher 4160 / 4150K Pressure Controller (0–1000 psi Source)',
    targetEquipmentId: 'pc_sep1_4150k',
    diagramKind: 'fisher_4150k',
    supplyAirPsi: 20,
    summaryAr:
      'إجراء Fisher 4160/4150K: Open Loop، توصيل مصدر ضغط هوائي يحاكي 0–1000 psi (بدون أي سائل)، تهيئة PB=1.5 وReset=0.01، ثم معايرة التوازن (9 psi) والصفر (1000 psi) والمدى (0 psi) ضمن 8–10 psi.',
    steps: [
      {
        id: 'pc_1',
        titleAr: '1. فتح صمام الـ Bypass وعزل الخرج (Open Loop · 0–1000 psi)',
        instructionAr:
          'افتح الـ Bypass اليدوي لخط الغاز أولاً للحفاظ على ضغط العازلة، ثم افصل خرج المسيطر عن صمام الغاز (Open Loop) واجعل الخرج يذهب إلى مقياس الضغط (Gauge) فقط. جهّز مصدر ضغط هوائي يحاكي المدى من 0 إلى 1000 psi، واضبط هواء التغذية Supply على 20 psi، وProportional Band (#2) على 1.5، وReset (#1) على 0.01.',
        safetyNoteAr:
          'ممنوع استخدام أي سائل/گاز في معايرة مسيطر الغاز؛ يُستخدم مصدر ضغط جاف 0–1000 psi فقط. المكونات: (1) Reset، (2) PB، (3) Pressure Setting Knob، (4) Dial 0–1000 psig، (5) Calibration Adjuster، (6) Adjuster Screws، (7) Flapper، (8) Nozzle.',
        checkType: 'safety_confirm',
        targetInputLabel: 'تجهيز مصدر 0–1000 psi',
        targetInputVal: 50,
        expectedOutputPsiOrPct: 9.0,
        expectedUnit: 'psi',
        tolerance: 0.5,
      },
      {
        id: 'pc_2',
        titleAr: '2. معايرة التوازن ونقطة المنتصف (500 psi → 9.0 psi)',
        instructionAr:
          'اضبط قرص Set Point (#3/#4) عند المنتصف (500 psi) وسلّط ضغط عملية مطابقاً (500 psi) من مصدر الضغط ليكون الجهاز في توازن، ثم حرّك الـ Nozzle (#8) يدوياً حتى يستقر الخرج عند 9.0 psi تماماً.',
        checkType: 'mid_point',
        targetInputLabel: 'مصدر الضغط 500 psi (50%)',
        targetInputVal: 50,
        expectedOutputPsiOrPct: 9.0,
        expectedUnit: 'psi',
        tolerance: 0.5,
      },
      {
        id: 'pc_3',
        titleAr: '3. ضبط الصفر ZERO (أعلى ضغط للمدى 1000 psi → 8–10 psi)',
        instructionAr:
          'أعطِ الحساس أعلى ضغط للمدى (1000 psi) ودوّر مقبض Pressure Setting Knob (#3) إلى 1000، ثم اضبط الفوهة Nozzle (#8) حتى تصبح إشارة الخرج بين 8 و10 psi (المستهدف 9.0 psi).',
        checkType: 'zero_point',
        targetInputLabel: 'ضغط المصدر 1000 psi (100%)',
        targetInputVal: 100,
        expectedOutputPsiOrPct: 9.0,
        expectedUnit: 'psi',
        tolerance: 1.0,
      },
      {
        id: 'pc_4',
        titleAr: '4. ضبط المدى SPAN (أقل ضغط 0 psi → 8–10 psi) والإنهاء',
        instructionAr:
          'أعطِ الحساس أقل ضغط (0 psi) ودوّر Pressure Setting Knob إلى 0. راقب المقياس: بين 8–10 psi صحيح؛ أعلى من 10 حرّك Calibration Adjuster (#5) نحو اليسار، وأقل من 8 نحو اليمين بعد إرخاء البراغي (#6) ثم شدّها تماماً قبل القراءة. أخيراً أرجع PB وReset لقيم التشغيل (مثل 100).',
        checkType: 'span_point',
        targetInputLabel: 'ضغط المصدر 0 psi (0%)',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 9.0,
        expectedUnit: 'psi',
        tolerance: 1.0,
      },
    ],
  },
  {
    id: 'positioner_3582',
    titleAr: 'معايرة متموضع الصمام — Fisher 3582 Positioner',
    titleEn: 'Fisher 3582 Pneumatic Positioner Calibration',
    targetEquipmentId: 'sep1_oil_train_cv',
    diagramKind: 'fisher_3582',
    supplyAirPsi: 20,
    summaryAr:
      'ضبط تطابق إشارة الدخل (3–15 psi) مع مشوار ساق الصمام (0%–100%) عبر Fisher 3582 Positioner باستخدام برغي ZERO وبرغي ADJUSTING SCREW (Span) والـ OPERATING CAM.',
    steps: [
      {
        id: 'pos_1',
        titleAr: '1. عزل الصمام وفتح الـ Bypass وفحص التغذية 20 psi',
        instructionAr:
          'افتح الـ Bypass اليدوي أولاً ثم أغلق صمامي العزل قبل وبعد صمام السيطرة. تأكد من وصول 20 psi على مقياس SUPPLY وأن ذراع BYPASS LEVER في وضع التشغيل، وتحقق من تثبيت الـ OPERATING CAM (Linear/Direct/Reverse).',
        checkType: 'safety_confirm',
        targetInputLabel: 'العزل وفحص هواء 20 psi',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 0,
        expectedUnit: '%',
        tolerance: 2,
      },
      {
        id: 'pos_2',
        titleAr: '2. ضبط الصفر ZERO (دخل 3.0 psi → 0% مشوار)',
        instructionAr:
          'اضبط إشارة الدخل (INPUT Gauge) على 3.0 psi (0%)، ثم عدّل برغي ZERO حتى يستقر مؤشر الساق (ROTARY SHAFT ARM) عند 0% تماماً.',
        checkType: 'zero_point',
        targetInputLabel: 'إشارة دخل 3.0 psi (0%)',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 0,
        expectedUnit: '%',
        tolerance: 3.0,
      },
      {
        id: 'pos_3',
        titleAr: '3. ضبط المدى SPAN (دخل 15.0 psi → 100% مشوار)',
        instructionAr:
          'ارفع إشارة الدخل إلى 15.0 psi (100%)، ثم عدّل برغي ADJUSTING SCREW (Span) في الأعلى حتى يصل مشوار الساق إلى 100% بالضبط.',
        checkType: 'span_point',
        targetInputLabel: 'إشارة دخل 15.0 psi (100%)',
        targetInputVal: 100,
        expectedOutputPsiOrPct: 100,
        expectedUnit: '%',
        tolerance: 3.5,
      },
      {
        id: 'pos_4',
        titleAr: '4. التحقق من المنتصف (9.0 psi → 50%) وإرجاع الصمام للخدمة',
        instructionAr:
          'أعطِ إشارة 9.0 psi (50%) وتأكد من وقوف الساق عند 50% بدقة دون اهتزاز أو تنفيس مستمر من SCREENED VENT، ثم افتح صمامي العزل وأغلق الـ Bypass.',
        checkType: 'mid_point',
        targetInputLabel: 'إشارة دخل 9.0 psi (50%)',
        targetInputVal: 50,
        expectedOutputPsiOrPct: 50,
        expectedUnit: '%',
        tolerance: 4.0,
      },
    ],
  },
  {
    id: 'masoneilan_12813',
    titleAr: 'معايرة مسيطر المستوى — Masoneilan 12800 / 12813 (S3)',
    titleEn: 'Masoneilan 12800 / 12813 Level Calibration (S3)',
    targetEquipmentId: 'lc_sep3_12813',
    diagramKind: 'masoneilan_12813',
    supplyAirPsi: 20,
    summaryAr:
      'إجراء Masoneilan 12800/12813: عزل الطوافة وتفريغها، تثبيت Reversing Arc (#2) على SG=0.85–0.87 (DIRECT)، ضبط الصفر بـ Alignment Micrometer (#12) عند 3 psi، وضبط المدى ومقبض التحكم (2.5 لمستوى 15/60).',
    steps: [
      {
        id: 'm_1',
        titleAr: '1. فتح Bypass غاز المضخات وعزل الطوافة وضبط Reversing Arc (#2)',
        instructionAr:
          'افتح الـ Bypass اليدوي لخط غاز المضخات أولاً لتأمين استمرار الضخ، ثم أغلق صمامي عزل غرفة الطوافة العلوي والسفلي وافتح الـ Drain لتفريغ النفط. اضبط هواء التغذية (#5) على 20 psi وPB Clamp على 100%، وثبّت الكثافة النوعية على Reversing Arc (#2) عند 0.85–0.87 على وضع DIRECT.',
        safetyNoteAr:
          'المكونات: (1) Control Link، (2) Reversing Arc، (3) Relay + Metering Orifice، (5) Supply Gauge & PB Clamp، (6) Output Gauge 3–15 psi، (12) Alignment Micrometer، وControl Setting Knob (على 2.5 لمستوى S3 = 15/60).',
        checkType: 'safety_confirm',
        targetInputLabel: 'تأمين الطوافة وReversing Arc',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 0,
        expectedUnit: 'psi',
        tolerance: 0.5,
      },
      {
        id: 'm_2',
        titleAr: '2. ضبط الصفر بالگاز — Alignment Micrometer #12 (0% → 3.0 psi)',
        instructionAr:
          'والطوافة فارغة (0%)، دوّر برغي الميكرومتر Alignment Micrometer (#12) حتى يستقر مقياس الخرج (#6) عند 3.0 psi لإغلاق صمام غاز المضخات (ATO) عند انخفاض مستوى S3.',
        checkType: 'zero_point',
        targetInputLabel: 'مستوى الگاز 0%',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 3.0,
        expectedUnit: 'psi',
        tolerance: 0.4,
      },
      {
        id: 'm_3',
        titleAr: '3. ضبط المدى وControl Setting Knob (100% گـاز → 15.0 psi)',
        instructionAr:
          'أغلق الـ Drain واملأ غرفة الطوافة بالگاز حتى 100%، اضبط PB على 10–25% ومقبض Control Setting Knob على 2.5 (بما يناسب 15/60 على تدريج S3)، وتحقق من وصول الخرج إلى 15.0 psi لفتح صمام غاز المضخات 100%.',
        checkType: 'span_point',
        targetInputLabel: 'مستوى الگاز 100%',
        targetInputVal: 100,
        expectedOutputPsiOrPct: 15.0,
        expectedUnit: 'psi',
        tolerance: 0.45,
      },
      {
        id: 'm_4',
        titleAr: '4. إعادة طوافة S3 للخدمة واستقرار مستوى 15/60',
        instructionAr:
          'افتح صمامي عزل الطوافة العلوي والسفلي تدريجياً وأغلق Bypass غاز المضخات مع مراقبة استقرار S3 عند 15/60.',
        checkType: 'restore_service',
        targetInputLabel: 'العودة للخدمة',
        targetInputVal: 50,
        expectedOutputPsiOrPct: 9.0,
        expectedUnit: 'psi',
        tolerance: 0.6,
      },
    ],
  },
];

export const CALIBRATION_FAULTS: CalibrationFaultQuiz[] = [
  {
    id: 'plugged_nozzle',
    titleAr: 'انسداد فوهة الهواء (Plugged Nozzle): الخرج يثبت عند ~20 psi',
    symptomAr:
      'عند تغيير مستوى الگاز في الطوافة يبقى الخرج عند أقصى ضغط (~20 psi) ولا يستجيب.',
    affectedDevice: 'wet_cal_2502',
    options: [
      { id: 'opt_a', labelAr: 'انسداد الـ Nozzle أو الـ Metering Orifice وتنظيفها' },
      { id: 'opt_b', labelAr: 'فصل ذراع الطوافة' },
      { id: 'opt_c', labelAr: 'فتح صمام تصريف خزان الهواء' },
    ],
    correctOptionId: 'opt_a',
    explanationAr:
      'انسداد الفوهة يمنع تنفيس الهواء فيدفع الـ Relay ضغط التغذية كاملاً نحو الخرج.',
  },
  {
    id: 'bellows_leak',
    titleAr: 'تسريب المنفاخ (Bellows Leak): الصمام لا يصل إلى 100%',
    symptomAr:
      'إشارة الدخل 15 psi لكن المشوار يتوقف قرب 55% مع صوت تسريب هواء.',
    affectedDevice: 'positioner_3582',
    options: [
      { id: 'opt_a', labelAr: 'ثقب في المنفاخ (Bellows) أو غشاء المشغل' },
      { id: 'opt_b', labelAr: 'ارتفاع ضغط S1 إلى 10 kg/cm²' },
      { id: 'opt_c', labelAr: 'إغلاق صمام المني فولد' },
    ],
    correctOptionId: 'opt_a',
    explanationAr:
      'التسريب في المنفاخ أو غشاء الـ Actuator يمنع وصول الضغط الكافي لإكمال المشوار.',
  },
  {
    id: 'feedback_disconnected',
    titleAr: 'انفصال ذراع التغذية العكسية (Rotary Shaft Arm / Cam)',
    symptomAr:
      'الصمام يقفز فوراً إلى 0% أو 100% دون تدرج عند تغيير الإشارة.',
    affectedDevice: 'positioner_3582',
    options: [
      { id: 'opt_a', labelAr: 'انفصال الـ Rotary Shaft Arm أو الـ Operating Cam عن الساق' },
      { id: 'opt_b', labelAr: 'انخفاض حرارة النفط' },
      { id: 'opt_c', labelAr: 'فتح الـ Bypass اليدوي' },
    ],
    correctOptionId: 'opt_a',
    explanationAr:
      'بدون التغذية العكسية من الساق يفقد الـ Positioner التوازن ويتشبع فوراً.',
  },
  {
    id: 'no_supply_air',
    titleAr: 'انقطاع هواء التغذية (20 psi Air Supply)',
    symptomAr:
      'قراءة مقياس Supply والخرج = 0 psi وصمام النفط (ATO) مغلق تماماً.',
    affectedDevice: 'wet_cal_2502',
    options: [
      { id: 'opt_a', labelAr: 'انقطاع هواء السيطرة 20 psi أو إغلاق محبس الهواء' },
      { id: 'opt_b', labelAr: 'عدم إشعال الفلير' },
      { id: 'opt_c', labelAr: 'فتح صمام Drain في السكربر' },
    ],
    correctOptionId: 'opt_a',
    explanationAr:
      'انقطاع تغذية 20 psi يجعل خرج المسيطر 0 psi فتغلق صمامات ATO وتفتح صمامات ATC كوضع أمان.',
  },
];

export function computeCalibrationOutput(params: {
  moduleId: CalibrationModuleId;
  inputPct: number;
  setpointPct?: number;
  zeroShift: number;
  spanScale: number;
  resetTrim?: number;
  supplyPsi: number;
  fault: CalibrationFaultId;
}): {
  outputValue: number;
  outputAirPsi: number;
  unit: 'psi' | '%';
  bellowsDeflect: number;
  beamTiltDeg: number;
  flapperGap: number;
  stemPct: number;
} {
  const {
    moduleId,
    inputPct,
    setpointPct,
    zeroShift,
    spanScale,
    resetTrim = 0,
    supplyPsi,
    fault,
  } = params;

  if (fault === 'no_supply_air' || supplyPsi < 5) {
    return {
      outputValue: 0,
      outputAirPsi: 0,
      unit: moduleId === 'positioner_3582' ? '%' : 'psi',
      bellowsDeflect: inputPct / 100,
      beamTiltDeg: -6,
      flapperGap: 0.9,
      stemPct: 0,
    };
  }

  if (fault === 'plugged_nozzle') {
    const out = moduleId === 'positioner_3582' ? 100 : 19.8;
    return {
      outputValue: out,
      outputAirPsi: 19.8,
      unit: moduleId === 'positioner_3582' ? '%' : 'psi',
      bellowsDeflect: inputPct / 100,
      beamTiltDeg: 8,
      flapperGap: 0.02,
      stemPct: 100,
    };
  }

  if (fault === 'feedback_disconnected' && moduleId === 'positioner_3582') {
    const saturated = inputPct >= 48 ? 100 : 0;
    return {
      outputValue: saturated,
      outputAirPsi: saturated > 50 ? 15.0 : 3.0,
      unit: '%',
      bellowsDeflect: inputPct / 100,
      beamTiltDeg: saturated > 50 ? 10 : -10,
      flapperGap: saturated > 50 ? 0.05 : 0.95,
      stemPct: saturated,
    };
  }

  const leakPenalty = fault === 'bellows_leak' ? 0.56 : 1.0;

  if (moduleId === 'positioner_3582') {
    // Mechanical cam pivot around 20%: adjusting Span slightly shifts Zero too!
    const rawPct =
      (20 + (inputPct - 20) * spanScale + zeroShift * 10 + resetTrim * 8) * leakPenalty;
    const clampedPct = Math.max(0, Math.min(100, rawPct));
    const actuatorAirPsi = Math.max(0, Math.min(20, 3 + (rawPct / 100) * 12));
    return {
      outputValue: clampedPct,
      outputAirPsi: actuatorAirPsi,
      unit: '%',
      bellowsDeflect: (inputPct / 100) * leakPenalty,
      beamTiltDeg: ((inputPct - 50) / 50) * 6,
      flapperGap: Math.max(0.08, Math.min(0.92, 1 - clampedPct / 100)),
      stemPct: clampedPct,
    };
  }

  if (moduleId === 'pressure_4150k') {
    // Fisher 4160/4150K: Process Input (0..1000 psi) vs Set Point Dial (0..1000 psi).
    // Span adjustment couples slightly to Zero so alternating (0->1000) & (1000->0) twice converges to 9.0 psi.
    const procFrac = inputPct / 100;
    const spFrac = (typeof setpointPct === 'number' ? setpointPct : inputPct) / 100;
    const rawPsi =
      (9.0 +
        zeroShift +
        resetTrim +
        (spanScale - 1.0) * 3.0 +
        (procFrac - spFrac) * (spanScale - 1.0) * 10.0) *
      leakPenalty;
    const clampedPsi = Math.max(0, Math.min(20, rawPsi));
    return {
      outputValue: clampedPsi,
      outputAirPsi: clampedPsi,
      unit: 'psi',
      bellowsDeflect: inputPct / 100,
      beamTiltDeg: ((clampedPsi - 9) / 6) * 7,
      flapperGap: Math.max(0.08, Math.min(0.92, 1 - (clampedPsi - 3) / 12)),
      stemPct: Math.max(0, Math.min(100, ((15 - clampedPsi) / 12) * 100)),
    };
  }

  // Level controllers (Fisher 2502 / 2500 / Masoneilan 12813):
  // Span arm pivots around 25% so adjusting Span affects Zero slightly, and Reset removes residual offset.
  const rawPsi =
    (3 + 12 * (0.25 + (inputPct / 100 - 0.25) * spanScale) + zeroShift + resetTrim) *
    leakPenalty;
  const clampedPsi = Math.max(0, Math.min(20, rawPsi));
  return {
    outputValue: clampedPsi,
    outputAirPsi: clampedPsi,
    unit: 'psi',
    bellowsDeflect: inputPct / 100,
    beamTiltDeg: ((inputPct - 50) / 50) * 7,
    flapperGap: Math.max(0.08, Math.min(0.92, 1 - (clampedPsi - 3) / 12)),
    stemPct: Math.max(0, Math.min(100, ((clampedPsi - 3) / 12) * 100)),
  };
}
