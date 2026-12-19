import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Cpu,
  DoorOpen,
  LayoutGrid,
  ListChecks,
  Play,
  X,
} from 'lucide-react';
import {
  evaluateRuhrPanel,
  isRuhrBaySupplied,
  RUHR_EMKO_CHANNELS,
  RUHR_LEFT_DOOR_LAMPS,
} from '../data/ruhrPanelModel';
import { RuhrPanelFaults, SimulationState } from '../scene/types';
import { getRuhrEmkoInfo, getRuhrLampInfo } from '../data/panelElementInfo';
import { PanelElementInfo, PanelElementInfoCard } from './PanelElementInfoCard';
import { RuhrCircuitSimulator } from './RuhrCircuitSimulator';

export type RuhrModalTab = 'info' | 'steps' | 'circuit';

interface RuhrPanelModalProps {
  open: boolean;
  initialTab?: RuhrModalTab;
  sim: SimulationState;
  onOperateControl: (controlId: string) => string | null;
  onSetRuhrMode: (mode: '2' | '0' | '1') => void;
  onSetFault: (key: keyof RuhrPanelFaults, active: boolean) => void;
  onSetEmkoTemp: (index: number, tempC: number | null) => void;
  onStartPracticalWalkthrough: () => void;
  onOpenControlWindow: () => void;
  onEnterElectricalRoom: () => void;
  onClose: () => void;
}

export const RuhrPanelModal: React.FC<RuhrPanelModalProps> = ({
  open,
  initialTab = 'info',
  sim,
  onOperateControl,
  onSetRuhrMode,
  onSetFault,
  onSetEmkoTemp,
  onStartPracticalWalkthrough,
  onOpenControlWindow,
  onEnterElectricalRoom,
  onClose,
}) => {
  const [tab, setTab] = useState<RuhrModalTab>(initialTab);
  const [selectedInfo, setSelectedInfo] = useState<PanelElementInfo | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setSelectedInfo(null);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const ruhr = sim.switchgear.ruhr;
  const roSupplied = isRuhrBaySupplied(sim);
  const ev = evaluateRuhrPanel(ruhr, sim.simTimeSec, roSupplied);
  const gasValveSwitched = (sim.manualValves.ruhr_gas_air_valve ?? 0) >= 0.5;

  const handSteps = [
    {
      num: 1,
      title: 'تجهيز البنل بالكهرباء .',
      note: 'تشغيل قسم الروهر من لوحة السويج گير الرئيسية (زر ON) بعد توفر تغذية الوطنية أو المولدة لإيصال جهد 380/220V إلى بنل الروهر.',
      done: roSupplied,
    },
    {
      num: 2,
      title: 'تشغيل البنل بواسطة السلكتر سويج الأخضر .',
      note: 'تدوير السلكتر الأخضر أسفل يسار الباب الأيسر لتجهيز دائرة السيطرة بجهد 24VDC (-H1).',
      done: roSupplied && ruhr.greenSelectorOn,
    },
    {
      num: 3,
      title: 'بعد أن يشتغل البزر نقوم بإطفائه عن طريق Silent .',
      note: 'عند تشغيل السيطرة يرن البزر (-H15)؛ نضغط زر Silent (-S17) لإيقاف الصوت.',
      done: roSupplied && ruhr.greenSelectorOn && !ev.buzzerSounding,
    },
    {
      num: 4,
      title: 'Reset .',
      note: 'نضغط زر Reset (-S4) لتصفير الريليات (-K4/-K5) وإضاءة لمبة Ready (-H2) الخضراء (تأكد من خلو المنظومة من أي Trip).',
      done: ev.ready,
    },
    {
      num: 5,
      title: 'تحويل صمام الغازيات ع الروهر .',
      note: 'الخروج بجانب مضخة الروهر/صمام غاز المضخات وتحويل الصمام اليدوي المزدوج عن مسار الغازيات باتجاه خط الروهر.',
      done: gasValveSwitched,
    },
    {
      num: 6,
      title: 'تشغيل المضخة عن طريق البوش بوتن I .',
      note: 'التأكد من وضع مفتاح الاختيار الأسود على الوضع 2 (Remote) ثم الضغط على زر I (-S3) لإقلاع مضخة الروهر الكهربائية.',
      done: ruhr.motorRunning,
    },
  ];

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-2xl border border-cyan-500/70 bg-stone-950/98 text-right shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 bg-stone-900 px-3.5 sm:px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/50 bg-cyan-500/15">
              <Cpu className="h-5 w-5 text-cyan-400" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-stone-50">
                منظومة مضخة الروهر الكهربائية (RUHR PUMP)
              </h2>
              <p className="text-[11px] text-stone-400">
                التغذية من قسم الروهر بالسويج گير · البنل المزدوج · صمام تحويل الغازيات
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700 hover:text-white cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 3 Main Tabs */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-stone-800 bg-stone-900/75 p-2">
          <button
            type="button"
            onClick={() => setTab('info')}
            className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl px-3 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
              tab === 'info'
                ? 'bg-cyan-500 text-stone-950'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>معلومات</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('steps')}
            className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl px-3 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
              tab === 'steps'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            <ListChecks className="h-4 w-4" />
            <span>خطوات التشغيل</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('circuit')}
            className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl px-3 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
              tab === 'circuit'
                ? 'bg-emerald-500 text-stone-950'
                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            <Cpu className="h-4 w-4" />
            <span>الدائرة</span>
          </button>
        </div>

        {/* Body */}
        <div
          className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4"
          onClick={() => setSelectedInfo(null)}
        >
          {selectedInfo && tab === 'info' && (
            <div className="sticky top-0 z-10">
              <PanelElementInfoCard info={selectedInfo} onClose={() => setSelectedInfo(null)} />
            </div>
          )}
          {tab === 'info' && (
            <div className="space-y-4 text-xs sm:text-sm">
              <div className="rounded-xl border border-stone-700 bg-stone-900/85 p-3.5 space-y-2">
                <h3 className="font-extrabold text-amber-300">نظرة عامة على بنل مضخة الروهر</h3>
                <p className="text-stone-200 leading-relaxed">
                  يتصل بنل مضخة الروهر مباشرة بجانب لوحة التوزيع الرئيسية (Switchgear) داخل بناية الكهرباء، ويتغذى كهربائياً بالجهد الثلاثي (380/220VAC) من قسم الروهر الموجود في السويج گير. يتكون البنل من خزانة ذات بابين متجاورين:
                </p>
                <ul className="list-disc pr-5 space-y-1 text-stone-300 text-xs">
                  <li>
                    <strong className="text-stone-100">الباب الأيسر:</strong> يضم لمبتي التغذية العليا (220V الزرقاء و 24V الخضراء)، وأربعة صفوف من لمبات الإشارة والحماية (7 لمبات في كل صف)، ومصفوفة أزرار التشغيل والاختبار (I، احتياط، L.Test، O، Reset، Silent)، ومفتاحين دوارين في الأسفل (السلكتر الأخضر 24V ومفتاح الاختيار الأسود 2-0-1).
                  </li>
                  <li>
                    <strong className="text-stone-100">الباب الأيمن:</strong> يضم 7 شاشات حرارة رقمية نوع EMKO من <span dir="ltr" className="font-mono text-sky-300">TE1</span> إلى <span dir="ltr" className="font-mono text-sky-300">TE7</span> لمتابعة درجات حرارة رولمانات وغلاف المضخة وملفات المحرك، بالإضافة إلى جهازي قياس ضغط السحب <span dir="ltr" className="font-mono text-sky-300">Suc. Pressure</span> وضغط الطرد <span dir="ltr" className="font-mono text-sky-300">Dis. Pressure</span>.
                  </li>
                  <li>
                    <strong className="text-stone-100">قاعدة تشغيل الزر I (-S3):</strong> زر التشغيل الأخضر <span className="font-bold text-emerald-300">I</span> يعمل في وضع <span dir="ltr" className="font-mono text-amber-300">2 (Remote)</span> فقط؛ ولا يعمل في الوضع 0 (إيقاف) أو الوضع 1 (Local).
                  </li>
                </ul>
              </div>

              {/* Left Door Lamps Directory */}
              <div className="rounded-xl border border-stone-700 bg-stone-900/85 p-3.5 space-y-2.5">
                <h3 className="font-extrabold text-cyan-300">دليل لمبات الإشارة على الباب الأيسر</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                  {RUHR_LEFT_DOOR_LAMPS.map((l) => {
                    const lit = Boolean(ev.lampStates[l.id]);
                    const dotColor =
                      l.color === 'blue'
                        ? 'bg-blue-400'
                        : l.color === 'green'
                          ? 'bg-emerald-400'
                          : l.color === 'red'
                            ? 'bg-red-500'
                            : 'bg-amber-400';
                    return (
                      <button
                        type="button"
                        key={l.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedInfo(getRuhrLampInfo(l, lit));
                        }}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-right cursor-pointer transition-colors ${
                          selectedInfo?.id === l.id
                            ? 'border-cyan-400 bg-cyan-950/60'
                            : 'border-stone-800 bg-stone-950/75 hover:border-cyan-600/70'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`h-3 w-3 rounded-full shrink-0 ${dotColor} ${
                              lit ? 'opacity-100 shadow-[0_0_8px_currentColor]' : 'opacity-35'
                            }`}
                          />
                          <span className="truncate font-bold text-stone-100">{l.labelAr}</span>
                        </div>
                        <span dir="ltr" className="font-mono text-[10px] text-stone-400 shrink-0">
                          {l.label} {l.schematicRef ? `(${l.schematicRef})` : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Door EMKO Table */}
              <div className="rounded-xl border border-stone-700 bg-stone-900/85 p-3.5 space-y-2.5">
                <h3 className="font-extrabold text-emerald-300">شاشات الحرارة الرقمية EMKO وحدود الإنذار والفصل</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-stone-700 text-stone-400">
                        <th className="py-1.5 px-2">القناة</th>
                        <th className="py-1.5 px-2">الموقع المقاس</th>
                        <th className="py-1.5 px-2">القراءة الحالية</th>
                        <th className="py-1.5 px-2">إنذار (H)</th>
                        <th className="py-1.5 px-2">فصل (HH)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {RUHR_EMKO_CHANNELS.map((ch) => {
                        const val = ruhr.emkoTempOverrides[ch.index] ?? ruhr.emkoTemps[ch.index] ?? ch.ambientC;
                        return (
                          <tr
                            key={ch.tag}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedInfo(getRuhrEmkoInfo(ch.index, val, ev.power24V));
                            }}
                            className={`border-b border-stone-800/70 cursor-pointer transition-colors ${
                              selectedInfo?.id === `emko_${ch.tag}` ? 'bg-cyan-950/50' : 'hover:bg-stone-800/60'
                            }`}
                          >
                            <td dir="ltr" className="py-1.5 px-2 font-mono font-bold text-sky-300">{ch.tag}</td>
                            <td className="py-1.5 px-2 text-stone-200">{ch.titleAr}</td>
                            <td dir="ltr" className="py-1.5 px-2 font-mono font-bold text-stone-100">
                              {ev.power24V ? `${val.toFixed(1)} °C` : '----'}
                            </td>
                            <td dir="ltr" className="py-1.5 px-2 font-mono text-amber-300">{ch.highC}°C</td>
                            <td dir="ltr" className="py-1.5 px-2 font-mono text-red-400 font-bold">{ch.highHighC}°C</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'steps' && (
            <div className="space-y-4">
              {/* Practical Walkthrough Launch Card */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border border-emerald-500/70 bg-emerald-950/55 p-4">
                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-extrabold text-emerald-200">
                    التشغيل العملي التفاعلي خطوة بخطوة
                  </h3>
                  <p className="text-xs text-stone-200 leading-relaxed">
                    ينقلك المحاكي تلقائياً بين قسم الروهر في السويج گير، وبنل الروهر، وصمام تحويل الغازيات الخارجي، حتى إقلاع المضخة من زر I.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onStartPracticalWalkthrough}
                  className="min-h-[48px] shrink-0 flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-extrabold text-stone-950 hover:bg-emerald-400 cursor-pointer shadow-lg"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>تشغيل عملي</span>
                </button>
              </div>

              {/* Exact 6 Steps */}
              <div className="space-y-2.5">
                {handSteps.map((s) => (
                  <div
                    key={s.num}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      s.done
                        ? 'border-emerald-500/70 bg-emerald-950/35'
                        : 'border-stone-700 bg-stone-900/90'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                            s.done
                              ? 'bg-emerald-500 text-stone-950'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                          }`}
                        >
                          {s.num}
                        </div>
                        <div className="space-y-1">
                          <div className="text-sm font-extrabold text-stone-50">
                            {s.num} - {s.title}
                          </div>
                          <p className="text-xs text-stone-300 leading-relaxed">{s.note}</p>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-1 text-xs font-bold">
                        {s.done ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>منفذة</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-stone-400">
                            <Circle className="h-4 w-4" />
                            <span>بانتظار التنفيذ</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Jump Buttons */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenControlWindow();
                  }}
                  className="min-h-[44px] flex items-center gap-2 rounded-xl border border-sky-500/70 bg-sky-950/90 px-4 py-2 text-xs font-bold text-sky-100 hover:bg-sky-900 cursor-pointer"
                >
                  <LayoutGrid className="h-4 w-4" />
                  <span>فتح نافذة التحكم</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEnterElectricalRoom();
                  }}
                  className="min-h-[44px] flex items-center gap-2 rounded-xl border border-amber-500/70 bg-stone-800 px-4 py-2 text-xs font-bold text-amber-300 hover:bg-stone-700 cursor-pointer"
                >
                  <DoorOpen className="h-4 w-4" />
                  <span>دخول بناية الكهرباء 3D</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'circuit' && (
            <RuhrCircuitSimulator
              sim={sim}
              onOperateControl={onOperateControl}
              onSetRuhrMode={onSetRuhrMode}
              onSetFault={onSetFault}
              onSetEmkoTemp={onSetEmkoTemp}
            />
          )}
        </div>
      </div>
    </div>
  );
};
