import React, { useMemo, useState } from 'react';
import { Check, Search, SlidersHorizontal, X } from 'lucide-react';
import { FEATURES_100, FEATURE_PARTS } from '../data/features100';
import { FeatureItem, FeaturePartId, NavTab } from '../types/zindoofit';
import { useTr } from '../context/DialectContext';

interface All100FeaturesHubProps {
  onNavigateTab: (tab: NavTab) => void;
  onVoiceLogMeal: (spokenText: string) => void;
}

export const All100FeaturesHub: React.FC<All100FeaturesHubProps> = ({
  onNavigateTab,
  onVoiceLogMeal,
}) => {
  const { dialect, tr } = useTr();
  const [selectedPart, setSelectedPart] = useState<FeaturePartId | 'all'>('all');
  const [search, setSearch] = useState('');
  const [activeFeature, setActiveFeature] = useState<FeatureItem | null>(null);

  // Interactive workbench state inside modal
  const [weightInput, setWeightInput] = useState(78);
  const [heightInput, setHeightInput] = useState(175);
  const [waistInput, setWaistInput] = useState(86);
  const [neckInput, setNeckInput] = useState(38);
  const [ageInput, setAgeInput] = useState(26);
  const [rainbowColors, setRainbowColors] = useState<string[]>(['سەوز', 'سوور']);
  const [ketoFluChecks, setKetoFluChecks] = useState<string[]>(['سەرئێشە']);
  const [voiceStatus, setVoiceStatus] = useState<string>('');
  const [voiceResult, setVoiceResult] = useState<string>('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FEATURES_100.filter((f) => {
      if (selectedPart !== 'all' && f.part !== selectedPart) return false;
      if (!q) return true;
      return (
        f.titleKu.toLowerCase().includes(q) ||
        f.descKu.toLowerCase().includes(q) ||
        tr(f.titleKu).toLowerCase().includes(q) ||
        tr(f.descKu).toLowerCase().includes(q) ||
        String(f.id) === q
      );
    });
  }, [selectedPart, search, tr]);

  const handleOpenFeature = (feat: FeatureItem) => {
    if (['ai_lens', 'ai_keto_convert', 'ai_fridge', 'ai_workout', 'ai_chat'].includes(feat.toolKey)) {
      onNavigateTab('ai');
      return;
    }
    if (['food_db', 'barcode_scanner', 'grocery_list', 'portion_guide', 'hidden_sugar'].includes(feat.toolKey)) {
      onNavigateTab('foods');
      return;
    }
    if (['fasting_timer', 'gki_calc', 'calc_1rm', 'muscle_heatmap', 'rest_timer', 'hydration_glass', 'hr_zones', 'recovery_score', 'pdf_report'].includes(feat.toolKey)) {
      onNavigateTab('fasting_gym');
      return;
    }
    if (['xp_levels', 'challenges', 'badges_streaks', 'success_stories', 'qa_forum', 'leaderboard', 'virtual_plant'].includes(feat.toolKey)) {
      onNavigateTab('community');
      return;
    }
    setActiveFeature(feat);
  };

  const startVoiceLogging = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceStatus(
        tr(
          'وێبگەڕەکەت پشتگیریی مایکرۆفۆنی تۆمارکردنی دەنگ ناکات، دەتوانیت بە دەست بینووسیت.',
          'وێبگەڕێ تە پشتەڤانیا مایکرۆفۆنێ تۆمارکرنا دەنگی ناکەت، دشێی ب دەست بنڤیسی.'
        )
      );
      return;
    }
    try {
      const rec = new SpeechRec() as {
        lang: string;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        start: () => void;
      };
      rec.lang = dialect === 'badini' ? 'kmr-IQ' : 'ckb-IQ';
      setVoiceStatus(tr('گوێم گرتووە، ناوی ژەمەکە بڵێ...', 'گوهێ من ل تەیە، ناڤێ دانی بێژە...'));
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || '';
        setVoiceResult(transcript);
        setVoiceStatus(tr('تۆمارکرا!', 'هاتە تۆمارکرن!'));
        if (transcript) onVoiceLogMeal(transcript);
      };
      rec.onerror = () => {
        setVoiceStatus(
          tr(
            'نەتوانرا دەنگەکە وەربگیرێت، تکایە مۆڵەتی مایکرۆفۆن بدە.',
            'نەشیا دەنگ بهێتە وەرگرتن، هیڤیە دەستویریا مایکرۆفۆنی بدە.'
          )
        );
      };
      rec.start();
    } catch {
      setVoiceStatus(tr('ئامرازی دەنگ لەم ئامێرەدا بەردەست نییە.', 'ئامرازێ دەنگی د ڤێ ئامیرێ دا بەردەست نینە.'));
    }
  };

  const bodyFatPct = useMemo(() => {
    const val = 495 / (1.0324 - 0.19077 * Math.log10(Math.max(20, waistInput - neckInput)) + 0.15456 * Math.log10(heightInput)) - 450;
    return Math.max(5, Math.min(55, Number(val.toFixed(1))));
  }, [waistInput, neckInput, heightInput]);

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-white">
              {tr('ناوەندی تەواوی ١٠٠ تایبەتمەندیی زیندفیت', 'ناڤەندا تەماما ١٠٠ تایبەتمەندیێن زیندفیت')}
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              {tr(
                'هەر هەموو ٨ بەشەکە (١–١٠٠) لە یەک شوێندا — کلیک لەسەر هەر تایبەتمەندییەک بکە بۆ کارپێکردنی.',
                'هەمی ٨ پشک (١–١٠٠) د ئێک جهدا — کلیک ل سەر هەر تایبەتمەندیەکێ بکە بۆ کارپێکرنا وێ.'
              )}
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr('گەڕان لە ناو ١٠٠ تایبەتمەندی...', 'لێگەڕیان د ناڤ ١٠٠ تایبەتمەندیان دا...')}
              className="w-full rounded-xl bg-slate-900 border border-white/10 pr-10 pl-3 py-2 text-sm text-white placeholder:text-slate-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedPart('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
              selectedPart === 'all' ? 'bg-lime-400 text-slate-950' : 'bg-slate-900 text-slate-300'
            }`}
          >
            {tr('هەمووی (١٠٠)', 'هەمی (١٠٠)')}
          </button>
          {([1, 2, 3, 4, 5, 6, 7, 8] as FeaturePartId[]).map((pid) => (
            <button
              key={pid}
              type="button"
              onClick={() => setSelectedPart(pid)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                selectedPart === pid ? 'bg-cyan-400 text-slate-950' : 'bg-slate-900 text-slate-300'
              }`}
            >
              {tr(`بەشی ${pid} (${FEATURE_PARTS[pid].rangeKu})`, `پشکا ${pid} (${FEATURE_PARTS[pid].rangeKu})`)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((feat) => (
          <button
            key={feat.id}
            type="button"
            onClick={() => handleOpenFeature(feat)}
            className="text-right glass-panel rounded-2xl p-4 border border-white/10 hover:border-lime-400/50 transition-all flex flex-col justify-between gap-2 group"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{tr(FEATURE_PARTS[feat.part].titleKu)}</span>
                <span className="font-mono-num text-lime-400 font-bold">#{feat.id}</span>
              </div>
              <h3 className="text-sm font-bold text-white group-hover:text-lime-300 transition-colors">
                {tr(feat.titleKu)}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">{tr(feat.descKu)}</p>
            </div>
            <div className="text-[11px] font-semibold text-cyan-300 pt-1">
              {tr('کردنەوەی ئامراز ←', 'ڤەکرنا ئامرازی ←')}
            </div>
          </button>
        ))}
      </div>

      {/* Interactive Modal Workbench for dedicated utilities */}
      {activeFeature && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full glass-panel rounded-2xl p-6 space-y-4 border border-lime-400/30 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-lime-400 font-mono-num font-bold">
                  {tr(`تایبەتمەندی #${activeFeature.id}`, `تایبەتمەندیا #${activeFeature.id}`)}
                </div>
                <h3 className="text-lg font-bold text-white mt-0.5">{tr(activeFeature.titleKu)}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveFeature(null)}
                className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">{tr(activeFeature.descKu)}</p>

            {/* Specialized interactive widgets per toolKey */}
            {activeFeature.toolKey === 'electrolytes' && (
              <div className="rounded-xl bg-slate-900/90 p-4 space-y-2 text-xs text-slate-200">
                <div className="font-bold text-cyan-300">
                  {tr('پێداویستیی ڕۆژانەی کیتۆ:', 'پێدڤیا ڕۆژانە یا کیتۆ:')}
                </div>
                <div>
                  {tr(
                    '• سۆدیۆم (خوێی دەریا/پەمەیی): ٤,٠٠٠–٥,٠٠٠ ملگم (٢ کەوچکی چا)',
                    '• سۆدیۆم (خوێیا دەریایی/پیڤازی): ٤,٠٠٠–٥,٠٠٠ ملگم (٢ کەڤچکێن چایێ)'
                  )}
                </div>
                <div>
                  {tr(
                    '• پۆتاسیۆم (ئەڤۆکادۆ، سپێناغ): ٣,٥٠٠ ملگم',
                    '• پۆتاسیۆم (ئەڤۆکادۆ، سپێناخ): ٣,٥٠٠ ملگم'
                  )}
                </div>
                <div>
                  {tr(
                    '• مەگنیسیۆم (بادەم، تۆوی کولەکە): ٤٠٠ ملگم پێش خەوتن',
                    '• مەگنیسیۆم (بادەم، تۆڤێ کولندی): ٤٠٠ ملگم بەری نڤستنێ'
                  )}
                </div>
              </div>
            )}

            {activeFeature.toolKey === 'keto_flu' && (
              <div className="rounded-xl bg-slate-900/90 p-4 space-y-3">
                <div className="text-xs font-bold text-white">
                  {tr('نیشانەکانی ئەمڕۆت دیاری بکە:', 'نیشانێن خۆ یێن ئەڤرۆ دیار بکە:')}
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: 'سەرئێشە', label: tr('سەرئێشە', 'سەرئێشان') },
                    { key: 'بێهێزی', label: tr('بێهێزی', 'بێهێزی') },
                    { key: 'تینوویەتی', label: tr('تینوویەتی', 'تێهنیبوون') },
                    { key: 'کەوتنەگرژیی ماسولکە', label: tr('کەوتنەگرژیی ماسولکە', 'گرژبوونا ماسولکان') },
                  ].map((sym) => {
                    const active = ketoFluChecks.includes(sym.key);
                    return (
                      <button
                        key={sym.key}
                        type="button"
                        onClick={() =>
                          setKetoFluChecks((p) => (active ? p.filter((x) => x !== sym.key) : [...p, sym.key]))
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                          active ? 'bg-orange-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {sym.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-lime-300">
                  {tr(
                    'چارەسەری خێرا: ١ پەرداخ ئاو + نیو کەوچکی چا خوێی پەمەیی + ئاوی نیو لیمۆ بخۆرەوە.',
                    'چارەسەریا بلەز: ١ گلاسێ ئاڤێ + نیڤ کەڤچکێ چایێ خوێیا پیڤازی + ئاڤا نیڤ لیمۆیێ ڤەخۆ.'
                  )}
                </p>
              </div>
            )}

            {activeFeature.toolKey === 'body_fat' && (
              <div className="rounded-xl bg-slate-900/90 p-4 space-y-3">
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <label className="text-slate-400">{tr('باڵا (سم)', 'بەژن (سم)')}</label>
                    <input type="number" value={heightInput} onChange={(e) => setHeightInput(Number(e.target.value) || 170)} className="w-full mt-1 rounded-lg bg-slate-800 px-2 py-1.5 text-white font-mono-num" />
                  </div>
                  <div>
                    <label className="text-slate-400">{tr('کەمەر (سم)', 'کەمەر (سم)')}</label>
                    <input type="number" value={waistInput} onChange={(e) => setWaistInput(Number(e.target.value) || 80)} className="w-full mt-1 rounded-lg bg-slate-800 px-2 py-1.5 text-white font-mono-num" />
                  </div>
                  <div>
                    <label className="text-slate-400">{tr('مل (سم)', 'ستو (سم)')}</label>
                    <input type="number" value={neckInput} onChange={(e) => setNeckInput(Number(e.target.value) || 35)} className="w-full mt-1 rounded-lg bg-slate-800 px-2 py-1.5 text-white font-mono-num" />
                  </div>
                </div>
                <div className="text-sm font-bold text-lime-400 font-mono-num">
                  {tr(`ڕێژەی خەمڵێنراوی چەوری لەش: ${bodyFatPct}%`, `ڕێژەیا هژمارتی یا چەوریا لەشی: ${bodyFatPct}%`)}
                </div>
              </div>
            )}

            {activeFeature.toolKey === 'protein_calc' && (
              <div className="rounded-xl bg-slate-900/90 p-4 space-y-3">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-slate-400">{tr('کێش (کیلۆ)', 'سەنگ (کیلۆ)')}</label>
                    <input type="number" value={weightInput} onChange={(e) => setWeightInput(Number(e.target.value) || 70)} className="w-full mt-1 rounded-lg bg-slate-800 px-2 py-1.5 text-white font-mono-num" />
                  </div>
                  <div>
                    <label className="text-slate-400">{tr('تەمەن', 'ژیی')}</label>
                    <input type="number" value={ageInput} onChange={(e) => setAgeInput(Number(e.target.value) || 25)} className="w-full mt-1 rounded-lg bg-slate-800 px-2 py-1.5 text-white font-mono-num" />
                  </div>
                </div>
                <div className="text-sm font-bold text-cyan-300 font-mono-num">
                  {tr(
                    `پڕۆتینی پێویست: ${Math.round(weightInput * (ageInput > 45 ? 1.8 : 1.6))} گرام لە ڕۆژێکدا`,
                    `پرۆتینێ پێدڤی: ${Math.round(weightInput * (ageInput > 45 ? 1.8 : 1.6))} گرام د ڕۆژەکێ دا`
                  )}
                </div>
              </div>
            )}

            {activeFeature.toolKey === 'eat_rainbow' && (
              <div className="rounded-xl bg-slate-900/90 p-4 space-y-2">
                <div className="text-xs text-slate-300">
                  {tr('ڕەنگە خوراوەکانی ئەمڕۆ دیاری بکە:', 'ڕەنگێن خوارنێن ئەڤرۆ دیار بکە:')}
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: 'سەوز', label: tr('سەوز', 'کەسک') },
                    { key: 'سوور', label: tr('سوور', 'سۆر') },
                    { key: 'مۆر', label: tr('مۆر', 'مۆر') },
                    { key: 'زەرد', label: tr('زەرد', 'زەر') },
                    { key: 'سپی', label: tr('سپی', 'سپی') },
                  ].map((c) => {
                    const active = rainbowColors.includes(c.key);
                    return (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() =>
                          setRainbowColors((p) => (active ? p.filter((x) => x !== c.key) : [...p, c.key]))
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
                          active ? 'bg-lime-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeFeature.toolKey === 'voice_log' && (
              <div className="rounded-xl bg-slate-900/90 p-4 space-y-3">
                <button
                  type="button"
                  onClick={startVoiceLogging}
                  className="px-4 py-2 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs"
                >
                  {tr('دەستپێکردنی تۆمارکردن بە دەنگ', 'دەستپێکرنا تۆمارکرنێ ب دەنگی')}
                </button>
                {voiceStatus && <p className="text-xs text-lime-300">{voiceStatus}</p>}
                {voiceResult && (
                  <p className="text-xs text-white">
                    {tr(`تۆمارکرا: ${voiceResult}`, `هاتە تۆمارکرن: ${voiceResult}`)}
                  </p>
                )}
              </div>
            )}

            {activeFeature.toolKey === 'damage_control' && (
              <div className="rounded-xl bg-slate-900/90 p-4 space-y-2 text-xs text-slate-200 leading-relaxed">
                <div className="font-bold text-orange-300">
                  {tr('پلانی ٣-ڕۆژەی ڕێکخستنەوەی دوای لادان:', 'پلانا ٣-ڕۆژی یا ڕێکخستنەڤێ پشتی لادانێ:')}
                </div>
                <div>
                  {tr(
                    '١. ڕۆژی یەکەم: ١٦ کاتژمێر ڕۆژوو + ٣ لیتر ئاو + تەنها گۆشت و سەوزە.',
                    '١. ڕۆژا ئێکێ: ١٦ دەمژمێر ڕۆژی + ٣ لیتر ئاڤ + بتنێ گۆشت و کەسکاتی.'
                  )}
                </div>
                <div>
                  {tr(
                    '٢. ڕۆژی دووەم: ٢٠ خولەک ڕۆیشتنی خێرا دوای نانی نیوەڕۆ بۆ سوتاندنی گلایکۆجین.',
                    '٢. ڕۆژا دووێ: ٢٠ خۆلەک ڕێڤەچوونا بلەز پشتی فراڤینێ بۆ سۆتنا گلایکۆجینی.'
                  )}
                </div>
                <div>
                  {tr(
                    '٣. ڕۆژی سێیەم: گەڕانەوە بۆ ژەمی کیتۆی پڕ چەوری و گەیشتنەوە بە کیتۆسز.',
                    '٣. ڕۆژا سێیێ: زڤڕین بۆ دانێ کیتۆ یێ پڕ چەوری و گەهشتنەڤە ب کیتۆسزێ.'
                  )}
                </div>
              </div>
            )}

            {![
              'electrolytes',
              'keto_flu',
              'body_fat',
              'protein_calc',
              'eat_rainbow',
              'voice_log',
              'damage_control',
            ].includes(activeFeature.toolKey) && (
              <div className="rounded-xl bg-slate-900/90 p-4 space-y-2 text-xs text-slate-200 leading-relaxed">
                <div className="flex items-center gap-2 font-bold text-lime-300">
                  <SlidersHorizontal className="w-4 h-4" />
                  {tr('ئەم تایبەتمەندییە بە تەواوی لە پرۆفایلەکەتدا چالاکە', 'ئەڤ تایبەتمەندیە ب تەمامی د پرۆفایلا تەدا چالاکە')}
                </div>
                <p>
                  {tr(
                    'هەموو گۆڕانکارییەکان لە هەژماری گۆگڵەکەتدا پاشەکەوت دەبن و هاوتا دەکرێنەوە لەگەڵ پلانە ڕۆژانەکەتدا.',
                    'هەمی گوهۆڕین د هەژمارا گۆگڵا تەدا دهێنە هەلگرتن و دگەل پلانا تە یا ڕۆژانە دهێنە هەڤسەنگکرن.'
                  )}
                </p>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActiveFeature(null)}
                className="px-4 py-2 rounded-xl bg-lime-400 text-slate-950 font-bold text-xs"
              >
                {tr('باشە، داخستن', 'باشە، گرتن')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
