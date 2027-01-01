import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SelectSheetOption {
  value: string;
  label: string;
  group?: string;
  keywords?: string;
  hint?: string;
}

interface CustomSelectSheetProps {
  value: string;
  onChange: (nextValue: string) => void;
  options: SelectSheetOption[];
  title: string;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  buttonClassName?: string;
  disabled?: boolean;
  ariaLabel?: string;
}

export const CustomSelectSheet: React.FC<CustomSelectSheetProps> = React.memo(
  ({
    value,
    onChange,
    options,
    title,
    placeholder = 'اختر من القائمة...',
    searchable = false,
    searchPlaceholder = 'ابحث بالاسم أو الرمز (مثل P-101, S2, MOV)...',
    buttonClassName = '',
    disabled = false,
    ariaLabel,
  }) => {
    const [open, setOpen] = useState(false);
    const [queryText, setQueryText] = useState('');
    const searchRef = useRef<HTMLInputElement>(null);

    const selected = useMemo(
      () => options.find((opt) => opt.value === value),
      [options, value],
    );

    useEffect(() => {
      if (open) {
        setQueryText('');
        if (searchable) {
          const timer = window.setTimeout(() => searchRef.current?.focus(), 60);
          return () => window.clearTimeout(timer);
        }
      }
      return undefined;
    }, [open, searchable]);

    const filtered = useMemo(() => {
      const q = queryText.trim().toLowerCase();
      if (!q) return options;
      return options.filter(
        (opt) =>
          opt.label.toLowerCase().includes(q) ||
          (opt.group && opt.group.toLowerCase().includes(q)) ||
          (opt.keywords && opt.keywords.toLowerCase().includes(q)),
      );
    }, [options, queryText]);

    const grouped = useMemo(() => {
      const map = new Map<string, SelectSheetOption[]>();
      for (const opt of filtered) {
        const key = opt.group || '';
        const list = map.get(key);
        if (list) list.push(opt);
        else map.set(key, [opt]);
      }
      return Array.from(map.entries());
    }, [filtered]);

    return (
      <>
        <button
          type="button"
          disabled={disabled}
          aria-label={ariaLabel || title}
          onClick={() => setOpen(true)}
          className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl border border-stone-700 bg-stone-950 px-3 text-right text-xs font-bold text-stone-100 transition-colors hover:border-amber-400/70 focus:border-amber-400 focus:outline-none disabled:opacity-50 cursor-pointer ${buttonClassName}`}
        >
          <span className="truncate">
            {selected ? selected.label : placeholder}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-amber-300" />
        </button>

        {open && (
          <div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[82dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-amber-500/45 bg-stone-950 text-stone-100 shadow-2xl"
            >
              {/* Handle bar for mobile */}
              <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-stone-700 sm:hidden" />

              {/* Header */}
              <div className="flex items-center justify-between gap-2 border-b border-stone-800 bg-stone-900 px-4 py-3">
                <h3 className="text-sm font-black text-amber-300 truncate">{title}</h3>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="إغلاق القائمة"
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-stone-300 hover:bg-red-900/70 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Search */}
              {searchable && (
                <div className="border-b border-stone-800 bg-stone-900/60 px-3 py-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                    <input
                      ref={searchRef}
                      type="text"
                      value={queryText}
                      onChange={(e) => setQueryText(e.target.value)}
                      placeholder={searchPlaceholder}
                      className="min-h-[40px] w-full rounded-xl border border-stone-700 bg-stone-950 pr-9 pl-8 text-xs text-white placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
                    />
                    {queryText && (
                      <button
                        type="button"
                        onClick={() => setQueryText('')}
                        aria-label="مسح البحث"
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Grouped Options */}
              <div className="flex-1 overflow-y-auto p-2.5 space-y-3 overscroll-contain">
                {filtered.length === 0 ? (
                  <div className="py-10 text-center text-xs text-stone-400">
                    ما لگينا معدة مطابقة للبحث. جرّب كلمة ثانية.
                  </div>
                ) : (
                  grouped.map(([groupName, items]) => (
                    <div key={groupName || '__default'} className="space-y-1">
                      {groupName && (
                        <div className="sticky top-0 z-10 rounded-lg bg-stone-900/95 px-2.5 py-1 text-[11px] font-black text-sky-300 border border-stone-800">
                          {groupName}
                        </div>
                      )}
                      <div className="space-y-1">
                        {items.map((opt) => {
                          const isSelected = opt.value === value;
                          return (
                            <button
                              key={`${groupName}-${opt.value || '__empty'}`}
                              type="button"
                              onClick={() => {
                                onChange(opt.value);
                                setOpen(false);
                              }}
                              className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-right text-xs font-bold transition-colors cursor-pointer ${
                                isSelected
                                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                  : 'border-stone-800/80 bg-stone-900/70 text-stone-200 hover:border-stone-600 hover:bg-stone-800'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="truncate">{opt.label}</div>
                                {opt.hint && (
                                  <div className="text-[10px] font-normal text-stone-400 mt-0.5 truncate">
                                    {opt.hint}
                                  </div>
                                )}
                              </div>
                              {isSelected && (
                                <Check className="h-4 w-4 shrink-0 text-amber-400" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </>
    );
  },
);
