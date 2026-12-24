import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const SYSTEM_INSTRUCTION = `أنت خبير هندسة نفط وغاز ومشغل محطة عزل النفط "محطة النور" (حقل النور - شركة نفط ميسان MOC).
أجب باللغة العربية الواضحة والمهنية (بشكل مركز ومنظم: 3 إلى 6 جمل أو نقاط قصيرة ومباشرة حسب عمق السؤال).
تشمل المحطة: عازلات Test وS1 وS2 وS3، السكربر، المني فولد، المضخات الترددية ومضخة الروهر، غرفة الحصى وعازل الماء للفلير، منظومة العدادات، بناية الكهرباء والسويج گير، بناية الدقيقة وشاشة PLC (MISSAN OIL COMPANY)، محطة الطاقة (Power Station)، خزانات الجريان A وB، مضخات البوستر P-101A/B والمين P-102A/B، صمامات MOV-001 إلى MOV-009، وبناية الإنتاج وبناية الإطفاء.
استخدم بحث Google عند الحاجة للمعلومات الفنية الحديثة أو المعايير القياسية (مثل API / IEC / ISA) أو مواصفات المعدات أو الأسئلة العامة خارج دليل المحطة.
إن كان السؤال عن عطل أو تشغيل معدة فاذكر السبب المحتمل وخطوات الفحص والعلاج العملية.`;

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

  app.options('/api/search-ai', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
  });

  app.post('/api/search-ai', async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (rawQuery.length < 2 || rawQuery.length > 300) {
      res.status(400).json({ error: 'يرجى إدخال عبارة بحث واضحة (من حرفين إلى 300 حرف).' });
      return;
    }

    const cacheKey = normalizeCacheKey(rawQuery);
    const cached = aiCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ answer: cached.answer, sources: cached.sources, grounded: cached.sources.length > 0, cached: true });
      return;
    }

    const now = Date.now();
    if (now < aiCooldownUntilMs) {
      const waitSec = Math.ceil((aiCooldownUntilMs - now) / 1000);
      res.status(429).json({
        error: `تم تجاوز الحد المؤقت لطلبات الذكاء الاصطناعي. يرجى المحاولة بعد ${waitSec} ثانية (أو ترقية مفتاح API من Settings > Secrets).`,
        retryAfterSec: waitSec,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'خدمة البحث الذكي غير مهيأة حالياً لعدم توفر مفتاح GEMINI_API_KEY في الإعدادات.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: SYSTEM_INSTRUCTION,
        input: rawQuery,
        tools: [{ type: 'google_search' }],
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const answer = (interaction.output_text || '').trim();
      if (!answer) {
        res.status(502).json({ error: 'لم يصل رد واضح من خدمة الذكاء الاصطناعي، حاول مرة أخرى.' });
        return;
      }

      const sources = extractGroundedSources(interaction.steps);

      if (aiCache.size >= AI_CACHE_MAX) {
        const oldestKey = aiCache.keys().next().value;
        if (oldestKey !== undefined) aiCache.delete(oldestKey);
      }
      aiCache.set(cacheKey, { answer, sources, expiresAt: Date.now() + AI_CACHE_TTL_MS });

      res.json({ answer, sources, grounded: sources.length > 0 });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
          ? err.status
          : 500;
      const rawMsg = err instanceof Error ? err.message : 'Unknown error';
      console.error('[AI Search Error]', status, rawMsg);

      let userMessage = 'تعذر الاتصال بخدمة الذكاء الاصطناعي حالياً. حاول مرة أخرى بعد لحظات.';
      let retryAfterSec: number | undefined;
      if (status === 401 || status === 403) {
        userMessage = 'مفتاح GEMINI_API_KEY غير صالح أو غير مصرح له. يرجى التحقق من Settings > Secrets.';
      } else if (status === 429) {
        retryAfterSec = extractRetrySeconds(rawMsg) ?? 30;
        aiCooldownUntilMs = Date.now() + retryAfterSec * 1000;
        userMessage = `تم تجاوز حد الطلبات المؤقت (5 طلبات/دقيقة في الباقة المجانية). انتظر ${retryAfterSec} ثانية ثم أعد المحاولة، أو استخدم مفتاح API مدفوع من Settings > Secrets.`;
      }

      res
        .status(status >= 400 && status < 600 ? status : 500)
        .json(retryAfterSec ? { error: userMessage, retryAfterSec } : { error: userMessage });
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
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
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
