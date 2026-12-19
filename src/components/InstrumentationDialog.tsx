import React from 'react';
import { DoorOpen, Monitor, X } from 'lucide-react';

interface InstrumentationDialogProps {
  open: boolean;
  onEnterPlcRoom: () => void;
  onOpenPlcWindow: () => void;
  onClose: () => void;
}

export const InstrumentationDialog: React.FC<InstrumentationDialogProps> = ({
  open,
  onEnterPlcRoom,
  onOpenPlcWindow,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      dir="rtl"
      className="pointer-events-auto w-[min(278px,calc(100vw-24px))] rounded-2xl border border-sky-500/80 bg-stone-950/96 p-2.5 text-right shadow-2xl space-y-2"
    >
      <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <Monitor className="h-4 w-4 text-sky-400 shrink-0" />
          <h2 className="text-xs font-extrabold text-stone-50 truncate">
            بناية الدقيقة (الطابقين · غرفة PLC)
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

      <div className="grid grid-cols-1 gap-1.5">
        <button
          type="button"
          onClick={onEnterPlcRoom}
          className="min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors"
        >
          <DoorOpen className="h-4 w-4 shrink-0" />
          <span>دخول غرفة PLC (الطابق الثاني)</span>
        </button>

        <button
          type="button"
          onClick={onOpenPlcWindow}
          className="min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/75 bg-sky-950/95 px-3 py-2 text-xs font-extrabold text-sky-100 hover:bg-sky-900 cursor-pointer transition-colors"
        >
          <Monitor className="h-4 w-4 text-sky-400 shrink-0" />
          <span>فتح شاشة PLC مباشرة</span>
        </button>
      </div>
    </div>
  );
};
