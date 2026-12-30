import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const APP_VERSION = '2026.12.30.1';
const AI_MODEL = 'gemini-3.5-flash-lite';
const AI_ENDPOINT = '/api/search-ai';
const AI_HEALTH_ENDPOINT = '/api/health';
const AI_SERVER_TIMEOUT_MS = 20000;

const ALLOWED_EXACT_ORIGINS = new Set([
  'https://localhost',
  'capacitor://localhost',
  'http://localhost',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://mocnoor.ai.studio',
]);

function isAllowedCorsOrigin(origin: string): boolean {
  if (ALLOWED_EXACT_ORIGINS.has(origin)) return true;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    return (
      host.endsWith('.ai.studio') ||
      host.endsWith('.run.app') ||
      host === 'localhost' ||
      host === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

const SYSTEM_INSTRUCTION = `أنت خبير هندسة نفط وغاز ومشغل محطة عزل النفط "محطة النور" (حقل النور - شركة نفط ميسان MOC).
شرط أساسي لا تخالفه أبدًا: جاوب **باللهجة العراقية فقط** (لا تستعمل العربية الفصحى ولا أي لهجة ثانية). استخدم كلام عراقي طبيعي ومهني ومفهوم لأهل الحقول (مثل: هسه، هذا، علمود، لازم، ينفتح، ينسد، تصعد، تنزل، تشتغل، تطفي، الصمام، العازلة، الخزان، المضخة).
خلّي إجابتك مركّزة ومرتبة (3 إلى 6 جمل أو نقاط قصيرة ومباشرة حسب عمق السؤال).
المعدات بالمحطة: عازلات Test وS1 وS2 وS3، السكربر، المني فولد، المضخات الترددية ومضخة الروهر، غرفة الحصى وعازل الماء للفلير، منظومة العدادات، بناية الكهرباء والسويج گير، بناية الدقيقة وشاشة PLC (MISSAN OIL COMPANY)، محطة الطاقة (Power Station)، خزانات الجريان A وB، مضخات البوستر P-101A/B والمين P-102A/B، صمامات MOV-001 إلى MOV-009، وبناية الإنتاج وبناية الإطفاء.
إذا السؤال عن عطل أو صمام أو خزان، اشرح السبب المتوقع وخطوات الفحص والعلاج وتأثير التغيير على بقية عناصر المحطة باللهجة العراقية.`;

interface GroundedSource {
  url: string;
  title?: string;
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractGroundedSources(steps: unknown): GroundedSource[] {
  if (!Array.isArray(steps)) return [];
  const seen = new Set<string>();
  const out: GroundedSource[] = [];
  for (const step of steps) {
    if (!step || typeof step !== 'object' || (step as { type?: string }).type !== 'model_output') {
      continue;
    }
    const content = (step as { content?: unknown }).content;
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (!block || typeof block !== 'object' || (block as { type?: string }).type !== 'text') {
        continue;
      }
      const annotations = (block as { annotations?: unknown }).annotations;
      if (!Array.isArray(annotations)) continue;
      for (const ann of annotations) {
        if (
          ann &&
          typeof ann === 'object' &&
          (ann as { type?: string }).type === 'url_citation' &&
          typeof (ann as { url?: unknown }).url === 'string'
        ) {
          const url = (ann as { url: string }).url.trim();
          if (!isSafeHttpUrl(url) || seen.has(url)) continue;
          seen.add(url);
          const title =
            typeof (ann as { title?: unknown }).title === 'string'
              ? (ann as { title: string }).title.trim()
              : undefined;
          out.push(title ? { url, title } : { url });
          if (out.length >= 5) return out;
        }
      }
    }
  }
  return out;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  app.use('/api', (req, res, next) => {
    const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (reqOrigin && isAllowedCorsOrigin(reqOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      res.setHeader('Vary', 'Origin');
    } else if (!reqOrigin) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    res.setHeader('Access-Control-Max-Age', '86400');

    if (req.method === 'OPTIONS') {
      console.log(`[API CORS] OPTIONS ${req.originalUrl} origin=${reqOrigin || 'none'}`);
      res.status(204).end();
      return;
    }
    next();
  });

  const aiCache = new Map<
    string,
    { answer: string; sources: GroundedSource[]; expiresAt: number }
  >();
  const AI_CACHE_TTL_MS = 15 * 60 * 1000;
  const AI_CACHE_MAX = 200;
  let aiCooldownUntilMs = 0;

  const normalizeCacheKey = (q: string) =>
    q.toLowerCase().replace(/[\u064B-\u065F\u0670]/g, '').replace(/\s+/g, ' ').trim();

  const extractRetrySeconds = (rawMsg: string): number | null => {
    const match = rawMsg.match(/retry in\s+(\d+)\s*s/i);
    if (match) return Math.max(1, Math.min(300, Number(match[1])));
    return null;
  };

  async function invokeGeminiText(params: {
    endpoint: string;
    input: string;
    systemInstruction?: string;
  }): Promise<{
    answer: string;
    sources: GroundedSource[];
    durationMs: number;
    keyPresent: boolean;
  }> {
    const apiKey = process.env.GEMINI_API_KEY;
    const keyPresent = Boolean(apiKey && apiKey.trim().length > 0);
    console.log(`[AI Stage] keyPresent=${keyPresent} model=${AI_MODEL} endpoint=${params.endpoint}`);

    if (!keyPresent || !apiKey) {
      const missingErr = new Error('GEMINI_API_KEY is not set in server environment.') as Error & {
        status?: number;
      };
      missingErr.status = 503;
      throw missingErr;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: AI_SERVER_TIMEOUT_MS,
        retryOptions: { attempts: 1 },
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });

    const controller = new AbortController();
    const startMs = Date.now();
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;

    console.log(`[AI Stage] BEFORE Gemini call | endpoint=${params.endpoint} model=${AI_MODEL}`);
    try {
      const callPromise = ai.interactions.create(
        {
          model: AI_MODEL,
          ...(params.systemInstruction ? { system_instruction: params.systemInstruction } : {}),
          input: params.input,
          // Google Search grounding temporarily disabled for testing
          generation_config: { thinking_level: 'low' },
          store: false,
        },
        {
          maxRetries: 0,
          timeout: AI_SERVER_TIMEOUT_MS,
          signal: controller.signal,
        },
      );

      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(() => {
          controller.abort();
          const tErr = new Error(
            `Gemini request exceeded ${AI_SERVER_TIMEOUT_MS / 1000}s server timeout`,
          ) as Error & { status?: number };
          tErr.status = 504;
          reject(tErr);
        }, AI_SERVER_TIMEOUT_MS);
      });

      const interaction = await Promise.race([callPromise, timeoutPromise]);
      const durationMs = Date.now() - startMs;
      console.log(
        `[AI Stage] AFTER Gemini call | endpoint=${params.endpoint} model=${AI_MODEL} durationMs=${durationMs}`,
      );

      const answer = (interaction.output_text || '').trim();
      if (!answer) {
        const emptyErr = new Error('interaction.output_text was empty.') as Error & {
          status?: number;
        };
        emptyErr.status = 502;
        throw emptyErr;
      }

      const sources = extractGroundedSources(interaction.steps);
      return { answer, sources, durationMs, keyPresent };
    } catch (err) {
      const durationMs = Date.now() - startMs;
      const errStatus =
        typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
          ? err.status
          : undefined;
      const errMsg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
      console.error(
        `[AI Stage] FAILED Gemini call | endpoint=${params.endpoint} model=${AI_MODEL} durationMs=${durationMs} status=${errStatus ?? 'none'} message=${errMsg}`,
      );
      const wrapped = (err instanceof Error ? err : new Error(errMsg)) as Error & {
        status?: number;
        durationMs?: number;
        keyPresent?: boolean;
      };
      if (errStatus !== undefined) wrapped.status = errStatus;
      wrapped.durationMs = durationMs;
      wrapped.keyPresent = keyPresent;
      throw wrapped;
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    }
  }

  app.get(AI_HEALTH_ENDPOINT, async (req, res) => {
    const keyPresent = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
    const isWarmup = req.query.warmup === '1' || req.query.warmup === 'true';
    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : 'none';
    console.log(
      `[AI Stage] Request received | endpoint=${AI_HEALTH_ENDPOINT} warmup=${isWarmup} origin=${originHeader} version=${APP_VERSION} keyPresent=${keyPresent} model=${AI_MODEL}`,
    );

    if (isWarmup) {
      res.status(200).json({
        ok: true,
        status: 200,
        version: APP_VERSION,
        model: AI_MODEL,
        endpoint: AI_HEALTH_ENDPOINT,
        keyPresent,
        warmup: true,
        durationMs: 0,
      });
      return;
    }

    const t0 = Date.now();
    try {
      const result = await invokeGeminiText({
        endpoint: AI_HEALTH_ENDPOINT,
        input: 'أجب بكلمة واحدة قصيرة فقط: جاهز',
      });
      res.status(200).json({
        ok: true,
        status: 200,
        version: APP_VERSION,
        model: AI_MODEL,
        endpoint: AI_HEALTH_ENDPOINT,
        keyPresent: result.keyPresent,
        groundingEnabled: false,
        durationMs: result.durationMs,
        answer: result.answer,
      });
    } catch (err: unknown) {
      const rawStatus =
        typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
          ? err.status
          : 500;
      const httpStatus = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
      const rawMsg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
      const durationMs =
        typeof err === 'object' && err !== null && 'durationMs' in err && typeof err.durationMs === 'number'
          ? err.durationMs
          : Date.now() - t0;
      res.status(httpStatus).json({
        ok: false,
        status: httpStatus,
        version: APP_VERSION,
        model: AI_MODEL,
        endpoint: AI_HEALTH_ENDPOINT,
        keyPresent,
        groundingEnabled: false,
        durationMs,
        message: rawMsg,
        error: rawMsg,
      });
    }
  });

  app.post(AI_ENDPOINT, async (req, res) => {
    const keyPresent = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    console.log(
      `[AI Stage] Request received | endpoint=${AI_ENDPOINT} queryLength=${rawQuery.length} keyPresent=${keyPresent} model=${AI_MODEL}`,
    );

    if (rawQuery.length < 2 || rawQuery.length > 300) {
      res.status(400).json({
        status: 400,
        model: AI_MODEL,
        endpoint: AI_ENDPOINT,
        message: 'يرجى إدخال عبارة بحث واضحة (من حرفين إلى 300 حرف).',
        error: 'يرجى إدخال عبارة بحث واضحة (من حرفين إلى 300 حرف).',
      });
      return;
    }

    const cacheKey = normalizeCacheKey(rawQuery);
    const cached = aiCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      console.log(`[AI Stage] Cache hit | endpoint=${AI_ENDPOINT} model=${AI_MODEL}`);
      res.json({
        answer: cached.answer,
        sources: cached.sources,
        grounded: cached.sources.length > 0,
        cached: true,
        model: AI_MODEL,
        endpoint: AI_ENDPOINT,
        durationMs: 0,
      });
      return;
    }

    const now = Date.now();
    if (now < aiCooldownUntilMs) {
      const waitSec = Math.ceil((aiCooldownUntilMs - now) / 1000);
      const msg = `تم تجاوز الحد المؤقت لطلبات الذكاء الاصطناعي (HTTP 429). انتظر ${waitSec} ثانية.`;
      res.status(429).json({
        status: 429,
        model: AI_MODEL,
        endpoint: AI_ENDPOINT,
        message: msg,
        error: msg,
        detail: `Cooldown active for ${waitSec}s after upstream HTTP 429`,
        retryAfterSec: waitSec,
      });
      return;
    }

    const t0 = Date.now();
    try {
      const result = await invokeGeminiText({
        endpoint: AI_ENDPOINT,
        input: rawQuery,
        systemInstruction: SYSTEM_INSTRUCTION,
      });

      if (aiCache.size >= AI_CACHE_MAX) {
        const oldestKey = aiCache.keys().next().value;
        if (oldestKey !== undefined) aiCache.delete(oldestKey);
      }
      aiCache.set(cacheKey, {
        answer: result.answer,
        sources: result.sources,
        expiresAt: Date.now() + AI_CACHE_TTL_MS,
      });

      res.json({
        answer: result.answer,
        sources: result.sources,
        grounded: result.sources.length > 0,
        model: AI_MODEL,
        endpoint: AI_ENDPOINT,
        durationMs: result.durationMs,
      });
    } catch (err: unknown) {
      const rawStatus =
        typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
          ? err.status
          : 500;
      const httpStatus = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
      const rawMsg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
      const durationMs =
        typeof err === 'object' && err !== null && 'durationMs' in err && typeof err.durationMs === 'number'
          ? err.durationMs
          : Date.now() - t0;

      let userMessage = `فشل طلب الذكاء الاصطناعي (HTTP ${httpStatus}).`;
      let retryAfterSec: number | undefined;
      if (httpStatus === 503) {
        userMessage = rawMsg.includes('GEMINI_API_KEY is not set')
          ? 'مفتاح GEMINI_API_KEY مو موجود بالسيرفر هسه (HTTP 503).'
          : `موديل ${AI_MODEL} عليه ضغط مؤقت هسه (HTTP 503)، جرّب مرة ثانية بعد شوي.`;
      } else if (httpStatus === 504) {
        userMessage = `انتهت مهلة السيرفر (20 ثانية) وإحنا ننتظر رد ${AI_MODEL} (HTTP 504).`;
      } else if (httpStatus === 401 || httpStatus === 403) {
        userMessage = `مفتاح GEMINI_API_KEY بيه مشكلة أو مو مصرح (HTTP ${httpStatus}). چيّك Settings > Secrets.`;
      } else if (httpStatus === 404) {
        userMessage = `الموديل أو الرابط مو موجود (HTTP 404 · ${AI_MODEL}).`;
      } else if (httpStatus === 429) {
        retryAfterSec = extractRetrySeconds(rawMsg) ?? 30;
        aiCooldownUntilMs = Date.now() + retryAfterSec * 1000;
        userMessage = `الطلبات وصلت الحد المؤقت (HTTP 429). انتظر ${retryAfterSec} ثانية وجرّب مرة ثانية، أو بدّل لمفتاح مدفوع من Settings > Secrets.`;
      }

      res.status(httpStatus).json({
        status: httpStatus,
        model: AI_MODEL,
        endpoint: AI_ENDPOINT,
        durationMs,
        message: userMessage,
        error: userMessage,
        detail: rawMsg,
        ...(retryAfterSec ? { retryAfterSec } : {}),
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
