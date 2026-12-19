import { CalibrationModuleId, computeCalibrationOutput } from './calibrationModules';
import { ControlValveId, SeparatorId, SimulationState } from '../scene/types';

export type GuidedStepKind =
  | 'open_bypass'
  | 'close_upstream_bv'
  | 'float_isolate_drain'
  | 'bench_zero'
  | 'bench_span'
  | 'float_restore'
  | 'pc_setup'
  | 'pc_zero'
  | 'pc_span'
  | 'pc_converge'
  | 'pc_restore'
  | 'pos_zero'
  | 'pos_span'
  | 'pos_mid_restore';

export interface GuidedStepDef {
  id: string;
  titleAr: string;
  commandAr: string;
  target3dId: string;
  targetLabelAr: string;
  suggestedInputPct?: number;
  suggestedSetpointPct?: number;
  kind: GuidedStepKind;
}

export interface GuidedCalibrationSession {
  deviceId: string;
  moduleId: CalibrationModuleId;
  stepIdx: number;
  inputPct: number;
  setpointPct?: number;
  zeroShift: number;
  spanScale: number;
  resetTrim: number;
  supplyPsi: number;
  feedback: { ok: boolean; msg: string } | null;
}

export function resolveLevelContext(
  deviceId: string | undefined,
  modTargetId?: string,
): { sepKey: SeparatorId; floatId: string; lcId: string } {
  const id = deviceId || modTargetId || 'sep_1';
  if (id.includes('test')) {
    return { sepKey: 'sep_test', floatId: 'sep_test_float', lcId: 'lc_test_2502' };
  }
  if (id.includes('sep_2') || id.includes('sep2')) {
    return { sepKey: 'sep_2', floatId: 'sep_2_float', lcId: 'lc_sep2_2502' };
  }
  if (id.includes('sep_3') || id.includes('sep3') || id.includes('12813')) {
    return { sepKey: 'sep_3', floatId: 'sep_3_float', lcId: 'lc_sep3_12813' };
  }
  return { sepKey: 'sep_1', floatId: 'sep_1_float', lcId: 'lc_sep1_2503' };
}

export function resolvePcId(deviceId: string | undefined): string {
  if (deviceId && deviceId.startsWith('pc_')) return deviceId;
  if (deviceId?.includes('test')) return 'pc_test_4150k';
  if (deviceId?.includes('sep_2') || deviceId?.includes('sep2')) return 'pc_sep2_4150k';
  return 'pc_sep1_4150k';
}

export function resolveCvTargetId(deviceId: string | undefined): string {
  if (deviceId && deviceId.endsWith('_cv')) return deviceId;
  return 'sep1_oil_train_cv';
}

export function resolveBypassTrainContext(
  deviceId: string | undefined,
  moduleId: CalibrationModuleId,
): {
  cvId: ControlValveId;
  bypassId: string;
  bv1Id: string;
  bv2Id: string;
  bypassLabelAr: string;
  defaultBypassOpen: number;
} {
  const id = deviceId || '';

  if (moduleId === 'positioner_3582' && id.endsWith('_cv')) {
    if (id === 'pumps_gas_cv') {
      return {
        cvId: 'pumps_gas_cv',
        bypassId: 'pumps_gas_train_bypass',
        bv1Id: 'pumps_gas_train_bv1',
        bv2Id: 'pumps_gas_train_bv2',
        bypassLabelAr: 'باي باص غاز المضخات',
        defaultBypassOpen: 0.5,
      };
    }
    const prefix = id.replace('_cv', '_');
    const isGas = id.includes('_gas_');
    return {
      cvId: id as ControlValveId,
      bypassId: `${prefix}bypass`,
      bv1Id: `${prefix}bv1`,
      bv2Id: `${prefix}bv2`,
      bypassLabelAr: isGas ? 'باي باص صمام الغاز' : 'باي باص صمام النفط',
      defaultBypassOpen: isGas ? 0.45 : 0.52,
    };
  }

  if (moduleId === 'pressure_4150k' || id.startsWith('pc_')) {
    if (id.includes('test')) {
      return {
        cvId: 'sep_test_gas_train_cv',
        bypassId: 'sep_test_gas_train_bypass',
        bv1Id: 'sep_test_gas_train_bv1',
        bv2Id: 'sep_test_gas_train_bv2',
        bypassLabelAr: 'باي باص غاز Test',
        defaultBypassOpen: 0.45,
      };
    }
    if (id.includes('sep_2') || id.includes('sep2')) {
      return {
        cvId: 'sep_2_gas_train_cv',
        bypassId: 'sep_2_gas_train_bypass',
        bv1Id: 'sep_2_gas_train_bv1',
        bv2Id: 'sep_2_gas_train_bv2',
        bypassLabelAr: 'باي باص غاز S2',
        defaultBypassOpen: 0.45,
      };
    }
    return {
      cvId: 'sep_1_gas_train_cv',
      bypassId: 'sep_1_gas_train_bypass',
      bv1Id: 'sep_1_gas_train_bv1',
      bv2Id: 'sep_1_gas_train_bv2',
      bypassLabelAr: 'باي باص غاز S1',
      defaultBypassOpen: 0.45,
    };
  }

  const levelCtx = resolveLevelContext(deviceId);
  if (levelCtx.sepKey === 'sep_test') {
    return {
      cvId: 'test_oil_train_cv',
      bypassId: 'test_oil_train_bypass',
      bv1Id: 'test_oil_train_bv1',
      bv2Id: 'test_oil_train_bv2',
      bypassLabelAr: 'باي باص نفط Test',
      defaultBypassOpen: 0.48,
    };
  }
  if (levelCtx.sepKey === 'sep_2') {
    return {
      cvId: 'sep2_oil_train_cv',
      bypassId: 'sep2_oil_train_bypass',
      bv1Id: 'sep2_oil_train_bv1',
      bv2Id: 'sep2_oil_train_bv2',
      bypassLabelAr: 'باي باص نفط S2',
      defaultBypassOpen: 0.52,
    };
  }
  if (levelCtx.sepKey === 'sep_3') {
    return {
      cvId: 'pumps_gas_cv',
      bypassId: 'pumps_gas_train_bypass',
      bv1Id: 'pumps_gas_train_bv1',
      bv2Id: 'pumps_gas_train_bv2',
      bypassLabelAr: 'باي باص غاز المضخات',
      defaultBypassOpen: 0.5,
    };
  }
  return {
    cvId: 'sep1_oil_train_cv',
    bypassId: 'sep1_oil_train_bypass',
    bv1Id: 'sep1_oil_train_bv1',
    bv2Id: 'sep1_oil_train_bv2',
    bypassLabelAr: 'باي باص نفط S1',
    defaultBypassOpen: 0.52,
  };
}

export function buildGuidedCalibrationSteps(
  moduleId: CalibrationModuleId,
  deviceId?: string,
): GuidedStepDef[] {
  const levelCtx = resolveLevelContext(deviceId);
  const pcTargetId = resolvePcId(deviceId);
  const cvTargetId = resolveCvTargetId(deviceId);
  const trainCtx = resolveBypassTrainContext(deviceId, moduleId);

  if (moduleId === 'pressure_4150k') {
    return [
      {
        id: 'g_pc_0_bypass',
        titleAr: 'فتح صمام الباي باص أولاً',
        commandAr: 'افتح صمام الـ Bypass أولاً (~45%) لتأمين مرور الغاز وحفظ ضغط العازلة.',
        target3dId: trainCtx.bypassId,
        targetLabelAr: trainCtx.bypassLabelAr,
        suggestedInputPct: 0,
        suggestedSetpointPct: 100,
        kind: 'open_bypass',
      },
      {
        id: 'g_pc_1_bv1',
        titleAr: 'غلق الصمام اليدوي قبل الهوائي',
        commandAr: 'أغلق الصمام اليدوي (BV1) قبل صمام السيطرة الهوائي لعزل الخط أثناء المعايرة.',
        target3dId: trainCtx.bv1Id,
        targetLabelAr: 'صمام يدوي قبل الهوائي',
        suggestedInputPct: 0,
        suggestedSetpointPct: 100,
        kind: 'close_upstream_bv',
      },
      {
        id: 'g_pc_2_setup',
        titleAr: 'تهيئة مسيطر الغاز (20 psi)',
        commandAr: 'افصل الخرج (Open Loop)، جهّز مصدر ضغط جاف 0–1000 psi، واضبط هواء التغذية 20 psi.',
        target3dId: pcTargetId,
        targetLabelAr: pcTargetId.toUpperCase(),
        suggestedInputPct: 0,
        suggestedSetpointPct: 100,
        kind: 'pc_setup',
      },
      {
        id: 'g_pc_3_zero',
        titleAr: 'تقريب 1 — Zero (ضغط 0 / SP 1000)',
        commandAr: 'ضع الضغط 0 psi وعتلة السيت بوينت 1000 psi، واضبط Zero (Nozzle) ليصبح الخرج 9.0 psi (السبان مقفل عند 0).',
        target3dId: pcTargetId,
        targetLabelAr: pcTargetId.toUpperCase(),
        suggestedInputPct: 0,
        suggestedSetpointPct: 100,
        kind: 'pc_zero',
      },
      {
        id: 'g_pc_4_span',
        titleAr: 'تقريب 1 — Span (ضغط 1000 / SP 0)',
        commandAr: 'ارفع الضغط إلى 1000 psi وعتلة السيت بوينت إلى 0 psi، واضبط Span ليصبح الخرج 9.0 psi (الزيرو مقفل عند 1000).',
        target3dId: pcTargetId,
        targetLabelAr: pcTargetId.toUpperCase(),
        suggestedInputPct: 100,
        suggestedSetpointPct: 0,
        kind: 'pc_span',
      },
      {
        id: 'g_pc_5_converge',
        titleAr: 'تقريب 2 — إعادة الضبط مرتين للتقريب',
        commandAr: 'كرر التبديل بين (ضغط 0 / SP 1000 ← Zero وReset) و(ضغط 1000 / SP 0 ← Span) مرتين حتى يستقر الاثنان معاً على 9.0 psi.',
        target3dId: pcTargetId,
        targetLabelAr: pcTargetId.toUpperCase(),
        suggestedInputPct: 0,
        suggestedSetpointPct: 100,
        kind: 'pc_converge',
      },
      {
        id: 'g_pc_6_restore',
        titleAr: 'فتح الصمامات وإغلاق الباي باص',
        commandAr: 'أعد فتح الصمام اليدوي (BV1/BV2) وأغلق صمام الـ Bypass ليعود مسيطر الغاز للعمل.',
        target3dId: trainCtx.bypassId,
        targetLabelAr: trainCtx.bypassLabelAr,
        suggestedInputPct: 50,
        suggestedSetpointPct: 50,
        kind: 'pc_restore',
      },
    ];
  }

  if (moduleId === 'positioner_3582') {
    return [
      {
        id: 'g_pos_0_bypass',
        titleAr: 'فتح صمام الباي باص أولاً',
        commandAr: 'أول خطوة: افتح صمام الـ Bypass اليدوي لتأمين جريان الخط قبل عزل صمام السيطرة.',
        target3dId: trainCtx.bypassId,
        targetLabelAr: trainCtx.bypassLabelAr,
        suggestedInputPct: 0,
        kind: 'open_bypass',
      },
      {
        id: 'g_pos_1_bv1',
        titleAr: 'غلق الصمام اليدوي قبل الهوائي',
        commandAr: 'أغلق الصمام اليدوي (BV1) قبل الصمام الهوائي لتأمين العزل قبل معايرة البوزشنر.',
        target3dId: trainCtx.bv1Id,
        targetLabelAr: 'صمام يدوي قبل الهوائي',
        suggestedInputPct: 0,
        kind: 'close_upstream_bv',
      },
      {
        id: 'g_pos_2_zero',
        titleAr: 'ضبط الصفر ZERO والريسيت (0%)',
        commandAr: 'أعطِ دخل 3.0 psi (0%) واضبط ZERO وReset لمطابقة 0% فتحة و3.0 psi خرج هواء (السبان مقفل عند 0%).',
        target3dId: cvTargetId,
        targetLabelAr: cvTargetId.toUpperCase(),
        suggestedInputPct: 0,
        kind: 'pos_zero',
      },
      {
        id: 'g_pos_3_span',
        titleAr: 'ضبط المدى SPAN وتصحيح الصفر',
        commandAr: 'ارفع الدخل إلى 15.0 psi (100%) واضبط SPAN لـ 100% / 15.0 psi (الزيرو مقفل عند 100%) ثم افحص 0% لتعديل Zero وReset.',
        target3dId: cvTargetId,
        targetLabelAr: cvTargetId.toUpperCase(),
        suggestedInputPct: 100,
        kind: 'pos_span',
      },
      {
        id: 'g_pos_4_restore',
        titleAr: 'فحص 50% وإغلاق الباي باص',
        commandAr: 'تحقق من 50% / 9.0 psi عند دخل 9.0 psi، ثم افتح الصمامات اليدوية وأغلق الـ Bypass.',
        target3dId: cvTargetId,
        targetLabelAr: cvTargetId.toUpperCase(),
        suggestedInputPct: 50,
        kind: 'pos_mid_restore',
      },
    ];
  }

  const zeroHint =
    moduleId === 'masoneilan_12813'
      ? 'حرّك Micrometer #12 (Zero) وReset حتى يقرأ الخرج 3.0 psi (السبان مقفل عند 0%).'
      : moduleId === 'wet_cal_2502'
        ? 'عدّل Hex Nut #4 وAlignment Screw #3 وRAISE LEVEL #6 (Zero) حتى يقرأ الخرج 3.0 psi (السبان مقفل عند 0%).'
        : 'اضبط Nozzle #8 (Zero) وReset #4 حتى يقرأ الخرج 3.0 psi (السبان مقفل عند 0%).';
  const spanHint =
    moduleId === 'masoneilan_12813'
      ? 'اضبط Span عند 100% (15.0 psi — الزيرو مقفل عند 100%) ثم بدّل إلى 0% لضبط Zero وReset معاً.'
      : moduleId === 'wet_cal_2502'
        ? 'حرّك Level Arm #2 (Span) لـ 15.0 psi (الزيرو مقفل عند 100%) ثم بدّل إلى 0% لتعديل Zero معاً.'
        : 'اضبط Span #9 عند 100% لـ 15.0 psi (الزيرو مقفل عند 100%) ثم بدّل إلى 0% لتعديل Zero وReset بنفس النافذة.';

  return [
    {
      id: 'g_lvl_0_bypass',
      titleAr: 'فتح صمام الباي باص أولاً',
      commandAr: 'أول خطوة: افتح صمام الـ Bypass اليدوي (~50%) لتأمين الجريان أثناء المعايرة.',
      target3dId: trainCtx.bypassId,
      targetLabelAr: trainCtx.bypassLabelAr,
      suggestedInputPct: 0,
      kind: 'open_bypass',
    },
    {
      id: 'g_lvl_1_bv1',
      titleAr: 'غلق الصمام اليدوي قبل الهوائي',
      commandAr: 'أغلق الصمام اليدوي (BV1) قبل الصمام الهوائي لتأمين العزل قبل تفريغ الطوافة.',
      target3dId: trainCtx.bv1Id,
      targetLabelAr: 'صمام يدوي قبل الهوائي',
      suggestedInputPct: 0,
      kind: 'close_upstream_bv',
    },
    {
      id: 'g_lvl_2_float',
      titleAr: 'عزل الطوافة وتفريغ Drain',
      commandAr: 'أغلق صمامي العزل العلوي والسفلي للطوافة ثم افتح الـ Drain حتى تفرغ الطوافة.',
      target3dId: levelCtx.floatId,
      targetLabelAr: `طوافة ${levelCtx.sepKey.toUpperCase()}`,
      suggestedInputPct: 0,
      kind: 'float_isolate_drain',
    },
    {
      id: 'g_lvl_3_zero',
      titleAr: 'ضبط الصفر Zero والريسيت (0% ← 3.0 psi)',
      commandAr: `الطوافة فارغة (0%) — ${zeroHint}`,
      target3dId: levelCtx.lcId,
      targetLabelAr: levelCtx.lcId.toUpperCase(),
      suggestedInputPct: 0,
      kind: 'bench_zero',
    },
    {
      id: 'g_lvl_4_span',
      titleAr: 'ضبط المدى 100% وتصحيح الصفر',
      commandAr: `اختر 100% من نفس النافذة — ${spanHint}`,
      target3dId: levelCtx.lcId,
      targetLabelAr: levelCtx.lcId.toUpperCase(),
      suggestedInputPct: 100,
      kind: 'bench_span',
    },
    {
      id: 'g_lvl_5_restore',
      titleAr: 'إعادة الطوافة وإغلاق الباي باص',
      commandAr: 'أغلق الـ Drain، افتح صمامي الطوافة والصمام اليدوي (BV1/BV2)، وأغلق الـ Bypass ليتفاعل الصمام.',
      target3dId: levelCtx.floatId,
      targetLabelAr: `طوافة ${levelCtx.sepKey.toUpperCase()}`,
      suggestedInputPct: 50,
      kind: 'float_restore',
    },
  ];
}

export function verifyGuidedStep(
  session: GuidedCalibrationSession,
  step: GuidedStepDef,
  sim: SimulationState,
): { ok: boolean; msg?: string } {
  const levelCtx = resolveLevelContext(session.deviceId);
  const sep = sim.separators[levelCtx.sepKey];
  const trainCtx = resolveBypassTrainContext(session.deviceId, session.moduleId);
  const resetTrim = session.resetTrim ?? 0;

  if (step.kind === 'open_bypass') {
    const bypOpen = sim.manualValves[trainCtx.bypassId] ?? 0;
    if (bypOpen < 0.25) {
      return {
        ok: false,
        msg: 'افتح صمام الـ Bypass (25% على الأقل) قبل الانتقال للخطوة التالية.',
      };
    }
    return { ok: true };
  }

  if (step.kind === 'close_upstream_bv') {
    const bv1 = sim.manualValves[trainCtx.bv1Id] ?? 1;
    if (bv1 > 0.1) {
      return {
        ok: false,
        msg: 'أغلق الصمام اليدوي قبل الصمام الهوائي (0%) للمتابعة.',
      };
    }
    return { ok: true };
  }

  if (step.kind === 'float_isolate_drain') {
    if (sep.floatTopValveOpen || sep.floatBottomValveOpen || !sep.floatDrainOpen) {
      return {
        ok: false,
        msg: 'أغلق صمامي العزل العلوي والسفلي وافتح الـ Drain أولاً.',
      };
    }
    if (sep.floatLevel > 2.8) {
      return {
        ok: false,
        msg: `انتظر تفريغ الطوافة (${sep.floatLevel.toFixed(1)}/60).`,
      };
    }
    return { ok: true };
  }

  if (step.kind === 'float_restore') {
    const bypOpen = sim.manualValves[trainCtx.bypassId] ?? 0;
    const bv1 = sim.manualValves[trainCtx.bv1Id] ?? 1;
    const bv2 = sim.manualValves[trainCtx.bv2Id] ?? 1;
    if (!sep.floatTopValveOpen || !sep.floatBottomValveOpen || sep.floatDrainOpen) {
      return { ok: false, msg: 'أغلق الـ Drain وافتح صمامي العزل العلوي والسفلي للطوافة.' };
    }
    if (bypOpen > 0.12 || bv1 < 0.5 || bv2 < 0.5) {
      return { ok: false, msg: 'افتح الصمام اليدوي (BV1/BV2) وأغلق الـ Bypass لإرجاع التحكم للصمام.' };
    }
    return { ok: true };
  }

  if (step.kind === 'pc_restore') {
    const bypOpen = sim.manualValves[trainCtx.bypassId] ?? 0;
    const bv1 = sim.manualValves[trainCtx.bv1Id] ?? 1;
    const bv2 = sim.manualValves[trainCtx.bv2Id] ?? 1;
    if (bypOpen > 0.12 || bv1 < 0.5 || bv2 < 0.5) {
      return { ok: false, msg: 'افتح الصمام اليدوي (BV1/BV2) وأغلق الـ Bypass.' };
    }
    return { ok: true };
  }

  if (step.kind === 'pc_setup') {
    if (session.supplyPsi < 18) {
      return { ok: false, msg: 'اضبط هواء التغذية (Supply) على 20 psi أولاً.' };
    }
    return { ok: true };
  }

  if (step.kind === 'bench_zero') {
    if (session.supplyPsi < 18) {
      return { ok: false, msg: 'تأكد من هواء التغذية 20 psi.' };
    }
    const zeroOut = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 0,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    }).outputValue;
    if (Math.abs(zeroOut - 3.0) > 0.45) {
      return {
        ok: false,
        msg: `الخرج عند 0% يقرأ ${zeroOut.toFixed(1)} psi — اضبط Zero وReset حتى يقرأ 3.0 psi.`,
      };
    }
    return { ok: true };
  }

  if (step.kind === 'bench_span') {
    if (session.supplyPsi < 18) {
      return { ok: false, msg: 'تأكد من هواء التغذية 20 psi.' };
    }
    const zeroOut = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 0,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    }).outputValue;
    const spanOut = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 100,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    }).outputValue;

    if (Math.abs(spanOut - 15.0) > 0.45) {
      return {
        ok: false,
        msg: `الخرج عند 100% يقرأ ${spanOut.toFixed(1)} psi — اختر 100% واضبط Span حتى يقرأ 15.0 psi.`,
      };
    }
    if (Math.abs(zeroOut - 3.0) > 0.45) {
      return {
        ok: false,
        msg: `السبان أثّر على الصفر (0% يقرأ ${zeroOut.toFixed(1)} psi)! اختر 0% وعدّل Zero وReset ليقرأ 3.0 psi.`,
      };
    }
    return { ok: true };
  }

  if (step.kind === 'pc_zero') {
    const ptOut = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 0,
      setpointPct: 100,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    }).outputValue;
    if (session.supplyPsi < 18 || Math.abs(ptOut - 9.0) > 0.8) {
      return {
        ok: false,
        msg: `عند (الضغط 0 / SP 1000) يقرأ الخرج ${ptOut.toFixed(1)} psi — اضبط Zero (Nozzle) ليقرأ 9.0 psi.`,
      };
    }
    return { ok: true };
  }

  if (step.kind === 'pc_span') {
    const outHigh = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 100,
      setpointPct: 0,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    }).outputValue;
    if (session.supplyPsi < 18 || Math.abs(outHigh - 9.0) > 0.8) {
      return {
        ok: false,
        msg: `عند (الضغط 1000 / SP 0) يقرأ الخرج ${outHigh.toFixed(1)} psi — اضبط Span ليقرأ 9.0 psi.`,
      };
    }
    return { ok: true };
  }

  if (step.kind === 'pc_converge') {
    const outZeroPair = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 0,
      setpointPct: 100,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    }).outputValue;
    const outSpanPair = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 100,
      setpointPct: 0,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    }).outputValue;
    if (session.supplyPsi < 18 || Math.abs(outZeroPair - 9.0) > 0.75) {
      return {
        ok: false,
        msg: `نقطة (الضغط 0 / SP 1000) تقرأ ${outZeroPair.toFixed(1)} psi — بدّل إليها واضبط Zero وReset لتصبح 9.0 psi.`,
      };
    }
    if (Math.abs(outSpanPair - 9.0) > 0.75) {
      return {
        ok: false,
        msg: `نقطة (الضغط 1000 / SP 0) تقرأ ${outSpanPair.toFixed(1)} psi — بدّل إليها واضبط Span لتصبح 9.0 psi.`,
      };
    }
    return { ok: true };
  }

  if (step.kind === 'pos_zero') {
    const out0 = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 0,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    });
    if (session.supplyPsi < 18 || Math.abs(out0.outputValue - 0) > 4.0) {
      return {
        ok: false,
        msg: `المشوار عند 0% يقرأ ${out0.outputValue.toFixed(1)}% (${out0.outputAirPsi.toFixed(1)} psi) — اضبط ZERO وReset ليطابق 0%.`,
      };
    }
    return { ok: true };
  }

  if (step.kind === 'pos_span') {
    const out0 = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 0,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    });
    const out100 = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 100,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    });
    if (session.supplyPsi < 18 || Math.abs(out100.outputValue - 100) > 4.0) {
      return {
        ok: false,
        msg: `المشوار عند 100% يقرأ ${out100.outputValue.toFixed(1)}% (${out100.outputAirPsi.toFixed(1)} psi) — اضبط SPAN ليصل 100%.`,
      };
    }
    if (Math.abs(out0.outputValue - 0) > 4.0) {
      return {
        ok: false,
        msg: `السبان أثّر على الصفر (0% يقرأ ${out0.outputValue.toFixed(1)}%) — اختر 0% وعدّل ZERO وReset ليقرأ 0%.`,
      };
    }
    return { ok: true };
  }

  if (step.kind === 'pos_mid_restore') {
    const bypOpen = sim.manualValves[trainCtx.bypassId] ?? 0;
    const bv1 = sim.manualValves[trainCtx.bv1Id] ?? 1;
    const bv2 = sim.manualValves[trainCtx.bv2Id] ?? 1;
    const out50 = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 50,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    });
    if (Math.abs(out50.outputValue - 50) > 4.5) {
      return {
        ok: false,
        msg: `نقطة المنتصف تقرأ ${out50.outputValue.toFixed(1)}% (${out50.outputAirPsi.toFixed(1)} psi) — عدّل Zero/Span/Reset لتقترب من 50%.`,
      };
    }
    if (bypOpen > 0.12 || bv1 < 0.5 || bv2 < 0.5) {
      return {
        ok: false,
        msg: 'افتح الصمام اليدوي (BV1/BV2) وأغلق صمام الـ Bypass لإعادة الصمام للخدمة.',
      };
    }
    return { ok: true };
  }

  return { ok: true };
}

