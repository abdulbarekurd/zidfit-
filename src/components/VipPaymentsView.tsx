import React, { useState } from 'react';
import { Check, Clock, Copy, CreditCard, Crown, ExternalLink, Lock, Send } from 'lucide-react';
import { PaymentMethodId, PaymentRequest, UserProfile, VipPlanId } from '../types/zindoofit';
import { useTr } from '../context/DialectContext';

interface VipPaymentsViewProps {
  profile: UserProfile | null;
  myRequests: PaymentRequest[];
  trialUsed?: boolean;
  trialDaysLeft?: number;
  onStartFreeTrial?: () => Promise<void>;
  onSubmitPayment: (payload: {
    planId: VipPlanId;
    amountIqd: number;
    paymentMethod: PaymentMethodId;
    transactionRef: string;
    note: string;
  }) => Promise<void>;
  onSignIn: () => void;
}

const VIP_PLANS: Array<{
  id: VipPlanId;
  titleKu: string;
  durationKu: string;
  audienceKu: string;
  priceIqd: number;
  priceTextKu: string;
  featuresKu: string[];
}> = [
  {
    id: 'monthly_lite',
    titleKu: 'پاکێجی مانگانە',
    durationKu: 'ماوە: ٣٠ ڕۆژ',
    audienceKu: 'بۆ دەستپێکی کیتۆ و جیم',
    priceIqd: 5000,
    priceTextKu: '٥,٠٠٠ دینار / مانگ',
    featuresKu: [
      'چاتی بێسنوور لەگەڵ «یارمەتیدەری تۆ»',
      'ڕووکاری زێڕین و ڕەش + جلی VIP بۆ پاندا',
      'نیشانەی VIP و شاردنەوەی داتا لە ئەندامان',
    ],
  },
  {
    id: 'quarterly_pro',
    titleKu: 'پاکێجی ٣ مانگە (باشترین نرخ)',
    durationKu: 'ماوە: ٩٠ ڕۆژ',
    audienceKu: 'بۆ گەیشتن بە ئامانجی سەرەکی',
    priceIqd: 12000,
    priceTextKu: '١٢,٠٠٠ دینار / ٣ مانگ',
    featuresKu: [
      'هەموو تایبەتمەندییەکانی VIP بێسنوور',
      'دروستکردنی خشتەی خواردن و جیمی تایبەت',
      'چاودێریی کیتۆن و شەکر و ڕاپۆڕتی PDF',
    ],
  },
  {
    id: 'yearly_vip',
    titleKu: 'پاکێجی ساڵانەی VIP',
    durationKu: 'ماوە: ٣٦٥ ڕۆژ',
    audienceKu: 'بۆ بەردەوامی و لەشجوانی ساڵانە',
    priceIqd: 35000,
    priceTextKu: '٣٥,٠٠٠ دینار / ساڵ',
    featuresKu: [
      'داشکاندنی ٤٢٪ بە بەراورد بە مانگانە',
      'ئامرازی تەواوی ١٤٠+ تایبەتمەندی بێ قفڵ',
      'پشتگیریی خێرای چالاککردن و نیشانەی VIP',
    ],
  },
];

const PAYMENT_METHODS: Array<{
  id: PaymentMethodId;
  nameKu: string;
  accountInfo: string;
  hintKu: string;
}> = [
  { id: 'fastpay', nameKu: 'FastPay (فاستپەی)', accountInfo: '0750 000 0000', hintKu: 'گواستنەوەی خێرا بۆ ژمارەی فاستپەی' },
  { id: 'fib', nameKu: 'FIB (بانکی یەکەمی عێراق)', accountInfo: 'FIB: 0750 000 0000 / IBAN-IQ-FIB', hintKu: 'گواستنەوەی ناوخۆیی لە ئەپی FIB' },
  { id: 'zaincash', nameKu: 'ZainCash (زەین کاش)', accountInfo: '0780 000 0000', hintKu: 'ناردنی ڕاستەوخۆ لە ڕێگەی زەین کاش' },
  { id: 'asiahawala', nameKu: 'AsiaHawala (ئاسیا حەواڵە)', accountInfo: '0770 000 0000', hintKu: 'گواستنەوە بۆ جزدانی ئاسیا حەواڵە' },
  { id: 'bank_transfer', nameKu: 'حەواڵەی بانکی', accountInfo: 'IBAN: IQ94ZIND000041928371', hintKu: 'حەواڵەی بانکی ناوخۆیی و نێودەوڵەتی' },
  { id: 'card', nameKu: 'کارت (Visa / Mastercard)', accountInfo: '4111-XXXX-XXXX-ZINDFIT', hintKu: 'پارەدان بە کارتی بانکی' },
  { id: 'digital_link', nameKu: 'لینکی دیجیتاڵی', accountInfo: 'https://pay.zindfit.krd/vip', hintKu: 'پارەدان لە ڕێگەی لینکی پارەدانی خێرا' },
];

export const VipPaymentsView: React.FC<VipPaymentsViewProps> = ({
  profile,
  myRequests,
  trialUsed = false,
  trialDaysLeft = 0,
  onStartFreeTrial,
  onSubmitPayment,
  onSignIn,
}) => {
  const { tr } = useTr();
  const [selectedPlan, setSelectedPlan] = useState<VipPlanId>('quarterly_pro');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodId>('fastpay');
  const [transactionRef, setTransactionRef] = useState('');
  const [note, setNote] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);

  const activePlan = VIP_PLANS.find((p) => p.id === selectedPlan) || VIP_PLANS[1];
  const activeMethod = PAYMENT_METHODS.find((m) => m.id === selectedMethod) || PAYMENT_METHODS[0];

  const paidDaysRemaining =
    profile?.vipStatus === 'active' && profile.vipExpiresAtMs && profile.vipExpiresAtMs > Date.now()
      ? Math.max(1, Math.ceil((profile.vipExpiresAtMs - Date.now()) / (1000 * 60 * 60 * 24)))
      : 0;

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onSignIn();
      return;
    }
    if (!transactionRef.trim()) return;
    setSubmitting(true);
    setSubmitMessage(null);
    try {
      await onSubmitPayment({
        planId: activePlan.id,
        amountIqd: activePlan.priceIqd,
        paymentMethod: activeMethod.id,
        transactionRef: transactionRef.trim(),
        note: note.trim(),
      });
      setTransactionRef('');
      setNote('');
      setSubmitMessage(
        tr(
          'داواکاریی پشتڕاستکردنەوەی پارەدان بە سەرکەوتوویی نێردرا و دوای پشکنینی ئەدمین چالاک دەبێت.',
          'داخوازیناما پشتڕاستکرنا پارەدانێ ب سەرکەفتی هاتە هنارتن و پشتی پشکنینا ئەدمینی دێ چالاک بیت.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappReceiptText = encodeURIComponent(
    tr(
      `سڵاو، پارەدانم بۆ زیندفیت VIP ئەنجامدا.\nئیمێڵ: ${profile?.email || '-'}\nناسنامەی بەکارهێنەر: ${profile?.uid || '-'}\nپاکێج: ${activePlan.titleKu}\nڕێگەی پارەدان: ${activeMethod.nameKu}\nژمارەی پڕۆسە: ${transactionRef || 'هاوپێچ دەکرێت'}`,
      `سلاڤ، من پارەدانا خۆ بۆ زیندفیت VIP ئەنجام دا.\nئیمێل: ${profile?.email || '-'}\nناسنامەیا بکارهێنەری: ${profile?.uid || '-'}\nپاکێج: ${tr(activePlan.titleKu)}\nڕێکا پارەدانێ: ${tr(activeMethod.nameKu)}\nژمارا پرۆسێ: ${transactionRef || 'دێ هێتە هاوپێچکرن'}`
    )
  );

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <Crown className="w-6 h-6 text-amber-400" aria-hidden="true" />
            {tr('پاکێجەکانی ئەندامێتی VIP و ٧ ڕێگەی پارەدان', 'پاکێجێن ئەندامبوونا VIP و ٧ ڕێکێن پارەدانێ')}
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            {tr(
              'ئاسانترین چالاککردن لە کوردستان و عێراق — یەکجار پارە بدە و دوای پەسەندکردن ڕاستەوخۆ ڕووکاری زێڕین و ڕەش بۆت دەکرێتەوە.',
              'ئاسانترین چالاککرن ل کوردستانێ و عێراقێ — ئێک جار پارە بدە و پشتی پەسەندکرنێ ڕاستەوخۆ ڕووکارێ زێڕین و ڕەش بۆ تە دهێتە ڤەکرن.'
            )}
          </p>
        </div>

        {profile && (
          <div className="flex items-center gap-2 rounded-xl bg-slate-900 border border-white/10 px-3.5 py-2 text-xs">
            <span className="text-slate-400">{tr('دۆخی ئێستا:', 'ڕەوشا نوکە:')}</span>
            <span className="font-bold text-lime-400 font-mono-num">
              {profile.vipStatus === 'active'
                ? paidDaysRemaining > 0
                  ? tr(`VIP چالاکە (${paidDaysRemaining} ڕۆژ ماوە)`, `VIP چالاکە (${paidDaysRemaining} ڕۆژ ماینە)`)
                  : tr('VIP چالاکە', 'VIP چالاکە')
                : trialDaysLeft > 0
                ? tr(`تاقیکردنەوەی خۆڕایی (${trialDaysLeft} ڕۆژ ماوە)`, `جەرباندنا بێ بەرامبەر (${trialDaysLeft} ڕۆژ ماینە)`)
                : profile.vipStatus === 'pending'
                ? tr('لە چاوەڕوانیی پەسەندکردندایە', 'ل چاڤەڕێیا پەسەندکرنێ دایە')
                : tr('بەکارهێنەری ئاسایی', 'بکارهێنەرێ ئاسایی')}
            </span>
          </div>
        )}
      </div>

      {/* One-Time 7-Day Free Trial Banner */}
      <div className="rounded-2xl border border-amber-400/45 bg-gradient-to-r from-amber-500/15 via-slate-900/90 to-lime-500/10 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm font-extrabold text-amber-300 flex items-center gap-2">
            <Clock className="w-4 h-4" aria-hidden="true" />
            {tr(
              'سیستەمی ٧ ڕۆژی خۆڕایی VIP (تەنها یەک جار بۆ هەر هەژمارێک)',
              'سیستەمێ ٧ ڕۆژێن بێ بەرامبەر یێ VIP (بتنێ ئێک جار بۆ هەر هەژمارەکێ)'
            )}
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {trialDaysLeft > 0
              ? tr(
                  `تاقیکردنەوەی خۆڕاییت ئێستا چالاکە و ${trialDaysLeft} ڕۆژت ماوە تا کۆتایی بێت.`,
                  `جەرباندنا تە یا بێ بەرامبەر نوکە چالاکە و ${trialDaysLeft} ڕۆژ ماینە هەتا بدوماهی بهێت.`
                )
              : trialUsed
              ? tr(
                  'تاقیکردنەوەی ٧ ڕۆژەی خۆڕاییت پێشتر بەکارهێنراوە؛ تەنها یەک جار بۆ هەر بەکارهێنەرێک ڕێگەپێدراوە.',
                  'جەرباندنا تە یا ٧ ڕۆژی یا بێ بەرامبەر بەری نوکە هاتیە بکارئینان؛ بتنێ ئێک جار بۆ هەر بکارهێنەرەکی ڕێگەپێدایە.'
                )
              : tr(
                  'هەموو بەکارهێنەرێکی نوێ دەتوانێت یەک جار بێ بەرامبەر بۆ ماوەی ٧ ڕۆژ هەموو تایبەتمەندییەکانی VIP تاقی بکاتەوە.',
                  'هەر بکارهێنەرەکێ نوو دشێت ئێک جار بێ بەرامبەر بۆ ماوێ ٧ ڕۆژان هەمی تایبەتمەندیێن VIP بجەربینیت.'
                )}
          </p>
        </div>

        {onStartFreeTrial && (
          trialUsed ? (
            <div className="px-4 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-slate-400 flex items-center gap-1.5 whitespace-nowrap">
              <Lock className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              {trialDaysLeft > 0
                ? tr(`چالاکە (${trialDaysLeft} ڕۆژ ماوە)`, `چالاکە (${trialDaysLeft} ڕۆژ ماینە)`)
                : tr('پێشتر بەکارهێنراوە (١ جار)', 'بەری نوکە هاتیە بکارئینان (١ جار)')}
            </div>
          ) : (
            <button
              type="button"
              onClick={onStartFreeTrial}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-lime-300 text-slate-950 font-extrabold text-xs hover:brightness-105 whitespace-nowrap shadow-lg"
            >
              {tr('چالاککردنی ٧ ڕۆژی خۆڕایی (یەک جار)', 'چالاککرنا ٧ ڕۆژێن بێ بەرامبەر (ئێک جار)')}
            </button>
          )
        )}
      </div>

      {/* Pricing Plans */}
      <div className="grid md:grid-cols-3 gap-5">
        {VIP_PLANS.map((plan) => {
          const active = selectedPlan === plan.id;
          return (
            <button
              key={plan.id}
              type="button"
              onClick={() => setSelectedPlan(plan.id)}
              className={`text-right rounded-2xl p-5 border transition-all flex flex-col justify-between gap-4 ${
                active
                  ? 'bg-amber-400/12 border-amber-400 shadow-lg shadow-amber-400/10'
                  : 'glass-panel border-white/10 hover:border-white/25'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">{tr(plan.audienceKu)}</span>
                  <span className="font-mono-num text-amber-300 font-bold">{tr(plan.durationKu)}</span>
                </div>
                <h3 className="text-lg font-bold text-white">{tr(plan.titleKu)}</h3>
                <div className="text-2xl font-extrabold font-mono-num text-lime-400">{tr(plan.priceTextKu)}</div>
                <ul className="space-y-1.5 pt-2 text-xs text-slate-300">
                  {plan.featuresKu.map((f) => (
                    <li key={f} className="flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-lime-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{tr(f)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="text-xs font-bold text-amber-300">
                {active ? tr('✓ هەڵبژێردراوە', '✓ هاتیە هەلبژارتن') : tr('هەڵبژاردنی ئەم پاکێجە', 'هەلبژارتنا ڤی پاکێجی')}
              </div>
            </button>
          );
        })}
      </div>

      {/* 7 Payment Methods & Confirmation Form */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="glass-panel rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-cyan-400" aria-hidden="true" />
            {tr('هەڵبژاردنی یەکێک لە ٧ ڕێگەی پارەدان', 'هەلبژارتنا ئێک ژ ٧ ڕێکێن پارەدانێ')}
          </h3>

          <div className="grid sm:grid-cols-2 gap-2.5">
            {PAYMENT_METHODS.map((m) => {
              const active = selectedMethod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMethod(m.id)}
                  className={`p-3 rounded-xl border text-right transition-colors ${
                    active
                      ? 'bg-cyan-400/15 border-cyan-400 text-white'
                      : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-bold">{tr(m.nameKu)}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{tr(m.hintKu)}</div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl bg-slate-900 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs text-slate-400">
                  {tr(`زانیاریی ناردن بۆ ${activeMethod.nameKu}:`, `پێزانینێن هنارتنێ بۆ ${tr(activeMethod.nameKu)}:`)}
                </div>
                <div className="text-sm font-mono-num font-bold text-lime-300 mt-0.5" dir="ltr">
                  {activeMethod.accountInfo}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('method', activeMethod.accountInfo)}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                {copiedKey === 'method' ? tr('کۆپی کرا', 'هاتە کۆپیکرن') : tr('کۆپیکردن', 'کۆپیکرن')}
              </button>
            </div>

            {profile && (
              <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-slate-400">
                    {tr('ناسنامەی بەکارهێنەرەکەت (User ID):', 'ناسنامەیا بکارهێنەرێ تە (User ID):')}
                  </div>
                  <div className="text-xs font-mono-num text-slate-200 truncate" dir="ltr">
                    {profile.uid}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('uid', profile.uid)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1 whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  {copiedKey === 'uid' ? tr('کۆپی کرا', 'هاتە کۆپیکرن') : tr('کۆپی ID', 'کۆپی ID')}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Submit Payment Confirmation */}
        <form onSubmit={handleSubmit} className="glass-panel rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-bold text-white">
            {tr('ناردنی پشتڕاستکردنەوەی پارەدان', 'هنارتنا پشتڕاستکرنا پارەدانێ')}
          </h3>
          <p className="text-xs text-slate-400">
            {tr('دوای ناردنی بڕی', 'پشتی هنارتنا بڕێ')}{' '}
            <strong className="text-lime-300 font-mono-num">{tr(activePlan.priceTextKu)}</strong>{' '}
            {tr('لە ڕێگەی', 'ب ڕێیا')}{' '}
            <strong className="text-cyan-300">{tr(activeMethod.nameKu)}</strong>،{' '}
            {tr('ژمارەی پڕۆسە یان تێبینییەکەت لێرە بنووسە:', 'ژمارا پرۆسێ یان تێبینیا خۆ ل ڤێرێ بنڤیسە:')}
          </p>

          <div>
            <label className="text-xs text-slate-300 block mb-1">
              {tr('ژمارەی حەواڵە / پسوولە / دوا ٤ ژمارەی کارت', 'ژمارا حەوالێ / وەسلێ / ٤ ژمارێن دوماهیێ یێن کارتێ')}
            </label>
            <input
              type="text"
              required
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              placeholder={tr('بۆ نموونە: FP-948271 یان ژمارەی مۆبایلی نێردەر', 'بۆ نموونە: FP-948271 یان ژمارا مۆبایلا هنێرەری')}
              className="w-full rounded-xl bg-slate-900 border border-white/10 px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          <div>
            <label className="text-xs text-slate-300 block mb-1">
              {tr('تێبینی یان لینکی وێنەی پسوولە (ئارەزوومەندانە)', 'تێبینی یان لینکێ وێنێ وەسلێ (ئارەزوومەندانە)')}
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={tr('زانیاریی زیاتر ئەگەر هەبێت...', 'پێزانینێن زێدەتر ئەگەر هەبن...')}
              className="w-full rounded-xl bg-slate-900 border border-white/10 px-3.5 py-2.5 text-sm text-white"
            />
          </div>

          {submitMessage && (
            <div className="rounded-xl bg-lime-400/15 border border-lime-400/40 p-3 text-xs text-lime-200 font-semibold">
              {submitMessage}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 px-4 py-2.5 rounded-xl bg-lime-400 text-slate-950 font-bold text-sm hover:bg-lime-300 disabled:opacity-50 flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              {profile
                ? submitting
                  ? tr('دەنێردرێت...', 'دهێتە هنارتن...')
                  : tr('ناردنی دڵنیاکردنەوەی پارەدان', 'هنارتنا پشتڕاستکرنا پارەدانێ')
                : tr('سەرەتا بە گۆگڵ بچۆ ژوورەوە', 'دەستپێکێ ب گۆگڵی هەڕە ژوور')}
            </button>
          </div>

          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-3 text-xs">
            <span className="text-slate-400">
              {tr('ناردنی ڕاستەوخۆی پسوولە:', 'هنارتنا ڕاستەوخۆ یا وەسلێ:')}
            </span>
            <a
              href={`https://wa.me/9647500000000?text=${whatsappReceiptText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 font-semibold"
            >
              {tr('واتساپ', 'واتساپ')} <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={`https://t.me/share/url?url=ZindFit&text=${whatsappReceiptText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-500/20 text-sky-300 hover:bg-sky-500/30 font-semibold"
            >
              {tr('تێلێگرام', 'تێلێگرام')} <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </form>
      </div>

      {myRequests.length > 0 && (
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <h3 className="text-base font-bold text-white">
            {tr('داواکارییە تۆمارکراوەکانی پارەدانت', 'داخوازینامێن تە یێن تۆمارکری یێن پارەدانێ')}
          </h3>
          <div className="space-y-2">
            {myRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-xl bg-slate-900/90 border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-white">{req.paymentMethod}</span> ·{' '}
                  <span className="font-mono-num text-slate-300">{req.transactionRef}</span>
                </div>
                <span
                  className={`font-bold ${
                    req.status === 'approved'
                      ? 'text-lime-400'
                      : req.status === 'rejected'
                      ? 'text-rose-400'
                      : 'text-amber-300'
                  }`}
                >
                  {req.status === 'approved'
                    ? tr('پەسەندکراو', 'پەسەندکری')
                    : req.status === 'rejected'
                    ? tr('ڕەتکراوە', 'ڕەتکری')
                    : tr('لە چاوەڕوانیدا', 'ل چاڤەڕێیێ دا')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
