import React from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Compass,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldAlert,
  Target,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import type { ChallengeDifficulty, ChallengeStatsDoc } from '../firebase';
import {
  ChallengeMode,
  ChallengeQuestion,
  DIFFICULTY_META,
  FaultHuntScenarioDef,
  QUIZ_ROUND_LENGTH,
} from '../data/challengeBank';

export interface QuizMistakeEntry {
  questionAr: string;
  chosenAr: string;
  correctAr: string;
  explanationAr: string;
}

export interface FaultHuntLogEntry {
  titleAr: string;
  resolved: boolean;
  usedHint: boolean;
  timeSec: number;
  points: number;
  causeAr: string;
  fixSummaryAr: string;
}

export interface ChallengeReportSummary {
  mode: ChallengeMode;
  difficulty: ChallengeDifficulty;
  score: number;
  previousBest: number;
  isNewBest: boolean;
  correctOrResolved: number;
  totalAttempted: number;
  avgTimeSec: number;
  streakBest?: number;
  quizMistakes: QuizMistakeEntry[];
  faultLogs: FaultHuntLogEntry[];
  savedToCloud: boolean;
}

interface ChallengeModalProps {
  stage: 'menu' | 'quiz' | 'report';
  mode: ChallengeMode;
  difficulty: ChallengeDifficulty;
  stats: ChallengeStatsDoc;
  cloudReady: boolean;
  onSelectMode: (mode: ChallengeMode) => void;
  onSelectDifficulty: (diff: ChallengeDifficulty) => void;
  onStart: () => void;
  onCloseAndRestore: () => void;
  // Quiz state
  quizQuestions: ChallengeQuestion[];
  quizIndex: number;
  quizSelected: number | null;
  quizTimeLeft: number;
  quizScore: number;
  quizStreak: number;
  quizLastGain: number;
  onAnswerQuiz: (optionIdx: number) => void;
  onNextQuiz: () => void;
  // Report
  report: ChallengeReportSummary | null;
  onPlayAgain: () => void;
}

export const ChallengeModal: React.FC<ChallengeModalProps> = ({
  stage,
  mode,
  difficulty,
  stats,
  cloudReady,
  onSelectMode,
  onSelectDifficulty,
  onStart,
  onCloseAndRestore,
  quizQuestions,
  quizIndex,
  quizSelected,
  quizTimeLeft,
  quizScore,
  quizStreak,
  quizLastGain,
  onAnswerQuiz,
  onNextQuiz,
  report,
  onPlayAgain,
}) => {
  const diffMeta = DIFFICULTY_META[difficulty];
  const quizBest = stats.bestQuiz[difficulty];
  const faultBest = stats.bestFaultHunt[difficulty];
  const currentQ = quizQuestions[quizIndex];

  return (
    <div
      dir="rtl"
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
    >
      <div className="relative w-full max-w-xl rounded-2xl border border-stone-700/85 bg-stone-900/98 shadow-2xl overflow-hidden my-auto">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 bg-stone-950/70 px-4 sm:px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400">
              <Trophy className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-stone-50 truncate">
                التحدي والتدريب التفاعلي
              </h2>
              <p className="text-[11px] text-stone-400 truncate">
                {stage === 'menu'
                  ? 'اختبر مهارتك في تشخيص الأعطال وأساسيات محطة النور'
                  : stage === 'quiz'
                    ? `وضع الأسئلة · ${diffMeta.labelAr} · ${quizQuestions.length} أسئلة`
                    : 'تقرير نهاية الجولة'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseAndRestore}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800 hover:text-stone-50 cursor-pointer transition-colors"
            aria-label="إغلاق التحدي واستعادة الحالة الأصلية"
            title="إغلاق واستعادة الحالة الأصلية"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ==================== MENU STAGE ==================== */}
        {stage === 'menu' && (
          <div className="p-4 sm:p-5 space-y-5">
            {/* Mode Selector */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-stone-300">اختر نوع التحدي</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onSelectMode('fault_hunt')}
                  className={`flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-right transition-colors cursor-pointer min-h-[84px] ${
                    mode === 'fault_hunt'
                      ? 'border-amber-500 bg-amber-500/12 text-stone-50'
                      : 'border-stone-700/80 bg-stone-950/60 text-stone-300 hover:border-stone-600'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <ShieldAlert
                      className={`h-4 w-4 shrink-0 ${
                        mode === 'fault_hunt' ? 'text-amber-400' : 'text-stone-400'
                      }`}
                    />
                    <span>اصطياد العطل</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-stone-400">
                    جولة مفتوحة مستمرة تطلق أعطالاً حقيقية (مضخة، MOV، مستوى عازلة، ضغط غاز) تعالجها بأدوات المحاكي.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectMode('quiz')}
                  className={`flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-right transition-colors cursor-pointer min-h-[84px] ${
                    mode === 'quiz'
                      ? 'border-amber-500 bg-amber-500/12 text-stone-50'
                      : 'border-stone-700/80 bg-stone-950/60 text-stone-300 hover:border-stone-600'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Target
                      className={`h-4 w-4 shrink-0 ${
                        mode === 'quiz' ? 'text-amber-400' : 'text-stone-400'
                      }`}
                    />
                    <span>الأسئلة ({QUIZ_ROUND_LENGTH} أسئلة)</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-stone-400">
                    اختيار من متعدد عن المحطة، العازلات، المضخات، الـ PLC، والـ UPS مع شرح تعليمي بعد كل جواب.
                  </p>
                </button>
              </div>
            </div>

            {/* Difficulty Selector */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-stone-300">مستوى الصعوبة</div>
              <div className="grid grid-cols-3 gap-2">
                {(['beginner', 'intermediate', 'expert'] as ChallengeDifficulty[]).map((d) => {
                  const meta = DIFFICULTY_META[d];
                  const active = difficulty === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onSelectDifficulty(d)}
                      className={`flex flex-col items-center justify-center rounded-xl border px-2.5 py-2.5 min-h-[56px] transition-colors cursor-pointer ${
                        active
                          ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                          : 'border-stone-700/80 bg-stone-950/60 text-stone-300 hover:border-stone-600'
                      }`}
                    >
                      <span className="text-sm font-extrabold">{meta.labelAr}</span>
                      <span className="text-[10px] text-stone-400 tabular-nums">
                        ×{meta.scoreMultiplier.toFixed(2)} · {meta.timeLimitSec}ث
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-stone-400">{diffMeta.descAr}</p>
            </div>

            {/* Best Score Card */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-800 bg-stone-950/70 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-stone-200 font-semibold">
                <Award className="h-4 w-4 text-amber-400 shrink-0" />
                <span>أفضل نتيجة ({diffMeta.labelAr}):</span>
                <span className="font-extrabold text-amber-300 tabular-nums">
                  {mode === 'quiz' ? quizBest.bestScore : faultBest.bestScore} نقطة
                </span>
              </div>
              <span className="text-[11px] text-stone-400">
                {mode === 'quiz'
                  ? `الدقة القياسية: ${quizBest.bestCorrect}/${QUIZ_ROUND_LENGTH}`
                  : `أعلى سلسلة: ${faultBest.bestStreak}`}
                <span className="mx-1.5 text-stone-600">·</span>
                {cloudReady ? 'محفوظ سحابياً' : 'محفوظ محلياً'}
              </span>
            </div>

            {/* Isolation Notice */}
            <div className="flex items-start gap-2 rounded-xl border border-emerald-800/50 bg-emerald-950/25 px-3 py-2 text-[11px] text-emerald-200/90 leading-relaxed">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-400" />
              <span>
                لا يؤثر التحدي على حالة المحطة الأصلية — تُحفظ لقطة من حالتك عند البدء وتُستعاد بالكامل فور الخروج.
              </span>
            </div>

            <button
              type="button"
              onClick={onStart}
              className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm sm:text-base font-extrabold text-stone-950 shadow-lg shadow-amber-500/20 hover:bg-amber-400 active:scale-[0.99] transition-all cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>
                {mode === 'quiz' ? 'ابدأ جولة الأسئلة' : 'ابدأ اصطياد الأعطال'}
              </span>
            </button>
          </div>
        )}

        {/* ==================== QUIZ STAGE ==================== */}
        {stage === 'quiz' && currentQ && (
          <div className="p-4 sm:p-5 space-y-4">
            {/* Progress & Meta */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-stone-300 tabular-nums">
                <div className="font-bold">
                  السؤال {quizIndex + 1} من {quizQuestions.length}
                  <span className="mx-1.5 text-stone-600">·</span>
                  <span className="text-amber-300">{currentQ.categoryAr}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-stone-100">النقاط: {quizScore}</span>
                  {quizStreak >= 2 && (
                    <span className="text-emerald-300 font-bold">سلسلة {quizStreak}</span>
                  )}
                  <span
                    className={`flex items-center gap-1 font-extrabold ${
                      quizTimeLeft <= 8 && quizSelected === null
                        ? 'text-red-400'
                        : 'text-amber-300'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {quizTimeLeft}ث
                  </span>
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-all duration-300"
                  style={{
                    width: `${((quizIndex + (quizSelected !== null ? 1 : 0)) / quizQuestions.length) * 100}%`,
                  }}
                />
              </div>
            </div>

            {/* Question */}
            <h3 className="text-sm sm:text-base font-bold text-stone-50 leading-relaxed">
              {currentQ.questionAr}
            </h3>

            {/* Options */}
            <div className="space-y-2">
              {currentQ.optionsAr.map((opt, idx) => {
                const answered = quizSelected !== null;
                const isCorrect = idx === currentQ.correctIndex;
                const isPicked = idx === quizSelected;

                let cls =
                  'border-stone-700/85 bg-stone-950/65 text-stone-100 hover:border-amber-400/70 hover:bg-stone-800/80';
                if (answered) {
                  if (isCorrect) {
                    cls = 'border-emerald-500 bg-emerald-950/50 text-emerald-100';
                  } else if (isPicked && !isCorrect) {
                    cls = 'border-red-500 bg-red-950/50 text-red-100';
                  } else {
                    cls = 'border-stone-800 bg-stone-950/40 text-stone-500';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered}
                    onClick={() => onAnswerQuiz(idx)}
                    className={`flex w-full min-h-[48px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-right text-xs sm:text-sm font-semibold transition-colors ${
                      answered ? 'cursor-default' : 'cursor-pointer'
                    } ${cls}`}
                  >
                    <span className="leading-snug">{opt}</span>
                    {answered && isCorrect && (
                      <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-400" />
                    )}
                    {answered && isPicked && !isCorrect && (
                      <XCircle className="h-4.5 w-4.5 shrink-0 text-red-400" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Immediate Explanation */}
            {quizSelected !== null && (
              <div
                className={`rounded-xl border p-3.5 space-y-1.5 text-xs leading-relaxed ${
                  quizSelected === currentQ.correctIndex
                    ? 'border-emerald-600/70 bg-emerald-950/35 text-emerald-100'
                    : 'border-red-600/70 bg-red-950/35 text-red-100'
                }`}
              >
                <div className="flex items-center justify-between font-extrabold">
                  <span>
                    {quizSelected === currentQ.correctIndex
                      ? 'إجابة صحيحة!'
                      : quizSelected === -1
                        ? 'انتهى الوقت!'
                        : 'إجابة غير صحيحة'}
                  </span>
                  {quizLastGain > 0 && (
                    <span className="text-amber-300 tabular-nums">+{quizLastGain} نقطة</span>
                  )}
                </div>
                <p className="text-stone-200">{currentQ.explanationAr}</p>
              </div>
            )}

            {/* Next Button */}
            {quizSelected !== null && (
              <button
                type="button"
                onClick={onNextQuiz}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors"
              >
                <span>
                  {quizIndex + 1 >= quizQuestions.length
                    ? 'عرض التقرير النهائي'
                    : 'السؤال التالي'}
                </span>
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        {/* ==================== REPORT STAGE ==================== */}
        {stage === 'report' && report && (
          <div className="p-4 sm:p-5 space-y-4 max-h-[75vh] overflow-y-auto">
            {/* Hero Score */}
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-4 text-center space-y-1.5">
              {report.isNewBest && (
                <div className="text-xs font-extrabold text-amber-400">
                  رقم قياسي جديد في مستوى {DIFFICULTY_META[report.difficulty].labelAr}!
                </div>
              )}
              <div className="text-3xl sm:text-4xl font-extrabold text-stone-50 tabular-nums">
                {report.score} <span className="text-base text-amber-400">نقطة</span>
              </div>
              <div className="text-[11px] text-stone-400 tabular-nums">
                أفضل نتيجة سابقة: {report.previousBest}
                <span className="mx-1.5 text-stone-600">·</span>
                {report.savedToCloud ? 'تم حفظ الأفضل سحابياً بحسابك' : 'تم حفظ الأفضل محلياً'}
              </div>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-2.5">
                <div className="text-lg font-extrabold text-emerald-300 tabular-nums">
                  {report.correctOrResolved}/{report.totalAttempted}
                </div>
                <div className="text-[10px] text-stone-400">
                  {report.mode === 'quiz' ? 'الإجابات الصحيحة' : 'الأعطال المعالجة'}
                </div>
              </div>
              <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-2.5">
                <div className="text-lg font-extrabold text-amber-300 tabular-nums">
                  {report.avgTimeSec}ث
                </div>
                <div className="text-[10px] text-stone-400">متوسط الزمن</div>
              </div>
              <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-2.5">
                <div className="text-lg font-extrabold text-stone-100 tabular-nums">
                  {report.mode === 'quiz'
                    ? `${Math.round((report.correctOrResolved / Math.max(1, report.totalAttempted)) * 100)}%`
                    : report.streakBest ?? 0}
                </div>
                <div className="text-[10px] text-stone-400">
                  {report.mode === 'quiz' ? 'الدقة' : 'أعلى سلسلة'}
                </div>
              </div>
            </div>

            {/* Mistakes / Hints Review */}
            {report.mode === 'quiz' && (
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold text-stone-200">
                  مراجعة الأخطاء ({report.quizMistakes.length})
                </h4>
                {report.quizMistakes.length === 0 ? (
                  <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/30 p-3 text-xs text-emerald-200 font-semibold">
                    ممتاز! لم ترتكب أي خطأ في هذه الجولة.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {report.quizMistakes.map((m, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-stone-800 bg-stone-950/60 p-3 text-xs space-y-1 leading-relaxed"
                      >
                        <div className="font-bold text-stone-100">{m.questionAr}</div>
                        <div className="text-red-300">إجابتك: {m.chosenAr}</div>
                        <div className="text-emerald-300">الصحيح: {m.correctAr}</div>
                        <div className="text-stone-400">{m.explanationAr}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {report.mode === 'fault_hunt' && (
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold text-stone-200">
                  ملخص الأعطال والتلميحات ({report.faultLogs.length})
                </h4>
                {report.faultLogs.length === 0 ? (
                  <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-3 text-xs text-stone-400">
                    تم إنهاء الجولة قبل إكمال أي عطل.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {report.faultLogs.map((log, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-stone-800 bg-stone-950/60 p-3 text-xs space-y-1 leading-relaxed"
                      >
                        <div className="flex items-center justify-between gap-2 font-bold">
                          <span className={log.resolved ? 'text-emerald-300' : 'text-red-300'}>
                            {log.titleAr}
                          </span>
                          <span className="text-stone-400 tabular-nums shrink-0">
                            {log.timeSec}ث · +{log.points}
                            {log.usedHint ? ' (بتلميح)' : ''}
                          </span>
                        </div>
                        <div className="text-stone-400">السبب: {log.causeAr}</div>
                        <div className="text-stone-200">الحل: {log.fixSummaryAr}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Footer Actions */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={onPlayAgain}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                <span>جولة جديدة</span>
              </button>
              <button
                type="button"
                onClick={onCloseAndRestore}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-stone-700 bg-stone-800 px-4 py-2.5 text-sm font-bold text-stone-100 hover:bg-stone-700 cursor-pointer transition-colors"
              >
                <span>العودة للمحطة</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface FaultHuntHudBarProps {
  scenario: FaultHuntScenarioDef;
  difficulty: ChallengeDifficulty;
  roundNumber: number;
  elapsedSec: number;
  score: number;
  streak: number;
  hintShown: boolean;
  resolvedGain: number | null;
  onShowHint: () => void;
  onNavigateTarget: () => void;
  onNextFault: () => void;
  onEndAndReport: () => void;
}

export const FaultHuntHudBar: React.FC<FaultHuntHudBarProps> = ({
  scenario,
  difficulty,
  roundNumber,
  elapsedSec,
  score,
  streak,
  hintShown,
  resolvedGain,
  onShowHint,
  onNavigateTarget,
  onNextFault,
  onEndAndReport,
}) => {
  const canNavigate = difficulty !== 'expert' || hintShown;

  return (
    <div
      dir="rtl"
      className="pointer-events-none fixed inset-x-0 top-[62px] sm:top-[68px] z-30 flex flex-col items-center gap-2 px-2.5 sm:px-4"
    >
      <div className="pointer-events-auto w-full max-w-[640px] rounded-2xl border border-amber-500/80 bg-stone-950/94 px-3 py-2.5 shadow-2xl space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 min-w-0 font-extrabold text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="truncate">
              اصطياد العطل #{roundNumber} · {scenario.shortTagAr}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-[11px] font-bold text-stone-200 tabular-nums shrink-0">
            <span>النقاط: {score}</span>
            {streak > 0 && <span className="text-emerald-300">سلسلة: {streak}</span>}
            <span className="flex items-center gap-1 text-amber-300">
              <Clock className="h-3 w-3" />
              {elapsedSec}ث
            </span>
          </div>
        </div>

        {resolvedGain === null ? (
          <>
            <p className="text-[11px] sm:text-xs text-stone-200 leading-relaxed">
              {scenario.symptomAr}
            </p>
            {hintShown && (
              <div className="rounded-xl border border-sky-700/70 bg-sky-950/45 px-2.5 py-1.5 text-[11px] text-sky-100 leading-relaxed">
                تلميح: {scenario.hintByDifficulty[difficulty]}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              {!hintShown && (
                <button
                  type="button"
                  onClick={onShowHint}
                  className="flex min-h-[36px] items-center gap-1 rounded-xl border border-sky-600/80 bg-sky-950/70 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-900 cursor-pointer whitespace-nowrap"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>تلميح (-{DIFFICULTY_META[difficulty].hintPenalty})</span>
                </button>
              )}
              {canNavigate && scenario.targetId && (
                <button
                  type="button"
                  onClick={onNavigateTarget}
                  className="flex min-h-[36px] items-center gap-1 rounded-xl border border-amber-600/80 bg-amber-950/70 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-900 cursor-pointer whitespace-nowrap"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>انتقل للمنطقة</span>
                </button>
              )}
              <button
                type="button"
                onClick={onEndAndReport}
                className="ms-auto flex min-h-[36px] items-center gap-1 rounded-xl border border-stone-600 bg-stone-800 px-3 py-1 text-[11px] font-bold text-stone-100 hover:bg-stone-700 cursor-pointer whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5" />
                <span>إنهاء وعرض التقرير</span>
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-emerald-300">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                تمت معالجة العطل بنجاح!
              </span>
              <span className="tabular-nums text-amber-300">+{resolvedGain} نقطة</span>
            </div>
            <p className="text-[11px] text-stone-300 leading-relaxed">
              {scenario.fixSummaryAr}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onNextFault}
                className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer"
              >
                <span>العطل التالي</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onEndAndReport}
                className="flex min-h-[38px] items-center justify-center rounded-xl border border-stone-600 bg-stone-800 px-3 py-1.5 text-xs font-bold text-stone-100 hover:bg-stone-700 cursor-pointer whitespace-nowrap"
              >
                <span>إنهاء</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
