export type CalibrationModuleId =
  | 'wet_cal_2502'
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
  diagramKind: 'wet_cal' | 'fisher_4150k' | 'fisher_3582' | 'masoneilan_12813';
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
  'ملاحظة تدريبية: هذه المحاكاة تشرح خطوات المعايرة العملية (خصوصاً معايرة المستوى بالگاز/الديزل) بشكل تعليمي وآمن، ويجب الالتزام بتصريح العمل وإجراءات السلامة في الموقع الفعلي.';

export const CALIBRATION_MODULES: CalibrationModuleSpec[] = [
  {
    id: 'wet_cal_2502',
    titleAr: 'معايرة المستوى بالگاز (الديزل) — Fisher 2502 / 2503',
    titleEn: 'Wet Level Calibration with Gasoil (3–15 psi)',
    targetEquipmentId: 'lc_sep1_2502',
    diagramKind: 'wet_cal',
    supplyAirPsi: 20,
    summaryAr:
      'أهم معايرة ميدانية في المحطة: عزل الطوافة (Float) وتفريغ النفط، ثم تعبئتها بالگاز (الديزل) تدريجياً عند الصفر والمنتصف والقمة لضبط إشارة الخرج (3–15 psi) عند هواء تغذية 20 psi.',
    steps: [
      {
        id: 'wc_1',
        titleAr: '1. فتح الـ Bypass وعزل الطوافة وتفريغ النفط من الـ Drain',
        instructionAr:
          'أولاً: افتح الـ Bypass اليدوي لصمام النفط وأغلق صمامي العزل قبل وبعده للحفاظ على مستوى العازلة. ثانياً: أغلق صمامي العزل العلوي والسفلي لغرفة الطوافة (Float Chamber) وافتح صمام الـ Drain السفلي لتفريغ النفط المحصور بأمان.',
        safetyNoteAr:
          'تأكد من عزل الطوافة تماماً عن ضغط العازلة وتفريغها من الـ Drain قبل توصيل أنبوب معايرة الگاز.',
        checkType: 'safety_confirm',
        targetInputLabel: 'عزل الطوافة وتأمين المسار',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 0,
        expectedUnit: 'psi',
        tolerance: 0.5,
      },
      {
        id: 'wc_2',
        titleAr: '2. ضبط الصفر بالگاز (0% مستوى = 3.0 psi)',
        instructionAr:
          'املأ غرفة الطوافة بالگاز حتى حافة الصفر (أسفل الطوافة / مستوى 0 على مبين المستوى) مع هواء تغذية 20 psi، ثم عدّل برغي Zero داخل المسيطر حتى يقرأ مقياس الخرج 3.0 psi بالضبط.',
        checkType: 'zero_point',
        targetInputLabel: 'مستوى الگاز 0%',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 3.0,
        expectedUnit: 'psi',
        tolerance: 0.35,
      },
      {
        id: 'wc_3',
        titleAr: '3. ضبط المدى بالگاز (100% مستوى = 15.0 psi)',
        instructionAr:
          'ارفع مستوى الگاز في الطوافة حتى القمة (100% غمر كامل للطوافة)، ثم عدّل قرص Proportional Band / Span حتى يقرأ مقياس الخرج 15.0 psi.',
        checkType: 'span_point',
        targetInputLabel: 'مستوى الگاز 100%',
        targetInputVal: 100,
        expectedOutputPsiOrPct: 15.0,
        expectedUnit: 'psi',
        tolerance: 0.4,
      },
      {
        id: 'wc_4',
        titleAr: '4. التحقق بالگاز عند المنتصف (50% = 9.0 psi)',
        instructionAr:
          'أفرغ نصف الگاز لتصل الطوافة إلى 50% (منتصف التدريج)، وتحقق أن إشارة الخرج تساوي 9.0 psi (±0.4 psi) للتأكد من خطية المسيطر.',
        checkType: 'mid_point',
        targetInputLabel: 'مستوى الگاز 50%',
        targetInputVal: 50,
        expectedOutputPsiOrPct: 9.0,
        expectedUnit: 'psi',
        tolerance: 0.45,
      },
      {
        id: 'wc_5',
        titleAr: '5. إعادة الطوافة للخدمة ومراقبة مبين المستوى (35/60)',
        instructionAr:
          'أغلق صمام الـ Drain وافتح صمامي عزل الطوافة تدريجياً ثم افتح صمامي عزل صمام السيطرة وأغلق الـ Bypass ببطء مع مراقبة استقرار مبين المستوى عند 35/60.',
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
    titleAr: 'معايرة مسيطر الضغط (Fisher 4150K)',
    titleEn: 'Bourdon Pressure Controller Calibration',
    targetEquipmentId: 'pc_sep1_4150k',
    diagramKind: 'fisher_4150k',
    supplyAirPsi: 20,
    summaryAr:
      'معايرة مسيطر ضغط الغاز Fisher 4150K لضبط نقطة التشغيل (10 kg/cm² لـ S1/Test و5 لـ S2) متوافقاً مع صمام الغاز (Air To Close).',
    steps: [
      {
        id: 'pc_1',
        titleAr: '1. تأمين ضغط العازلة وعزل خط الاستشعار',
        instructionAr:
          'افتح Bypass الغاز جزئياً للسيطرة على الضغط يدوياً، ثم أغلق محبس عزل مسيطر الضغط ونفّس الضغط قبل ربط مضخة المعايرة.',
        safetyNoteAr: 'تأكد من تنفيس الضغط إلى 0 kg/cm² قبل فصل أنبوب بوردون.',
        checkType: 'safety_confirm',
        targetInputLabel: 'العزل والتنفيس',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 0,
        expectedUnit: 'psi',
        tolerance: 0.5,
      },
      {
        id: 'pc_2',
        titleAr: '2. ضبط نقطة الصفر (0% ضغط → 15.0 psi لإغلاق ATC)',
        instructionAr:
          'عند ضغط اختبار 0% وتغذية 20 psi، اضبط Zero بحيث يكون الخرج 15.0 psi لإبقاء صمام الغاز (ATC) مغلقاً عند هبوط الضغط.',
        checkType: 'zero_point',
        targetInputLabel: 'ضغط الاختبار 0%',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 15.0,
        expectedUnit: 'psi',
        tolerance: 0.4,
      },
      {
        id: 'pc_3',
        titleAr: '3. ضبط نقطة التشغيل (50% → 9.0 psi)',
        instructionAr:
          'ارفع ضغط الاختبار إلى 50% واضبط قرص Set Point لقراءة خرج متوازن 9.0 psi.',
        checkType: 'mid_point',
        targetInputLabel: 'ضغط الاختبار 50%',
        targetInputVal: 50,
        expectedOutputPsiOrPct: 9.0,
        expectedUnit: 'psi',
        tolerance: 0.45,
      },
      {
        id: 'pc_4',
        titleAr: '4. فحص المدى الأقصى (100% → 3.0 psi لفتح ATC كلياً)',
        instructionAr:
          'ارفع الضغط إلى 100% واضبط Proportional Band / Span حتى يهبط الخرج إلى 3.0 psi فيفتح صمام الغاز ATC بالكامل.',
        checkType: 'span_point',
        targetInputLabel: 'ضغط الاختبار 100%',
        targetInputVal: 100,
        expectedOutputPsiOrPct: 3.0,
        expectedUnit: 'psi',
        tolerance: 0.45,
      },
    ],
  },
  {
    id: 'positioner_3582',
    titleAr: 'معايرة متموضع الصمام (Fisher 3582 Positioner)',
    titleEn: 'Pneumatic Positioner & Cam Calibration',
    targetEquipmentId: 'sep1_oil_train_cv',
    diagramKind: 'fisher_3582',
    supplyAirPsi: 20,
    summaryAr:
      'ضبط تطابق إشارة 3–15 psi مع حركة ساق الصمام (0%–100%) عبر Fisher Positioner على كل صمام سيطرة.',
    steps: [
      {
        id: 'pos_1',
        titleAr: '1. عزل الصمام وفتح الـ Bypass',
        instructionAr:
          'افتح الـ Bypass أولاً ثم أغلق صمامي العزل قبل وبعد صمام السيطرة، وتأكد من وصول هواء تغذية 20 psi للـ Positioner.',
        checkType: 'safety_confirm',
        targetInputLabel: 'العزل وفحص هواء 20 psi',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 0,
        expectedUnit: '%',
        tolerance: 2,
      },
      {
        id: 'pos_2',
        titleAr: '2. ضبط الصفر (3.0 psi → 0% مشوار)',
        instructionAr:
          'اضبط إشارة الدخل على 3.0 psi (0%)، ثم عدّل Zero حتى يستقر مؤشر الساق عند 0%.',
        checkType: 'zero_point',
        targetInputLabel: 'إشارة دخل 3.0 psi (0%)',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 0,
        expectedUnit: '%',
        tolerance: 3.0,
      },
      {
        id: 'pos_3',
        titleAr: '3. ضبط المدى (15.0 psi → 100% مشوار)',
        instructionAr:
          'ارفع إشارة الدخل إلى 15.0 psi (100%)، ثم عدّل Span حتى يصل مشوار الساق إلى 100% بالضبط.',
        checkType: 'span_point',
        targetInputLabel: 'إشارة دخل 15.0 psi (100%)',
        targetInputVal: 100,
        expectedOutputPsiOrPct: 100,
        expectedUnit: '%',
        tolerance: 3.5,
      },
      {
        id: 'pos_4',
        titleAr: '4. التحقق عند المنتصف (9.0 psi → 50%)',
        instructionAr:
          'أعطِ إشارة 9.0 psi (50%) وتأكد من وقوف الساق عند 50% بدقة دون تذبذب، ثم أعد الصمام للخدمة.',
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
    titleAr: 'معايرة المستوى بالگاز لـ Masoneilan 12813 (على S3)',
    titleEn: 'S3 Level Calibration with Gasoil (Direct → Pump Gas)',
    targetEquipmentId: 'lc_sep3_12813',
    diagramKind: 'masoneilan_12813',
    supplyAirPsi: 20,
    summaryAr:
      'معايرة مسيطر المستوى بالگاز على العازلة المرتفعة S3 (المستوى الطبيعي 15/60) لإرسال إشارة 3–15 psi طردياً إلى صمام غاز المضخات (Air To Open).',
    steps: [
      {
        id: 'm_1',
        titleAr: '1. عزل الطوافة وتأمين غاز المضخات',
        instructionAr:
          'عزل طوافة Masoneilan 12813 بصماميها وتفريغها من الـ Drain، مع ضبط الـ Bypass لغاز المضخات مؤقتاً لحين إتمام المعايرة بالگاز.',
        safetyNoteAr:
          'تذكّر أن المستوى الطبيعي في S3 هو 15/60 (أقل من 35/60 في باقي العازلات).',
        checkType: 'safety_confirm',
        targetInputLabel: 'تأمين الطوافة والمضخات',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 0,
        expectedUnit: 'psi',
        tolerance: 0.5,
      },
      {
        id: 'm_2',
        titleAr: '2. ضبط الصفر بالگاز (0% مستوى → 3.0 psi)',
        instructionAr:
          'عند تعبئة الگاز حتى الصفر (0%) اضبط Zero ليكون الخرج 3.0 psi لإغلاق صمام غاز المضخات (ATO) عند انخفاض مستوى S3.',
        checkType: 'zero_point',
        targetInputLabel: 'مستوى الگاز 0%',
        targetInputVal: 0,
        expectedOutputPsiOrPct: 3.0,
        expectedUnit: 'psi',
        tolerance: 0.4,
      },
      {
        id: 'm_3',
        titleAr: '3. ضبط المدى بالگاز (100% مستوى → 15.0 psi)',
        instructionAr:
          'ارفع الگاز في الطوافة إلى 100% واضبط Span ليصل الخرج إلى 15.0 psi لفتح صمام غاز المضخات بأقصى طاقة.',
        checkType: 'span_point',
        targetInputLabel: 'مستوى الگاز 100%',
        targetInputVal: 100,
        expectedOutputPsiOrPct: 15.0,
        expectedUnit: 'psi',
        tolerance: 0.45,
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
      { id: 'opt_a', labelAr: 'انسداد الـ Nozzle أو الـ Orifice وتنظيفها' },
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
    titleAr: 'انفصال ذراع التغذية العكسية (Feedback Arm)',
    symptomAr:
      'الصمام يقفز فوراً إلى 0% أو 100% دون تدرج عند تغيير الإشارة.',
    affectedDevice: 'positioner_3582',
    options: [
      { id: 'opt_a', labelAr: 'انفصال ذراع التغذية العكسية أو الـ Cam عن الساق' },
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
  zeroShift: number;
  spanScale: number;
  supplyPsi: number;
  fault: CalibrationFaultId;
}): {
  outputValue: number;
  unit: 'psi' | '%';
  bellowsDeflect: number;
  beamTiltDeg: number;
  flapperGap: number;
  stemPct: number;
} {
  const { moduleId, inputPct, zeroShift, spanScale, supplyPsi, fault } = params;

  if (fault === 'no_supply_air' || supplyPsi < 5) {
    return {
      outputValue: 0,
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
      unit: '%',
      bellowsDeflect: inputPct / 100,
      beamTiltDeg: saturated > 50 ? 10 : -10,
      flapperGap: saturated > 50 ? 0.05 : 0.95,
      stemPct: saturated,
    };
  }

  const leakPenalty = fault === 'bellows_leak' ? 0.56 : 1.0;

  if (moduleId === 'positioner_3582') {
    const rawPct = (inputPct * spanScale + zeroShift * 10) * leakPenalty;
    const clampedPct = Math.max(0, Math.min(100, rawPct));
    return {
      outputValue: clampedPct,
      unit: '%',
      bellowsDeflect: (inputPct / 100) * leakPenalty,
      beamTiltDeg: ((inputPct - 50) / 50) * 6,
      flapperGap: Math.max(0.08, Math.min(0.92, 1 - clampedPct / 100)),
      stemPct: clampedPct,
    };
  }

  if (moduleId === 'pressure_4150k') {
    const rawPsi = (15 - (inputPct / 100) * 12 * spanScale + zeroShift) * leakPenalty;
    const clampedPsi = Math.max(0, Math.min(20, rawPsi));
    return {
      outputValue: clampedPsi,
      unit: 'psi',
      bellowsDeflect: inputPct / 100,
      beamTiltDeg: ((50 - inputPct) / 50) * 7,
      flapperGap: Math.max(0.08, Math.min(0.92, 1 - (clampedPsi - 3) / 12)),
      stemPct: Math.max(0, Math.min(100, ((15 - clampedPsi) / 12) * 100)),
    };
  }

  const rawPsi = (3 + (inputPct / 100) * 12 * spanScale + zeroShift) * leakPenalty;
  const clampedPsi = Math.max(0, Math.min(20, rawPsi));
  return {
    outputValue: clampedPsi,
    unit: 'psi',
    bellowsDeflect: inputPct / 100,
    beamTiltDeg: ((inputPct - 50) / 50) * 7,
    flapperGap: Math.max(0.08, Math.min(0.92, 1 - (clampedPsi - 3) / 12)),
    stemPct: Math.max(0, Math.min(100, ((clampedPsi - 3) / 12) * 100)),
  };
}
