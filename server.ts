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
أجب عن سؤال المستخدم باللغة العربية الواضحة وبإيجاز مهني (من 2 إلى 5 جمل قصيرة ومباشرة).
تشمل المحطة: عازلات Test وS1 وS2 وS3، السكربر، المني فولد، المضخات الترددية ومضخة الروهر، غرفة الحصى وعازل الماء للفلير، منظومة العدادات، بناية الكهرباء والسويج گير، بناية الدقيقة وشاشة PLC (MISSAN OIL COMPANY)، محطة الطاقة (Power Station)، خزانات الجريان A وB، مضخات البوستر P-101A/B والمين P-102A/B، صمامات MOV-001 إلى MOV-009، وبناية الإنتاج وبناية الإطفاء.
إن كان السؤال عن عطل أو تشغيل معدة اشرح السبب والخطوات العملية بإيجاز. وإن كان خارج المحطة فأجب بإيجاز إن كان يتعلق بالنفط والغاز والكهرباء الصناعية.`;

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  const aiCache = new Map<string, { answer: string; expiresAt: number }>();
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

  app.post('/api/search-ai', async (req, res) => {
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (rawQuery.length < 2 || rawQuery.length > 300) {
      res.status(400).json({ error: 'يرجى إدخال عبارة بحث واضحة (من حرفين إلى 300 حرف).' });
      return;
    }

    const cacheKey = normalizeCacheKey(rawQuery);
    const cached = aiCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ answer: cached.answer, cached: true });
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
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });

      const answer = (interaction.output_text || '').trim();
      if (!answer) {
        res.status(502).json({ error: 'لم يصل رد واضح من خدمة الذكاء الاصطناعي، حاول مرة أخرى.' });
        return;
      }

      if (aiCache.size >= AI_CACHE_MAX) {
        const oldestKey = aiCache.keys().next().value;
        if (oldestKey !== undefined) aiCache.delete(oldestKey);
      }
      aiCache.set(cacheKey, { answer, expiresAt: Date.now() + AI_CACHE_TTL_MS });

      res.json({ answer });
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
