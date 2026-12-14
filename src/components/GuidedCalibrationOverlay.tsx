import React from 'react';
import { Check, Compass, Pause, X } from 'lucide-react';
import { computeCalibrationOutput } from '../data/calibrationModules';
import {
  buildGuidedCalibrationSteps,
  GuidedCalibrationSession,
  resolveBypassTrainContext,
  resolveLevelContext,
  verifyGuidedStep,
} from '../data/guidedCalibrationSteps';
import { SimulationState } from '../scene/types';
import {
  applyCalibrationToController,
  fillSeparatorFloatWithGasoil,
  setManualValveOpening,
  setSeparatorFloatValve,
} from '../simulation/stationSimulation';

interface GuidedCalibrationOverlayProps {
  overlayRef: React.RefObject<HTMLDivElement | null>;
  session: GuidedCalibrationSession;
  sim: SimulationState;
  onChangeSession: React.Dispatch<React.SetStateAction<GuidedCalibrationSession | null>>;
  onUpdateSim: (updater: (prev: SimulationState) => SimulationState) => void;
  onFocusTarget: (targetId: string) => void;
  onComplete: () => void;
  onPause: () => void;
  onCancel: () => void;
}

export const GuidedCalibrationOverlay: React.FC<GuidedCalibrationOverlayProps> = ({
  overlayRef,
  session,
  sim,
  onChangeSession,
  onUpdateSim,
  onFocusTarget,
  onComplete,
  onPause,
  onCancel,
}) => {
  const steps = buildGuidedCalibrationSteps(session.moduleId, session.deviceId);
  const step = steps[session.stepIdx] ?? steps[0];
  const levelCtx = resolveLevelContext(session.deviceId);
  const trainCtx = resolveBypassTrainContext(session.deviceId, session.moduleId);
  const activeSep = sim.separators[levelCtx.sepKey];
  const bypassVal = sim.manualValves[trainCtx.bypassId] ?? 0;
  const bv1Val = sim.manualValves[trainCtx.bv1Id] ?? 1;
  const bv2Val = sim.manualValves[trainCtx.bv2Id] ?? 1;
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

  const zeroPreview = computeCalibrationOutput({
    moduleId: session.moduleId,
    inputPct: session.moduleId === 'pressure_4150k' ? 100 : 0,
    zeroShift: session.zeroShift,
    spanScale: session.spanScale,
    resetTrim,
    supplyPsi: session.supplyPsi,
    fault: 'none',
  });

  const spanPreview = computeCalibrationOutput({
    moduleId: session.moduleId,
    inputPct: session.moduleId === 'pressure_4150k' ? 0 : 100,
    zeroShift: session.zeroShift,
    spanScale: session.spanScale,
    resetTrim,
    supplyPsi: session.supplyPsi,
    fault: 'none',
  });

  const patchSession = (patch: Partial<GuidedCalibrationSession>) => {
    onChangeSession((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const handleNext = () => {
    const res = verifyGuidedStep(session, step, sim);
    if (!res.ok) {
      patchSession({ feedback: { ok: false, msg: res.msg ?? 'تحقق من القيم المطلوبة.' } });
      return;
    }

    if (session.stepIdx < steps.length - 1) {
      const nextIdx = session.stepIdx + 1;
      const nextStep = steps[nextIdx];
      onChangeSession((prev) =>
        prev
          ? {
              ...prev,
              stepIdx: nextIdx,
              inputPct:
                typeof nextStep.suggestedInputPct === 'number'
                  ? nextStep.suggestedInputPct
                  : prev.inputPct,
              feedback: null,
            }
          : prev,
      );
      onFocusTarget(nextStep.target3dId);
    } else {
      // Save tuned Zero/Span/Reset onto the live controller loop & reset integral windup
      const residualZero =
        session.moduleId === 'positioner_3582'
          ? (zeroPreview.outputValue / 100) * 1.2
          : zeroPreview.outputValue - (session.moduleId === 'pressure_4150k' ? 9.0 : 3.0);
      onUpdateSim((prev) =>
        applyCalibrationToController(prev, trainCtx.cvId, {
          zeroShift: residualZero,
          spanScale: session.spanScale,
          resetTrim,
        }),
      );
      onComplete();
    }
  };

  const isBypassOpenStep = step.kind === 'open_bypass' || step.kind === 'pos_isolate';
  const isFloatStep =
    step.kind === 'float_isolate_drain' ||
    step.kind === 'float_fill_gasoil' ||
    step.kind === 'float_restore';
  const isRestoreBypassStep =
    step.kind === 'float_restore' || step.kind === 'pc_restore' || step.kind === 'pos_mid_restore';

  const isUnifiedTuningStep =
    step.kind === 'bench_zero' ||
    step.kind === 'bench_span' ||
    step.kind === 'pc_mid' ||
    step.kind === 'pc_zero' ||
    step.kind === 'pc_span' ||
    step.kind === 'pos_zero' ||
    step.kind === 'pos_span' ||
    step.kind === 'pos_mid_restore';

  const isLevelMod =
    session.moduleId === 'wet_cal_2502' ||
    session.moduleId === 'level_2503' ||
    session.moduleId === 'masoneilan_12813';

  const liveCvPct =
    trainCtx.cvId === 'pumps_gas_cv'
      ? Math.round(sim.pumpsGasCvOpening * 100)
      : trainCtx.cvId.includes('_gas_')
        ? Math.round(activeSep.gasCvOpening * 100)
        : Math.round(activeSep.oilCvOpening * 100);

  return (
    <div
      ref={overlayRef}
      style={{ top: 0, left: 0 }}
      className="pointer-events-auto fixed z-30 w-[278px] rounded-2xl border border-emerald-400/85 bg-stone-950/96 p-2.5 text-xs shadow-2xl"
      aria-label="خطوة المعايرة الحالية"
    >
      {/* Pointer arrow synced by StationScene */}
      <div
        data-anchor-arrow="true"
        className="pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2 h-3.5 w-3.5 rotate-45 border-b border-r border-emerald-400/85 bg-stone-950"
      />

      {/* Compact Header */}
      <div className="flex items-center justify-between gap-1.5 border-b border-stone-800 pb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="shrink-0 rounded-md bg-emerald-500 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-stone-950">
            {session.stepIdx + 1}/{steps.length}
          </span>
          <span className="font-bold text-amber-300 truncate">{step.titleAr}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onFocusTarget(step.target3dId)}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-sky-700/80 bg-sky-950/70 text-sky-300 hover:bg-sky-900 cursor-pointer"
            title={`توجيه الكاميرا نحو ${step.targetLabelAr}`}
            aria-label="تركيز الكاميرا"
          >
            <Compass className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onPause}
            className="flex h-6 items-center gap-0.5 rounded-md border border-amber-700/80 bg-amber-950/70 px-1.5 text-[10px] font-bold text-amber-200 hover:bg-amber-900 cursor-pointer"
            title="إيقاف مؤقت مع حفظ الخطوة والذهاب لعمل آخر"
          >
            <Pause className="h-3 w-3" />
            <span>تأجيل</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-6 w-6 items-center justify-center rounded-md text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            title="إلغاء المعايرة"
            aria-label="إلغاء المعايرة"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Concise Next Command */}
      <p className="mt-1.5 text-[11px] leading-relaxed text-stone-100">{step.commandAr}</p>

      {/* Step 1: Bypass Valve Action */}
      {isBypassOpenStep && (
        <div className="mt-2 space-y-1.5 rounded-xl border border-stone-800 bg-stone-900/90 p-2">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-stone-300">{trainCtx.bypassLabelAr}</span>
            <span className="font-mono-num font-bold text-amber-300">
              {Math.round(bypassVal * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(bypassVal * 100)}
            onChange={(e) =>
              onUpdateSim((p) =>
                setManualValveOpening(p, trainCtx.bypassId, Number(e.target.value) / 100),
              )
            }
            className="w-full accent-amber-500 cursor-pointer"
          />
          <button
            type="button"
            onClick={() =>
              onUpdateSim((p) => {
                let next = setManualValveOpening(
                  p,
                  trainCtx.bypassId,
                  Math.max(trainCtx.defaultBypassOpen, bypassVal),
                );
                if (step.kind === 'pos_isolate') {
                  next = setManualValveOpening(next, trainCtx.bv1Id, 0);
                  next = setManualValveOpening(next, trainCtx.bv2Id, 0);
                }
                return next;
              })
            }
            className="w-full rounded-lg bg-amber-500 py-1 text-[10px] font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
          >
            {step.kind === 'pos_isolate'
              ? 'فتح Bypass وعزل صمام السيطرة'
              : `فتح Bypass (${Math.round(trainCtx.defaultBypassOpen * 100)}%)`}
          </button>
        </div>
      )}

      {/* Float Chamber Actions */}
      {isFloatStep && activeSep && (
        <div className="mt-2 space-y-1.5 rounded-xl border border-stone-800 bg-stone-900/90 p-2">
          <div className="flex items-center justify-between font-mono-num text-[10px]">
            <span className="text-stone-400">طوافة: {activeSep.floatLevel.toFixed(1)}/60</span>
            <span className="text-sky-300">عازلة: {activeSep.level.toFixed(1)}/60</span>
            <span className="text-emerald-300">صمام: {liveCvPct}%</span>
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
              className={`rounded-md border py-1 font-bold cursor-pointer ${
                activeSep.floatTopValveOpen
                  ? 'border-emerald-700 bg-emerald-950/70 text-emerald-200'
                  : 'border-red-700 bg-red-950/70 text-red-200'
              }`}
            >
              علوي: {activeSep.floatTopValveOpen ? 'فتح' : 'غلق'}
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
              className={`rounded-md border py-1 font-bold cursor-pointer ${
                activeSep.floatBottomValveOpen
                  ? 'border-emerald-700 bg-emerald-950/70 text-emerald-200'
                  : 'border-red-700 bg-red-950/70 text-red-200'
              }`}
            >
              سفلي: {activeSep.floatBottomValveOpen ? 'فتح' : 'غلق'}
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
              className={`rounded-md border py-1 font-bold cursor-pointer ${
                activeSep.floatDrainOpen
                  ? 'border-amber-500 bg-amber-950/80 text-amber-200'
                  : 'border-stone-700 bg-stone-800 text-stone-300'
              }`}
            >
              Drain: {activeSep.floatDrainOpen ? 'فتح' : 'غلق'}
            </button>
          </div>
          {step.kind === 'float_fill_gasoil' && (
            <button
              type="button"
              onClick={() =>
                onUpdateSim((p) => {
                  const closed = setSeparatorFloatValve(p, levelCtx.sepKey, 'drain', false);
                  return fillSeparatorFloatWithGasoil(closed, levelCtx.sepKey, 60);
                })
              }
              className="w-full rounded-lg bg-amber-500 py-1 text-[10px] font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
            >
              غلق Drain وتعبئة الطوافة 100% گـاز
            </button>
          )}
        </div>
      )}

      {/* Restore Isolation + Close Bypass */}
      {isRestoreBypassStep && (
        <div className="mt-1.5 space-y-1">
          {(bypassVal > 0.05 || bv1Val < 0.9 || bv2Val < 0.9) && (
            <button
              type="button"
              onClick={() =>
                onUpdateSim((p) => {
                  let next = setManualValveOpening(p, trainCtx.bv1Id, 1);
                  next = setManualValveOpening(next, trainCtx.bv2Id, 1);
                  next = setManualValveOpening(next, trainCtx.bypassId, 0);
                  if (isLevelMod) {
                    next = setSeparatorFloatValve(next, levelCtx.sepKey, 'drain', false);
                    next = setSeparatorFloatValve(next, levelCtx.sepKey, 'top', true);
                    next = setSeparatorFloatValve(next, levelCtx.sepKey, 'bottom', true);
                  }
                  return next;
                })
              }
              className="w-full rounded-lg bg-sky-500 py-1 text-[10px] font-bold text-stone-950 hover:bg-sky-400 cursor-pointer"
            >
              {isLevelMod
                ? 'فتح الطوافة + BV1/BV2 وإغلاق Bypass'
                : 'فتح صمامي العزل وإغلاق Bypass'}
            </button>
          )}
          <div className="flex items-center justify-between rounded-lg border border-stone-800 bg-stone-900/90 px-2 py-1 font-mono-num text-[10px]">
            <span className="text-stone-400">تفاعل الصمام الآن:</span>
            <span className="font-bold text-emerald-300">{liveCvPct}%</span>
          </div>
        </div>
      )}

      {step.kind === 'pc_setup' && (
        <div className="mt-2 flex items-center justify-between rounded-lg border border-stone-800 bg-stone-900/90 px-2 py-1.5 text-[10px]">
          <span className="text-stone-300">هواء التغذية (Supply):</span>
          <button
            type="button"
            onClick={() =>
              patchSession({ supplyPsi: session.supplyPsi >= 18 ? 0 : 20, feedback: null })
            }
            className={`rounded-md px-2 py-0.5 font-mono-num font-bold cursor-pointer ${
              session.supplyPsi >= 18 ? 'bg-sky-600 text-stone-950' : 'bg-red-700 text-stone-100'
            }`}
          >
            {session.supplyPsi} psi
          </button>
        </div>
      )}

      {/* Unified Tuning Window: Test Input + Zero + Span + Reset Together */}
      {isUnifiedTuningStep && (
        <div className="mt-2 space-y-1.5 rounded-xl border border-stone-800 bg-stone-900/90 p-2">
          {/* Quick Test Input Toggle + Live Readout */}
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              {[0, 50, 100].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => patchSession({ inputPct: v, feedback: null })}
                  className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold cursor-pointer ${
                    Math.abs(session.inputPct - v) < 3
                      ? 'bg-amber-500 text-stone-950'
                      : 'border border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {session.moduleId === 'pressure_4150k' ? `${v * 10}` : `${v}%`}
                </button>
              ))}
            </div>
            <span className="font-mono-num text-[11px] font-bold text-amber-300">
              {calOut.outputValue.toFixed(1)} {calOut.unit}
            </span>
          </div>

          {/* Live Zero & Span endpoints visible simultaneously */}
          <div className="flex items-center justify-between rounded-md bg-stone-950/90 px-1.5 py-1 font-mono-num text-[10px]">
            <span className="text-sky-300">
              Zero: {zeroPreview.outputValue.toFixed(1)} {zeroPreview.unit}
            </span>
            <span className="text-emerald-300">
              Span: {spanPreview.outputValue.toFixed(1)} {spanPreview.unit}
            </span>
          </div>

          {/* Zero Slider */}
          <div>
            <div className="flex justify-between text-[10px] text-sky-300">
              <span>
                {session.moduleId === 'pressure_4150k'
                  ? 'Zero (Nozzle #8)'
                  : session.moduleId === 'masoneilan_12813'
                    ? 'Zero (Micrometer #12)'
                    : 'الصفر (Zero)'}
              </span>
              <span className="font-mono-num">{session.zeroShift.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={-3.5}
              max={3.5}
              step={0.05}
              value={session.zeroShift}
              onChange={(e) =>
                patchSession({ zeroShift: Number(e.target.value), feedback: null })
              }
              className="w-full accent-sky-400 cursor-pointer"
            />
          </div>

          {/* Span Slider */}
          <div>
            <div className="flex justify-between text-[10px] text-emerald-300">
              <span>
                {session.moduleId === 'pressure_4150k'
                  ? 'Span (Adjuster #5)'
                  : session.moduleId === 'level_2503'
                    ? 'Span (Level Arm #2)'
                    : 'المدى (Span)'}
              </span>
              <span className="font-mono-num">{session.spanScale.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.65}
              max={1.35}
              step={0.01}
              value={session.spanScale}
              onChange={(e) =>
                patchSession({ spanScale: Number(e.target.value), feedback: null })
              }
              className="w-full accent-emerald-400 cursor-pointer"
            />
          </div>

          {/* Reset Trim Slider (eliminates remaining small offset) */}
          <div>
            <div className="flex justify-between text-[10px] text-amber-300">
              <span>الريسيت (إزالة الأوفسيت)</span>
              <span className="font-mono-num">{resetTrim.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={-1.5}
              max={1.5}
              step={0.05}
              value={resetTrim}
              onChange={(e) =>
                patchSession({ resetTrim: Number(e.target.value), feedback: null })
              }
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>
        </div>
      )}

      {session.feedback && (
        <div
          className={`mt-1.5 rounded-lg border px-2 py-1 text-[10px] ${
            session.feedback.ok
              ? 'border-emerald-700 bg-emerald-950/70 text-emerald-200'
              : 'border-red-700 bg-red-950/70 text-red-200'
          }`}
        >
          {session.feedback.msg}
        </div>
      )}

      <button
        type="button"
        onClick={handleNext}
        className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl bg-emerald-500 py-1.5 text-[11px] font-bold text-stone-950 hover:bg-emerald-400 cursor-pointer"
      >
        <Check className="h-3.5 w-3.5" />
        <span>
          {session.stepIdx < steps.length - 1 ? 'تحقق ← الخطوة التالية' : 'إتمام المعايرة'}
        </span>
      </button>
    </div>
  );
};
