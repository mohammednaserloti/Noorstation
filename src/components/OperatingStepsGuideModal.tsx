import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Circle, LocateFixed, Play, X } from 'lucide-react';
import { evaluateRuhrPanel, isRuhrBaySupplied } from '../data/ruhrPanelModel';
import { TANK_PUMPS_WALKTHROUGH_STEPS } from '../data/tankPumpsWalkthroughSteps';
import { SimulationState } from '../scene/types';

export type OperatingGuideTab = 'tank_pumps' | 'ruhr' | 'separators';

interface OperatingStepsGuideModalProps {
  open: boolean;
  initialTab?: OperatingGuideTab;
  sim: SimulationState;
  onStartTankPumpsWalkthrough: () => void;
  onStartRuhrWalkthrough: () => void;
  onLocateEquipment: (equipmentId: string) => void;
  onClose: () => void;
}

const SEPARATOR_STEPS = [
  {
    title: '1 · فحص المني فولد وتوجيه الآبار',
    location: 'منطقة المني فولد (غرب العازلات)',
    detail:
      'تأكد من توجيه صمامات الآبار إلى خط الإنتاج (S1) أو خط الاختبار (Test) حسب خطة الإنتاج وعدم إبقاء بئر معزول بالخطأ أثناء الجريان.',
    targetId: 'manifold',
  },
  {
    title: '2 · فحص ضغط هواء السيطرة (20 psi)',
    location: 'خزان الهواء وسقيفة الضاغطات',
    detail:
      'تأكد من عمل إحدى الضاغطات الكهربائية أو الديزل واستقرار ضغط خزان الهواء عند 5–7 bar لضمان تغذية جميع المسيطرات والصمامات.',
    targetId: 'air_tank',
  },
  {
    title: '3 · مراقبة مستويات وضغوط العازلات (Test / S1 / S2 / S3)',
    location: 'صف العازلات الرئيسي',
    detail:
      'راقب الگيج كلاس ونسب المستوى في العازلات وتأكد من بقاء صمامات الباي باص مغلقة أثناء التشغيل الطبيعي لمنع تفريغ العازلة أو حدوث Carry Over.',
    targetId: 'sep_1',
  },
  {
    title: '4 · فحص المضخات الترددية ومسار التصدير المشترك',
    location: 'المضخات الترددية ونقطة دمج التصدير',
    detail:
      'تأكد من فتح صمامات السحب والدفع للمضخات العاملة ومراقبة توجيه النفط إما نحو منظومة العدادات المشتركة أو نحو خزانات الجريان.',
    targetId: 'export_metering_merge_tee',
  },
  {
    title: '5 · متابعة الفليرات وغرف الحصى وصمامات منع الرجوع',
    location: 'خارج السياج الشمالي',
    detail:
      'تأكد من سلامة غرف الحصى المغمورة بالماء وصمامات منع الرجوع قبل الشعلة العالية والمنخفضة لضمان عدم رجوع اللهب إلى المحطة.',
    targetId: 'high_flare',
  },
];

export const OperatingStepsGuideModal: React.FC<OperatingStepsGuideModalProps> = ({
  open,
  initialTab = 'tank_pumps',
  sim,
  onStartTankPumpsWalkthrough,
  onStartRuhrWalkthrough,
  onLocateEquipment,
  onClose,
}) => {
  const [tab, setTab] = useState<OperatingGuideTab>(initialTab);

  if (!open) return null;

  const ruhr = sim.switchgear.ruhr;
  const roSupplied = isRuhrBaySupplied(sim);
  const ev = evaluateRuhrPanel(ruhr, sim.simTimeSec, roSupplied);
  const gasValveSwitched = (sim.manualValves.ruhr_gas_air_valve ?? 0) >= 0.5;

  const ruhrSteps = [
    {
      title: '1 · تجهيز بنل الروهر بالكهرباء (ON)',
      location: 'داخل بناية الكهرباء · قاطع السويج گير (قسم الروهر)',
      detail: 'أغلق القاطع الرئيسي (إن كان مفتوحاً) ثم اضغط زر ON في قسم الروهر لإيصال جهد 380/220V.',
      done: roSupplied,
      targetId: 'elec_building',
    },
    {
      title: '2 · تدوير السلكتر سويج الأخضر (24VDC)',
      location: 'الباب الأيسر للوحة الروهر',
      detail: 'قم بتدوير المفتاح الأخضر لتشغيل دائرة السيطرة بجهد 24VDC.',
      done: roSupplied && ruhr.greenSelectorOn,
      targetId: 'elec_building',
    },
    {
      title: '3 · إطفاء صوت البزر (Silent)',
      location: 'الباب الأيسر للوحة الروهر',
      detail: 'عند رنين البزر بعد تشغيل السيطرة، اضغط زر Silent لإيقاف الصوت.',
      done: roSupplied && ruhr.greenSelectorOn && !ev.buzzerSounding,
      targetId: 'elec_building',
    },
    {
      title: '4 · تصفير الحماية (Reset)',
      location: 'الباب الأيسر للوحة الروهر',
      detail: 'اضغط زر Reset لتصفير الريليات والتأكد من إضاءة لمبة Ready الخضراء.',
      done: ev.ready,
      targetId: 'elec_building',
    },
    {
      title: '5 · تحويل صمام هواء الغازيات نحو الروهر',
      location: 'الميدان · بجانب مضخة الروهر / صمام التحويل الأصفر',
      detail: 'حوّل صمام التحويل المزدوج نحو مسار الروهر؛ تذكر أن هذا الإجراء يقطع هواء صمام الغازيات الترددية.',
      done: gasValveSwitched,
      targetId: 'ruhr_gas_air_valve',
    },
    {
      title: '6 · الوضع 2 (Remote) ثم تشغيل المضخة (I)',
      location: 'الباب الأيسر للوحة الروهر',
      detail: 'أدر مفتاح الاختيار الأسود إلى الوضع 2 ثم اضغط زر I الأخضر لإقلاع مضخة الروهر الكهربائية.',
      done: ruhr.motorRunning,
      targetId: 'roher_pump',
    },
  ];

  return (
    <div
      dir="rtl"
      className="pointer-events-auto fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-xs p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-500/70 bg-stone-950/98 text-right shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-stone-800 bg-stone-900 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-amber-400 shrink-0" />
            <div>
              <h2 className="text-sm font-extrabold text-stone-50">دليل خطوات التشغيل الميدانية</h2>
              <p className="text-[10px] text-stone-400">مرجع دائم للرجوع إليه أثناء التشغيل أو التدريب</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-white cursor-pointer"
            aria-label="إغلاق دليل خطوات التشغيل"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-stone-800 bg-stone-900/60 px-3 py-2">
          <button
            type="button"
            onClick={() => setTab('tank_pumps')}
            className={`rounded-xl px-3 py-1.5 text-xs font-extrabold cursor-pointer transition-colors ${
              tab === 'tank_pumps'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            مضخات الخزانات (6)
          </button>
          <button
            type="button"
            onClick={() => setTab('ruhr')}
            className={`rounded-xl px-3 py-1.5 text-xs font-extrabold cursor-pointer transition-colors ${
              tab === 'ruhr'
                ? 'bg-cyan-500 text-stone-950'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            مضخة الروهر (6)
          </button>
          <button
            type="button"
            onClick={() => setTab('separators')}
            className={`rounded-xl px-3 py-1.5 text-xs font-extrabold cursor-pointer transition-colors ${
              tab === 'separators'
                ? 'bg-emerald-500 text-stone-950'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            العازلات والتصدير
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
          {tab === 'tank_pumps' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-950/30 p-2.5">
                <span className="text-[11px] text-amber-100 leading-snug">
                  ترتيب المضخات من اليمين: بوستر A (P-101A) ← بوستر B (P-101B) ← مين A (P-102A) ← مين B (P-102B).
                </span>
                <button
                  type="button"
                  onClick={onStartTankPumpsWalkthrough}
                  className="flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer shrink-0"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>تنفيذ ميداني خطوة بخطوة</span>
                </button>
              </div>
              {TANK_PUMPS_WALKTHROUGH_STEPS.map((st) => {
                const done = st.isDone(sim);
                return (
                  <div
                    key={st.index}
                    className={`rounded-xl border p-2.5 space-y-1 ${
                      done
                        ? 'border-emerald-500/50 bg-emerald-950/25'
                        : 'border-stone-800 bg-stone-900/75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-50">
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="h-4 w-4 text-stone-500 shrink-0" />
                        )}
                        <span>{st.title}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onLocateEquipment(st.target3dId)}
                        className="flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-stone-700 cursor-pointer shrink-0"
                      >
                        <LocateFixed className="h-3 w-3" />
                        <span>الموقع</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-stone-300 leading-relaxed">{st.hint}</p>
                    <div className="text-[10px] text-stone-400">الموضع الميداني: {st.targetTag}</div>
                  </div>
                );
              })}
            </>
          )}

          {tab === 'ruhr' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/40 bg-cyan-950/30 p-2.5">
                <span className="text-[11px] text-cyan-100 leading-snug">
                  تتنقل المحاكاة تلقائياً بين داخل بناية الكهرباء وصمام تحويل الهواء بجانب مضخة الروهر في الميدان.
                </span>
                <button
                  type="button"
                  onClick={onStartRuhrWalkthrough}
                  className="flex items-center gap-1 rounded-xl bg-cyan-500 px-3 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-cyan-400 cursor-pointer shrink-0"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>تنفيذ ميداني خطوة بخطوة</span>
                </button>
              </div>
              {ruhrSteps.map((st, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border p-2.5 space-y-1 ${
                    st.done
                      ? 'border-emerald-500/50 bg-emerald-950/25'
                      : 'border-stone-800 bg-stone-900/75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-50">
                      {st.done ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="h-4 w-4 text-stone-500 shrink-0" />
                      )}
                      <span>{st.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLocateEquipment(st.targetId)}
                      className="flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2 py-0.5 text-[10px] font-bold text-cyan-300 hover:bg-stone-700 cursor-pointer shrink-0"
                    >
                      <LocateFixed className="h-3 w-3" />
                      <span>الموقع</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-stone-300 leading-relaxed">{st.detail}</p>
                  <div className="text-[10px] text-stone-400">المكان: {st.location}</div>
                </div>
              ))}
            </>
          )}

          {tab === 'separators' && (
            <div className="space-y-2.5">
              {SEPARATOR_STEPS.map((st, idx) => (
                <div key={idx} className="rounded-xl border border-stone-800 bg-stone-900/75 p-2.5 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-extrabold text-emerald-300">{st.title}</div>
                    <button
                      type="button"
                      onClick={() => onLocateEquipment(st.targetId)}
                      className="flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2 py-0.5 text-[10px] font-bold text-emerald-300 hover:bg-stone-700 cursor-pointer shrink-0"
                    >
                      <LocateFixed className="h-3 w-3" />
                      <span>الموقع</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-stone-300 leading-relaxed">{st.detail}</p>
                  <div className="text-[10px] text-stone-400">المكان: {st.location}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
