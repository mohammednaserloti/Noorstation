import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  Loader2,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { auth, ChallengeStatsDoc } from '../firebase';
import { computeOperatorBadges } from '../data/badgesAndTips';
import {
  fetchLeaderboard,
  fetchMyContributionCounts,
  LeaderboardRecord,
  SHIFT_LABELS,
} from '../services/sharedStationService';
import { checkForUpdatesNow, OtaCheckStatus, OtaUpdateInfo } from '../utils/otaUpdater';

interface AccountAuthModalProps {
  open: boolean;
  user: User | null;
  emailVerified: boolean;
  authReady: boolean;
  lastSavedAtMs: number | null;
  hasCloudSave: boolean;
  busyAction: 'none' | 'save' | 'load' | 'delete';
  onClose: () => void;
  onSaveCloud: () => Promise<void>;
  onRestoreCloud: () => Promise<void>;
  onDeleteCloud: () => Promise<void>;
  onUserRefreshed: (user: User | null) => void;
  onUpdateFound?: (info: OtaUpdateInfo) => void;
  onOpenUpdates?: () => void;
  challengeStats?: ChallengeStatsDoc | null;
  completedProcedures?: string[];
}

function translateAuthError(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/user-disabled':
      return 'تم تعطيل هذا الحساب.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد مسجّل مسبقاً — جرّب تسجيل الدخول أو استعادة كلمة المرور.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة — استخدم 6 أحرف أو أرقام على الأقل.';
    case 'auth/too-many-requests':
      return 'محاولات كثيرة متتالية، انتظر قليلاً ثم أعد المحاولة.';
    case 'auth/network-request-failed':
      return 'لا يوجد اتصال بالإنترنت حالياً.';
    case 'auth/popup-blocked':
      return 'المتصفح منع نافذة تسجيل الدخول بـ Google — اسمح بالنوافذ المنبثقة أو ادخل بالإيميل.';
    case 'auth/popup-closed-by-user':
      return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.';
    case 'auth/operation-not-allowed':
      return 'تسجيل الدخول بالإيميل وكلمة المرور غير مفعّل بعد في Firebase Console (Authentication ← Sign-in method ← Email/Password). يمكنك تفعيله من هناك أو الدخول عبر Google الآن.';
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    case 'auth/api-key-not-valid':
      return 'مفتاح Firebase API الحالي غير صالح أو محذوف في مشروع inductive-garage-91w5c — يجب تحديثه من إعدادات المشروع في Firebase Console.';
    default:
      return error instanceof Error && error.message
        ? error.message
        : 'تعذر إتمام العملية، حاول مرة أخرى.';
  }
}

export const AccountAuthModal: React.FC<AccountAuthModalProps> = ({
  open,
  user,
  emailVerified,
  authReady,
  lastSavedAtMs,
  hasCloudSave,
  busyAction,
  onClose,
  onSaveCloud,
  onRestoreCloud,
  onDeleteCloud,
  onUserRefreshed,
  onUpdateFound,
  onOpenUpdates,
  challengeStats = null,
  completedProcedures = [],
}) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [accountTab, setAccountTab] = useState<'account' | 'badges' | 'leaderboard'>('account');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateCheckStatus, setUpdateCheckStatus] = useState<OtaCheckStatus | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(
    null,
  );
  const [contribCounts, setContribCounts] = useState({ reports: 0, lessons: 0 });
  const [leaderboard, setLeaderboard] = useState<LeaderboardRecord[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  useEffect(() => {
    if (!open || !user || !emailVerified) return;
    let active = true;
    void fetchMyContributionCounts(user).then((c) => {
      if (active) setContribCounts(c);
    });
    if (accountTab === 'leaderboard') {
      setLoadingBoard(true);
      void fetchLeaderboard()
        .then((rows) => {
          if (active) setLeaderboard(rows);
        })
        .finally(() => {
          if (active) setLoadingBoard(false);
        });
    }
    return () => {
      active = false;
    };
  }, [open, user, emailVerified, accountTab]);

  if (!open) return null;

  const badges = computeOperatorBadges({
    challengeStats,
    completedProcedures,
    reportsCount: contribCounts.reports,
    lessonsCount: contribCounts.lessons,
  });
  const earnedBadgesCount = badges.filter((b) => b.earned).length;

  const formattedLastSave = lastSavedAtMs
    ? new Date(lastSavedAtMs).toLocaleString('ar-IQ', {
        hour: '2-digit',
        minute: '2-digit',
        day: 'numeric',
        month: 'short',
      })
    : null;

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setFeedback({ kind: 'error', text: 'يرجى كتابة البريد الإلكتروني.' });
      return;
    }
    if (mode !== 'reset' && password.length < 6) {
      setFeedback({ kind: 'error', text: 'كلمة المرور يجب أن لا تقل عن 6 أحرف.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      if (mode === 'login') {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        onUserRefreshed(cred.user);
        setPassword('');
        setFeedback({ kind: 'success', text: 'تم تسجيل الدخول بنجاح.' });
      } else if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        onUserRefreshed(cred.user);
        setPassword('');
        try {
          auth.languageCode = 'ar';
          await sendEmailVerification(cred.user);
          setFeedback({
            kind: 'success',
            text: 'تم إنشاء الحساب وإرسال رابط التفعيل إلى بريدك الإلكتروني. تفقد صندوق الوارد وأيضاً مجلد الرسائل غير المرغوب فيها (Spam/Junk) أو الترويجية، ثم اضغط الرابط واضغط «تحقق الآن».',
          });
        } catch (verifyErr) {
          setFeedback({
            kind: 'error',
            text: `تم إنشاء الحساب لكن تعذر إرسال رابط التفعيل حالياً: ${translateAuthError(verifyErr)} — اضغط «إعادة إرسال الرابط» بعد لحظات.`,
          });
        }
      } else {
        auth.languageCode = 'ar';
        await sendPasswordResetEmail(auth, cleanEmail);
        setFeedback({
          kind: 'success',
          text: 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني (تفقد أيضاً مجلد Spam).',
        });
        setMode('login');
      }
    } catch (err) {
      setFeedback({ kind: 'error', text: translateAuthError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setSubmitting(true);
    setFeedback(null);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      onUserRefreshed(cred.user);
      setFeedback({ kind: 'success', text: 'تم تسجيل الدخول بحساب Google بنجاح.' });
    } catch (err) {
      setFeedback({ kind: 'error', text: translateAuthError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      auth.languageCode = 'ar';
      await sendEmailVerification(user);
      setFeedback({
        kind: 'success',
        text: 'تمت إعادة إرسال رابط التفعيل من noreply@inductive-garage-91w5c.firebaseapp.com — ابحث عنه في صندوق الوارد أو مجلد Spam/Junk أو الرسائل الترويجية.',
      });
    } catch (err) {
      setFeedback({ kind: 'error', text: translateAuthError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!user) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await user.reload();
      await user.getIdToken(true);
      const refreshed = auth.currentUser;
      onUserRefreshed(refreshed);
      if (refreshed?.emailVerified) {
        setFeedback({ kind: 'success', text: 'تم تفعيل البريد! يمكنك الآن الحفظ والاستعادة سحابياً.' });
      } else {
        setFeedback({
          kind: 'error',
          text: 'لم يتفعّل البريد بعد — افتح الرسالة في بريدك (أو مجلد الرسائل غير المرغوب فيها Spam) واضغط الرابط أولاً.',
        });
      }
    } catch (err) {
      setFeedback({ kind: 'error', text: translateAuthError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    setUpdateCheckStatus(null);
    try {
      const result = await checkForUpdatesNow(
        (status) => setUpdateCheckStatus(status),
        (info) => onUpdateFound?.(info),
      );
      setUpdateCheckStatus(result);
    } catch {
      setUpdateCheckStatus({
        state: 'error',
        currentBuild: 0,
        manifestUrl: '',
        fallbackManifestUrl: '',
        messageAr: 'تعذر التحقق من التحديثات حالياً. تأكد من الاتصال بالإنترنت.',
      });
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    setFeedback(null);
    try {
      await signOut(auth);
      onUserRefreshed(null);
    } catch (err) {
      setFeedback({ kind: 'error', text: translateAuthError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-stone-950/88 p-4">
      <div
        dir="rtl"
        className="w-full max-w-md rounded-2xl border border-stone-700/90 bg-stone-900/98 p-5 text-stone-100 shadow-2xl space-y-4 max-h-[88dvh] overflow-y-auto overscroll-contain touch-pan-y"
      >
        <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2">
            <Cloud className="h-5 w-5 text-sky-400 shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-stone-100">
                الحساب والحفظ السحابي
              </h2>
              <p className="text-[11px] text-stone-400">
                احفظ حالة المحطة وإعداداتك لتبقى محفوظة عبر الأجهزة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {feedback && (
          <div
            className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${
              feedback.kind === 'error'
                ? 'border-rose-600/60 bg-rose-950/45 text-rose-200'
                : 'border-emerald-600/60 bg-emerald-950/45 text-emerald-200'
            }`}
          >
            {feedback.kind === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {!authReady ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-stone-300">
            <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
            <span>جاري التحقق من حالة الحساب...</span>
          </div>
        ) : !user ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-950/75 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setFeedback(null);
                }}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-sky-600 text-white'
                    : 'text-stone-400 hover:text-stone-100'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setFeedback(null);
                }}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-sky-600 text-white'
                    : 'text-stone-400 hover:text-stone-100'
                }`}
              >
                حساب جديد
              </button>
            </div>

            <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-stone-300">
                  البريد الإلكتروني
                </label>
                <input
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full min-h-[42px] rounded-xl border border-stone-700 bg-stone-950/90 px-3 text-sm text-stone-100 placeholder-stone-500 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {mode !== 'reset' && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-stone-300">
                    كلمة المرور
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full min-h-[42px] rounded-xl border border-stone-700 bg-stone-950/90 px-3 text-sm text-stone-100 placeholder-stone-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-bold text-white hover:bg-sky-500 disabled:opacity-60 cursor-pointer transition-colors"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {mode === 'login'
                    ? 'دخول بالإيميل'
                    : mode === 'signup'
                      ? 'إنشاء الحساب بالإيميل'
                      : 'إرسال رابط إعادة التعيين'}
                </span>
              </button>
            </form>

            {mode === 'login' && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setFeedback(null);
                  }}
                  className="text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  نسيت كلمة المرور؟
                </button>
              </div>
            )}
            {mode === 'reset' && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setFeedback(null);
                  }}
                  className="text-[11px] text-stone-400 hover:text-stone-200 cursor-pointer"
                >
                  العودة لتسجيل الدخول
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 text-[11px] text-stone-500">
              <div className="h-px flex-1 bg-stone-800" />
              <span>أو</span>
              <div className="h-px flex-1 bg-stone-800" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleGoogleLogin()}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-stone-600 bg-stone-800 px-4 text-sm font-bold text-stone-100 hover:bg-stone-700 disabled:opacity-60 cursor-pointer transition-colors"
            >
              <span>المتابعة بحساب Google</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-stone-950/80 p-1 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setAccountTab('account')}
                className={`min-h-[34px] rounded-lg cursor-pointer transition-colors ${
                  accountTab === 'account' ? 'bg-sky-600 text-white' : 'text-stone-400 hover:text-stone-100'
                }`}
              >
                الحساب
              </button>
              <button
                type="button"
                onClick={() => setAccountTab('badges')}
                className={`flex min-h-[34px] items-center justify-center gap-1 rounded-lg cursor-pointer transition-colors ${
                  accountTab === 'badges' ? 'bg-amber-500 text-stone-950' : 'text-stone-400 hover:text-stone-100'
                }`}
              >
                <Award className="h-3.5 w-3.5" />
                <span>الشارات ({earnedBadgesCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setAccountTab('leaderboard')}
                className={`flex min-h-[34px] items-center justify-center gap-1 rounded-lg cursor-pointer transition-colors ${
                  accountTab === 'leaderboard' ? 'bg-emerald-600 text-white' : 'text-stone-400 hover:text-stone-100'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>الشفتات</span>
              </button>
            </div>

            {accountTab === 'badges' && (
              <div className="space-y-2">
                <div className="text-[11px] text-stone-400">
                  حققت <strong className="text-amber-300">{earnedBadgesCount}</strong> من {badges.length} شارة تحفيزية داخل حسابك.
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {badges.map((b) => (
                    <div
                      key={b.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
                        b.earned
                          ? 'border-amber-500/60 bg-amber-950/30'
                          : 'border-stone-800 bg-stone-950/70 opacity-75'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Award
                          className={`h-5 w-5 shrink-0 ${b.earned ? 'text-amber-400' : 'text-stone-600'}`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white truncate">{b.titleAr}</div>
                          <div className="text-[10px] text-stone-400">{b.descAr}</div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                          b.earned
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-stone-800 text-stone-400'
                        }`}
                      >
                        {b.earned ? 'مكتسبة' : b.progressText}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {accountTab === 'leaderboard' && (
              <div className="space-y-2">
                {!emailVerified ? (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200">
                    فعّل بريدك الإلكتروني أولاً حتى تشوف ترتيب الشفتات وتشارك نقاطك.
                  </div>
                ) : loadingBoard ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-xs text-stone-400">
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                    <span>جاري تحميل ترتيب الشفتات...</span>
                  </div>
                ) : leaderboard.length === 0 ? (
                  <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-6 text-center text-xs text-stone-400">
                    لا توجد نقاط مسجلة بعد — أكمل جولة تحدي أو أضف بلاغاً بالمحطة المشتركة لتظهر أولاً!
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {leaderboard.map((row, idx) => (
                      <div
                        key={row.ownerId}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                          row.ownerId === user.uid
                            ? 'border-sky-500/70 bg-sky-950/35'
                            : 'border-stone-800 bg-stone-950/75'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono-num text-[11px] font-black ${
                              idx === 0
                                ? 'bg-amber-400 text-stone-950'
                                : idx === 1
                                  ? 'bg-stone-300 text-stone-950'
                                  : idx === 2
                                    ? 'bg-amber-700 text-white'
                                    : 'bg-stone-800 text-stone-300'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">{row.displayName}</div>
                            <div className="text-[10px] text-stone-400">
                              {SHIFT_LABELS[row.shift]} · بلاغات {row.reportsCount} · دروس {row.lessonsCount}
                            </div>
                          </div>
                        </div>
                        <div className="text-left shrink-0">
                          <div className="font-mono-num text-xs font-black text-emerald-300">
                            {row.challengeBestScore}
                          </div>
                          <div className="text-[9px] text-stone-400">أعلى نتيجة</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {accountTab === 'account' && (
            <>
            <div className="rounded-xl border border-stone-800 bg-stone-950/70 p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-bold text-stone-100" dir="ltr">
                  {user.email}
                </span>
                {emailVerified ? (
                  <span className="flex shrink-0 items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    مفعّل
                  </span>
                ) : (
                  <span className="flex shrink-0 items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                    <MailCheck className="h-3.5 w-3.5" />
                    غير مفعّل
                  </span>
                )}
              </div>
              <div className="text-[11px] text-stone-400">
                {emailVerified
                  ? hasCloudSave && formattedLastSave
                    ? `الحفظ السحابي التلقائي مفعّل · آخر حفظ: ${formattedLastSave}`
                    : 'الحفظ السحابي التلقائي مفعّل — ستُحفظ حالة المحطة تلقائياً.'
                  : 'فعّل بريدك الإلكتروني أولاً لحماية بياناتك والسماح بالحفظ السحابي. إن لم تجد الرسالة، ابحث في Spam/Junk أو الترويجية عن firebaseapp.com، أو يمكنك الدخول بحساب Google مباشرة لتفعيل فوري.'}
              </div>
            </div>

            {!emailVerified ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleResendVerification()}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/60 bg-amber-950/40 px-3 text-xs font-bold text-amber-200 hover:bg-amber-900/50 disabled:opacity-60 cursor-pointer"
                >
                  <MailCheck className="h-4 w-4" />
                  <span>إعادة إرسال الرابط</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRefreshVerification()}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw className={`h-4 w-4 ${submitting ? 'animate-spin' : ''}`} />
                  <span>تحقق الآن</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={busyAction !== 'none'}
                  onClick={() => {
                    setFeedback(null);
                    void onSaveCloud()
                      .then(() =>
                        setFeedback({
                          kind: 'success',
                          text: 'تم حفظ حالة المحطة وإعداداتك في السحابة بنجاح.',
                        }),
                      )
                      .catch((err) =>
                        setFeedback({
                          kind: 'error',
                          text: translateAuthError(err),
                        }),
                      );
                  }}
                  className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-bold text-white hover:bg-sky-500 disabled:opacity-60 cursor-pointer transition-colors"
                >
                  {busyAction === 'save' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CloudUpload className="h-4 w-4" />
                  )}
                  <span>حفظ حالة المحطة الآن</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== 'none' || !hasCloudSave}
                  onClick={() => {
                    setFeedback(null);
                    void onRestoreCloud()
                      .then(() =>
                        setFeedback({
                          kind: 'success',
                          text: 'تمت استعادة حالة المحطة وإعداداتك من السحابة.',
                        }),
                      )
                      .catch((err) =>
                        setFeedback({
                          kind: 'error',
                          text: translateAuthError(err),
                        }),
                      );
                  }}
                  className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-600/70 bg-emerald-950/40 px-4 text-sm font-bold text-emerald-200 hover:bg-emerald-900/50 disabled:opacity-50 cursor-pointer transition-colors"
                >
                  {busyAction === 'load' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CloudDownload className="h-4 w-4" />
                  )}
                  <span>استعادة الحالة المحفوظة</span>
                </button>

                {hasCloudSave && (
                  <button
                    type="button"
                    disabled={busyAction !== 'none'}
                    onClick={() => {
                      setFeedback(null);
                      void onDeleteCloud()
                        .then(() =>
                          setFeedback({
                            kind: 'success',
                            text: 'تم حذف النسخة المحفوظة من السحابة.',
                          }),
                        )
                        .catch((err) =>
                          setFeedback({
                            kind: 'error',
                            text: translateAuthError(err),
                          }),
                        );
                    }}
                    className="flex w-full min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900 px-3 text-xs font-medium text-stone-400 hover:border-rose-600/60 hover:text-rose-300 disabled:opacity-50 cursor-pointer"
                  >
                    {busyAction === 'delete' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>حذف النسخة السحابية</span>
                  </button>
                )}
              </div>
            )}

            {/* Updates check section (only shown when signed in) */}
            <div className="border-t border-stone-800 pt-3 space-y-2">
              <button
                type="button"
                disabled={checkingUpdate}
                onClick={() => void handleCheckUpdates()}
                className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-amber-500/60 bg-amber-950/35 px-4 text-xs sm:text-sm font-bold text-amber-200 hover:bg-amber-900/45 disabled:opacity-60 cursor-pointer transition-colors"
              >
                {checkingUpdate ? (
                  <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                ) : (
                  <Download className="h-4 w-4 text-amber-300" />
                )}
                <span>{checkingUpdate ? 'جاري التحقق من التحديثات...' : 'التحقق من التحديثات'}</span>
              </button>

              {updateCheckStatus && (
                <div
                  className={`rounded-xl border px-3 py-2 text-[11px] leading-relaxed flex flex-col gap-1.5 ${
                    updateCheckStatus.state === 'update_ready'
                      ? 'border-amber-500/70 bg-amber-950/45 text-amber-100'
                      : updateCheckStatus.state === 'up_to_date'
                        ? 'border-emerald-500/60 bg-emerald-950/40 text-emerald-200'
                        : 'border-stone-700 bg-stone-950/70 text-stone-300'
                  }`}
                >
                  <span>{updateCheckStatus.messageAr}</span>
                  {(updateCheckStatus.state === 'update_ready' ||
                    updateCheckStatus.state === 'unconfigured' ||
                    updateCheckStatus.state === 'offline' ||
                    updateCheckStatus.state === 'error') &&
                    onOpenUpdates && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenUpdates();
                        }}
                        className="self-start rounded-lg bg-amber-500 px-3 py-1 text-[11px] font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
                      >
                        فتح نافذة التحديثات
                      </button>
                    )}
                </div>
              )}
            </div>

            <div className="border-t border-stone-800 pt-3 flex items-center justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSignOut()}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800 px-3.5 text-xs font-bold text-stone-200 hover:bg-stone-700 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
            </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
