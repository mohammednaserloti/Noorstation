import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Info, X } from 'lucide-react';

export interface PanelElementInfo {
  id: string;
  nameAr: string;
  tag?: string;
  statusLabel?: string;
  statusTone?: 'ok' | 'warn' | 'fault' | 'idle';
  detailsAr: string;
  purposeAr: string;
}

interface PanelElementInfoCardProps {
  info: PanelElementInfo | null;
  onClose: () => void;
}

export const PanelElementInfoCard: React.FC<PanelElementInfoCardProps> = ({ info, onClose }) => {
  const [expanded, setExpanded] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setExpanded(false);
  }, [info?.id]);

  if (!info) return null;

  const toneClass =
    info.statusTone === 'ok'
      ? 'border-emerald-700/80 bg-emerald-950/70 text-emerald-200'
      : info.statusTone === 'fault'
        ? 'border-red-700/80 bg-red-950/70 text-red-200'
        : info.statusTone === 'warn'
          ? 'border-amber-700/80 bg-amber-950/70 text-amber-200'
          : 'border-slate-700 bg-slate-900 text-slate-300';

  return (
    <div
      ref={cardRef}
      dir="rtl"
      onClick={(e) => e.stopPropagation()}
      className="pointer-events-auto rounded-xl border border-cyan-500/80 bg-slate-950/96 shadow-xl p-2 text-right transition-all"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Info className="h-4 w-4 text-cyan-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-stone-50 truncate">{info.nameAr}</div>
            {info.tag && (
              <div dir="ltr" className="text-[10px] font-mono text-amber-300 truncate">
                {info.tag}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {info.statusLabel && (
            <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${toneClass}`}>
              {info.statusLabel}
            </span>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            title={expanded ? 'إخفاء التفاصيل' : 'توسيع لإظهار التفاصيل والفائدة'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-500/50 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/30 cursor-pointer"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق بطاقة العنصر"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-2 space-y-1.5 border-t border-slate-800 pt-2 text-[11px] leading-relaxed">
          <div>
            <span className="font-bold text-sky-300">التفاصيل: </span>
            <span className="text-slate-200">{info.detailsAr}</span>
          </div>
          <div>
            <span className="font-bold text-emerald-300">الفائدة والوظيفة: </span>
            <span className="text-slate-200">{info.purposeAr}</span>
          </div>
        </div>
      )}
    </div>
  );
};
