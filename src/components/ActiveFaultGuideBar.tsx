import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Navigation,
  Wrench,
} from 'lucide-react';
import { FaultGuideEntry } from '../data/faultGuidance';

interface ActiveFaultGuideBarProps {
  guides: FaultGuideEntry[];
  onNavigate: (guide: FaultGuideEntry) => void;
  className?: string;
}

export const ActiveFaultGuideBar: React.FC<ActiveFaultGuideBarProps> = ({
  guides,
  onNavigate,
  className = '',
}) => {
  const [expanded, setExpanded] = useState(false);

  if (guides.length === 0) return null;

  const primary = guides[0];

  return (
    <div
      dir="rtl"
      className={`pointer-events-auto w-[min(430px,calc(100vw-24px))] rounded-2xl border border-red-500/85 bg-stone-950/95 text-right shadow-2xl ${className}`}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="min-w-0 flex-1 flex items-center gap-2 text-right cursor-pointer"
        >
          <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-red-200 truncate">
              <span className="truncate">{primary.titleAr}</span>
              {guides.length > 1 && (
                <span className="text-[10px] font-bold text-amber-300 shrink-0">
                  +{guides.length - 1}
                </span>
              )}
            </div>
            <div className="text-[10px] text-stone-400 truncate">
              المكان: {primary.locationLabelAr}
            </div>
          </div>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-stone-400 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-stone-400 shrink-0" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onNavigate(primary)}
          className="min-h-[36px] shrink-0 flex items-center gap-1 rounded-xl bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors"
          title="الانتقال إلى مكان العطل"
        >
          <Navigation className="h-3.5 w-3.5" />
          <span>أرشدني</span>
        </button>
      </div>

      {expanded && (
        <div className="max-h-56 overflow-y-auto border-t border-stone-800 px-3 py-2.5 space-y-2.5">
          {guides.map((g) => (
            <div
              key={g.id}
              className="rounded-xl border border-stone-800 bg-stone-900/90 p-2.5 space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-red-300 leading-snug">
                    {g.titleAr}
                  </div>
                  <div className="text-[10px] text-amber-300/90">
                    {g.locationLabelAr}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate(g);
                    setExpanded(false);
                  }}
                  className="min-h-[34px] shrink-0 flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer"
                >
                  <Navigation className="h-3 w-3" />
                  <span>انتقال</span>
                </button>
              </div>
              <p className="text-[11px] text-stone-300 leading-relaxed">
                <span className="font-bold text-stone-100">السبب: </span>
                {g.causeAr}
              </p>
              <div className="space-y-0.5 text-[11px] text-emerald-200">
                <div className="flex items-center gap-1 font-bold text-emerald-300">
                  <Wrench className="h-3 w-3 shrink-0" />
                  <span>العلاج:</span>
                </div>
                {g.fixStepsAr.map((st, i) => (
                  <div key={i} className="pr-3 text-[11px] leading-snug">
                    • {st}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
