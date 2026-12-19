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
      className="pointer-events-auto w-[min(255px,calc(100vw-24px))] rounded-2xl border border-amber-500/80 bg-stone-950/96 p-2.5 text-right shadow-2xl space-y-2"
    >
      <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <Zap className="h-4 w-4 text-amber-400 shrink-0" />
          <h2 className="text-xs font-extrabold text-stone-50 truncate">
            بناية الكهرباء
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer shrink-0"
          aria-label="إغلاق"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onEnterBuilding}
          className="min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-2.5 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors"
        >
          <DoorOpen className="h-4 w-4 shrink-0" />
          <span>الدخول</span>
        </button>

        <button
          type="button"
          onClick={onOpenControlWindow}
          className="min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/75 bg-sky-950/95 px-2.5 py-2 text-xs font-extrabold text-sky-100 hover:bg-sky-900 cursor-pointer transition-colors"
        >
          <LayoutGrid className="h-4 w-4 text-sky-400 shrink-0" />
          <span>التحكم خارجياً</span>
        </button>
      </div>
    </div>
  );
};
