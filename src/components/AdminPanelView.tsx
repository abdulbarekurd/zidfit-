import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { BellPlus, CheckCircle, Crown, Download, ShieldCheck, Users, XCircle } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { MealEntry, NotificationItem, PaymentRequest, UserProfile, VipPlanId } from '../types/zindoofit';
import { useTr } from '../context/DialectContext';

interface AdminPanelViewProps {
  adminEmail: string;
}

const PLAN_DURATION_DAYS: Record<VipPlanId, number> = {
  monthly_lite: 30,
  quarterly_pro: 90,
  yearly_vip: 365,
};

const PLAN_LABEL_KU: Record<VipPlanId, string> = {
  monthly_lite: 'پاکێجی مانگانە (٣٠ ڕۆژ)',
  quarterly_pro: 'پاکێجی ٣ مانگە (٩٠ ڕۆژ)',
  yearly_vip: 'پاکێجی ساڵانە (٣٦٥ ڕۆژ)',
};

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({ adminEmail }) => {
  const { tr } = useTr();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>([]);
  const [selectedUserMeals, setSelectedUserMeals] = useState<MealEntry[]>([]);
  const [inspectedUser, setInspectedUser] = useState<UserProfile | null>(null);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifTarget, setNotifTarget] = useState('all');
  const [notifCategory, setNotifCategory] = useState<NotificationItem['category']>('public');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const usersSnap = await getDocs(query(collection(db, 'users'), limit(100)));
      setUsers(usersSnap.docs.map((d) => d.data() as UserProfile));

      const paySnap = await getDocs(
        query(collection(db, 'payment_requests'), orderBy('createdAt', 'desc'), limit(100))
      );
      setPaymentRequests(
        paySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRequest, 'id'>) }))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const inspectUserMeals = async (u: UserProfile) => {
    setInspectedUser(u);
    try {
      const snap = await getDocs(query(collection(db, 'users', u.uid, 'meals'), limit(50)));
      setSelectedUserMeals(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MealEntry, 'id'>) })));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `users/${u.uid}/meals`);
    }
  };

  const activateVipForUser = async (targetUser: UserProfile, planId: VipPlanId) => {
    const nowMs = Date.now();
    const durationDays = PLAN_DURATION_DAYS[planId] || 30;
    const expiresAtMs = nowMs + durationDays * 24 * 60 * 60 * 1000;

    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        vipStatus: 'active',
        vipPlan: planId,
        vipActivatedAtMs: nowMs,
        vipExpiresAtMs: expiresAtMs,
        vipCelebrated: false,
        vipExpiryNotifiedForMs: 0,
        updatedAt: serverTimestamp(),
      });

      const xpVal = targetUser.xp || 0;
      await setDoc(
        doc(db, 'leaderboard', targetUser.uid),
        {
          userId: targetUser.uid,
          displayName: targetUser.displayName || 'ئەندام',
          photoURL: (targetUser.photoURL || '').slice(0, 15900),
          isVip: true,
          hideProfile: Boolean(targetUser.hideProfileFromOthers),
          bioKu: (targetUser.bioKu || '').slice(0, 220),
          xp: xpVal,
          streakDays: targetUser.streakDays || 0,
          level: Math.max(1, Math.floor(xpVal / 250) + 1),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await setDoc(doc(db, 'notifications', `vip_active_${targetUser.uid}_${nowMs}`), {
        titleKu: 'پیرۆزە! ئەندامێتی VIP چالاک کرا 👑',
        bodyKu: `پاکێجی ${PLAN_LABEL_KU[planId]} لەلایەن بەڕێوەبەری زیندفیتەوە بۆت چالاک کرا و ڕووکاری شاهانەی زێڕین و ڕەش کرایەوە.`,
        category: 'vip',
        targetUid: targetUser.uid,
        createdBy: adminEmail,
        createdAt: serverTimestamp(),
      });

      setStatusBanner(
        tr(
          `VIP (${PLAN_LABEL_KU[planId]}) بۆ ${targetUser.displayName} چالاک کرا.`,
          `VIP (${tr(PLAN_LABEL_KU[planId])}) بۆ ${targetUser.displayName} هاتە چالاککرن.`
        )
      );
      await loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  const expireVipNowForUser = async (targetUser: UserProfile) => {
    const expiredMs = Date.now() - 2000;
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        vipStatus: 'free',
        vipExpiresAtMs: expiredMs,
        vipExpiryNotifiedForMs: expiredMs,
        hideProfileFromOthers: false,
        updatedAt: serverTimestamp(),
      });

      const xpVal = targetUser.xp || 0;
      await setDoc(
        doc(db, 'leaderboard', targetUser.uid),
        {
          userId: targetUser.uid,
          displayName: targetUser.displayName || 'ئەندام',
          photoURL: (targetUser.photoURL || '').slice(0, 15900),
          isVip: false,
          hideProfile: false,
          bioKu: (targetUser.bioKu || '').slice(0, 220),
          xp: xpVal,
          streakDays: targetUser.streakDays || 0,
          level: Math.max(1, Math.floor(xpVal / 250) + 1),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await setDoc(doc(db, 'notifications', `vip_expired_admin_${targetUser.uid}_${Date.now()}`), {
        titleKu: 'ئاگاداری: ئەندامێتی VIP کۆتایی هات',
        bodyKu: 'ماوەی ئەندامێتی VIPـەکەت لە زیندفیت کۆتایی هات. دەتوانیت لە بەشی ئەندامێتی VIP دووبارە نوێی بکەیتەوە.',
        category: 'system',
        targetUid: targetUser.uid,
        createdBy: adminEmail,
        createdAt: serverTimestamp(),
      });

      setStatusBanner(
        tr(
          `سەپسکریپشنی VIPـی ${targetUser.displayName} کۆتایی پێهێنرا و ئاگاداریی ڕاستەوخۆی بۆ نێردرا.`,
          `سەبسکریپشنا VIP یا ${targetUser.displayName} بدوماهی هات و ئاگەهداریا ڕاستەوخۆ بۆ هاتە هنارتن.`
        )
      );
      await loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  const handlePaymentDecision = async (req: PaymentRequest, decision: 'approved' | 'rejected') => {
    if (!req.id) return;
    try {
      await updateDoc(doc(db, 'payment_requests', req.id), {
        status: decision,
        updatedAt: serverTimestamp(),
      });

      if (decision === 'approved') {
        const nowMs = Date.now();
        const durationDays = PLAN_DURATION_DAYS[req.planId] || 30;
        const expiresAtMs = nowMs + durationDays * 24 * 60 * 60 * 1000;
        const matchedUser = users.find((u) => u.uid === req.userId);

        await updateDoc(doc(db, 'users', req.userId), {
          vipStatus: 'active',
          vipPlan: req.planId,
          vipActivatedAtMs: nowMs,
          vipExpiresAtMs: expiresAtMs,
          vipCelebrated: false,
          vipExpiryNotifiedForMs: 0,
          updatedAt: serverTimestamp(),
        });

        const xpVal = matchedUser?.xp || 0;
        await setDoc(
          doc(db, 'leaderboard', req.userId),
          {
            userId: req.userId,
            displayName: matchedUser?.displayName || req.userName || 'ئەندام',
            photoURL: (matchedUser?.photoURL || '').slice(0, 15900),
            isVip: true,
            hideProfile: Boolean(matchedUser?.hideProfileFromOthers),
            bioKu: (matchedUser?.bioKu || '').slice(0, 220),
            xp: xpVal,
            streakDays: matchedUser?.streakDays || 0,
            level: Math.max(1, Math.floor(xpVal / 250) + 1),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      const notifId = `vip_${req.id}_${Date.now()}`;
      await setDoc(doc(db, 'notifications', notifId), {
        titleKu: decision === 'approved' ? 'پیرۆزە! ئەندامێتی VIP چالاک کرا 👑' : 'داواکاریی VIP ڕەتکرایەوە',
        bodyKu:
          decision === 'approved'
            ? `پیرۆزە! پارەدانەکەت بۆ ${PLAN_LABEL_KU[req.planId] || 'VIP'} پەسەند کرا و هەموو تایبەتمەندییەکانی VIP و ڕووکاری زێڕین و ڕەش بۆت کرانەوە.`
            : 'ببورە، ژمارەی حەواڵەکەت نەتوانرا پشتڕاست بکرێتەوە. تکایە دووبارە پەیوەندی بکە.',
        category: 'vip',
        targetUid: req.userId,
        createdBy: adminEmail,
        createdAt: serverTimestamp(),
      });

      setStatusBanner(
        tr(
          `داواکاریی ${req.userEmail} بە سەرکەوتوویی ${decision === 'approved' ? 'پەسەند' : 'ڕەت'} کرایەوە.`,
          `داخوازیناما ${req.userEmail} ب سەرکەفتی ${decision === 'approved' ? 'هاتە پەسەندکرن' : 'هاتە ڕەتکرن'}.`
        )
      );
      await loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `payment_requests/${req.id}`);
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifBody.trim()) return;
    const notifId = `admin_${Date.now()}`;
    try {
      await setDoc(doc(db, 'notifications', notifId), {
        titleKu: notifTitle.trim(),
        bodyKu: notifBody.trim(),
        category: notifCategory,
        targetUid: notifTarget.trim() || 'all',
        createdBy: adminEmail,
        createdAt: serverTimestamp(),
      });
      setNotifTitle('');
      setNotifBody('');
      setStatusBanner(
        tr('ئاگادارکردنەوەکە بە شێوەی ڕاستەوخۆ نێردرا.', 'ئاگەهداری ب شێوەیەکێ ڕاستەوخۆ هاتە هنارتن.')
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `notifications/${notifId}`);
    }
  };

  const handleExportAllData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      usersCount: users.length,
      paymentRequestsCount: paymentRequests.length,
      users,
      paymentRequests,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zindfit-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 border border-lime-400/30">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-lime-400" aria-hidden="true" />
            {tr(`پانێڵی کۆنترۆڵی ئەدمین (${adminEmail})`, `پانێلێ کۆنترۆلا ئەدمینی (${adminEmail})`)}
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            {tr(
              'پشکنینی بەکارهێنەران و ژەمەکان، چالاککردن و کۆتاییپێهێنانی VIP، ناردنی ئاگادارکردنەوە و دەرکردنی تەواوی داتا.',
              'پشکنینا بکارهێنەران و دانان، چالاککرن و بدوماهیئینانا VIP، هنارتنا ئاگەهداریان و دەرخستنا تەمامیا داتایان.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportAllData}
          className="px-4 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-2 whitespace-nowrap"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          {tr('دەرکردنی تەواوی داتا (JSON)', 'دەرخستنا تەمامیا داتایان (JSON)')}
        </button>
      </div>

      {statusBanner && (
        <div className="rounded-xl bg-lime-400/15 border border-lime-400/40 px-4 py-3 text-sm text-lime-200 font-semibold">
          {statusBanner}
        </div>
      )}

      {/* Payment Requests Approval Queue */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <h3 className="text-lg font-bold text-white">
          {tr(`داواکارییەکانی پارەدانی VIP (${paymentRequests.length})`, `داخوازینامێن پارەدانا VIP (${paymentRequests.length})`)}
        </h3>
        {loading ? (
          <p className="text-xs text-slate-400">
            {tr('چاوەڕوانی هێنانی داتاکان بە...', 'چاڤەڕێی ئینانا داتایان بە...')}
          </p>
        ) : paymentRequests.length === 0 ? (
          <p className="text-xs text-slate-400">
            {tr('هیچ داواکارییەکی پارەدان لە ئێستادا نییە.', 'چ داخوازینامێن پارەدانێ د نوکەدا نینن.')}
          </p>
        ) : (
          <div className="space-y-3">
            {paymentRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-xl bg-slate-900/90 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-white">
                    {req.userName || req.userEmail} ·{' '}
                    <span className="text-lime-400 font-mono-num">
                      {req.amountIqd} {tr('دینار', 'دینار')}
                    </span>{' '}
                    · <span className="text-amber-300">{tr(PLAN_LABEL_KU[req.planId] || req.planId)}</span>
                  </div>
                  <div className="text-slate-400">
                    {tr('ڕێگە:', 'ڕێک:')} {req.paymentMethod} · {tr('ژمارەی پڕۆسە:', 'ژمارا پرۆسێ:')}{' '}
                    <span className="font-mono-num text-cyan-300">{req.transactionRef}</span>
                  </div>
                  {req.note && (
                    <div className="text-slate-300">
                      {tr('تێبینی:', 'تێبینی:')} {req.note}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                      req.status === 'approved'
                        ? 'bg-lime-400/20 text-lime-300'
                        : req.status === 'rejected'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {req.status === 'approved'
                      ? tr('پەسەندکراو', 'پەسەندکری')
                      : req.status === 'rejected'
                      ? tr('ڕەتکراوە', 'ڕەتکری')
                      : tr('چاوەڕوانە', 'ل چاڤەڕێیێ دا')}
                  </span>
                  {req.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handlePaymentDecision(req, 'approved')}
                        className="px-3 py-1.5 rounded-lg bg-lime-400 text-slate-950 font-bold text-xs flex items-center gap-1"
                      >
                        <CheckCircle className="w-3.5 h-3.5" /> {tr('پەسەندکردن', 'پەسەندکرن')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePaymentDecision(req, 'rejected')}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 font-bold text-xs flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> {tr('ڕەتکردنەوە', 'ڕەتکرن')}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Broadcast / Targeted Notification Composer + User Management */}
      <div className="grid lg:grid-cols-2 gap-6">
        <form onSubmit={handleSendNotification} className="glass-panel rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <BellPlus className="w-5 h-5 text-cyan-400" aria-hidden="true" />
            {tr('ناردنی ئاگادارکردنەوەی ڕاستەوخۆ', 'هنارتنا ئاگەهداریا ڕاستەوخۆ')}
          </h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1">
                {tr('جۆری ئاگاداری', 'جۆرێ ئاگەهداریێ')}
              </label>
              <select
                value={notifCategory}
                onChange={(e) => setNotifCategory(e.target.value as NotificationItem['category'])}
                className="w-full rounded-xl bg-slate-900 border border-white/10 px-3 py-2 text-sm text-white"
              >
                <option value="public">{tr('ڕاگەیاندنی گشتی', 'ڕاگەهاندنا گشتی')}</option>
                <option value="vip">{tr('تایبەت بە VIP', 'تایبەت ب VIP')}</option>
                <option value="admin_alert">{tr('ئاگاداریی ئەدمین', 'ئاگەهداریا ئەدمینی')}</option>
                <option value="system">{tr('سیستەم', 'سیستەم')}</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">
                {tr('ئامانج (all یان UID)', 'ئارمانج (all یان UID)')}
              </label>
              <input
                type="text"
                value={notifTarget}
                onChange={(e) => setNotifTarget(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-white/10 px-3 py-2 text-sm text-white font-mono-num"
              />
            </div>
          </div>
          <input
            type="text"
            required
            value={notifTitle}
            onChange={(e) => setNotifTitle(e.target.value)}
            placeholder={tr('ناونیشانی ئاگادارکردنەوە...', 'ناڤونیشانێ ئاگەهداریێ...')}
            className="w-full rounded-xl bg-slate-900 border border-white/10 px-3.5 py-2.5 text-sm text-white"
          />
          <textarea
            rows={3}
            required
            value={notifBody}
            onChange={(e) => setNotifBody(e.target.value)}
            placeholder={tr('ناوەڕۆکی پەیامەکە بە کوردی...', 'ناڤەرۆکا پەیامێ ب کوردی...')}
            className="w-full rounded-xl bg-slate-900 border border-white/10 px-3.5 py-2.5 text-sm text-white"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-lime-400 text-slate-950 font-bold text-sm"
          >
            {tr('ناردنی ئاگادارکردنەوە بۆ داتابەیسی هاوبەش', 'هنارتنا ئاگەهداریێ بۆ داتابەیسا هەڤپشک')}
          </button>
        </form>

        {/* Live User VIP Activation, Expiry & Meal Inspection */}
        <div className="glass-panel rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-lime-400" aria-hidden="true" />
            {tr(
              `بەڕێوەبردنی ئەندامان و چالاککردنی ڕاستەوخۆی VIP (${users.length})`,
              `ڕێڤەبرنا ئەندامان و چالاککرنا ڕاستەوخۆ یا VIP (${users.length})`
            )}
          </h3>
          <div className="space-y-2.5 max-h-72 overflow-y-auto">
            {users.map((u) => (
              <div
                key={u.uid}
                className="rounded-xl bg-slate-900/85 border border-white/10 p-3 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate flex items-center gap-1.5">
                      {u.displayName}
                      {u.vipStatus === 'active' && <Crown className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />}
                    </div>
                    <div className="text-slate-400 truncate">
                      {u.email} · <span className="text-amber-300 font-semibold">{u.vipStatus}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => inspectUserMeals(u)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 font-semibold whitespace-nowrap"
                  >
                    {tr('ژەمەکان', 'دان')}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => activateVipForUser(u, 'monthly_lite')}
                    className="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-400/40 text-amber-200 font-bold hover:bg-amber-400/30"
                  >
                    {tr('+١ مانگ VIP', '+١ هەیڤ VIP')}
                  </button>
                  <button
                    type="button"
                    onClick={() => activateVipForUser(u, 'quarterly_pro')}
                    className="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-400/40 text-amber-200 font-bold hover:bg-amber-400/30"
                  >
                    {tr('+٣ مانگ VIP', '+٣ هەیڤ VIP')}
                  </button>
                  <button
                    type="button"
                    onClick={() => activateVipForUser(u, 'yearly_vip')}
                    className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-extrabold hover:brightness-105"
                  >
                    {tr('+١ ساڵ VIP', '+١ سال VIP')}
                  </button>
                  {u.vipStatus === 'active' && (
                    <button
                      type="button"
                      onClick={() => expireVipNowForUser(u)}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-300 font-bold hover:bg-rose-500/30"
                    >
                      {tr('کۆتاییپێهێنانی VIP', 'بدوماهیئینانا VIP')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {inspectedUser && (
            <div className="rounded-xl bg-slate-900 border border-cyan-400/30 p-3.5 space-y-2 text-xs">
              <div className="font-bold text-cyan-300">
                {tr(
                  `ژەمەکانی ${inspectedUser.displayName} (${selectedUserMeals.length}):`,
                  `دانێن ${inspectedUser.displayName} (${selectedUserMeals.length}):`
                )}
              </div>
              {selectedUserMeals.length === 0 ? (
                <div className="text-slate-400">
                  {tr('هیچ ژەمێکی تۆمارنەکردووە.', 'چ دان تۆمار نەکرینە.')}
                </div>
              ) : (
                selectedUserMeals.slice(0, 6).map((m, i) => (
                  <div key={m.id || i} className="flex justify-between text-slate-200">
                    <span>{tr(m.nameKu)}</span>
                    <span className="font-mono-num text-lime-300">
                      {m.calories} {tr('ک.ک', 'ک.ک')}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Security Rules Guidance before public release */}
      <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-5 text-xs text-slate-300 space-y-1.5 leading-relaxed">
        <div className="font-bold text-amber-300">
          {tr('ڕێنمایی ئاسایشی فایەربەیس پێش بڵاوکردنەوەی گشتی:', 'ڕێنیشاندانا ئاسایشا فایەربەیسی بەری بەلاڤکرنا گشتی:')}
        </div>
        <p>
          {tr(
            'یاساکانی Firestore ئێستا چالاکن و تەنها خاوەن هەژمار و ئەدمینی سەلمێنراو',
            'یاسایێن Firestore نوکە چالاکن و بتنێ خودانێ هەژمارێ و ئەدمینێ پشتڕاستکری'
          )}{' '}
          (<span className="font-mono-num">abdulkurdish862@gmail.com</span>){' '}
          {tr(
            'دەتوانن دەسەڵاتی بەڕێوەبردن و پەسەندکردنی VIP بەکاربهێنن.',
            'دشێن دەسهەلاتا ڕێڤەبرن و پەسەندکرنا VIP بکاربینن.'
          )}
        </p>
      </div>
    </div>
  );
};
