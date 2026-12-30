import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  AlertCircle,
  BookMarked,
  BookOpen,
  ChevronDown,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { getAllSearchableEquipment, type SearchableEquipmentEntry } from '../data/equipmentCatalog';
import {
  COMPONENTS_AND_SYMBOLS_GUIDE,
  type GuideEntry,
} from '../data/componentsAndSymbolsGuide';
import { TROUBLESHOOTING_ITEMS, type TroubleshootingItem } from '../data/troubleshootingData';
import { SimulationState } from '../scene/types';
import { answerWithLocalSmartAssistant } from '../utils/localSmartAssistant';

interface SearchAndTroubleshootingBarProps {
  sim: SimulationState;
  onSelectEquipment: (equipmentId: string) => void;
  onOpenTroubleshooting: (problemId?: string | null) => void;
  onOpenSymbolsGuide: (entryId?: string | null, initialQuery?: string) => void;
  onOpenChange?: (open: boolean) => void;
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

interface IndexedProblem {
  item: TroubleshootingItem;
  haystack: string;
}

interface IndexedEquipment {
  item: SearchableEquipmentEntry;
  haystack: string;
}

interface IndexedGuide {
  item: GuideEntry;
  haystack: string;
}

interface StaticSearchIndex {
  problems: IndexedProblem[];
  equipment: IndexedEquipment[];
  guide: IndexedGuide[];
}

let cachedIndex: StaticSearchIndex | null = null;

/**
 * Builds the normalized search index ONCE lazily when Search is first opened.
 * Eliminates the old bottleneck of re-computing equipmentCatalog + normalizing
 * 3,000+ lines of Arabic text every simulation tick and every keystroke.
 */
function getStaticSearchIndex(): StaticSearchIndex {
  if (cachedIndex) return cachedIndex;

  const problems: IndexedProblem[] = TROUBLESHOOTING_ITEMS.map((item) => ({
    item,
    haystack: normalizeArabic(
      `${item.titleAr} ${item.titleEn} ${item.symptomsAr.join(' ')} ${item.causesAr.join(' ')} ${item.treatmentStepsAr.join(' ')}`,
    ),
  }));

  const equipment: IndexedEquipment[] = getAllSearchableEquipment().map((item) => ({
    item,
    haystack: normalizeArabic(item.keywords),
  }));

  const guide: IndexedGuide[] = COMPONENTS_AND_SYMBOLS_GUIDE.map((item) => ({
    item,
    haystack: normalizeArabic(
      `${item.code} ${item.nameAr} ${item.meaningAr} ${item.benefitAr} ${item.locationAr} ${item.keywords ?? ''}`,
    ),
  }));

  cachedIndex = { problems, equipment, guide };
  return cachedIndex;
}

export const DEFAULT_AI_API_BASE = 'https://mocnoor.ai.studio';
export const AI_SEARCH_MODEL = 'gemini-3.5-flash-lite';
export const AI_SEARCH_TIMEOUT_MS = 30000;

export function resolveAiApiBase(): string {
  const customBase = (import.meta.env.VITE_AI_API_URL as string | undefined)?.trim();
  if (customBase && customBase.startsWith('https://')) {
    return customBase.replace(/\/+$/, '');
  }
  return DEFAULT_AI_API_BASE;
}

export function resolveAiHealthUrl(): string {
  return `${resolveAiApiBase()}/api/health`;
}

export function resolveAiSearchUrl(): string {
  return `${resolveAiApiBase()}/api/search-ai`;
}

export interface ClassifiedFetchError {
  kind: 'timeout' | 'offline' | 'cors_or_network' | 'network';
  categoryAr: string;
  hintAr: string;
  errName: string;
  errMsg: string;
  formatted: string;
}

export function classifyAiFetchError(
  err: unknown,
  url: string,
  didTimeout: boolean,
  timeoutMs = AI_SEARCH_TIMEOUT_MS,
): ClassifiedFetchError {
  const errName = err instanceof Error ? err.name : 'Error';
  const errMsg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const isCrossOrigin = url.startsWith('https://') || url.startsWith('http://');
  const isLikelyCorsOrBlocked =
    !didTimeout &&
    !isOffline &&
    isCrossOrigin &&
    (errName === 'TypeError' || /failed to fetch|load failed|networkerror|cors/i.test(errMsg));

  let kind: ClassifiedFetchError['kind'] = 'network';
  let categoryAr = 'خطأ شبكة';
  let hintAr = '';
  if (didTimeout) {
    kind = 'timeout';
    categoryAr = `انتهت مهلة الاتصال (${Math.round(timeoutMs / 1000)}s)`;
    hintAr = 'السيرفر ما رد بالوقت المحدد (قد يكون نايم أو ثقيل أو محجوب بالشبكة).';
  } else if (isOffline) {
    kind = 'offline';
    categoryAr = 'لا يوجد اتصال بالإنترنت';
    hintAr = 'تأكد من تشغيل البيانات أو الواي فاي.';
  } else if (isLikelyCorsOrBlocked) {
    kind = 'cors_or_network';
    categoryAr = 'خطأ CORS أو منع اتصال بالنطاق / فشل شبكة';
    hintAr = 'المتصفح/WebView منع الطلب أو تعذر الوصول للخادم أو شهادة SSL.';
  }

  const formatted = [`${categoryAr} — ${url}`, hintAr, `${errName}: ${errMsg}`]
    .filter(Boolean)
    .join('\n');

  return { kind, categoryAr, hintAr, errName, errMsg, formatted };
}

interface GroundedSource {
  url: string;
  title?: string;
}

function isSafeExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const SearchAndTroubleshootingBar: React.FC<SearchAndTroubleshootingBarProps> = ({
  sim,
  onSelectEquipment,
  onOpenTroubleshooting,
  onOpenSymbolsGuide,
  onOpenChange,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [aiSources, setAiSources] = useState<GroundedSource[]>([]);
  const [aiGrounded, setAiGrounded] = useState(false);
  const [aiSource, setAiSource] = useState<'remote' | 'local' | null>(null);
  const [aiMatchedProblemId, setAiMatchedProblemId] = useState<string | null>(null);
  const [aiMatchedEquipmentId, setAiMatchedEquipmentId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiForQuery, setAiForQuery] = useState<string>('');
  const [modalMaxH, setModalMaxH] = useState<number | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);
  const lastRemoteQueryRef = useRef<string>('');
  const simRef = useRef<SimulationState>(sim);
  simRef.current = sim;

  const setExpandedState = useCallback(
    (next: boolean) => {
      setExpanded(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!expanded) {
      setModalMaxH(null);
      return undefined;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpandedState(false);
    };
    const updateHeight = () => {
      const vh = window.visualViewport?.height ?? window.innerHeight;
      setModalMaxH(Math.max(220, Math.round(vh * 0.84)));
    };

    updateHeight();
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 60);

    const vv = window.visualViewport;
    vv?.addEventListener('resize', updateHeight);
    window.addEventListener('resize', updateHeight);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      vv?.removeEventListener('resize', updateHeight);
      window.removeEventListener('resize', updateHeight);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [expanded, setExpandedState]);

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
    };
  }, []);

  const searchResults = useMemo(() => {
    if (!expanded) {
      return {
        matchedProblems: [] as TroubleshootingItem[],
        matchedEquipment: [] as SearchableEquipmentEntry[],
        matchedGuideEntries: [] as GuideEntry[],
      };
    }

    const idx = getStaticSearchIndex();
    const q = normalizeArabic(deferredQuery);
    if (!q) {
      return {
        matchedProblems: idx.problems.slice(0, 4).map((p) => p.item),
        matchedEquipment: idx.equipment.slice(0, 4).map((e) => e.item),
        matchedGuideEntries: [] as GuideEntry[],
      };
    }

    const tokens = q.split(/\s+/).filter(Boolean);
    const matchesAll = (haystack: string) => tokens.every((tk) => haystack.includes(tk));

    const matchedProblems: TroubleshootingItem[] = [];
    for (let i = 0; i < idx.problems.length && matchedProblems.length < 6; i++) {
      if (matchesAll(idx.problems[i].haystack)) matchedProblems.push(idx.problems[i].item);
    }

    const matchedEquipment: SearchableEquipmentEntry[] = [];
    for (let i = 0; i < idx.equipment.length && matchedEquipment.length < 8; i++) {
      if (matchesAll(idx.equipment[i].haystack)) matchedEquipment.push(idx.equipment[i].item);
    }

    const matchedGuideEntries: GuideEntry[] = [];
    for (let i = 0; i < idx.guide.length && matchedGuideEntries.length < 6; i++) {
      if (matchesAll(idx.guide[i].haystack)) matchedGuideEntries.push(idx.guide[i].item);
    }

    return { matchedProblems, matchedEquipment, matchedGuideEntries };
  }, [expanded, deferredQuery]);

  const { matchedProblems, matchedEquipment, matchedGuideEntries } = searchResults;
  const trimmedQuery = deferredQuery.trim();
  const hasNoLocalMatches =
    trimmedQuery.length >= 2 &&
    matchedProblems.length === 0 &&
    matchedEquipment.length === 0 &&
    matchedGuideEntries.length === 0;

  const isStandaloneWithoutBackend =
    Capacitor.isNativePlatform() && resolveAiSearchUrl() === '/api/search-ai';

  const applyLocalAssistant = useCallback((cleanQuery: string) => {
    const local = answerWithLocalSmartAssistant(cleanQuery, simRef.current);
    setAiForQuery(cleanQuery);
    setAiAnswer(local.answer);
    setAiSources([]);
    setAiGrounded(false);
    setAiSource('local');
    setAiMatchedProblemId(local.matchedProblemId ?? null);
    setAiMatchedEquipmentId(local.matchedEquipmentId ?? null);
    setAiError(null);
    setAiLoading(false);
  }, []);

  const runAiSearch = useCallback(
    async (targetQuery: string, force = false) => {
      const clean = targetQuery.trim();
      if (clean.length < 2) return;
      if (!force && lastRemoteQueryRef.current === clean) return;

      activeAbortRef.current?.abort();
      const controller = new AbortController();
      activeAbortRef.current = controller;

      setAiForQuery(clean);
      setAiLoading(true);
      setAiError(null);
      if (force) {
        setAiAnswer(null);
        setAiSources([]);
        setAiGrounded(false);
        setAiSource(null);
        setAiMatchedProblemId(null);
        setAiMatchedEquipmentId(null);
      }

      const url = resolveAiSearchUrl();
      if (!isOnline || (Capacitor.isNativePlatform() && url === '/api/search-ai')) {
        applyLocalAssistant(clean);
        return;
      }

      console.log('[AI Search]', { endpoint: url, model: AI_SEARCH_MODEL });

      let didTimeout = false;
      const timeoutId = window.setTimeout(() => {
        didTimeout = true;
        controller.abort();
      }, AI_SEARCH_TIMEOUT_MS);
      try {
        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: clean }),
          signal: controller.signal,
        });

        const contentType = resp.headers.get('content-type') || '';
        const rawBody = await resp.text().catch(() => '');
        let data: {
          answer?: string;
          sources?: GroundedSource[];
          grounded?: boolean;
          error?: string;
          detail?: string;
          status?: number;
          model?: string;
          endpoint?: string;
        } = {};
        if (contentType.includes('application/json') && rawBody) {
          try {
            data = JSON.parse(rawBody) as typeof data;
          } catch {
            data = {};
          }
        }

        const effectiveModel = data.model || AI_SEARCH_MODEL;
        console.log('[AI Search Response]', {
          endpoint: url,
          status: resp.status,
          model: effectiveModel,
        });

        if (!resp.ok) {
          if (!controller.signal.aborted) {
            const parts = [`HTTP ${resp.status}`];
            if (data.error) parts.push(data.error);
            if (data.detail && data.detail !== data.error) parts.push(data.detail);
            if (!data.error && !data.detail) {
              const snippet = rawBody.trim().slice(0, 600);
              parts.push(snippet || resp.statusText || 'Unknown HTTP error');
            }
            const fullError = parts.join('\n');
            console.error('[AI Search Error]', {
              endpoint: url,
              model: effectiveModel,
              status: resp.status,
              error: fullError,
            });
            const local = answerWithLocalSmartAssistant(clean, simRef.current);
            setAiAnswer(local.answer);
            setAiSources([]);
            setAiGrounded(false);
            setAiSource('local');
            setAiMatchedProblemId(local.matchedProblemId ?? null);
            setAiMatchedEquipmentId(local.matchedEquipmentId ?? null);
            setAiError(fullError);
            setAiLoading(false);
          }
          return;
        }

        const answerText = (data.answer || '').trim();
        if (!answerText) {
          if (!controller.signal.aborted) {
            const emptyMsg = data.detail
              ? `HTTP ${resp.status}\n${data.detail}`
              : `HTTP ${resp.status}\nلم يصل نص جواب من الخادم (${url}).\n${rawBody.trim().slice(0, 400)}`;
            setAiError(emptyMsg.trim());
            setAiLoading(false);
          }
          return;
        }

        const safeSources = Array.isArray(data.sources)
          ? data.sources.filter(
              (s): s is GroundedSource =>
                Boolean(s && typeof s.url === 'string' && isSafeExternalUrl(s.url)),
            )
          : [];

        if (!controller.signal.aborted) {
          lastRemoteQueryRef.current = clean;
          setAiForQuery(clean);
          setAiAnswer(answerText);
          setAiSources(safeSources);
          setAiGrounded(Boolean(data.grounded || safeSources.length > 0));
          setAiSource('remote');
          setAiError(null);
          setAiLoading(false);
        }
      } catch (err: unknown) {
        if (controller.signal.aborted && !didTimeout && activeAbortRef.current !== controller) {
          return;
        }
        const classified = classifyAiFetchError(err, url, didTimeout, AI_SEARCH_TIMEOUT_MS);
        const fullError = classified.formatted;

        console.error('[AI Search Error]', {
          endpoint: url,
          model: AI_SEARCH_MODEL,
          kind: classified.kind,
          timeout: didTimeout,
          offline: classified.kind === 'offline',
          likelyCorsOrBlocked: classified.kind === 'cors_or_network',
          error: fullError,
        });
        const local = answerWithLocalSmartAssistant(clean, simRef.current);
        setAiAnswer(local.answer);
        setAiSources([]);
        setAiGrounded(false);
        setAiSource('local');
        setAiMatchedProblemId(local.matchedProblemId ?? null);
        setAiMatchedEquipmentId(local.matchedEquipmentId ?? null);
        setAiError(fullError);
        setAiLoading(false);
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    [applyLocalAssistant, isOnline],
  );

  // Keep instant local preview first, then automatically upgrade via Gemini + Google Search when online
  useEffect(() => {
    if (!expanded || !hasNoLocalMatches) return undefined;
    if (aiForQuery === trimmedQuery) return undefined;

    const canCallRemote =
      isOnline && !isStandaloneWithoutBackend && trimmedQuery.length >= 3;

    const timer = window.setTimeout(() => {
      if (canCallRemote) {
        const local = answerWithLocalSmartAssistant(trimmedQuery, simRef.current);
        setAiForQuery(trimmedQuery);
        setAiAnswer(local.answer);
        setAiSources([]);
        setAiGrounded(false);
        setAiSource('local');
        setAiMatchedProblemId(local.matchedProblemId ?? null);
        setAiMatchedEquipmentId(local.matchedEquipmentId ?? null);
        setAiError(null);
        void runAiSearch(trimmedQuery, false);
      } else {
        applyLocalAssistant(trimmedQuery);
      }
    }, 550);

    return () => window.clearTimeout(timer);
  }, [
    expanded,
    hasNoLocalMatches,
    trimmedQuery,
    aiForQuery,
    isOnline,
    isStandaloneWithoutBackend,
    applyLocalAssistant,
    runAiSearch,
  ]);

  const showAiPanel =
    trimmedQuery.length >= 2 &&
    (hasNoLocalMatches || (aiForQuery === trimmedQuery && (aiLoading || Boolean(aiAnswer) || Boolean(aiError))));

  const handleClose = () => {
    activeAbortRef.current?.abort();
    setExpandedState(false);
  };

  return (
    <>
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => setExpandedState(true)}
          className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-sky-700/70 bg-stone-900/92 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-semibold text-sky-200 hover:border-sky-400 hover:bg-stone-800 transition-colors whitespace-nowrap cursor-pointer"
          title="بحث عن معدة أو عطل والمشاكل التشغيلية"
          aria-label="بحث والمشاكل التشغيلية"
        >
          <Search className="h-4 w-4 text-sky-400 shrink-0" />
          <span className="hidden sm:inline">بحث والمشاكل</span>
        </button>
      </div>

      {/* Centered Search Modal in the middle of the screen for effortless typing & zero lag */}
      {expanded && (
        <div
          dir="rtl"
          onClick={handleClose}
          className="pointer-events-auto fixed inset-0 z-50 flex items-start justify-center bg-black/75 pt-[8vh] sm:pt-[12vh] px-3 sm:px-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={modalMaxH ? { maxHeight: `${modalMaxH}px` } : undefined}
            className="flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-sky-500/70 bg-stone-950 shadow-2xl"
          >
            {/* Spacious Centered Search Input Bar */}
            <div className="shrink-0 flex items-center gap-2 border-b border-stone-800 bg-stone-900 px-3 py-2.5">
              <Search className="h-5 w-5 shrink-0 text-sky-400" />
              <input
                ref={inputRef}
                type="text"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && query.trim().length >= 2) {
                    e.preventDefault();
                    void runAiSearch(query.trim(), true);
                  }
                }}
                placeholder="ابحث عن معدة، رمز، عطل، أو اسأل..."
                className="flex-1 min-w-0 bg-transparent text-sm sm:text-base font-medium text-stone-100 placeholder-stone-400 focus:outline-none py-1"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setAiForQuery('');
                    setAiAnswer(null);
                    setAiError(null);
                    inputRef.current?.focus();
                  }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
                  aria-label="مسح البحث"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleClose}
                className="flex h-9 px-2.5 shrink-0 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-xs font-bold text-stone-200 hover:bg-stone-700 cursor-pointer"
                aria-label="إغلاق شريط البحث"
              >
                إغلاق
              </button>
            </div>

            {/* Scrollable Results List */}
            <div
              role="listbox"
              aria-label="نتائج البحث والمشاكل"
              className="flex-1 overflow-y-auto overscroll-contain touch-pan-y p-3 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onOpenTroubleshooting(null);
                  }}
                  className="flex items-center justify-between rounded-xl border border-sky-700/70 bg-sky-950/45 px-3 py-2.5 text-xs font-bold text-sky-200 hover:bg-sky-900/60 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <BookOpen className="h-4 w-4 text-sky-400 shrink-0" />
                    <span className="truncate">دليل المشاكل التشغيلية ({TROUBLESHOOTING_ITEMS.length})</span>
                  </div>
                  <ChevronDown className="h-4 w-4 text-sky-300 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onOpenSymbolsGuide(null, query.trim());
                  }}
                  className="flex items-center justify-between rounded-xl border border-emerald-700/70 bg-emerald-950/45 px-3 py-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-900/60 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <BookMarked className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span className="truncate">دليل المكونات والرموز ({COMPONENTS_AND_SYMBOLS_GUIDE.length})</span>
                  </div>
                  <ChevronDown className="h-4 w-4 text-emerald-300 shrink-0" />
                </button>
              </div>

              {/* Manual AI Search Trigger */}
              {trimmedQuery.length >= 2 && !showAiPanel && (
                <button
                  type="button"
                  onClick={() => void runAiSearch(trimmedQuery, true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-600/70 bg-violet-950/45 px-3 py-2.5 text-xs font-bold text-violet-200 hover:bg-violet-900/60 cursor-pointer transition-colors"
                >
                  {isOnline && !isStandaloneWithoutBackend ? (
                    <Globe className="h-4 w-4 text-violet-300 shrink-0" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-violet-300 shrink-0" />
                  )}
                  <span>
                    {isOnline && !isStandaloneWithoutBackend
                      ? `بحث موسّع بالذكاء والإنترنت عن «${trimmedQuery}»`
                      : `اسأل المساعد المحلي عن «${trimmedQuery}»`}
                  </span>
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
                      <span className="flex items-center gap-1 text-[10px] text-violet-300/85">
                        {aiSource === 'remote' ? (
                          <>
                            <Globe className="h-3 w-3 text-emerald-300" />
                            <span>{aiGrounded ? 'ذكاء + بحث ويب' : 'متصل بالإنترنت'}</span>
                          </>
                        ) : (
                          <span>إجابة محلية فورية</span>
                        )}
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
                      <span>جاري البحث بالذكاء والإنترنت عن «{trimmedQuery}»…</span>
                    </div>
                  )}

                  {aiAnswer && (
                    <div className="space-y-2">
                      <p className={`text-xs leading-relaxed whitespace-pre-line ${aiLoading ? 'text-stone-300' : 'text-stone-100'}`}>
                        {aiAnswer}
                      </p>
                      {aiSources.length > 0 && (
                        <div className="space-y-1 border-t border-violet-700/40 pt-2">
                          <div className="text-[10px] font-bold text-violet-300">
                            مصادر البحث من الإنترنت:
                          </div>
                          <div className="flex flex-col gap-1">
                            {aiSources.map((src, i) => (
                              <a
                                key={src.url}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1.5 rounded-lg border border-stone-700/70 bg-stone-950/60 px-2 py-1 text-[10px] text-sky-300 hover:border-sky-500/70 hover:text-sky-200 transition-colors"
                              >
                                <ExternalLink className="h-3 w-3 shrink-0" />
                                <span className="truncate">{src.title || `مصدر ${i + 1}`}</span>
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                      {(aiMatchedEquipmentId || aiMatchedProblemId) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {aiMatchedEquipmentId && (
                            <button
                              type="button"
                              onClick={() => {
                                handleClose();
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
                                handleClose();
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
                      <span dir="auto" className="leading-relaxed whitespace-pre-wrap break-words min-w-0 flex-1 select-text">
                        {aiError}
                      </span>
                    </div>
                  )}

                  {!aiLoading && aiSource === 'local' && !isStandaloneWithoutBackend && isOnline && (
                    <button
                      type="button"
                      onClick={() => void runAiSearch(trimmedQuery, true)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-violet-500/50 bg-violet-900/45 px-2.5 py-1.5 text-[11px] font-bold text-violet-100 hover:bg-violet-800/60 cursor-pointer transition-colors"
                    >
                      <Globe className="h-3.5 w-3.5 text-violet-300 shrink-0" />
                      <span>بحث موسّع بالذكاء والإنترنت</span>
                    </button>
                  )}
                </div>
              )}

              {matchedGuideEntries.length > 0 && (
                <div className="space-y-1.5">
                  <div className="px-1 text-[11px] font-bold text-teal-300">
                    معاني الرموز والمكونات المطابقة
                  </div>
                  {matchedGuideEntries.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        handleClose();
                        onOpenSymbolsGuide(entry.id, query.trim());
                      }}
                      className="w-full rounded-xl border border-stone-800 bg-stone-900/80 px-3 py-2 text-right hover:border-teal-500/70 hover:bg-stone-800 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-stone-100 min-w-0">
                          <BookMarked className="h-3.5 w-3.5 shrink-0 text-teal-400" />
                          <span className="truncate">{entry.nameAr}</span>
                        </div>
                        <span
                          dir="ltr"
                          className="shrink-0 rounded bg-stone-800 px-1.5 py-0.5 font-mono-num text-[10px] text-amber-300"
                        >
                          {entry.code}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-stone-400 line-clamp-1">
                        {entry.meaningAr} — {entry.benefitAr}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {matchedProblems.length > 0 && (
                <div className="space-y-1.5">
                  <div className="px-1 text-[11px] font-bold text-amber-300">
                    {trimmedQuery ? 'المشاكل والأعطال المطابقة' : 'مشاكل تشغيلية شائعة'}
                  </div>
                  {matchedProblems.map((prob) => (
                    <button
                      key={prob.id}
                      type="button"
                      onClick={() => {
                        handleClose();
                        onOpenTroubleshooting(prob.id);
                      }}
                      className="w-full rounded-xl border border-stone-800 bg-stone-900/80 px-3 py-2 text-right hover:border-amber-500/70 hover:bg-stone-800 cursor-pointer transition-colors"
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
                <div className="space-y-1.5">
                  <div className="px-1 text-[11px] font-bold text-emerald-300">
                    {trimmedQuery ? 'المعدات والوظائف المطابقة' : 'معدات المحطة'}
                  </div>
                  {matchedEquipment.map((eq) => (
                    <button
                      key={eq.id}
                      type="button"
                      onClick={() => {
                        handleClose();
                        onSelectEquipment(eq.id);
                      }}
                      className="w-full rounded-xl border border-stone-800 bg-stone-900/80 px-3 py-2 text-right hover:border-emerald-500/70 hover:bg-stone-800 cursor-pointer transition-colors"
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
        </div>
      )}
    </>
  );
};
