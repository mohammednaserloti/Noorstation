import React from 'react';
import { DoorOpen, LayoutGrid, X, Zap } from 'lucide-react';

interface ElectricalBuildingDialogProps {
  open: boolean;
  onEnterBuilding: () => void;
  onOpenControlWindow: () => void;
  onClose: () => void;
}

export const ElectricalBuildingDialog: React.FC<ElectricalBuildingDialogProps> = ({
  open,
  onEnterBuilding,
  onOpenControlWindow,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      dir="rtl"
      className="relative pointer-events-auto w-[min(232px,calc(100vw-24px))] rounded-2xl border border-amber-500/85 bg-stone-950/95 p-2 text-right shadow-2xl space-y-1.5"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-1.5 border-b border-stone-800 pb-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <Zap className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <h2 className="text-[11px] font-extrabold text-stone-50 truncate">
            بناية الكهرباء
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-6 w-6 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer shrink-0"
          aria-label="إغلاق"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onEnterBuilding}
          className="min-h-[36px] flex items-center justify-center gap-1 rounded-xl bg-amber-500 px-2 py-1.5 text-[11px] font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors"
        >
          <DoorOpen className="h-3.5 w-3.5 shrink-0" />
          <span>الدخول</span>
        </button>

        <button
          type="button"
          onClick={onOpenControlWindow}
          className="min-h-[36px] flex items-center justify-center gap-1 rounded-xl border border-sky-500/75 bg-sky-950/95 px-2 py-1.5 text-[11px] font-extrabold text-sky-100 hover:bg-sky-900 cursor-pointer transition-colors"
        >
          <LayoutGrid className="h-3.5 w-3.5 text-sky-400 shrink-0" />
          <span>التحكم خارجاً</span>
        </button>
      </div>

      {/* Small pointer tail emerging from the building */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2 h-0 w-0 border-x-[7px] border-x-transparent border-t-[8px] border-t-amber-500/85"
      />
    </div>
  );
};
