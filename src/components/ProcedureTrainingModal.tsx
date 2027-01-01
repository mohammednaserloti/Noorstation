import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Lock,
  Navigation,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ProcedureDefinition,
  ProcedureId,
  STATION_PROCEDURES,
} from '../data/proceduresData';
import { CameraPresetId, SimulationState } from '../scene/types';

interface ProcedureTrainingModalProps {
  open: boolean;
  sim: SimulationState;
  completedIds: string[];
  onCompleteProcedure: (procedureId: ProcedureId) => void;
  onGoToPreset: (presetId: CameraPresetId) => void;
  onClose: () => void;
}

export const ProcedureTrainingModal: React.FC<ProcedureTrainingModalProps> = ({
  open,
  sim,
  completedIds,
  onCompleteProcedure,
  onGoToPreset,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<ProcedureId>('startup');
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [justFinished, setJustFinished] = useState<ProcedureId | null>(null);

  const procedure: ProcedureDefinition = useMemo(
    () => STATION_PROCEDURES.find((p) => p.id === selectedId) ?? STATION_PROCEDURES[0],
    [selectedId],
  );

  if (!open) return null;

  const isStepDone = (idx: number): boolean => {
    const step = procedure.steps[idx];
    const key = `${procedure.id}:${step.id}`;
    if (step.checkLive) {
      return step.checkLive(sim) && Boolean(checkedMap[key]);
    }
    return Boolean(checkedMap[key]);
  };

  const firstIncompleteIdx = procedure.steps.findIndex((_, i) => !isStepDone(i));
  const allComplete = firstIncompleteIdx === -1;

  const handleConfirmStep = (idx: number) => {
    if (idx > 0 && !isStepDone(idx - 1)) {
      setWarningMsg(`انتبه! لازم تنفّذ الخطوة رقم ${idx} أولاً بالترتيب الصحيح قبل ما تنتقل للخطوة ${idx + 1}.`);
      return;
    }
    const step = procedure.steps[idx];
    if (step.checkLive && !step.checkLive(sim)) {
      setWarningMsg('حالة المحطة الحالية ما تطابق شرط هذه الخطوة بعد — اضغط «انتقال» وطبقها بالمجسم أولاً.');
      return;
    }
    setWarningMsg(null);
    const key = `${procedure.id}:${step.id}`;
    const nextMap = { ...checkedMap, [key]: true };
    setCheckedMap(nextMap);

    const willCompleteAll = procedure.steps.every((s, i) => {
      if (i === idx) return true;
      const k = `${procedure.id}:${s.id}`;
      return s.checkLive ? s.checkLive(sim) && Boolean(nextMap[k]) : Boolean(nextMap[k]);
    });

    if (willCompleteAll) {
      setJustFinished(procedure.id);
      onCompleteProcedure(procedure.id);
    }
  };

  const handleReset = () => {
    setWarningMsg(null);
    setJustFinished(null);
    setCheckedMap((prev) => {
      const next = { ...prev };
      for (const s of procedure.steps) {
        delete next[`${procedure.id}:${s.id}`];
      }
      return next;
    });
  };

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-stone-950/88 p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-emerald-500/55 bg-stone-950 text-stone-100 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-stone-800 bg-stone-900 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardList className="h-5 w-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white truncate">
                التدريب العملي خطوة بخطوة
              </h2>
              <p className="text-[11px] text-stone-400 truncate">
                تدريب هادئ وآمن بالترتيب — مختلف عن التحدي السريع
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-stone-300 hover:bg-red-900/70 hover:text-white cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Procedure Tabs */}
        <div className="grid grid-cols-3 gap-1 border-b border-stone-800 bg-stone-900/70 p-1.5 text-[11px] sm:text-xs">
          {STATION_PROCEDURES.map((p) => {
            const active = p.id === selectedId;
            const done = completedIds.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedId(p.id);
                  setWarningMsg(null);
                  setJustFinished(null);
                }}
                className={`flex min-h-[38px] items-center justify-center gap-1 rounded-xl px-2 font-bold cursor-pointer transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-stone-300 hover:bg-stone-800'
                }`}
              >
                {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
                <span className="truncate">
                  {p.id === 'startup' ? 'التشغيل' : p.id === 'shutdown' ? 'الإيقاف' : 'العزل LOTO'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3">
          <div className="rounded-xl border border-stone-800 bg-stone-900 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs sm:text-sm font-black text-emerald-300">{procedure.titleAr}</div>
              <div className="text-[11px] text-stone-400">{procedure.subtitleAr}</div>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-stone-700 bg-stone-950 px-2.5 py-1 text-[11px] font-bold text-stone-300 hover:bg-stone-800 cursor-pointer"
            >
              إعادة من الصفر
            </button>
          </div>

          {warningMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/70 bg-amber-950/50 px-3 py-2 text-xs font-bold text-amber-100">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
              <span>{warningMsg}</span>
            </div>
          )}

          {(allComplete || justFinished === procedure.id) && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/70 bg-emerald-950/50 px-3 py-2.5 text-xs font-black text-emerald-200">
              <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
              <span>عاشت إيدك! أتممت «{procedure.titleAr}» بالترتيب الآمن وتفتحت لك شارة «بطل التشغيل والعزل».</span>
            </div>
          )}

          <div className="space-y-2">
            {procedure.steps.map((step, idx) => {
              const done = isStepDone(idx);
              const unlocked = idx === 0 || isStepDone(idx - 1);
              const liveOk = step.checkLive ? step.checkLive(sim) : true;
              const liveText = step.liveHintAr ? step.liveHintAr(sim) : null;

              return (
                <div
                  key={step.id}
                  className={`rounded-2xl border p-3 space-y-2 transition-colors ${
                    done
                      ? 'border-emerald-500/60 bg-emerald-950/25'
                      : unlocked
                        ? 'border-amber-500/50 bg-stone-900'
                        : 'border-stone-800 bg-stone-900/55 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-white">
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        ) : !unlocked ? (
                          <Lock className="h-3.5 w-3.5 text-stone-500 shrink-0" />
                        ) : null}
                        <span>{step.titleAr}</span>
                      </div>
                      <p className="text-[11px] sm:text-xs text-stone-300 leading-relaxed">
                        {step.instructionAr}
                      </p>
                    </div>

                    {step.presetId && (
                      <button
                        type="button"
                        onClick={() => {
                          onGoToPreset(step.presetId!);
                          onClose();
                        }}
                        className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-sky-500/45 bg-sky-950/50 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-900 cursor-pointer"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>انتقال</span>
                      </button>
                    )}
                  </div>

                  {liveText && (
                    <div
                      className={`text-[11px] font-bold rounded-lg px-2.5 py-1 ${
                        liveOk
                          ? 'bg-emerald-950/60 text-emerald-300'
                          : 'bg-stone-950 text-amber-300'
                      }`}
                    >
                      الحالة الحية: {liveText}
                    </div>
                  )}

                  {!done && (
                    <button
                      type="button"
                      onClick={() => handleConfirmStep(idx)}
                      className={`w-full min-h-[36px] rounded-xl text-xs font-black cursor-pointer transition-colors ${
                        unlocked && liveOk
                          ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                          : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                      }`}
                    >
                      {unlocked
                        ? liveOk
                          ? 'تأكيد إتمام هذه الخطوة'
                          : 'تحقق من شرط المحطة أعلاه'
                        : `نفّذ الخطوة ${idx} أولاً`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
