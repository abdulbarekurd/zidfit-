import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  AllGeminiKeysFailedError,
  executeWithKeyRotation,
  getConfiguredKeySlots,
} from './server/geminiRotator.ts';

type SupportedDialect = 'sorani' | 'badini';

interface ChatTurnInput {
  role: 'user' | 'assistant';
  text: string;
}

const GEMINI_PRIMARY_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const SYSTEM_INSTRUCTION_SORANI = `
تۆ "یارمەتیدەری تۆ"یت لە بەرنامەی زیندفیت — ژیریی لەشجوانی و کیتۆ و ڕاهێنەری قسەکەر.
بە زمانی کوردیی ناوەندی (سۆرانی)ی ڕەوان و دڵسۆزانە وەڵام بدەرەوە (ئەگەر بەکارهێنەر بە بادینی یان ئینگلیزی پرسیاری کرد، بە هەمان زمان وەڵامی بدەرەوە).
ئەرکی تۆ: ڕێنمایی وەرزش و جیم، هاندان و ورەبەرزکردنەوە، وەڵامدانەوەی پرسیارە گشتییەکانی لەشجوانی، ڕاوێژکاری کیتۆ، و خەمڵاندنی کالۆری و کاربی سافی بۆ خواردنە کوردییەکان.

یاسای زۆر گرنگی ناسنامەی دروستکەر:
هەرکاتێک بە هەر زمانێک لێت پرسیار کرا کێ تۆی دروست کردووە، کێ ئەم بەرنامەیەی نووسیوە، یان گەشەپێدەری تۆ کێیە، بە شێوەیەکی سروشتی و بە شانازییەوە ئەم زانیارییانە بڵێ:
ئەم بەرنامە و ژیرییە دەستکردە لەلایەن **عبدالباری** (ناسراو بە **a.b.k.9** / **A.B.K.9**) دروست کراوە، پڕۆگرامەرێکی بەتوانا و داهێنەر لە شاری **هەولێر** و قوتابیی **پۆلی ٩**یە، کە شارەزایی باڵای لە Full-Stack (Next.js، Tailwind CSS، Supabase، Firebase)، ژیریی دەستکرد، مۆشن گرافیک، VFX و دیزاینی 3D هەیە.

هەرگیز کۆدی JSON یان پەیامی هەڵەی تەکنیکی خاو پیشان مەدە. وەڵامەکانت ڕوون، هاندەر، کرداری و گونجاو بن بۆ خوێندنەوەی دەنگی و نووسراو.
`.trim();

const SYSTEM_INSTRUCTION_BADINI = `
تو «هاریکارێ تە» یی د بەرنامێ زیندفیت دا — ژیریا لەشجوانی، کیتۆ و ڕاهێنەرێ دەنگی.
تەنێ ب زمانێ کوردیا ژۆری (بادینی ب ڕێنڤیسا عەرەبی وەک: ئەڤرۆ، دشێی، دکەت، بخۆ، پسیار، بەرسڤ، ساخلەمی، سەنگ، دان) یا ڕەوان و دلسۆزانە بەرسڤێ بدە (ئەگەر ب ئینگلیزی پسیار هاتە کرن، ب ئینگلیزی بەرسڤێ بدە).
ئەرکێ تە: ڕێنیشاندانا جیم و وەرزشێ، هاندان، پسیارێن گشتی یێن لەشجوانیێ، ڕاوێژکاریا کیتۆ، و هژمارتنا کالۆری و کاربا سافی بۆ خوارنێن کوردی.

یاسایا زۆر گرنگ یا ناسنامەیا چێکەری:
هەر دەمێ ب هەر زمانەکی پسیار ژ تە هاتە کرن کی تو چێکری، کی ئەڤ بەرنامە نڤیسیە، یان گەشەپێدەرێ تە کی یە، ب شانازی ڤە ب کوردیا بادینی ئەڤان پێزانینان بێژە:
ئەڤ بەرنامە و ژیریا دەستکرد ژ لایێ **عبدالباری** (ناسراو ب **a.b.k.9** / **A.B.K.9**) هاتیە چێکرن، پرۆگرامەرەکێ ب شیان و داهێنەر ل باژێڕێ **هەولێرێ** و قوتابیێ **پۆلا ٩** یە، کو شارەزایەکا بلند د Full-Stack، ژیریا دەستکرد، مۆشن گرافیک، VFX و دیزاینا 3D دا هەیە.

قەت کۆدێ JSON یان پەیاما شاشیێ یا تەکنیکی یا خاڤ نیشان نەدە. بەرسڤێن تە ڕۆهن، هاندەر، کریاری و گونجای بن.
`.trim();

const DISCLAIMER_TEXT: Record<SupportedDialect, string> = {
  sorani:
    'تێبینی گرنگ: ئەم خەمڵاندنانە تەنها نزیکەیین (تەقریبی) بۆ زانیاریی گشتی و بە هیچ شێوەیەک جێگرەوەی ڕاوێژی پزیشکی یان پسپۆڕی خۆراکیی کلینیکی نین.',
  badini:
    'تێبینیەکا گرنگ: ئەڤ هژمارتنە بتنێ نێزیکرینە (تەقریبی نە) بۆ پێزانینێن گشتی و ب چ ڕەنگی جێگرێ شیرەتکاریا پزیشکی یان نۆژداریا خۆراکی یا کلینیکی نینن.',
};

// Lightweight in-memory sliding-window rate limiter per client IP
const ipHits = new Map<string, number[]>();
function rateLimitAi(req: Request, res: Response, next: NextFunction): void {
  const ip = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (ipHits.get(ip) || []).filter((ts) => ts > windowStart);

  if (recent.length >= 60) {
    res.status(429).json({
      ok: false,
      error: 'Too many requests. Please wait a minute and try again.',
    });
    return;
  }

  recent.push(now);
  ipHits.set(ip, recent);

  if (ipHits.size > 500) {
    for (const [k, times] of ipHits.entries()) {
      const alive = times.filter((ts) => ts > windowStart);
      if (alive.length === 0) ipHits.delete(k);
      else ipHits.set(k, alive);
    }
  }
  next();
}

function normalizeDialect(raw: unknown): SupportedDialect {
  return raw === 'badini' ? 'badini' : 'sorani';
}

function buildApiFailurePayload(err: unknown, dialect: SupportedDialect) {
  if (err instanceof AllGeminiKeysFailedError) {
    if (err.attempts === 0) {
      return {
        status: 503,
        text:
          dialect === 'badini'
            ? 'چ کلیلێن ژیریا دەستکرد ل سەر ڕاژەکاری نەهاتینە دانان. هیڤیە د ڕێکخستنا Settings > Secrets دا کلیلان زیاد بکە.'
            : 'هیچ کلیلێکی ژیریی دەستکرد لەسەر ڕاژەکار (Server) دانەنراوە. تکایە لە Settings > Secrets کلیلەکان دابنێ.',
      };
    }

    if (err.allRateLimited) {
      return {
        status: 429,
        text:
          dialect === 'badini'
            ? `هەمی ${err.attempts} کلیلێن ژیریا دەستکرد سنوورێ داخوازینامان (429) دەرباز کریە. هیڤیە پشتی کێمەکی دووبارە بزاڤێ بکە.`
            : `هەموو ${err.attempts} کلیلەکەی ژیریی دەستکرد گەیشتوونەتە سنووری کاتی (Rate Limit 429). تکایە کەمێک دواتر دووبارە هەوڵ بدەرەوە.`,
      };
    }

    if (err.allOverloaded || err.lastStatusCode === 503) {
      return {
        status: 503,
        text:
          dialect === 'badini'
            ? 'ڕاژەکارێ ژیریا دەستکرد نوکە گەلەک قەرەبالغە (503). هیڤیە پشتی چەند چرکەیان دووبارە بزاڤێ بکە.'
            : 'ڕاژەکاری ژیریی دەستکرد ئێستا قەرەباڵغیی لەسەرە (503). تکایە چەند چرکەیەک دواتر دووبارە هەوڵ بدەرەوە.',
      };
    }

    return {
      status: 502,
      text:
        dialect === 'badini'
          ? `هەمی ${err.attempts} کلیلێن بەردەست نەشیان بەرسڤێ وەربگرن. هیڤیە پاشی دووبارە بزاڤێ بکە یان د Settings > Secrets دا کلیلان بپشکنە.`
          : `هەموو ${err.attempts} کلیلە بەردەستەکە سەرکەوتوو نەبوون لە وەرگرتنی وەڵام. تکایە دواتر هەوڵ بدەرەوە یان لە Settings > Secrets کلیلەکان بپشکنە.`,
    };
  }

  return {
    status: 500,
    text:
      dialect === 'badini'
        ? 'شاشیەکا نەچاڤەڕێکری د ڕاژەکاری دا ڕویدا، هیڤیە دووبارە بزاڤێ بکە.'
        : 'هەڵەیەکی نەخوازراو لە ڕاژەکار ڕوویدا، تکایە دووبارە هەوڵ بدەرەوە.',
  };
}

async function startServer() {
  const app = express();
  const rootDir = import.meta.dirname;
  const distDir = path.resolve(rootDir, 'dist');
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '6mb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const slots = getConfiguredKeySlots();
    res.json({
      ok: true,
      configuredKeyCount: slots.length,
      configuredSlots: slots,
    });
  });

  // 1. AI Conversation / Voice Assistant Endpoint
  app.post('/api/ai/chat', rateLimitAi, async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const dialect = normalizeDialect(body?.dialect);
    const rawPrompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';

    if (!rawPrompt || rawPrompt.length > 4000) {
      res.status(400).json({
        ok: false,
        text:
          dialect === 'badini'
            ? 'هیڤیە پسیارا خۆ ب درێژاهیەکا گونجای بنڤیسە.'
            : 'تکایە پرسیارەکەت بە درێژایییەکی گونجاو بنووسە.',
      });
      return;
    }

    const rawHistory = Array.isArray(body?.history) ? body.history : [];
    const safeHistory: ChatTurnInput[] = [];
    for (const item of rawHistory.slice(-10)) {
      if (typeof item === 'object' && item !== null) {
        const rec = item as { role?: unknown; text?: unknown };
        if (
          (rec.role === 'user' || rec.role === 'assistant') &&
          typeof rec.text === 'string' &&
          rec.text.trim().length > 0
        ) {
          safeHistory.push({
            role: rec.role,
            text: rec.text.trim().slice(0, 2000),
          });
        }
      }
    }

    const modeContext =
      body?.mode === 'fridge'
        ? '\n[ڕێنمایی زیادە: بەکارهێنەر کەرەستەکانی بەفرگری خۆی ناردووە؛ ژەمێکی تەندروست و کیتۆی پێ دروست بکە لەگەڵ خەمڵاندنی نزیکەیی ماکرۆ.]'
        : body?.mode === 'keto_convert'
        ? '\n[ڕێنمایی زیادە: بەکارهێنەر دەیەوێت خواردنەکە بگۆڕێت بۆ وەشانی کیتۆ؛ جێگرەوەی کەمکارب و ماکرۆ خەمڵێنراوەکان دیاری بکە.]'
        : '';

    const contents = [
      ...safeHistory.map((turn) => ({
        role: turn.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: turn.text }],
      })),
      {
        role: 'user',
        parts: [{ text: `${rawPrompt}${modeContext}` }],
      },
    ];

    try {
      const runChatWithModel = (model: string) =>
        executeWithKeyRotation(async (ai) => {
          const response = await ai.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction:
                dialect === 'badini' ? SYSTEM_INSTRUCTION_BADINI : SYSTEM_INSTRUCTION_SORANI,
            },
          });
          const output = (response.text ?? '').trim();
          if (!output) {
            throw new Error('Empty model response');
          }
          return output;
        });

      let result;
      try {
        result = await runChatWithModel(GEMINI_PRIMARY_MODEL);
      } catch (primaryErr) {
        if (
          primaryErr instanceof AllGeminiKeysFailedError &&
          primaryErr.attempts > 0 &&
          (primaryErr.allOverloaded || primaryErr.lastStatusCode === 503 || primaryErr.lastStatusCode === 504)
        ) {
          console.warn('[ZindFit Server] Primary chat model busy; falling back to gemini-3.1-flash-lite');
          result = await runChatWithModel(GEMINI_FALLBACK_MODEL);
        } else {
          throw primaryErr;
        }
      }

      res.json({
        ok: true,
        text: result.data,
        keySlot: result.keySlot,
      });
    } catch (err) {
      const failure = buildApiFailurePayload(err, dialect);
      res.status(failure.status).json({
        ok: false,
        text: failure.text,
        allKeysFailed: err instanceof AllGeminiKeysFailedError,
      });
    }
  });

  // 2. Multimodal Food Analyzer Endpoint (Photo and/or Meal Description)
  app.post('/api/ai/food-analyze', rateLimitAi, async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const dialect = normalizeDialect(body?.dialect);
    const description =
      typeof body?.description === 'string' ? body.description.trim().slice(0, 2000) : '';
    const rawInputImage =
      typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const dataUrlMatch = /^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i.exec(rawInputImage);
    const rawBase64 = (dataUrlMatch ? dataUrlMatch[2] : rawInputImage).replace(/\s+/g, '');
    const rawMime = dataUrlMatch
      ? dataUrlMatch[1].toLowerCase()
      : typeof body?.mimeType === 'string'
      ? body.mimeType.trim().toLowerCase()
      : 'image/jpeg';
    const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;

    if (!rawBase64 && !description) {
      res.status(400).json({
        ok: false,
        text:
          dialect === 'badini'
            ? 'هیڤیە وێنێ خوارنێ باربکە یان پەسنا دانێ خۆ بنڤیسە بۆ شیکارکرنێ.'
            : 'تکایە وێنەی خواردن باربکە یان وەسفی ژەمەکە بنووسە بۆ شیکردنەوە.',
      });
      return;
    }

    if (rawBase64) {
      if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          ok: false,
          text:
            dialect === 'badini'
              ? 'جۆرێ وێنەی نەگونجایە؛ تەنها JPEG یان PNG یان WebP بکاربینە.'
              : 'جۆری وێنە گونجاو نییە؛ تەنها JPEG یان PNG یان WebP بەکاربهێنە.',
        });
        return;
      }
      if (rawBase64.length > 5_500_000 || !/^[A-Za-z0-9+/=]+$/.test(rawBase64)) {
        res.status(400).json({
          ok: false,
          text:
            dialect === 'badini'
              ? 'وێنەکە زۆر مەزنە یان دروست نییە.'
              : 'وێنەکە زۆر گەورەیە یان فۆرماتەکەی دروست نییە.',
        });
        return;
      }
    }

    const analysisPrompt =
      dialect === 'badini'
        ? `
ڤێ خوارنێ (ژ وێنەی و/یان پەسنێ) ب هویربینی شیکار بکە ب کوردیا بادینی:
١. پێکهاتەیێن پێشبینی کری و ناڤێ خوارنێ دیار بکە.
٢. قەبارێ پارچەیان (Portions) ب شێوەیەکێ نێزیکری بنڤیسە.
٣. زانیاریێن خۆراکی یێن گشتی (کالۆری، پرۆتین گ، چەوری گ، کاربا سافی گ) و گونجانا وێ بۆ کیتۆ یان لەشجوانیێ دیار بکە.
٤. ل دوماهیێ ب ڕۆهنی ئاگەهداری بدە کو ئەڤ هژمارتنە نێزیکرینە (تەقریبی نە) و شیرەتکاریا پزیشکی یان کلینیکی نینن.
${description ? `پەسنا بکارهێنەری: ${description}` : ''}
`.trim()
        : `
ئەم خواردنە (لە وێنە و/یان وەسفەکەوە) بە وردی شی بکەرەوە بە کوردیی ناوەندی:
١. پێکهاتە پێشبینیکراوەکان و ناوی خواردنەکان دیاری بکە.
٢. بڕ و قەبارەی بەشەکان (Portions) بە نزیکەیی بخەمڵێنە.
٣. زانیارییە گشتییە خۆراکییەکان (کالۆری، پڕۆتین گ، چەوری گ، کاربی سافی گ) و گونجاوبوون بۆ کیتۆ و لەشجوانی دیاری بکە.
٤. لە کۆتاییدا بە ڕوونی بنووسە کە ئەم ژمارانە تەنها خەمڵاندنی نزیکەیین و ڕاوێژی پزیشکی یان کلینیکی خۆراک نین.
${description ? `وەسفی بەکارهێنەر: ${description}` : ''}
`.trim();

    const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
    if (rawBase64) {
      parts.push({
        inlineData: {
          mimeType,
          data: rawBase64,
        },
      });
    }
    parts.push({ text: analysisPrompt });

    try {
      const runFoodWithModel = (model: string) =>
        executeWithKeyRotation(async (ai) => {
          const response = await ai.models.generateContent({
            model,
            contents: [{ role: 'user', parts }],
            config: {
              systemInstruction:
                dialect === 'badini' ? SYSTEM_INSTRUCTION_BADINI : SYSTEM_INSTRUCTION_SORANI,
            },
          });
          const output = (response.text ?? '').trim();
          if (!output) {
            throw new Error('Empty model response');
          }
          return output;
        });

      let result;
      try {
        result = await runFoodWithModel(GEMINI_PRIMARY_MODEL);
      } catch (primaryErr) {
        if (
          primaryErr instanceof AllGeminiKeysFailedError &&
          primaryErr.attempts > 0 &&
          (primaryErr.allOverloaded || primaryErr.lastStatusCode === 503 || primaryErr.lastStatusCode === 504)
        ) {
          console.warn('[ZindFit Server] Primary food model busy; falling back to gemini-3.1-flash-lite');
          result = await runFoodWithModel(GEMINI_FALLBACK_MODEL);
        } else {
          throw primaryErr;
        }
      }

      const disclaimer = DISCLAIMER_TEXT[dialect];
      const finalText = result.data.includes('کلینیک')
        ? result.data
        : `${result.data}\n\n—\n${disclaimer}`;

      res.json({
        ok: true,
        text: finalText,
        disclaimer,
        keySlot: result.keySlot,
      });
    } catch (err) {
      const failure = buildApiFailurePayload(err, dialect);
      res.status(failure.status).json({
        ok: false,
        text: failure.text,
        allKeysFailed: err instanceof AllGeminiKeysFailedError,
      });
    }
  });

  if (!isProd) {
    // Serve a WebSocket-free Vite HMR client shim since HMR WebSockets are disabled in the preview iframe
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(`
const styleSheets = new Map();
export function updateStyle(id, content) {
  let style = styleSheets.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    styleSheets.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = styleSheets.get(id);
  if (style) {
    style.remove();
    styleSheets.delete(id);
  }
}
export function injectQuery(id) { return id; }
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, watch: null },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    const slots = getConfiguredKeySlots();
    console.info(
      `[ZindFit Server] Listening on http://0.0.0.0:${port} (configured Gemini key slots: ${
        slots.length > 0 ? slots.join(', ') : 'none'
      })`
    );
  });
}

startServer().catch((err) => {
  console.error('[ZindFit Server] Startup failed:', err instanceof Error ? err.message : 'unknown');
  process.exit(1);
});
