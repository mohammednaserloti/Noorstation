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

  app.post('/api/search-ai', async (req, res) => {
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (rawQuery.length < 2 || rawQuery.length > 300) {
      res.status(400).json({ error: 'يرجى إدخال عبارة بحث واضحة (من حرفين إلى 300 حرف).' });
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
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const answer = (interaction.output_text || '').trim();
      if (!answer) {
        res.status(502).json({ error: 'لم يصل رد واضح من خدمة الذكاء الاصطناعي، حاول مرة أخرى.' });
        return;
      }

      res.json({ answer });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
          ? err.status
          : 500;
      const rawMsg = err instanceof Error ? err.message : 'Unknown error';
      console.error('[AI Search Error]', status, rawMsg);

      let userMessage = 'تعذر الاتصال بخدمة الذكاء الاصطناعي حالياً. حاول مرة أخرى بعد لحظات.';
      if (status === 401 || status === 403) {
        userMessage = 'مفتاح GEMINI_API_KEY غير صالح أو غير مصرح له. يرجى التحقق من Settings > Secrets.';
      } else if (status === 429) {
        userMessage = 'تم تجاوز حد الطلبات مؤقتاً. انتظر قليلاً ثم أعد المحاولة.';
      }

      res.status(status >= 400 && status < 600 ? status : 500).json({ error: userMessage });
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
