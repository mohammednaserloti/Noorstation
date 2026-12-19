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
  applyPositionerTuning,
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
  const setpointPct = session.setpointPct ?? 100;

  const isPressure = session.moduleId === 'pressure_4150k';
  const isPositioner = session.moduleId === 'positioner_3582';
  const isLevelMod =
    session.moduleId === 'wet_cal_2502' ||
    session.moduleId === 'level_2503' ||
    session.moduleId === 'masoneilan_12813';

  const calOut = computeCalibrationOutput({
    moduleId: session.moduleId,
    inputPct: session.inputPct,
    setpointPct: isPressure ? setpointPct : undefined,
    zeroShift: session.zeroShift,
    spanScale: session.spanScale,
    resetTrim,
    supplyPsi: session.supplyPsi,
    fault: 'none',
  });

  const zeroPreview = computeCalibrationOutput({
    moduleId: session.moduleId,
    inputPct: 0,
    setpointPct: isPressure ? 100 : undefined,
    zeroShift: session.zeroShift,
    spanScale: session.spanScale,
    resetTrim,
    supplyPsi: session.supplyPsi,
    fault: 'none',
  });

  const spanPreview = computeCalibrationOutput({
    moduleId: session.moduleId,
    inputPct: 100,
    setpointPct: isPressure ? 0 : undefined,
    zeroShift: session.zeroShift,
    spanScale: session.spanScale,
    resetTrim,
    supplyPsi: session.supplyPsi,
    fault: 'none',
  });

  const patchSession = (patch: Partial<GuidedCalibrationSession>) => {
    onChangeSession((prev) => (prev ? { ...prev, ...patch } : prev));
    if (
      isPositioner &&
      (patch.zeroShift !== undefined ||
        patch.spanScale !== undefined ||
        patch.resetTrim !== undefined)
    ) {
      const nextZero = patch.zeroShift ?? session.zeroShift;
      const nextSpan = patch.spanScale ?? session.spanScale;
      const nextReset = patch.resetTrim ?? resetTrim;
      onUpdateSim((p) =>
        applyPositionerTuning(p, trainCtx.cvId, {
          zeroShift: nextZero,
          spanScale: nextSpan,
          resetTrim: nextReset,
        }),
      );
    }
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
              setpointPct:
                typeof nextStep.suggestedSetpointPct === 'number'
                  ? nextStep.suggestedSetpointPct
                  : prev.setpointPct,
              feedback: null,
            }
          : prev,
      );
      onFocusTarget(nextStep.target3dId);
    } else {
      if (isPositioner) {
        onUpdateSim((prev) =>
          applyPositionerTuning(prev, trainCtx.cvId, {
            zeroShift: session.zeroShift,
            spanScale: session.spanScale,
            resetTrim,
          }),
        );
      } else {
        const residualZero = zeroPreview.outputValue - (isPressure ? 9.0 : 3.0);
        onUpdateSim((prev) =>
          applyCalibrationToController(prev, trainCtx.cvId, {
            zeroShift: residualZero,
            spanScale: session.spanScale,
            resetTrim,
          }),
        );
      }
      onComplete();
    }
  };

  const isBypassOpenStep = step.kind === 'open_bypass';
  const isCloseBv1Step = step.kind === 'close_upstream_bv';
  const isFloatStep = step.kind === 'float_isolate_drain' || step.kind === 'float_restore';
  const isRestoreBypassStep =
    step.kind === 'float_restore' || step.kind === 'pc_restore' || step.kind === 'pos_mid_restore';

  const isUnifiedTuningStep =
    step.kind === 'bench_zero' ||
    step.kind === 'bench_span' ||
    step.kind === 'pc_zero' ||
    step.kind === 'pc_span' ||
    step.kind === 'pc_converge' ||
    step.kind === 'pos_zero' ||
    step.kind === 'pos_span' ||
    step.kind === 'pos_mid_restore';

  // Lock Span at 0% (0 psi) and lock Zero at 100% (1000 psi) while keeping all sliders visible
  const spanLocked = session.inputPct <= 5;
  const zeroLocked = session.inputPct >= 95;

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
      className="pointer-events-auto fixed z-30 w-[288px] rounded-2xl border border-emerald-400/85 bg-stone-950/96 p-2.5 text-xs shadow-2xl"
      aria-label="خطوة المعايرة الحالية"
    >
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
              onUpdateSim((p) =>
                setManualValveOpening(
                  p,
                  trainCtx.bypassId,
                  Math.max(trainCtx.defaultBypassOpen, bypassVal),
                ),
              )
            }
            className="w-full rounded-lg bg-amber-500 py-1 text-[10px] font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
          >
            فتح Bypass ({Math.round(trainCtx.defaultBypassOpen * 100)}%)
          </button>
        </div>
      )}

      {/* Step 2: Close Upstream Manual Block Valve (BV1) before Pneumatic CV */}
      {isCloseBv1Step && (
        <div className="mt-2 space-y-1.5 rounded-xl border border-stone-800 bg-stone-900/90 p-2">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-stone-300">صمام يدوي قبل الهوائي (BV1)</span>
            <span
              className={`font-mono-num font-bold ${
                bv1Val <= 0.1 ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {bv1Val <= 0.1 ? 'مغلق (0%)' : `${Math.round(bv1Val * 100)}%`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(bv1Val * 100)}
            onChange={(e) =>
              onUpdateSim((p) =>
                setManualValveOpening(p, trainCtx.bv1Id, Number(e.target.value) / 100),
              )
            }
            className="w-full accent-red-500 cursor-pointer"
          />
          <button
            type="button"
            onClick={() =>
              onUpdateSim((p) => {
                let next = setManualValveOpening(p, trainCtx.bv1Id, 0);
                if (isPositioner) {
                  next = setManualValveOpening(next, trainCtx.bv2Id, 0);
                }
                return next;
              })
            }
            className="w-full rounded-lg bg-red-600 py-1 text-[10px] font-bold text-stone-50 hover:bg-red-500 cursor-pointer"
          >
            {isPositioner ? 'غلق صمامي العزل (BV1 و BV2)' : 'غلق الصمام اليدوي قبل الهوائي (0%)'}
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
                : 'فتح الصمام اليدوي (BV1/BV2) وإغلاق Bypass'}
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

      {/* Unified Tuning Window: Test Input (+ Setpoint Lever for Gas PC) + Zero + Span + Reset Together */}
      {isUnifiedTuningStep && (
        <div className="mt-2 space-y-1.5 rounded-xl border border-stone-800 bg-stone-900/90 p-2">
          {/* Quick Test Input Toggle + Live Readout */}
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              {[0, 50, 100].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    patchSession({ inputPct: v, feedback: null });
                    if (isLevelMod && activeSep && !activeSep.floatTopValveOpen && !activeSep.floatBottomValveOpen) {
                      onUpdateSim((p) => {
                        const closed = setSeparatorFloatValve(p, levelCtx.sepKey, 'drain', false);
                        return fillSeparatorFloatWithGasoil(closed, levelCtx.sepKey, (v / 100) * 60);
                      });
                    }
                  }}
                  className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold cursor-pointer ${
                    Math.abs(session.inputPct - v) < 3
                      ? 'bg-amber-500 text-stone-950'
                      : 'border border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {isPressure ? `${v * 10}` : `${v}%`}
                </button>
              ))}
            </div>
            {isPositioner ? (
              <div className="flex items-center gap-1.5 font-mono-num text-[10px] font-bold">
                <span className="text-emerald-300">{calOut.outputValue.toFixed(0)}%</span>
                <span className="text-stone-500">|</span>
                <span className="text-amber-300">{calOut.outputAirPsi.toFixed(1)} psi</span>
              </div>
            ) : (
              <span className="font-mono-num text-[11px] font-bold text-amber-300">
                {calOut.outputValue.toFixed(1)} {calOut.unit}
              </span>
            )}
          </div>

          {/* Gas Pressure Controller Set Point Lever (عتلة السيت بوينت) */}
          {isPressure && (
            <div className="space-y-1 rounded-lg border border-stone-800 bg-stone-950/75 p-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-amber-200 font-bold">عتلة السيت بوينت (SP)</span>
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
                onChange={(e) =>
                  patchSession({ setpointPct: Number(e.target.value), feedback: null })
                }
                className="w-full accent-amber-400 cursor-pointer"
              />
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                <button
                  type="button"
                  onClick={() =>
                    patchSession({ inputPct: 0, setpointPct: 100, feedback: null })
                  }
                  className={`rounded border py-0.5 font-bold cursor-pointer ${
                    session.inputPct <= 5 && setpointPct >= 95
                      ? 'border-sky-500 bg-sky-950/70 text-sky-200'
                      : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  ضغط 0 / SP 1000
                </button>
                <button
                  type="button"
                  onClick={() =>
                    patchSession({ inputPct: 100, setpointPct: 0, feedback: null })
                  }
                  className={`rounded border py-0.5 font-bold cursor-pointer ${
                    session.inputPct >= 95 && setpointPct <= 5
                      ? 'border-emerald-500 bg-emerald-950/70 text-emerald-200'
                      : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  ضغط 1000 / SP 0
                </button>
              </div>
            </div>
          )}

          {/* Live Zero & Span endpoints visible simultaneously */}
          <div className="flex items-center justify-between rounded-md bg-stone-950/90 px-1.5 py-1 font-mono-num text-[10px]">
            <span className="text-sky-300">
              {isPressure
                ? `0→1000: ${zeroPreview.outputValue.toFixed(1)} psi`
                : isPositioner
                  ? `0%: ${zeroPreview.outputValue.toFixed(0)}% (${zeroPreview.outputAirPsi.toFixed(1)} psi)`
                  : `Zero: ${zeroPreview.outputValue.toFixed(1)} psi`}
            </span>
            <span className="text-emerald-300">
              {isPressure
                ? `1000→0: ${spanPreview.outputValue.toFixed(1)} psi`
                : isPositioner
                  ? `100%: ${spanPreview.outputValue.toFixed(0)}% (${spanPreview.outputAirPsi.toFixed(1)} psi)`
                  : `Span: ${spanPreview.outputValue.toFixed(1)} psi`}
            </span>
          </div>

          {/* Zero Slider (locked when input = 100% / 1000 psi) */}
          <div className={zeroLocked ? 'opacity-45' : ''}>
            <div className="flex justify-between text-[10px] text-sky-300">
              <span>
                {isPressure
                  ? 'Zero (Nozzle #8)'
                  : session.moduleId === 'masoneilan_12813'
                    ? 'Zero (Micrometer #12)'
                    : 'الصفر (Zero)'}
                {zeroLocked ? ' · مقفل عند 100%' : ''}
              </span>
              <span className="font-mono-num">{session.zeroShift.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={-3.5}
              max={3.5}
              step={0.05}
              disabled={zeroLocked}
              value={session.zeroShift}
              onChange={(e) =>
                patchSession({ zeroShift: Number(e.target.value), feedback: null })
              }
              className="w-full accent-sky-400 cursor-pointer disabled:cursor-not-allowed"
            />
          </div>

          {/* Span Slider (locked when input = 0% / 0 psi) */}
          <div className={spanLocked ? 'opacity-45' : ''}>
            <div className="flex justify-between text-[10px] text-emerald-300">
              <span>
                {isPressure
                  ? 'Span (Adjuster #5)'
                  : session.moduleId === 'wet_cal_2502'
                    ? 'Span (Level Arm #2)'
                    : 'المدى (Span)'}
                {spanLocked ? ' · مقفل عند 0%' : ''}
              </span>
              <span className="font-mono-num">{session.spanScale.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.65}
              max={1.35}
              step={0.01}
              disabled={spanLocked}
              value={session.spanScale}
              onChange={(e) =>
                patchSession({ spanScale: Number(e.target.value), feedback: null })
              }
              className="w-full accent-emerald-400 cursor-pointer disabled:cursor-not-allowed"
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

