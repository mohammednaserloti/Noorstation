import React from 'react';
import { CalibrationFaultId } from '../data/calibrationModules';

interface CalibrationCutawaySVGProps {
  kind: 'wet_cal' | 'fisher_2503' | 'fisher_4150k' | 'fisher_3582' | 'masoneilan_12813';
  inputPct: number;
  outputValue: number;
  outputAirPsi?: number;
  unit: 'psi' | '%';
  bellowsDeflect: number;
  beamTiltDeg: number;
  flapperGap: number;
  stemPct: number;
  supplyPsi: number;
  fault: CalibrationFaultId;
}

export const CalibrationCutawaySVG: React.FC<CalibrationCutawaySVGProps> = ({
  kind,
  inputPct,
  outputValue,
  outputAirPsi,
  unit,
  bellowsDeflect,
  beamTiltDeg,
  flapperGap,
  stemPct,
  supplyPsi,
  fault,
}) => {
  const inputPsi = 3 + (inputPct / 100) * 12;

  if (kind === 'fisher_3582') {
    const noAir = fault === 'no_supply_air' || supplyPsi < 5;
    const resolvedOutAirPsi =
      typeof outputAirPsi === 'number' ? outputAirPsi : noAir ? 0 : 3 + (outputValue / 100) * 12;
    const faultMsg =
      fault === 'plugged_nozzle'
        ? 'انسداد الفوهة (PLUGGED NOZZLE)'
        : fault === 'bellows_leak'
          ? 'تسريب المنفاخ (BELLOWS LEAK)'
          : fault === 'feedback_disconnected'
            ? 'انفصال ذراع التغذية العكسية'
            : noAir
              ? 'انقطاع هواء التغذية (0 psi)'
              : null;

    return (
      <div className="rounded-xl border border-stone-700/80 bg-stone-950 p-2.5 space-y-2">
        <div className="relative overflow-hidden rounded-lg border border-stone-800 bg-white">
          <img
            src="./assets/aistudio/Fisher_3582_d0731e6b.jpg"
            alt="آلية متموضع الصمام Fisher 3582 Positioner"
            className="w-full h-44 object-contain bg-white"
          />
          <div className="absolute top-1.5 right-1.5 rounded-md bg-stone-950/85 px-2 py-0.5 text-[10px] font-bold text-amber-300 font-mono-num">
            FISHER 3582
          </div>
          {faultMsg && (
            <div className="absolute bottom-1.5 inset-x-1.5 rounded-md bg-red-950/92 border border-red-500 px-2 py-1 text-center text-[10px] font-bold text-red-200">
              {faultMsg}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-center font-mono-num text-[11px]">
          <div className="rounded-lg border border-stone-800 bg-stone-900/90 px-2 py-1.5">
            <div className="text-[10px] text-stone-400">SUPPLY</div>
            <div className={`font-bold ${noAir ? 'text-red-400' : 'text-sky-300'}`}>
              {noAir ? '0' : supplyPsi} psi
            </div>
          </div>
          <div className="rounded-lg border border-stone-800 bg-stone-900/90 px-2 py-1.5">
            <div className="text-[10px] text-stone-400">INPUT</div>
            <div className="font-bold text-amber-300">{inputPsi.toFixed(1)} psi</div>
          </div>
          <div className="rounded-lg border border-stone-800 bg-stone-900/90 px-2 py-1.5">
            <div className="text-[10px] text-stone-400">خرج الهواء</div>
            <div className="font-bold text-cyan-300">{resolvedOutAirPsi.toFixed(1)} psi</div>
          </div>
          <div className="rounded-lg border border-stone-800 bg-stone-900/90 px-2 py-1.5">
            <div className="text-[10px] text-stone-400">فتحة الصمام</div>
            <div className="font-bold text-emerald-300">
              {outputValue.toFixed(0)}
              {unit}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'wet_cal' || kind === 'fisher_2503') {
    const liqH = Math.max(4, (inputPct / 100) * 96);
    const liqY = 152 - liqH;
    const dispY = 136 - (inputPct / 100) * 40;
    const noAir = fault === 'no_supply_air' || supplyPsi < 5;
    const plugged = fault === 'plugged_nozzle';
    const headTitle = kind === 'fisher_2503' ? 'Fisher 2500 / 2503' : 'Fisher 2502 Head';

    return (
      <div className="rounded-xl border border-stone-700/80 bg-stone-950 p-2.5">
        <svg
          viewBox="0 0 380 190"
          className="w-full h-44 block"
          role="img"
          aria-label="مقطع متحرك لمعايرة المستوى بالگاز"
        >
          {/* Gasoil Calibration Chamber */}
          <rect x="35" y="42" width="76" height="114" rx="8" fill="#1c1917" stroke="#64748b" strokeWidth="2.5" />
          <rect x="38" y={liqY} width="70" height={liqH} rx="3" fill="#b45309" opacity="0.82" />
          <text x="42" y="34" fill="#fbbf24" fontSize="9" fontWeight="bold">
            Float (Gasoil)
          </text>
          <text x="44" y="170" fill="#cbd5e1" fontSize="9">
            Level: {inputPct.toFixed(0)}%
          </text>

          {/* Displacer + Torque Arm */}
          <rect x="57" y={dispY - 38} width="26" height="46" rx="4" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
          <line x1="70" y1={dispY - 38} x2="70" y2="54" stroke="#e2e8f0" strokeWidth="2" />
          <line x1="70" y1="54" x2="175" y2={58 - beamTiltDeg} stroke="#fbbf24" strokeWidth="3" />

          {/* Fisher 2502 / 2503 Case */}
          <rect x="160" y="25" width="120" height="125" rx="8" fill="#1e293b" stroke="#475569" strokeWidth="2" />
          <text x="170" y="42" fill="#e2e8f0" fontSize="8.8" fontWeight="bold">
            {headTitle}
          </text>

          {/* Flapper & Nozzle */}
          <rect x="195" y="54" width="6" height="30" fill="#e2e8f0" transform={`rotate(${beamTiltDeg}, 195, 54)`} />
          <line x1="205" y1="74" x2="232" y2="74" stroke={plugged ? '#ef4444' : '#38bdf8'} strokeWidth="4" />
          <text x="175" y="100" fill="#93c5fd" fontSize="8">
            Flapper / Nozzle
          </text>

          {/* Relay & Supply 20 psi */}
          <rect x="220" y="106" width="48" height="34" rx="5" fill="#0f172a" stroke={noAir ? '#ef4444' : '#38bdf8'} strokeWidth="1.8" />
          <text x="226" y="122" fill="#e2e8f0" fontSize="8">
            Relay
          </text>
          <text x="224" y="134" fill={noAir ? '#f87171' : '#38bdf8'} fontSize="7.5">
            {noAir ? '0 psi' : `${supplyPsi} psi`}
          </text>

          {/* Live Output Gauge */}
          <line x1="268" y1="122" x2="310" y2="122" stroke="#fde047" strokeWidth="3" />
          <circle cx="332" cy="114" r="32" fill="#0f172a" stroke="#fbbf24" strokeWidth="2.5" />
          <text x="332" y="104" textAnchor="middle" fill="#94a3b8" fontSize="8">
            OUT (3–15)
          </text>
          <text x="332" y="122" textAnchor="middle" fill="#fde047" fontSize="13" fontWeight="bold">
            {outputValue.toFixed(1)}
          </text>
          <text x="332" y="134" textAnchor="middle" fill="#cbd5e1" fontSize="8">
            psi
          </text>
        </svg>
      </div>
    );
  }

  if (kind === 'fisher_4150k') {
    const noAir = fault === 'no_supply_air' || supplyPsi < 5;
    const appliedPsi = Math.round((inputPct / 100) * 1000);
    const bourdonExpand = (inputPct / 100) * 10;

    return (
      <div className="rounded-xl border border-stone-700/80 bg-stone-950 p-2.5">
        <svg
          viewBox="0 0 380 190"
          className="w-full h-44 block"
          role="img"
          aria-label="مقطع متحرك لمسيطر الضغط Fisher 4160 / 4150K"
        >
          {/* 0-1000 psi Dry Pressure Source */}
          <rect x="12" y="96" width="76" height="52" rx="6" fill="#1e293b" stroke="#38bdf8" strokeWidth="2" />
          <text x="19" y="116" fill="#38bdf8" fontSize="8.5" fontWeight="bold">
            0–1000 psi
          </text>
          <text x="19" y="130" fill="#cbd5e1" fontSize="8">
            Air Source
          </text>
          <text x="19" y="142" fill="#fde047" fontSize="8.5" fontWeight="bold">
            {appliedPsi} psi
          </text>
          <line x1="88" y1="120" x2="128" y2="120" stroke="#34d399" strokeWidth="3" />

          {/* 4160 / 4150K Case */}
          <rect x="115" y="22" width="165" height="145" rx="10" fill="#1c1917" stroke="#57534e" strokeWidth="2" />
          <text x="125" y="38" fill="#fbbf24" fontSize="9.2" fontWeight="bold">
            FISHER 4160 / 4150K
          </text>

          {/* C-Bourdon Tube */}
          <path
            d={`M 132,120 A 30,30 0 1 1 ${164 + bourdonExpand},88`}
            fill="none"
            stroke="#34d399"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <text x="126" y="72" fill="#34d399" fontSize="8">
            Bourdon Tube
          </text>

          {/* Beam + Flapper + Nozzle */}
          <line
            x1={164 + bourdonExpand}
            y1="88"
            x2="225"
            y2={88 + beamTiltDeg * 1.2}
            stroke="#e2e8f0"
            strokeWidth="3"
          />
          <line x1="227" y1="90" x2="256" y2="90" stroke="#38bdf8" strokeWidth="4" />
          <text x="210" y="64" fill="#93c5fd" fontSize="8">
            Flapper / Nozzle
          </text>

          {/* Relay */}
          <rect x="215" y="114" width="52" height="36" rx="5" fill="#0f172a" stroke={noAir ? '#ef4444' : '#38bdf8'} strokeWidth="1.8" />
          <text x="223" y="130" fill="#e2e8f0" fontSize="8">
            Relay
          </text>
          <text x="221" y="142" fill={noAir ? '#f87171' : '#38bdf8'} fontSize="7.5">
            {noAir ? '0 psi' : `${supplyPsi} psi`}
          </text>

          {/* Output Gauge -> Open Loop */}
          <line x1="267" y1="132" x2="310" y2="132" stroke="#fde047" strokeWidth="3" />
          <circle cx="334" cy="116" r="32" fill="#0f172a" stroke="#fbbf24" strokeWidth="2.5" />
          <text x="334" y="104" textAnchor="middle" fill="#94a3b8" fontSize="8">
            OUT (8–10)
          </text>
          <text x="334" y="122" textAnchor="middle" fill="#fde047" fontSize="13" fontWeight="bold">
            {outputValue.toFixed(1)}
          </text>
          <text x="334" y="134" textAnchor="middle" fill="#cbd5e1" fontSize="8">
            psi
          </text>
          <text x="334" y="164" textAnchor="middle" fill="#38bdf8" fontSize="8">
            Open Loop
          </text>
        </svg>
      </div>
    );
  }

  // masoneilan_12813
  const sepLiqH = Math.max(6, (inputPct / 100) * 66);
  const noAir = fault === 'no_supply_air' || supplyPsi < 5;
  return (
    <div className="rounded-xl border border-stone-700/80 bg-stone-950 p-2.5">
      <svg
        viewBox="0 0 380 185"
        className="w-full h-44 block"
        role="img"
        aria-label="مقطع متحرك لمسيطر Masoneilan 12813 على Sep 3"
      >
        {/* Sep 3 Section */}
        <rect x="16" y="42" width="110" height="84" rx="28" fill="#1e293b" stroke="#94a3b8" strokeWidth="2.5" />
        <rect x="24" y={120 - sepLiqH} width="94" height={sepLiqH} rx="8" fill="#92400e" opacity="0.85" />
        <text x="48" y="34" fill="#e2e8f0" fontSize="9.5" fontWeight="bold">
          Sep 3 (5m)
        </text>
        <text x="42" y="144" fill="#fbbf24" fontSize="8.5">
          Level: {inputPct.toFixed(0)}%
        </text>

        {/* Torque Tube -> Masoneilan 12813 Direct */}
        <line x1="126" y1="84" x2="155" y2="84" stroke="#fbbf24" strokeWidth="4" />
        <rect x="155" y="44" width="95" height="80" rx="8" fill="#1c1917" stroke="#fbbf24" strokeWidth="2" />
        <text x="164" y="64" fill="#fbbf24" fontSize="8.5" fontWeight="bold">
          Masoneilan 12813
        </text>
        <text x="168" y="82" fill="#34d399" fontSize="8.5">
          Action: DIRECT
        </text>
        <text x="168" y="102" fill={noAir ? '#f87171' : '#38bdf8'} fontSize="8">
          Sup: {noAir ? '0' : supplyPsi} psi
        </text>
        <text x="168" y="116" fill="#fde047" fontSize="9" fontWeight="bold">
          Out: {outputValue.toFixed(1)} psi
        </text>

        {/* Pump Fuel Gas ATO Valve */}
        <line x1="250" y1="84" x2="292" y2="84" stroke="#fde047" strokeWidth="3" />
        <rect x="292" y="48" width="74" height="74" rx="8" fill="#1e293b" stroke="#4ade80" strokeWidth="2" />
        <text x="300" y="68" fill="#dcfce7" fontSize="8.5" fontWeight="bold">
          Pump Gas ATO
        </text>
        <rect x="305" y="82" width="48" height="10" rx="3" fill="#0f172a" />
        <rect x="305" y="82" width={Math.max(2, (stemPct / 100) * 48)} height="10" rx="3" fill="#4ade80" />
        <text x="302" y="110" fill="#34d399" fontSize="9" fontWeight="bold">
          فتح: {stemPct.toFixed(0)}%
        </text>
      </svg>
    </div>
  );
};
