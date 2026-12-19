import React, { useState } from 'react';
import {
  AlertTriangle,
  Flame,
  Power,
  RotateCcw,
  ShieldAlert,
  Thermometer,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  evaluateRuhrPanel,
  isRuhrBaySupplied,
  RUHR_EMKO_CHANNELS,
} from '../data/ruhrPanelModel';
import { getRuhrCircuitElementInfo } from '../data/panelElementInfo';
import { RuhrPanelFaults, SimulationState } from '../scene/types';
import { PanelElementInfo, PanelElementInfoCard } from './PanelElementInfoCard';

interface RuhrCircuitSimulatorProps {
  sim: SimulationState;
  onOperateControl: (controlId: string) => string | null;
  onSetRuhrMode: (mode: '2' | '0' | '1') => void;
  onSetFault: (key: keyof RuhrPanelFaults, active: boolean) => void;
  onSetEmkoTemp: (index: number, tempC: number | null) => void;
}

const FAULT_BUTTONS: {
  key: keyof RuhrPanelFaults;
  labelAr: string;
  tagEn: string;
  lampTag: string;
}[] = [
  { key: 'suctionPs', labelAr: 'فصل ضغط السحب', tagEn: '-S6 / -S9 (SP)', lampTag: '-H4' },
  { key: 'dischargePs', labelAr: 'فصل ضغط الطرد', tagEn: '-S7 / -S11 (DP)', lampTag: '-H5' },
  { key: 'mcc', labelAr: 'عطل قاطع MCC', tagEn: '-S8 -> -K10', lampTag: '-H13 / -H14' },
  { key: 'esd', labelAr: 'طوارئ ESD / E-Stop', tagEn: '-S5 / -S24 -> -K2/-K3', lampTag: '-H3' },
  { key: 'spareTrip', labelAr: 'قفل احتياط Spare', tagEn: 'Spare Trip', lampTag: 'Spare R1' },
];

export const RuhrCircuitSimulator: React.FC<RuhrCircuitSimulatorProps> = ({
  sim,
  onOperateControl,
  onSetRuhrMode,
  onSetFault,
  onSetEmkoTemp,
}) => {
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [selectedInfo, setSelectedInfo] = useState<PanelElementInfo | null>(null);
  const ruhr = sim.switchgear.ruhr;
  const roSupplied = isRuhrBaySupplied(sim);
  const ev = evaluateRuhrPanel(ruhr, sim.simTimeSec, roSupplied);

  const selectInfo = (id: string) => {
    const info = getRuhrCircuitElementInfo(id, sim);
    if (info) setSelectedInfo(info);
  };

  const handleOp = (id: string) => {
    const blocked = onOperateControl(id);
    setActionMsg(blocked ?? null);
  };

  const resetAllFaultsAndTemps = () => {
    (['suctionPs', 'dischargePs', 'mcc', 'esd', 'spareTrip'] as (keyof RuhrPanelFaults)[]).forEach(
      (k) => onSetFault(k, false),
    );
    RUHR_EMKO_CHANNELS.forEach((ch) => onSetEmkoTemp(ch.index, null));
    setActionMsg(null);
  };

  // Conductor colors for live SVG traces
  const cAc = ev.power220V ? '#f59e0b' : '#475569';
  const c24 = ev.power24V ? '#10b981' : '#475569';
  const cRun = ev.running ? '#34d399' : '#475569';
  const cReady = ev.ready ? '#22c55e' : '#475569';
  const cTrip = ev.anyTripCondition ? '#ef4444' : '#475569';
  const cWarn = ev.anyTempWarning ? '#facc15' : '#475569';
  const cMcc = ev.mccFault ? '#ef4444' : '#475569';
  const cBuzz = ev.buzzerSounding ? '#f43f5e' : '#475569';

  const modeAllowsStart = ruhr.modeSelector === '2';

  return (
    <div dir="rtl" className="space-y-3 text-xs">
      {/* Interactive Quick Controls + Live Circuit Feedback */}
      <div className="rounded-xl border border-stone-700 bg-stone-900/95 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className={`h-4 w-4 ${ev.power220V ? 'text-amber-400' : 'text-stone-500'}`} />
            <span className="font-bold text-stone-100">
              مخطط CADe SIMU التفاعلي لدائرة مضخة الروهر (RUHR PUMP)
            </span>
          </div>
          <div dir="ltr" className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            <span
              className={`rounded px-2 py-0.5 font-bold ${
                ev.power220V ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-stone-800 text-stone-400'
              }`}
            >
              380/220V: {ev.power220V ? 'ON' : 'OFF'}
            </span>
            <span
              className={`rounded px-2 py-0.5 font-bold ${
                ev.power24V ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-stone-800 text-stone-400'
              }`}
            >
              24VDC (-H1): {ev.power24V ? 'ON' : 'OFF'}
            </span>
            <span
              className={`rounded px-2 py-0.5 font-bold ${
                ev.ready ? 'bg-green-500/20 text-green-300 border border-green-500/40' : 'bg-stone-800 text-stone-400'
              }`}
            >
              READY (-H2): {ev.ready ? 'ON' : 'OFF'}
            </span>
            <span
              className={`rounded px-2 py-0.5 font-bold ${
                ev.running ? 'bg-emerald-600 text-white' : 'bg-stone-800 text-stone-400'
              }`}
            >
              -KM1/-M1: {ev.running ? 'RUN' : 'STOP'}
            </span>
          </div>
        </div>

        {/* Direct interactive strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleOp('ro_btn_on')}
            className={`min-h-[38px] rounded-lg px-2.5 py-1.5 font-bold cursor-pointer border ${
              roSupplied
                ? 'bg-emerald-950 text-emerald-200 border-emerald-600'
                : 'bg-amber-500 text-stone-950 border-amber-400 hover:bg-amber-400'
            }`}
          >
            {roSupplied ? 'تغذية قسم الروهر: موصولة' : 'توصيل تغذية قسم الروهر'}
          </button>

          <button
            type="button"
            onClick={() => handleOp('ruhr_green_selector')}
            className={`min-h-[38px] rounded-lg px-2.5 py-1.5 font-bold cursor-pointer border ${
              ruhr.greenSelectorOn
                ? 'bg-emerald-700 text-white border-emerald-400'
                : 'bg-stone-800 text-stone-200 border-stone-600 hover:bg-stone-700'
            }`}
          >
            السلكتر الأخضر 24V: {ruhr.greenSelectorOn ? 'ON' : 'OFF'}
          </button>

          <div dir="ltr" className="inline-flex rounded-lg border border-stone-700 bg-stone-950 p-0.5">
            {(['2', '0', '1'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  onSetRuhrMode(m);
                  setActionMsg(null);
                }}
                className={`min-h-[34px] rounded-md px-2 text-[11px] font-extrabold cursor-pointer ${
                  ruhr.modeSelector === m
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-300 hover:bg-stone-800'
                }`}
              >
                {m === '2' ? '2:REM' : m === '0' ? '0:OFF' : '1:LOC'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleOp('ruhr_btn_silent')}
            className={`min-h-[38px] flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-bold cursor-pointer border ${
              ev.buzzerSounding
                ? 'bg-rose-700 text-white border-rose-400 animate-pulse'
                : 'bg-stone-800 text-stone-200 border-stone-600 hover:bg-stone-700'
            }`}
          >
            {ev.buzzerSounding ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>Silent (-S17)</span>
          </button>

          <button
            type="button"
            onClick={() => handleOp('ruhr_btn_reset')}
            className="min-h-[38px] rounded-lg border border-emerald-700 bg-emerald-950/90 px-2.5 py-1.5 font-bold text-emerald-200 hover:bg-emerald-900 cursor-pointer"
          >
            Reset (-S4)
          </button>

          <button
            type="button"
            onClick={() => handleOp('ruhr_btn_start')}
            className="min-h-[38px] rounded-lg border border-emerald-500 bg-emerald-600 px-3 py-1.5 font-extrabold text-white hover:bg-emerald-500 cursor-pointer"
          >
            I START (-S3)
          </button>

          <button
            type="button"
            onClick={() => handleOp('ruhr_btn_stop')}
            className="min-h-[38px] rounded-lg border border-red-500 bg-red-700 px-3 py-1.5 font-extrabold text-white hover:bg-red-600 cursor-pointer"
          >
            O STOP (-S26)
          </button>

          <button
            type="button"
            onClick={() => handleOp('ruhr_btn_ltest')}
            className="min-h-[38px] rounded-lg border border-sky-700 bg-sky-950/90 px-2.5 py-1.5 font-bold text-sky-200 hover:bg-sky-900 cursor-pointer"
          >
            L.Test (-S1)
          </button>
        </div>

        {actionMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-red-500/70 bg-red-950/85 px-3 py-2 text-[11px] font-bold text-red-100">
            <ShieldAlert className="h-4 w-4 text-red-400 shrink-0" />
            <span>{actionMsg}</span>
          </div>
        )}
      </div>

      <PanelElementInfoCard info={selectedInfo} onClose={() => setSelectedInfo(null)} />

      {/* Live CADe SIMU Schematic SVG */}
      <div dir="ltr" className="rounded-xl border border-stone-700 bg-[#090d16] p-2.5 overflow-x-auto">
        <svg
          viewBox="0 0 1120 530"
          className="w-full min-w-[780px] h-auto select-none font-mono"
          aria-label="مخطط دائرة مضخة الروهر CADe SIMU"
        >
          {/* Legend Header inside SVG */}
          <rect x="10" y="10" width="1100" height="36" rx="8" fill="#111827" stroke="#334155" />
          <text x="24" y="33" fill="#e2e8f0" fontSize="13" fontWeight="bold">
            RUHR PUMP (NOOR STATION) · Live CADe SIMU Ladder &amp; Power Trace
          </text>
          <circle cx="670" cy="28" r="5" fill="#f59e0b" />
          <text x="682" y="32" fill="#fcd34d" fontSize="11">380/220VAC</text>
          <circle cx="775" cy="28" r="5" fill="#10b981" />
          <text x="787" y="32" fill="#6ee7b7" fontSize="11">24VDC Live</text>
          <circle cx="875" cy="28" r="5" fill="#facc15" />
          <text x="887" y="32" fill="#fde047" fontSize="11">H Alarm</text>
          <circle cx="965" cy="28" r="5" fill="#ef4444" />
          <text x="977" y="32" fill="#fca5a5" fontSize="11">HH / Trip</text>

          {/* SECTION 1: POWER BUS + V1 24VDC SUPPLY */}
          <rect x="10" y="58" width="250" height="460" rx="10" fill="#0f172a" stroke="#1e293b" />
          <text x="22" y="80" fill="#94a3b8" fontSize="11" fontWeight="bold">
            1. POWER &amp; 24VDC (-V1)
          </text>

          {/* Source L1 L2 L3 */}
          <text x="40" y="105" fill={cAc} fontSize="11" fontWeight="bold">L1  L2  L3  (380V RUHR)</text>
          <line x1="52" y1="112" x2="52" y2="210" stroke={cAc} strokeWidth="2.5" />
          <line x1="88" y1="112" x2="88" y2="210" stroke={cAc} strokeWidth="2.5" />
          <line x1="124" y1="112" x2="124" y2="210" stroke={cAc} strokeWidth="2.5" />

          {/* -Q6 3P Breaker */}
          <g className="cursor-pointer" onClick={() => selectInfo('q6')}>
            <rect x="34" y="140" width="108" height="36" rx="6" fill="#1e293b" stroke={cAc} strokeWidth="2" />
            <text x="88" y="162" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="bold">-Q6 (3P CB)</text>
          </g>

          {/* -KM1 Main Contactor */}
          <g className="cursor-pointer" onClick={() => selectInfo('km1')}>
            <rect
              x="34"
              y="210"
              width="108"
              height="44"
              rx="6"
              fill={ev.running ? '#064e3b' : '#1e293b'}
              stroke={ev.running ? '#34d399' : '#64748b'}
              strokeWidth="2"
            />
            <text x="88" y="230" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="bold">-KM1</text>
            <text x="88" y="246" textAnchor="middle" fill={ev.running ? '#6ee7b7' : '#94a3b8'} fontSize="10">
              {ev.running ? 'CLOSED' : 'OPEN'}
            </text>
          </g>

          {/* Lines to -M1 */}
          <line x1="52" y1="254" x2="52" y2="318" stroke={cRun} strokeWidth="2.5" />
          <line x1="88" y1="254" x2="88" y2="318" stroke={cRun} strokeWidth="2.5" />
          <line x1="124" y1="254" x2="124" y2="318" stroke={cRun} strokeWidth="2.5" />

          {/* -M1 Motor */}
          <g className="cursor-pointer" onClick={() => selectInfo('m1')}>
            <circle
              cx="88"
              cy="352"
              r="34"
              fill={ev.running ? '#065f46' : '#1e293b'}
              stroke={cRun}
              strokeWidth="2.5"
            />
            <text x="88" y="349" textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="bold">M 3~</text>
            <text x="88" y="366" textAnchor="middle" fill={ev.running ? '#a7f3d0' : '#94a3b8'} fontSize="10">-M1 (ROHR)</text>
          </g>
          <text x="88" y="405" textAnchor="middle" fill="#cbd5e1" fontSize="10">
            {ev.running ? `I=${ruhr.currentA[0].toFixed(1)}A · 28 m³/h` : '0.0 A · IDLE'}
          </text>

          {/* 220V tap -> -V1 -> 24VDC */}
          <line x1="124" y1="128" x2="196" y2="128" stroke={cAc} strokeWidth="2" />
          <line x1="196" y1="128" x2="196" y2="164" stroke={cAc} strokeWidth="2" />
          <circle cx="196" cy="144" r="7" fill={ev.power220V ? '#3b82f6' : '#1e293b'} stroke="#93c5fd" strokeWidth="1.5" />
          <text x="210" y="148" fill="#93c5fd" fontSize="10">220V</text>

          <g className="cursor-pointer" onClick={() => selectInfo('v1')}>
            <rect x="158" y="164" width="84" height="46" rx="6" fill="#1e293b" stroke={cAc} strokeWidth="2" />
            <text x="200" y="185" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="bold">-V1 PSU</text>
            <text x="200" y="200" textAnchor="middle" fill="#cbd5e1" fontSize="9">220VAC-&gt;24VDC</text>
          </g>

          <line x1="200" y1="210" x2="200" y2="248" stroke={ev.power220V ? '#10b981' : '#475569'} strokeWidth="2" />

          {/* Green Selector Switch (clickable!) */}
          <g className="cursor-pointer" onClick={() => { selectInfo('green_sel'); handleOp('ruhr_green_selector'); }}>
            <rect
              x="156"
              y="248"
              width="88"
              height="38"
              rx="6"
              fill={ruhr.greenSelectorOn ? '#064e3b' : '#1e293b'}
              stroke={c24}
              strokeWidth="2"
            />
            <text x="200" y="266" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">
              Green Sel
            </text>
            <text x="200" y="279" textAnchor="middle" fill={ruhr.greenSelectorOn ? '#6ee7b7' : '#94a3b8'} fontSize="9">
              {ruhr.greenSelectorOn ? 'CLOSED (24V)' : 'OPEN'}
            </text>
          </g>

          {/* -Q1..-Q5 Control MCBs */}
          <g className="cursor-pointer" onClick={() => selectInfo('mcb_ctrl')}>
            <rect x="156" y="302" width="88" height="32" rx="5" fill="#1e293b" stroke={c24} strokeWidth="1.5" />
            <text x="200" y="322" textAnchor="middle" fill="#e2e8f0" fontSize="10">-Q1..-Q5 MCBs</text>
          </g>

          {/* -H1 24V Lamp */}
          <g className="cursor-pointer" onClick={() => selectInfo('h1')}>
            <circle cx="176" cy="364" r="10" fill={ev.power24V ? '#22c55e' : '#1e293b'} stroke="#86efac" strokeWidth="1.5" />
            <text x="193" y="368" fill="#cbd5e1" fontSize="11">-H1 (24V)</text>
          </g>

          {/* Feed horizontal 24VDC bus across Sections 2 & 3 */}
          <line x1="200" y1="286" x2="200" y2="302" stroke={c24} strokeWidth="2.5" />
          <line x1="244" y1="100" x2="1095" y2="100" stroke={c24} strokeWidth="3" />
          <line x1="244" y1="318" x2="270" y2="318" stroke={c24} strokeWidth="2" />
          <line x1="270" y1="100" x2="270" y2="318" stroke={c24} strokeWidth="2.5" />
          <text x="282" y="93" fill={c24} fontSize="10" fontWeight="bold">+24VDC CONTROL BUS</text>

          {/* SECTION 2: START / STOP / MODE / RESET */}
          <rect x="280" y="112" width="320" height="406" rx="10" fill="#0f172a" stroke="#1e293b" />
          <text x="292" y="134" fill="#94a3b8" fontSize="11" fontWeight="bold">
            2. START / STOP / RESET &amp; MODE (2-0-1)
          </text>

          {/* Rung A: -S1 Lamp Test */}
          <line x1="305" y1="100" x2="305" y2="152" stroke={c24} strokeWidth="2" />
          <g className="cursor-pointer" onClick={() => handleOp('ruhr_btn_ltest')}>
            <rect
              x="290"
              y="152"
              width="86"
              height="34"
              rx="6"
              fill={ev.lampTestActive ? '#0284c7' : '#1e293b'}
              stroke={ev.lampTestActive ? '#7dd3fc' : c24}
              strokeWidth="1.5"
            />
            <text x="333" y="173" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">
              -S1 L.Test
            </text>
          </g>
          <line x1="376" y1="169" x2="430" y2="169" stroke={ev.lampTestActive ? '#38bdf8' : '#475569'} strokeWidth="2" />
          <text x="436" y="173" fill={ev.lampTestActive ? '#7dd3fc' : '#94a3b8'} fontSize="10">
            All Lamps Bus
          </text>

          {/* Rung B: -S5 / -S24 Emergency & ESD -> -K2 / -K3 -> -H3 */}
          <line x1="305" y1="186" x2="305" y2="210" stroke={c24} strokeWidth="2" />
          <g className="cursor-pointer" onClick={() => { selectInfo('k2_esd'); onSetFault('esd', !ruhr.faults.esd); }}>
            <rect
              x="290"
              y="210"
              width="124"
              height="34"
              rx="6"
              fill={ev.esdTripped ? '#7f1d1d' : '#1e293b'}
              stroke={ev.esdTripped ? '#ef4444' : c24}
              strokeWidth="1.5"
            />
            <text x="352" y="231" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">
              -S5 / -S24 ESD1&amp;2
            </text>
          </g>
          <line x1="414" y1="227" x2="452" y2="227" stroke={ev.esdTripped ? '#ef4444' : c24} strokeWidth="2" />
          <rect x="452" y="210" width="68" height="34" rx="6" fill="#1e293b" stroke={ev.esdTripped ? '#ef4444' : '#64748b'} />
          <text x="486" y="231" textAnchor="middle" fill="#e2e8f0" fontSize="10">-K2 / -K3</text>
          <circle cx="556" cy="227" r="11" fill={ev.esdTripped ? '#ef4444' : '#1e293b'} stroke="#fca5a5" strokeWidth="1.5" />
          <text x="556" y="248" textAnchor="middle" fill="#fca5a5" fontSize="9">-H3 E.S.</text>

          {/* Rung C: -S4 Reset -> -K4 / -K5 -> -H2 Ready */}
          <line x1="305" y1="244" x2="305" y2="280" stroke={c24} strokeWidth="2" />
          <g className="cursor-pointer" onClick={() => { selectInfo('k4_reset'); handleOp('ruhr_btn_reset'); }}>
            <rect
              x="290"
              y="280"
              width="94"
              height="34"
              rx="6"
              fill={ev.ready ? '#14532d' : '#1e293b'}
              stroke={cReady}
              strokeWidth="1.5"
            />
            <text x="337" y="301" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">
              -S4 Reset
            </text>
          </g>
          <line x1="384" y1="297" x2="452" y2="297" stroke={cReady} strokeWidth="2" />
          <rect x="452" y="280" width="68" height="34" rx="6" fill={ev.ready ? '#14532d' : '#1e293b'} stroke={cReady} />
          <text x="486" y="301" textAnchor="middle" fill="#e2e8f0" fontSize="10">-K4 / -K5</text>
          <circle cx="556" cy="297" r="11" fill={ev.ready ? '#22c55e' : '#1e293b'} stroke="#86efac" strokeWidth="1.5" />
          <text x="556" y="318" textAnchor="middle" fill="#86efac" fontSize="9">-H2 Ready</text>

          {/* Rung D: Stop -S26 -> Mode Selector (2-0-1) -> Start -S3 // -K1 -> -KM1 Coil */}
          <line x1="305" y1="314" x2="305" y2="358" stroke={cReady} strokeWidth="2" />
          <g className="cursor-pointer" onClick={() => handleOp('ruhr_btn_stop')}>
            <rect x="290" y="358" width="76" height="34" rx="6" fill="#7f1d1d" stroke="#f87171" strokeWidth="1.5" />
            <text x="328" y="379" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">-S26 O</text>
          </g>
          <line x1="366" y1="375" x2="388" y2="375" stroke={cReady} strokeWidth="2" />

          {/* Mode Selector Box */}
          <g
            className="cursor-pointer"
            onClick={() => {
              const order: ('2' | '0' | '1')[] = ['2', '0', '1'];
              const nextM = order[(order.indexOf(ruhr.modeSelector) + 1) % order.length];
              onSetRuhrMode(nextM);
            }}
          >
            <rect
              x="388"
              y="354"
              width="78"
              height="42"
              rx="6"
              fill={modeAllowsStart ? '#064e3b' : '#451a03'}
              stroke={modeAllowsStart ? '#34d399' : '#f59e0b'}
              strokeWidth="1.5"
            />
            <text x="427" y="372" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">
              Mode: {ruhr.modeSelector}
            </text>
            <text x="427" y="386" textAnchor="middle" fill="#fcd34d" fontSize="9">
              {ruhr.modeSelector === '2' ? 'REMOTE' : ruhr.modeSelector === '0' ? 'OFF' : 'LOCAL'}
            </text>
          </g>
          <line x1="466" y1="375" x2="486" y2="375" stroke={modeAllowsStart && ev.ready ? '#34d399' : '#475569'} strokeWidth="2" />

          {/* -S3 Start Pushbutton */}
          <g className="cursor-pointer" onClick={() => { selectInfo('s3_start'); handleOp('ruhr_btn_start'); }}>
            <rect
              x="486"
              y="354"
              width="74"
              height="42"
              rx="6"
              fill={ev.running ? '#059669' : '#1e293b'}
              stroke={ev.running ? '#6ee7b7' : '#34d399'}
              strokeWidth="2"
            />
            <text x="523" y="373" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">-S3 I</text>
            <text x="523" y="387" textAnchor="middle" fill="#d1fae5" fontSize="9">START</text>
          </g>

          {/* -K1 seal-in + -KM1 output coil */}
          <line x1="523" y1="396" x2="523" y2="434" stroke={cRun} strokeWidth="2" />
          <rect
            x="448"
            y="434"
            width="136"
            height="42"
            rx="8"
            fill={ev.running ? '#065f46' : '#1e293b'}
            stroke={cRun}
            strokeWidth="2"
          />
          <text x="516" y="453" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="bold">
            Coil -K1 / -KM1
          </text>
          <text x="516" y="468" textAnchor="middle" fill={ev.running ? '#6ee7b7' : '#94a3b8'} fontSize="9">
            {ev.running ? 'ENERGIZED (RUN)' : 'DE-ENERGIZED'}
          </text>

          {/* Note on Remote-only rule */}
          <text x="440" y="502" textAnchor="middle" fill="#94a3b8" fontSize="9.5">
            * -S3 (I) operates pump ONLY in Mode 2 (Remote) when Ready (-H2) is ON
          </text>

          {/* SECTION 3: PROTECTION, EMKO TE1..TE7, MCC, SILENCE/BUZZER */}
          <rect x="614" y="112" width="494" height="406" rx="10" fill="#0f172a" stroke="#1e293b" />
          <text x="626" y="134" fill="#94a3b8" fontSize="11" fontWeight="bold">
            3. PRESSURE SWITCHES · EMKO TE1..TE7 · MCC (-S8) · BUZZER (-H15)
          </text>

          {/* Pressure Switches Row */}
          <line x1="640" y1="100" x2="640" y2="165" stroke={c24} strokeWidth="2" />
          <g className="cursor-pointer" onClick={() => onSetFault('suctionPs', !ruhr.faults.suctionPs)}>
            <rect
              x="626"
              y="150"
              width="140"
              height="40"
              rx="6"
              fill={ev.suctionPsTripped ? '#7f1d1d' : '#1e293b'}
              stroke={ev.suctionPsTripped ? '#ef4444' : c24}
              strokeWidth="1.5"
            />
            <text x="696" y="168" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">
              -S6/-S9 SP Sensor
            </text>
            <text x="696" y="182" textAnchor="middle" fill="#fca5a5" fontSize="9">
              -&gt; -H4 Suc. P.S.
            </text>
          </g>

          <g className="cursor-pointer" onClick={() => onSetFault('dischargePs', !ruhr.faults.dischargePs)}>
            <rect
              x="782"
              y="150"
              width="146"
              height="40"
              rx="6"
              fill={ev.dischargePsTripped ? '#7f1d1d' : '#1e293b'}
              stroke={ev.dischargePsTripped ? '#ef4444' : c24}
              strokeWidth="1.5"
            />
            <text x="855" y="168" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">
              -S7/-S11 DP Sensor
            </text>
            <text x="855" y="182" textAnchor="middle" fill="#fca5a5" fontSize="9">
              -&gt; -H5 Dis. P.S.
            </text>
          </g>

          {/* Silence & Flashing Buzzer -H15 */}
          <g className="cursor-pointer" onClick={() => handleOp('ruhr_btn_silent')}>
            <rect
              x="944"
              y="150"
              width="148"
              height="40"
              rx="6"
              fill={ev.buzzerSounding ? '#881337' : '#1e293b'}
              stroke={cBuzz}
              strokeWidth="1.8"
            />
            <text x="1018" y="168" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">
              -S17 Silent -&gt; -K11/-K12
            </text>
            <text x="1018" y="182" textAnchor="middle" fill={ev.buzzerSounding ? '#fda4af' : '#cbd5e1'} fontSize="9">
              -H15 Buzzer: {ev.buzzerSounding ? 'SOUNDING' : 'QUIET'}
            </text>
          </g>

          {/* EMKO TE1..TE7 HH Trip Bank */}
          <rect
            x="626"
            y="206"
            width="466"
            height="86"
            rx="8"
            fill="#111827"
            stroke={ev.anyTempTrip ? '#ef4444' : '#334155'}
            strokeWidth="1.5"
          />
          <text x="638" y="225" fill="#fca5a5" fontSize="10.5" fontWeight="bold">
            EMKO HH Trip Chain: -K7 (Pump) · -K8 (Motor) · -K9 (Winding) -&gt; Red Lamps (-H6..-H12)
          </text>
          <text x="638" y="242" fill="#cbd5e1" fontSize="9.5">
            TE1:-H6(HH) | TE2:-H8(HH) | TE3:-H7(HH) | TE4:-H9(HH) | TE5:-H10(HH) | TE6:-H11(HH) | TE7:-H12(HH)
          </text>
          {RUHR_EMKO_CHANNELS.map((ch, idx) => {
            const tripped = ev.teHighHighTrips[idx];
            const bx = 638 + idx * 64;
            return (
              <g key={ch.tag}>
                <rect
                  x={bx}
                  y={252}
                  width="56"
                  height="28"
                  rx="5"
                  fill={tripped ? '#dc2626' : '#1e293b'}
                  stroke={tripped ? '#fecaca' : '#475569'}
                />
                <text x={bx + 28} y={270} textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">
                  {ch.tag} HH
                </text>
              </g>
            );
          })}

          {/* EMKO TE1..TE7 H Warning Bank + -K16 ALARM */}
          <rect
            x="626"
            y="304"
            width="466"
            height="92"
            rx="8"
            fill="#111827"
            stroke={cWarn}
            strokeWidth="1.5"
          />
          <text x="638" y="323" fill="#fde047" fontSize="10.5" fontWeight="bold">
            EMKO H Warning Chain: -K13/-K14/-K15 -&gt; -K16 ALARM -&gt; Yellow Lamps (-H16..-H22)
          </text>
          <text x="638" y="340" fill="#cbd5e1" fontSize="9.5">
            TE1:-H16(H) | TE2:-H19(H) | TE3:-H17(H) | TE4:-H18(H) | TE5:-H20(H) | TE6:-H21(H) | TE7:-H22(H)
          </text>
          {RUHR_EMKO_CHANNELS.map((ch, idx) => {
            const warn = ev.teHighWarnings[idx];
            const bx = 638 + idx * 64;
            return (
              <g key={`${ch.tag}_h`}>
                <rect
                  x={bx}
                  y={352}
                  width="56"
                  height="28"
                  rx="5"
                  fill={warn ? '#ca8a04' : '#1e293b'}
                  stroke={warn ? '#fef08a' : '#475569'}
                />
                <text x={bx + 28} y={370} textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">
                  {ch.tag} H
                </text>
              </g>
            );
          })}

          {/* MCC Fault (-S8 -> -K10 -> -H13 & -H14 unlabeled in CADe SIMU) */}
          <g className="cursor-pointer" onClick={() => onSetFault('mcc', !ruhr.faults.mcc)}>
            <rect
              x="626"
              y="408"
              width="466"
              height="94"
              rx="8"
              fill={ev.mccFault ? '#450a0a' : '#111827'}
              stroke={cMcc}
              strokeWidth="1.5"
            />
            <text x="638" y="429" fill="#fca5a5" fontSize="10.5" fontWeight="bold">
              MCC CB Fault Branch: -S8 (CB FROM MCC) -&gt; Relay -K10
            </text>
            <rect x="638" y="442" width="110" height="42" rx="6" fill="#1e293b" stroke={cMcc} />
            <text x="693" y="467" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="bold">-S8 -&gt; -K10</text>

            <line x1="748" y1="463" x2="795" y2="463" stroke={cMcc} strokeWidth="2" />
            <circle cx="812" cy="451" r="10" fill={ev.mccFault ? '#ef4444' : '#1e293b'} stroke="#fca5a5" />
            <text x="828" y="455" fill="#f8fafc" fontSize="10">-H13 (MCC Fault)</text>

            <circle cx="812" cy="479" r="10" fill={ev.mccFault ? '#ef4444' : '#1e293b'} stroke="#94a3b8" />
            <text x="828" y="483" fill="#cbd5e1" fontSize="10">
              -H14 (غير معنونة في CADe SIMU / Unlabeled)
            </text>
          </g>
        </svg>
      </div>

      {/* Fault Injection & EMKO Temperature Test Panel */}
      <div className="rounded-xl border border-stone-700 bg-stone-900/95 p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            <span className="font-bold text-stone-100">
              اختبار الأعطال والحماية التفاعلي (Fault &amp; EMKO Test)
            </span>
          </div>
          <button
            type="button"
            onClick={resetAllFaultsAndTemps}
            className="min-h-[36px] flex items-center gap-1.5 rounded-lg border border-stone-600 bg-stone-800 px-3 py-1 text-xs font-bold text-stone-200 hover:bg-stone-700 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>إلغاء جميع الأعطال والاختبارات</span>
          </button>
        </div>

        {/* Digital Trip Faults */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {FAULT_BUTTONS.map((fb) => {
            const active = ruhr.faults[fb.key];
            return (
              <button
                key={fb.key}
                type="button"
                onClick={() => onSetFault(fb.key, !active)}
                className={`min-h-[52px] flex flex-col items-start justify-between rounded-xl border p-2 text-right cursor-pointer transition-colors ${
                  active
                    ? 'border-red-500 bg-red-950/90 text-red-100'
                    : 'border-stone-700 bg-stone-950/75 text-stone-200 hover:border-amber-500/60'
                }`}
              >
                <span className="font-bold text-xs flex items-center justify-between w-full">
                  <span>{fb.labelAr}</span>
                  <Power className={`h-3.5 w-3.5 ${active ? 'text-red-400' : 'text-stone-500'}`} />
                </span>
                <span dir="ltr" className="text-[10px] font-mono text-stone-400">
                  {fb.tagEn} · {fb.lampTag}
                </span>
              </button>
            );
          })}
        </div>

        {/* Per-channel EMKO TE1..TE7 Temp Override Strip */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-300">
            <Thermometer className="h-3.5 w-3.5" />
            <span>اختبار حساسيات الحرارة EMKO (TE1..TE7) — تحذير (H) وفصل (HH):</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {RUHR_EMKO_CHANNELS.map((ch) => {
              const overrideVal = ruhr.emkoTempOverrides[ch.index];
              const liveVal = overrideVal ?? ruhr.emkoTemps[ch.index] ?? ch.ambientC;
              const isHH = liveVal >= ch.highHighC;
              const isH = !isHH && liveVal >= ch.highC;
              return (
                <div
                  key={ch.tag}
                  className={`rounded-xl border p-2 space-y-1.5 ${
                    isHH
                      ? 'border-red-500/80 bg-red-950/45'
                      : isH
                        ? 'border-amber-500/80 bg-amber-950/35'
                        : 'border-stone-800 bg-stone-950/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-stone-100 text-[11px]">{ch.tag} · {ch.titleAr}</span>
                    <span dir="ltr" className="font-mono font-bold text-sky-300 text-[11px]">
                      {liveVal.toFixed(0)}°C
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() => onSetEmkoTemp(ch.index, null)}
                      className={`min-h-[32px] rounded-md text-[10px] font-bold cursor-pointer ${
                        overrideVal === null
                          ? 'bg-sky-600 text-white'
                          : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                      }`}
                    >
                      تلقائي
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetEmkoTemp(ch.index, ch.highC + 2)}
                      className={`min-h-[32px] rounded-md text-[10px] font-bold cursor-pointer ${
                        isH
                          ? 'bg-amber-500 text-stone-950'
                          : 'bg-stone-800 text-amber-300 hover:bg-stone-700'
                      }`}
                    >
                      H ({ch.highC}°C)
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetEmkoTemp(ch.index, ch.highHighC + 2)}
                      className={`min-h-[32px] rounded-md text-[10px] font-bold cursor-pointer flex items-center justify-center gap-0.5 ${
                        isHH
                          ? 'bg-red-600 text-white'
                          : 'bg-stone-800 text-red-300 hover:bg-stone-700'
                      }`}
                    >
                      <Flame className="h-3 w-3" />
                      <span>HH ({ch.highHighC}°C)</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
