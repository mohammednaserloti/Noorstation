import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Focus,
  Gauge,
  Info,
  MapPin,
  Sliders,
  ToggleLeft,
  ToggleRight,
  Wrench,
  X,
} from 'lucide-react';
import {
  ControlValveId,
  FluidType,
  PipeSelectionInfo,
  SeparatorId,
  SimulationState,
} from '../scene/types';
import {
  getEquipmentInfo,
  getManualValveMeta,
} from '../data/equipmentCatalog';
import { CalibrationModuleId } from '../data/calibrationModules';
import { GuidedCalibrationSession } from '../data/guidedCalibrationSteps';
import {
  fillSeparatorFloatWithGasoil,
  getPipeFlowRate,
  setManualValveOpening,
  setSeparatorFloatValve,
  setSeparatorGaugeGlassValve,
  updateCvController,
} from '../simulation/stationSimulation';
import { EquipmentCutawaySVG } from './EquipmentCutawaySVG';
import { CalibrationPanel } from './CalibrationPanel';
import { ControllerAnnotatedDiagram } from './ControllerAnnotatedDiagram';

export const SEPARATOR_IDS: SeparatorId[] = ['sep_test', 'sep_1', 'sep_2', 'sep_3'];

export const CONTROL_VALVE_IDS: ControlValveId[] = [
  'test_oil_train_cv',
  'sep1_oil_train_cv',
  'sep2_oil_train_cv',
  'sep_test_gas_train_cv',
  'sep_1_gas_train_cv',
  'sep_2_gas_train_cv',
  'pumps_gas_cv',
];

export function isSeparatorId(id: string | null): id is SeparatorId {
  return Boolean(id && (SEPARATOR_IDS as string[]).includes(id));
}

export function isControlValveId(id: string | null): id is ControlValveId {
  return Boolean(id && (CONTROL_VALVE_IDS as string[]).includes(id));
}

export function isControllerId(id: string | null): boolean {
  return Boolean(id && (id.startsWith('lc_') || id.startsWith('pc_')));
}

export function isFloatOrGaugeId(id: string | null): boolean {
  return Boolean(id && (id.endsWith('_float') || id.endsWith('_gauge_glass')));
}

export function isRoherPneumaticCvId(
  id: string | null,
): id is 'roher_pneumatic_valve' | 'roher_recycle_cv' {
  return id === 'roher_pneumatic_valve' || id === 'roher_recycle_cv';
}

export function isManualValveId(id: string | null): boolean {
  if (!id) return false;
  if (isControlValveId(id) || isRoherPneumaticCvId(id)) return false;
  return (
    id.endsWith('_valve') ||
    id.endsWith('_bv1') ||
    id.endsWith('_bv2') ||
    id.endsWith('_bv') ||
    id.endsWith('_bypass')
  );
}

const FLUID_LABELS_AR: Record<FluidType, { label: string; dotClass: string }> = {
  oil: { label: 'نفط خام', dotClass: 'bg-emerald-400' },
  gas: { label: 'غاز طبيعي', dotClass: 'bg-amber-400' },
  water: { label: 'ماء وتصريف', dotClass: 'bg-sky-400' },
  air: { label: 'هواء سيطرة', dotClass: 'bg-cyan-300' },
  flare: { label: 'غاز إلى الشعلة', dotClass: 'bg-orange-400' },
  chemical: { label: 'مادة كيميائية', dotClass: 'bg-purple-400' },
  pneumatic_signal: { label: 'إشارة هوائية (3–15 psi)', dotClass: 'bg-amber-300' },
};


/* ============================================================================
 * 1. Pipe Path Popup (Compact Floating Callout + Expand Arrow)
 * ==========================================================================*/
interface PipePathPopupProps {
  pipe: PipeSelectionInfo;
  sim: SimulationState;
  compactTopOffset?: boolean;
  onClose: () => void;
}

export const PipePathPopup: React.FC<PipePathPopupProps> = ({
  pipe,
  sim,
  onClose,
}) => {
  const [expanded, setExpanded] = useState(false);
  const fluidMeta = FLUID_LABELS_AR[pipe.fluidType] ?? FLUID_LABELS_AR.oil;
  const flowRate = getPipeFlowRate(pipe.id, pipe.fluidType, sim);
  const isFlowing = flowRate > 0.04;

  return (
    <aside
      aria-label="مسار الأنبوب"
      className={`pointer-events-auto relative flex flex-col rounded-2xl border border-amber-500/80 bg-stone-900/96 p-2.5 shadow-2xl ${
        expanded ? 'w-[min(350px,calc(100vw-20px))]' : 'w-[242px]'
      }`}
    >

      <div className="flex items-start justify-between gap-1.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full shrink-0 ${fluidMeta.dotClass}`} />
            <span className="text-[10px] font-bold text-amber-300 truncate">
              {fluidMeta.label}
            </span>
          </div>
          <h2 className="mt-0.5 text-xs font-bold text-stone-50 leading-snug line-clamp-2">
            {pipe.labelAr}
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            title={expanded ? 'إخفاء التفاصيل' : 'عرض التفاصيل'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/30 cursor-pointer"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-1.5 flex items-center justify-between rounded-lg bg-stone-950/75 px-2 py-1 text-[11px]">
        <span className="text-stone-400">الجريان</span>
        <span className={`font-bold ${isFlowing ? 'text-emerald-300' : 'text-stone-400'}`}>
          {isFlowing ? 'نشط' : 'متوقف'}
        </span>
      </div>

      {expanded && (
        <div className="mt-2 max-h-[52vh] overflow-y-auto space-y-2 rounded-xl border border-stone-800 bg-stone-950/85 p-2.5 text-xs">
          <div className="flex items-start gap-2">
            <span className="shrink-0 rounded-md bg-stone-800 px-2 py-0.5 text-[10px] font-bold text-amber-300">
              من
            </span>
            <span className="text-stone-100 font-semibold leading-relaxed">{pipe.fromAr}</span>
          </div>
          <div className="flex items-center justify-center text-stone-500">
            <ArrowLeftRight className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="flex items-start gap-2">
            <span className="shrink-0 rounded-md bg-emerald-950/80 border border-emerald-800/60 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
              إلى
            </span>
            <span className="text-stone-100 font-semibold leading-relaxed">{pipe.toAr}</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-stone-800/80">
            <div className="rounded-lg bg-stone-900/90 px-2 py-1.5">
              <div className="text-[10px] text-stone-400">نوع المائع</div>
              <div className="mt-0.5 text-[11px] font-bold text-stone-100">{fluidMeta.label}</div>
            </div>
            <div className="rounded-lg bg-stone-900/90 px-2 py-1.5">
              <div className="text-[10px] text-stone-400">القياس التقريبي</div>
              <div className="mt-0.5 text-[11px] font-bold text-amber-300">
                {pipe.sizeAr || 'خط محطة'}
              </div>
            </div>
          </div>

          {pipe.purposeAr && (
            <div className="rounded-lg border border-amber-500/25 bg-amber-950/20 px-2.5 py-2 text-[11px] leading-relaxed text-stone-200">
              <div className="mb-0.5 text-[10px] font-bold text-amber-300">التفاصيل والوظيفة</div>
              {pipe.purposeAr}
            </div>
          )}
        </div>
      )}
    </aside>
  );
};

/* ============================================================================
 * 2. Manual Gate Valve Popup (Compact Callout + Slider + Expand Arrow)
 * ==========================================================================*/
interface ManualValvePopupProps {
  valveId: string;
  sim: SimulationState;
  compactTopOffset?: boolean;
  onUpdateSim: (updater: (prev: SimulationState) => SimulationState) => void;
  onClose: () => void;
  onZoomTo: (id: string) => void;
}

export const ManualValvePopup: React.FC<ManualValvePopupProps> = ({
  valveId,
  sim,
  onUpdateSim,
  onClose,
  onZoomTo,
}) => {
  const [expanded, setExpanded] = useState(false);
  const meta = getManualValveMeta(valveId, sim);

  const setOpeningPct = (pct: number) => {
    onUpdateSim((prev) => setManualValveOpening(prev, valveId, pct / 100));
  };

  return (
    <aside
      aria-label="تحكم بالصمام اليدوي"
      className={`pointer-events-auto relative flex flex-col rounded-2xl border border-amber-500/80 bg-stone-900/96 p-2.5 shadow-2xl ${
        expanded ? 'w-[min(355px,calc(100vw-20px))]' : 'w-[248px]'
      }`}
    >

      <div className="flex items-start justify-between gap-1.5 pb-1.5 border-b border-stone-800">
        <div className="min-w-0">
          <h2 className="text-xs font-bold text-stone-50 leading-snug truncate">
            {meta.titleAr}
          </h2>
          <div className="text-[10px] font-mono-num text-amber-400 truncate">
            {meta.tagCode}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            title={expanded ? 'تصغير' : 'توسيع'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/30 cursor-pointer"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => onZoomTo(valveId)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 cursor-pointer"
            title="تقريب الكاميرا"
            aria-label="تقريب الكاميرا"
          >
            <Focus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Compact slider or 2-way selector always accessible */}
      {valveId === 'ruhr_gas_air_valve' ? (
        <div className="mt-2 space-y-2 rounded-xl border border-stone-800 bg-stone-950/80 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-stone-300 font-semibold">وضعية الصمام</span>
            <span
              className={`font-bold ${
                meta.openingPct >= 50 ? 'text-cyan-300' : 'text-amber-300'
              }`}
            >
              {meta.openingPct >= 50 ? 'محوّل نحو الروهر' : 'مسار الغازيات الافتراضي'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => setOpeningPct(0)}
              className={`min-h-[38px] rounded-lg border px-2 py-1.5 font-bold cursor-pointer ${
                meta.openingPct < 50
                  ? 'border-amber-500 bg-amber-950/85 text-amber-200'
                  : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              مسار الغازيات
            </button>
            <button
              type="button"
              onClick={() => setOpeningPct(100)}
              className={`min-h-[38px] rounded-lg border px-2 py-1.5 font-bold cursor-pointer ${
                meta.openingPct >= 50
                  ? 'border-cyan-500 bg-cyan-950/90 text-cyan-200'
                  : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              تحويل ع الروهر
            </button>
          </div>
          {meta.openingPct >= 50 && (
            <div className="rounded-lg border border-amber-500/70 bg-amber-950/70 px-2 py-1 text-[10px] font-bold text-amber-200 leading-snug">
              تم توجيه إشارة مسيطر S3 (12813) إلى صمامَي الروهر الهوائيَين (الإنتاج ATO والريسايكل ATC بعكس بعضهما) مع إغلاق صمام غاز المضخات الترددية.
            </div>
          )}
        </div>
      ) : (
        <div className="mt-2 space-y-1.5 rounded-xl border border-stone-800 bg-stone-950/80 p-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-stone-300 font-semibold">الفتحة</span>
            <span
              className={`font-mono-num font-bold ${
                meta.openingPct <= 4
                  ? 'text-red-300'
                  : meta.openingPct >= 96
                    ? 'text-emerald-300'
                    : 'text-amber-300'
              }`}
            >
              {meta.openingPct <= 4
                ? `مغلق (${meta.openingPct}%)`
                : meta.openingPct >= 96
                  ? `فتح كامل (${meta.openingPct}%)`
                  : `${meta.openingPct}%`}
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            step={2}
            value={meta.openingPct}
            onChange={(e) => setOpeningPct(Number(e.target.value))}
            className="w-full accent-amber-500 cursor-pointer"
          />

          {expanded && (
            <div className="grid grid-cols-3 gap-1 pt-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setOpeningPct(0)}
                className={`rounded-lg border py-1 font-bold cursor-pointer ${
                  meta.openingPct <= 4
                    ? 'border-red-500 bg-red-950/80 text-red-200'
                    : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                }`}
              >
                غلق (0%)
              </button>
              <button
                type="button"
                onClick={() => setOpeningPct(50)}
                className={`rounded-lg border py-1 font-bold cursor-pointer ${
                  meta.openingPct > 4 && meta.openingPct < 96
                    ? 'border-amber-500 bg-amber-950/80 text-amber-200'
                    : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                }`}
              >
                نصف (50%)
              </button>
              <button
                type="button"
                onClick={() => setOpeningPct(100)}
                className={`rounded-lg border py-1 font-bold cursor-pointer ${
                  meta.openingPct >= 96
                    ? 'border-emerald-500 bg-emerald-950/80 text-emerald-200'
                    : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                }`}
              >
                فتح كامل
              </button>
            </div>
          )}
        </div>
      )}

      {expanded && (
        <div className="mt-2 max-h-[38vh] overflow-y-auto space-y-2 rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 text-xs">
          <div>
            <div className="flex items-center gap-1 font-bold text-amber-300 mb-0.5">
              <Wrench className="h-3.5 w-3.5" />
              <span>ماذا يفعل الصمام؟</span>
            </div>
            <p className="text-stone-200 leading-relaxed">{meta.whatItDoesAr}</p>
          </div>
          <div className="border-t border-stone-800 pt-2">
            <div className="flex items-center gap-1 font-bold text-sky-300 mb-0.5">
              <MapPin className="h-3.5 w-3.5" />
              <span>الموقع في المحطة</span>
            </div>
            <p className="text-stone-200 leading-relaxed">{meta.locationAr}</p>
          </div>
        </div>
      )}
    </aside>
  );
};

/* ============================================================================
 * 2b. Ruhr Opposing Pneumatic Control Valves Popup (ATO Production & ATC Recycle)
 * ==========================================================================*/
interface RoherPneumaticValvePopupProps {
  valveId: 'roher_pneumatic_valve' | 'roher_recycle_cv';
  sim: SimulationState;
  compactTopOffset?: boolean;
  onClose: () => void;
  onZoomTo: (id: string) => void;
}

export const RoherPneumaticValvePopup: React.FC<RoherPneumaticValvePopupProps> = ({
  valveId,
  sim,
  onClose,
  onZoomTo,
}) => {
  const [expanded, setExpanded] = useState(false);
  const info = getEquipmentInfo(valveId, {
    flareLit: sim.highFlareLit || sim.lowFlareLit,
    sim,
  });
  const isProd = valveId === 'roher_pneumatic_valve';
  const sigPsi = sim.roherSignalPsi ?? 0;
  const prodPct = Math.round((sim.roherProdCvOpening ?? 0) * 100);
  const recPct = Math.round((sim.roherRecycleCvOpening ?? 1) * 100);
  const routedToRuhr = (sim.manualValves.ruhr_gas_air_valve ?? 0) >= 0.5;
  const airHeaderOpen = (sim.manualValves.air_header_valve ?? (sim.airHeaderValveOpen ? 1 : 0)) > 0.15;
  const airReady = sim.airTankBar > 1.4 && sim.instrumentAirOk && airHeaderOpen;
  const thisPct = isProd ? prodPct : recPct;

  return (
    <aside
      aria-label="صمام الروهر الهوائي"
      className={`pointer-events-auto relative flex flex-col rounded-2xl border border-amber-500/80 bg-stone-900/96 p-2.5 shadow-2xl ${
        expanded ? 'w-[min(360px,calc(100vw-20px))]' : 'w-[258px]'
      }`}
    >
      <div className="flex items-start justify-between gap-1.5 border-b border-stone-800 pb-1.5">
        <div className="min-w-0">
          <h2 className="text-xs font-bold text-stone-50 leading-snug truncate">
            {info.nameAr}
          </h2>
          <div className="flex items-center gap-1.5 text-[10px] font-mono-num text-amber-400">
            <span>{info.tagCode}</span>
            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-sans font-bold text-amber-200">
              هوائي {isProd ? 'ATO' : 'ATC'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            title={expanded ? 'تصغير' : 'توسيع'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/30 cursor-pointer"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => onZoomTo(valveId)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 cursor-pointer"
            title="تقريب الكاميرا"
            aria-label="تقريب الكاميرا"
          >
            <Focus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Live pneumatic readout (NO manual slider — driven by S3 controller 12813) */}
      <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono-num text-[11px]">
        <div className="flex items-center justify-between rounded-lg bg-stone-950/75 px-2 py-1">
          <span className="text-stone-400">الفتحة</span>
          <span className="font-bold text-emerald-300">{thisPct}%</span>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-stone-950/75 px-2 py-1">
          <span className="text-stone-400">إشارة S3</span>
          <span className="font-bold text-amber-300">{sigPsi.toFixed(1)} psi</span>
        </div>
      </div>

      <div className="mt-1.5 rounded-xl border border-stone-800 bg-stone-950/75 p-2 space-y-1 text-[10.5px]">
        <div className="flex items-center justify-between">
          <span className="text-stone-300">حالة الإشارة (مسيطر S3 · 12813)</span>
          <span
            className={`font-bold ${
              routedToRuhr && airReady
                ? 'text-emerald-300'
                : routedToRuhr && !airReady
                  ? 'text-rose-300'
                  : 'text-amber-300'
            }`}
          >
            {routedToRuhr && airReady
              ? 'متصلة وتستجيب'
              : routedToRuhr && !airReady
                ? 'الهواء مقطوع/ضعيف'
                : 'مقطوعة (وضع الأمان)'}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-stone-400">ضغط هواء السيطرة</span>
          <span className={`font-mono-num font-bold ${airReady ? 'text-emerald-300' : 'text-rose-300'}`}>
            {sim.airTankBar.toFixed(1)} bar
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-stone-400">الإنتاج (ATO · مغلق اعتيادياً)</span>
          <span className="font-mono-num font-bold text-sky-300">{prodPct}%</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-stone-400">الريسايكل (ATC · مفتوح اعتيادياً)</span>
          <span className="font-mono-num font-bold text-cyan-300">{recPct}%</span>
        </div>
      </div>

      {!airReady && (
        <button
          type="button"
          onClick={() => onZoomTo('air_header_valve')}
          className="mt-1.5 w-full min-h-[32px] rounded-lg border border-rose-500/60 bg-rose-950/60 px-2 py-1 text-[10.5px] font-bold text-rose-200 hover:bg-rose-900/70 cursor-pointer"
        >
          الانتقال لصمام هواء السيطرة الرئيسي
        </button>
      )}

      {expanded && (
        <div className="mt-2 max-h-[40vh] overflow-y-auto space-y-2 rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 text-xs">
          <p className="text-stone-200 leading-relaxed">{info.functionAr}</p>
          <p className="text-stone-300 leading-relaxed border-t border-stone-800 pt-2">
            {info.howItWorksAr}
          </p>
          <div className="grid grid-cols-2 gap-1.5 border-t border-stone-800 pt-2 text-[11px]">
            <button
              type="button"
              onClick={() => onZoomTo('ruhr_gas_air_valve')}
              className="min-h-[34px] rounded-lg border border-cyan-600/60 bg-cyan-950/70 px-2 py-1 font-bold text-cyan-200 hover:bg-cyan-900 cursor-pointer"
            >
              صمام تحويل الإشارة
            </button>
            <button
              type="button"
              onClick={() => onZoomTo('lc_sep3_12813')}
              className="min-h-[34px] rounded-lg border border-amber-600/60 bg-amber-950/70 px-2 py-1 font-bold text-amber-200 hover:bg-amber-900 cursor-pointer"
            >
              مسيطر S3 (12813)
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};

/* ============================================================================
 * 3. Pneumatic Control Valve Popup (Compact Callout + Expand Arrow)
 * ==========================================================================*/
interface ControlValvePopupProps {
  cvId: ControlValveId;
  sim: SimulationState;
  compactTopOffset?: boolean;
  onUpdateSim: (updater: (prev: SimulationState) => SimulationState) => void;
  onClose: () => void;
  onZoomTo: (id: string) => void;
  onFocusCalibrationTarget?: (id: string) => void;
  onStartGuidedCalibration?: (opts: { deviceId: string; moduleId: CalibrationModuleId }) => void;
  pausedCalibration?: GuidedCalibrationSession | null;
  onResumeGuidedCalibration?: () => void;
}

export const ControlValvePopup: React.FC<ControlValvePopupProps> = ({
  cvId,
  sim,
  onUpdateSim,
  onClose,
  onZoomTo,
  onFocusCalibrationTarget,
  onStartGuidedCalibration,
  pausedCalibration,
  onResumeGuidedCalibration,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [activeIcon, setActiveIcon] = useState<'details' | 'control' | 'calibration'>('control');
  const info = getEquipmentInfo(cvId, {
    flareLit: sim.highFlareLit || sim.lowFlareLit,
    sim,
  });
  const isGas = cvId.includes('_gas_train_cv');
  const feedingControllerName = (() => {
    if (cvId === 'test_oil_train_cv') return 'LC-2502 (عازلة الاختبار)';
    if (cvId === 'sep1_oil_train_cv') return 'LC-2503 (S1)';
    if (cvId === 'sep2_oil_train_cv') return 'LC-2502 (S2)';
    if (cvId === 'sep_test_gas_train_cv') return 'PC-4150K (غاز Test)';
    if (cvId === 'sep_1_gas_train_cv') return 'PC-4150K (غاز S1)';
    if (cvId === 'sep_2_gas_train_cv') return 'PC-4150K (غاز S2)';
    return 'Masoneilan 12813 (S3)';
  })();
  const liveOpeningPct = (() => {
    if (cvId === 'test_oil_train_cv') return Math.round(sim.separators.sep_test.oilCvOpening * 100);
    if (cvId === 'sep1_oil_train_cv') return Math.round(sim.separators.sep_1.oilCvOpening * 100);
    if (cvId === 'sep2_oil_train_cv') return Math.round(sim.separators.sep_2.oilCvOpening * 100);
    if (cvId === 'sep_test_gas_train_cv') return Math.round(sim.separators.sep_test.gasCvOpening * 100);
    if (cvId === 'sep_1_gas_train_cv') return Math.round(sim.separators.sep_1.gasCvOpening * 100);
    if (cvId === 'sep_2_gas_train_cv') return Math.round(sim.separators.sep_2.gasCvOpening * 100);
    return Math.round(sim.pumpsGasCvOpening * 100);
  })();
  const liveSignalPsi = (() => {
    if (cvId === 'test_oil_train_cv') return sim.separators.sep_test.levelSignalPsi;
    if (cvId === 'sep1_oil_train_cv') return sim.separators.sep_1.levelSignalPsi;
    if (cvId === 'sep2_oil_train_cv') return sim.separators.sep_2.levelSignalPsi;
    if (cvId === 'sep_test_gas_train_cv') return sim.separators.sep_test.gasSignalPsi;
    if (cvId === 'sep_1_gas_train_cv') return sim.separators.sep_1.gasSignalPsi;
    if (cvId === 'sep_2_gas_train_cv') return sim.separators.sep_2.gasSignalPsi;
    return sim.pumpsGasSignalPsi;
  })();

  return (
    <aside
      aria-label="صمام السيطرة الهوائي"
      className={`pointer-events-auto relative flex flex-col rounded-2xl border border-amber-500/80 bg-stone-900/96 shadow-2xl ${
        expanded ? 'w-[min(380px,calc(100vw-20px))]' : 'w-[248px]'
      }`}
    >

      <div className="flex items-start justify-between gap-1.5 px-2.5 pt-2.5 pb-1.5 border-b border-stone-800">
        <div className="min-w-0">
          <h2 className="text-xs font-bold text-stone-50 leading-snug truncate">
            {info.nameAr}
          </h2>
          <div className="text-[10px] font-mono-num text-amber-400 truncate">
            {info.tagCode}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            title={expanded ? 'تصغير' : 'توسيع'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/30 cursor-pointer"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => onZoomTo(cvId)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 cursor-pointer"
            title="تقريب الكاميرا"
            aria-label="تقريب الكاميرا"
          >
            <Focus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Compact live metrics strip */}
      <div className="grid grid-cols-2 gap-1.5 px-2.5 py-1.5 font-mono-num text-[11px]">
        <div className="flex items-center justify-between rounded-lg bg-stone-950/75 px-2 py-1">
          <span className="text-stone-400">الفتحة</span>
          <span className="font-bold text-emerald-300">{liveOpeningPct}%</span>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-stone-950/75 px-2 py-1">
          <span className="text-stone-400">الدخل</span>
          <span className="font-bold text-amber-300">{liveSignalPsi.toFixed(1)} psi</span>
        </div>
      </div>

      {expanded && (
        <>
          <div className="grid grid-cols-3 gap-1.5 border-y border-stone-800 bg-stone-950/65 px-2.5 py-2">
            <button
              type="button"
              onClick={() => setActiveIcon('details')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl border py-1 text-[11px] font-bold cursor-pointer ${
                activeIcon === 'details'
                  ? 'border-amber-400 bg-amber-500 text-stone-950'
                  : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
              }`}
            >
              <Info className="h-3.5 w-3.5" />
              <span>التفاصيل</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveIcon('control')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl border py-1 text-[11px] font-bold cursor-pointer ${
                activeIcon === 'control'
                  ? 'border-amber-400 bg-amber-500 text-stone-950'
                  : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
              }`}
            >
              <Gauge className="h-3.5 w-3.5" />
              <span>الحالة</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveIcon('calibration')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl border py-1 text-[11px] font-bold cursor-pointer ${
                activeIcon === 'calibration'
                  ? 'border-amber-400 bg-amber-500 text-stone-950'
                  : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>المعايرة</span>
            </button>
          </div>

          <div className="max-h-[48vh] overflow-y-auto p-3 space-y-2.5">
            {activeIcon === 'details' && (
              <>
                <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 px-3 py-2 text-xs">
                  <span className="text-stone-400">الحالة الحية</span>
                  <span className="font-bold text-emerald-300">{info.statusLabel}</span>
                </div>
                <p className="text-xs text-stone-200 leading-relaxed">{info.functionAr}</p>
                <EquipmentCutawaySVG type="control_valve" tagCode={info.tagCode} />
                <p className="text-xs text-stone-300 leading-relaxed">{info.howItWorksAr}</p>
                <ControllerAnnotatedDiagram equipmentId={cvId} />
              </>
            )}

            {activeIcon === 'control' && (
              <div className="space-y-2 text-xs">
                <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-stone-400">نوع الأمان (Fail-Safe)</span>
                    <span className="font-bold text-amber-300">
                      {isGas ? 'Air To Close (ATC)' : 'Air To Open (ATO)'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-400">هواء التغذية (3582)</span>
                    <span
                      className={`font-bold ${
                        sim.instrumentAirOk && sim.airHeaderValveOpen && sim.airTankBar > 1.4
                          ? 'text-emerald-300'
                          : 'text-red-300'
                      }`}
                    >
                      {sim.instrumentAirOk && sim.airHeaderValveOpen && sim.airTankBar > 1.4
                        ? '20 psi متصل'
                        : 'مقطوع!'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-400">المسيطر المغذي</span>
                    <span className="font-bold text-sky-300">{feedingControllerName}</span>
                  </div>
                </div>
                <div className="rounded-xl border border-sky-800/60 bg-sky-950/30 p-2.5 text-[11px] text-sky-200 leading-relaxed">
                  يتبع إشارة 3–15 psi القادمة من {feedingControllerName}. لتغيير الضبط ادخل على المسيطر، أو استخدم صمامات العزل والـ Bypass اليدوية.
                </div>
              </div>
            )}

            {activeIcon === 'calibration' && (
              <CalibrationPanel
                key={cvId}
                initialModuleId="positioner_3582"
                singleModuleOnly={true}
                deviceHeaderAr={info.nameAr}
                contextNoteAr={`معايرة البوزشنر Fisher 3582 الخاصة بهذا الصمام فقط (${info.tagCode}).`}
                deviceId={cvId}
                sim={sim}
                onUpdateSim={onUpdateSim}
                onFocusTarget={onFocusCalibrationTarget}
                onStartGuidedCalibration={onStartGuidedCalibration}
                pausedCalibration={pausedCalibration}
                onResumeGuidedCalibration={onResumeGuidedCalibration}
              />
            )}
          </div>
        </>
      )}
    </aside>
  );
};

/* ============================================================================
 * 4. Separator Popup (Compact Callout + Expand Arrow)
 * ==========================================================================*/
interface SeparatorPopupProps {
  sepId: SeparatorId;
  sim: SimulationState;
  isTransparent: boolean;
  compactTopOffset?: boolean;
  onToggleTransparency: (sepId: SeparatorId) => void;
  onUpdateSim: (updater: (prev: SimulationState) => SimulationState) => void;
  onClose: () => void;
  onZoomTo: (id: string) => void;
}

export const SeparatorPopup: React.FC<SeparatorPopupProps> = ({
  sepId,
  sim,
  isTransparent,
  onToggleTransparency,
  onUpdateSim,
  onClose,
  onZoomTo,
}) => {
  const [expanded, setExpanded] = useState(false);
  const info = getEquipmentInfo(sepId, {
    flareLit: sim.highFlareLit || sim.lowFlareLit,
    sim,
  });
  const s = sim.separators[sepId];

  const updateSep = (patch: Partial<typeof s>) =>
    onUpdateSim((p) => ({
      ...p,
      separators: {
        ...p.separators,
        [sepId]: { ...p.separators[sepId], ...patch },
      },
    }));

  return (
    <aside
      aria-label="بطاقة العازلة"
      className={`pointer-events-auto relative flex flex-col rounded-2xl border border-amber-500/80 bg-stone-900/96 shadow-2xl ${
        expanded ? 'w-[min(380px,calc(100vw-20px))]' : 'w-[248px]'
      }`}
    >

      <div className="flex items-start justify-between gap-1.5 px-2.5 pt-2.5 pb-1.5 border-b border-stone-800">
        <div className="min-w-0">
          <h2 className="text-xs font-bold text-stone-50 leading-snug truncate">
            {info.nameAr}
          </h2>
          <div className="text-[10px] font-mono-num text-amber-400 truncate">
            {info.tagCode}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            title={expanded ? 'تصغير' : 'توسيع'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/30 cursor-pointer"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => onZoomTo(sepId)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 cursor-pointer"
            title="تقريب الكاميرا"
            aria-label="تقريب الكاميرا"
          >
            <Focus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Compact live metrics */}
      <div className="grid grid-cols-2 gap-1.5 px-2.5 py-1.5 font-mono-num text-[11px]">
        <div className="flex items-center justify-between rounded-lg bg-stone-950/75 px-2 py-1">
          <span className="text-stone-400">المستوى</span>
          <span className="font-bold text-amber-300">{s.level.toFixed(1)}/60</span>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-stone-950/75 px-2 py-1">
          <span className="text-stone-400">الضغط</span>
          <span className="font-bold text-sky-300">{s.pressure.toFixed(1)}</span>
        </div>
      </div>

      {expanded && (
        <>
          <div className="px-2.5 pb-2">
            <button
              type="button"
              onClick={() => onToggleTransparency(sepId)}
              className={`flex w-full min-h-[36px] items-center justify-center gap-1.5 rounded-xl border py-1 text-xs font-bold cursor-pointer ${
                isTransparent
                  ? 'border-emerald-400 bg-emerald-600 text-stone-950'
                  : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
              }`}
            >
              {isTransparent ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              <span>{isTransparent ? 'إلغاء الشفافية' : 'شفافية العازلة'}</span>
            </button>
          </div>

          <div className="max-h-[48vh] overflow-y-auto border-t border-stone-800 p-3 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 rounded-xl border border-stone-800 bg-stone-950/70 px-3 py-2">
              <Activity className="h-4 w-4 shrink-0 text-amber-400" />
              <span className="text-stone-200">{info.statusLabel}</span>
            </div>

            <p className="text-stone-200 leading-relaxed">{info.functionAr}</p>
            <EquipmentCutawaySVG type="separator" tagCode={info.tagCode} />
            <p className="text-stone-300 leading-relaxed">{info.howItWorksAr}</p>

            {sepId === 'sep_test' && (
              <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
                <span className="font-bold text-stone-100">حالة عازلة الاختبار</span>
                <button
                  type="button"
                  onClick={() => onUpdateSim((p) => ({ ...p, testActive: !p.testActive }))}
                  className="flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 font-bold text-amber-300 hover:bg-stone-700 cursor-pointer"
                >
                  {sim.testActive ? (
                    <ToggleRight className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <ToggleLeft className="h-4 w-4 text-stone-400" />
                  )}
                  <span>{sim.testActive ? 'في الخدمة' : 'معزولة'}</span>
                </button>
              </div>
            )}

            <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
              <span className="font-bold text-stone-100">صمام التصريف السفلي (Drain)</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSim((p) =>
                    setManualValveOpening(p, `${sepId}_drain_valve`, s.drainOpen ? 0 : 1),
                  )
                }
                className="flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 font-bold text-stone-200 hover:bg-stone-700 cursor-pointer"
              >
                {s.drainOpen ? (
                  <ToggleRight className="h-4 w-4 text-emerald-400" />
                ) : (
                  <ToggleLeft className="h-4 w-4 text-stone-400" />
                )}
                <span>{s.drainOpen ? 'مفتوح' : 'مغلق'}</span>
              </button>
            </div>

            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-stone-100">مبين المستوى الزجاجي (Gauge Glass)</span>
                <span className="font-mono-num text-[11px] font-bold text-amber-300">
                  {s.gaugeGlassLevel.toFixed(1)}/60
                </span>
              </div>
              {s.gaugeGlassDrainWarningActive && (
                <div className="flex items-start gap-1.5 rounded-lg border border-red-500/80 bg-red-950/75 p-2 text-[11px] text-red-200 animate-pulse">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                  <span>
                    تحذير: أغلق الصمامين العلوي والسفلي للمبين أولاً قبل فتح الـ Drain وإلا سيتسرب النفط وتفرغ العازلة!
                  </span>
                </div>
              )}
              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSim((p) =>
                      setSeparatorGaugeGlassValve(p, sepId, 'top', !s.gaugeGlassTopValveOpen),
                    )
                  }
                  className={`rounded-lg border py-1.5 font-bold cursor-pointer ${
                    s.gaugeGlassTopValveOpen
                      ? 'border-emerald-700 bg-emerald-950/70 text-emerald-200'
                      : 'border-red-700 bg-red-950/70 text-red-200'
                  }`}
                >
                  علوي: {s.gaugeGlassTopValveOpen ? 'مفتوح' : 'مغلق'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSim((p) =>
                      setSeparatorGaugeGlassValve(p, sepId, 'bottom', !s.gaugeGlassBottomValveOpen),
                    )
                  }
                  className={`rounded-lg border py-1.5 font-bold cursor-pointer ${
                    s.gaugeGlassBottomValveOpen
                      ? 'border-emerald-700 bg-emerald-950/70 text-emerald-200'
                      : 'border-red-700 bg-red-950/70 text-red-200'
                  }`}
                >
                  سفلي: {s.gaugeGlassBottomValveOpen ? 'مفتوح' : 'مغلق'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSim((p) =>
                      setSeparatorGaugeGlassValve(p, sepId, 'drain', !s.gaugeGlassDrainOpen),
                    )
                  }
                  className={`rounded-lg border py-1.5 font-bold cursor-pointer ${
                    s.gaugeGlassDrainOpen
                      ? 'border-amber-500 bg-amber-950/80 text-amber-200'
                      : 'border-stone-700 bg-stone-800 text-stone-300'
                  }`}
                >
                  Drain: {s.gaugeGlassDrainOpen ? 'مفتوح' : 'مغلق'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </aside>
  );
};

/* ============================================================================
 * 5. Pneumatic Controller Popup (Compact Callout + Expand Arrow)
 * ==========================================================================*/
interface ControllerMeta {
  cvId: ControlValveId;
  calModuleId: CalibrationModuleId;
  sepKey: SeparatorId;
  isGas: boolean;
  isPumpsGas: boolean;
}

const CONTROLLER_META_MAP: Record<string, ControllerMeta> = {
  lc_test_2502: {
    cvId: 'test_oil_train_cv',
    calModuleId: 'wet_cal_2502',
    sepKey: 'sep_test',
    isGas: false,
    isPumpsGas: false,
  },
  lc_sep1_2503: {
    cvId: 'sep1_oil_train_cv',
    calModuleId: 'level_2503',
    sepKey: 'sep_1',
    isGas: false,
    isPumpsGas: false,
  },
  lc_sep2_2502: {
    cvId: 'sep2_oil_train_cv',
    calModuleId: 'wet_cal_2502',
    sepKey: 'sep_2',
    isGas: false,
    isPumpsGas: false,
  },
  lc_sep3_12813: {
    cvId: 'pumps_gas_cv',
    calModuleId: 'masoneilan_12813',
    sepKey: 'sep_3',
    isGas: false,
    isPumpsGas: true,
  },
  pc_test_4150k: {
    cvId: 'sep_test_gas_train_cv',
    calModuleId: 'pressure_4150k',
    sepKey: 'sep_test',
    isGas: true,
    isPumpsGas: false,
  },
  pc_sep1_4150k: {
    cvId: 'sep_1_gas_train_cv',
    calModuleId: 'pressure_4150k',
    sepKey: 'sep_1',
    isGas: true,
    isPumpsGas: false,
  },
  pc_sep2_4150k: {
    cvId: 'sep_2_gas_train_cv',
    calModuleId: 'pressure_4150k',
    sepKey: 'sep_2',
    isGas: true,
    isPumpsGas: false,
  },
};

interface ControllerPopupProps {
  controllerId: string;
  sim: SimulationState;
  compactTopOffset?: boolean;
  onUpdateSim: (updater: (prev: SimulationState) => SimulationState) => void;
  onClose: () => void;
  onZoomTo: (id: string) => void;
  onFocusCalibrationTarget?: (id: string) => void;
  onStartGuidedCalibration?: (opts: { deviceId: string; moduleId: CalibrationModuleId }) => void;
  pausedCalibration?: GuidedCalibrationSession | null;
  onResumeGuidedCalibration?: () => void;
}

export const ControllerPopup: React.FC<ControllerPopupProps> = ({
  controllerId,
  sim,
  onUpdateSim,
  onClose,
  onZoomTo,
  onFocusCalibrationTarget,
  onStartGuidedCalibration,
  pausedCalibration,
  onResumeGuidedCalibration,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [activeIcon, setActiveIcon] = useState<'details' | 'control' | 'calibration'>('control');
  const info = getEquipmentInfo(controllerId, {
    flareLit: sim.highFlareLit || sim.lowFlareLit,
    sim,
  });
  const meta = CONTROLLER_META_MAP[controllerId] ?? CONTROLLER_META_MAP.lc_sep1_2503;
  const ctrl = sim.cvControllers[meta.cvId];
  const sep = sim.separators[meta.sepKey];

  const s3ToRuhr = meta.isPumpsGas && (sim.manualValves.ruhr_gas_air_valve ?? 0) >= 0.5;
  const liveOpeningPct = meta.isPumpsGas
    ? Math.round((s3ToRuhr ? (sim.roherProdCvOpening ?? 0) : sim.pumpsGasCvOpening) * 100)
    : meta.isGas
      ? Math.round(sep.gasCvOpening * 100)
      : Math.round(sep.oilCvOpening * 100);

  const liveSignalPsi = meta.isPumpsGas
    ? s3ToRuhr
      ? (sim.roherSignalPsi ?? 0)
      : sim.pumpsGasSignalPsi
    : meta.isGas
      ? sep.gasSignalPsi
      : sep.levelSignalPsi;

  const patchCtrl = (patch: Partial<typeof ctrl>) => {
    onUpdateSim((prev) => updateCvController(prev, meta.cvId, patch));
  };

  return (
    <aside
      aria-label="مسيطر السيطرة الهوائي"
      className={`pointer-events-auto relative flex flex-col rounded-2xl border border-amber-500/80 bg-stone-900/96 shadow-2xl ${
        expanded ? 'w-[min(385px,calc(100vw-20px))]' : 'w-[248px]'
      }`}
    >

      <div className="flex items-start justify-between gap-1.5 px-2.5 pt-2.5 pb-1.5 border-b border-stone-800">
        <div className="min-w-0">
          <h2 className="text-xs font-bold text-stone-50 leading-snug truncate">
            {info.nameAr}
          </h2>
          <div className="text-[10px] font-mono-num text-amber-400 truncate">
            {info.tagCode}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            title={expanded ? 'تصغير' : 'توسيع'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/30 cursor-pointer"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => onZoomTo(controllerId)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 cursor-pointer"
            title="تقريب الكاميرا"
            aria-label="تقريب الكاميرا"
          >
            <Focus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Compact live readout */}
      <div className="grid grid-cols-2 gap-1.5 px-2.5 py-1.5 font-mono-num text-[11px]">
        <div className="flex items-center justify-between rounded-lg bg-stone-950/75 px-2 py-1">
          <span className="text-stone-400">{meta.isGas ? 'الضغط' : 'المستوى'}</span>
          <span className="font-bold text-sky-300">
            {meta.isGas ? sep.pressure.toFixed(1) : `${sep.level.toFixed(1)}/60`}
          </span>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-stone-950/75 px-2 py-1">
          <span className="text-stone-400">الخرج</span>
          <span className="font-bold text-amber-300">{liveSignalPsi.toFixed(1)} psi</span>
        </div>
      </div>

      {expanded && (
        <>
          <div className="grid grid-cols-3 gap-1.5 border-y border-stone-800 bg-stone-950/65 px-2.5 py-2">
            <button
              type="button"
              onClick={() => setActiveIcon('details')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl border py-1 text-[11px] font-bold cursor-pointer ${
                activeIcon === 'details'
                  ? 'border-amber-400 bg-amber-500 text-stone-950'
                  : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
              }`}
            >
              <Info className="h-3.5 w-3.5" />
              <span>التفاصيل</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveIcon('control')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl border py-1 text-[11px] font-bold cursor-pointer ${
                activeIcon === 'control'
                  ? 'border-amber-400 bg-amber-500 text-stone-950'
                  : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
              }`}
            >
              <Gauge className="h-3.5 w-3.5" />
              <span>التحكم</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveIcon('calibration')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl border py-1 text-[11px] font-bold cursor-pointer ${
                activeIcon === 'calibration'
                  ? 'border-amber-400 bg-amber-500 text-stone-950'
                  : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>المعايرة</span>
            </button>
          </div>

          <div className="max-h-[48vh] overflow-y-auto p-3 space-y-2.5">
            {activeIcon === 'details' && (
              <>
                <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 px-3 py-2 text-xs">
                  <span className="text-stone-400">الحالة الحية</span>
                  <span className="font-bold text-emerald-300">{info.statusLabel}</span>
                </div>
                <p className="text-xs text-stone-200 leading-relaxed">{info.functionAr}</p>
                <EquipmentCutawaySVG type={info.cutawayType} tagCode={info.tagCode} />
                <p className="text-xs text-stone-300 leading-relaxed">{info.howItWorksAr}</p>
                <ControllerAnnotatedDiagram equipmentId={controllerId} />
              </>
            )}

            {activeIcon === 'control' && (
              <div className="space-y-2.5 text-xs">
                {!meta.isGas && (
                  <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
                    <div>
                      <div className="font-bold text-stone-100">ارتباط غرفة الطوافة</div>
                      <div className="text-[11px] text-stone-400">
                        {sep.floatIsolated
                          ? `معزولة — ${sep.floatLevel.toFixed(1)}/60`
                          : `متصلة — ${sep.floatLevel.toFixed(1)}/60`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSim((p) => {
                          const isolateNext = !(
                            !p.separators[meta.sepKey].floatTopValveOpen &&
                            !p.separators[meta.sepKey].floatBottomValveOpen
                          );
                          const step1 = setSeparatorFloatValve(p, meta.sepKey, 'top', !isolateNext);
                          return setSeparatorFloatValve(step1, meta.sepKey, 'bottom', !isolateNext);
                        })
                      }
                      className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                        sep.floatIsolated
                          ? 'bg-red-600 text-stone-50'
                          : 'bg-stone-800 border border-stone-700 text-emerald-300'
                      }`}
                    >
                      {sep.floatIsolated ? (
                        <ToggleLeft className="h-4 w-4" />
                      ) : (
                        <ToggleRight className="h-4 w-4" />
                      )}
                      <span>{sep.floatIsolated ? 'معزول' : 'متصل'}</span>
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
                  <div>
                    <div className="font-bold text-stone-100">نمط عمل الحلقة</div>
                    <div className="text-[11px] text-stone-400">
                      {ctrl.autoMode ? 'تلقائي (Set Point)' : 'تحكم يدوي مباشر'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      patchCtrl({
                        autoMode: !ctrl.autoMode,
                        manualOpening: liveOpeningPct / 100,
                      })
                    }
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      ctrl.autoMode
                        ? 'bg-emerald-600 text-stone-950'
                        : 'bg-amber-500 text-stone-950'
                    }`}
                  >
                    {ctrl.autoMode ? 'تلقائي' : 'يدوي'}
                  </button>
                </div>

                {!ctrl.autoMode && (
                  <div className="rounded-xl border border-amber-700/60 bg-amber-950/25 p-2.5 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="font-bold text-amber-200">فتحة الصمام اليدوية</span>
                      <span className="font-mono-num font-bold text-amber-300">
                        {Math.round(ctrl.manualOpening * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={2}
                      value={Math.round(ctrl.manualOpening * 100)}
                      onChange={(e) => patchCtrl({ manualOpening: Number(e.target.value) / 100 })}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                )}

                <div className="rounded-xl border border-stone-800 bg-stone-950/80 p-2.5 space-y-2.5">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="font-semibold text-stone-200">نقطة الضبط (Set Point)</span>
                      <span className="font-mono-num font-bold text-amber-300">
                        {meta.isGas
                          ? `${ctrl.setpoint.toFixed(1)} kg/cm²`
                          : `${ctrl.setpoint.toFixed(0)} / 60`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={meta.isGas ? 1 : 5}
                      max={meta.isGas ? 14 : meta.isPumpsGas ? 50 : 55}
                      step={meta.isGas ? 0.5 : 1}
                      value={ctrl.setpoint}
                      onChange={(e) => patchCtrl({ setpoint: Number(e.target.value) })}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="font-semibold text-stone-200">نطاق التناسب (PB)</span>
                      <span className="font-mono-num font-bold text-sky-300">
                        {ctrl.pbPct.toFixed(0)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={200}
                      step={5}
                      value={ctrl.pbPct}
                      onChange={(e) => patchCtrl({ pbPct: Number(e.target.value) })}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="font-semibold text-stone-200">الإرجاع التكاملي (Reset)</span>
                      <span className="font-mono-num font-bold text-emerald-300">
                        {ctrl.resetRate.toFixed(1)} / min
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={0.1}
                      value={ctrl.resetRate}
                      onChange={(e) => patchCtrl({ resetRate: Number(e.target.value) })}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeIcon === 'calibration' && (
              <CalibrationPanel
                key={controllerId}
                initialModuleId={meta.calModuleId}
                singleModuleOnly={true}
                deviceHeaderAr={info.nameAr}
                contextNoteAr={
                  meta.isGas
                    ? `معايرة خاصة بمسيطر الغاز (${info.tagCode}) باستخدام مصدر ضغط جاف 0–1000 psi.`
                    : `معايرة خاصة بهذا المسيطر فقط (${info.tagCode}) — ضبط الصفر (3 psi) والمدى (15 psi).`
                }
                deviceId={controllerId}
                sim={sim}
                onUpdateSim={onUpdateSim}
                onFocusTarget={onFocusCalibrationTarget}
                onStartGuidedCalibration={onStartGuidedCalibration}
                pausedCalibration={pausedCalibration}
                onResumeGuidedCalibration={onResumeGuidedCalibration}
              />
            )}
          </div>
        </>
      )}
    </aside>
  );
};

/* ============================================================================
 * 6. Float Chamber & Level Gauge Glass Compact Popup (+ Expand Arrow)
 * ==========================================================================*/
interface FloatAndGaugePopupProps {
  equipmentId: string;
  sim: SimulationState;
  compactTopOffset?: boolean;
  onUpdateSim: (updater: (prev: SimulationState) => SimulationState) => void;
  onClose: () => void;
  onZoomTo: (id: string) => void;
  onFocusCalibrationTarget?: (id: string) => void;
  onStartGuidedCalibration?: (opts: { deviceId: string; moduleId: CalibrationModuleId }) => void;
  pausedCalibration?: GuidedCalibrationSession | null;
  onResumeGuidedCalibration?: () => void;
}

export const FloatAndGaugePopup: React.FC<FloatAndGaugePopupProps> = ({
  equipmentId,
  sim,
  onUpdateSim,
  onClose,
  onZoomTo,
  onFocusCalibrationTarget,
  onStartGuidedCalibration,
  pausedCalibration,
  onResumeGuidedCalibration,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [activeIcon, setActiveIcon] = useState<'details' | 'control' | 'calibration'>('control');
  const isFloat = equipmentId.endsWith('_float');
  const sepKey = equipmentId.replace(isFloat ? '_float' : '_gauge_glass', '') as SeparatorId;
  const sep = sim.separators[sepKey] ?? sim.separators.sep_1;
  const info = getEquipmentInfo(equipmentId, {
    flareLit: sim.highFlareLit || sim.lowFlareLit,
    sim,
  });

  const calModuleId: CalibrationModuleId =
    sepKey === 'sep_3'
      ? 'masoneilan_12813'
      : sepKey === 'sep_1'
        ? 'level_2503'
        : 'wet_cal_2502';

  return (
    <aside
      aria-label={isFloat ? 'غرفة الطوافة' : 'مبين المستوى الزجاجي'}
      className={`pointer-events-auto relative flex flex-col rounded-2xl border border-amber-500/80 bg-stone-900/96 shadow-2xl ${
        expanded ? 'w-[min(385px,calc(100vw-20px))]' : 'w-[248px]'
      }`}
    >

      <div className="flex items-start justify-between gap-1.5 px-2.5 pt-2.5 pb-1.5 border-b border-stone-800">
        <div className="min-w-0">
          <h2 className="text-xs font-bold text-stone-50 leading-snug truncate">
            {info.nameAr}
          </h2>
          <div className="text-[10px] font-mono-num text-amber-400 truncate">
            {info.tagCode}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            title={expanded ? 'تصغير' : 'توسيع'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/30 cursor-pointer"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => onZoomTo(equipmentId)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 cursor-pointer"
            title="تقريب الكاميرا"
            aria-label="تقريب الكاميرا"
          >
            <Focus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Compact readout */}
      <div className="px-2.5 py-1.5 font-mono-num text-[11px] space-y-1.5">
        <div className="flex items-center justify-between rounded-lg bg-stone-950/75 px-2 py-1">
          <span className="text-stone-400">{isFloat ? 'مستوى الطوافة' : 'مستوى المبين'}</span>
          <span className="font-bold text-amber-300">
            {(isFloat ? sep.floatLevel : sep.gaugeGlassLevel).toFixed(1)} / 60
          </span>
        </div>
        {!isFloat && sep.gaugeGlassDrainWarningActive && (
          <div className="flex items-start gap-1.5 rounded-lg border border-red-500/80 bg-red-950/80 px-2 py-1.5 text-[10px] font-sans text-red-200 animate-pulse">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400 mt-0.5" />
            <span>أغلق الصمامين العلوي والسفلي أولاً قبل التصريف!</span>
          </div>
        )}
      </div>

      {expanded && (
        <>
          <div
            className={`grid gap-1.5 border-y border-stone-800 bg-stone-950/65 px-2.5 py-2 ${
              isFloat ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveIcon('details')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl border py-1 text-[11px] font-bold cursor-pointer ${
                activeIcon === 'details'
                  ? 'border-amber-400 bg-amber-500 text-stone-950'
                  : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
              }`}
            >
              <Info className="h-3.5 w-3.5" />
              <span>التفاصيل</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveIcon('control')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl border py-1 text-[11px] font-bold cursor-pointer ${
                activeIcon === 'control'
                  ? 'border-amber-400 bg-amber-500 text-stone-950'
                  : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
              }`}
            >
              <Gauge className="h-3.5 w-3.5" />
              <span>{isFloat ? 'الصمامات' : 'العزل'}</span>
            </button>
            {isFloat && (
              <button
                type="button"
                onClick={() => setActiveIcon('calibration')}
                className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl border py-1 text-[11px] font-bold cursor-pointer ${
                  activeIcon === 'calibration'
                    ? 'border-amber-400 bg-amber-500 text-stone-950'
                    : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                <span>المعايرة</span>
              </button>
            )}
          </div>

          <div className="max-h-[48vh] overflow-y-auto p-3 space-y-2.5 text-xs">
            {activeIcon === 'details' && (
              <>
                <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 px-3 py-2">
                  <span className="text-stone-400">الحالة الحية</span>
                  <span className="font-bold text-emerald-300">{info.statusLabel}</span>
                </div>
                <p className="text-stone-200 leading-relaxed">{info.functionAr}</p>
                <EquipmentCutawaySVG type={info.cutawayType} tagCode={info.tagCode} />
                <p className="text-stone-300 leading-relaxed">{info.howItWorksAr}</p>
              </>
            )}

            {activeIcon === 'control' && (
              <div className="space-y-2.5">
                {isFloat ? (
                  <>
                    <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-stone-100">صمام عزل الطوافة العلوي</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSim((p) =>
                              setSeparatorFloatValve(p, sepKey, 'top', !sep.floatTopValveOpen),
                            )
                          }
                          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                            sep.floatTopValveOpen
                              ? 'border border-stone-700 bg-stone-800 text-emerald-300'
                              : 'bg-red-600 text-stone-50'
                          }`}
                        >
                          <span>{sep.floatTopValveOpen ? 'مفتوح' : 'مغلق'}</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between border-t border-stone-800 pt-2">
                        <span className="font-bold text-stone-100">صمام عزل الطوافة السفلي</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSim((p) =>
                              setSeparatorFloatValve(p, sepKey, 'bottom', !sep.floatBottomValveOpen),
                            )
                          }
                          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                            sep.floatBottomValveOpen
                              ? 'border border-stone-700 bg-stone-800 text-emerald-300'
                              : 'bg-red-600 text-stone-50'
                          }`}
                        >
                          <span>{sep.floatBottomValveOpen ? 'مفتوح' : 'مغلق'}</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between border-t border-stone-800 pt-2">
                        <span className="font-bold text-stone-100">تصريف الطوافة (Drain)</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSim((p) =>
                              setSeparatorFloatValve(p, sepKey, 'drain', !sep.floatDrainOpen),
                            )
                          }
                          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                            sep.floatDrainOpen
                              ? 'bg-amber-500 text-stone-950'
                              : 'border border-stone-700 bg-stone-800 text-stone-200'
                          }`}
                        >
                          <span>{sep.floatDrainOpen ? 'مفتوح' : 'مغلق'}</span>
                        </button>
                      </div>
                    </div>

                    {!sep.floatTopValveOpen && !sep.floatBottomValveOpen && (
                      <div className="rounded-xl border border-amber-700/70 bg-amber-950/30 p-2.5 space-y-1.5">
                        <div className="font-bold text-amber-200">تعبئة الطوافة بالگاز</div>
                        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                          {[0, 50, 100].map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() =>
                                onUpdateSim((p) =>
                                  fillSeparatorFloatWithGasoil(p, sepKey, (pct / 100) * 60),
                                )
                              }
                              className="rounded-lg border border-amber-600/70 bg-stone-900 py-1 font-bold text-amber-200 hover:bg-amber-900/50 cursor-pointer"
                            >
                              {pct}% گـاز
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {sep.gaugeGlassDrainWarningActive && (
                      <div className="flex items-start gap-2 rounded-xl border border-red-500/85 bg-red-950/80 p-2.5 text-[11px] text-red-100 animate-pulse">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                        <span>
                          تحذير عاجل: صمام التصريف (Drain) مفتوح قبل غلق الصمامين العلوي والسفلي! أغلق الصمامين أولاً حتى لا يخرج النفط وتفرغ العازلة.
                        </span>
                      </div>
                    )}

                    <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-stone-100">صمام المبين العلوي</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSim((p) =>
                              setSeparatorGaugeGlassValve(
                                p,
                                sepKey,
                                'top',
                                !sep.gaugeGlassTopValveOpen,
                              ),
                            )
                          }
                          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                            sep.gaugeGlassTopValveOpen
                              ? 'border border-stone-700 bg-stone-800 text-emerald-300'
                              : 'bg-red-600 text-stone-50'
                          }`}
                        >
                          <span>{sep.gaugeGlassTopValveOpen ? 'مفتوح' : 'مغلق'}</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between border-t border-stone-800 pt-2">
                        <span className="font-bold text-stone-100">صمام المبين السفلي</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSim((p) =>
                              setSeparatorGaugeGlassValve(
                                p,
                                sepKey,
                                'bottom',
                                !sep.gaugeGlassBottomValveOpen,
                              ),
                            )
                          }
                          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                            sep.gaugeGlassBottomValveOpen
                              ? 'border border-stone-700 bg-stone-800 text-emerald-300'
                              : 'bg-red-600 text-stone-50'
                          }`}
                        >
                          <span>{sep.gaugeGlassBottomValveOpen ? 'مفتوح' : 'مغلق'}</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between border-t border-stone-800 pt-2">
                        <span className="font-bold text-stone-100">صمام تصريف المبين (Drain)</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSim((p) =>
                              setSeparatorGaugeGlassValve(
                                p,
                                sepKey,
                                'drain',
                                !sep.gaugeGlassDrainOpen,
                              ),
                            )
                          }
                          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold cursor-pointer ${
                            sep.gaugeGlassDrainOpen
                              ? 'bg-amber-500 text-stone-950'
                              : 'border border-stone-700 bg-stone-800 text-stone-200'
                          }`}
                        >
                          <span>{sep.gaugeGlassDrainOpen ? 'مفتوح' : 'مغلق'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl border border-sky-800/60 bg-sky-950/30 p-2.5 text-[11px] text-sky-200 leading-relaxed">
                      لتفريغ المبين بأمان ينزل المستوى فقط بعد غلق الصمامين العلوي والسفلي، ولا يتأثر مسيطر المستوى أو الصمام لأنهما مرتبطان بغرفة الطوافة المستقلة.
                    </div>
                  </>
                )}
              </div>
            )}

            {activeIcon === 'calibration' && isFloat && (
              <CalibrationPanel
                key={equipmentId}
                initialModuleId={calModuleId}
                singleModuleOnly={true}
                deviceHeaderAr={info.nameAr}
                contextNoteAr={`معايرة الطوافة بالگاز (${info.tagCode}) عبر عزل الصمامين، تفريغ الـ Drain، وضبط 3–15 psi.`}
                deviceId={equipmentId}
                sim={sim}
                onUpdateSim={onUpdateSim}
                onFocusTarget={onFocusCalibrationTarget}
                onStartGuidedCalibration={onStartGuidedCalibration}
                pausedCalibration={pausedCalibration}
                onResumeGuidedCalibration={onResumeGuidedCalibration}
              />
            )}
          </div>
        </>
      )}
    </aside>
  );
};
