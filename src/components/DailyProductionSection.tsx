import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { Check, Droplets, Gauge, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  DailyProductionReportRecord,
  PRODUCTION_UNIT_LABELS,
  ProductionUnit,
  saveDailyProductionReport,
  WellReading,
} from '../services/sharedStationService';

export interface ProductionDraftState {
  activeWellsCount: string;
  wells: WellReading[];
  totalProduction: string;
  totalManualOverride: boolean;
  productionUnit: ProductionUnit;
  notes: string;
  editing: boolean;
}

interface DailyProductionSectionProps {
  dayKey: string;
  user: User;
  canWrite: boolean;
  savedReport: DailyProductionReportRecord | null;
  draft: ProductionDraftState;
  onDraftChange: React.Dispatch<React.SetStateAction<ProductionDraftState>>;
  onSaved: (msg: string) => void;
  onError: (msg: string) => void;
}

function parseNumeric(raw: string): number {
  const cleaned = raw.replace(/[,،\s]/g, '').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export const DailyProductionSection: React.FC<DailyProductionSectionProps> = React.memo(
  ({ dayKey, user, canWrite, savedReport, draft, onDraftChange, onSaved, onError }) => {
    const [saving, setSaving] = useState(false);

    const autoSum = useMemo(
      () => draft.wells.reduce((acc, w) => acc + parseNumeric(w.production), 0),
      [draft.wells],
    );

    const effectiveTotal = draft.totalManualOverride
      ? parseNumeric(draft.totalProduction)
      : autoSum;

    const openEditorFromSaved = () => {
      if (savedReport && !draft.editing && draft.wells.length === 0 && !draft.notes && !draft.totalProduction) {
        onDraftChange({
          activeWellsCount: String(savedReport.activeWellsCount || savedReport.wells.length),
          wells: savedReport.wells.map((w) => ({ ...w })),
          totalProduction: savedReport.totalProduction > 0 ? String(savedReport.totalProduction) : '',
          totalManualOverride: false,
          productionUnit: savedReport.productionUnit,
          notes: savedReport.notes,
          editing: true,
        });
      } else {
        onDraftChange((prev) => ({ ...prev, editing: !prev.editing }));
      }
    };

    const toggleWell = (num: number) => {
      onDraftChange((prev) => {
        const exists = prev.wells.some((w) => w.wellNumber === num);
        const nextWells = exists
          ? prev.wells.filter((w) => w.wellNumber !== num)
          : [...prev.wells, { wellNumber: num, pressure: '', production: '', note: '' }].sort(
              (a, b) => a.wellNumber - b.wellNumber,
            );
        return {
          ...prev,
          wells: nextWells,
          activeWellsCount: String(nextWells.length),
        };
      });
    };

    const updateWellField = (
      num: number,
      field: 'pressure' | 'production' | 'note',
      val: string,
    ) => {
      onDraftChange((prev) => ({
        ...prev,
        wells: prev.wells.map((w) => (w.wellNumber === num ? { ...w, [field]: val } : w)),
      }));
    };

    const handleAddCustomWell = () => {
      onDraftChange((prev) => {
        const used = new Set(prev.wells.map((w) => w.wellNumber));
        let nextNum = 1;
        while (used.has(nextNum) && nextNum <= 99) nextNum += 1;
        if (prev.wells.length >= 24) return prev;
        const nextWells = [...prev.wells, { wellNumber: nextNum, pressure: '', production: '', note: '' }];
        return { ...prev, wells: nextWells, activeWellsCount: String(nextWells.length) };
      });
    };

    const handleSave = async (e: React.FormEvent) => {
      e.preventDefault();
      setSaving(true);
      try {
        const count =
          draft.activeWellsCount.trim() !== ''
            ? Math.max(0, Math.round(parseNumeric(draft.activeWellsCount)))
            : draft.wells.length;
        await saveDailyProductionReport(user, {
          dayKey,
          activeWellsCount: count,
          wells: draft.wells,
          totalProduction: effectiveTotal,
          productionUnit: draft.productionUnit,
          notes: draft.notes,
        });
        onDraftChange((prev) => ({ ...prev, editing: false }));
        onSaved('تم حفظ بيانات الآبار والإنتاج الكلي لليوم.');
      } catch (err) {
        console.warn('Save production report failed:', err);
        onError('تعذر حفظ تقرير الآبار والإنتاج — تأكد من الصلاحية والاتصال.');
      } finally {
        setSaving(false);
      }
    };

    const displayUnit = savedReport?.productionUnit ?? draft.productionUnit;

    return (
      <div className="rounded-2xl border border-amber-500/45 bg-stone-900 p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Droplets className="h-4 w-4 text-amber-400 shrink-0" />
            <h3 className="text-xs sm:text-sm font-black text-amber-200">
              الآبار الداخلة بالعمل والإنتاج الكلي للمحطة
            </h3>
          </div>
          {canWrite && (
            <button
              type="button"
              onClick={openEditorFromSaved}
              className="flex min-h-[34px] items-center gap-1 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
            >
              {draft.editing ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
              <span>{draft.editing ? 'إخفاء المحرر' : savedReport ? 'تعديل الأرقام' : 'إدخال الآبار والإنتاج'}</span>
            </button>
          )}
        </div>

        {/* Summary View */}
        {!draft.editing && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-sky-500/35 bg-sky-950/20 px-3 py-2 text-center">
                <div className="font-mono-num text-xl font-black text-sky-300">
                  {savedReport ? savedReport.activeWellsCount : 0}
                </div>
                <div className="text-[11px] font-bold text-sky-200">عدد الآبار الداخلة</div>
              </div>
              <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 px-3 py-2 text-center">
                <div className="font-mono-num text-xl font-black text-amber-300">
                  {savedReport ? savedReport.totalProduction.toLocaleString('en-US') : '—'}
                </div>
                <div className="text-[11px] font-bold text-amber-200">
                  الإنتاج الكلي ({displayUnit})
                </div>
              </div>
            </div>

            {savedReport && savedReport.wells.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {savedReport.wells.map((w) => (
                  <div
                    key={w.wellNumber}
                    className="flex items-center justify-between gap-2 rounded-xl border border-stone-800 bg-stone-950/85 px-3 py-2 text-[11px]"
                  >
                    <span className="font-black text-white shrink-0">بئر {w.wellNumber}</span>
                    <div className="flex flex-wrap items-center gap-2 font-mono-num text-stone-300">
                      <span className="inline-flex items-center gap-1 text-sky-300">
                        <Gauge className="h-3 w-3" />
                        {w.pressure || '—'}
                      </span>
                      <span className="text-stone-600">|</span>
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Droplets className="h-3 w-3" />
                        {w.production || '—'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-stone-400">
                {canWrite
                  ? 'لم تُسجَّل قراءات الآبار والإنتاج لهذا اليوم بعد — اضغط «إدخال الآبار والإنتاج» لإضافتها.'
                  : 'لم تُسجَّل قراءات الآبار والإنتاج لهذا اليوم بعد.'}
              </p>
            )}

            {savedReport?.notes && (
              <div className="rounded-xl border border-stone-800 bg-stone-950/70 px-3 py-2 text-[11px] text-stone-300">
                <span className="font-bold text-stone-400">ملاحظة الإنتاج: </span>
                {savedReport.notes}
              </div>
            )}

            {savedReport?.updatedByName && (
              <div className="text-[10px] text-stone-500">
                آخر تحديث: {savedReport.updatedByName}
              </div>
            )}
          </div>
        )}

        {/* Editor Form (Draft Preserved Across Tabs) */}
        {canWrite && draft.editing && (
          <form onSubmit={(e) => void handleSave(e)} className="space-y-3 border-t border-stone-800 pt-3">
            {/* Unit pills */}
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-stone-300">وحدة الإنتاج</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['bpd', 'm3d', 'kbpd'] as ProductionUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onDraftChange((prev) => ({ ...prev, productionUnit: u }))}
                    className={`min-h-[34px] rounded-xl border text-[10px] font-bold cursor-pointer ${
                      draft.productionUnit === u
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-stone-800 bg-stone-950 text-stone-400'
                    }`}
                  >
                    {PRODUCTION_UNIT_LABELS[u]}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick well toggle grid (1..18) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-stone-300">
                  اختر الآبار الداخلة بالعمل ({draft.wells.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddCustomWell}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>إضافة بئر إضافي</span>
                </button>
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-9 gap-1">
                {Array.from({ length: 18 }, (_, i) => i + 1).map((num) => {
                  const active = draft.wells.some((w) => w.wellNumber === num);
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => toggleWell(num)}
                      className={`min-h-[32px] rounded-lg border font-mono-num text-[11px] font-bold cursor-pointer ${
                        active
                          ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                          : 'border-stone-800 bg-stone-950 text-stone-400 hover:border-stone-600'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Per-well pressure & production inputs */}
            {draft.wells.length > 0 && (
              <div className="space-y-1.5 max-h-[240px] overflow-y-auto overscroll-contain pl-0.5">
                {draft.wells.map((w) => (
                  <div
                    key={w.wellNumber}
                    className="grid grid-cols-[62px_1fr_1fr_32px] items-center gap-1.5 rounded-xl border border-stone-800 bg-stone-950 p-1.5"
                  >
                    <span className="text-center text-[11px] font-black text-amber-300">
                      بئر {w.wellNumber}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      maxLength={20}
                      value={w.pressure}
                      onChange={(e) => updateWellField(w.wellNumber, 'pressure', e.target.value)}
                      placeholder="الضغط"
                      aria-label={`ضغط بئر ${w.wellNumber}`}
                      className="min-h-[34px] rounded-lg border border-stone-800 bg-stone-900 px-2 text-center font-mono-num text-xs text-white placeholder:text-stone-500 focus:border-sky-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      maxLength={20}
                      value={w.production}
                      onChange={(e) => updateWellField(w.wellNumber, 'production', e.target.value)}
                      placeholder={`الإنتاج (${draft.productionUnit})`}
                      aria-label={`إنتاج بئر ${w.wellNumber}`}
                      className="min-h-[34px] rounded-lg border border-stone-800 bg-stone-900 px-2 text-center font-mono-num text-xs text-white placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => toggleWell(w.wellNumber)}
                      aria-label={`إزالة بئر ${w.wellNumber}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-red-950/60 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Total Station Production & Count */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-stone-300">عدد الآبار الداخلة بالعمل</div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={3}
                  value={draft.activeWellsCount}
                  onChange={(e) =>
                    onDraftChange((prev) => ({ ...prev, activeWellsCount: e.target.value }))
                  }
                  placeholder={String(draft.wells.length)}
                  className="w-full min-h-[38px] rounded-xl border border-stone-700 bg-stone-950 px-3 font-mono-num text-xs text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-stone-300">
                  <span>الإنتاج الكلي ({draft.productionUnit})</span>
                  {draft.totalManualOverride && (
                    <button
                      type="button"
                      onClick={() =>
                        onDraftChange((prev) => ({
                          ...prev,
                          totalManualOverride: false,
                          totalProduction: '',
                        }))
                      }
                      className="text-[10px] font-bold text-sky-300 hover:underline cursor-pointer"
                    >
                      جمع تلقائي ({autoSum.toLocaleString('en-US')})
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  inputMode="decimal"
                  maxLength={16}
                  value={
                    draft.totalManualOverride
                      ? draft.totalProduction
                      : autoSum > 0
                        ? String(autoSum)
                        : ''
                  }
                  onChange={(e) =>
                    onDraftChange((prev) => ({
                      ...prev,
                      totalManualOverride: true,
                      totalProduction: e.target.value,
                    }))
                  }
                  placeholder="يُجمع تلقائياً أو اكتب الرقم"
                  className="w-full min-h-[38px] rounded-xl border border-amber-500/45 bg-stone-950 px-3 font-mono-num text-xs text-amber-200 placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <input
              type="text"
              maxLength={500}
              value={draft.notes}
              onChange={(e) => onDraftChange((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="ملاحظات إضافية عن الإنتاج أو الآبار (اختياري)..."
              className="w-full min-h-[38px] rounded-xl border border-stone-700 bg-stone-950 px-3 text-xs text-white placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
            />

            <button
              type="submit"
              disabled={saving}
              className="flex w-full min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 text-xs font-black text-stone-950 hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              <span>حفظ تقرير الآبار والإنتاج اليومي</span>
            </button>
          </form>
        )}
      </div>
    );
  },
);
