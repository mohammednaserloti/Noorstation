import React, { useState } from 'react';
import {
  AlertTriangle,
  BellOff,
  CheckCheck,
  Focus,
  Gauge,
  Play,
  Power,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { getPlcElementInfo } from '../data/panelElementInfo';
import { PlcMovId, PlcPumpId, SimulationState } from '../scene/types';
import { PlcAction } from '../simulation/stationSimulation';
import { PanelElementInfo, PanelElementInfoCard } from './PanelElementInfoCard';

interface PlcProcessModalProps {
  open: boolean;
  sim: SimulationState;
  actionWarning: string | null;
  onAction: (action: PlcAction) => void;
  onTogglePowerStation: () => void;
  onLocateIn3D: (equipmentId: string) => void;
  onStartWalkthrough?: () => void;
  onClose: () => void;
}

const MOV_LIST: { id: PlcMovId; label: string; role: string }[] = [
  { id: 'mov_001', label: 'MOV-001', role: 'مدخل سترينر A' },
  { id: 'mov_002', label: 'MOV-002', role: 'دفع P-101A' },
  { id: 'mov_003', label: 'MOV-003', role: 'مدخل سترينر B' },
  { id: 'mov_004', label: 'MOV-004', role: 'دفع P-101B' },
  { id: 'mov_005', label: 'MOV-005', role: 'إرجاع للخزانات' },
  { id: 'mov_006', label: 'MOV-006', role: 'سحب P-102A' },
  { id: 'mov_007', label: 'MOV-007', role: 'تصدير P-102A' },
  { id: 'mov_008', label: 'MOV-008', role: 'سحب P-102B' },
  { id: 'mov_009', label: 'MOV-009', role: 'تصدير P-102B' },
];

export const PlcProcessModal: React.FC<PlcProcessModalProps> = ({
  open,
  sim,
  actionWarning,
  onAction,
  onTogglePowerStation,
  onLocateIn3D,
  onStartWalkthrough,
  onClose,
}) => {
  const [selectedInfo, setSelectedInfo] = useState<PanelElementInfo | null>(null);
  if (!open) return null;

  const showElInfo = (id: string) => {
    const info = getPlcElementInfo(id, sim);
    if (info) setSelectedInfo(info);
  };

  const plc = sim.plc;
  const sg = sim.switchgear;
  const busUp =
    sg.sourceSelector === 'utility'
      ? sim.powerOk && sg.utilityBreakerClosed && !sg.faults.utilityLoss
      : sim.generatorsRunning.a || sim.generatorsRunning.b;
  const powerStationLive = busUp && sim.powerStationBreakerClosed;

  const activeAlarms = plc.alarms.filter((a) => a.active);
  const unackedCount = activeAlarms.filter((a) => !a.acked).length;

  const renderMovCard = (id: PlcMovId, label: string, compact = false) => {
    const m = plc.movs[id];
    const isOpen = m.position === 'open';
    return (
      <div
        key={id}
        className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 ${
          isOpen
            ? 'border-emerald-500/70 bg-emerald-950/35'
            : 'border-red-500/60 bg-stone-950/90'
        }`}
      >
        <div className="flex w-full items-center justify-between gap-1 text-[10px]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              showElInfo(id);
            }}
            className="font-mono-num font-extrabold text-amber-300 hover:underline cursor-pointer"
            title={`عرض معلومات وفائدة ${label}`}
          >
            {label}
          </button>
          <button
            type="button"
            onClick={() => onAction({ type: 'toggle_mov_remote', id })}
            className={`rounded px-1 py-0.5 text-[9px] font-bold cursor-pointer ${
              m.remote ? 'bg-sky-700/70 text-sky-100' : 'bg-amber-700/70 text-amber-100'
            }`}
          >
            {m.remote ? 'REM' : 'LOC'}
          </button>
        </div>

        {/* Yellow MOV valve + Red electric actuator icon matching PLC graphic */}
        <button
          type="button"
          onClick={() => onAction({ type: 'set_mov', id, open: !isOpen })}
          className="group relative flex flex-col items-center py-0.5 cursor-pointer"
          title={`تبديل ${label}`}
        >
          <span className="h-3 w-5 rounded-sm border border-red-300 bg-red-600 shadow" />
          <span className="h-1.5 w-1 bg-slate-300" />
          <span
            className={`flex h-4 w-8 items-center justify-center rounded border text-[9px] font-extrabold transition-colors ${
              isOpen
                ? 'border-yellow-300 bg-yellow-400 text-stone-950'
                : 'border-yellow-600 bg-yellow-700/60 text-yellow-100'
            }`}
          >
            {isOpen ? 'OPEN' : 'CLS'}
          </span>
        </button>

        {!compact && (
          <div className="text-[9px] font-mono-num text-stone-400">
            {Math.round(m.opening * 100)}%
          </div>
        )}
      </div>
    );
  };

  const renderPumpCard = (
    id: PlcPumpId,
    tag: string,
    titleAr: string,
    colorClass: 'booster' | 'main',
    suctionLabel: string,
  ) => {
    const p = plc.pumps[id];
    const isBooster = colorClass === 'booster';
    return (
      <div
        className={`rounded-2xl border p-2.5 space-y-2 ${
          p.faultTrip
            ? 'border-red-500 bg-red-950/55'
            : p.running
              ? isBooster
                ? 'border-rose-400 bg-rose-950/40'
                : 'border-amber-400 bg-amber-950/40'
              : 'border-slate-700 bg-slate-900/90'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              showElInfo(id);
            }}
            className="text-right cursor-pointer hover:opacity-90"
            title={`عرض تفاصيل وفائدة ${tag}`}
          >
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-block h-2.5 w-2.5 rounded-full ${
                  p.faultTrip
                    ? 'bg-red-500 animate-pulse'
                    : p.running
                      ? 'bg-emerald-400'
                      : 'bg-slate-500'
                }`}
              />
              <span className="font-mono-num text-xs font-extrabold text-white underline decoration-dotted decoration-cyan-400/70">
                {tag}
              </span>
            </div>
            <div className="text-[10px] text-slate-300">{titleAr}</div>
          </button>

          <button
            type="button"
            onClick={() => onAction({ type: 'toggle_pump_remote', id })}
            className={`rounded-lg border px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
              p.remote
                ? 'border-sky-500/70 bg-sky-900/70 text-sky-200'
                : 'border-amber-500/70 bg-amber-900/70 text-amber-200'
            }`}
          >
            {p.remote ? 'REMOTE' : 'LOCAL'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-950/80 px-2 py-1 text-[10px] font-mono-num">
          <div className="text-slate-400">
            التيار: <span className="text-cyan-300 font-bold">{p.currentA.toFixed(1)}A</span>
          </div>
          <div className="text-slate-400 text-left">
            السرعة: <span className="text-emerald-300 font-bold">{Math.round(p.speedPct)}%</span>
          </div>
        </div>

        <div className="text-[10px] text-slate-400 truncate">
          إنترلوك: {suctionLabel}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAction({ type: 'set_pump', id, run: true })}
            className={`flex-1 min-h-[34px] rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
              p.running
                ? 'bg-emerald-500 text-stone-950'
                : 'border border-emerald-500/70 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-800/70'
            }`}
          >
            START
          </button>
          <button
            type="button"
            onClick={() => onAction({ type: 'set_pump', id, run: false })}
            className={`flex-1 min-h-[34px] rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
              !p.running
                ? 'border border-red-500/80 bg-red-900/60 text-red-100'
                : 'border border-red-500/60 bg-slate-900 text-red-300 hover:bg-red-950'
            }`}
          >
            STOP
          </button>
          <button
            type="button"
            onClick={() => onLocateIn3D(id)}
            className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-amber-300 hover:bg-slate-700 cursor-pointer shrink-0"
            title={`عرض ${tag} في المحطة`}
          >
            <Focus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 backdrop-blur-sm p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94vh] w-full max-w-[1120px] flex-col overflow-hidden rounded-2xl border border-sky-500/60 bg-slate-950 text-slate-100 shadow-2xl"
      >
        {/* Top MISSAN OIL COMPANY (MOC) Header Bar */}
        <div
          dir="ltr"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 px-3 py-2"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-stone-950 font-black text-xs">
              MOC
            </div>
            <div>
              <div className="text-xs sm:text-sm font-black tracking-wide text-amber-300">
                MISSAN OIL COMPANY (MOC)
              </div>
              <div className="text-[11px] font-semibold text-sky-300">
                NOOR STATION · TANK PUMPS &amp; BUZRGAN EXPORT PROCESS DIAGRAM
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Mode Switch OFF / MAN / AUTO */}
            <div className="flex items-center rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-[11px] font-extrabold">
              {(['off', 'manual', 'auto'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onAction({ type: 'set_mode', mode: m })}
                  className={`rounded-md px-2 py-1 uppercase cursor-pointer transition-colors ${
                    plc.mode === m
                      ? m === 'off'
                        ? 'bg-red-600 text-white'
                        : m === 'manual'
                          ? 'bg-amber-500 text-stone-950'
                          : 'bg-emerald-500 text-stone-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m === 'manual' ? 'MAN' : m}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onAction({ type: 'toggle_sound' })}
              className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold cursor-pointer ${
                plc.soundOn
                  ? 'border-sky-600/80 bg-sky-950/60 text-sky-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
              title="كتم / تشغيل صوت الإنذار"
            >
              {plc.soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>SOUND</span>
            </button>

            <button
              type="button"
              onClick={() => onAction({ type: 'ack_all' })}
              className="flex h-8 items-center gap-1 rounded-lg border border-amber-500/70 bg-amber-950/60 px-2.5 text-[11px] font-bold text-amber-200 hover:bg-amber-900/70 cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>ACK ({unackedCount})</span>
            </button>

            <button
              type="button"
              onClick={() => onAction({ type: 'reset_all' })}
              className="flex h-8 items-center gap-1 rounded-lg border border-emerald-500/70 bg-emerald-950/60 px-2.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-900/70 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>RESET</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:bg-red-900 hover:text-white cursor-pointer"
              aria-label="Close PLC Screen"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable SCADA Canvas */}
        <div
          className="flex-1 overflow-y-auto p-3 space-y-3"
          onClick={() => setSelectedInfo(null)}
        >
          {/* Power Station Feed Strip + Guided Walkthrough Launch */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs">
            <div className="flex items-center gap-2">
              <Zap className={`h-4 w-4 ${powerStationLive ? 'text-emerald-400' : 'text-red-400'}`} />
              <span className="font-bold text-slate-200">تغذية جملون Power Station:</span>
              <span className={`font-extrabold ${powerStationLive ? 'text-emerald-300' : 'text-red-300'}`}>
                {powerStationLive
                  ? '380V AC واصلة للمضخات وMOV'
                  : busUp
                    ? 'قاطع جملون Power Station مفصول!'
                    : 'لا توجد كهرباء من بناية الكهرباء!'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onStartWalkthrough && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartWalkthrough();
                  }}
                  className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>محاكاة التشغيل خطوة بخطوة</span>
                </button>
              )}
              <button
                type="button"
                onClick={onTogglePowerStation}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold cursor-pointer ${
                  sim.powerStationBreakerClosed
                    ? 'bg-emerald-500 text-stone-950'
                    : 'bg-red-600 text-white'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                <span>{sim.powerStationBreakerClosed ? 'قاطع Power Station: مغلق' : 'توصيل قاطع Power Station'}</span>
              </button>
              <button
                type="button"
                onClick={() => onLocateIn3D('power_station')}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-slate-700 cursor-pointer"
              >
                <Focus className="h-3.5 w-3.5" />
                <span>عرض في 3D</span>
              </button>
            </div>
          </div>

          {selectedInfo && (
            <div className="sticky top-0 z-10">
              <PanelElementInfoCard info={selectedInfo} onClose={() => setSelectedInfo(null)} />
            </div>
          )}

          {actionWarning && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/80 bg-amber-950/75 px-3 py-2 text-xs font-bold text-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              <span>{actionWarning}</span>
            </div>
          )}

          {/* Main Process Diagram Grid (Flow Tanks -> Strainers/MOV -> Boosters -> Main -> Buzrgan Line + MOV-005 Recirc) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            {/* Column 1: Flow Tanks A & B (from Reciprocating Pumps) */}
            <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/85 p-2.5 flex flex-col justify-between space-y-2">
              <div className="text-center">
                <div className="text-xs font-extrabold text-amber-300">خزانات الجريان</div>
                <div className="text-[10px] text-slate-400">من المضخات الترددية</div>
              </div>

              {[
                { id: 'flow_tank_a', label: 'TANK A', val: sim.flowTankALevel },
                { id: 'flow_tank_b', label: 'TANK B', val: sim.flowTankBLevel },
              ].map((t) => (
                <div
                  key={t.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    showElInfo(t.id);
                  }}
                  className="rounded-xl border border-slate-700 bg-slate-950/80 p-2 space-y-1.5 cursor-pointer hover:border-cyan-500/70"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono-num">
                    <span className="font-bold text-white">{t.label}</span>
                    <span className="font-extrabold text-emerald-300">{t.val.toFixed(1)}%</span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${Math.min(100, Math.max(2, t.val))}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onLocateIn3D(t.id);
                    }}
                    className="w-full rounded-md bg-slate-800 py-0.5 text-[10px] text-amber-300 hover:bg-slate-700 cursor-pointer"
                  >
                    تقريب 3D
                  </button>
                </div>
              ))}
            </div>

            {/* Column 2: Suction MOVs & Strainers A/B + PDT-001A/B */}
            <div className="lg:col-span-3 rounded-2xl border border-slate-800 bg-slate-900/85 p-2.5 space-y-2.5">
              <div className="text-center text-xs font-extrabold text-slate-200">
                صمامات السحب والمصافي (Strainers)
              </div>

              {/* Line A */}
              <div className="rounded-xl border border-slate-700 bg-slate-950/75 p-2 space-y-2">
                <div className="grid grid-cols-2 gap-1.5 items-center">
                  {renderMovCard('mov_001', 'MOV-001', true)}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      showElInfo('strainer_a');
                    }}
                    className="rounded-xl border border-slate-600 bg-slate-800/90 p-1.5 text-center space-y-1 cursor-pointer hover:border-cyan-400"
                  >
                    <div className="text-[10px] font-extrabold text-slate-100">STR-A</div>
                    <div className="text-[9px] text-slate-400">PDT-001A</div>
                    <div
                      className={`font-mono-num text-xs font-extrabold ${
                        plc.pdt001a >= 1.2 ? 'text-red-400' : 'text-cyan-300'
                      }`}
                    >
                      {plc.pdt001a.toFixed(2)} bar
                    </div>
                  </button>
                </div>
              </div>

              {/* Line B */}
              <div className="rounded-xl border border-slate-700 bg-slate-950/75 p-2 space-y-2">
                <div className="grid grid-cols-2 gap-1.5 items-center">
                  {renderMovCard('mov_003', 'MOV-003', true)}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      showElInfo('strainer_b');
                    }}
                    className="rounded-xl border border-slate-600 bg-slate-800/90 p-1.5 text-center space-y-1 cursor-pointer hover:border-cyan-400"
                  >
                    <div className="text-[10px] font-extrabold text-slate-100">STR-B</div>
                    <div className="text-[9px] text-slate-400">PDT-001B</div>
                    <div
                      className={`font-mono-num text-xs font-extrabold ${
                        plc.pdt001b >= 1.2 ? 'text-red-400' : 'text-cyan-300'
                      }`}
                    >
                      {plc.pdt001b.toFixed(2)} bar
                    </div>
                  </button>
                </div>
              </div>

              {/* Recirculation MOV-005 Back to Tanks */}
              <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-2 flex items-center justify-between gap-2">
                <div className="text-[10px] space-y-0.5">
                  <div className="font-extrabold text-amber-300">خط الإرجاع للخزانات</div>
                  <div className="text-slate-400">Recirculation to Flow Tanks</div>
                </div>
                <div className="w-24 shrink-0">
                  {renderMovCard('mov_005', 'MOV-005', true)}
                </div>
              </div>
            </div>

            {/* Column 3: Booster Pumps P-101A/B (Red) + Discharge MOV-002/004 */}
            <div className="lg:col-span-3 rounded-2xl border border-slate-800 bg-slate-900/85 p-2.5 space-y-2">
              <div className="text-center text-xs font-extrabold text-rose-300">
                مضخات التعزيز · Booster (أحمر)
              </div>
              {renderPumpCard('p101a', 'P-101A', 'Booster Pump A', 'booster', 'MOV-001 & MOV-002')}
              {renderMovCard('mov_002', 'MOV-002', true)}
              {renderPumpCard('p101b', 'P-101B', 'Booster Pump B', 'booster', 'MOV-003 & MOV-004')}
              {renderMovCard('mov_004', 'MOV-004', true)}
            </div>

            {/* Column 4: Main Pumps P-102A/B (Yellow) + Suction/Discharge MOV-006..009 + Export Header */}
            <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/85 p-2.5 space-y-2">
              <div className="text-center text-xs font-extrabold text-yellow-300">
                المضخات الرئيسية · Main Pumps (أصفر)
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {renderMovCard('mov_006', 'MOV-006', true)}
                {renderMovCard('mov_007', 'MOV-007', true)}
              </div>
              {renderPumpCard('p102a', 'P-102A', 'Main Export Pump A', 'main', 'Booster + MOV-006/007')}

              <div className="grid grid-cols-2 gap-1.5">
                {renderMovCard('mov_008', 'MOV-008', true)}
                {renderMovCard('mov_009', 'MOV-009', true)}
              </div>
              {renderPumpCard('p102b', 'P-102B', 'Main Export Pump B', 'main', 'Booster + MOV-008/009')}

              {/* Export Destination Banner */}
              <button
                type="button"
                dir="ltr"
                onClick={(e) => {
                  e.stopPropagation();
                  showElInfo('export_header');
                }}
                className="w-full rounded-xl border border-emerald-500/70 bg-emerald-950/45 p-2.5 text-center space-y-1 cursor-pointer hover:border-emerald-300"
              >
                <div className="text-[11px] font-black tracking-wide text-emerald-300">
                  TO SHARED METERING STATION (COMMON EXPORT)
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-mono-num">
                  <span>
                    FT-010A: <strong className="text-white">{plc.ft010a.toFixed(1)} m³/h</strong>
                  </span>
                  <span>
                    FT-010B: <strong className="text-white">{plc.ft010b.toFixed(1)} m³/h</strong>
                  </span>
                  <span>
                    TOTAL: <strong className="text-amber-300">{plc.buzrganTotalM3.toFixed(1)} m³</strong>
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Field Transmitters & Speed/Flow Setpoints Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-2.5 text-[11px] font-mono-num">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                showElInfo('pt010');
              }}
              className="rounded-lg bg-slate-950/80 px-2.5 py-1.5 flex justify-between cursor-pointer hover:ring-1 hover:ring-cyan-500"
            >
              <span className="text-slate-400">PT-010</span>
              <span className="font-bold text-cyan-300">{plc.pt010.toFixed(1)} bar</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                showElInfo('pt012');
              }}
              className="rounded-lg bg-slate-950/80 px-2.5 py-1.5 flex justify-between cursor-pointer hover:ring-1 hover:ring-cyan-500"
            >
              <span className="text-slate-400">PT-012</span>
              <span className="font-bold text-cyan-300">{plc.pt012.toFixed(1)} bar</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                showElInfo('pt014');
              }}
              className="rounded-lg bg-slate-950/80 px-2.5 py-1.5 flex justify-between cursor-pointer hover:ring-1 hover:ring-cyan-500"
            >
              <span className="text-slate-400">PT-014</span>
              <span className="font-bold text-amber-300">{plc.pt014.toFixed(1)} bar</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                showElInfo('pt016');
              }}
              className="rounded-lg bg-slate-950/80 px-2.5 py-1.5 flex justify-between cursor-pointer hover:ring-1 hover:ring-cyan-500"
            >
              <span className="text-slate-400">PT-016</span>
              <span className="font-bold text-amber-300">{plc.pt016.toFixed(1)} bar</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                showElInfo('pt019');
              }}
              className="rounded-lg bg-slate-950/80 px-2.5 py-1.5 flex justify-between cursor-pointer hover:ring-1 hover:ring-cyan-500"
            >
              <span className="text-slate-400">PT-019A/B</span>
              <span className="font-bold text-emerald-300">
                {plc.pt019a.toFixed(1)}/{plc.pt019b.toFixed(1)}
              </span>
            </button>
            <div
              onClick={(e) => {
                e.stopPropagation();
                showElInfo('sic');
              }}
              className="rounded-lg bg-slate-950/80 px-2.5 py-1.5 flex items-center justify-between gap-1 cursor-pointer hover:ring-1 hover:ring-amber-500"
            >
              <Gauge className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="text-slate-400">SIC</span>
              <input
                type="range"
                min={35}
                max={100}
                step={5}
                value={plc.sic010a}
                onChange={(e) =>
                  onAction({ type: 'set_sic', which: 'a', value: Number(e.target.value) })
                }
                className="w-16 accent-amber-400 cursor-pointer"
                title={`السرعة المستهدفة SIC-010A: ${plc.sic010a}%`}
              />
            </div>
          </div>

          {/* All MOVs Quick Reference + Fault Injection + Alarms */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Fault Simulation Toggles */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/85 p-2.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold text-amber-300">
                <span>محاكاة أعطال مضخات الخزانات والمصافي</span>
                <span className="text-[10px] text-slate-400">Fault Simulation</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                {[
                  {
                    key: 'strainerAClog' as const,
                    label: 'انسداد Strainer A (PDT HH)',
                    active: plc.faults.strainerAClog,
                  },
                  {
                    key: 'strainerBClog' as const,
                    label: 'انسداد Strainer B (PDT HH)',
                    active: plc.faults.strainerBClog,
                  },
                  {
                    key: 'p101aWindingHH' as const,
                    label: 'حرارة ملفات P-101A (HH)',
                    active: plc.faults.p101aWindingHH,
                  },
                  {
                    key: 'p102bSealLeak' as const,
                    label: 'تسرب حشوة P-102B (Seal)',
                    active: plc.faults.p102bSealLeak,
                  },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() =>
                      onAction({ type: 'set_fault', key: f.key, active: !f.active })
                    }
                    className={`rounded-xl border px-2.5 py-2 text-right font-bold cursor-pointer transition-colors ${
                      f.active
                        ? 'border-red-500 bg-red-950/80 text-red-100'
                        : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Alarm Summary Table */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/85 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-red-300">
                <span>سجل إنذارات PLC ({activeAlarms.length} نشط)</span>
                {activeAlarms.length === 0 && (
                  <span className="text-[11px] font-normal text-emerald-400">
                    لا توجد إنذارات نشطة
                  </span>
                )}
              </div>
              <div className="max-h-28 overflow-y-auto space-y-1 text-[11px]">
                {plc.alarms.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-lg bg-slate-950/60 px-2.5 py-2 text-slate-400">
                    <BellOff className="h-3.5 w-3.5" />
                    <span>جميع إشارات PLC ضمن الحدود الطبيعية</span>
                  </div>
                ) : (
                  plc.alarms.slice(0, 6).map((alm) => (
                    <div
                      key={alm.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1 ${
                        alm.active
                          ? alm.acked
                            ? 'border-amber-500/50 bg-amber-950/35 text-amber-200'
                            : 'border-red-500 bg-red-950/65 text-red-100'
                          : 'border-slate-800 bg-slate-950/50 text-slate-500'
                      }`}
                    >
                      <span className="truncate font-semibold">
                        [{alm.severity}] {alm.tag}: {alm.message}
                      </span>
                      <span className="shrink-0 text-[10px]">
                        {alm.active ? (alm.acked ? 'ACK' : 'NEW') : 'CLR'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="text-[10px] text-slate-400 text-center">
            {MOV_LIST.map((m) => `${m.label}: ${m.role}`).join(' · ')}
          </div>
        </div>
      </div>
    </div>
  );
};
