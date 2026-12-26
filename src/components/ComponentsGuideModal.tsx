import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookMarked, ChevronDown, MapPin, Search, X } from 'lucide-react';
import {
  COMPONENTS_AND_SYMBOLS_GUIDE,
  GUIDE_CATEGORIES,
  GuideCategory,
  GuideEntry,
  matchesGuideEntry,
} from '../data/componentsAndSymbolsGuide';

interface ComponentsGuideModalProps {
  initialQuery?: string;
  initialExpandedId?: string | null;
  onClose: () => void;
  onSelectEquipment: (equipmentId: string) => void;
}

const CATEGORY_LABEL_MAP = new Map(
  GUIDE_CATEGORIES.map((c) => [c.id, c.labelAr]),
);

const CATEGORY_ACCENT: Record<GuideCategory, string> = {
  plc: 'border-sky-600/60 bg-sky-950/50 text-sky-300',
  symbols: 'border-violet-600/60 bg-violet-950/50 text-violet-300',
  pumps: 'border-amber-600/60 bg-amber-950/50 text-amber-300',
  compressors_power: 'border-yellow-600/60 bg-yellow-950/45 text-yellow-300',
  valves: 'border-emerald-600/60 bg-emerald-950/50 text-emerald-300',
  separators_vessels: 'border-cyan-600/60 bg-cyan-950/50 text-cyan-300',
  controllers_instruments: 'border-orange-600/60 bg-orange-950/50 text-orange-300',
  ruhr_switchgear: 'border-rose-600/60 bg-rose-950/50 text-rose-300',
};

export const ComponentsGuideModal: React.FC<ComponentsGuideModalProps> = ({
  initialQuery = '',
  initialExpandedId = null,
  onClose,
  onSelectEquipment,
}) => {
  const [searchText, setSearchText] = useState(initialQuery);
  const [activeCategory, setActiveCategory] = useState<GuideCategory | 'all'>('all');
  const [expandedId, setExpandedId] = useState<string>(
    initialExpandedId || '',
  );
  const expandedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialExpandedId) {
      setExpandedId(initialExpandedId);
      setActiveCategory('all');
      window.setTimeout(() => {
        expandedRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 60);
    }
  }, [initialExpandedId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const queryMatched = useMemo(() => {
    if (!searchText.trim()) return COMPONENTS_AND_SYMBOLS_GUIDE;
    return COMPONENTS_AND_SYMBOLS_GUIDE.filter((item) => matchesGuideEntry(item, searchText));
  }, [searchText]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: queryMatched.length };
    for (const item of queryMatched) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [queryMatched]);

  const filteredItems = useMemo(() => {
    if (activeCategory === 'all') return queryMatched;
    return queryMatched.filter((item) => item.category === activeCategory);
  }, [queryMatched, activeCategory]);

  const handleJump = (item: GuideEntry) => {
    if (!item.targetEquipmentId) return;
    onSelectEquipment(item.targetEquipmentId);
    onClose();
  };

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-stone-950/85 p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-stone-700 bg-stone-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <BookMarked className="h-5 w-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-stone-50 truncate">
                دليل أسماء المكونات والرموز ({COMPONENTS_AND_SYMBOLS_GUIDE.length})
              </h2>
              <p className="text-[11px] text-stone-400">
                اسم ومعنى وفائدة كل رمز وعنصر في المحطة، الـ PLC، المضخات، الضاغطات، الصمامات والسويج گير
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer shrink-0"
            aria-label="إغلاق دليل المكونات والرموز"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search Input & Category Filters */}
        <div className="border-b border-stone-800 bg-stone-950/60 px-3 sm:px-4 py-2.5 space-y-2">
          <div className="flex items-center gap-2 rounded-xl border border-stone-700 bg-stone-900 px-3 py-2 focus-within:border-emerald-500">
            <Search className="h-4 w-4 text-emerald-400 shrink-0" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="ابحث بالرمز أو الاسم مثل: MOV-005، ATO، PDT، PO، TE1، VSD، طوافة..."
              className="w-full bg-transparent text-xs sm:text-sm text-stone-100 placeholder-stone-400 focus:outline-none"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                className="rounded-md p-0.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
                aria-label="مسح البحث"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {GUIDE_CATEGORIES.map((cat) => {
              const count = categoryCounts[cat.id] ?? 0;
              const selected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    selected
                      ? 'border-emerald-500 bg-emerald-950/75 text-emerald-200'
                      : 'border-stone-700/80 bg-stone-900 text-stone-300 hover:border-stone-500'
                  }`}
                >
                  {cat.labelAr} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Entries List */}
        <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-4 space-y-2">
          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-6 text-center text-xs text-stone-400">
              لا توجد نتائج مطابقة لـ «{searchText}» — جرّب رمزاً آخر أو اضغط «الكل».
            </div>
          ) : (
            filteredItems.map((item) => {
              const isExpanded = expandedId === item.id || filteredItems.length === 1;
              const catLabel = CATEGORY_LABEL_MAP.get(item.category) ?? '';
              return (
                <div
                  key={item.id}
                  ref={expandedId === item.id ? expandedRef : null}
                  className={`rounded-xl border transition-colors ${
                    isExpanded
                      ? 'border-emerald-600/75 bg-stone-950/90'
                      : 'border-stone-800 bg-stone-950/55 hover:border-stone-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(expandedId === item.id ? '' : item.id)}
                    className="flex w-full items-start justify-between gap-2.5 px-3.5 py-2.5 text-right cursor-pointer"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          dir="ltr"
                          className="rounded-md border border-amber-500/40 bg-amber-950/45 px-2 py-0.5 font-mono-num text-[11px] font-bold text-amber-300"
                        >
                          {item.code}
                        </span>
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${CATEGORY_ACCENT[item.category]}`}
                        >
                          {catLabel}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-stone-100">
                        {item.nameAr}
                      </div>
                      {!isExpanded && (
                        <div className="text-[11px] text-stone-400 line-clamp-1">
                          {item.meaningAr} — {item.benefitAr}
                        </div>
                      )}
                    </div>
                    <ChevronDown
                      className={`mt-1 h-4 w-4 shrink-0 text-stone-400 transition-transform ${
                        isExpanded ? 'rotate-180 text-emerald-400' : ''
                      }`}
                    />
                  </button>

                  {isExpanded && (
                    <div className="border-t border-stone-800 px-3.5 pb-3.5 pt-2.5 space-y-2 text-xs text-right">
                      <div className="rounded-lg border border-stone-800 bg-stone-900/75 px-3 py-2">
                        <span className="font-bold text-sky-300">معنى الرمز: </span>
                        <span dir="ltr" className="inline-block font-mono-num text-stone-100">
                          {item.meaningAr}
                        </span>
                      </div>

                      <div>
                        <span className="font-bold text-emerald-300">الوظيفة والفائدة: </span>
                        <span className="text-stone-200 leading-relaxed">{item.benefitAr}</span>
                      </div>

                      <div>
                        <span className="font-bold text-amber-300">الموقع في المحطة: </span>
                        <span className="text-stone-300">{item.locationAr}</span>
                      </div>

                      {item.targetEquipmentId && (
                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleJump(item)}
                            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-stone-950 hover:bg-emerald-400 cursor-pointer"
                          >
                            <MapPin className="h-4 w-4" />
                            <span>عرض موقعه في المحطة 3D</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
