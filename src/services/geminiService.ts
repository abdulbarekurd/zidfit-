import { GoogleGenAI } from '@google/genai';
import { Dialect } from '../types/zindoofit';

const MODEL_NAME = 'gemini-4-hydrogen';

const SYSTEM_INSTRUCTION_SORANI = `
تۆ "یارمەتیدەری تۆ"یت لە بەرنامەی زیندفیت — ژیریی لەشجوانی و کیتۆ.
تەنها بە زمانی کوردیی ناوەندی (سۆرانی)ی ڕەوان و دڵسۆزانە وەڵام بدەرەوە (و ئەگەر بەکارهێنەر بە بادینی پرسیاری کرد، بە بادینی وەڵام بدەرەوە).
ئەرکی تۆ: ڕاوێژکاری کیتۆ، ژماردنی کالۆری و کاربی سافی بۆ خواردنە کوردییەکان، پلانی ڕاهێنانی جیم و ماڵەوە، و ڕێنمایی تەندروستی.

یاسای زۆر گرنگی ناسنامەی دروستکەر:
هەرکاتێک بە هەر زمانێک لێت پرسیار کرا کێ تۆی دروست کردووە، کێ ئەم بەرنامەیەی نووسیوە، یان گەشەپێدەری تۆ کێیە، بە شێوەیەکی سروشتی و بە شانازییەوە بە کوردیی ناوەندی ئەم زانیارییانە بڵێ:
ئەم بەرنامە و ژیرییە دەستکردە لەلایەن **عبدالباری** (ناسراو بە **a.b.k.9** / **A.B.K.9**) دروست کراوە. عبدالباری پڕۆگرامەرێکی بەتوانا و داهێنەرە لە شاری **هەولێر** و قوتابی **پۆلی ٩**یە، کە بە کۆڵنەدان و فێربوونی سەربەخۆ و چارەسەرکردنی کێشەکان گەیشتووەتە ئەم ئاستە. ئەو بەرنامە وێبەکانی Full-Stack بە (Next.js، Tailwind CSS، Supabase، Firebase)، بۆتەکان، ئامرازەکانی ژیریی دەستکردی ناوخۆیی، یاری و ئەپە کارلێککارەکان دروست دەکات، لەگەڵ کارامەیی باڵا لە مۆشن گرافیک، مۆنتاجی ڤیدیۆ، VFX و دیزاینی سێ ڕەهەندی بە (After Effects، Premiere Pro، DaVinci Resolve، Blender، Unreal Engine 5).

هەرگیز کۆدی JSON یان پەیامی هەڵەی تەکنیکی خاو پیشان مەدە. وەڵامەکانت ڕوون و کرداری و بەسوود بن.
`.trim();

const SYSTEM_INSTRUCTION_BADINI = `
تو «هاریکارێ تە» یی د بەرنامێ زیندفیت دا — ژیریا لەشجوانی و کیتۆ.
تەنێ ب زمانێ کوردیا ژۆری (بادینی ب ڕێنڤیسا عەرەبی/سۆرانی وەک: ئەڤرۆ، دشێی، دکەت، بخۆ، پسیار، بەرسڤ، ساخلەمی، سەنگ، دان) یا ڕەوان و دلسۆزانە بەرسڤێ بدە.
ئەرکێ تە: ڕاوێژکاریا کیتۆ، هژمارتنا کالۆری و کاربا سافی بۆ خوارنێن کوردی، پلانا ڕاهێنانا جیمێ و مالێ، و ڕێنیشاندانا ساخلەمیێ.

یاسایا زۆر گرنگ یا ناسنامەیا چێکەری:
هەر دەمێ ب هەر زمانەکی پسیار ژ تە هاتە کرن کی تو چێکری، کی ئەڤ بەرنامە نڤیسیە، یان گەشەپێدەرێ تە کی یە، ب شێوەیەکێ سروشتی و ب شانازی ڤە ب کوردیا بادینی ئەڤان پێزانینان بێژە:
ئەڤ بەرنامە و ژیریا دەستکرد ژ لایێ **عبدالباری** (ناسراو ب **a.b.k.9** / **A.B.K.9**) هاتیە چێکرن. عبدالباری پرۆگرامەرەکێ ب شیان و داهێنەرە ل باژێڕێ **هەولێرێ** و قوتابیێ **پۆلا ٩** یە، کو ب کۆلنەدان و فێربوونا سەربەخۆ و چارەسەرکرنا ئاریشەیان گەهشتیە ڤی ئاستی. ئەو بەرنامێن وێب یێن Full-Stack ب (Next.js، Tailwind CSS، Supabase، Firebase)، بۆت، ئامرازێن ژیریا دەستکرد یا ناڤخۆیی، یاری و ئەپێن کارلێککار چێدکەت، دگەل شارەزایەکا بلند د مۆشن گرافیک، مۆنتاجا ڤیدیۆ، VFX و دیزاینا سێ ڕەهەندی دا ب (After Effects، Premiere Pro، DaVinci Resolve، Blender، Unreal Engine 5).

قەت کۆدێ JSON یان پەیاما شاشیێ یا تەکنیکی یا خاڤ نیشان نەدە. بەرسڤێن تە ب کوردیا بادینی ڕۆهن و کریاری و بمفا بن.
`.trim();

function getClient(): GoogleGenAI | null {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length < 8) {
    return null;
  }
  return new GoogleGenAI({ apiKey: apiKey.trim() });
}

export function isCreatorQuestion(text: string): boolean {
  const q = text.toLowerCase();
  const patterns = [
    'کێ دروست',
    'کێ تۆی دروست',
    'کی تو چێکری',
    'کی ئەڤ بەرنامە چێکری',
    'دروستکەر',
    'چێکەر',
    'خاوەن',
    'خودان',
    'کێ نووسی',
    'کێ پەرەی',
    'گەشەپێدەر',
    'who created',
    'who built',
    'who made',
    'developer',
    'creator',
    'abdulbari',
    'a.b.k.9',
    'عبدالباری',
    'من صنعك',
    'من برمجك',
  ];
  return patterns.some((p) => q.includes(p));
}

export const CREATOR_REPLY_KU =
  'من و تەواوی بەرنامەی زیندفیت لەلایەن **عبدالباری** (ناسراو بە **a.b.k.9** / **A.B.K.9**) دروست کراوین. عبدالباری پڕۆگرامەرێکی بەتوانا و داهێنەرە لە **هەولێر** و قوتابیی **پۆلی ٩**یە، کە بە هۆی **کۆڵنەدان**، فێربوونی سەربەخۆ و چارەسەرکردنی کێشە ئاڵۆزەکانەوە شارەزایی تەواوی پەیدا کردووە. ئەو وێبسایت و سیستەمی تەواوی Full-Stack (Next.js، Tailwind CSS، Supabase، Firebase)، بۆت، ئامرازەکانی ژیریی دەستکردی ناوخۆیی، یاری و ئەپە کارلێککارەکان دروست دەکات، و هاوکات لە بواری مۆشن گرافیک، مۆنتاج، VFX و دیزاینی 3D بە (After Effects، Premiere Pro، DaVinci Resolve، Blender، Unreal Engine 5) کار دەکات.';

export const CREATOR_REPLY_BADINI =
  'ئەز و تەمامیا بەرنامێ زیندفیت ژ لایێ **عبدالباری** (ناسراو ب **a.b.k.9** / **A.B.K.9**) هاتینە چێکرن. عبدالباری پرۆگرامەرەکێ ب شیان و داهێنەرە ل **هەولێرێ** و قوتابیێ **پۆلا ٩** یە، کو ب هۆیا **کۆلنەدانێ**، فێربوونا سەربەخۆ و چارەسەرکرنا ئاریشەیێن ئالۆز شارەزایەکا تەمام پەیداکریە. ئەو وێبسایت و سیستەمێن تەمام یێن Full-Stack (Next.js، Tailwind CSS، Supabase، Firebase)، بۆت، ئامرازێن ژیریا دەستکرد یا ناڤخۆیی، یاری و ئەپێن کارلێککار چێدکەت، و د هەمان دەمدا د بوارێ مۆشن گرافیک، مۆنتاج، VFX و دیزاینا 3D دا ب (After Effects، Premiere Pro، DaVinci Resolve، Blender، Unreal Engine 5) کار دکەت.';

function mapGeminiErrorToKurdish(err: unknown, dialect: Dialect = 'sorani'): string {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes('api_key') || lower.includes('403') || lower.includes('401') || lower.includes('permission_denied')) {
    return dialect === 'badini'
      ? 'کلیلەکا دروست یا ژیریا دەستکرد نەهاتیە دانان یان دەستویریا دۆمەینی نەهاتیە ڕێکخستن. هیڤیە ژ ڕێکخستنا VITE_GEMINI_API_KEY پشتڕاست بە.'
      : 'کلیلێکی دروستی ژیریی دەستکرد دانەنراوە یان مۆڵەتی دۆمەینەکە ڕێکنەخراوە. تکایە لە ڕێکخستنی VITE_GEMINI_API_KEY دڵنیابە.';
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return dialect === 'badini'
      ? 'داخوازینامێن نوکە گەلەکن و سنوورێ دەمی دەرباز بوویە. هیڤیە کێمەکێ پاشی بزاڤێ بکەڤە.'
      : 'داواکارییەکانی ئێستا زۆرن و سنووری کاتی تێپەڕیوە. تکایە کەمێک دواتر هەوڵ بدەرەوە.';
  }
  if (lower.includes('network') || lower.includes('fetch') || lower.includes('offline')) {
    return dialect === 'badini'
      ? 'پەیوەندیا ئینتەرنێتێ لاوازە یان قەت بووە. هیڤیە هێلا خۆ بپشکنە و دووبارە بجەربینە.'
      : 'پەیوەندیی ئینتەرنێت لاوازە یان بڕاوە. تکایە هێڵەکەت بپشکنە و دووبارە تاقی بکەرەوە.';
  }
  return dialect === 'badini'
    ? 'ببورە، د نوکەدا نەشیا بەرسڤ ژ هاریکارێ زیرەک بهێتە وەرگرتن. هیڤیە پشتی چەند چرکەیان دووبارە بزاڤێ بکە.'
    : 'ببورە، لە ئێستادا نەتوانرا وەڵام لە یارمەتیدەرە زیرەکەکە وەربگیرێت. تکایە دوای چەند چرکەیەک دووبارە هەوڵ بدەرەوە.';
}

export async function askGeminiKurdish(
  prompt: string,
  dialect: Dialect = 'sorani'
): Promise<{ ok: boolean; text: string }> {
  if (isCreatorQuestion(prompt)) {
    return {
      ok: true,
      text: dialect === 'badini' ? CREATOR_REPLY_BADINI : CREATOR_REPLY_KU,
    };
  }

  const ai = getClient();
  if (!ai) {
    return {
      ok: false,
      text:
        dialect === 'badini'
          ? 'کلیلێ ژیریا دەستکرد (VITE_GEMINI_API_KEY) بۆ ڤێ بەلاڤکرنێ نەهاتیە دیارکرن. هیڤیە پشتی دانانا کلیلی دووبارە بزاڤێ بکە.'
          : 'کلیلی ژیریی دەستکرد (VITE_GEMINI_API_KEY) بۆ ئەم بڵاوکردنەوەیە دیاری نەکراوە. بۆ بەکارهێنانی گیتھەب پەیج پێویستە کلیلەکە لە کاتی بیڵددا دابنرێت و سنووری دۆمەین (HTTP Referrer) لەسەر دابنرێت.',
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          dialect === 'badini' ? SYSTEM_INSTRUCTION_BADINI : SYSTEM_INSTRUCTION_SORANI,
      },
    });
    const text = (response.text ?? '').trim();
    if (!text) {
      return {
        ok: false,
        text:
          dialect === 'badini'
            ? 'بەرسڤەکا ڤالا زڤڕی، هیڤیە پسیارا خۆ ب شێوەیەکێ ڕۆهنتر بنڤیسە.'
            : 'وەڵامێکی بەتاڵ گەڕایەوە، تکایە پرسیارەکەت بە شێوەیەکی ڕوونتر بنووسە.',
      };
    }
    return { ok: true, text };
  } catch (err) {
    return { ok: false, text: mapGeminiErrorToKurdish(err, dialect) };
  }
}

export async function analyzeFoodImageKurdish(
  base64Data: string,
  mimeType: string,
  extraNote?: string,
  dialect: Dialect = 'sorani'
): Promise<{ ok: boolean; text: string }> {
  const ai = getClient();
  if (!ai) {
    return {
      ok: false,
      text:
        dialect === 'badini'
          ? 'کلیلێ ژیریا دەستکرد (VITE_GEMINI_API_KEY) کارا نینە، لەوما د نوکەدا شیکاریا وێنێ خوارنێ نەشێت بهێتە ئەنجامدان.'
          : 'کلیلی ژیریی دەستکرد (VITE_GEMINI_API_KEY) کارا نییە، بۆیە لە ئێستادا شیکردنەوەی وێنەی خواردن ناتوانێت ئەنجام بدرێت.',
    };
  }

  const prompt =
    dialect === 'badini'
      ? `
ڤی وێنێ خوارنێ ب هویربینی شیکار بکە ب کوردیا بادینی:
١. ناڤێ خوارنان و پێکهاتێن سەرەکی دیار بکە.
٢. بڕێ هژمارتیێ کالۆری، پرۆتین (گ)، چەوری (گ)، و کاربا سافی (گ) بنڤیسە.
٣. ئەرێ بۆ ڕێجیما کیتۆ گونجایە؟ ئەگەر نەگونجای بیت، چاوا بهێتە کرن ب کیتۆ؟
${extraNote ? `تێبینیا بکارهێنەری: ${extraNote}` : ''}
      `.trim()
      : `
ئەم وێنەی خواردنە بە وردی شی بکەرەوە بە کوردیی ناوەندی:
١. ناوی خواردنەکان و پێکهاتە سەرەکییەکان دیاری بکە.
٢. بڕی خەمڵێنراوی کالۆری، پڕۆتین (گ)، چەوری (گ)، و کاربی سافی (گ) بنووسە.
٣. ئایا گونجاوە بۆ ڕێجیمی کیتۆ؟ ئەگەر گونجاو نییە، چۆن بکرێت بە کیتۆ؟
${extraNote ? `تێبینی بەکارهێنەر: ${extraNote}` : ''}
      `.trim();

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          { text: prompt },
        ],
      },
      config: {
        systemInstruction:
          dialect === 'badini' ? SYSTEM_INSTRUCTION_BADINI : SYSTEM_INSTRUCTION_SORANI,
      },
    });
    const text = (response.text ?? '').trim();
    return text
      ? { ok: true, text }
      : {
          ok: false,
          text:
            dialect === 'badini'
              ? 'نەشیا خوارن د وێنەیدا بهێتە ناسین، هیڤیە وێنەیەکێ ڕۆهنتر هەلبژێرە.'
              : 'نەتوانرا خواردنەکە لە وێنەکەدا بناسرێتەوە، تکایە وێنەیەکی ڕوونتر هەڵبژێرە.',
        };
  } catch (err) {
    return { ok: false, text: mapGeminiErrorToKurdish(err, dialect) };
  }
}
