import { CalibrationModuleId, computeCalibrationOutput } from './calibrationModules';
import { ControlValveId, SeparatorId, SimulationState } from '../scene/types';

export type GuidedStepKind =
  | 'open_bypass'
  | 'float_isolate_drain'
  | 'bench_zero'
  | 'float_fill_gasoil'
  | 'bench_span'
  | 'float_restore'
  | 'pc_setup'
  | 'pc_mid'
  | 'pc_zero'
  | 'pc_span'
  | 'pc_restore'
  | 'pos_isolate'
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
  kind: GuidedStepKind;
}

export interface GuidedCalibrationSession {
  deviceId: string;
  moduleId: CalibrationModuleId;
  stepIdx: number;
  inputPct: number;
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
    return { sepKey: 'sep_test', floatId: 'sep_test_float', lcId: 'lc_test_2503' };
  }
  if (id.includes('sep_2') || id.includes('sep2')) {
    return { sepKey: 'sep_2', floatId: 'sep_2_float', lcId: 'lc_sep2_2503' };
  }
  if (id.includes('sep_3') || id.includes('sep3') || id.includes('12813')) {
    return { sepKey: 'sep_3', floatId: 'sep_3_float', lcId: 'lc_sep3_12813' };
  }
  return { sepKey: 'sep_1', floatId: 'sep_1_float', lcId: 'lc_sep1_2502' };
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
        commandAr: 'افتح صمام الـ Bypass أولاً (~45%) لتأمين مرور الغاز وحفظ ضغط العازلة قبل عزل المسيطر.',
        target3dId: trainCtx.bypassId,
        targetLabelAr: trainCtx.bypassLabelAr,
        suggestedInputPct: 50,
        kind: 'open_bypass',
      },
      {
        id: 'g_pc_1',
        titleAr: 'تهيئة مسيطر الغاز (Open Loop)',
        commandAr: 'افصل الخرج عن الصمام، جهّز مصدر ضغط جاف 0–1000 psi، واضبط هواء التغذية 20 psi.',
        target3dId: pcTargetId,
        targetLabelAr: pcTargetId.toUpperCase(),
        suggestedInputPct: 50,
        kind: 'pc_setup',
      },
      {
        id: 'g_pc_2',
        titleAr: 'نقطة المنتصف (9.0 psi)',
        commandAr: 'عند 500 psi، اضبط Nozzle (Zero) والريسيت (Reset) حتى يستقر الخرج على 9.0 psi.',
        target3dId: pcTargetId,
        targetLabelAr: pcTargetId.toUpperCase(),
        suggestedInputPct: 50,
        kind: 'pc_mid',
      },
      {
        id: 'g_pc_3',
        titleAr: 'ضبط الصفر ZERO (1000 psi)',
        commandAr: 'ارفع المصدر إلى 1000 psi واضبط Zero وReset حتى يقرأ الخرج 9.0 psi (ضمن 8–10).',
        target3dId: pcTargetId,
        targetLabelAr: pcTargetId.toUpperCase(),
        suggestedInputPct: 100,
        kind: 'pc_zero',
      },
      {
        id: 'g_pc_4',
        titleAr: 'ضبط المدى وتصحيح الزيرو والريسيت',
        commandAr: 'اضبط Span عند 0 psi ثم تحقق من 1000 psi واضبط Zero وReset معاً لإزالة أي أوفسيت.',
        target3dId: pcTargetId,
        targetLabelAr: pcTargetId.toUpperCase(),
        suggestedInputPct: 0,
        kind: 'pc_span',
      },
      {
        id: 'g_pc_5_restore',
        titleAr: 'إغلاق الباي باص وإعادة للخدمة',
        commandAr: 'افتح صمامي العزل وأغلق صمام الـ Bypass ليعود مسيطر الغاز للعمل التلقائي.',
        target3dId: trainCtx.bypassId,
        targetLabelAr: trainCtx.bypassLabelAr,
        suggestedInputPct: 50,
        kind: 'pc_restore',
      },
    ];
  }

  if (moduleId === 'positioner_3582') {
    return [
      {
        id: 'g_pos_1',
        titleAr: 'فتح الباي باص وعزل الصمام',
        commandAr: 'افتح الـ Bypass اليدوي أولاً ثم أغلق صمامي العزل قبل وبعد صمام السيطرة.',
        target3dId: trainCtx.bypassId,
        targetLabelAr: trainCtx.bypassLabelAr,
        suggestedInputPct: 0,
        kind: 'pos_isolate',
      },
      {
        id: 'g_pos_2',
        titleAr: 'ضبط الصفر ZERO والريسيت (0%)',
        commandAr: 'أعطِ 3.0 psi (0%) واضبط برغي ZERO وReset حتى يقف المشوار على 0% تماماً.',
        target3dId: cvTargetId,
        targetLabelAr: cvTargetId.toUpperCase(),
        suggestedInputPct: 0,
        kind: 'pos_zero',
      },
      {
        id: 'g_pos_3',
        titleAr: 'ضبط المدى SPAN وتصحيح الزيرو',
        commandAr: 'ارفع الإشارة إلى 100% واضبط Span ثم بدّل إلى 0% لتعديل Zero وReset إن أثّر السبان عليهما.',
        target3dId: cvTargetId,
        targetLabelAr: cvTargetId.toUpperCase(),
        suggestedInputPct: 100,
        kind: 'pos_span',
      },
      {
        id: 'g_pos_4',
        titleAr: 'فحص 50% وإغلاق الباي باص',
        commandAr: 'تحقق من 50% عند 9.0 psi ثم أعد فتح صمامي العزل وأغلق الـ Bypass بالكامل.',
        target3dId: cvTargetId,
        targetLabelAr: cvTargetId.toUpperCase(),
        suggestedInputPct: 50,
        kind: 'pos_mid_restore',
      },
    ];
  }

  const zeroHint =
    moduleId === 'masoneilan_12813'
      ? 'حرّك Micrometer #12 (Zero) وReset حتى يقرأ الخرج 3.0 psi.'
      : moduleId === 'level_2503'
        ? 'عدّل Hex Nut #4 (Zero) وReset حتى يقرأ الخرج 3.0 psi.'
        : 'اضبط Nozzle #8 (Zero) وReset حتى يقرأ الخرج 3.0 psi.';
  const spanHint =
    moduleId === 'masoneilan_12813'
      ? 'اضبط Span عند 100% (15.0 psi) ثم تأكد من ثبات 0% (3.0 psi) بتعديل Zero وReset معاً.'
      : moduleId === 'level_2503'
        ? 'حرّك Level Set Arm #2 (Span) لـ 15.0 psi وتأكد من ثبات 0% بتعديل Zero وReset معاً.'
        : 'اضبط Span لـ 15.0 psi ثم اختبر 0% وأزل أي أوفسيت عبر Zero وReset بنفس النافذة.';

  return [
    {
      id: 'g_lvl_0_bypass',
      titleAr: 'فتح صمام الباي باص أولاً',
      commandAr: 'أول خطوة: افتح صمام الـ Bypass اليدوي (~50%) لتأمين الجريان أثناء عزل الطوافة والمعايرة.',
      target3dId: trainCtx.bypassId,
      targetLabelAr: trainCtx.bypassLabelAr,
      suggestedInputPct: 0,
      kind: 'open_bypass',
    },
    {
      id: 'g_lvl_1',
      titleAr: 'عزل الطوافة وتفريغ Drain',
      commandAr: 'أغلق صمامي العزل العلوي والسفلي للطوافة ثم افتح الـ Drain حتى تفرغ الطوافة.',
      target3dId: levelCtx.floatId,
      targetLabelAr: `طوافة ${levelCtx.sepKey.toUpperCase()}`,
      suggestedInputPct: 0,
      kind: 'float_isolate_drain',
    },
    {
      id: 'g_lvl_2',
      titleAr: 'ضبط الصفر Zero والريسيت (3.0 psi)',
      commandAr: `الطوافة فارغة (0%) — ${zeroHint}`,
      target3dId: levelCtx.lcId,
      targetLabelAr: levelCtx.lcId.toUpperCase(),
      suggestedInputPct: 0,
      kind: 'bench_zero',
    },
    {
      id: 'g_lvl_3',
      titleAr: 'إغلاق Drain وتعبئة الگاز',
      commandAr: 'أغلق صمام الـ Drain ثم املأ غرفة الطوافة بالگاز إلى 100%.',
      target3dId: levelCtx.floatId,
      targetLabelAr: `طوافة ${levelCtx.sepKey.toUpperCase()}`,
      suggestedInputPct: 100,
      kind: 'float_fill_gasoil',
    },
    {
      id: 'g_lvl_4',
      titleAr: 'ضبط المدى والزيرو والريسيت (15.0 psi)',
      commandAr: `الطوافة ممتلئة (100%) — ${spanHint}`,
      target3dId: levelCtx.lcId,
      targetLabelAr: levelCtx.lcId.toUpperCase(),
      suggestedInputPct: 100,
      kind: 'bench_span',
    },
    {
      id: 'g_lvl_5',
      titleAr: 'إعادة الطوافة وإغلاق الباي باص',
      commandAr: 'أغلق الـ Drain، افتح صمامي الطوافة العلوي والسفلي، ثم أغلق الـ Bypass ليتفاعل الصمام مع المستوى.',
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

  const calOut = computeCalibrationOutput({
    moduleId: session.moduleId,
    inputPct: session.inputPct,
    zeroShift: session.zeroShift,
    spanScale: session.spanScale,
    resetTrim,
    supplyPsi: session.supplyPsi,
    fault: 'none',
  });

  if (step.kind === 'open_bypass') {
    const bypOpen = sim.manualValves[trainCtx.bypassId] ?? 0;
    if (bypOpen < 0.25) {
      return {
        ok: false,
        msg: 'افتح صمام الـ Bypass (25% على الأقل) قبل الانتقال لعزل الطوافة أو المسيطر.',
      };
    }
    return { ok: true };
  }

  if (step.kind === 'pos_isolate') {
    const bypOpen = sim.manualValves[trainCtx.bypassId] ?? 0;
    const bv1 = sim.manualValves[trainCtx.bv1Id] ?? 1;
    const bv2 = sim.manualValves[trainCtx.bv2Id] ?? 1;
    if (bypOpen < 0.25 || bv1 > 0.1 || bv2 > 0.1) {
      return {
        ok: false,
        msg: 'افتح الـ Bypass وأغلق صمامي العزل قبل وبعد صمام السيطرة أولاً.',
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

  if (step.kind === 'float_fill_gasoil') {
    if (sep.floatDrainOpen) {
      return { ok: false, msg: 'أغلق صمام الـ Drain أولاً.' };
    }
    if (sep.floatLevel < 56) {
      return {
        ok: false,
        msg: `املأ الطوافة بالگاز 100% (الحالي ${Math.round((sep.floatLevel / 60) * 100)}%).`,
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
      return { ok: false, msg: 'افتح صمامي العزل وأغلق صمام الـ Bypass لإرجاع التحكم للصمام.' };
    }
    return { ok: true };
  }

  if (step.kind === 'pc_restore') {
    const bypOpen = sim.manualValves[trainCtx.bypassId] ?? 0;
    const bv1 = sim.manualValves[trainCtx.bv1Id] ?? 1;
    const bv2 = sim.manualValves[trainCtx.bv2Id] ?? 1;
    if (bypOpen > 0.12 || bv1 < 0.5 || bv2 < 0.5) {
      return { ok: false, msg: 'أغلق صمام الـ Bypass وتأكد من فتح صمامي العزل.' };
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
        msg: `الخرج عند 100% يقرأ ${spanOut.toFixed(1)} psi — اضبط Span حتى يقرأ 15.0 psi.`,
      };
    }
    if (Math.abs(zeroOut - 3.0) > 0.45) {
      return {
        ok: false,
        msg: `السبان أثّر على الصفر (0% يقرأ ${zeroOut.toFixed(1)} psi)! عدّل Zero وReset بنفس النافذة ليقرأ 3.0 psi.`,
      };
    }
    return { ok: true };
  }

  if (step.kind === 'pc_mid' || step.kind === 'pc_zero') {
    const expectedIn = step.kind === 'pc_mid' ? 50 : 100;
    const tol = step.kind === 'pc_mid' ? 0.5 : 1.0;
    const ptOut = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: expectedIn,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    }).outputValue;
    if (session.supplyPsi < 18 || Math.abs(ptOut - 9.0) > tol) {
      return {
        ok: false,
        msg: `الخرج عند ${expectedIn * 10} psi يقرأ ${ptOut.toFixed(1)} psi — اضبط Nozzle وReset ضمن ${
          step.kind === 'pc_mid' ? '9.0' : '8–10'
        } psi.`,
      };
    }
    return { ok: true };
  }

  if (step.kind === 'pc_span') {
    const out0 = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 0,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    }).outputValue;
    const out100 = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 100,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    }).outputValue;
    if (session.supplyPsi < 18 || Math.abs(out0 - 9.0) > 1.0) {
      return {
        ok: false,
        msg: `عند 0 psi يقرأ ${out0.toFixed(1)} psi — اضبط Span (Adjuster #5) ضمن 8–10 psi.`,
      };
    }
    if (Math.abs(out100 - 9.0) > 1.0) {
      return {
        ok: false,
        msg: `السبان أثّر على الزيرو (1000 psi يقرأ ${out100.toFixed(1)} psi) — عدّل Zero وReset ليقرأ 8–10 psi.`,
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
    }).outputValue;
    if (session.supplyPsi < 18 || Math.abs(out0 - 0) > 4.0) {
      return {
        ok: false,
        msg: `المشوار عند 0% يقرأ ${out0.toFixed(1)}% — اضبط ZERO وReset ليطابق 0%.`,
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
    }).outputValue;
    const out100 = computeCalibrationOutput({
      moduleId: session.moduleId,
      inputPct: 100,
      zeroShift: session.zeroShift,
      spanScale: session.spanScale,
      resetTrim,
      supplyPsi: session.supplyPsi,
      fault: 'none',
    }).outputValue;
    if (session.supplyPsi < 18 || Math.abs(out100 - 100) > 4.0) {
      return {
        ok: false,
        msg: `المشوار عند 100% يقرأ ${out100.toFixed(1)}% — اضبط SPAN ليصل 100%.`,
      };
    }
    if (Math.abs(out0 - 0) > 4.0) {
      return {
        ok: false,
        msg: `السبان أثّر على الصفر (0% يقرأ ${out0.toFixed(1)}%) — عدّل ZERO وReset بنفس النافذة ليقرأ 0%.`,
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
    }).outputValue;
    if (Math.abs(out50 - 50) > 4.5) {
      return {
        ok: false,
        msg: `نقطة المنتصف تقرأ ${out50.toFixed(1)}% — عدّل Zero/Span/Reset لتقترب من 50%.`,
      };
    }
    if (bypOpen > 0.12 || bv1 < 0.5 || bv2 < 0.5) {
      return {
        ok: false,
        msg: 'افتح صمامي العزل وأغلق صمام الـ Bypass لإعادة الصمام للخدمة.',
      };
    }
    return { ok: true };
  }

  void calOut;
  return { ok: true };
}
