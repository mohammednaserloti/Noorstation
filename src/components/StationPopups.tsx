import React, { useState } from 'react';
import {
  Activity,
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
import {
  getPipeFlowRate,
  setManualValveOpening,
  updateCvController,
} from '../simulation/stationSimulation';
import { EquipmentCutawaySVG } from './EquipmentCutawaySVG';
import { CalibrationPanel } from './CalibrationPanel';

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

export function isManualValveId(id: string | null): boolean {
  if (!id) return false;
  if (isControlValveId(id)) return false;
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
 * 1. Pipe Path Popup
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
  compactTopOffset = false,
  onClose,
}) => {
  const fluidMeta = FLUID_LABELS_AR[pipe.fluidType] ?? FLUID_LABELS_AR.oil;
  const flowRate = getPipeFlowRate(pipe.id, pipe.fluidType, sim);
  const isFlowing = flowRate > 0.04;

  return (
    <aside
      aria-label="مسار الأنبوب"
      className={`pointer-events-auto absolute right-2.5 left-2.5 sm:left-auto sm:w-[370px] z-20 rounded-2xl border border-amber-500/70 bg-stone-900/96 p-3.5 shadow-2xl ${
        compactTopOffset ? 'top-[106px] md:top-[68px]' : 'top-16 sm:top-[68px]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${fluidMeta.dotClass}`} />
            <span className="text-[11px] font-bold text-amber-300">{fluidMeta.label}</span>
          </div>
          <h2 className="mt-1 text-sm font-bold text-stone-50 leading-snug">
            {pipe.labelAr}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
          aria-label="إغلاق"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 rounded-xl border border-stone-800 bg-stone-950/80 p-3 space-y-2 text-xs">
        <div className="flex items-start gap-2">
          <span className="shrink-0 rounded-md bg-stone-800 px-2 py-0.5 text-[11px] font-bold text-amber-300">
            من
          </span>
          <span className="text-stone-100 font-semibold leading-relaxed">{pipe.fromAr}</span>
        </div>
        <div className="flex items-center justify-center text-stone-500">
          <ArrowLeftRight className="h-3.5 w-3.5 text-amber-400" />
        </div>
        <div className="flex items-start gap-2">
          <span className="shrink-0 rounded-md bg-emerald-950/80 border border-emerald-800/60 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
            إلى
          </span>
          <span className="text-stone-100 font-semibold leading-relaxed">{pipe.toAr}</span>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/60 px-3 py-2 text-xs">
        <span className="text-stone-400">حالة الجريان الحالية</span>
        <span
          className={`font-bold ${isFlowing ? 'text-emerald-300' : 'text-stone-400'}`}
        >
          {isFlowing ? 'جريان نشط داخل الأنبوب' : 'متوقف / معزول حالياً'}
        </span>
      </div>
    </aside>
  );
};

/* ============================================================================
 * 2. Manual Gate Valve Popup (Title + 0..100% Slider + Expand Arrow)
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
  compactTopOffset = false,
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
      className={`pointer-events-auto absolute right-2.5 left-2.5 sm:left-auto sm:w-[375px] z-20 flex flex-col overflow-hidden rounded-2xl border border-amber-500/70 bg-stone-900/96 shadow-2xl ${
        compactTopOffset
          ? 'top-[106px] md:top-[68px] max-h-[calc(100vh-13.5rem)]'
          : 'top-16 sm:top-[68px] max-h-[calc(100vh-11.5rem)]'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 px-3.5 pt-3 pb-2 border-b border-stone-800">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-stone-50 leading-snug">
            {meta.titleAr}
          </h2>
          <div className="mt-0.5 text-[11px] font-mono-num text-amber-400">
            {meta.tagCode}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onZoomTo(valveId)}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 cursor-pointer"
            title="تقريب الكاميرا على الصمام"
            aria-label="تقريب الكاميرا"
          >
            <Focus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Opening Slider Body */}
      <div className="p-3.5 space-y-2.5">
        <div className="rounded-xl border border-stone-800 bg-stone-950/80 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-stone-300 font-semibold">مقدار فتحة الصمام</span>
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

          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => setOpeningPct(0)}
              className={`rounded-lg border py-1.5 font-bold cursor-pointer ${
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
              className={`rounded-lg border py-1.5 font-bold cursor-pointer ${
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
              className={`rounded-lg border py-1.5 font-bold cursor-pointer ${
                meta.openingPct >= 96
                  ? 'border-emerald-500 bg-emerald-950/80 text-emerald-200'
                  : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              فتح كامل (100%)
            </button>
          </div>
        </div>

        {/* Small Expand Arrow for Valve Details & Location */}
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-between rounded-xl border border-stone-800 bg-stone-950/60 px-3 py-2 text-xs font-semibold text-stone-300 hover:bg-stone-800/80 cursor-pointer"
        >
          <span>تفاصيل الصمام ووظيفته وموقعه</span>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-amber-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-amber-400" />
          )}
        </button>

        {expanded && (
          <div className="max-h-[42vh] overflow-y-auto space-y-2.5 rounded-xl border border-stone-800 bg-stone-950/75 p-3 text-xs">
            <div>
              <div className="flex items-center gap-1.5 font-bold text-amber-300 mb-1">
                <Wrench className="h-3.5 w-3.5" />
                <span>ماذا يفعل الصمام؟</span>
              </div>
              <p className="text-stone-200 leading-relaxed">{meta.whatItDoesAr}</p>
            </div>
            <div className="border-t border-stone-800 pt-2">
              <div className="flex items-center gap-1.5 font-bold text-sky-300 mb-1">
                <MapPin className="h-3.5 w-3.5" />
                <span>الموقع في المحطة</span>
              </div>
              <p className="text-stone-200 leading-relaxed">{meta.locationAr}</p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

/* ============================================================================
 * 3. Pneumatic Control Valve Popup (Name + 3 Icons: Details | Control | Cal)
 *    Strictly shows ONLY the clicked valve's details, tuning, and calibration!
 * ==========================================================================*/
interface ControlValvePopupProps {
  cvId: ControlValveId;
  sim: SimulationState;
  compactTopOffset?: boolean;
  onUpdateSim: (updater: (prev: SimulationState) => SimulationState) => void;
  onClose: () => void;
  onZoomTo: (id: string) => void;
}

export const ControlValvePopup: React.FC<ControlValvePopupProps> = ({
  cvId,
  sim,
  compactTopOffset = false,
  onUpdateSim,
  onClose,
  onZoomTo,
}) => {
  const [activeIcon, setActiveIcon] = useState<'none' | 'details' | 'control' | 'calibration'>('none');
  const info = getEquipmentInfo(cvId, {
    flareLit: sim.highFlareLit || sim.lowFlareLit,
    sim,
  });
  const ctrl = sim.cvControllers[cvId];
  const isGas = cvId.includes('_gas_train_cv');
  const isPumpsGas = cvId === 'pumps_gas_cv';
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

  const toggleTab = (tab: 'details' | 'control' | 'calibration') => {
    setActiveIcon((prev) => (prev === tab ? 'none' : tab));
  };

  const patchCtrl = (patch: Partial<typeof ctrl>) => {
    onUpdateSim((prev) => updateCvController(prev, cvId, patch));
  };

  return (
    <aside
      aria-label="صمام السيطرة الهوائي"
      className={`pointer-events-auto absolute right-2.5 left-2.5 sm:left-auto sm:w-[400px] z-20 flex flex-col overflow-hidden rounded-2xl border border-amber-500/70 bg-stone-900/96 shadow-2xl ${
        compactTopOffset
          ? 'top-[106px] md:top-[68px] max-h-[calc(100vh-13.5rem)]'
          : 'top-16 sm:top-[68px] max-h-[calc(100vh-11.5rem)]'
      }`}
    >
      {/* Header: ONLY clicked valve name */}
      <div className="flex items-start justify-between gap-2 px-3.5 pt-3 pb-2 border-b border-stone-800">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-stone-50 leading-snug">
            {info.nameAr}
          </h2>
          <div className="mt-0.5 text-[11px] font-mono-num text-amber-400">
            {info.tagCode}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onZoomTo(cvId)}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 cursor-pointer"
            title="تقريب الكاميرا على الصمام"
            aria-label="تقريب الكاميرا"
          >
            <Focus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3 Icons Directly Under Name: Details | Control (Setpoint/PB/Reset) | Calibration */}
      <div className="grid grid-cols-3 gap-1.5 border-b border-stone-800 bg-stone-950/65 px-3 py-2">
        <button
          type="button"
          onClick={() => toggleTab('details')}
          className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-xl border py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
            activeIcon === 'details'
              ? 'border-amber-400 bg-amber-500 text-stone-950'
              : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
          }`}
        >
          <Info className="h-4 w-4" />
          <span>التفاصيل</span>
        </button>

        <button
          type="button"
          onClick={() => toggleTab('control')}
          className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-xl border py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
            activeIcon === 'control'
              ? 'border-amber-400 bg-amber-500 text-stone-950'
              : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
          }`}
        >
          <Gauge className="h-4 w-4" />
          <span>التحكم</span>
        </button>

        <button
          type="button"
          onClick={() => toggleTab('calibration')}
          className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-xl border py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
            activeIcon === 'calibration'
              ? 'border-amber-400 bg-amber-500 text-stone-950'
              : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
          }`}
        >
          <Sliders className="h-4 w-4" />
          <span>المعايرة</span>
        </button>
      </div>

      {/* Body for the Selected Icon Only */}
      {activeIcon !== 'none' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {activeIcon === 'details' && (
            <>
              <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 px-3 py-2 text-xs">
                <span className="text-stone-400">الحالة الحية</span>
                <span className="font-bold text-emerald-300">{info.statusLabel}</span>
              </div>

              <div>
                <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <Wrench className="h-3.5 w-3.5" />
                  <span>وظيفة هذا الصمام</span>
                </div>
                <p className="text-xs text-stone-200 leading-relaxed">{info.functionAr}</p>
              </div>

              <div>
                <EquipmentCutawaySVG type="control_valve" tagCode={info.tagCode} />
                <p className="mt-2 text-xs text-stone-300 leading-relaxed">{info.howItWorksAr}</p>
              </div>

              <dl className="space-y-1.5 border-t border-stone-800 pt-2.5 text-xs">
                {info.specs.map((sp, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2 rounded-lg bg-stone-950/70 px-2.5 py-1.5"
                  >
                    <dt className="text-stone-400 shrink-0">{sp.label}</dt>
                    <dd className="font-mono-num text-stone-100 text-left">{sp.value}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}

          {activeIcon === 'control' && (
            <div className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-1.5 font-mono-num">
                <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 text-center">
                  <div className="text-[10px] text-stone-400">فتحة الصمام الحية</div>
                  <div className="mt-0.5 text-sm font-bold text-emerald-300">
                    {liveOpeningPct}%
                  </div>
                </div>
                <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 text-center">
                  <div className="text-[10px] text-stone-400">إشارة الهواء</div>
                  <div className="mt-0.5 text-sm font-bold text-amber-300">
                    {liveSignalPsi.toFixed(1)} psi
                  </div>
                </div>
              </div>

              {/* Auto / Manual Mode */}
              <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
                <div>
                  <div className="font-bold text-stone-100">نمط تشغيل الصمام</div>
                  <div className="text-[11px] text-stone-400">
                    {ctrl.autoMode
                      ? 'تلقائي حسب نقطة الضبط (Setpoint)'
                      : 'تحكم يدوي مباشر بنسبة الفتح'}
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
                <div className="rounded-xl border border-amber-700/60 bg-amber-950/25 p-3 space-y-1.5">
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

              {/* Setpoint + Proportional Band + Reset */}
              <div className="rounded-xl border border-stone-800 bg-stone-950/80 p-3 space-y-3">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-semibold text-stone-200">
                      نقطة الضبط (Set Point)
                    </span>
                    <span className="font-mono-num font-bold text-amber-300">
                      {isGas
                        ? `${ctrl.setpoint.toFixed(1)} kg/cm²`
                        : `${ctrl.setpoint.toFixed(0)} / 60`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={isGas ? 1 : 5}
                    max={isGas ? 14 : isPumpsGas ? 50 : 55}
                    step={isGas ? 0.5 : 1}
                    value={ctrl.setpoint}
                    onChange={(e) => patchCtrl({ setpoint: Number(e.target.value) })}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-semibold text-stone-200">
                      نطاق التناسب (Proportional Band)
                    </span>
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
                    <span className="font-semibold text-stone-200">
                      الإرجاع التكاملي (Reset)
                    </span>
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
              key={cvId}
              initialModuleId="positioner_3582"
              singleModuleOnly={true}
              deviceHeaderAr={info.nameAr}
              contextNoteAr={`معايرة خاصة بهذا الصمام فقط (${info.tagCode}) — ضبط تطابق إشارة 3–15 psi مع حركة الساق عبر Fisher 3582 Positioner.`}
            />
          )}
        </div>
      )}
    </aside>
  );
};

/* ============================================================================
 * 4. Separator Popup (Name + 2 Icons: Details | Transparency)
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
  compactTopOffset = false,
  onToggleTransparency,
  onUpdateSim,
  onClose,
  onZoomTo,
}) => {
  const [showDetails, setShowDetails] = useState(false);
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
      className={`pointer-events-auto absolute right-2.5 left-2.5 sm:left-auto sm:w-[400px] z-20 flex flex-col overflow-hidden rounded-2xl border border-amber-500/70 bg-stone-900/96 shadow-2xl ${
        compactTopOffset
          ? 'top-[106px] md:top-[68px] max-h-[calc(100vh-13.5rem)]'
          : 'top-16 sm:top-[68px] max-h-[calc(100vh-11.5rem)]'
      }`}
    >
      {/* Header: ONLY Separator Name */}
      <div className="flex items-start justify-between gap-2 px-3.5 pt-3 pb-2 border-b border-stone-800">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-stone-50 leading-snug">
            {info.nameAr}
          </h2>
          <div className="mt-0.5 text-[11px] font-mono-num text-amber-400">
            {info.tagCode}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onZoomTo(sepId)}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 cursor-pointer"
            title="تقريب الكاميرا على العازلة"
            aria-label="تقريب الكاميرا"
          >
            <Focus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 2 Icons Directly Under Name: Details | Transparency */}
      <div className="grid grid-cols-2 gap-2 border-b border-stone-800 bg-stone-950/65 px-3 py-2">
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border py-1.5 text-xs font-bold transition-colors cursor-pointer ${
            showDetails
              ? 'border-amber-400 bg-amber-500 text-stone-950'
              : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
          }`}
        >
          <Info className="h-4 w-4" />
          <span>تفاصيل العازلة</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleTransparency(sepId)}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border py-1.5 text-xs font-bold transition-colors cursor-pointer ${
            isTransparent
              ? 'border-emerald-400 bg-emerald-600 text-stone-950'
              : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
          }`}
        >
          {isTransparent ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          <span>{isTransparent ? 'إلغاء الشفافية' : 'شفافية العازلة'}</span>
        </button>
      </div>

      {/* Expanded Separator Details */}
      {showDetails && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-1.5 text-center font-mono-num">
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2">
              <div className="text-[10px] text-stone-400">المستوى</div>
              <div className="mt-0.5 text-sm font-bold text-amber-300">
                {s.level.toFixed(1)}/60
              </div>
            </div>
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2">
              <div className="text-[10px] text-stone-400">الضغط</div>
              <div className="mt-0.5 text-sm font-bold text-sky-300">
                {s.pressure.toFixed(1)}
              </div>
            </div>
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2">
              <div className="text-[10px] text-stone-400">الحرارة</div>
              <div className="mt-0.5 text-sm font-bold text-emerald-300">
                {s.temp.toFixed(0)}°C
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-stone-800 bg-stone-950/70 px-3 py-2">
            <Activity className="h-4 w-4 shrink-0 text-amber-400" />
            <span className="text-stone-200">{info.statusLabel}</span>
          </div>

          <div>
            <div className="mb-1 font-bold text-amber-300">الوظيفة الهندسية</div>
            <p className="text-stone-200 leading-relaxed">{info.functionAr}</p>
          </div>

          <div>
            <EquipmentCutawaySVG type="separator" tagCode={info.tagCode} />
            <p className="mt-2 text-stone-300 leading-relaxed">{info.howItWorksAr}</p>
          </div>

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

          <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
            <span className="font-bold text-stone-100">مبين المستوى الزجاجي</span>
            <button
              type="button"
              onClick={() => updateSep({ gaugeGlassOpen: !s.gaugeGlassOpen })}
              className="flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 font-bold text-stone-200 hover:bg-stone-700 cursor-pointer"
            >
              <span>{s.gaugeGlassOpen ? 'مفتوح' : 'معزول'}</span>
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};

/* ============================================================================
 * 5. Pneumatic Controller Popup (Name + 3 Collapsed Icons: Details | Control | Calibration)
 * ==========================================================================*/
interface ControllerMeta {
  cvId: ControlValveId;
  calModuleId: CalibrationModuleId;
  sepKey: SeparatorId;
  isGas: boolean;
  isPumpsGas: boolean;
}

const CONTROLLER_META_MAP: Record<string, ControllerMeta> = {
  lc_test_2503: {
    cvId: 'test_oil_train_cv',
    calModuleId: 'wet_cal_2502',
    sepKey: 'sep_test',
    isGas: false,
    isPumpsGas: false,
  },
  lc_sep1_2502: {
    cvId: 'sep1_oil_train_cv',
    calModuleId: 'wet_cal_2502',
    sepKey: 'sep_1',
    isGas: false,
    isPumpsGas: false,
  },
  lc_sep2_2503: {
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
}

export const ControllerPopup: React.FC<ControllerPopupProps> = ({
  controllerId,
  sim,
  compactTopOffset = false,
  onUpdateSim,
  onClose,
  onZoomTo,
}) => {
  const [activeIcon, setActiveIcon] = useState<'none' | 'details' | 'control' | 'calibration'>('none');
  const info = getEquipmentInfo(controllerId, {
    flareLit: sim.highFlareLit || sim.lowFlareLit,
    sim,
  });
  const meta = CONTROLLER_META_MAP[controllerId] ?? CONTROLLER_META_MAP.lc_sep1_2502;
  const ctrl = sim.cvControllers[meta.cvId];
  const sep = sim.separators[meta.sepKey];

  const liveOpeningPct = meta.isPumpsGas
    ? Math.round(sim.pumpsGasCvOpening * 100)
    : meta.isGas
      ? Math.round(sep.gasCvOpening * 100)
      : Math.round(sep.oilCvOpening * 100);

  const liveSignalPsi = meta.isPumpsGas
    ? sim.pumpsGasSignalPsi
    : meta.isGas
      ? sep.gasSignalPsi
      : sep.levelSignalPsi;

  const toggleTab = (tab: 'details' | 'control' | 'calibration') => {
    setActiveIcon((prev) => (prev === tab ? 'none' : tab));
  };

  const patchCtrl = (patch: Partial<typeof ctrl>) => {
    onUpdateSim((prev) => updateCvController(prev, meta.cvId, patch));
  };

  return (
    <aside
      aria-label="مسيطر السيطرة الهوائي"
      className={`pointer-events-auto absolute right-2.5 left-2.5 sm:left-auto sm:w-[400px] z-20 flex flex-col overflow-hidden rounded-2xl border border-amber-500/70 bg-stone-900/96 shadow-2xl ${
        compactTopOffset
          ? 'top-[106px] md:top-[68px] max-h-[calc(100vh-13.5rem)]'
          : 'top-16 sm:top-[68px] max-h-[calc(100vh-11.5rem)]'
      }`}
    >
      {/* Header: Compact Name + Tag + Focus + Close */}
      <div className="flex items-start justify-between gap-2 px-3.5 pt-3 pb-2 border-b border-stone-800">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-stone-50 leading-snug">
            {info.nameAr}
          </h2>
          <div className="mt-0.5 text-[11px] font-mono-num text-amber-400">
            {info.tagCode}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onZoomTo(controllerId)}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 cursor-pointer"
            title="تقريب الكاميرا على المسيطر"
            aria-label="تقريب الكاميرا"
          >
            <Focus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3 Collapsed Icons Directly Under Name */}
      <div className="grid grid-cols-3 gap-1.5 border-b border-stone-800 bg-stone-950/65 px-3 py-2">
        <button
          type="button"
          onClick={() => toggleTab('details')}
          className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-xl border py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
            activeIcon === 'details'
              ? 'border-amber-400 bg-amber-500 text-stone-950'
              : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
          }`}
        >
          <Info className="h-4 w-4" />
          <span>التفاصيل</span>
        </button>

        <button
          type="button"
          onClick={() => toggleTab('control')}
          className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-xl border py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
            activeIcon === 'control'
              ? 'border-amber-400 bg-amber-500 text-stone-950'
              : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
          }`}
        >
          <Gauge className="h-4 w-4" />
          <span>التحكم</span>
        </button>

        <button
          type="button"
          onClick={() => toggleTab('calibration')}
          className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-xl border py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
            activeIcon === 'calibration'
              ? 'border-amber-400 bg-amber-500 text-stone-950'
              : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
          }`}
        >
          <Sliders className="h-4 w-4" />
          <span>المعايرة</span>
        </button>
      </div>

      {/* Expanded Section for Selected Icon Only */}
      {activeIcon !== 'none' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {activeIcon === 'details' && (
            <>
              <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 px-3 py-2 text-xs">
                <span className="text-stone-400">الحالة الحية</span>
                <span className="font-bold text-emerald-300">{info.statusLabel}</span>
              </div>

              <div>
                <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <Wrench className="h-3.5 w-3.5" />
                  <span>وظيفة هذا المسيطر</span>
                </div>
                <p className="text-xs text-stone-200 leading-relaxed">{info.functionAr}</p>
              </div>

              <div>
                <EquipmentCutawaySVG type={info.cutawayType} tagCode={info.tagCode} />
                <p className="mt-2 text-xs text-stone-300 leading-relaxed">{info.howItWorksAr}</p>
              </div>

              <dl className="space-y-1.5 border-t border-stone-800 pt-2.5 text-xs">
                {info.specs.map((sp, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2 rounded-lg bg-stone-950/70 px-2.5 py-1.5"
                  >
                    <dt className="text-stone-400 shrink-0">{sp.label}</dt>
                    <dd className="font-mono-num text-stone-100 text-left">{sp.value}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}

          {activeIcon === 'control' && (
            <div className="space-y-2.5 text-xs">
              <div className="grid grid-cols-3 gap-1.5 font-mono-num">
                <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2 text-center">
                  <div className="text-[10px] text-stone-400">
                    {meta.isGas ? 'الضغط الحي' : 'المستوى الحي'}
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-sky-300">
                    {meta.isGas ? `${sep.pressure.toFixed(1)}` : `${sep.level.toFixed(1)}/60`}
                  </div>
                </div>
                <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2 text-center">
                  <div className="text-[10px] text-stone-400">إشارة الخرج</div>
                  <div className="mt-0.5 text-xs font-bold text-amber-300">
                    {liveSignalPsi.toFixed(1)} psi
                  </div>
                </div>
                <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2 text-center">
                  <div className="text-[10px] text-stone-400">فتحة الصمام</div>
                  <div className="mt-0.5 text-xs font-bold text-emerald-300">
                    {liveOpeningPct}%
                  </div>
                </div>
              </div>

              {!meta.isGas && (
                <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
                  <div>
                    <div className="font-bold text-stone-100">عزل الطوافة (Float)</div>
                    <div className="text-[11px] text-stone-400">
                      {sep.floatIsolated
                        ? 'الطوافة معزولة — لا يستجيب لتغير المستوى'
                        : 'في الخدمة — متصل بالعازلة'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSim((p) => ({
                        ...p,
                        separators: {
                          ...p.separators,
                          [meta.sepKey]: {
                            ...p.separators[meta.sepKey],
                            floatIsolated: !p.separators[meta.sepKey].floatIsolated,
                          },
                        },
                      }))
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

              {/* Auto / Manual Loop Mode */}
              <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
                <div>
                  <div className="font-bold text-stone-100">نمط عمل الحلقة</div>
                  <div className="text-[11px] text-stone-400">
                    {ctrl.autoMode
                      ? 'تلقائي حسب نقطة الضبط (Setpoint)'
                      : 'تحكم يدوي مباشر بالصمام التابع'}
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
                <div className="rounded-xl border border-amber-700/60 bg-amber-950/25 p-3 space-y-1.5">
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

              {/* Setpoint + Proportional Band + Reset */}
              <div className="rounded-xl border border-stone-800 bg-stone-950/80 p-3 space-y-3">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-semibold text-stone-200">
                      نقطة الضبط (Set Point)
                    </span>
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
                    <span className="font-semibold text-stone-200">
                      نطاق التناسب (Proportional Band)
                    </span>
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
                    <span className="font-semibold text-stone-200">
                      الإرجاع التكاملي (Reset)
                    </span>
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
              contextNoteAr={`معايرة خاصة بهذا المسيطر فقط (${info.tagCode}) — ضبط الصفر (3 psi) والمدى (15 psi) وفق إجراء المحطة.`}
            />
          )}
        </div>
      )}
    </aside>
  );
};

/* ============================================================================
 * 6. Float Chamber & Level Gauge Glass Compact Popup
 * ==========================================================================*/
interface FloatAndGaugePopupProps {
  equipmentId: string;
  sim: SimulationState;
  compactTopOffset?: boolean;
  onUpdateSim: (updater: (prev: SimulationState) => SimulationState) => void;
  onClose: () => void;
  onZoomTo: (id: string) => void;
}

export const FloatAndGaugePopup: React.FC<FloatAndGaugePopupProps> = ({
  equipmentId,
  sim,
  compactTopOffset = false,
  onUpdateSim,
  onClose,
  onZoomTo,
}) => {
  const [activeIcon, setActiveIcon] = useState<'none' | 'details' | 'control' | 'calibration'>('none');
  const isFloat = equipmentId.endsWith('_float');
  const sepKey = equipmentId.replace(isFloat ? '_float' : '_gauge_glass', '') as SeparatorId;
  const sep = sim.separators[sepKey] ?? sim.separators.sep_1;
  const info = getEquipmentInfo(equipmentId, {
    flareLit: sim.highFlareLit || sim.lowFlareLit,
    sim,
  });

  const toggleTab = (tab: 'details' | 'control' | 'calibration') => {
    setActiveIcon((prev) => (prev === tab ? 'none' : tab));
  };

  const updateSep = (patch: Partial<typeof sep>) =>
    onUpdateSim((p) => ({
      ...p,
      separators: {
        ...p.separators,
        [sepKey]: { ...p.separators[sepKey], ...patch },
      },
    }));

  const calModuleId: CalibrationModuleId =
    sepKey === 'sep_3' ? 'masoneilan_12813' : 'wet_cal_2502';

  return (
    <aside
      aria-label={isFloat ? 'غرفة الطوافة' : 'مبين المستوى الزجاجي'}
      className={`pointer-events-auto absolute right-2.5 left-2.5 sm:left-auto sm:w-[400px] z-20 flex flex-col overflow-hidden rounded-2xl border border-amber-500/70 bg-stone-900/96 shadow-2xl ${
        compactTopOffset
          ? 'top-[106px] md:top-[68px] max-h-[calc(100vh-13.5rem)]'
          : 'top-16 sm:top-[68px] max-h-[calc(100vh-11.5rem)]'
      }`}
    >
      {/* Compact Header */}
      <div className="flex items-start justify-between gap-2 px-3.5 pt-3 pb-2 border-b border-stone-800">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-stone-50 leading-snug">
            {info.nameAr}
          </h2>
          <div className="mt-0.5 text-[11px] font-mono-num text-amber-400">
            {info.tagCode}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onZoomTo(equipmentId)}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 cursor-pointer"
            title="تقريب الكاميرا"
            aria-label="تقريب الكاميرا"
          >
            <Focus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Collapsed Icons Row */}
      <div
        className={`grid gap-1.5 border-b border-stone-800 bg-stone-950/65 px-3 py-2 ${
          isFloat ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        <button
          type="button"
          onClick={() => toggleTab('details')}
          className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-xl border py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
            activeIcon === 'details'
              ? 'border-amber-400 bg-amber-500 text-stone-950'
              : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
          }`}
        >
          <Info className="h-4 w-4" />
          <span>التفاصيل</span>
        </button>

        <button
          type="button"
          onClick={() => toggleTab('control')}
          className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-xl border py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
            activeIcon === 'control'
              ? 'border-amber-400 bg-amber-500 text-stone-950'
              : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
          }`}
        >
          <Gauge className="h-4 w-4" />
          <span>{isFloat ? 'العزل والتحكم' : 'القراءة والعزل'}</span>
        </button>

        {isFloat && (
          <button
            type="button"
            onClick={() => toggleTab('calibration')}
            className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-xl border py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
              activeIcon === 'calibration'
                ? 'border-amber-400 bg-amber-500 text-stone-950'
                : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
            }`}
          >
            <Sliders className="h-4 w-4" />
            <span>المعايرة</span>
          </button>
        )}
      </div>

      {/* Expanded Section for Selected Icon Only */}
      {activeIcon !== 'none' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
          {activeIcon === 'details' && (
            <>
              <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 px-3 py-2">
                <span className="text-stone-400">الحالة الحية</span>
                <span className="font-bold text-emerald-300">{info.statusLabel}</span>
              </div>

              <div>
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-amber-300">
                  <Wrench className="h-3.5 w-3.5" />
                  <span>الوظيفة الهندسية</span>
                </div>
                <p className="text-stone-200 leading-relaxed">{info.functionAr}</p>
              </div>

              <div>
                <EquipmentCutawaySVG type={info.cutawayType} tagCode={info.tagCode} />
                <p className="mt-2 text-stone-300 leading-relaxed">{info.howItWorksAr}</p>
              </div>

              <dl className="space-y-1.5 border-t border-stone-800 pt-2.5">
                {info.specs.map((sp, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2 rounded-lg bg-stone-950/70 px-2.5 py-1.5"
                  >
                    <dt className="text-stone-400 shrink-0">{sp.label}</dt>
                    <dd className="font-mono-num text-stone-100 text-left">{sp.value}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}

          {activeIcon === 'control' && (
            <div className="space-y-2.5">
              <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-stone-400">قراءة المستوى الحالية</span>
                  <span className="font-mono-num text-sm font-bold text-red-400">
                    {sep.level.toFixed(1)} / 60
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-800">
                  <div
                    className="h-full rounded-full bg-red-500 transition-all"
                    style={{ width: `${Math.min(100, Math.max(4, (sep.level / 60) * 100))}%` }}
                  />
                </div>
              </div>

              {isFloat ? (
                <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
                  <div>
                    <div className="font-bold text-stone-100">عزل الطوافة (قبل/بعد)</div>
                    <div className="text-[11px] text-stone-400">
                      {sep.floatIsolated
                        ? 'معزولة بالصمامين اليدويين — جاهزة للتفريغ والمعايرة'
                        : 'في الخدمة — تستشعر مستوى النفط'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateSep({ floatIsolated: !sep.floatIsolated })}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-bold cursor-pointer ${
                      sep.floatIsolated
                        ? 'bg-red-600 text-stone-50'
                        : 'border border-stone-700 bg-stone-800 text-emerald-300'
                    }`}
                  >
                    {sep.floatIsolated ? (
                      <ToggleLeft className="h-4 w-4" />
                    ) : (
                      <ToggleRight className="h-4 w-4" />
                    )}
                    <span>{sep.floatIsolated ? 'معزولة' : 'متصلة'}</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
                  <div>
                    <div className="font-bold text-stone-100">صماما عزل المبين الزجاجي</div>
                    <div className="text-[11px] text-stone-400">
                      {sep.gaugeGlassOpen
                        ? 'مفتوحان — القراءة مطابقة لمستوى العازلة'
                        : 'معزولان للصيانة أو التنظيف'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateSep({ gaugeGlassOpen: !sep.gaugeGlassOpen })}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-bold cursor-pointer ${
                      sep.gaugeGlassOpen
                        ? 'border border-stone-700 bg-stone-800 text-emerald-300'
                        : 'bg-red-600 text-stone-50'
                    }`}
                  >
                    {sep.gaugeGlassOpen ? (
                      <ToggleRight className="h-4 w-4" />
                    ) : (
                      <ToggleLeft className="h-4 w-4" />
                    )}
                    <span>{sep.gaugeGlassOpen ? 'مفتوح' : 'معزول'}</span>
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
                <div>
                  <div className="font-bold text-stone-100">صمام التصريف السفلي (Drain)</div>
                  <div className="text-[11px] text-stone-400">
                    يُفتح لتفريغ السائل قبل المعايرة أو للتنظيف
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSim((p) =>
                      setManualValveOpening(p, `${sepKey}_drain_valve`, sep.drainOpen ? 0 : 1),
                    )
                  }
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-bold cursor-pointer ${
                    sep.drainOpen
                      ? 'bg-amber-500 text-stone-950'
                      : 'border border-stone-700 bg-stone-800 text-stone-200'
                  }`}
                >
                  <span>{sep.drainOpen ? 'مفتوح' : 'مغلق'}</span>
                </button>
              </div>
            </div>
          )}

          {activeIcon === 'calibration' && isFloat && (
            <CalibrationPanel
              key={equipmentId}
              initialModuleId={calModuleId}
              singleModuleOnly={true}
              deviceHeaderAr={info.nameAr}
              contextNoteAr={`معايرة الطوافة بالگاز (${info.tagCode}) عبر عزل الصمامين، تفريغ الـ Drain، وضبط 3–15 psi.`}
            />
          )}
        </div>
      )}
    </aside>
  );
};
