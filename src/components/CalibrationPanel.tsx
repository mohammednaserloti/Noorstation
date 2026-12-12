import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ShieldAlert,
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
import { CalibrationCutawaySVG } from './CalibrationCutawaySVG';

interface CalibrationPanelProps {
  initialModuleId?: CalibrationModuleId;
  contextNoteAr?: string;
  singleModuleOnly?: boolean;
  deviceHeaderAr?: string;
}

export const CalibrationPanel: React.FC<CalibrationPanelProps> = ({
  initialModuleId = 'wet_cal_2502',
  contextNoteAr,
  singleModuleOnly = false,
  deviceHeaderAr,
}) => {
  const [subTab, setSubTab] = useState<'calibrate' | 'faults'>('calibrate');
  const [moduleId, setModuleId] = useState<CalibrationModuleId>(initialModuleId);
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    setModuleId(initialModuleId);
    setStepIdx(0);
    setStepFeedback(null);
  }, [initialModuleId]);

  // Interactive bench tuning controls (started slightly off-cal so trainee tunes Zero & Span)
  const [inputPct, setInputPct] = useState(0);
  const [zeroShift, setZeroShift] = useState(-1.2);
  const [spanScale, setSpanScale] = useState(0.84);
  const [supplyPsi, setSupplyPsi] = useState(20);
  const [safetyChecks, setSafetyChecks] = useState({
    bypassOpen: false,
    blocksClosed: false,
    floatIsolatedDrained: false,
  });

  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const [stepFeedback, setStepFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Fault quiz state
  const [activeFaultIdx, setActiveFaultIdx] = useState(0);
  const [selectedQuizAnswer, setSelectedQuizAnswer] = useState<Record<string, string>>({});
  const [faultScoreMap, setFaultScoreMap] = useState<Record<string, boolean>>({});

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
        zeroShift,
        spanScale,
        supplyPsi,
        fault: simFault,
      }),
    [subTab, activeFaultSpec.affectedDevice, mod.id, inputPct, zeroShift, spanScale, supplyPsi, simFault],
  );

  const selectModule = (id: CalibrationModuleId) => {
    setModuleId(id);
    setStepIdx(0);
    setInputPct(0);
    setZeroShift(-1.2);
    setSpanScale(0.84);
    setSupplyPsi(20);
    setSafetyChecks({ bypassOpen: false, blocksClosed: false, floatIsolatedDrained: false });
    setStepFeedback(null);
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
          msg: 'يجب تأكيد فتح الـ Bypass أولاً ثم غلق صمامي العزل وعزل الطوافة وتفريغ النفط من الـ Drain قبل المعايرة بالگاز.',
        });
        return;
      }
      setCompletedSteps((p) => ({ ...p, [currentStep.id]: true }));
      setStepFeedback({
        ok: true,
        msg: 'تم تأمين العزل والتفريغ بنجاح. انتقل إلى تعبئة الگاز وضبط الصفر.',
      });
      if (stepIdx < mod.steps.length - 1) setStepIdx(stepIdx + 1);
      return;
    }

    if (currentStep.checkType !== 'restore_service' && Math.abs(inputPct - currentStep.targetInputVal) > 4) {
      setStepFeedback({
        ok: false,
        msg: `اضبط مستوى الگاز / إشارة الاختبار أولاً إلى ${currentStep.targetInputVal}% ثم افحص الخرج.`,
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

  return (
    <div className="space-y-3 text-xs">
      {contextNoteAr && (
        <div className="rounded-xl border border-sky-800/70 bg-sky-950/50 p-2.5 text-sky-200 leading-relaxed">
          {contextNoteAr}
        </div>
      )}

      {/* Disclaimer */}
      <div className="flex items-start gap-2 rounded-xl border border-amber-800/60 bg-amber-950/40 p-2.5 text-[11px] text-amber-200">
        <BookOpen className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
        <span>{CALIBRATION_DISCLAIMER_AR}</span>
      </div>

      {/* Sub-mode switcher */}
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
          معايرة المستوى بالگاز والأجهزة
        </button>
        <button
          type="button"
          onClick={() => {
            setSubTab('faults');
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

      {subTab === 'calibrate' ? (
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
                        ? 'معايرة المستوى بالگاز (2502/2503)'
                        : m.id === 'masoneilan_12813'
                          ? 'Masoneilan 12813 (S3)'
                          : m.id === 'pressure_4150k'
                            ? 'مسيطر الغاز Fisher 4150K'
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

          {/* Live SVG Cutaway */}
          <CalibrationCutawaySVG
            kind={mod.diagramKind}
            inputPct={inputPct}
            outputValue={calOut.outputValue}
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
                <span className="text-stone-300">
                  {mod.id === 'wet_cal_2502'
                    ? 'كمية الگاز (الديزل) في غرفة الطوافة'
                    : mod.id === 'masoneilan_12813'
                      ? 'مستوى الگاز الاختباري (Sep 3)'
                      : mod.id === 'pressure_4150k'
                        ? 'ضغط مضخة الاختبار'
                        : 'إشارة الدخل (3–15 psi)'}
                </span>
                <span className="font-mono-num font-bold text-amber-300">
                  {inputPct}% ({(3 + (inputPct / 100) * 12).toFixed(1)} psi)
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
                      {v}%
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

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-stone-400">الصفر (Zero)</span>
                  <span className="font-mono-num text-sky-300">{zeroShift.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={-3.5}
                  max={3.5}
                  step={0.1}
                  value={zeroShift}
                  onChange={(e) => setZeroShift(Number(e.target.value))}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-stone-400">المدى (Span/PB)</span>
                  <span className="font-mono-num text-emerald-300">{spanScale.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.65}
                  max={1.35}
                  step={0.02}
                  value={spanScale}
                  onChange={(e) => setSpanScale(Number(e.target.value))}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Active Step Card */}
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
                  <span>فتح الـ Bypass اليدوي لتأمين جريان العازلة</span>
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
                  <span>إغلاق صمامي العزل قبل وبعد صمام السيطرة</span>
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
                  <span>عزل الطوافة وتفريغ النفط عبر الـ Drain تمهيداً لتعبئة الگاز</span>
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
                    {calOut.outputValue.toFixed(1)} {calOut.unit}
                  </div>
                </div>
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
              onClick={handleVerifyStep}
              className="w-full min-h-[44px] rounded-xl bg-amber-500 py-2 font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
            >
              فحص وتثبيت الخطوة
            </button>
          </div>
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
