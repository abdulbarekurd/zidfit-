import React, { useEffect, useRef, useState } from 'react';
import { Camera, ChefHat, Lock, Send, Sparkles, Utensils } from 'lucide-react';
import { analyzeFoodImageKurdish, askGeminiKurdish } from '../services/geminiService';
import { Dialect, UserProfile } from '../types/zindoofit';
import { useTr } from '../context/DialectContext';

interface AiAssistantViewProps {
  dialect: Dialect;
  profile: UserProfile | null;
  freeChatsUsed: number;
  isVip: boolean;
  onConsumeFreeChat: () => Promise<void>;
  onSaveAiPlan: (type: 'chat' | 'meal_plan' | 'workout_plan' | 'food_scan', prompt: string, response: string) => Promise<void>;
  onGoVip: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  dialect,
  freeChatsUsed,
  isVip,
  onConsumeFreeChat,
  onSaveAiPlan,
  onGoVip,
}) => {
  const { tr } = useTr();
  const welcomeText = tr(
    'سڵاو! من «یارمەتیدەری تۆ»م لە زیندفیت. یەک نامەی خۆڕایی لەبەردەستتە بۆ پرسیارکردن دەربارەی کیتۆ، خواردنی کوردی یان پلانی جیم.',
    'سلاڤ! ئەز «هاریکارێ تە» مە د زیندفیت دا. ئێک ناما بەلاش ل بەر دەستێ تە یە بۆ پسیارکرنێ ل سەر کیتۆ، خوارنێن کوردی یان پلانا جیمێ.'
  );

  const [mode, setMode] = useState<'chat' | 'lens' | 'fridge' | 'keto_convert'>('chat');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: welcomeText,
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.map((m) => (m.id === 'welcome' ? { ...m, text: welcomeText } : m))
    );
  }, [welcomeText]);

  const isLocked = !isVip && freeChatsUsed >= 1;

  const handleSend = async (customPrompt?: string, saveType: 'chat' | 'meal_plan' | 'workout_plan' = 'chat') => {
    const promptText = (customPrompt ?? input).trim();
    if (!promptText || loading) return;

    if (isLocked) {
      return;
    }

    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}_u`, role: 'user', text: promptText },
    ]);
    if (!customPrompt) setInput('');
    setLoading(true);

    try {
      await onConsumeFreeChat();
      const res = await askGeminiKurdish(promptText, dialect);
      setMessages((prev) => [
        ...prev,
        { id: `${Date.now()}_a`, role: 'assistant', text: res.text },
      ]);
      if (res.ok) {
        await onSaveAiPlan(saveType, promptText, res.text);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isLocked) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      setScanPreview(dataUrl);
      const base64 = dataUrl.split(',')[1];
      if (!base64) return;
      setLoading(true);
      try {
        await onConsumeFreeChat();
        const res = await analyzeFoodImageKurdish(base64, file.type || 'image/jpeg', input, dialect);
        setScanResult(res.text);
        if (res.ok) {
          await onSaveAiPlan('food_scan', tr('شیکردنەوەی وێنەی خواردن', 'شیکاریا وێنێ خوارنێ'), res.text);
        }
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const remainingFree = Math.max(0, 1 - freeChatsUsed);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">
            {tr('یارمەتیدەری تۆ — ژیریی دەستکرد', 'هاریکارێ تە — ژیریا دەستکرد')}
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            {isVip
              ? tr('ئەندامێتی VIP چالاکە — بەکارهێنانی بێسنوور', 'ئەندامبوونا VIP چالاکە — بکارئینانا بێسنوور')
              : tr(
                  `ژمارەی نامەی خۆڕایی ماوە: ${remainingFree} لە ١`,
                  `ژمارا نامێن بێ بەرامبەر یێن ماین: ${remainingFree} ژ ١`
                )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-900 border border-white/10">
          {[
            { id: 'chat', label: tr('گفتوگۆی ڕاهێنەر', 'گۆتوبێژا ڕاهێنەری'), icon: Sparkles },
            { id: 'lens', label: tr('شیکردنەوەی وێنەی قاپ', 'شیکاریا وێنێ سەحنی'), icon: Camera },
            { id: 'fridge', label: tr('شێفی ناو سەلاجە', 'شێفێ د ناڤ سەلاجێ دا'), icon: ChefHat },
            { id: 'keto_convert', label: tr('گۆڕەری خواردن بۆ کیتۆ', 'گوهۆڕێ خوارنێ بۆ کیتۆ'), icon: Utensils },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id as typeof mode)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-lime-400 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {isLocked && (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold text-amber-200">
                {tr('نامە خۆڕاییەکەت بەکارهێناوە', 'تە ناما خۆ یا بێ بەرامبەر بکارئینا')}
              </h3>
              <p className="text-sm text-amber-100/80 mt-0.5">
                {tr(
                  'بۆ بەردەوامبوون لە گفتوگۆی بێسنوور لەگەڵ «یارمەتیدەری تۆ»، شیکردنەوەی قاپ و دروستکردنی پلانی کیتۆ و جیم، ئەندامێتی VIP چالاک بکە.',
                  'بۆ بەردەوامبوونێ د گۆتوبێژا بێسنوور دگەل «هاریکارێ تە»، شیکاریا سەحنی و چێکرنا پلانا کیتۆ و جیمێ، ئەندامبوونا VIP چالاک بکە.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoVip}
            className="px-5 py-2.5 rounded-xl bg-lime-400 text-slate-950 font-bold text-sm hover:bg-lime-300 transition-colors whitespace-nowrap shrink-0"
          >
            {tr('چالاککردنی VIP بە نرخی گونجاو', 'چالاککرنا VIP ب بهایەکێ گونجای')}
          </button>
        </div>
      )}

      {mode === 'lens' ? (
        <div className="glass-panel rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-white">
                {tr('چاوی زیرەکی خواردن (کامێرا و وێنە)', 'چاڤێ زیرەکێ خوارنێ (کامێرا و وێنە)')}
              </h3>
              <p className="text-sm text-slate-400">
                {tr(
                  'وێنەی قاپەکەت باربکە یان بگرە بۆ زانینی کالۆری، ماکرۆکان و گونجاوبوون بۆ کیتۆ.',
                  'وێنێ سەحنێ خۆ باربکە یان بگرە دا کو کالۆری، ماکرۆیان و گونجانا بۆ کیتۆ بزانی.'
                )}
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleImageUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={isLocked || loading}
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-bold text-sm hover:bg-cyan-300 disabled:opacity-50 flex items-center gap-2 whitespace-nowrap"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              {tr('هەڵبژاردن یان گرتنی وێنەی خواردن', 'هەلبژارتن یان گرتنا وێنێ خوارنێ')}
            </button>
          </div>

          {scanPreview && (
            <div className="grid md:grid-cols-2 gap-5 items-start">
              <img
                src={scanPreview}
                alt={tr('وێنەی خواردن', 'وێنێ خوارنێ')}
                className="w-full max-h-72 object-cover rounded-xl border border-white/10"
              />
              <div className="rounded-xl bg-slate-900/90 border border-white/10 p-4 text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                {loading
                  ? tr('خەریکی شیکردنەوەی خواردنەکەم...', 'مژوولێ شیکارکرنا خوارنێ مە...')
                  : scanResult || tr('ئەنجام لێرەدا دەردەکەوێت', 'ئەنجام ل ڤێرێ دێ دەرکەڤیت')}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="glass-panel rounded-2xl p-5 flex flex-col gap-4">
          {mode === 'fridge' && (
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-4 text-sm text-slate-300">
              {tr(
                'ئەو پێداویستییانەی لە سەلاجەکەتدا هەیە بینووسە (بۆ نموونە: هێلکە، پەنیر، تەماتە، گوێز، سنگە مریشک) تاکو ژەمێکی کیتۆی خێرات بۆ دروست بکەم.',
                'ئەو پێدڤیێن د ناڤ سەلاجا تەدا هەین بنڤیسە (بۆ نموونە: هێک، پەنیر، تەماتە، گویز، سینگێ مریشکێ) دا کو دانەکێ کیتۆ یێ بلەز بۆ تە چێکەم.'
              )}
            </div>
          )}
          {mode === 'keto_convert' && (
            <div className="rounded-xl bg-slate-900/70 border border-white/10 p-4 text-sm text-slate-300">
              {tr(
                'ناوی هەر خواردنێکی کوردی بنووسە (وەک: یاپراخ، بریانی، کوفتە، فاسۆلیا) تاکو بگۆڕدرێت بۆ وەشانی تەواوی کیتۆ بە کەمترین کارب.',
                'ناڤێ هەر خوارنەکا کوردی بنڤیسە (وەک: یاپراخ، بریانی، کفتە، فاسۆلیا) دا کو بهێتە گوهۆڕین بۆ وەشانێ تەمامێ کیتۆ ب کێمترین کارب.'
              )}
            </div>
          )}

          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-start' : 'justify-end'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-lime-400/15 border border-lime-400/30 text-lime-100'
                      : 'bg-slate-900/90 border border-white/10 text-slate-100'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-xs text-cyan-300">
                {tr('خەریکی بیرکردنەوەم...', 'مژوولێ هزرکرنێ مە...')}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isLocked || loading}
              onClick={() =>
                handleSend(
                  tr(
                    'پلانێکی کیتۆی یەک ڕۆژەم بۆ بنووسە بە خواردنی کوردی کە کاربی سافی لە ٢٠ گرام کەمتر بێت.',
                    'پلانەکا کیتۆ یا ئێک ڕۆژی ب خوارنا کوردی بۆ من بنڤیسە کو کاربا سافی ژ ٢٠ گرامان کێمتر بیت.'
                  ),
                  'meal_plan'
                )
              }
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs text-slate-200 whitespace-nowrap"
            >
              {tr('پلانی کیتۆی کوردی', 'پلانا کیتۆ یا کوردی')}
            </button>
            <button
              type="button"
              disabled={isLocked || loading}
              onClick={() =>
                handleSend(
                  tr(
                    'یاپراخی کوردی چۆن بگۆڕم بۆ ڕێجیمی کیتۆ؟',
                    'یاپراخا کوردی چاوا بگوهۆڕم بۆ ڕێجیما کیتۆ؟'
                  ),
                  'meal_plan'
                )
              }
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs text-slate-200 whitespace-nowrap"
            >
              {tr('یاپراخ بە کیتۆ', 'یاپراخ ب کیتۆ')}
            </button>
            <button
              type="button"
              disabled={isLocked || loading}
              onClick={() =>
                handleSend(
                  tr(
                    'ڕاهێنانێکی ٤ ڕۆژەی جیمم بۆ دروست بکە بۆ توانەوەی چەوری و پاراستنی ماسولکە.',
                    'ڕاهێنانەکا ٤ ڕۆژی یا جیمێ بۆ من چێکە بۆ حەلاندنا چەوری و پاراستنا ماسولکان.'
                  ),
                  'workout_plan'
                )
              }
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs text-slate-200 whitespace-nowrap"
            >
              {tr('پلانی جیم', 'پلانا جیمێ')}
            </button>
            <button
              type="button"
              disabled={isLocked || loading}
              onClick={() =>
                handleSend(tr('کێ تۆی دروست کردووە؟', 'کی تو چێکری؟'))
              }
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs text-slate-200 whitespace-nowrap"
            >
              {tr('دروستکەری بەرنامە کێیە؟', 'چێکەرێ بەرنامەی کی یە؟')}
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const prefix =
                mode === 'fridge'
                  ? tr(
                      'ئەم شتانەم لە سەلاجەدا هەیە، خواردنێکی کیتۆی پێ دروست بکە: ',
                      'ئەڤ تشتە د ناڤ سەلاجا من دا هەنە، خوارنەکا کیتۆ پێ چێکە: '
                    )
                  : mode === 'keto_convert'
                  ? tr(
                      'ئەم خواردنە کوردییە بگۆڕە بۆ کیتۆ و بڕی ماکرۆکانی بنووسە: ',
                      'ڤێ خوارنا کوردی بگوهۆڕە بۆ کیتۆ و بڕێ ماکرۆیێن وێ بنڤیسە: '
                    )
                  : '';
              handleSend(prefix + input);
            }}
            className="flex items-center gap-2 pt-2 border-t border-white/10"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isLocked || loading}
              placeholder={
                isLocked
                  ? tr('پێویستە ئەندامێتی VIP چالاک بکەیت...', 'پێدڤیە ئەندامبوونا VIP چالاک بکەی...')
                  : tr('پرسیارەکەت بە کوردی بنووسە...', 'پسیارا خۆ ب کوردی بنڤیسە...')
              }
              className="flex-1 rounded-xl bg-slate-900 border border-white/10 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-lime-400"
            />
            <button
              type="submit"
              disabled={isLocked || loading || !input.trim()}
              className="px-5 py-3 rounded-xl bg-lime-400 text-slate-950 font-bold text-sm hover:bg-lime-300 disabled:opacity-50 flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              {tr('ناردن', 'هنارتن')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
