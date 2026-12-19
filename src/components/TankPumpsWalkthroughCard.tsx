import React from 'react';
import { CheckCircle2, Play, X } from 'lucide-react';
import { SimulationState } from '../scene/types';
import { TANK_PUMPS_WALKTHROUGH_STEPS } from '../data/tankPumpsWalkthroughSteps';

interface TankPumpsWalkthroughCardProps {
  step: number;
  sim: SimulationState;
  onExecuteStep: (stepIdx: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export const TankPumpsWalkthroughCard: React.FC<TankPumpsWalkthroughCardProps> = ({
  step,
  sim,
  onExecuteStep,
  onPrev,
  onNext,
  onClose,
}) => {
  const spec = TANK_PUMPS_WALKTHROUGH_STEPS[step];
  if (!spec) return null;

  const done = spec.isDone(sim);
  const total = TANK_PUMPS_WALKTHROUGH_STEPS.length;

  return (
    <div
      dir="rtl"
      className="pointer-events-auto fixed bottom-4 left-4 z-[60] w-[min(295px,calc(100vw-24px))] rounded-2xl border-2 border-amber-400/90 bg-stone-950/96 p-3 shadow-2xl space-y-2"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-1.5">
        <div className="flex items-center gap-1.5 text-amber-300 text-xs font-extrabold">
          <Play className="h-3.5 w-3.5 fill-current shrink-0" />
          <span>تشغيل مضخات الخزانات · {step + 1} / {total}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-white cursor-pointer"
          aria-label="إنهاء محاكاة مضخات الخزانات"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-1">
        <div className="text-xs font-extrabold text-stone-50 flex items-center gap-1.5">
          {done && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
          <span>{spec.title}</span>
        </div>
        <p className="text-[11px] text-stone-300 leading-relaxed">{spec.hint}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={() => onExecuteStep(step)}
          className="min-h-[34px] flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-1 text-[11px] font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{done ? 'منفذة' : spec.actionLabel}</span>
        </button>

        <div className="flex items-center gap-1">
          {step > 0 && (
            <button
              type="button"
              onClick={onPrev}
              className="min-h-[32px] rounded-lg border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] font-bold text-stone-200 hover:bg-stone-700 cursor-pointer"
            >
              السابق
            </button>
          )}
          {step < total - 1 && (
            <button
              type="button"
              onClick={onNext}
              className="min-h-[32px] rounded-lg border border-amber-500/70 bg-stone-800 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-stone-700 cursor-pointer"
            >
              التالي
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
