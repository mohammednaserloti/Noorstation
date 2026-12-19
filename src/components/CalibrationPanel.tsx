import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  Play,
  ShieldAlert,
  Square,
  Wrench,
} from 'lucide-react';
import {
  CALIBRATION_DISCLAIMER_AR,
  CALIBRATION_FAULTS,
  CALIBRATION_MODULES,
  CalibrationFaultId,
  CalibrationModuleId,
  computeCalibrationOutput,
} from '../data/calibrationModules';
import {
  buildGuidedCalibrationSteps,
  GuidedCalibrationSession,
} from '../data/guidedCalibrationSteps';
import { CONTROLLER_MANUALS } from '../data/controllerManuals';
import { ControlValveId, SeparatorId, SimulationState } from '../scene/types';
import {
  applyPositionerTuning,
  setManualValveOpening,
  setSeparatorFloatValve,
} from '../simulation/stationSimulation';
import { CalibrationCutawaySVG } from './CalibrationCutawaySVG';

interface CalibrationPanelProps {
  initialModuleId?: CalibrationModuleId;
  contextNoteAr?: string;
  singleModuleOnly?: boolean;
  deviceHeaderAr?: string;
  deviceId?: string;
  sim?: SimulationState;
  onUpdateSim?: (updater: (prev: SimulationState) => SimulationState) => void;
  onFocusTarget?: (equipmentId: string) => void;
  onStartGuidedCalibration?: (opts: { deviceId: string; moduleId: CalibrationModuleId }) => void;
  pausedCalibration?: GuidedCalibrationSession | null;
  onResumeGuidedCalibration?: () => void;
}

interface GuidedStepDef {
  id: string;
  titleAr: string;
  instructionAr: string;
  target3dId: string;
  targetLabelAr: string;
  suggestedInputPct?: number;
  kind:
    | 'float_isolate_drain'
    | 'bench_zero'
    | 'bench_span'
    | 'float_restore'
    | 'pc_setup'
    | 'pc_mid'
    | 'pc_zero'
    | 'pc_span'
    | 'pos_isolate'
    | 'pos_zero'
    | 'pos_span'
    | 'pos_mid_restore';
}

function resolveLevelContext(
  deviceId: string | undefined,
  modTargetId: string,
): { sepKey: SeparatorId; floatId: string; lcId: string } {
  const id = deviceId || modTargetId;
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

function resolvePcId(deviceId: string | undefined): string {
  if (deviceId && deviceId.startsWith('pc_')) return deviceId;
  if (deviceId?.includes('test')) return 'pc_test_4150k';
  if (deviceId?.includes('sep_2') || deviceId?.includes('sep2')) return 'pc_sep2_4150k';
  return 'pc_sep1_4150k';
}

export const CalibrationPanel: React.FC<CalibrationPanelProps> = ({
  initialModuleId = 'wet_cal_2502',
  contextNoteAr,
  singleModuleOnly = false,
  deviceHeaderAr,
  deviceId,
  sim,
  onUpdateSim,
  onFocusTarget,
  onStartGuidedCalibration,
  pausedCalibration,
  onResumeGuidedCalibration,
}) => {
  const [subTab, setSubTab] = useState<'calibrate' | 'faults'>('calibrate');
  const [moduleId, setModuleId] = useState<CalibrationModuleId>(initialModuleId);
  const [stepIdx, setStepIdx] = useState(0);

  // Interactive bench tuning controls (started slightly off-cal so trainee tunes Zero, Span & Reset)
  const cvTargetId = useMemo(
    () =>
      (deviceId && deviceId.endsWith('_cv')
        ? deviceId
        : 'sep1_oil_train_cv') as ControlValveId,
    [deviceId],
  );
  const initialPosCtrl =
    initialModuleId === 'positioner_3582' ? sim?.cvControllers[cvTargetId] : undefined;

  const [inputPct, setInputPct] = useState(0);
  const [setpointPct, setSetpointPct] = useState(100);
  const [zeroShift, setZeroShift] = useState(
    initialModuleId === 'positioner_3582'
      ? (initialPosCtrl?.posZeroOffset ?? 0)
      : initialModuleId === 'pressure_4150k'
        ? -2.4
        : -1.2,
  );
  const [spanScale, setSpanScale] = useState(
    initialModuleId === 'positioner_3582'
      ? (initialPosCtrl?.posSpanScale ?? 1.0)
      : initialModuleId === 'pressure_4150k'
        ? 0.8
        : 0.84,
  );
  const [resetTrim, setResetTrim] = useState(
    initialModuleId === 'positioner_3582'
      ? (initialPosCtrl?.posResetTrim ?? 0)
      : -0.2,
  );
  const [supplyPsi, setSupplyPsi] = useState(20);
  const [safetyChecks, setSafetyChecks] = useState({
    bypassOpen: false,
    blocksClosed: false,
    floatIsolatedDrained: false,
  });

  // Live 3D Guided Station Calibration Mode ("بدء المعايرة")
  const [liveGuidedActive, setLiveGuidedActive] = useState(false);
  const [guidedIdx, setGuidedIdx] = useState(0);

  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const [stepFeedback, setStepFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Fault quiz state
  const [activeFaultIdx, setActiveFaultIdx] = useState(0);
  const [selectedQuizAnswer, setSelectedQuizAnswer] = useState<Record<string, string>>({});
  const [faultScoreMap, setFaultScoreMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setModuleId(initialModuleId);
    setStepIdx(0);
    setStepFeedback(null);
    setLiveGuidedActive(false);
    setGuidedIdx(0);
    setSetpointPct(100);
    if (initialModuleId === 'positioner_3582' && sim) {
      const posCtrl = sim.cvControllers[cvTargetId];
      setZeroShift(posCtrl?.posZeroOffset ?? 0);
      setSpanScale(posCtrl?.posSpanScale ?? 1);
      setResetTrim(posCtrl?.posResetTrim ?? 0);
    } else if (initialModuleId === 'pressure_4150k') {
      setZeroShift(-2.4);
      setSpanScale(0.8);
      setResetTrim(-0.2);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialModuleId, deviceId]);

  const visibleFaults = useMemo(() => {
    if (!singleModuleOnly) return CALIBRATION_FAULTS;
    const filtered = CALIBRATION_FAULTS.filter((f) => f.affectedDevice === moduleId);
    return filtered.length > 0 ? filtered : CALIBRATION_FAULTS;
  }, [singleModuleOnly, moduleId]);

  const mod = useMemo(
    () => CALIBRATION_MODULES.find((m) => m.id === moduleId) ?? CALIBRATION_MODULES[0],
    [moduleId],
  );
  const currentStep = mod.steps[stepIdx] ?? mod.steps[0];
  const activeFaultSpec = visibleFaults[activeFaultIdx] ?? visibleFaults[0];
  const simFault: CalibrationFaultId = subTab === 'faults' ? activeFaultSpec.id : 'none';

  const calOut = useMemo(
    () =>
      computeCalibrationOutput({
        moduleId: subTab === 'faults' ? activeFaultSpec.affectedDevice : mod.id,
        inputPct,
        setpointPct: mod.id === 'pressure_4150k' ? setpointPct : undefined,
        zeroShift,
        spanScale,
        resetTrim,
        supplyPsi,
        fault: simFault,
      }),
    [
      subTab,
      activeFaultSpec.affectedDevice,
      mod.id,
      inputPct,
      setpointPct,
      zeroShift,
      spanScale,
      resetTrim,
      supplyPsi,
      simFault,
    ],
  );

  const levelCtx = useMemo(
    () => resolveLevelContext(deviceId, mod.targetEquipmentId),
    [deviceId, mod.targetEquipmentId],
  );
  const pcTargetId = useMemo(() => resolvePcId(deviceId), [deviceId]);

  const syncLivePositioner = (nextZero: number, nextSpan: number, nextReset: number) => {
    if (mod.id !== 'positioner_3582' || !onUpdateSim) return;
    onUpdateSim((p) =>
      applyPositionerTuning(p, cvTargetId, {
        zeroShift: nextZero,
        spanScale: nextSpan,
        resetTrim: nextReset,
      }),
    );
  };

  const guidedSteps = useMemo<GuidedStepDef[]>(() => {
    if (mod.id === 'pressure_4150k') {
      return [
        {
          id: 'g_pc_1',
          titleAr: '1. تهيئة مسيطر الغاز (Open Loop · 0–1000 psi)',
          instructionAr:
            'تم توجيه الكاميرا إلى مسيطر الغاز Fisher 4160/4150K. افصل الخرج عن الصمام (Open Loop)، وصل مصدر ضغط جاف 0–1000 psi (بدون أي سائل)، واضبط Supply على 20 psi.',
          target3dId: pcTargetId,
          targetLabelAr: pcTargetId.toUpperCase(),
          suggestedInputPct: 50,
          kind: 'pc_setup',
        },
        {
          id: 'g_pc_2',
          titleAr: '2. نقطة المنتصف (500 psi → 9.0 psi)',
          instructionAr:
            'اضبط قرص الضغط على 500 psi ومصدر الضغط على 500 psi، ثم حرّك Nozzle يدوياً (Zero) حتى يستقر الخرج عند 9.0 psi.',
          target3dId: pcTargetId,
          targetLabelAr: pcTargetId.toUpperCase(),
          suggestedInputPct: 50,
          kind: 'pc_mid',
        },
        {
          id: 'g_pc_3',
          titleAr: '3. ضبط الصفر ZERO (1000 psi → 8–10 psi)',
          instructionAr:
            'ارفع ضغط المصدر إلى 1000 psi ودوّر مقبض الضبط إلى 1000، ثم اضبط Nozzle حتى يقرأ مقياس الخرج بين 8 و 10 psi.',
          target3dId: pcTargetId,
          targetLabelAr: pcTargetId.toUpperCase(),
          suggestedInputPct: 100,
          kind: 'pc_zero',
        },
        {
          id: 'g_pc_4',
          titleAr: '4. ضبط المدى SPAN (0 psi → 8–10 psi)',
          instructionAr:
            'اخفض ضغط المصدر إلى 0 psi ودوّر المقبض إلى 0، ثم عدّل Calibration Adjuster (Span) حتى يبقى الخرج بين 8 و 10 psi.',
          target3dId: pcTargetId,
          targetLabelAr: pcTargetId.toUpperCase(),
          suggestedInputPct: 0,
          kind: 'pc_span',
        },
      ];
    }

    if (mod.id === 'positioner_3582') {
      return [
        {
          id: 'g_pos_1',
          titleAr: '1. عزل صمام السيطرة وفتح الـ Bypass',
          instructionAr:
            'الكاميرا موجهة نحو الصمام. افتح الـ Bypass اليدوي وأغلق صمامي العزل قبل وبعد الصمام وتأكد من هواء 20 psi على Fisher 3582.',
          target3dId: cvTargetId,
          targetLabelAr: cvTargetId.toUpperCase(),
          suggestedInputPct: 0,
          kind: 'pos_isolate',
        },
        {
          id: 'g_pos_2',
          titleAr: '2. ضبط الصفر ZERO (دخل 3.0 psi → 0%)',
          instructionAr:
            'أعطِ إشارة دخل 3.0 psi (0%) واضبط برغي ZERO حتى يقف مشوار ساق الصمام على 0%.',
          target3dId: cvTargetId,
          targetLabelAr: cvTargetId.toUpperCase(),
          suggestedInputPct: 0,
          kind: 'pos_zero',
        },
        {
          id: 'g_pos_3',
          titleAr: '3. ضبط المدى SPAN (دخل 15.0 psi → 100%)',
          instructionAr:
            'ارفع إشارة الدخل إلى 15.0 psi (100%) واضبط ADJUSTING SCREW (Span) حتى يصل الصمام إلى 100%.',
          target3dId: cvTargetId,
          targetLabelAr: cvTargetId.toUpperCase(),
          suggestedInputPct: 100,
          kind: 'pos_span',
        },
        {
          id: 'g_pos_4',
          titleAr: '4. فحص المنتصف (9.0 psi → 50%) وإعادة للخدمة',
          instructionAr:
            'تحقق من استقرار الصمام عند 50% عند إشارة 9.0 psi ثم أعد فتح صمامي العزل وأغلق الـ Bypass.',
          target3dId: cvTargetId,
          targetLabelAr: cvTargetId.toUpperCase(),
          suggestedInputPct: 50,
          kind: 'pos_mid_restore',
        },
      ];
    }

    const zeroHint =
      mod.id === 'masoneilan_12813'
        ? 'حرّك برغي Alignment Micrometer (#12) على Masoneilan 12813 حتى يقرأ مقياس الخرج 3.0 psi.'
        : mod.id === 'wet_cal_2502'
          ? 'عدّل Hex Nut (#4) وAlignment Screw (#3) وRAISE LEVEL (#6) على Fisher 2502 حتى يقرأ الخرج 3.0 psi.'
          : 'اضبط Nozzle (#8) على Fisher 2500/2503 (PB=0) حتى يقرأ مقياس الخرج 3.0 psi.';
    const spanHint =
      mod.id === 'masoneilan_12813'
        ? 'اضبط Control Setting Knob على 2.5 وPB على 10–25% حتى يقرأ الخرج 15.0 psi.'
        : mod.id === 'wet_cal_2502'
          ? 'حرّك ذراع Level Set Arm (#2) حتى يقرأ الخرج 15.0 psi ثم شد البراغي.'
          : 'اضبط Span (#9) على Fisher 2500/2503 حتى يقرأ مقياس الخرج 15.0 psi ثم أرجع PB=200% وReset=0.05.';

    return [
      {
        id: 'g_lvl_1',
        titleAr: '1. غرفة الطوافة: أغلق الصمامين وافتح الـ Drain',
        instructionAr: `انتقلت الكاميرا الآن إلى غرفة الطوافة (${levelCtx.sepKey.toUpperCase()}). أغلق صمامي العزل العلوي والسفلي ثم افتح الـ Drain؛ ستلاحظ نزول النفط داخل الطوافة وإغلاق صمام السيطرة حتى لو كانت العازلة ممتلئة!`,
        target3dId: levelCtx.floatId,
        targetLabelAr: `طوافة ${levelCtx.sepKey.toUpperCase()}`,
        suggestedInputPct: 0,
        kind: 'float_isolate_drain',
      },
      {
        id: 'g_lvl_2',
        titleAr: '2. المسيطر: ضبط الصفر (Zero → 3.0 psi)',
        instructionAr: `انتقلت الكاميرا إلى المسيطر (${levelCtx.lcId.toUpperCase()}). والطوافة فارغة (0%)، ${zeroHint}`,
        target3dId: levelCtx.lcId,
        targetLabelAr: levelCtx.lcId.toUpperCase(),
        suggestedInputPct: 0,
        kind: 'bench_zero',
      },
      {
        id: 'g_lvl_4',
        titleAr: '3. المسيطر: ضبط المدى (Span → 15.0 psi)',
        instructionAr: `اختر 100% من أزرار الاختبار واضبط Span لـ 15.0 psi ثم تأكد من ثبات 0%، ${spanHint}`,
        target3dId: levelCtx.lcId,
        targetLabelAr: levelCtx.lcId.toUpperCase(),
        suggestedInputPct: 100,
        kind: 'bench_span',
      },
      {
        id: 'g_lvl_5',
        titleAr: '4. غرفة الطوافة: افتح الصمامين وأعد الطوافة للخدمة',
        instructionAr: `رجعت الكاميرا إلى غرفة الطوافة. افتح صمامي العزل العلوي والسفلي لتعود الطوافة لقياس مستوى العازلة الفعلي وتستأنف المحطة عملها الطبيعي.`,
        target3dId: levelCtx.floatId,
        targetLabelAr: `طوافة ${levelCtx.sepKey.toUpperCase()}`,
        suggestedInputPct: 50,
        kind: 'float_restore',
      },
    ];
  }, [mod.id, levelCtx, pcTargetId, cvTargetId]);

  const currentGuidedStep = guidedSteps[guidedIdx] ?? guidedSteps[0];

  const activateGuidedStep = (idx: number) => {
    const step = guidedSteps[idx];
    if (!step) return;
    setGuidedIdx(idx);
    setStepFeedback(null);
    if (typeof step.suggestedInputPct === 'number') {
      setInputPct(step.suggestedInputPct);
    }
    onFocusTarget?.(step.target3dId);
  };

  const handleStartLiveGuided = () => {
    if (onStartGuidedCalibration) {
      onStartGuidedCalibration({
        deviceId: deviceId || mod.targetEquipmentId,
        moduleId: mod.id,
      });
      return;
    }
    setLiveGuidedActive(true);
    setZeroShift(mod.id === 'positioner_3582' ? 1.2 : -1.2);
    setSpanScale(0.84);
    setResetTrim(-0.2);
    setSupplyPsi(20);
    activateGuidedStep(0);
  };

  const selectModule = (id: CalibrationModuleId) => {
    setModuleId(id);
    setStepIdx(0);
    setInputPct(0);
    setZeroShift(id === 'positioner_3582' ? 1.2 : -1.2);
    setSpanScale(0.84);
    setResetTrim(-0.2);
    setSupplyPsi(20);
    setSafetyChecks({ bypassOpen: false, blocksClosed: false, floatIsolatedDrained: false });
    setStepFeedback(null);
    setLiveGuidedActive(false);
    setGuidedIdx(0);
  };

  const handleVerifyStep = () => {
    if (currentStep.checkType === 'safety_confirm') {
      if (
        !safetyChecks.bypassOpen ||
        !safetyChecks.blocksClosed ||
        !safetyChecks.floatIsolatedDrained
      ) {
        setStepFeedback({
          ok: false,
          msg:
            mod.id === 'pressure_4150k'
              ? 'يرجى تأكيد عزل الخرج (Open Loop) وتوصيل مصدر الضغط الجاف 0–1000 psi وضبط TUNE على PB=1.5 وReset=0.01.'
              : 'يجب تأكيد فتح الـ Bypass أولاً ثم غلق صمامي العزل وعزل الطوافة وتفريغ النفط من الـ Drain قبل المعايرة.',
        });
        return;
      }
      setCompletedSteps((p) => ({ ...p, [currentStep.id]: true }));
      setStepFeedback({
        ok: true,
        msg:
          mod.id === 'pressure_4150k'
            ? 'تم تجهيز مصدر الضغط 0–1000 psi وعزل الخرج بنجاح. انتقل لنقطة التوازن.'
            : 'تم تأمين العزل والتفريغ بنجاح. انتقل إلى خطوة الضبط التالية.',
      });
      if (stepIdx < mod.steps.length - 1) setStepIdx(stepIdx + 1);
      return;
    }

    if (currentStep.checkType !== 'restore_service' && Math.abs(inputPct - currentStep.targetInputVal) > 4) {
      const targetTxt =
        mod.id === 'pressure_4150k'
          ? `${Math.round((currentStep.targetInputVal / 100) * 1000)} psi`
          : `${currentStep.targetInputVal}%`;
      setStepFeedback({
        ok: false,
        msg: `اضبط إشارة / مستوى الاختبار أولاً إلى ${targetTxt} ثم افحص الخرج.`,
      });
      return;
    }

    if (supplyPsi < 18) {
      setStepFeedback({
        ok: false,
        msg: 'هواء التغذية أقل من 20 psi! افتح منظم الهواء على 20 psi أولاً.',
      });
      return;
    }

    const diff = Math.abs(calOut.outputValue - currentStep.expectedOutputPsiOrPct);
    if (diff > currentStep.tolerance) {
      const hint =
        calOut.outputValue < currentStep.expectedOutputPsiOrPct
          ? 'القراءة أقل من المطلوب — زد من ضبط Zero/Span.'
          : 'القراءة أعلى من المطلوب — خفّض من ضبط Zero/Span.';
      setStepFeedback({
        ok: false,
        msg: `الخرج الحالي ${calOut.outputValue.toFixed(1)} ${calOut.unit} (المطلوب ${currentStep.expectedOutputPsiOrPct} ± ${currentStep.tolerance} ${calOut.unit}). ${hint}`,
      });
      return;
    }

    setCompletedSteps((p) => ({ ...p, [currentStep.id]: true }));
    setStepFeedback({
      ok: true,
      msg: `قراءة ممتازة (${calOut.outputValue.toFixed(1)} ${calOut.unit})! تم اجتياز الخطوة.`,
    });
    if (stepIdx < mod.steps.length - 1) setStepIdx(stepIdx + 1);
  };

  const handleVerifyGuidedStep = () => {
    if (!sim || !onUpdateSim) return;
    const sep = sim.separators[levelCtx.sepKey];
    const kind = currentGuidedStep.kind;

    if (kind === 'float_isolate_drain') {
      if (sep.floatTopValveOpen || sep.floatBottomValveOpen || !sep.floatDrainOpen) {
        setStepFeedback({
          ok: false,
          msg: 'أغلق صمامي العزل العلوي والسفلي للطوافة وافتح صمام الـ Drain أولاً لتفريغ النفط.',
        });
        return;
      }
      if (sep.floatLevel > 2.8) {
        setStepFeedback({
          ok: false,
          msg: `انتظر لحظة حتى يفرغ النفط من الطوافة بالكامل (المستوى الحالي ${sep.floatLevel.toFixed(1)}/60).`,
        });
        return;
      }
    } else if (kind === 'float_restore') {
      if (!sep.floatTopValveOpen || !sep.floatBottomValveOpen || sep.floatDrainOpen) {
        setStepFeedback({
          ok: false,
          msg: 'أغلق الـ Drain وافتح صمامي العزل العلوي والسفلي لإعادة الطوافة للخدمة.',
        });
        return;
      }
    } else if (kind === 'bench_zero' || kind === 'bench_span') {
      const targetPsi = kind === 'bench_zero' ? 3.0 : 15.0;
      const expectedIn = kind === 'bench_zero' ? 0 : 100;
      if (Math.abs(inputPct - expectedIn) > 5) {
        setStepFeedback({
          ok: false,
          msg: `اضبط مستوى الاختبار على ${expectedIn}% أولاً.`,
        });
        return;
      }
      if (supplyPsi < 18) {
        setStepFeedback({ ok: false, msg: 'تأكد أن هواء التغذية 20 psi.' });
        return;
      }
      if (Math.abs(calOut.outputValue - targetPsi) > 0.45) {
        setStepFeedback({
          ok: false,
          msg: `القراءة الحالية ${calOut.outputValue.toFixed(1)} psi — عدّل ${kind === 'bench_zero' ? 'الصفر (Zero)' : 'المدى (Span)'} حتى تصبح ${targetPsi.toFixed(1)} psi.`,
        });
        return;
      }
    } else if (kind === 'pc_mid' || kind === 'pc_zero' || kind === 'pc_span') {
      const expectedIn = kind === 'pc_mid' ? 50 : kind === 'pc_zero' ? 100 : 0;
      const tol = kind === 'pc_mid' ? 0.5 : 1.0;
      if (Math.abs(inputPct - expectedIn) > 5) {
        setStepFeedback({
          ok: false,
          msg: `اضبط مصدر الضغط الجاف على ${Math.round((expectedIn / 100) * 1000)} psi أولاً.`,
        });
        return;
      }
      if (supplyPsi < 18 || Math.abs(calOut.outputValue - 9.0) > tol) {
        setStepFeedback({
          ok: false,
          msg: `الخرج الحالي ${calOut.outputValue.toFixed(1)} psi — يجب ضبط ${kind === 'pc_span' ? 'Span' : 'Nozzle'} ليقرأ ضمن ${kind === 'pc_mid' ? '9.0' : '8–10'} psi.`,
        });
        return;
      }
    } else if (kind === 'pos_zero' || kind === 'pos_span' || kind === 'pos_mid_restore') {
      const targetPct = kind === 'pos_zero' ? 0 : kind === 'pos_span' ? 100 : 50;
      if (Math.abs(inputPct - targetPct) > 5) {
        setStepFeedback({
          ok: false,
          msg: `اضبط إشارة الدخل على ${targetPct}% أولاً.`,
        });
        return;
      }
      if (supplyPsi < 18 || Math.abs(calOut.outputValue - targetPct) > 4.0) {
        setStepFeedback({
          ok: false,
          msg: `مشوار الساق الحالي ${calOut.outputValue.toFixed(1)}% — اضبط ${kind === 'pos_zero' ? 'ZERO' : 'SPAN'} ليطابق ${targetPct}%.`,
        });
        return;
      }
    }

    setCompletedSteps((p) => ({ ...p, [currentGuidedStep.id]: true }));
    if (guidedIdx < guidedSteps.length - 1) {
      setStepFeedback({
        ok: true,
        msg: 'تم تنفيذ الخطوة بنجاح! جاري نقل الكاميرا للخطوة التالية...',
      });
      activateGuidedStep(guidedIdx + 1);
    } else {
      setStepFeedback({
        ok: true,
        msg: 'تمت المعايرة الميدانية الكاملة بنجاح وإعادة الجهاز إلى الخدمة!',
      });
      setLiveGuidedActive(false);
    }
  };

  const inputReadoutLabel =
    mod.id === 'pressure_4150k'
      ? `${Math.round((inputPct / 100) * 1000)} psi (${inputPct}%)`
      : mod.id === 'positioner_3582'
        ? `${(3 + (inputPct / 100) * 12).toFixed(1)} psi (${inputPct}%)`
        : `${inputPct}% (${(3 + (inputPct / 100) * 12).toFixed(1)} psi)`;

  const inputSliderTitle =
    mod.id === 'pressure_4150k'
      ? 'مصدر الضغط الجاف (0–1000 psi)'
      : mod.id === 'positioner_3582'
        ? 'إشارة الدخل (3–15 psi)'
        : 'كمية الگاز (الديزل) في غرفة الطوافة';

  const activeSep = sim?.separators[levelCtx.sepKey];
  const isLevelMod =
    mod.id === 'wet_cal_2502' || mod.id === 'level_2503' || mod.id === 'masoneilan_12813';
  const isControllerModule = mod.id !== 'positioner_3582';
  const manualDoc = CONTROLLER_MANUALS[mod.id];

  return (
    <div className="space-y-3 text-xs">
      {!isControllerModule && contextNoteAr && (
        <div className="rounded-xl border border-sky-800/70 bg-sky-950/50 p-2.5 text-sky-200 leading-relaxed">
          {contextNoteAr}
        </div>
      )}

      {/* Disclaimer (only for non-controller calibration panels) */}
      {!isControllerModule && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-800/60 bg-amber-950/40 p-2.5 text-[11px] text-amber-200">
          <BookOpen className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
          <span>{CALIBRATION_DISCLAIMER_AR}</span>
        </div>
      )}

      {/* Sub-mode switcher (Positioner 3582 only) */}
      {!isControllerModule && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('calibrate')}
            className={`flex-1 rounded-lg py-2 text-xs font-bold cursor-pointer ${
              subTab === 'calibrate'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            خطوات المعايرة والأجهزة
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('faults');
              setLiveGuidedActive(false);
              setInputPct(50);
              setZeroShift(0);
              setSpanScale(1);
              setSupplyPsi(20);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer ${
              subTab === 'faults'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>تشخيص الأعطال</span>
          </button>
        </div>
      )}

      {isControllerModule || subTab === 'calibrate' ? (
        <>
          {singleModuleOnly ? (
            deviceHeaderAr && (
              <div className="rounded-xl border border-amber-500/70 bg-amber-950/50 px-3 py-2 text-right text-xs font-bold text-amber-200">
                معايرة خاصة بـ: {deviceHeaderAr}
              </div>
            )
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              {CALIBRATION_MODULES.map((m) => {
                const active = m.id === moduleId;
                const doneCount = m.steps.filter((s) => completedSteps[s.id]).length;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => selectModule(m.id)}
                    className={`rounded-xl border p-2 text-right transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-500 bg-amber-950/60 text-amber-100'
                        : 'border-stone-700 bg-stone-800/70 text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    <div className="font-bold text-[11px] truncate">
                      {m.id === 'wet_cal_2502'
                        ? 'Fisher 2502 (Test/S2)'
                        : m.id === 'level_2503'
                          ? 'Fisher 2500/2503 (S1)'
                          : m.id === 'masoneilan_12813'
                            ? 'Masoneilan 12813 (S3)'
                            : m.id === 'pressure_4150k'
                              ? 'Fisher 4160/4150K (غاز)'
                              : 'Fisher 3582 Positioner'}
                    </div>
                    <div className="mt-0.5 text-[10px] text-stone-400 font-mono-num">
                      {doneCount}/{m.steps.length} خطوات
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Live 3D Guided Calibration Launcher */}
          {onFocusTarget && sim && onUpdateSim && (
            <div className="rounded-xl border border-emerald-700/70 bg-emerald-950/35 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-emerald-200">
                    المعايرة الميدانية التفاعلية في المحطة
                  </div>
                  <div className="text-[11px] text-stone-300">
                    تنقّل الكاميرا تلقائياً بين الطوافة والمسيطر خطوة بخطوة مع تفاعل حقيقي للصمامات
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {pausedCalibration && onResumeGuidedCalibration && (
                    <button
                      type="button"
                      onClick={onResumeGuidedCalibration}
                      className="flex shrink-0 items-center gap-1 rounded-xl bg-amber-500 px-2.5 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>
                        إكمال المعايرة ({pausedCalibration.stepIdx + 1}/
                        {
                          buildGuidedCalibrationSteps(
                            pausedCalibration.moduleId,
                            pausedCalibration.deviceId,
                          ).length
                        }
                        )
                      </span>
                    </button>
                  )}
                  {!liveGuidedActive ? (
                    <button
                      type="button"
                      onClick={handleStartLiveGuided}
                      className="flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-stone-950 hover:bg-emerald-400 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{pausedCalibration ? 'من جديد' : 'بدء المعايرة'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setLiveGuidedActive(false)}
                      className="flex shrink-0 items-center gap-1 rounded-xl border border-red-700 bg-red-950/70 px-2.5 py-1.5 text-[11px] font-bold text-red-200 hover:bg-red-900 cursor-pointer"
                    >
                      <Square className="h-3 w-3" />
                      <span>إنهاء</span>
                    </button>
                  )}
                </div>
              </div>

              {liveGuidedActive && (
                <div className="space-y-2 rounded-xl border border-emerald-600/60 bg-stone-950/85 p-2.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-bold text-amber-300">{currentGuidedStep.titleAr}</span>
                    <button
                      type="button"
                      onClick={() => onFocusTarget(currentGuidedStep.target3dId)}
                      className="flex items-center gap-1 rounded-lg border border-sky-700 bg-sky-950/70 px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-900 cursor-pointer shrink-0"
                    >
                      <Compass className="h-3 w-3" />
                      <span>{currentGuidedStep.targetLabelAr}</span>
                    </button>
                  </div>

                  <p className="text-stone-200 leading-relaxed">{currentGuidedStep.instructionAr}</p>

                  {/* Guided step dots */}
                  <div className="flex items-center gap-1">
                    {guidedSteps.map((gs, i) => (
                      <button
                        key={gs.id}
                        type="button"
                        onClick={() => activateGuidedStep(i)}
                        className={`h-6 flex-1 rounded-md font-mono-num text-[11px] font-bold cursor-pointer ${
                          i === guidedIdx
                            ? 'bg-emerald-500 text-stone-950'
                            : completedSteps[gs.id]
                              ? 'bg-emerald-900/80 text-emerald-200'
                              : 'bg-stone-800 text-stone-400'
                        }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>

                  {/* Live Float Chamber Telemetry & Field Actions when on Level loop */}
                  {isLevelMod && activeSep && (
                    <div className="space-y-2 rounded-lg border border-stone-800 bg-stone-900/90 p-2">
                      <div className="grid grid-cols-3 gap-1.5 text-center font-mono-num text-[10px]">
                        <div className="rounded bg-stone-950 p-1.5">
                          <div className="text-stone-400">مستوى الطوافة</div>
                          <div className="font-bold text-amber-300">
                            {activeSep.floatLevel.toFixed(1)}/60
                          </div>
                        </div>
                        <div className="rounded bg-stone-950 p-1.5">
                          <div className="text-stone-400">مستوى العازلة</div>
                          <div className="font-bold text-sky-300">
                            {activeSep.level.toFixed(1)}/60
                          </div>
                        </div>
                        <div className="rounded bg-stone-950 p-1.5">
                          <div className="text-stone-400">إشارة/صمام</div>
                          <div className="font-bold text-emerald-300">
                            {activeSep.levelSignalPsi.toFixed(1)} psi
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1 text-[10px]">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSim((p) =>
                              setSeparatorFloatValve(
                                p,
                                levelCtx.sepKey,
                                'top',
                                !p.separators[levelCtx.sepKey].floatTopValveOpen,
                              ),
                            )
                          }
                          className={`rounded-lg border py-1.5 font-bold cursor-pointer ${
                            activeSep.floatTopValveOpen
                              ? 'border-emerald-700 bg-emerald-950/70 text-emerald-200'
                              : 'border-red-700 bg-red-950/70 text-red-200'
                          }`}
                        >
                          علوي: {activeSep.floatTopValveOpen ? 'مفتوح' : 'مغلق'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSim((p) =>
                              setSeparatorFloatValve(
                                p,
                                levelCtx.sepKey,
                                'bottom',
                                !p.separators[levelCtx.sepKey].floatBottomValveOpen,
                              ),
                            )
                          }
                          className={`rounded-lg border py-1.5 font-bold cursor-pointer ${
                            activeSep.floatBottomValveOpen
                              ? 'border-emerald-700 bg-emerald-950/70 text-emerald-200'
                              : 'border-red-700 bg-red-950/70 text-red-200'
                          }`}
                        >
                          سفلي: {activeSep.floatBottomValveOpen ? 'مفتوح' : 'مغلق'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSim((p) =>
                              setSeparatorFloatValve(
                                p,
                                levelCtx.sepKey,
                                'drain',
                                !p.separators[levelCtx.sepKey].floatDrainOpen,
                              ),
                            )
                          }
                          className={`rounded-lg border py-1.5 font-bold cursor-pointer ${
                            activeSep.floatDrainOpen
                              ? 'border-amber-500 bg-amber-950/80 text-amber-200'
                              : 'border-stone-700 bg-stone-800 text-stone-300'
                          }`}
                        >
                          Drain: {activeSep.floatDrainOpen ? 'مفتوح' : 'مغلق'}
                        </button>
                      </div>

                    </div>
                  )}

                  {currentGuidedStep.kind === 'pos_isolate' && sim && onUpdateSim && (
                    <div className="flex gap-1.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSim((p) => {
                            const prefix = cvTargetId.replace('_cv', '_');
                            let next = setManualValveOpening(p, `${prefix}bypass`, 1);
                            next = setManualValveOpening(next, `${prefix}bv1`, 0);
                            next = setManualValveOpening(next, `${prefix}bv2`, 0);
                            return next;
                          })
                        }
                        className="flex-1 rounded-lg bg-amber-500 py-1.5 font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
                      >
                        فتح Bypass وعزل صمام السيطرة في المحطة
                      </button>
                    </div>
                  )}

                  {stepFeedback && (
                    <div
                      className={`rounded-lg border p-2 text-[11px] ${
                        stepFeedback.ok
                          ? 'border-emerald-700/70 bg-emerald-950/60 text-emerald-200'
                          : 'border-red-700/70 bg-red-950/60 text-red-200'
                      }`}
                    >
                      {stepFeedback.msg}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleVerifyGuidedStep}
                    className="w-full min-h-[40px] rounded-xl bg-emerald-500 py-2 font-bold text-stone-950 hover:bg-emerald-400 cursor-pointer"
                  >
                    {guidedIdx < guidedSteps.length - 1
                      ? 'تحقق والانتقال للخطوة التالية'
                      : 'إتمام المعايرة والعودة للخدمة'}
                  </button>
                </div>
              )}
            </div>
          )}

          {isControllerModule ? (
            <div className="space-y-2.5 rounded-xl border border-amber-600/50 bg-stone-950/75 p-3 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-2">
                <div className="font-bold text-amber-300">{manualDoc.readOnlyTitleAr}</div>
                <span className="shrink-0 rounded-md border border-sky-700/70 bg-sky-950/70 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                  للقراءة فقط
                </span>
              </div>
              <p className="text-[11px] text-stone-300 leading-relaxed">{manualDoc.summaryAr}</p>
              <div className="space-y-2">
                {manualDoc.readOnlySections.map((sec, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-stone-800 bg-stone-900/80 p-2.5 space-y-1.5"
                  >
                    <div className="font-bold text-emerald-300 text-[11px]">{sec.headingAr}</div>
                    <ul className="list-disc list-inside space-y-1 text-[11px] text-stone-200 leading-relaxed">
                      {sec.bullets.map((b, bIdx) => (
                        <li key={bIdx}>{b}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              {manualDoc.operatingNotesAr.length > 0 && (
                <div className="rounded-xl border border-amber-800/60 bg-amber-950/30 p-2.5 space-y-1">
                  <div className="font-bold text-amber-300 text-[11px]">ملاحظات مهمة للمشغل</div>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-amber-100/90 leading-relaxed">
                    {manualDoc.operatingNotesAr.map((n, nIdx) => (
                      <li key={nIdx}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Step pills */}
              <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-stone-100">{mod.titleAr}</span>
              <div className="flex items-center gap-1 shrink-0">
                {mod.steps.map((s, idx) => {
                  const passed = completedSteps[s.id];
                  const active = idx === stepIdx;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setStepIdx(idx);
                        setStepFeedback(null);
                      }}
                      className={`h-6 w-6 rounded-md font-mono-num text-[11px] font-bold cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-stone-950'
                          : passed
                            ? 'bg-emerald-800 text-emerald-100'
                            : 'bg-stone-800 text-stone-400'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="mt-1 text-[11px] text-stone-300 leading-relaxed">{mod.summaryAr}</p>
          </div>

          {/* Live Diagram / Cutaway */}
          <CalibrationCutawaySVG
            kind={mod.diagramKind}
            inputPct={inputPct}
            outputValue={calOut.outputValue}
            outputAirPsi={calOut.outputAirPsi}
            unit={calOut.unit}
            bellowsDeflect={calOut.bellowsDeflect}
            beamTiltDeg={calOut.beamTiltDeg}
            flapperGap={calOut.flapperGap}
            stemPct={calOut.stemPct}
            supplyPsi={supplyPsi}
            fault="none"
          />

          {/* Sliders */}
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 space-y-2">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-stone-300">{inputSliderTitle}</span>
                <span className="font-mono-num font-bold text-amber-300">
                  {inputReadoutLabel}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={inputPct}
                onChange={(e) => setInputPct(Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
              <div className="mt-1 flex items-center justify-between gap-1.5">
                <div className="flex gap-1">
                  {[0, 50, 100].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setInputPct(v)}
                      className="rounded border border-stone-700 bg-stone-800 px-2 py-1 font-mono-num text-[11px] text-stone-200 hover:bg-stone-700 cursor-pointer"
                    >
                      {mod.id === 'pressure_4150k' ? `${v * 10} psi` : `${v}%`}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setSupplyPsi((p) => (p >= 18 ? 0 : 20))}
                  className={`rounded border px-2 py-1 font-mono-num text-[11px] cursor-pointer ${
                    supplyPsi >= 18
                      ? 'border-sky-700 bg-sky-950/70 text-sky-200'
                      : 'border-red-700 bg-red-950/70 text-red-200'
                  }`}
                >
                  هواء التغذية: {supplyPsi} psi
                </button>
              </div>
            </div>

            {mod.id === 'pressure_4150k' && (
              <div className="rounded-lg border border-stone-800 bg-stone-900/90 p-2 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-200">عتلة السيت بوينت (Set Point)</span>
                  <span className="font-mono-num font-bold text-amber-300">
                    {Math.round((setpointPct / 100) * 1000)} psi
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={setpointPct}
                  onChange={(e) => setSetpointPct(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setInputPct(0);
                      setSetpointPct(100);
                    }}
                    className={`rounded-lg border py-1 font-bold cursor-pointer ${
                      inputPct <= 5 && setpointPct >= 95
                        ? 'border-sky-500 bg-sky-950/70 text-sky-200'
                        : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                    }`}
                  >
                    ضغط 0 / SP 1000
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInputPct(100);
                      setSetpointPct(0);
                    }}
                    className={`rounded-lg border py-1 font-bold cursor-pointer ${
                      inputPct >= 95 && setpointPct <= 5
                        ? 'border-emerald-500 bg-emerald-950/70 text-emerald-200'
                        : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                    }`}
                  >
                    ضغط 1000 / SP 0
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className={inputPct >= 95 ? 'opacity-45' : ''}>
                <div className="flex justify-between mb-1">
                  <span className="text-stone-400 truncate">
                    {mod.id === 'pressure_4150k'
                      ? 'Zero (Nozzle)'
                      : mod.id === 'masoneilan_12813'
                        ? 'Zero (#12)'
                        : 'الصفر (Zero)'}
                  </span>
                  <span className="font-mono-num text-sky-300">{zeroShift.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={-3.5}
                  max={3.5}
                  step={0.05}
                  disabled={inputPct >= 95}
                  value={zeroShift}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setZeroShift(v);
                    syncLivePositioner(v, spanScale, resetTrim);
                  }}
                  className="w-full accent-sky-400 cursor-pointer disabled:cursor-not-allowed"
                />
              </div>

              <div className={inputPct <= 5 ? 'opacity-45' : ''}>
                <div className="flex justify-between mb-1">
                  <span className="text-stone-400 truncate">
                    {mod.id === 'pressure_4150k'
                      ? 'Span (#5)'
                      : mod.id === 'wet_cal_2502'
                        ? 'Span (#2)'
                        : 'المدى (Span)'}
                  </span>
                  <span className="font-mono-num text-emerald-300">{spanScale.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.65}
                  max={1.35}
                  step={0.01}
                  disabled={inputPct <= 5}
                  value={spanScale}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setSpanScale(v);
                    syncLivePositioner(zeroShift, v, resetTrim);
                  }}
                  className="w-full accent-emerald-400 cursor-pointer disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-stone-400 truncate">الريسيت (Reset)</span>
                  <span className="font-mono-num text-amber-300">{resetTrim.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={-1.5}
                  max={1.5}
                  step={0.05}
                  value={resetTrim}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setResetTrim(v);
                    syncLivePositioner(zeroShift, spanScale, v);
                  }}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            </div>

            {mod.id === 'positioner_3582' && sim && onUpdateSim && (
              <div className="flex items-center justify-between rounded-lg border border-emerald-800/60 bg-emerald-950/30 px-2 py-1 text-[10px] text-emerald-200">
                <span>يؤثر تغيير قيم البوزشنر مباشرة على فتحة الصمام في المحطة</span>
                <button
                  type="button"
                  onClick={() => {
                    setZeroShift(0);
                    setSpanScale(1);
                    setResetTrim(0);
                    syncLivePositioner(0, 1, 0);
                  }}
                  className="rounded border border-stone-700 bg-stone-800 px-1.5 py-0.5 font-bold text-stone-200 hover:bg-stone-700 cursor-pointer shrink-0"
                >
                  تصفير (0 / 1.0)
                </button>
              </div>
            )}
          </div>

          {/* Active Manual Step Card */}
          <div className="rounded-xl border border-stone-700/80 bg-stone-950/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-400">{currentStep.titleAr}</span>
              {completedSteps[currentStep.id] && (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              )}
            </div>
            <p className="text-stone-200 leading-relaxed">{currentStep.instructionAr}</p>

            {currentStep.safetyNoteAr && (
              <div className="flex items-start gap-2 rounded-lg border border-red-800/70 bg-red-950/40 p-2 text-[11px] text-red-200">
                <ShieldAlert className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                <span>{currentStep.safetyNoteAr}</span>
              </div>
            )}

            {currentStep.checkType === 'safety_confirm' ? (
              <div className="space-y-1.5 rounded-lg border border-stone-800 bg-stone-900 p-2.5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={safetyChecks.bypassOpen}
                    onChange={(e) =>
                      setSafetyChecks((s) => ({ ...s, bypassOpen: e.target.checked }))
                    }
                    className="accent-amber-500"
                  />
                  <span>
                    {mod.id === 'pressure_4150k'
                      ? 'فصل الخرج عن الصمام (Open Loop) وتوجيهه إلى الـ Gauge فقط'
                      : 'فتح الـ Bypass اليدوي لتأمين جريان العازلة'}
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={safetyChecks.blocksClosed}
                    onChange={(e) =>
                      setSafetyChecks((s) => ({ ...s, blocksClosed: e.target.checked }))
                    }
                    className="accent-amber-500"
                  />
                  <span>
                    {mod.id === 'pressure_4150k'
                      ? 'توصيل مصدر الضغط الجاف 0–1000 psi وضبط Supply على 20 psi'
                      : 'إغلاق صمامي العزل قبل وبعد صمام السيطرة'}
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={safetyChecks.floatIsolatedDrained}
                    onChange={(e) =>
                      setSafetyChecks((s) => ({
                        ...s,
                        floatIsolatedDrained: e.target.checked,
                      }))
                    }
                    className="accent-amber-500"
                  />
                  <span>
                    {mod.id === 'pressure_4150k'
                      ? 'تهيئة المعاملات الأولية: Proportional Band = 1.5 و Reset = 0.01'
                      : mod.id === 'positioner_3582'
                        ? 'فحص هواء 20 psi وثبات ذراع الـ Cam والـ Feedback'
                        : 'عزل الطوافة وتفريغ النفط عبر الـ Drain تمهيداً للمعايرة بالگاز'}
                  </span>
                </label>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-stone-800 bg-stone-900 p-2">
                <div>
                  <div className="text-[11px] text-stone-400">الهدف المطلوب</div>
                  <div className="font-mono-num font-bold text-emerald-300">
                    {currentStep.expectedOutputPsiOrPct} {currentStep.expectedUnit}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-stone-400">القراءة الحالية</div>
                  <div className="font-mono-num font-bold text-amber-300">
                    {mod.id === 'positioner_3582'
                      ? `${calOut.outputValue.toFixed(0)}% (${calOut.outputAirPsi.toFixed(1)} psi)`
                      : `${calOut.outputValue.toFixed(1)} ${calOut.unit}`}
                  </div>
                </div>
              </div>
            )}

            {!liveGuidedActive && stepFeedback && (
              <div
                className={`rounded-lg border p-2 text-[11px] ${
                  stepFeedback.ok
                    ? 'border-emerald-700/70 bg-emerald-950/60 text-emerald-200'
                    : 'border-red-700/70 bg-red-950/60 text-red-200'
                }`}
              >
                {stepFeedback.msg}
              </div>
            )}

            <button
              type="button"
              onClick={handleVerifyStep}
              className="w-full min-h-[44px] rounded-xl bg-amber-500 py-2 font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
            >
              فحص وتثبيت الخطوة
            </button>
          </div>
            </>
          )}
        </>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-1.5">
            {visibleFaults.map((f, idx) => {
              const active = idx === activeFaultIdx;
              const answered = faultScoreMap[f.id];
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveFaultIdx(idx)}
                  className={`rounded-xl border p-2 text-right cursor-pointer ${
                    active
                      ? 'border-amber-500 bg-amber-950/60 text-amber-100'
                      : answered === true
                        ? 'border-emerald-700/70 bg-emerald-950/40 text-emerald-200'
                        : 'border-stone-700 bg-stone-800/70 text-stone-300'
                  }`}
                >
                  <div className="font-bold">عطل #{idx + 1}</div>
                  <div className="text-[10px] text-stone-400 truncate">
                    {answered === true ? 'تم الحل ✓' : answered === false ? 'أعد المحاولة' : f.titleAr}
                  </div>
                </button>
              );
            })}
          </div>

          <CalibrationCutawaySVG
            kind={activeFaultSpec.affectedDevice === 'positioner_3582' ? 'fisher_3582' : 'wet_cal'}
            inputPct={inputPct}
            outputValue={calOut.outputValue}
            unit={calOut.unit}
            bellowsDeflect={calOut.bellowsDeflect}
            beamTiltDeg={calOut.beamTiltDeg}
            flapperGap={calOut.flapperGap}
            stemPct={calOut.stemPct}
            supplyPsi={activeFaultSpec.id === 'no_supply_air' ? 0 : 20}
            fault={simFault}
          />

          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2">
            <div className="flex justify-between mb-1">
              <span className="text-stone-300">غيّر إشارة الاختبار للملاحظة:</span>
              <span className="font-mono-num text-amber-300">{inputPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={inputPct}
              onChange={(e) => setInputPct(Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          <div className="rounded-xl border border-stone-700/80 bg-stone-950/60 p-3 space-y-2">
            <div className="flex items-start gap-2 font-bold text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
              <span>{activeFaultSpec.titleAr}</span>
            </div>
            <p className="text-stone-300 leading-relaxed">{activeFaultSpec.symptomAr}</p>
            <div className="space-y-1.5">
              {activeFaultSpec.options.map((opt) => {
                const chosen = selectedQuizAnswer[activeFaultSpec.id] === opt.id;
                const isCorrect = opt.id === activeFaultSpec.correctOptionId;
                const showResult = selectedQuizAnswer[activeFaultSpec.id] !== undefined;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSelectedQuizAnswer((p) => ({ ...p, [activeFaultSpec.id]: opt.id }));
                      setFaultScoreMap((p) => ({ ...p, [activeFaultSpec.id]: isCorrect }));
                    }}
                    className={`w-full rounded-lg border px-3 py-2 text-right transition-colors cursor-pointer ${
                      showResult && chosen
                        ? isCorrect
                          ? 'border-emerald-500 bg-emerald-950/70 text-emerald-100'
                          : 'border-red-500 bg-red-950/70 text-red-100'
                        : 'border-stone-700 bg-stone-900 text-stone-200 hover:bg-stone-800'
                    }`}
                  >
                    {opt.labelAr}
                  </button>
                );
              })}
            </div>
            {selectedQuizAnswer[activeFaultSpec.id] && (
              <div
                className={`rounded-lg border p-2.5 leading-relaxed ${
                  faultScoreMap[activeFaultSpec.id]
                    ? 'border-emerald-700/70 bg-emerald-950/50 text-emerald-200'
                    : 'border-amber-700/70 bg-amber-950/50 text-amber-200'
                }`}
              >
                {activeFaultSpec.explanationAr}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
