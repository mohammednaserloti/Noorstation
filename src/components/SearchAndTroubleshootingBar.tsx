import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { getAllSearchableEquipment } from '../data/equipmentCatalog';
import { TROUBLESHOOTING_ITEMS } from '../data/troubleshootingData';
import { SimulationState } from '../scene/types';
import { answerWithLocalSmartAssistant } from '../utils/localSmartAssistant';

interface SearchAndTroubleshootingBarProps {
  sim: SimulationState;
  onSelectEquipment: (equipmentId: string) => void;
  onOpenTroubleshooting: (problemId?: string | null) => void;
}

function normalizeArabic(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

function resolveAiSearchUrl(): string {
  const customBase = (import.meta.env.VITE_AI_API_URL as string | undefined)?.trim();
  if (customBase && customBase.startsWith('https://')) {
    return `${customBase.replace(/\/+$/, '')}/api/search-ai`;
  }
  return '/api/search-ai';
}

export const SearchAndTroubleshootingBar: React.FC<SearchAndTroubleshootingBarProps> = ({
  sim,
  onSelectEquipment,
  onOpenTroubleshooting,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [aiSource, setAiSource] = useState<'remote' | 'local' | null>(null);
  const [aiMatchedProblemId, setAiMatchedProblemId] = useState<string | null>(null);
  const [aiMatchedEquipmentId, setAiMatchedEquipmentId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiRequestedQuery, setAiRequestedQuery] = useState<string>('');
  const [dropdownMaxH, setDropdownMaxH] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);
  const lastCompletedQueryRef = useRef<string>('');
  const simRef = useRef<SimulationState>(sim);
  simRef.current = sim;

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpanded(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (expanded) {
      window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 40);
      const updateDropdownHeight = () => {
        const vh = window.visualViewport?.height ?? window.innerHeight;
        setDropdownMaxH(Math.max(150, Math.round(vh - 74)));
      };
      updateDropdownHeight();
      const vv = window.visualViewport;
      vv?.addEventListener('resize', updateDropdownHeight);
      window.addEventListener('resize', updateDropdownHeight);
      return () => {
        vv?.removeEventListener('resize', updateDropdownHeight);
        window.removeEventListener('resize', updateDropdownHeight);
      };
    }
    setDropdownMaxH(null);
    return undefined;
  }, [expanded]);

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
    };
  }, []);

  const equipmentList = useMemo(() => getAllSearchableEquipment(sim), [sim]);

  const { matchedProblems, matchedEquipment } = useMemo(() => {
    const q = normalizeArabic(query);
    if (!q) {
      return {
        matchedProblems: TROUBLESHOOTING_ITEMS.slice(0, 4),
        matchedEquipment: equipmentList.slice(0, 4),
      };
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    const hasAllTokens = (text: string) => {
      const norm = normalizeArabic(text);
      return tokens.every((tk) => norm.includes(tk));
    };

    const problems = TROUBLESHOOTING_ITEMS.filter((item) =>
      hasAllTokens(
        `${item.titleAr} ${item.titleEn} ${item.symptomsAr.join(' ')} ${item.causesAr.join(' ')} ${item.treatmentStepsAr.join(' ')}`,
      ),
    );
    const equipment = equipmentList.filter((eq) => hasAllTokens(eq.keywords));
    return {
      matchedProblems: problems.slice(0, 6),
      matchedEquipment: equipment.slice(0, 8),
    };
  }, [query, equipmentList]);

  const trimmedQuery = query.trim();
  const hasNoLocalMatches =
    trimmedQuery.length >= 2 && matchedProblems.length === 0 && matchedEquipment.length === 0;

  const isStandaloneWithoutBackend =
    Capacitor.isNativePlatform() && resolveAiSearchUrl() === '/api/search-ai';

  const applyLocalAssistant = useCallback((cleanQuery: string) => {
    const local = answerWithLocalSmartAssistant(cleanQuery, simRef.current);
    lastCompletedQueryRef.current = cleanQuery;
    setAiAnswer(local.answer);
    setAiSource('local');
    setAiMatchedProblemId(local.matchedProblemId ?? null);
    setAiMatchedEquipmentId(local.matchedEquipmentId ?? null);
    setAiError(null);
    setAiLoading(false);
  }, []);

  const runAiSearch = useCallback(async (targetQuery: string, force = false) => {
    const clean = targetQuery.trim();
    if (clean.length < 2) return;
    if (!force && lastCompletedQueryRef.current === clean) return;

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setAiRequestedQuery(clean);
    setAiLoading(true);
    setAiError(null);
    setAiAnswer(null);
    setAiSource(null);
    setAiMatchedProblemId(null);
    setAiMatchedEquipmentId(null);

    const url = resolveAiSearchUrl();
    if (Capacitor.isNativePlatform() && url === '/api/search-ai') {
      applyLocalAssistant(clean);
      return;
    }

    const timeoutId = window.setTimeout(() => controller.abort(), 14000);
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: clean }),
        signal: controller.signal,
      });

      const contentType = resp.headers.get('content-type') || '';
      const data = contentType.includes('application/json')
        ? ((await resp.json().catch(() => ({}))) as { answer?: string; error?: string })
        : {};

      if (!resp.ok) {
        // Static hosting with no /api backend (plain HTML 404) -> fall back to local smart assistant
        if (resp.status === 404 && !contentType.includes('application/json')) {
          if (!controller.signal.aborted) {
            applyLocalAssistant(clean);
          }
          return;
        }
        // Surface real upstream errors (e.g. 429 rate limit, 401/403 key error, 503 missing key)
        if (!controller.signal.aborted) {
          const local = answerWithLocalSmartAssistant(clean, simRef.current);
          setAiAnswer(local.answer);
          setAiSource('local');
          setAiMatchedProblemId(local.matchedProblemId ?? null);
          setAiMatchedEquipmentId(local.matchedEquipmentId ?? null);
          setAiError(data.error || 'تعذر الاتصال بخدمة الذكاء الاصطناعي حالياً.');
          setAiLoading(false);
        }
        return;
      }

      const answerText = (data.answer || '').trim();
      if (!answerText) {
        if (!controller.signal.aborted) {
          setAiError('لم يصل رد واضح من خدمة الذكاء الاصطناعي، أعد المحاولة.');
          setAiLoading(false);
        }
        return;
      }

      if (!controller.signal.aborted) {
        lastCompletedQueryRef.current = clean;
        setAiAnswer(answerText);
        setAiSource('remote');
        setAiError(null);
        setAiLoading(false);
      }
    } catch (err: unknown) {
      if (controller.signal.aborted && activeAbortRef.current !== controller) {
        return;
      }
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const local = answerWithLocalSmartAssistant(clean, simRef.current);
      setAiAnswer(local.answer);
      setAiSource('local');
      setAiMatchedProblemId(local.matchedProblemId ?? null);
      setAiMatchedEquipmentId(local.matchedEquipmentId ?? null);
      setAiError(
        isAbort
          ? 'انتهت مهلة الاتصال بالخادم — تم عرض الإجابة المحلية الفورية.'
          : 'تعذر الوصول إلى الخادم — تم عرض الإجابة المحلية الفورية.',
      );
      setAiLoading(false);
    } finally {
      window.clearTimeout(timeoutId);
    }
  }, [applyLocalAssistant]);

  // Reset AI state when user clears or changes query significantly
  useEffect(() => {
    if (!trimmedQuery) {
      activeAbortRef.current?.abort();
      lastCompletedQueryRef.current = '';
      setAiRequestedQuery('');
      setAiLoading(false);
      setAiAnswer(null);
      setAiSource(null);
      setAiMatchedProblemId(null);
      setAiMatchedEquipmentId(null);
      setAiError(null);
      return;
    }

    if (aiRequestedQuery && aiRequestedQuery !== trimmedQuery) {
      activeAbortRef.current?.abort();
      setAiLoading(false);
      setAiAnswer(null);
      setAiSource(null);
      setAiMatchedProblemId(null);
      setAiMatchedEquipmentId(null);
      setAiError(null);
    }
  }, [trimmedQuery, aiRequestedQuery]);

  // While typing, ONLY show the instant local smart assistant (never spam remote Gemini API on keystrokes)
  useEffect(() => {
    if (!expanded || !hasNoLocalMatches) return;
    if (aiRequestedQuery === trimmedQuery && (aiLoading || aiAnswer || aiError)) return;

    const timer = window.setTimeout(() => {
      setAiRequestedQuery(trimmedQuery);
      applyLocalAssistant(trimmedQuery);
    }, 280);

    return () => {
      window.clearTimeout(timer);
    };
  }, [expanded, hasNoLocalMatches, trimmedQuery, aiRequestedQuery, aiLoading, aiAnswer, aiError, applyLocalAssistant]);

  const showAiPanel =
    trimmedQuery.length >= 2 &&
    (hasNoLocalMatches || aiLoading || Boolean(aiAnswer) || Boolean(aiError));

  if (!expanded) {
    return (
      <div ref={wrapRef} className="relative flex items-center">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-sky-700/70 bg-stone-900/92 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-semibold text-sky-200 hover:border-sky-400 hover:bg-stone-800 transition-colors whitespace-nowrap cursor-pointer"
          title="بحث عن معدة أو عطل والمشاكل التشغيلية"
          aria-label="بحث والمشاكل التشغيلية"
        >
          <Search className="h-4 w-4 text-sky-400 shrink-0" />
          <span className="hidden sm:inline">بحث والمشاكل</span>
        </button>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="relative flex items-center">
      {/* Expanded Search Box + Adjacent Arrow Button to Open Troubleshooting List */}
      <div className="flex h-[40px] items-center gap-1 rounded-xl border border-sky-500/80 bg-stone-900/96 pr-2 pl-1 shadow-xl">
        <Search className="h-4 w-4 shrink-0 text-sky-400" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && trimmedQuery.length >= 2) {
              e.preventDefault();
              void runAiSearch(trimmedQuery, true);
            }
          }}
          placeholder="ابحث عن معدة، عطل، أو اسأل..."
          className="w-[155px] sm:w-[220px] md:w-[250px] bg-transparent text-xs text-stone-100 placeholder-stone-400 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="مسح البحث"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Adjacent Arrow to Open All Operational Problems Modal */}
        <button
          type="button"
          onClick={() => {
            setExpanded(false);
            onOpenTroubleshooting(null);
          }}
          className="flex h-[30px] items-center gap-1 rounded-lg border border-sky-600/70 bg-sky-950/80 px-2 text-[11px] font-bold text-sky-200 hover:bg-sky-900 cursor-pointer shrink-0"
          title="فتح قائمة المشاكل التشغيلية وعلاجها"
          aria-label="فتح المشاكل التشغيلية وعلاجها"
        >
          <span className="hidden md:inline">المشاكل</span>
          <ChevronDown className="h-3.5 w-3.5 text-sky-300" />
        </button>

        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
          aria-label="إغلاق شريط البحث"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Results Dropdown */}
      <div
        role="listbox"
        aria-label="نتائج البحث والمشاكل"
        style={dropdownMaxH ? { maxHeight: `${dropdownMaxH}px` } : undefined}
        className="fixed top-[58px] left-3 right-3 sm:left-auto sm:right-auto sm:w-[370px] z-30 max-h-[65vh] overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-stone-700 bg-stone-900/98 p-2.5 shadow-2xl space-y-2"
      >
        <button
          type="button"
          onClick={() => {
            setExpanded(false);
            onOpenTroubleshooting(null);
          }}
          className="flex w-full items-center justify-between rounded-xl border border-sky-700/70 bg-sky-950/45 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-900/60 cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-sky-400" />
            <span>فتح دليل المشاكل التشغيلية وعلاجها ({TROUBLESHOOTING_ITEMS.length})</span>
          </div>
          <ChevronDown className="h-4 w-4 text-sky-300" />
        </button>

        {/* Manual AI Search Trigger Even When Local Matches Exist */}
        {trimmedQuery.length >= 2 && !showAiPanel && (
          <button
            type="button"
            onClick={() => void runAiSearch(trimmedQuery, true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-600/70 bg-violet-950/45 px-3 py-2 text-xs font-bold text-violet-200 hover:bg-violet-900/60 cursor-pointer transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5 text-violet-300 shrink-0" />
            <span>اسأل الذكاء الاصطناعي عن «{trimmedQuery}»</span>
          </button>
        )}

        {showAiPanel && (
          <div className="rounded-xl border border-violet-700/60 bg-violet-950/35 p-3 space-y-2 text-right">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-violet-200">
                <Sparkles className="h-3.5 w-3.5 text-violet-300 shrink-0" />
                <span>المساعد الذكي للمحطة</span>
              </div>
              {!aiLoading && aiSource && (
                <span className="text-[10px] text-violet-300/80">
                  {aiSource === 'remote' ? 'متصل بالخادم' : 'إجابة محلية فورية'}
                </span>
              )}
              {!aiLoading && aiError && (
                <button
                  type="button"
                  onClick={() => void runAiSearch(trimmedQuery, true)}
                  className="flex items-center gap-1 rounded-md border border-violet-500/50 bg-violet-900/50 px-2 py-0.5 text-[10px] font-bold text-violet-100 hover:bg-violet-800 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>إعادة المحاولة</span>
                </button>
              )}
            </div>

            {aiLoading && (
              <div className="flex items-center gap-2 text-xs text-stone-300">
                <Loader2 className="h-4 w-4 animate-spin text-violet-300 shrink-0" />
                <span>جاري البحث عن أفضل إجابة لـ «{trimmedQuery}»…</span>
              </div>
            )}

            {!aiLoading && aiAnswer && (
              <div className="space-y-2">
                <p className="text-xs leading-relaxed text-stone-100 whitespace-pre-line">
                  {aiAnswer}
                </p>
                {(aiMatchedEquipmentId || aiMatchedProblemId) && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {aiMatchedEquipmentId && (
                      <button
                        type="button"
                        onClick={() => {
                          setExpanded(false);
                          onSelectEquipment(aiMatchedEquipmentId);
                        }}
                        className="flex items-center gap-1 rounded-lg border border-emerald-600/70 bg-emerald-950/55 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-900/70 cursor-pointer"
                      >
                        <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                        <span>عرض المعدة في 3D</span>
                      </button>
                    )}
                    {aiMatchedProblemId && (
                      <button
                        type="button"
                        onClick={() => {
                          setExpanded(false);
                          onOpenTroubleshooting(aiMatchedProblemId);
                        }}
                        className="flex items-center gap-1 rounded-lg border border-amber-600/70 bg-amber-950/55 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-900/70 cursor-pointer"
                      >
                        <Wrench className="h-3.5 w-3.5 text-amber-400" />
                        <span>فتح دليل العلاج</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {!aiLoading && aiError && (
              <div className="flex items-start gap-2 text-xs text-amber-200 rounded-lg border border-amber-600/40 bg-amber-950/35 p-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                <span className="leading-relaxed">{aiError}</span>
              </div>
            )}

            {!aiLoading && aiSource === 'local' && !isStandaloneWithoutBackend && (
              <button
                type="button"
                onClick={() => void runAiSearch(trimmedQuery, true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-violet-500/50 bg-violet-900/45 px-2.5 py-1.5 text-[11px] font-bold text-violet-100 hover:bg-violet-800/60 cursor-pointer transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 text-violet-300 shrink-0" />
                <span>اسأل الذكاء المتصل بالإنترنت أيضاً</span>
              </button>
            )}
          </div>
        )}

        {matchedProblems.length > 0 && (
          <div className="space-y-1">
            <div className="px-1 text-[11px] font-bold text-amber-300">
              {query.trim() ? 'المشاكل والأعطال المطابقة' : 'مشاكل تشغيلية شائعة'}
            </div>
            {matchedProblems.map((prob) => (
              <button
                key={prob.id}
                type="button"
                onClick={() => {
                  setExpanded(false);
                  onOpenTroubleshooting(prob.id);
                }}
                className="w-full rounded-xl border border-stone-800 bg-stone-950/75 px-3 py-2 text-right hover:border-amber-500/70 hover:bg-stone-800 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-stone-100 min-w-0">
                    <Wrench className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span className="truncate">{prob.titleAr}</span>
                  </div>
                  <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                    عطل وعلاج
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-stone-400 line-clamp-1">
                  {prob.symptomsAr[0]}
                </p>
              </button>
            ))}
          </div>
        )}

        {matchedEquipment.length > 0 && (
          <div className="space-y-1">
            <div className="px-1 text-[11px] font-bold text-emerald-300">
              {query.trim() ? 'المعدات والوظائف المطابقة' : 'معدات المحطة'}
            </div>
            {matchedEquipment.map((eq) => (
              <button
                key={eq.id}
                type="button"
                onClick={() => {
                  setExpanded(false);
                  onSelectEquipment(eq.id);
                }}
                className="w-full rounded-xl border border-stone-800 bg-stone-950/75 px-3 py-2 text-right hover:border-emerald-500/70 hover:bg-stone-800 cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-stone-100 min-w-0">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span className="truncate">{eq.nameAr}</span>
                  </div>
                  <span className="shrink-0 rounded bg-stone-800 px-1.5 py-0.5 font-mono-num text-[10px] text-amber-300">
                    {eq.tagCode}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-stone-400 line-clamp-1">
                  {eq.functionAr}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
