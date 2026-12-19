import React from 'react';
import { BookOpen, Info } from 'lucide-react';
import {
  ControllerManualDoc,
  resolveControllerManualByEquipmentId,
} from '../data/controllerManuals';
import { CalibrationModuleId } from '../data/calibrationModules';

interface ControllerAnnotatedDiagramProps {
  equipmentId: string;
}

const POSITIONER_3582_IMAGE_URL = './assets/aistudio/Fisher_3582_d0731e6b.jpg';

const SchematicSVG: React.FC<{ moduleId: CalibrationModuleId }> = ({ moduleId }) => {
  if (moduleId === 'masoneilan_12813') {
    return (
      <svg
        viewBox="0 0 340 215"
        className="w-full rounded-xl border border-stone-700/80 bg-stone-950"
        aria-label="المخطط التوضيحي لمسيطر Masoneilan 12800"
      >
        {/* Outer housing */}
        <rect x="22" y="18" width="296" height="178" rx="10" fill="#1c1917" stroke="#78716c" strokeWidth="2" />
        {/* Gauges (G) */}
        <circle cx="52" cy="148" r="19" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
        <text x="52" y="146" fill="#7dd3fc" fontSize="8" textAnchor="middle" fontWeight="bold">SUP</text>
        <text x="52" y="156" fill="#e2e8f0" fontSize="7.5" textAnchor="middle">20 psi</text>

        <circle cx="288" cy="148" r="19" fill="#0f172a" stroke="#f59e0b" strokeWidth="2" />
        <text x="288" y="146" fill="#fde047" fontSize="8" textAnchor="middle" fontWeight="bold">OUT</text>
        <text x="288" y="156" fill="#e2e8f0" fontSize="7.5" textAnchor="middle">3-15</text>

        <circle cx="170" cy="176" r="11" fill="#f59e0b" />
        <text x="170" y="180" fill="#0c0a09" fontSize="9" textAnchor="middle" fontWeight="bold">G</text>
        <line x1="71" y1="156" x2="159" y2="176" stroke="#f59e0b" strokeWidth="1" strokeDasharray="3 2" />
        <line x1="269" y1="156" x2="181" y2="176" stroke="#f59e0b" strokeWidth="1" strokeDasharray="3 2" />

        {/* Relay (#3) */}
        <rect x="195" y="34" width="84" height="30" rx="5" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
        <text x="237" y="53" fill="#f8fafc" fontSize="10" textAnchor="middle" fontWeight="bold">Relay</text>
        <circle cx="286" cy="40" r="10" fill="#f59e0b" />
        <text x="286" y="44" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">3</text>

        {/* Reversing Arc (#2) */}
        <path d="M 92 62 Q 134 32 176 62" fill="none" stroke="#94a3b8" strokeWidth="6" strokeLinecap="round" />
        <text x="115" y="42" fill="#cbd5e1" fontSize="7" textAnchor="middle">DIRECT</text>
        <text x="155" y="42" fill="#cbd5e1" fontSize="7" textAnchor="middle">REV</text>
        <circle cx="134" cy="34" r="10" fill="#f59e0b" />
        <text x="134" y="38" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">2</text>

        {/* Control Link (#1) */}
        <line x1="66" y1="78" x2="118" y2="62" stroke="#eab308" strokeWidth="4" />
        <text x="88" y="90" fill="#fef08a" fontSize="7.5" textAnchor="middle">SG 0.85</text>
        <circle cx="56" cy="70" r="10" fill="#f59e0b" />
        <text x="56" y="74" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">1</text>

        {/* Proportional Band Scale (5-6) */}
        <rect x="118" y="84" width="132" height="20" rx="4" fill="#0f172a" stroke="#64748b" strokeWidth="1.5" />
        <text x="184" y="97" fill="#93c5fd" fontSize="8.5" textAnchor="middle">PB Scale 2% — 100%</text>
        <circle cx="264" cy="94" r="11" fill="#f59e0b" />
        <text x="264" y="98" fill="#0c0a09" fontSize="8.5" textAnchor="middle" fontWeight="bold">5-6</text>

        {/* Control Setting Knob (SP) */}
        <circle cx="132" cy="136" r="22" fill="#292524" stroke="#cbd5e1" strokeWidth="2" />
        <text x="132" y="139" fill="#fde047" fontSize="9.5" textAnchor="middle" fontWeight="bold">SP</text>
        <text x="132" y="167" fill="#cbd5e1" fontSize="7" textAnchor="middle">LOW / HIGH LEVEL</text>

        {/* Alignment Micrometer (#12) */}
        <rect x="172" y="128" width="38" height="15" rx="3" fill="#475569" stroke="#cbd5e1" />
        <circle cx="222" cy="135" r="10" fill="#f59e0b" />
        <text x="222" y="139" fill="#0c0a09" fontSize="9" textAnchor="middle" fontWeight="bold">12</text>

        {/* Flapper / Nozzle (F/N) */}
        <rect x="236" y="114" width="30" height="8" rx="2" fill="#e2e8f0" />
        <circle cx="251" cy="126" r="4" fill="#ef4444" />
        <circle cx="282" cy="118" r="11" fill="#f59e0b" />
        <text x="282" y="122" fill="#0c0a09" fontSize="8.5" textAnchor="middle" fontWeight="bold">F/N</text>
      </svg>
    );
  }

  if (moduleId === 'pressure_4150k') {
    return (
      <svg
        viewBox="0 0 340 215"
        className="w-full rounded-xl border border-stone-700/80 bg-stone-950"
        aria-label="المخطط التوضيحي لمسيطر Fisher 4160 / 4150K"
      >
        <rect x="20" y="16" width="300" height="182" rx="10" fill="#1c1917" stroke="#78716c" strokeWidth="2" />

        {/* Reset Adjustment Knob (#1) */}
        <circle cx="64" cy="54" r="16" fill="#292524" stroke="#34d399" strokeWidth="2" />
        <text x="64" y="57" fill="#a7f3d0" fontSize="7.5" textAnchor="middle">RESET</text>
        <circle cx="38" cy="38" r="10" fill="#f59e0b" />
        <text x="38" y="42" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">1</text>

        {/* Proportional Band Knob (#2) */}
        <circle cx="122" cy="54" r="16" fill="#292524" stroke="#38bdf8" strokeWidth="2" />
        <text x="122" y="57" fill="#bae6fd" fontSize="8" textAnchor="middle">PB 0-10</text>
        <circle cx="96" cy="38" r="10" fill="#f59e0b" />
        <text x="96" y="42" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">2</text>

        {/* Pressure Setting Dial (#4) & Knob (#3) */}
        <circle cx="106" cy="134" r="34" fill="#0f172a" stroke="#cbd5e1" strokeWidth="2" />
        <text x="106" y="122" fill="#94a3b8" fontSize="7" textAnchor="middle">0 — 1000 psi</text>
        <circle cx="106" cy="139" r="13" fill="#475569" stroke="#fde047" strokeWidth="1.5" />
        <circle cx="144" cy="112" r="10" fill="#f59e0b" />
        <text x="144" y="116" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">4</text>
        <circle cx="144" cy="144" r="10" fill="#f59e0b" />
        <text x="144" y="148" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">3</text>

        {/* Bourdon Tube */}
        <path d="M 164 166 C 175 110, 215 95, 250 118" fill="none" stroke="#d97706" strokeWidth="5" strokeLinecap="round" />

        {/* Calibration Adjuster Span (#5) & Screws (#6) */}
        <rect x="200" y="54" width="84" height="22" rx="4" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
        <text x="242" y="68" fill="#f8fafc" fontSize="8" textAnchor="middle">SPAN Adjuster</text>
        <circle cx="212" cy="54" r="3.5" fill="#e2e8f0" />
        <circle cx="272" cy="54" r="3.5" fill="#e2e8f0" />
        <circle cx="192" cy="40" r="10" fill="#f59e0b" />
        <text x="192" y="44" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">5</text>
        <circle cx="294" cy="40" r="10" fill="#f59e0b" />
        <text x="294" y="44" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">6</text>

        {/* Flapper (#7) & Nozzle (#8) */}
        <rect x="210" y="138" width="76" height="8" rx="2" fill="#e2e8f0" />
        <circle cx="272" cy="150" r="5" fill="#ef4444" />
        <circle cx="196" cy="142" r="10" fill="#f59e0b" />
        <text x="196" y="146" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">7</text>
        <circle cx="296" cy="152" r="10" fill="#f59e0b" />
        <text x="296" y="156" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">8</text>
        <text x="242" y="182" fill="#94a3b8" fontSize="8" textAnchor="middle">Relay · Supply 20 psi · Out 3–15 psi</text>
      </svg>
    );
  }

  if (moduleId === 'wet_cal_2502') {
    return (
      <svg
        viewBox="0 0 340 215"
        className="w-full rounded-xl border border-stone-700/80 bg-stone-950"
        aria-label="المخطط التوضيحي لمسيطر Fisher 2502"
      >
        <rect x="20" y="16" width="300" height="182" rx="10" fill="#1c1917" stroke="#78716c" strokeWidth="2" />

        {/* Supply (#11) & Output (#8) Gauges */}
        <circle cx="56" cy="154" r="20" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
        <text x="56" y="152" fill="#7dd3fc" fontSize="7.5" textAnchor="middle" fontWeight="bold">SUP</text>
        <text x="56" y="162" fill="#e2e8f0" fontSize="7" textAnchor="middle">20 psi</text>
        <circle cx="34" cy="134" r="10" fill="#f59e0b" />
        <text x="34" y="138" fill="#0c0a09" fontSize="9" textAnchor="middle" fontWeight="bold">11</text>

        <circle cx="284" cy="154" r="20" fill="#0f172a" stroke="#f59e0b" strokeWidth="2" />
        <text x="284" y="152" fill="#fde047" fontSize="7.5" textAnchor="middle" fontWeight="bold">OUT</text>
        <text x="284" y="162" fill="#e2e8f0" fontSize="7" textAnchor="middle">3-15</text>
        <circle cx="306" cy="134" r="10" fill="#f59e0b" />
        <text x="306" y="138" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">8</text>

        {/* Level Set Arm (#2) & Mounting Screws (#1) */}
        <rect x="74" y="42" width="136" height="18" rx="4" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
        <circle cx="88" cy="51" r="3.5" fill="#e2e8f0" />
        <circle cx="196" cy="51" r="3.5" fill="#e2e8f0" />
        <text x="142" y="54" fill="#f8fafc" fontSize="8" textAnchor="middle">Level Set Arm</text>
        <circle cx="64" cy="36" r="10" fill="#f59e0b" />
        <text x="64" y="40" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">1</text>
        <circle cx="142" cy="28" r="10" fill="#f59e0b" />
        <text x="142" y="32" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">2</text>

        {/* Alignment Screw (#3), Hex Nut (#4), Nozzle (#5) */}
        <rect x="116" y="88" width="90" height="7" rx="2" fill="#e2e8f0" />
        <circle cx="188" cy="99" r="5" fill="#ef4444" />
        <circle cx="102" cy="91" r="10" fill="#f59e0b" />
        <text x="102" y="95" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">3</text>
        <circle cx="144" cy="76" r="10" fill="#f59e0b" />
        <text x="144" y="80" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">4</text>
        <circle cx="212" cy="99" r="10" fill="#f59e0b" />
        <text x="212" y="103" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">5</text>

        {/* RAISE LEVEL (#6) */}
        <circle cx="144" cy="144" r="24" fill="#292524" stroke="#fde047" strokeWidth="2" />
        <text x="144" y="142" fill="#fef08a" fontSize="7.5" textAnchor="middle" fontWeight="bold">RAISE</text>
        <text x="144" y="152" fill="#fef08a" fontSize="7.5" textAnchor="middle" fontWeight="bold">LEVEL</text>
        <circle cx="174" cy="144" r="10" fill="#f59e0b" />
        <text x="174" y="148" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">6</text>

        {/* Proportional Band (#9) & Relay (#10) */}
        <rect x="228" y="42" width="66" height="26" rx="4" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
        <text x="261" y="58" fill="#bae6fd" fontSize="8" textAnchor="middle">PB Scale</text>
        <circle cx="304" cy="52" r="10" fill="#f59e0b" />
        <text x="304" y="56" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">9</text>

        <rect x="228" y="86" width="66" height="28" rx="4" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
        <text x="261" y="103" fill="#f8fafc" fontSize="9" textAnchor="middle" fontWeight="bold">Relay</text>
        <circle cx="304" cy="98" r="10" fill="#f59e0b" />
        <text x="304" y="102" fill="#0c0a09" fontSize="9" textAnchor="middle" fontWeight="bold">10</text>
      </svg>
    );
  }

  // level_2503
  return (
    <svg
      viewBox="0 0 340 215"
      className="w-full rounded-xl border border-stone-700/80 bg-stone-950"
      aria-label="المخطط التوضيحي لمسيطر Fisher 2500 / 2503"
    >
      <rect x="20" y="16" width="300" height="182" rx="10" fill="#1c1917" stroke="#78716c" strokeWidth="2" />

      {/* Bellows (#1) */}
      <rect x="44" y="34" width="44" height="44" rx="5" fill="#334155" stroke="#38bdf8" strokeWidth="1.5" />
      <text x="66" y="54" fill="#bae6fd" fontSize="7" textAnchor="middle">Prop &amp;</text>
      <text x="66" y="64" fill="#bae6fd" fontSize="7" textAnchor="middle">Reset</text>
      <circle cx="36" cy="36" r="10" fill="#f59e0b" />
      <text x="36" y="40" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">1</text>

      {/* Clamp (#3) & Nozzle (#8) & Seal Screws (#9) */}
      <rect x="116" y="46" width="90" height="18" rx="4" fill="#475569" stroke="#cbd5e1" />
      <text x="161" y="58" fill="#f8fafc" fontSize="8" textAnchor="middle">Clamp &amp; Beam</text>
      <circle cx="110" cy="36" r="10" fill="#f59e0b" />
      <text x="110" y="40" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">3</text>
      <circle cx="161" cy="80" r="5" fill="#ef4444" />
      <circle cx="140" cy="80" r="10" fill="#f59e0b" />
      <text x="140" y="84" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">8</text>
      <circle cx="198" cy="36" r="10" fill="#f59e0b" />
      <text x="198" y="40" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">9</text>

      {/* Reset Adj (#4) & PB (#6) & Relay (#10) */}
      <circle cx="248" cy="48" r="15" fill="#292524" stroke="#34d399" strokeWidth="2" />
      <text x="248" y="51" fill="#a7f3d0" fontSize="7" textAnchor="middle">RESET</text>
      <circle cx="274" cy="40" r="10" fill="#f59e0b" />
      <text x="274" y="44" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">4</text>

      <rect x="228" y="76" width="66" height="22" rx="4" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
      <text x="261" y="90" fill="#bae6fd" fontSize="8" textAnchor="middle">PB %</text>
      <circle cx="304" cy="86" r="10" fill="#f59e0b" />
      <text x="304" y="90" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">6</text>

      <rect x="228" y="106" width="66" height="24" rx="4" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
      <text x="261" y="121" fill="#f8fafc" fontSize="8.5" textAnchor="middle" fontWeight="bold">Relay</text>
      <circle cx="304" cy="118" r="10" fill="#f59e0b" />
      <text x="304" y="122" fill="#0c0a09" fontSize="9" textAnchor="middle" fontWeight="bold">10</text>

      {/* Supply (#5), RAISE LEVEL (#7), Output (#2) */}
      <circle cx="62" cy="154" r="19" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
      <text x="62" y="152" fill="#7dd3fc" fontSize="7.5" textAnchor="middle" fontWeight="bold">SUP</text>
      <text x="62" y="162" fill="#e2e8f0" fontSize="7" textAnchor="middle">20 psi</text>
      <circle cx="36" cy="134" r="10" fill="#f59e0b" />
      <text x="36" y="138" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">5</text>

      <circle cx="152" cy="144" r="24" fill="#292524" stroke="#fde047" strokeWidth="2" />
      <text x="152" y="142" fill="#fef08a" fontSize="7.5" textAnchor="middle" fontWeight="bold">RAISE</text>
      <text x="152" y="152" fill="#fef08a" fontSize="7.5" textAnchor="middle" fontWeight="bold">LEVEL</text>
      <circle cx="182" cy="144" r="10" fill="#f59e0b" />
      <text x="182" y="148" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">7</text>

      <circle cx="272" cy="156" r="19" fill="#0f172a" stroke="#f59e0b" strokeWidth="2" />
      <text x="272" y="154" fill="#fde047" fontSize="7.5" textAnchor="middle" fontWeight="bold">OUT</text>
      <text x="272" y="164" fill="#e2e8f0" fontSize="7" textAnchor="middle">3-15</text>
      <circle cx="302" cy="156" r="10" fill="#f59e0b" />
      <text x="302" y="160" fill="#0c0a09" fontSize="10" textAnchor="middle" fontWeight="bold">2</text>
    </svg>
  );
};

export const ControllerAnnotatedDiagram: React.FC<ControllerAnnotatedDiagramProps> = ({
  equipmentId,
}) => {
  const doc: ControllerManualDoc | null = resolveControllerManualByEquipmentId(equipmentId);
  if (!doc) return null;

  return (
    <div className="mt-2.5 space-y-2.5 border-t border-stone-800 pt-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-amber-300">
          <BookOpen className="h-3.5 w-3.5 shrink-0" />
          <span>{doc.diagramTitleAr}</span>
        </div>
        <span className="shrink-0 rounded-md border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-amber-200">
          {doc.modelLabel}
        </span>
      </div>

      {doc.id === 'positioner_3582' ? (
        <div className="relative overflow-hidden rounded-xl border border-stone-700/80 bg-white/95 p-1">
          <img
            src={POSITIONER_3582_IMAGE_URL}
            alt="مخطط أجزاء متموضع Fisher 3582 Positioner"
            className="w-full h-auto rounded-lg object-contain"
          />
          {[
            { num: 1, style: { top: '44%', left: '78%' } },
            { num: 2, style: { top: '24%', left: '66%' } },
            { num: 3, style: { top: '34%', left: '53%' } },
            { num: 4, style: { top: '30%', left: '43%' } },
            { num: 5, style: { top: '57%', left: '39%' } },
            { num: 6, style: { top: '46%', left: '49%' } },
            { num: 7, style: { top: '45%', left: '19%' } },
            { num: 8, style: { top: '65%', left: '50%' } },
          ].map((pin) => (
            <span
              key={pin.num}
              style={pin.style}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full border border-stone-950 bg-amber-500 font-mono-num text-[10px] font-bold text-stone-950 shadow-md"
            >
              {pin.num}
            </span>
          ))}
        </div>
      ) : (
        <SchematicSVG moduleId={doc.id} />
      )}

      {/* Numbered parts list */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-bold text-stone-300">
          الأجزاء المؤشرة ووظائفها:
        </div>
        {doc.parts.map((p) => (
          <div
            key={String(p.num)}
            className="flex items-start gap-2 rounded-xl border border-stone-800/90 bg-stone-950/75 p-2"
          >
            <span className="mt-0.5 flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-md border border-amber-500/40 bg-amber-500/15 px-1 font-mono-num text-[10px] font-bold text-amber-300">
              {p.num}
            </span>
            <div className="min-w-0 leading-relaxed">
              <div className="font-bold text-stone-100 text-[11px]">{p.name}</div>
              <div className="text-[11px] text-stone-300">{p.functionAr}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Operating Notes */}
      {doc.operatingNotesAr.length > 0 && (
        <div className="rounded-xl border border-sky-800/60 bg-sky-950/30 p-2.5 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-300">
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span>ملاحظات التشغيل والمعايرة</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-[11px] text-sky-100/90 leading-relaxed">
            {doc.operatingNotesAr.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
