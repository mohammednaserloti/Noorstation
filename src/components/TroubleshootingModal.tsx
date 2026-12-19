import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, MapPin, Wrench, X } from 'lucide-react';
import { TROUBLESHOOTING_ITEMS, TroubleshootingItem } from '../data/troubleshootingData';
import { CameraPresetId } from '../scene/types';

interface TroubleshootingModalProps {
  initialExpandedId?: string | null;
  onClose: () => void;
  onShowLocation: (preset: CameraPresetId, equipmentId: string) => void;
}

export const TroubleshootingModal: React.FC<TroubleshootingModalProps> = ({
  initialExpandedId,
  onClose,
  onShowLocation,
}) => {
  const [expandedId, setExpandedId] = useState<string>(
    initialExpandedId || TROUBLESHOOTING_ITEMS[0].id,
  );

  useEffect(() => {
    if (initialExpandedId) {
      setExpandedId(initialExpandedId);
    }
  }, [initialExpandedId]);

  const handleSelectShowMe = (item: TroubleshootingItem) => {
    onShowLocation(item.cameraPreset, item.targetEquipmentId);
    onClose();
  };

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-stone-950/80 p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-stone-700 bg-stone-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-stone-50">
                المشاكل التشغيلية وعلاجها
              </h2>
              <p className="text-[11px] text-stone-400">
                الأعراض، الأسباب، خطوات العلاج، والانتقال المباشر لموقع العطل
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق المشاكل وعلاجها"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
          {TROUBLESHOOTING_ITEMS.map((item) => {
            const expanded = expandedId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl border transition-colors ${
                  expanded
                    ? 'border-amber-600/70 bg-stone-950/80'
                    : 'border-stone-800 bg-stone-950/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? '' : item.id)}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-right cursor-pointer"
                >
                  <div>
                    <div className="text-xs sm:text-sm font-bold text-stone-100">
                      {item.titleAr}
                    </div>
                    <div className="text-[11px] font-mono-num text-stone-400">
                      {item.titleEn}
                    </div>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-stone-400 transition-transform ${
                      expanded ? 'rotate-180 text-amber-400' : ''
                    }`}
                  />
                </button>

                {expanded && (
                  <div className="border-t border-stone-800 px-3.5 pb-3.5 pt-2.5 space-y-3 text-xs">
                    <div>
                      <div className="font-bold text-red-300 mb-1">الأعراض:</div>
                      <ul className="list-disc list-inside space-y-1 text-stone-200 leading-relaxed">
                        {item.symptomsAr.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <div className="font-bold text-amber-300 mb-1">الأسباب المحتملة:</div>
                      <ul className="list-disc list-inside space-y-1 text-stone-200 leading-relaxed">
                        {item.causesAr.map((c, idx) => (
                          <li key={idx}>{c}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <div className="flex items-center gap-1 font-bold text-emerald-300 mb-1">
                        <Wrench className="h-3.5 w-3.5" />
                        <span>خطوات العلاج:</span>
                      </div>
                      <ol className="list-decimal list-inside space-y-1 text-stone-200 leading-relaxed">
                        {item.treatmentStepsAr.map((t, idx) => (
                          <li key={idx}>{t}</li>
                        ))}
                      </ol>
                    </div>

                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleSelectShowMe(item)}
                        className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
                      >
                        <MapPin className="h-4 w-4" />
                        <span>أرني مكانها</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
