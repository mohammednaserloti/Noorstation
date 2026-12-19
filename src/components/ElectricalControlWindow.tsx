import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  DoorOpen,
  ShieldAlert,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  evaluateRuhrPanel,
  isRuhrBaySupplied,
  RUHR_EMKO_CHANNELS,
  RUHR_LEFT_DOOR_LAMPS,
} from '../data/ruhrPanelModel';
import { FeederBreakerId, SimulationState } from '../scene/types';

interface ElectricalControlWindowProps {
  open: boolean;
  sim: SimulationState;
  onOperateControl: (controlId: string) => string | null;
  onSetRuhrMode: (mode: '2' | '0' | '1') => void;
  onTriggerRoFault: () => void;
  onClearRoFault: () => void;
  onEnterBuilding: () => void;
  onOpenRuhrModal: () => void;
  onClose: () => void;
}

type WindowSectionFilter =
  | 'all'
  | 'utility_comp'
  | 'feeders'
  | 'ro'
  | 'ruhr';

const FEEDERS_LIST: { id: FeederBreakerId; labelAr: string }[] = [
  { id: 'prod_inst', labelAr: 'الإنتاج والدقيقة' },
  { id: 'elec_ctrl_room', labelAr: 'غرفة السيطرة الكهربائية' },
  { id: 'cathodic_prot', labelAr: 'الحماية الكاثودية' },
  { id: 'liquefaction_telecom', labelAr: 'الإسالة + الاتصالات' },
  { id: 'safety_caravans', labelAr: 'كرفانات السلامة' },
  { id: 'fire_bldg', labelAr: 'بناية الإطفاء' },
  { id: 'metering_bldg', labelAr: 'بناية العدادات' },
  { id: 'telecom_tower', labelAr: 'برج الاتصالات' },
  { id: 'canteen_bldg', labelAr: 'بناية المطعم' },
];

export const ElectricalControlWindow: React.FC<ElectricalControlWindowProps> = ({
  open,
  sim,
  onOperateControl,
  onSetRuhrMode,
  onTriggerRoFault,
  onClearRoFault,
  onEnterBuilding,
  onOpenRuhrModal,
  onClose,
}) => {
  const [section, setSection] = useState<WindowSectionFilter>('all');
  const [feedback, setFeedback] = useState<string | null>(null);

  const sg = sim.switchgear;
  const busUp =
    sg.sourceSelector === 'utility'
      ? sim.powerOk && sg.utilityBreakerClosed && !sg.faults?.utilityLoss
      : sim.generatorsRunning.a || sim.generatorsRunning.b;

  const ruhrSupplied = isRuhrBaySupplied(sim);
  const ruhrDerived = useMemo(
    () => evaluateRuhrPanel(sg.ruhr, sim.simTimeSec, ruhrSupplied),
    [sg.ruhr, sim.simTimeSec, ruhrSupplied],
  );

  if (!open) return null;

  const press = (id: string) => {
    const blocked = onOperateControl(id);
    setFeedback(blocked ?? null);
  };

  const lampDotClass = (color: 'blue' | 'green' | 'red' | 'yellow', lit: boolean) => {
    if (!lit) return 'bg-stone-800 border-stone-600 opacity-55';
    if (color === 'blue') return 'bg-blue-400 border-blue-200 shadow-[0_0_8px_#60a5fa]';
    if (color === 'green') return 'bg-emerald-400 border-emerald-200 shadow-[0_0_8px_#34d399]';
    if (color === 'red') return 'bg-red-500 border-red-200 shadow-[0_0_8px_#ef4444]';
    return 'bg-amber-400 border-amber-100 shadow-[0_0_8px_#facc15]';
  };

  const showUtilityComp = section === 'all' || section === 'utility_comp';
  const showFeeders = section === 'all' || section === 'feeders';
  const showRo = section === 'all' || section === 'ro';
  const showRuhr = section === 'all' || section === 'ruhr';

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-xs p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-6xl flex-col rounded-2xl border border-amber-500/70 bg-stone-950/98 text-right shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 bg-stone-900 px-3 sm:px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Zap className={`h-5 w-5 ${busUp ? 'text-emerald-400' : 'text-red-400'}`} />
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-stone-50">
                لوحات بناية الكهرباء (متزامنة حياً مع الغرفة)
              </h2>
              <div className="text-[11px] text-stone-400">
                المصدر: {sg.sourceSelector === 'utility' ? 'الوطنية' : 'المولدات'} · {sg.ro.voltageV.toFixed(0)}V · حالة المضخة:{' '}
                <span className={sg.ruhr.motorRunning ? 'text-emerald-300 font-bold' : 'text-stone-300'}>
                  {sg.ruhr.motorRunning ? 'مضخة الروهر تعمل' : 'متوقفة'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEnterBuilding();
              }}
              className="min-h-[44px] flex items-center gap-1.5 rounded-xl border border-amber-500/70 bg-stone-800 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-stone-700 cursor-pointer"
            >
              <DoorOpen className="h-4 w-4" />
              <span>دخول البناية 3D</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] flex items-center gap-1 rounded-xl border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-bold text-stone-200 hover:bg-stone-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
              <span>إغلاق</span>
            </button>
          </div>
        </div>

        {/* Section Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-stone-800 bg-stone-900/75 px-3 py-2">
          {(
            [
              ['all', 'جميع اللوحات'],
              ['ruhr', 'بنل مضخة الروهر'],
              ['ro', 'قسم الروهر'],
              ['utility_comp', 'الوطنية والضاغطات والإنارة'],
              ['feeders', 'قواطع المغذيات'],
            ] as [WindowSectionFilter, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                section === id
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {feedback && (
          <div className="mx-3 mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-red-500/80 bg-red-950/90 px-3.5 py-2 text-xs font-bold text-red-100">
            <span className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-red-400 shrink-0" />
              <span>{feedback}</span>
            </span>
            <button type="button" onClick={() => setFeedback(null)} className="text-red-300 hover:text-white cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Scrollable Panels Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {/* Switchgear Sections Row */}
          {(showUtilityComp || showFeeders || showRo) && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {showUtilityComp && (
                <>
                  {/* Bay 1: Utility */}
                  <div className="rounded-xl border border-stone-600/80 bg-[#cfc8b4] p-3 text-stone-950 shadow-md space-y-2.5">
                    <div className="flex items-center justify-between border-b border-stone-500/60 pb-1.5">
                      <span className="font-extrabold text-xs">1 · الوطنية والتغذية الرئيسية</span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${busUp ? 'bg-emerald-800 text-white' : 'bg-red-800 text-white'}`}>
                        {busUp ? '380V ON' : '0V OFF'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => press('sg_utility_breaker')}
                        className={`min-h-[44px] rounded-lg border px-2.5 py-2 text-xs font-extrabold cursor-pointer ${
                          sg.utilityBreakerClosed
                            ? 'bg-emerald-700 text-white border-emerald-900'
                            : 'bg-red-700 text-white border-red-900'
                        }`}
                      >
                        القاطع الرئيسي: {sg.utilityBreakerClosed ? 'مغلق (ON)' : 'مفتوح (OFF)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => press('sg_source_selector')}
                        className="min-h-[44px] rounded-lg border border-stone-700 bg-stone-900 px-2.5 py-2 text-xs font-extrabold text-amber-300 hover:bg-stone-800 cursor-pointer"
                      >
                        المصدر: {sg.sourceSelector === 'utility' ? 'الوطنية' : 'المولدات'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => press('sg_ext_lighting')}
                        className={`min-h-[44px] rounded-lg border px-2 py-1.5 text-xs font-bold cursor-pointer ${
                          sg.extLightingOn
                            ? 'bg-amber-400 text-stone-950 border-amber-700'
                            : 'bg-stone-800 text-stone-200 border-stone-700'
                        }`}
                      >
                        الإنارة الخارجية: {sg.extLightingOn ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => press('sg_comp_ab_selector')}
                        className="min-h-[44px] rounded-lg border border-sky-800 bg-sky-900 px-2 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        تحويل الضاغطة: {sg.compSelector.toUpperCase()}
                      </button>
                    </div>
                  </div>

                  {/* Bays 2 & 4: Compressors A & B */}
                  <div className="rounded-xl border border-stone-600/80 bg-[#cfc8b4] p-3 text-stone-950 shadow-md space-y-2.5">
                    <div className="border-b border-stone-500/60 pb-1.5 font-extrabold text-xs">
                      2 & 4 · ضاغطات الهواء A و B
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 rounded-lg bg-stone-900/10 p-2">
                        <span className="text-xs font-bold">
                          الضاغطة A ({busUp && sg.compARunCmd && (sg.compSelector === 'a' || !sg.compBRunCmd) ? 'تعمل' : 'متوقفة'})
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => press('sg_comp_a_on')}
                            className="min-h-[40px] rounded-lg bg-emerald-700 px-3 text-xs font-extrabold text-white hover:bg-emerald-600 cursor-pointer"
                          >
                            ON
                          </button>
                          <button
                            type="button"
                            onClick={() => press('sg_comp_a_off')}
                            className="min-h-[40px] rounded-lg bg-red-700 px-3 text-xs font-extrabold text-white hover:bg-red-600 cursor-pointer"
                          >
                            OFF
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 rounded-lg bg-stone-900/10 p-2">
                        <span className="text-xs font-bold">
                          الضاغطة B ({busUp && sg.compBRunCmd && (sg.compSelector === 'b' || !sg.compARunCmd) ? 'تعمل' : 'متوقفة'})
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => press('sg_comp_b_on')}
                            className="min-h-[40px] rounded-lg bg-emerald-700 px-3 text-xs font-extrabold text-white hover:bg-emerald-600 cursor-pointer"
                          >
                            ON
                          </button>
                          <button
                            type="button"
                            onClick={() => press('sg_comp_b_off')}
                            className="min-h-[40px] rounded-lg bg-red-700 px-3 text-xs font-extrabold text-white hover:bg-red-600 cursor-pointer"
                          >
                            OFF
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Bay 7: RO Supply Section */}
              {showRo && (
                <div className="rounded-xl border border-stone-600/80 bg-[#cfc8b4] p-3 text-stone-950 shadow-md space-y-2.5">
                  <div className="flex items-center justify-between border-b border-stone-500/60 pb-1.5">
                    <span className="font-extrabold text-xs">7 · قسم مضخة الروهر</span>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold">
                      <span className="inline-flex items-center gap-1">
                        <span className={`h-2.5 w-2.5 rounded-full border ${lampDotClass('green', sg.ro.powerOn)}`} />
                        POWER
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className={`h-2.5 w-2.5 rounded-full border ${lampDotClass('yellow', sg.ro.running)}`} />
                        RUN
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className={`h-2.5 w-2.5 rounded-full border ${lampDotClass('red', sg.ro.faultActive)}`} />
                        FAULT
                      </span>
                    </div>
                  </div>

                  <div dir="ltr" className="grid grid-cols-4 gap-1 rounded-lg bg-stone-950 p-2 text-center font-mono text-[11px]">
                    <div>
                      <div className="text-stone-400">VOLT</div>
                      <div className="text-emerald-400 font-bold">{sg.ro.powerOn ? sg.ro.voltageV.toFixed(0) : '000'}V</div>
                    </div>
                    {sg.ro.currentA.map((amp, i) => (
                      <div key={i}>
                        <div className="text-stone-400">L{i + 1}</div>
                        <div className="text-amber-300 font-bold">{sg.ro.running ? amp.toFixed(1) : '00.0'}A</div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => press('ro_btn_on')}
                      className="min-h-[44px] rounded-lg bg-emerald-700 text-xs font-extrabold text-white hover:bg-emerald-600 cursor-pointer"
                    >
                      ON
                    </button>
                    <button
                      type="button"
                      onClick={() => press('ro_btn_off')}
                      className="min-h-[44px] rounded-lg bg-red-700 text-xs font-extrabold text-white hover:bg-red-600 cursor-pointer"
                    >
                      OFF
                    </button>
                    <button
                      type="button"
                      onClick={() => press('ro_btn_emergency')}
                      className={`min-h-[44px] rounded-lg border-2 text-[11px] font-extrabold cursor-pointer ${
                        sg.ro.emergencyLatched
                          ? 'bg-red-600 text-white border-yellow-300 animate-pulse'
                          : 'bg-red-900 text-yellow-200 border-yellow-500'
                      }`}
                    >
                      {sg.ro.emergencyLatched ? 'تحرير E-STOP' : 'EMERGENCY'}
                    </button>
                  </div>

                  <div className="flex justify-end">
                    {sg.ro.faultActive ? (
                      <button
                        type="button"
                        onClick={onClearRoFault}
                        className="min-h-[38px] flex items-center gap-1 rounded-lg bg-emerald-800 px-3 text-xs font-bold text-white cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>إلغاء عطل الروهر</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onTriggerRoFault}
                        className="min-h-[38px] flex items-center gap-1 rounded-lg bg-amber-800 px-3 text-xs font-bold text-white cursor-pointer"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>محاكاة عطل الروهر</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Bays 5 & 6: Feeders */}
              {showFeeders && (
                <div className="md:col-span-2 lg:col-span-3 rounded-xl border border-stone-600/80 bg-[#cfc8b4] p-3 text-stone-950 shadow-md">
                  <div className="mb-2 border-b border-stone-500/60 pb-1 text-xs font-extrabold">
                    5 & 6 · قواطع المغذيات الفرعية (MCC Feeders)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                    {FEEDERS_LIST.map((f) => {
                      const on = sg.feeders[f.id] ?? true;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => press(`sg_feeder_${f.id}`)}
                          className={`min-h-[44px] rounded-lg border px-2 py-1.5 text-xs font-bold flex items-center justify-between gap-1.5 cursor-pointer ${
                            on
                              ? 'bg-stone-900 text-emerald-300 border-emerald-700'
                              : 'bg-stone-700 text-stone-300 border-stone-600'
                          }`}
                        >
                          <span className="truncate">{f.labelAr}</span>
                          <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${on && busUp ? 'bg-emerald-400' : 'bg-stone-500'}`} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Continuous Two-Door Ruhr Pump Panel (Left Door + Right Door) */}
          {showRuhr && (
            <div className="rounded-2xl border-2 border-stone-500 bg-[#cfc8b4] p-3 sm:p-4 text-stone-950 shadow-xl">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-500/70 pb-2">
                <button
                  type="button"
                  onClick={onOpenRuhrModal}
                  className="group flex flex-col items-start rounded-xl border border-sky-700/40 bg-stone-900/10 px-3 py-1.5 text-right hover:bg-sky-900/15 cursor-pointer transition-colors"
                  title="اضغط لفتح قائمة مضخة الروهر (معلومات · خطوات · دائرة)"
                >
                  <span className="flex items-center gap-1.5 text-sm sm:text-base font-extrabold text-stone-950 group-hover:text-sky-950">
                    <BookOpen className="h-4 w-4 text-sky-800 shrink-0" />
                    <span>8 & 9 · بنل مضخة الروهر الكهربائي (اضغط لفتح القائمة)</span>
                  </span>
                  <span className="text-[11px] text-stone-700">
                    التغذية من قسم الروهر بالسويج گير: {ruhrDerived.power220V ? 'متوفرة (220V/380V)' : 'غير متوفرة — شغّل قسم الروهر أولاً'}
                  </span>
                </button>
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                      ruhrDerived.buzzerSounding
                        ? 'bg-red-700 text-white'
                        : 'bg-stone-800 text-stone-200'
                    }`}
                  >
                    {ruhrDerived.buzzerSounding ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                    <span>{ruhrDerived.buzzerSounding ? 'البزر يدق (-H15)' : 'البزر صامت'}</span>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* LEFT DOOR: Lamps, Pushbuttons, Selectors */}
                <div className="rounded-xl border border-stone-500/80 bg-[#d8d1be] p-3 space-y-3">
                  {/* Top Power Lamps 220V & 24V */}
                  <div className="flex items-center justify-around rounded-lg bg-stone-900/10 py-2">
                    {RUHR_LEFT_DOOR_LAMPS.filter((l) => l.row === 'top').map((l) => (
                      <div key={l.id} className="flex flex-col items-center gap-1">
                        <span className={`h-5 w-5 rounded-full border-2 ${lampDotClass(l.color, Boolean(ruhrDerived.lampStates[l.id]))}`} />
                        <span className="rounded bg-[#e7dec8] border border-stone-400 px-2 py-0.5 text-[11px] font-bold">
                          {l.label}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* 4 Rows x 7 Pilot Lamps */}
                  <div className="space-y-2">
                    {(['r1', 'r2', 'r3', 'r4'] as const).map((rk) => (
                      <div key={rk} dir="ltr" className="grid grid-cols-7 gap-1">
                        {RUHR_LEFT_DOOR_LAMPS.filter((l) => l.row === rk).map((l) => (
                          <div key={l.id} className="flex flex-col items-center gap-1 text-center">
                            <span
                              className={`h-4 w-4 rounded-full border ${lampDotClass(l.color, Boolean(ruhrDerived.lampStates[l.id]))}`}
                            />
                            <span className="w-full truncate rounded bg-[#e7dec8] border border-stone-400 px-0.5 py-0.5 text-[9px] font-bold leading-tight">
                              {l.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>

                  {/* 3x2 Pushbutton Matrix */}
                  <div dir="ltr" className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => press('ruhr_btn_start')}
                      className="min-h-[48px] rounded-xl border-2 border-emerald-950 bg-emerald-600 text-sm font-extrabold text-white hover:bg-emerald-500 cursor-pointer shadow"
                    >
                      I (START)
                    </button>
                    <button
                      type="button"
                      onClick={() => press('ruhr_btn_spare_green')}
                      className="min-h-[48px] rounded-xl border-2 border-emerald-900 bg-emerald-600 text-xs font-extrabold text-white hover:bg-emerald-500 cursor-pointer shadow"
                    >
                      احتياط
                    </button>
                    <button
                      type="button"
                      onClick={() => press('ruhr_btn_ltest')}
                      className="min-h-[48px] rounded-xl border-2 border-emerald-900 bg-emerald-600 text-xs font-extrabold text-white hover:bg-emerald-500 cursor-pointer shadow"
                    >
                      L.Test
                    </button>

                    <button
                      type="button"
                      onClick={() => press('ruhr_btn_stop')}
                      className="min-h-[48px] rounded-xl border-2 border-red-950 bg-red-600 text-sm font-extrabold text-white hover:bg-red-500 cursor-pointer shadow"
                    >
                      O (STOP)
                    </button>
                    <button
                      type="button"
                      onClick={() => press('ruhr_btn_reset')}
                      className="min-h-[48px] rounded-xl border-2 border-emerald-900 bg-emerald-600 text-xs font-extrabold text-white hover:bg-emerald-500 cursor-pointer shadow"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => press('ruhr_btn_silent')}
                      className="min-h-[48px] rounded-xl border-2 border-emerald-900 bg-emerald-600 text-xs font-extrabold text-white hover:bg-emerald-500 cursor-pointer shadow"
                    >
                      Silent
                    </button>
                  </div>

                  {/* Bottom Rotary Selectors */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-stone-400/70">
                    <button
                      type="button"
                      onClick={() => press('ruhr_green_selector')}
                      className={`min-h-[48px] rounded-xl border-2 px-3 py-2 text-xs font-extrabold cursor-pointer ${
                        sg.ruhr.greenSelectorOn
                          ? 'bg-emerald-700 text-white border-emerald-950'
                          : 'bg-stone-800 text-stone-200 border-stone-700'
                      }`}
                    >
                      السلكتر الأخضر (24V): {sg.ruhr.greenSelectorOn ? 'ON' : 'OFF'}
                    </button>

                    <div className="flex flex-col gap-1 rounded-xl border border-stone-500 bg-stone-900 p-1.5 text-white">
                      <span className="text-[10px] font-bold text-stone-300 text-center">
                        مفتاح الاختيار الأسود (2=Remote · 0=Off · 1=Local)
                      </span>
                      <div dir="ltr" className="grid grid-cols-3 gap-1">
                        {(['2', '0', '1'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              onSetRuhrMode(m);
                              setFeedback(null);
                            }}
                            className={`min-h-[36px] rounded-lg text-xs font-extrabold cursor-pointer ${
                              sg.ruhr.modeSelector === m
                                ? 'bg-amber-500 text-stone-950'
                                : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                            }`}
                          >
                            {m === '2' ? '2 REM' : m === '0' ? '0 OFF' : '1 LOC'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* RIGHT DOOR: 7 EMKO Displays + Suc/Dis Pressures */}
                <div className="rounded-xl border border-stone-500/80 bg-[#d8d1be] p-3 flex flex-col justify-between gap-3">
                  <div dir="ltr" className="grid grid-cols-2 gap-2">
                    {RUHR_EMKO_CHANNELS.map((ch) => {
                      const val = sg.ruhr.emkoTempOverrides[ch.index] ?? sg.ruhr.emkoTemps[ch.index] ?? ch.ambientC;
                      const isTrip = ruhrDerived.teHighHighTrips[ch.index];
                      const isWarn = ruhrDerived.teHighWarnings[ch.index];
                      return (
                        <div
                          key={ch.tag}
                          className={`rounded-lg border p-2 bg-[#090d16] text-stone-100 ${
                            ch.index === 6 ? 'col-span-2 max-w-[230px] mx-auto w-full' : ''
                          } ${isTrip ? 'border-red-500' : isWarn ? 'border-amber-400' : 'border-slate-700'}`}
                        >
                          <div className="flex items-center justify-between text-[10px] text-slate-300">
                            <span className="font-bold">{ch.tag} · {ch.titleEn}</span>
                          </div>
                          <div className="mt-1 flex items-baseline justify-between font-mono">
                            <span
                              className={`text-lg font-extrabold ${
                                !ruhrDerived.power24V
                                  ? 'text-slate-600'
                                  : isTrip
                                    ? 'text-red-400'
                                    : isWarn
                                      ? 'text-amber-300'
                                      : 'text-sky-400'
                              }`}
                            >
                              {ruhrDerived.power24V ? `${val.toFixed(1)}°C` : '----'}
                            </span>
                            <span className="text-[10px] text-emerald-400">
                              H:{ch.highC} HH:{ch.highHighC}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Suction & Discharge Pressure Bars */}
                  <div dir="ltr" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div
                      className={`rounded-lg border p-2.5 bg-[#0b1322] text-stone-100 ${
                        ruhrDerived.suctionPsTripped ? 'border-red-500' : 'border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-300 font-bold">
                        <span>Suc. Pressure</span>
                        <span className="font-mono text-sky-300">
                          {ruhrDerived.power24V ? `${sg.ruhr.suctionPressureBar.toFixed(2)} bar` : '--.--'}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full rounded bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full transition-all ${ruhrDerived.suctionPsTripped ? 'bg-red-500' : 'bg-cyan-400'}`}
                          style={{
                            width: ruhrDerived.power24V
                              ? `${Math.min(100, Math.max(4, (sg.ruhr.suctionPressureBar / 10) * 100))}%`
                              : '0%',
                          }}
                        />
                      </div>
                    </div>

                    <div
                      className={`rounded-lg border p-2.5 bg-[#0b1322] text-stone-100 ${
                        ruhrDerived.dischargePsTripped ? 'border-red-500' : 'border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-300 font-bold">
                        <span>Dis. Pressure</span>
                        <span className="font-mono text-sky-300">
                          {ruhrDerived.power24V ? `${sg.ruhr.dischargePressureBar.toFixed(2)} bar` : '--.--'}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full rounded bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full transition-all ${ruhrDerived.dischargePsTripped ? 'bg-red-500' : 'bg-emerald-400'}`}
                          style={{
                            width: ruhrDerived.power24V
                              ? `${Math.min(100, Math.max(4, (sg.ruhr.dischargePressureBar / 20) * 100))}%`
                              : '0%',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
