import React from 'react';
import { CutawayDiagramType } from '../scene/types';

interface EquipmentCutawaySVGProps {
  type: CutawayDiagramType;
  tagCode: string;
}

export const EquipmentCutawaySVG: React.FC<EquipmentCutawaySVGProps> = ({
  type,
  tagCode,
}) => {
  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-stone-700/80 bg-stone-950 p-2">
      <style>{`
        @keyframes flowRight {
          0% { stroke-dashoffset: 32; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes flowUp {
          0% { stroke-dashoffset: 24; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes bobSlow {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-4px); }
        }
        @keyframes pistonMove {
          0%, 100% { transform: translateX(0px); }
          50% { transform: translateX(18px); }
        }
        @keyframes flameFlicker {
          0%, 100% { transform: scaleY(1) scaleX(1); }
          50% { transform: scaleY(1.12) scaleX(0.92); }
        }
        @keyframes spinSlow {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @media (prefers-reduced-motion: reduce) {
          .anim-flow, .anim-bob, .anim-piston, .anim-flame, .anim-spin {
            animation: none !important;
          }
        }
        .anim-flow { animation: flowRight 1.2s linear infinite; }
        .anim-flow-up { animation: flowUp 1.1s linear infinite; }
        .anim-bob { animation: bobSlow 2.6s ease-in-out infinite; }
        .anim-piston { animation: pistonMove 1.4s ease-in-out infinite; }
        .anim-flame { transform-origin: 150px 58px; animation: flameFlicker 0.55s ease-in-out infinite; }
        .anim-spin { transform-origin: center; animation: spinSlow 3.5s linear infinite; }
      `}</style>

      {type === 'separator' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <path
            d="M 48 40 C 20 40, 20 115, 48 115 L 252 115 C 280 115, 280 40, 252 40 Z"
            fill="#1c1917"
            stroke="#94a3b8"
            strokeWidth="3"
          />
          <path
            d="M 32 98 L 268 98 C 266 108, 258 113, 252 113 L 48 113 C 40 113, 34 107, 32 98 Z"
            fill="#0e7490"
            opacity="0.78"
          />
          <rect x="30" y="75" width="240" height="23" fill="#451a03" opacity="0.88" />
          <rect x="46" y="58" width="5" height="32" fill="#64748b" />
          <rect x="195" y="78" width="4" height="35" fill="#94a3b8" />
          <rect x="206" y="42" width="26" height="12" fill="#475569" stroke="#cbd5e1" strokeDasharray="2 2" />

          <line x1="4" y1="77" x2="36" y2="77" stroke="#16a34a" strokeWidth="5" strokeDasharray="8 6" className="anim-flow" />
          <line x1="219" y1="42" x2="219" y2="8" stroke="#eab308" strokeWidth="4" strokeDasharray="6 5" className="anim-flow-up" />
          <line x1="226" y1="115" x2="226" y2="148" stroke="#15803d" strokeWidth="5" strokeDasharray="6 5" className="anim-flow-up" />
          <line x1="90" y1="115" x2="90" y2="148" stroke="#06b6d4" strokeWidth="3.5" strokeDasharray="5 5" className="anim-flow-up" />

          <rect x="284" y="48" width="12" height="58" rx="3" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="286" y="72" width="8" height="32" fill="#92400e" />

          <text x="150" y="60" fill="#fde047" fontSize="10" textAnchor="middle">غاز · Gas</text>
          <text x="135" y="90" fill="#4ade80" fontSize="10" textAnchor="middle">نفط · Oil</text>
          <text x="145" y="109" fill="#67e8f9" fontSize="9" textAnchor="middle">ماء · Water</text>
        </svg>
      )}

      {type === 'scrubber' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <path
            d="M 120 32 C 120 14, 200 14, 200 32 L 200 120 C 200 138, 120 138, 120 120 Z"
            fill="#1c1917"
            stroke="#94a3b8"
            strokeWidth="3"
          />
          <rect x="124" y="108" width="72" height="16" fill="#0e7490" opacity="0.8" />
          <rect x="132" y="38" width="56" height="10" fill="#475569" stroke="#cbd5e1" strokeDasharray="3 2" />
          <line x1="55" y1="82" x2="128" y2="82" stroke="#eab308" strokeWidth="5" strokeDasharray="8 6" className="anim-flow" />
          <circle cx="152" cy="86" r="3" fill="#38bdf8" className="anim-bob" />
          <circle cx="168" cy="95" r="3" fill="#38bdf8" className="anim-bob" />
          <line x1="160" y1="18" x2="160" y2="2" stroke="#fde047" strokeWidth="4" strokeDasharray="6 5" className="anim-flow-up" />
          <line x1="200" y1="54" x2="275" y2="54" stroke="#facc15" strokeWidth="4" strokeDasharray="7 5" className="anim-flow" />
          <line x1="160" y1="134" x2="160" y2="152" stroke="#06b6d4" strokeWidth="3.5" strokeDasharray="5 5" className="anim-flow-up" />
          <text x="160" y="34" fill="#cbd5e1" fontSize="8" textAnchor="middle">Mist Pad</text>
          <text x="244" y="46" fill="#fde047" fontSize="9">إلى المضخات</text>
          <text x="84" y="74" fill="#fde047" fontSize="9">غاز</text>
        </svg>
      )}

      {type === 'float_chamber' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          {/* Separator Wall */}
          <rect x="30" y="20" width="52" height="115" rx="8" fill="#1e293b" stroke="#94a3b8" strokeWidth="2.5" />
          <rect x="34" y="74" width="44" height="58" fill="#451a03" opacity="0.85" />
          {/* Top & Bottom Bridle with Manual Valves */}
          <line x1="82" y1="42" x2="160" y2="42" stroke="#64748b" strokeWidth="5" />
          <circle cx="118" cy="42" r="7" fill="#eab308" stroke="#fef08a" strokeWidth="1.5" />
          <line x1="82" y1="114" x2="160" y2="114" stroke="#64748b" strokeWidth="5" />
          <circle cx="118" cy="114" r="7" fill="#eab308" stroke="#fef08a" strokeWidth="1.5" />
          {/* Float Chamber & Displacer */}
          <rect x="155" y="30" width="38" height="96" rx="6" fill="#0f172a" stroke="#cbd5e1" strokeWidth="2" />
          <rect x="165" y="54" width="18" height="44" rx="3" fill="#94a3b8" className="anim-bob" />
          {/* Drain Bottom */}
          <line x1="174" y1="126" x2="174" y2="150" stroke="#06b6d4" strokeWidth="3.5" />
          <circle cx="174" cy="138" r="5" fill="#2563eb" />
          {/* Torque Tube to Controller */}
          <line x1="193" y1="48" x2="235" y2="48" stroke="#fbbf24" strokeWidth="4" />
          <rect x="235" y="28" width="58" height="50" rx="6" fill="#334155" stroke="#fbbf24" strokeWidth="2" />
          <text x="264" y="56" fill="#fde047" fontSize="9" textAnchor="middle">Controller</text>
          <text x="118" y="26" fill="#fef08a" fontSize="8" textAnchor="middle">عزل علوي</text>
          <text x="208" y="142" fill="#38bdf8" fontSize="8">Drain</text>
        </svg>
      )}

      {type === 'control_valve' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <path d="M 75 95 L 130 95 C 140 80, 180 80, 190 95 L 245 95 L 245 125 L 190 125 C 180 140, 140 140, 130 125 L 75 125 Z" fill="#334155" stroke="#94a3b8" strokeWidth="2.5" />
          <ellipse cx="160" cy="34" rx="46" ry="15" fill="#15803d" stroke="#86efac" strokeWidth="2" />
          <rect x="140" y="48" width="6" height="42" fill="#475569" />
          <rect x="174" y="48" width="6" height="42" fill="#475569" />
          <g className="anim-bob">
            <rect x="157" y="38" width="6" height="65" fill="#e2e8f0" />
            <polygon points="148,103 172,103 166,115 154,115" fill="#f59e0b" />
          </g>
          <rect x="195" y="54" width="38" height="28" rx="4" fill="#475569" stroke="#cbd5e1" />
          <text x="214" y="71" fill="#f8fafc" fontSize="8" textAnchor="middle">3582</text>
          <line x1="255" y1="68" x2="233" y2="68" stroke="#d97706" strokeWidth="3" strokeDasharray="5 4" className="anim-flow" />
          <line x1="40" y1="110" x2="280" y2="110" stroke="#16a34a" strokeWidth="4" strokeDasharray="8 6" className="anim-flow" />
          <text x="266" y="60" fill="#fbbf24" fontSize="9">3–15 psi</text>
          <text x="160" y="149" fill="#94a3b8" fontSize="9" textAnchor="middle">صمام Globe + Fisher 3582 Positioner</text>
        </svg>
      )}

      {type === 'gate_valve' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="70" y="88" width="180" height="36" fill="#1e293b" stroke="#94a3b8" strokeWidth="2.5" />
          <rect x="64" y="80" width="10" height="52" fill="#64748b" />
          <rect x="246" y="80" width="10" height="52" fill="#64748b" />
          <rect x="142" y="52" width="36" height="36" fill="#334155" stroke="#94a3b8" strokeWidth="2" />
          <g className="anim-bob">
            <rect x="157" y="24" width="6" height="85" fill="#fbbf24" />
            <rect x="148" y="84" width="24" height="32" rx="2" fill="#ef4444" opacity="0.85" />
            <ellipse cx="160" cy="22" rx="28" ry="6" fill="none" stroke="#dc2626" strokeWidth="4" />
          </g>
          <line x1="30" y1="106" x2="290" y2="106" stroke="#16a34a" strokeWidth="4" strokeDasharray="8 6" className="anim-flow" />
          <text x="160" y="148" fill="#cbd5e1" fontSize="9.5" textAnchor="middle">عجلة يدوية + محور صاعد + بوابة بين فلنجتين</text>
        </svg>
      )}

      {type === 'safety_valve' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <path d="M 135 135 L 135 80 L 185 80 L 185 110 L 245 110 L 245 80 L 185 80 L 185 32 L 135 32 Z" fill="#7f1d1d" stroke="#fca5a5" strokeWidth="2" />
          <path d="M 148 40 L 172 48 L 148 56 L 172 64 L 148 72 L 172 80" fill="none" stroke="#fbbf24" strokeWidth="3" />
          <rect x="144" y="96" width="32" height="8" fill="#e2e8f0" className="anim-bob" />
          <line x1="160" y1="148" x2="160" y2="106" stroke="#facc15" strokeWidth="5" strokeDasharray="6 5" className="anim-flow-up" />
          <line x1="185" y1="95" x2="285" y2="95" stroke="#ef4444" strokeWidth="5" strokeDasharray="7 5" className="anim-flow" />
          <text x="258" y="72" fill="#fca5a5" fontSize="9.5" textAnchor="middle">خروج للفلير</text>
          <text x="160" y="22" fill="#fde047" fontSize="9.5" textAnchor="middle">نابض معاير · PSV</text>
        </svg>
      )}

      {(type === 'controller_level' || type === 'controller_pressure') && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="70" y="22" width="180" height="106" rx="8" fill="#1e293b" stroke="#64748b" strokeWidth="2.5" />
          <line x1="25" y1="108" x2="115" y2="108" stroke="#94a3b8" strokeWidth="4" strokeDasharray="6 4" className="anim-flow" />
          <rect x="155" y="42" width="12" height="24" fill="#d97706" />
          <rect x="130" y="68" width="60" height="5" fill="#e2e8f0" className="anim-bob" />
          <rect x="195" y="88" width="36" height="28" rx="4" fill="#475569" stroke="#94a3b8" />
          <text x="213" y="106" fill="#f8fafc" fontSize="8" textAnchor="middle">Relay</text>
          <line x1="231" y1="102" x2="298" y2="102" stroke="#f59e0b" strokeWidth="4" strokeDasharray="6 4" className="anim-flow" />
          <text x="48" y="98" fill="#cbd5e1" fontSize="9">20 psi</text>
          <text x="275" y="92" fill="#fbbf24" fontSize="9">3–15 psi</text>
          <text x="160" y="144" fill="#cbd5e1" fontSize="9.5" textAnchor="middle">
            {type === 'controller_level' ? 'Displacer -> Flapper/Nozzle -> Relay' : 'Bourdon Tube -> Flapper/Nozzle -> Relay'}
          </text>
        </svg>
      )}

      {type === 'pd_meter' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <circle cx="115" cy="84" r="40" fill="#1e3a8a" stroke="#93c5fd" strokeWidth="3" />
          <g style={{ transformOrigin: '115px 84px' }} className="anim-spin">
            <ellipse cx="115" cy="84" rx="28" ry="12" fill="#60a5fa" opacity="0.85" />
            <ellipse cx="115" cy="84" rx="12" ry="28" fill="#3b82f6" opacity="0.85" />
          </g>
          <line x1="25" y1="84" x2="75" y2="84" stroke="#16a34a" strokeWidth="5" strokeDasharray="7 5" className="anim-flow" />
          <line x1="155" y1="84" x2="205" y2="84" stroke="#16a34a" strokeWidth="5" strokeDasharray="7 5" className="anim-flow" />
          <circle cx="245" cy="68" r="36" fill="#f8fafc" stroke="#334155" strokeWidth="3" />
          <rect x="225" y="54" width="40" height="10" fill="#0f172a" />
          <rect x="229" y="76" width="32" height="10" fill="#0f172a" />
          <line x1="245" y1="68" x2="262" y2="52" stroke="#dc2626" strokeWidth="2.5" />
          <text x="245" y="122" fill="#fbbf24" fontSize="10" textAnchor="middle">m³ · عدادان رقميان</text>
        </svg>
      )}

      {type === 'reciprocating_pump' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="40" y="54" width="76" height="46" rx="4" fill="#14532d" stroke="#4ade80" strokeWidth="2.5" />
          <rect x="194" y="54" width="76" height="46" rx="4" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="2.5" />
          <g className="anim-piston">
            <rect x="65" y="60" width="12" height="34" fill="#fde047" />
            <rect x="77" y="73" width="142" height="8" fill="#cbd5e1" />
            <rect x="215" y="60" width="12" height="34" fill="#93c5fd" />
          </g>
          <line x1="78" y1="22" x2="78" y2="54" stroke="#eab308" strokeWidth="4" strokeDasharray="5 4" className="anim-flow-up" />
          <line x1="232" y1="142" x2="232" y2="100" stroke="#15803d" strokeWidth="5" strokeDasharray="5 4" className="anim-flow-up" />
          <line x1="232" y1="54" x2="232" y2="16" stroke="#16a34a" strokeWidth="5" strokeDasharray="5 4" className="anim-flow-up" />
          <text x="78" y="118" fill="#86efac" fontSize="9.5" textAnchor="middle">أسطوانة الغاز</text>
          <text x="232" y="118" fill="#93c5fd" fontSize="9.5" textAnchor="middle">غرفة ضخ النفط</text>
        </svg>
      )}

      {type === 'roher_pump' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="65" y="55" width="90" height="52" rx="6" fill="#1e3a8a" stroke="#64748b" strokeWidth="2" />
          <circle cx="215" cy="81" r="32" fill="#374151" stroke="#9ca3af" strokeWidth="2.5" />
          <rect x="115" y="22" width="90" height="22" rx="4" fill="#7c2d12" />
          <text x="160" y="37" fill="#fef08a" fontSize="10" textAnchor="middle">خارج الخدمة · OOS</text>
        </svg>
      )}

      {type === 'electrical_building' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="55" y="28" width="210" height="100" rx="6" fill="#292524" stroke="#94a3b8" strokeWidth="2.5" />
          <rect x="75" y="46" width="44" height="68" fill="#1e293b" stroke="#fbbf24" strokeWidth="1.5" />
          <rect x="135" y="46" width="44" height="68" fill="#1e293b" stroke="#fbbf24" strokeWidth="1.5" />
          <rect x="195" y="46" width="52" height="68" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
          <text x="160" y="142" fill="#fde047" fontSize="9.5" textAnchor="middle">لوحات التوزيع الرئيسية MCC · 380V</text>
        </svg>
      )}

      {type === 'generator' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="58" y="52" width="128" height="58" rx="6" fill="#b45309" stroke="#fcd34d" strokeWidth="2" />
          <rect x="186" y="60" width="68" height="44" rx="8" fill="#1e40af" stroke="#93c5fd" strokeWidth="2" />
          <line x1="254" y1="82" x2="298" y2="82" stroke="#fde047" strokeWidth="4" strokeDasharray="6 4" className="anim-flow" />
          <text x="122" y="84" fill="#fef3c7" fontSize="10" textAnchor="middle">المحرك</text>
          <text x="220" y="85" fill="#dbeafe" fontSize="9.5" textAnchor="middle">380V</text>
        </svg>
      )}

      {type === 'compressor' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="55" y="56" width="82" height="52" rx="6" fill="#1e40af" stroke="#93c5fd" strokeWidth="2" />
          <rect x="165" y="42" width="58" height="66" rx="4" fill="#334155" stroke="#cbd5e1" strokeWidth="2" />
          <rect x="176" y="54" width="36" height="12" fill="#fbbf24" className="anim-bob" />
          <line x1="223" y1="68" x2="290" y2="68" stroke="#94a3b8" strokeWidth="5" strokeDasharray="7 5" className="anim-flow" />
          <text x="96" y="86" fill="#dbeafe" fontSize="10" textAnchor="middle">المحرك</text>
          <text x="258" y="56" fill="#cbd5e1" fontSize="9.5">5–7 bar</text>
        </svg>
      )}

      {type === 'air_tank' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <path d="M 122 32 C 122 14, 198 14, 198 32 L 198 118 C 198 136, 122 136, 122 118 Z" fill="#1e293b" stroke="#94a3b8" strokeWidth="3" />
          <rect x="125" y="112" width="70" height="14" fill="#0e7490" opacity="0.7" />
          <line x1="55" y1="86" x2="122" y2="86" stroke="#94a3b8" strokeWidth="4.5" strokeDasharray="6 4" className="anim-flow" />
          <line x1="198" y1="54" x2="270" y2="54" stroke="#cbd5e1" strokeWidth="4.5" strokeDasharray="6 4" className="anim-flow" />
          <line x1="160" y1="132" x2="160" y2="152" stroke="#06b6d4" strokeWidth="3" />
          <text x="160" y="76" fill="#cbd5e1" fontSize="11" textAnchor="middle">5–7 bar</text>
          <text x="235" y="45" fill="#cbd5e1" fontSize="9">هواء السيطرة</text>
        </svg>
      )}

      {type === 'flare' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="148" y="64" width="24" height="86" fill="#7f1d1d" stroke="#fca5a5" strokeWidth="2" />
          <line x1="160" y1="145" x2="160" y2="68" stroke="#facc15" strokeWidth="4" strokeDasharray="7 5" className="anim-flow-up" />
          <g className="anim-flame">
            <path d="M 142 64 C 136 42, 152 16, 160 6 C 168 16, 184 42, 178 64 Z" fill="#f97316" />
            <path d="M 150 64 C 148 48, 155 30, 160 22 C 165 30, 172 48, 170 64 Z" fill="#fde047" />
          </g>
          <text x="225" y="42" fill="#fdba74" fontSize="10">احتراق الغازات الزائدة</text>
        </svg>
      )}

      {type === 'sump_texsteam' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="45" y="65" width="130" height="65" fill="#292524" stroke="#78716c" strokeWidth="3" />
          <rect x="50" y="92" width="120" height="34" fill="#0e7490" opacity="0.75" />
          <line x1="15" y1="78" x2="65" y2="78" stroke="#22d3ee" strokeWidth="4" strokeDasharray="6 4" className="anim-flow" />
          <rect x="215" y="72" width="52" height="50" rx="5" fill="#15803d" stroke="#86efac" strokeWidth="2" />
          <line x1="175" y1="108" x2="215" y2="108" stroke="#38bdf8" strokeWidth="4" strokeDasharray="6 4" className="anim-flow" />
          <text x="110" y="114" fill="#e0f2fe" fontSize="10" textAnchor="middle">المُعدة</text>
          <text x="241" y="100" fill="#ecfdf5" fontSize="9" textAnchor="middle">مضخة</text>
        </svg>
      )}

      {type === 'manifold' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="195" y="24" width="14" height="110" rx="4" fill="#334155" stroke="#fbbf24" strokeWidth="1.5" />
          <rect x="235" y="24" width="14" height="110" rx="4" fill="#334155" stroke="#38bdf8" strokeWidth="1.5" />
          {[36, 62, 88, 114].map((y, idx) => (
            <g key={y}>
              <line x1="35" y1={y} x2={idx === 0 ? 195 : 235} y2={y} stroke="#16a34a" strokeWidth="3.5" strokeDasharray="6 4" className="anim-flow" />
              <circle cx="95" cy={y} r="6" fill="#dc2626" />
              <circle cx="145" cy={y} r="6" fill={idx === 0 ? '#eab308' : '#2563eb'} />
            </g>
          ))}
          <text x="118" y="16" fill="#cbd5e1" fontSize="9.5" textAnchor="middle">18 بئراً × صمامين</text>
          <text x="202" y="148" fill="#fbbf24" fontSize="8.5" textAnchor="middle">Test</text>
          <text x="242" y="148" fill="#7dd3fc" fontSize="8.5" textAnchor="middle">S1</text>
        </svg>
      )}

      {type === 'gauge_glass' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="142" y="16" width="22" height="122" rx="4" fill="#0f172a" stroke="#94a3b8" strokeWidth="2.5" />
          <rect x="146" y="64" width="14" height="70" fill="#ef4444" className="anim-bob" />
          <rect x="172" y="16" width="38" height="122" fill="#e2e8f0" />
          {[0, 15, 30, 45, 60].map((v) => {
            const py = 128 - (v / 60) * 102;
            return (
              <g key={v}>
                <line x1="172" y1={py} x2="184" y2={py} stroke="#0f172a" strokeWidth="1.5" />
                <text x="188" y={py + 3} fill="#0f172a" fontSize="9" fontWeight="bold">{v}</text>
              </g>
            );
          })}
          <circle cx="122" cy="28" r="6" fill="#dc2626" />
          <circle cx="122" cy="126" r="6" fill="#dc2626" />
          <circle cx="153" cy="146" r="5" fill="#2563eb" />
          <text x="72" y="80" fill="#fbbf24" fontSize="9.5" textAnchor="middle">صمامان + Drain</text>
        </svg>
      )}

      {type === 'muster_point' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="20" y="18" width="280" height="118" rx="10" fill="#0c0a09" stroke="#22c55e" strokeWidth="2" />
          {/* Safe green pad */}
          <rect x="175" y="48" width="108" height="72" rx="6" fill="#14532d" stroke="#4ade80" strokeWidth="2" />
          <text x="229" y="78" fill="#dcfce7" fontSize="10" textAnchor="middle" fontWeight="bold">نقطة التجمع</text>
          <text x="229" y="94" fill="#86efac" fontSize="8.5" textAnchor="middle">MUSTER POINT</text>
          <text x="229" y="110" fill="#bbf7d0" fontSize="8" textAnchor="middle">≥ 200 m خلف المولدات</text>

          {/* Windsock pole & cone */}
          <line x1="66" y1="36" x2="66" y2="122" stroke="#cbd5e1" strokeWidth="3" />
          <polygon points="66,40 116,46 116,54 66,58" fill="#f97316" className="anim-bob" />
          <polygon points="82,42 96,43 96,55 82,56" fill="#f8fafc" className="anim-bob" />
          <text x="88" y="30" fill="#fdba74" fontSize="8.5" textAnchor="middle">اتجاه الهواء (Windsock)</text>

          {/* Wind-aligned evacuation arrow */}
          <line x1="40" y1="92" x2="162" y2="92" stroke="#4ade80" strokeWidth="4" strokeDasharray="8 5" className="anim-flow" />
          <polygon points="160,85 173,92 160,99" fill="#4ade80" />
          <text x="102" y="110" fill="#86efac" fontSize="8.5" textAnchor="middle">اهرب بإتجاه الهواء</text>
        </svg>
      )}

      {type === 'tank_pump' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <line x1="18" y1="88" x2="92" y2="88" stroke="#16a34a" strokeWidth="5" strokeDasharray="8 6" className="anim-flow" />
          <rect x="92" y="54" width="66" height="58" rx="8" fill={tagCode.includes('101') ? '#b91c1c' : '#ca8a04'} stroke="#fef08a" strokeWidth="2" />
          <circle cx="125" cy="83" r="18" fill="#1e293b" stroke="#e2e8f0" strokeWidth="2" strokeDasharray="5 4" className="anim-spin" />
          <rect x="166" y="62" width="68" height="44" rx="6" fill="#1e3a8a" stroke="#93c5fd" strokeWidth="2" />
          <line x1="125" y1="54" x2="125" y2="20" stroke="#22c55e" strokeWidth="4" strokeDasharray="6 4" className="anim-flow-up" />
          <text x="125" y="132" fill="#fde047" fontSize="9.5" textAnchor="middle">{tagCode}</text>
          <text x="200" y="88" fill="#dbeafe" fontSize="9" textAnchor="middle">380V</text>
        </svg>
      )}

      {type === 'mov' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <line x1="28" y1="104" x2="292" y2="104" stroke="#16a34a" strokeWidth="6" strokeDasharray="8 6" className="anim-flow" />
          <circle cx="160" cy="104" r="18" fill="#eab308" stroke="#fef08a" strokeWidth="2" />
          <rect x="155" y="60" width="10" height="28" fill="#cbd5e1" />
          <rect x="132" y="28" width="56" height="34" rx="6" fill="#dc2626" stroke="#fca5a5" strokeWidth="2" />
          <text x="160" y="49" fill="#fff" fontSize="9" fontWeight="bold" textAnchor="middle">MOV</text>
          <text x="160" y="140" fill="#fde047" fontSize="9.5" textAnchor="middle">{tagCode}</text>
        </svg>
      )}

      {type === 'strainer' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <line x1="24" y1="82" x2="112" y2="82" stroke="#16a34a" strokeWidth="5" strokeDasharray="8 6" className="anim-flow" />
          <rect x="112" y="44" width="96" height="74" rx="8" fill="#475569" stroke="#cbd5e1" strokeWidth="2.5" />
          <rect x="134" y="54" width="52" height="54" fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="3 3" />
          <line x1="208" y1="82" x2="296" y2="82" stroke="#22c55e" strokeWidth="5" strokeDasharray="8 6" className="anim-flow" />
          <text x="160" y="34" fill="#38bdf8" fontSize="9.5" textAnchor="middle">PDT Differential Mesh</text>
        </svg>
      )}

      {type === 'flow_tank' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="78" y="34" width="164" height="96" rx="4" fill="#1e293b" stroke="#cbd5e1" strokeWidth="2.5" />
          <rect x="82" y="64" width="156" height="63" fill="#14532d" opacity="0.88" />
          <line x1="18" y1="54" x2="78" y2="54" stroke="#4ade80" strokeWidth="4.5" strokeDasharray="7 5" className="anim-flow" />
          <line x1="242" y1="112" x2="302" y2="112" stroke="#22c55e" strokeWidth="5" strokeDasharray="7 5" className="anim-flow" />
          <text x="160" y="96" fill="#dcfce7" fontSize="10" textAnchor="middle">خزان جريان النفط</text>
        </svg>
      )}

      {type === 'water_seal' && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="70" y="42" width="180" height="86" rx="8" fill="#1c1917" stroke="#94a3b8" strokeWidth="2.5" />
          <rect x="74" y="84" width="172" height="40" fill="#0e7490" opacity="0.82" />
          <path d="M 32 54 L 122 54 L 122 108" fill="none" stroke="#facc15" strokeWidth="4.5" strokeDasharray="7 5" className="anim-flow" />
          <path d="M 196 64 L 222 64 L 222 18" fill="none" stroke="#fb923c" strokeWidth="4.5" strokeDasharray="7 5" className="anim-flow-up" />
          <text x="160" y="108" fill="#e0f2fe" fontSize="9.5" textAnchor="middle">حاجز الماء المانع لرجوع الشعلة</text>
        </svg>
      )}

      {(type === 'power_station' || type === 'building') && (
        <svg viewBox="0 0 320 155" className="w-full h-36">
          <rect x="65" y="42" width="190" height="86" rx="6" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
          <rect x="92" y="58" width="46" height="32" rx="3" fill="#0ea5e9" opacity="0.35" stroke="#38bdf8" />
          <rect x="182" y="58" width="46" height="32" rx="3" fill="#0ea5e9" opacity="0.35" stroke="#38bdf8" />
          <rect x="145" y="88" width="30" height="40" fill="#334155" stroke="#cbd5e1" />
          <text x="160" y="30" fill="#fbbf24" fontSize="10" textAnchor="middle">{tagCode}</text>
        </svg>
      )}

      <div className="mt-1 flex items-center justify-between px-1 text-[10px] text-stone-400">
        <span>مقطع توضيحي لطريقة العمل</span>
        <span className="font-mono-num text-amber-400">{tagCode}</span>
      </div>
    </div>
  );
};
