import React from 'react';
import { CalibrationFaultId } from '../data/calibrationModules';

interface CalibrationCutawaySVGProps {
  kind: 'wet_cal' | 'fisher_4150k' | 'fisher_3582' | 'masoneilan_12813';
  inputPct: number;
  outputValue: number;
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
    const bellowsWidth = 30 + bellowsDeflect * 22;
    const flapperOffset = 3 + flapperGap * 14;
    const camRot = -25 + (stemPct / 100) * 50;
    const stemYOffset = 22 - (stemPct / 100) * 24;
    const disconnected = fault === 'feedback_disconnected';
    const plugged = fault === 'plugged_nozzle';
    const leaking = fault === 'bellows_leak';
    const noAir = fault === 'no_supply_air' || supplyPsi < 5;

    return (
      <div className="rounded-xl border border-stone-700/80 bg-stone-950 p-2.5">
        <svg
          viewBox="0 0 380 210"
          className="w-full h-48 block"
          role="img"
          aria-label="مقطع متحرك لمتموضع الصمام Fisher 3582"
        >
          {/* Positioner Housing Box */}
          <rect
            x="10"
            y="10"
            width="235"
            height="155"
            rx="10"
            fill="#1c1917"
            stroke="#57534e"
            strokeWidth="2"
          />
          <text x="18" y="26" fill="#fbbf24" fontSize="10" fontWeight="bold">
            FISHER 3582 POSITIONER
          </text>

          {/* 3-15 psi Input Port + Bellows */}
          <line x1="12" y1="68" x2="36" y2="68" stroke="#fde047" strokeWidth="3" />
          <text x="14" y="58" fill="#fde047" fontSize="8">
            {inputPsi.toFixed(1)} psi
          </text>
          <rect
            x="36"
            y="50"
            width={bellowsWidth}
            height="36"
            rx="4"
            fill="#334155"
            stroke={leaking ? '#ef4444' : '#fbbf24'}
            strokeWidth="2"
          />
          {[0.25, 0.5, 0.75].map((f, i) => (
            <line
              key={i}
              x1={36 + bellowsWidth * f}
              y1="52"
              x2={36 + bellowsWidth * f}
              y2="84"
              stroke="#94a3b8"
              strokeWidth="1.5"
            />
          ))}
          <text x="36" y="45" fill="#cbd5e1" fontSize="8">
            Bellows
          </text>
          {leaking && (
            <g>
              <circle cx={36 + bellowsWidth * 0.5} cy="48" r="3" fill="#ef4444" />
              <text x="58" y="37" fill="#f87171" fontSize="8" fontWeight="bold">
                LEAK!
              </text>
            </g>
          )}

          {/* Summing Beam & Pivot */}
          <g transform={`rotate(${beamTiltDeg}, 125, 68)`}>
            <line x1="86" y1="68" x2="178" y2="68" stroke="#e2e8f0" strokeWidth="4" strokeLinecap="round" />
            <circle cx="125" cy="68" r="4" fill="#fbbf24" />
            <text x="112" y="58" fill="#e2e8f0" fontSize="8">
              Beam
            </text>
          </g>

          {/* Flapper & Nozzle */}
          <rect
            x="170"
            y={56 + flapperOffset * 0.35}
            width="6"
            height="24"
            rx="2"
            fill="#cbd5e1"
          />
          <line x1="178" y1="74" x2="196" y2="74" stroke="#38bdf8" strokeWidth="4" />
          <polygon
            points="178,70 178,78 184,74"
            fill={plugged ? '#ef4444' : '#38bdf8'}
          />
          <text x="155" y="48" fill="#93c5fd" fontSize="8">
            Flapper / Nozzle
          </text>
          {plugged && (
            <text x="172" y="92" fill="#f87171" fontSize="8" fontWeight="bold">
              PLUGGED!
            </text>
          )}

          {/* Pneumatic Relay & 20 psi Air Supply */}
          <rect
            x="182"
            y="102"
            width="50"
            height="42"
            rx="6"
            fill="#1e293b"
            stroke={noAir ? '#ef4444' : '#38bdf8'}
            strokeWidth="2"
          />
          <text x="192" y="120" fill="#e2e8f0" fontSize="9" fontWeight="bold">
            Relay
          </text>
          <text x="188" y="135" fill={noAir ? '#f87171' : '#38bdf8'} fontSize="8">
            Sup {noAir ? '0' : supplyPsi} psi
          </text>
          <line x1="205" y1="74" x2="205" y2="102" stroke="#38bdf8" strokeWidth="2.5" />

          {/* Cam & Feedback Arm */}
          <g transform={`translate(115, 130) rotate(${camRot})`}>
            <path
              d="M -18,-10 Q 10,-22 22,0 Q 12,18 -18,10 Z"
              fill="#b45309"
              stroke="#fbbf24"
              strokeWidth="1.8"
            />
          </g>
          <text x="95" y="156" fill="#fbbf24" fontSize="8">
            Cam
          </text>

          {/* Feedback linkage from Cam to Stem */}
          {!disconnected ? (
            <line
              x1="132"
              y1="130"
              x2="305"
              y2={115 + stemYOffset}
              stroke="#fbbf24"
              strokeWidth="2.5"
            />
          ) : (
            <g>
              <line
                x1="132"
                y1="130"
                x2="210"
                y2="148"
                stroke="#ef4444"
                strokeWidth="2.5"
                strokeDasharray="4 3"
              />
              <text x="198" y="160" fill="#f87171" fontSize="8" fontWeight="bold">
                FEEDBACK OFF!
              </text>
            </g>
          )}
          <text x="195" y="182" fill="#94a3b8" fontSize="8">
            Feedback Arm
          </text>

          {/* Valve Actuator + Stem + Globe Valve */}
          <line x1="232" y1="123" x2="305" y2="56" stroke="#38bdf8" strokeWidth="2.5" />
          <ellipse cx="305" cy="52" rx="34" ry="16" fill="#166534" stroke="#4ade80" strokeWidth="2" />
          <text x="284" y="55" fill="#dcfce7" fontSize="8" fontWeight="bold">
            Diaphragm
          </text>

          {/* Stem */}
          <line
            x1="305"
            y1="68"
            x2="305"
            y2={132 + stemYOffset * 0.5}
            stroke="#e2e8f0"
            strokeWidth="5"
          />
          <rect
            x="297"
            y={112 + stemYOffset * 0.5}
            width="16"
            height="6"
            fill="#fbbf24"
          />

          {/* Valve Body & Plug */}
          <path d="M 272,145 L 338,145 L 338,175 L 272,175 Z" fill="#334155" stroke="#94a3b8" strokeWidth="2" />
          <circle cx="305" cy={156 + stemYOffset * 0.3} r="8" fill="#f59e0b" />

          {/* Travel Scale 0-100% */}
          <rect x="344" y="88" width="28" height="48" rx="4" fill="#0f172a" stroke="#475569" />
          <text x="348" y="102" fill="#94a3b8" fontSize="7">
            100%
          </text>
          <text x="348" y="116" fill="#34d399" fontSize="9" fontWeight="bold">
            {outputValue.toFixed(0)}
            {unit}
          </text>
          <text x="348" y="130" fill="#94a3b8" fontSize="7">
            0%
          </text>
        </svg>
      </div>
    );
  }

  if (kind === 'wet_cal') {
    const liqH = Math.max(4, (inputPct / 100) * 96);
    const liqY = 152 - liqH;
    const dispY = 136 - (inputPct / 100) * 40;
    const noAir = fault === 'no_supply_air' || supplyPsi < 5;
    const plugged = fault === 'plugged_nozzle';

    return (
      <div className="rounded-xl border border-stone-700/80 bg-stone-950 p-2.5">
        <svg
          viewBox="0 0 380 190"
          className="w-full h-44 block"
          role="img"
          aria-label="مقطع متحرك للمعايرة الرطبة بالديزل"
        >
          {/* Diesel Calibration Chamber */}
          <rect x="35" y="42" width="76" height="114" rx="8" fill="#1c1917" stroke="#64748b" strokeWidth="2.5" />
          <rect x="38" y={liqY} width="70" height={liqH} rx="3" fill="#b45309" opacity="0.82" />
          <text x="42" y="34" fill="#fbbf24" fontSize="9" fontWeight="bold">
            Diesel Chamber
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
          <text x="172" y="42" fill="#e2e8f0" fontSize="9" fontWeight="bold">
            2502 / 2503 Head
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
    const bourdonExpand = (inputPct / 100) * 10;

    return (
      <div className="rounded-xl border border-stone-700/80 bg-stone-950 p-2.5">
        <svg
          viewBox="0 0 380 190"
          className="w-full h-44 block"
          role="img"
          aria-label="مقطع متحرك لمسيطر الضغط Fisher 4150K"
        >
          {/* Hand Calibration Pump */}
          <rect x="16" y="102" width="68" height="44" rx="6" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
          <text x="24" y="122" fill="#34d399" fontSize="9" fontWeight="bold">
            Test Pump
          </text>
          <text x="24" y="136" fill="#cbd5e1" fontSize="8.5">
            P: {inputPct.toFixed(0)}%
          </text>
          <line x1="84" y1="120" x2="128" y2="120" stroke="#34d399" strokeWidth="3" />

          {/* 4150K Case */}
          <rect x="115" y="22" width="165" height="145" rx="10" fill="#1c1917" stroke="#57534e" strokeWidth="2" />
          <text x="128" y="38" fill="#fbbf24" fontSize="9.5" fontWeight="bold">
            FISHER 4150K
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

          {/* Output Gauge -> ATC Valve */}
          <line x1="267" y1="132" x2="310" y2="132" stroke="#fde047" strokeWidth="3" />
          <circle cx="334" cy="116" r="32" fill="#0f172a" stroke="#fbbf24" strokeWidth="2.5" />
          <text x="334" y="104" textAnchor="middle" fill="#94a3b8" fontSize="8">
            OUT (ATC)
          </text>
          <text x="334" y="122" textAnchor="middle" fill="#fde047" fontSize="13" fontWeight="bold">
            {outputValue.toFixed(1)}
          </text>
          <text x="334" y="134" textAnchor="middle" fill="#cbd5e1" fontSize="8">
            psi
          </text>
          <text x="334" y="164" textAnchor="middle" fill="#34d399" fontSize="8.5">
            ATC فتح: {stemPct.toFixed(0)}%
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
