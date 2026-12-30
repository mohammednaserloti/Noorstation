import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Globe,
  Loader2,
  RefreshCw,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { APP_UPDATE_VERSION } from '../data/updateNotes';
import {
  type ActiveBundleInfo,
  clearUiCacheAndReload,
  getActiveNativeBundleInfo,
} from '../utils/otaUpdater';
import {
  AI_SEARCH_MODEL,
  AI_SEARCH_TIMEOUT_MS,
  classifyAiFetchError,
  resolveAiHealthUrl,
  resolveAiSearchUrl,
} from './SearchAndTroubleshootingBar';

interface DiagnosticsModalProps {
  open: boolean;
  serverVersion: string | null;
  onServerVersion?: (v: string) => void;
  onClose: () => void;
}

interface ProbeResult {
  label: string;
  url: string;
  ok: boolean;
  status?: number;
  durationMs: number;
  summary: string;
  errorKind?: string;
  detail?: string;
  model?: string;
  keyPresent?: boolean;
  serverVersion?: string;
}

export const DiagnosticsModal: React.FC<DiagnosticsModalProps> = ({
  open,
  serverVersion,
  onServerVersion,
  onClose,
}) => {
  const [bundleInfo, setBundleInfo] = useState<ActiveBundleInfo | null>(null);
  const [busyMode, setBusyMode] = useState<'none' | 'warmup' | 'health' | 'search' | 'reset'>('none');
  const [warmupResult, setWarmupResult] = useState<ProbeResult | null>(null);
  const [healthResult, setHealthResult] = useState<ProbeResult | null>(null);
  const [searchResult, setSearchResult] = useState<ProbeResult | null>(null);
  const [copied, setCopied] = useState(false);

  const healthUrl = resolveAiHealthUrl();
  const searchUrl = resolveAiSearchUrl();
  const originStr = typeof window !== 'undefined' ? window.location.origin : 'unknown';
  const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;

  const runHealthProbe = useCallback(
    async (warmupOnly: boolean) => {
      const targetUrl = warmupOnly ? `${healthUrl}?warmup=1` : healthUrl;
      const mode = warmupOnly ? 'warmup' : 'health';
      const timeoutMs = warmupOnly ? 12000 : 25000;
      setBusyMode(mode);
      const controller = new AbortController();
      let didTimeout = false;
      const timer = window.setTimeout(() => {
        didTimeout = true;
        controller.abort();
      }, timeoutMs);
      const t0 = performance.now();

      try {
        const resp = await fetch(targetUrl, {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal,
        });
        const durationMs = Math.round(performance.now() - t0);
        const raw = await resp.text();
        let data: {
          ok?: boolean;
          status?: number;
          version?: string;
          model?: string;
          keyPresent?: boolean;
          answer?: string;
          message?: string;
          error?: string;
        } = {};
        try {
          data = JSON.parse(raw) as typeof data;
        } catch {
          data = {};
        }

        if (data.version) {
          onServerVersion?.(data.version);
        }

        const result: ProbeResult = {
          label: warmupOnly ? 'فحص سريع (/api/health?warmup=1)' : 'فحص Gemini (/api/health)',
          url: targetUrl,
          ok: resp.ok && data.ok !== false,
          status: resp.status,
          durationMs,
          model: data.model,
          keyPresent: data.keyPresent,
          serverVersion: data.version,
          summary: resp.ok
            ? warmupOnly
              ? `السيرفر يرد بشكل طبيعي (HTTP ${resp.status})`
              : `رد Gemini بنجاح: ${data.answer || 'جاهز'}`
            : `خطأ من السيرفر (HTTP ${resp.status})`,
          detail: !resp.ok
            ? data.message || data.error || raw.trim().slice(0, 400) || resp.statusText
            : undefined,
        };
        if (warmupOnly) setWarmupResult(result);
        else setHealthResult(result);
      } catch (err) {
        const durationMs = Math.round(performance.now() - t0);
        const classified = classifyAiFetchError(err, targetUrl, didTimeout, timeoutMs);
        const result: ProbeResult = {
          label: warmupOnly ? 'فحص سريع (/api/health?warmup=1)' : 'فحص Gemini (/api/health)',
          url: targetUrl,
          ok: false,
          durationMs,
          errorKind: classified.kind,
          summary: classified.categoryAr,
          detail: classified.formatted,
        };
        if (warmupOnly) setWarmupResult(result);
        else setHealthResult(result);
      } finally {
        window.clearTimeout(timer);
        setBusyMode('none');
      }
    },
    [healthUrl, onServerVersion],
  );

  const runSearchProbe = useCallback(async () => {
    setBusyMode('search');
    const controller = new AbortController();
    let didTimeout = false;
    const timer = window.setTimeout(() => {
      didTimeout = true;
      controller.abort();
    }, AI_SEARCH_TIMEOUT_MS);
    const t0 = performance.now();

    try {
      const resp = await fetch(searchUrl, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: 'شنو وظيفة السكربر؟' }),
        signal: controller.signal,
      });
      const durationMs = Math.round(performance.now() - t0);
      const raw = await resp.text();
      let data: {
        answer?: string;
        model?: string;
        message?: string;
        error?: string;
        detail?: string;
      } = {};
      try {
        data = JSON.parse(raw) as typeof data;
      } catch {
        data = {};
      }

      setSearchResult({
        label: 'تجربة البحث (/api/search-ai)',
        url: searchUrl,
        ok: resp.ok && Boolean(data.answer),
        status: resp.status,
        durationMs,
        model: data.model || AI_SEARCH_MODEL,
        summary: resp.ok
          ? `نجح البحث بالذكاء (HTTP ${resp.status})`
          : `فشل البحث (HTTP ${resp.status})`,
        detail: resp.ok
          ? (data.answer || '').slice(0, 180)
          : data.error || data.message || data.detail || raw.trim().slice(0, 400) || resp.statusText,
      });
    } catch (err) {
      const durationMs = Math.round(performance.now() - t0);
      const classified = classifyAiFetchError(err, searchUrl, didTimeout, AI_SEARCH_TIMEOUT_MS);
      setSearchResult({
        label: 'تجربة البحث (/api/search-ai)',
        url: searchUrl,
        ok: false,
        durationMs,
        errorKind: classified.kind,
        summary: classified.categoryAr,
        detail: classified.formatted,
      });
    } finally {
      window.clearTimeout(timer);
      setBusyMode('none');
    }
  }, [searchUrl]);

  useEffect(() => {
    if (!open) return;
    void getActiveNativeBundleInfo().then(setBundleInfo);
    void runHealthProbe(true);
  }, [open, runHealthProbe]);

  if (!open) return null;

  const buildReportText = () =>
    JSON.stringify(
      {
        appVersion: APP_UPDATE_VERSION,
        serverVersion: warmupResult?.serverVersion || healthResult?.serverVersion || serverVersion,
        bundle: bundleInfo,
        origin: originStr,
        online: onlineNow,
        healthUrl,
        searchUrl,
        warmupResult,
        healthResult,
        searchResult,
        timestamp: new Date().toISOString(),
      },
      null,
      2,
    );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildReportText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const renderProbeCard = (res: ProbeResult | null) => {
    if (!res) return null;
    return (
      <div
        className={`rounded-xl border p-3 space-y-1.5 text-xs ${
          res.ok
            ? 'border-emerald-500/45 bg-emerald-950/25 text-emerald-100'
            : 'border-rose-500/50 bg-rose-950/30 text-rose-100'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-bold">
            {res.ok ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
            )}
            <span>{res.label}</span>
          </div>
          <span dir="ltr" className="font-mono-num text-[11px] opacity-85">
            {res.status ? `HTTP ${res.status} · ` : ''}
            {res.durationMs}ms
          </span>
        </div>
        <div className="text-[11px] font-semibold">{res.summary}</div>
        {(res.model || res.keyPresent !== undefined || res.serverVersion) && (
          <div dir="ltr" className="flex flex-wrap gap-1.5 text-[10px] font-mono-num opacity-90">
            {res.serverVersion && (
              <span className="rounded bg-black/30 px-1.5 py-0.5">srv v{res.serverVersion}</span>
            )}
            {res.model && <span className="rounded bg-black/30 px-1.5 py-0.5">{res.model}</span>}
            {res.keyPresent !== undefined && (
              <span className="rounded bg-black/30 px-1.5 py-0.5">
                key:{String(res.keyPresent)}
              </span>
            )}
          </div>
        )}
        {res.detail && (
          <pre
            dir="ltr"
            className="whitespace-pre-wrap break-all rounded-lg bg-black/40 p-2 font-mono-num text-[10.5px] leading-relaxed text-stone-200 max-h-36 overflow-y-auto"
          >
            {res.detail}
          </pre>
        )}
      </div>
    );
  };

  return (
    <div
      dir="rtl"
      className="pointer-events-auto fixed inset-0 z-[70] flex items-center justify-center bg-stone-950/90 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-cyan-500/45 bg-stone-900 shadow-2xl text-right"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-stone-800 bg-stone-950/80 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Activity className="h-5 w-5 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-stone-50">
                تشخيص الاتصال والسيرفر
              </h2>
              <p className="text-[11px] text-stone-400">
                فحص رابط الذكاء الاصطناعي، الإصدار، والكاش
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {/* App & Environment Summary */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
              <div className="text-[10px] text-stone-400">رقم الإصدار المثبّت</div>
              <div dir="ltr" className="font-mono-num font-bold text-amber-300 mt-0.5">
                v{APP_UPDATE_VERSION}
                {bundleInfo?.currentBuild ? ` (#${bundleInfo.currentBuild})` : ''}
              </div>
            </div>
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
              <div className="text-[10px] text-stone-400">إصدار السيرفر</div>
              <div dir="ltr" className="font-mono-num font-bold text-emerald-300 mt-0.5">
                {warmupResult?.serverVersion || healthResult?.serverVersion || serverVersion
                  ? `v${warmupResult?.serverVersion || healthResult?.serverVersion || serverVersion}`
                  : 'غير معروف بعد'}
              </div>
            </div>
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
              <div className="text-[10px] text-stone-400">المنصة والشبكة</div>
              <div className="font-bold text-stone-100 mt-0.5">
                {bundleInfo?.isNative ? `تطبيق ${bundleInfo.platform.toUpperCase()}` : 'متصفح ويب'} ·{' '}
                <span className={onlineNow ? 'text-emerald-300' : 'text-rose-300'}>
                  {onlineNow ? 'متصل' : 'منقطع'}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
              <div className="text-[10px] text-stone-400">حزمة الواجهة النشطة</div>
              <div dir="ltr" className="font-mono-num text-[11px] font-bold text-cyan-300 mt-0.5 truncate">
                {bundleInfo
                  ? bundleInfo.isBuiltin
                    ? 'builtin (مدمجة)'
                    : `OTA ${bundleInfo.activeBundleVersion}`
                  : '...'}
              </div>
            </div>
          </div>

          {/* Exact Endpoints Being Called */}
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-3 space-y-1.5 text-[11px]">
            <div className="flex items-center gap-1.5 font-bold text-stone-200">
              <Globe className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
              <span>الروابط المستدعاة فعلياً</span>
            </div>
            <div dir="ltr" className="font-mono-num text-[10.5px] text-stone-300 break-all space-y-1">
              <div>
                <span className="text-stone-500">Origin: </span>
                <span className="text-amber-200">{originStr}</span>
              </div>
              <div>
                <span className="text-stone-500">Health: </span>
                <span className="text-cyan-200">{healthUrl}</span>
              </div>
              <div>
                <span className="text-stone-500">Search: </span>
                <span className="text-emerald-200">{searchUrl}</span>
              </div>
            </div>
          </div>

          {/* Test Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={busyMode !== 'none'}
              onClick={() => void runHealthProbe(true)}
              className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-cyan-500/50 bg-cyan-950/50 px-3 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-900/60 disabled:opacity-50 cursor-pointer"
            >
              {busyMode === 'warmup' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>فحص سريع</span>
            </button>
            <button
              type="button"
              disabled={busyMode !== 'none'}
              onClick={() => void runHealthProbe(false)}
              className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-950/50 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-900/60 disabled:opacity-50 cursor-pointer"
            >
              {busyMode === 'health' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Activity className="h-3.5 w-3.5" />
              )}
              <span>فحص Gemini</span>
            </button>
            <button
              type="button"
              disabled={busyMode !== 'none'}
              onClick={() => void runSearchProbe()}
              className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-stone-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              {busyMode === 'search' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>تجربة البحث</span>
            </button>
          </div>

          {renderProbeCard(warmupResult)}
          {renderProbeCard(healthResult)}
          {renderProbeCard(searchResult)}
        </div>

        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-stone-800 bg-stone-950/80 px-4 py-3">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-bold text-stone-200 hover:bg-stone-700 cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{copied ? 'تم النسخ!' : 'نسخ التقرير'}</span>
          </button>
          <button
            type="button"
            disabled={busyMode !== 'none'}
            onClick={() => {
              setBusyMode('reset');
              void clearUiCacheAndReload();
            }}
            className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-950/50 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-900/60 disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>مسح كاش الواجهة</span>
          </button>
        </div>
      </div>
    </div>
  );
};
