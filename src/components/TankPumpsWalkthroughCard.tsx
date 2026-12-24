import React from 'react';
import { CheckCircle2, Pause, Play, X } from 'lucide-react';
import { SimulationState } from '../scene/types';
import { TANK_PUMPS_WALKTHROUGH_STEPS } from '../data/tankPumpsWalkthroughSteps';

interface TankPumpsWalkthroughCardProps {
  step: number;
  sim: SimulationState;
  paused?: boolean;
  onTogglePause?: () => void;
  onExecuteStep: (stepIdx: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export const TankPumpsWalkthroughCard: React.FC<TankPumpsWalkthroughCardProps> = ({
  step,
  sim,
  paused = false,
  onTogglePause,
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
      className="pointer-events-auto w-[min(276px,calc(100vw-24px))] rounded-2xl border-2 border-amber-400/90 bg-stone-950/96 p-2.5 shadow-2xl space-y-1.5"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-1.5 border-b border-stone-800 pb-1">
        <div className="flex items-center gap-1.5 text-amber-300 text-[11px] font-extrabold">
          <Play className="h-3.5 w-3.5 fill-current shrink-0" />
          <span>مضخات الخزانات · {step + 1} / {total}</span>
        </div>
        <div className="flex items-center gap-1">
          {onTogglePause && (
            <button
              type="button"
              onClick={onTogglePause}
              className={`flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px] font-bold cursor-pointer transition-colors ${
                paused
                  ? 'border-emerald-500/80 bg-emerald-950/80 text-emerald-200 hover:bg-emerald-900'
                  : 'border-amber-500/70 bg-stone-800 text-amber-200 hover:bg-stone-700'
              }`}
              title={paused ? 'استئناف المحاكاة' : 'إيقاف مؤقت لتنفيذ أوامر يدوية'}
              aria-label={paused ? 'استئناف المحاكاة' : 'إيقاف مؤقت'}
            >
              {paused ? <Play className="h-3 w-3 fill-current" /> : <Pause className="h-3 w-3" />}
              <span>{paused ? 'استئناف' : 'إيقاف مؤقت'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-white cursor-pointer"
            aria-label="إنهاء محاكاة مضخات الخزانات"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="space-y-0.5">
        <div className="text-xs font-extrabold text-stone-50 flex items-center gap-1.5 leading-snug">
          {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
          <span>{spec.title}</span>
        </div>
        <p className="text-[11px] text-stone-300 leading-snug">{spec.hint}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={() => onExecuteStep(step)}
          className="min-h-[32px] flex items-center gap-1 rounded-xl bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{done ? 'منفذة' : spec.actionLabel}</span>
        </button>

        <div className="flex items-center gap-1">
          {step > 0 && (
            <button
              type="button"
              onClick={onPrev}
              className="min-h-[30px] rounded-lg border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] font-bold text-stone-200 hover:bg-stone-700 cursor-pointer"
            >
              السابق
            </button>
          )}
          {step < total - 1 && (
            <button
              type="button"
              onClick={onNext}
              className="min-h-[30px] rounded-lg border border-amber-500/70 bg-stone-800 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-stone-700 cursor-pointer"
            >
              التالي
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
