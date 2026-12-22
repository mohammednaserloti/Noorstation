import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Flame,
  Focus,
  Info,
  PauseCircle,
  RotateCcw,
  Sliders,
  ToggleLeft,
  ToggleRight,
  Wrench,
  X,
} from 'lucide-react';
import {
  EquipmentInfo,
  SeparatorId,
  SimulationState,
} from '../scene/types';
import {
  operatePlcControl,
  setManualValveOpening,
  setPowerStationBreaker,
  setSeparatorFloatValve,
  setSeparatorGaugeGlassValve,
} from '../simulation/stationSimulation';
import { CalibrationModuleId } from '../data/calibrationModules';
import { resolveControllerManualByEquipmentId } from '../data/controllerManuals';
import { GuidedCalibrationSession } from '../data/guidedCalibrationSteps';
import { EquipmentCutawaySVG } from './EquipmentCutawaySVG';
import { CalibrationPanel } from './CalibrationPanel';
import { ControllerAnnotatedDiagram } from './ControllerAnnotatedDiagram';
import { PlcUpsAndPowerPanel } from './PlcUpsAndPowerPanel';

interface EquipmentInspectorProps {
  info: EquipmentInfo;
  sim: SimulationState;
  compactTopOffset?: boolean;
  onUpdateSim: (updater: (prev: SimulationState) => SimulationState) => void;
  onClose: () => void;
  onZoomTo: (equipmentId: string) => void;
  onFocusCalibrationTarget?: (equipmentId: string) => void;
  onStartGuidedCalibration?: (opts: { deviceId: string; moduleId: CalibrationModuleId }) => void;
  pausedCalibration?: GuidedCalibrationSession | null;
  onResumeGuidedCalibration?: () => void;
  onEnterElectricalRoom?: () => void;
  onOpenControlWindow?: () => void;
  onOpenRuhrModal?: (tab?: 'info' | 'steps' | 'circuit') => void;
  onEnterPlcRoom?: () => void;
  onOpenPlcWindow?: () => void;
  onEnterPowerStation?: () => void;
}

type InspectorTab = 'none' | 'info' | 'control' | 'calibration';
type ValveTrainKey = keyof SimulationState['valveTrains'];

function resolveDefaultCalibrationModule(id: string): {
  moduleId: CalibrationModuleId;
  note?: string;
} {
  if (id.includes('12813') || id.startsWith('sep_3')) {
    return {
      moduleId: 'masoneilan_12813',
      note: 'معايرة المستوى بالگاز لمسيطر Masoneilan 12813 (Direct) على العازلة S3 وتأثيره على صمام غاز المضخات.',
    };
  }
  if (id.startsWith('pc_')) {
    return {
      moduleId: 'pressure_4150k',
      note: 'معايرة مسيطر الضغط Fisher 4160/4150K المرتبط بصمام الغاز Air To Close باستخدام مصدر ضغط جاف 0–1000 psi.',
    };
  }
  if (id.includes('_cv')) {
    return {
      moduleId: 'positioner_3582',
      note: 'معايرة متموضع الصمام Fisher 3582 Positioner لضمان تطابق فتحة الساق مع إشارة 3–15 psi.',
    };
  }
  if (id.includes('2503') || id.startsWith('sep_1') || id.startsWith('sep1')) {
    return {
      moduleId: 'level_2503',
      note: 'معايرة مسيطر المستوى بالگاز Fisher 2500/2503 عبر عزل الطوافة، تفريغ النفط من الـ Drain، وضبط الصفر والمدى.',
    };
  }
  return {
    moduleId: 'wet_cal_2502',
    note: 'أهم معايرة عملية: معايرة المستوى بالگاز Fisher 2502 عبر عزل الطوافة، تفريغ النفط من الـ Drain، ثم ضبط الصفر (3 psi) والمدى (15 psi).',
  };
}

function resolveValveTrainKey(rawId: string): ValveTrainKey | null {
  if (rawId.startsWith('pumps_gas')) return 'pumps_gas';
  if (rawId.startsWith('test_oil_train')) return 'test_oil';
  if (rawId.startsWith('sep1_oil_train')) return 'sep1_oil';
  if (rawId.startsWith('sep2_oil_train')) return 'sep2_oil';
  if (rawId.startsWith('sep_test_gas_train')) return 'test_gas';
  if (rawId.startsWith('sep_1_gas_train')) return 'sep1_gas';
  if (rawId.startsWith('sep_2_gas_train')) return 'sep2_gas';
  return null;
}

function resolveSeparatorId(rawId: string): SeparatorId | null {
  if (rawId.endsWith('_psv')) return null;
  if (rawId.startsWith('sep_test') || rawId.includes('test_2502') || rawId.includes('pc_test')) {
    return 'sep_test';
  }
  if (rawId.startsWith('sep_1') || rawId.includes('sep1_2503') || rawId.includes('pc_sep1')) {
    return 'sep_1';
  }
  if (rawId.startsWith('sep_2') || rawId.includes('sep2_2502') || rawId.includes('pc_sep2')) {
    return 'sep_2';
  }
  if (rawId.startsWith('sep_3') || rawId.includes('sep3_12813')) {
    return 'sep_3';
  }
  return null;
}

function equipmentHasControls(
  id: string,
  trainKey: ValveTrainKey | null,
  sepKey: SeparatorId | null,
): boolean {
  if (id.endsWith('_psv')) return true;
  if (trainKey || sepKey) return true;
  if (id === 'manifold' || id.startsWith('manifold_') || id.startsWith('well_')) return true;
  if (id.startsWith('test_pd_')) return true;
  if (id === 'high_flare' || id === 'low_flare') return true;
  if (
    id === 'pump_a' ||
    id === 'pump_b' ||
    id === 'pump_c' ||
    id === 'export_metering_pd' ||
    id === 'export_line_valve' ||
    id === 'roher_pump'
  ) {
    return true;
  }
  if (id === 'scrubber' || id === 'sump_pit') return true;
  if (
    id === 'elec_building' ||
    id === 'gen_a' ||
    id === 'gen_b' ||
    id === 'comp_a' ||
    id === 'comp_b' ||
    id === 'comp_diesel' ||
    id === 'air_tank' ||
    id === 'power_station' ||
    id === 'inst_building' ||
    id === 'flow_tank_a' ||
    id === 'flow_tank_b' ||
    id === 'water_seal_drum' ||
    id === 'p101a' ||
    id === 'p101b' ||
    id === 'p102a' ||
    id === 'p102b' ||
    /^mov_00[1-9]$/.test(id)
  ) {
    return true;
  }
  return false;
}

export const EquipmentInspector: React.FC<EquipmentInspectorProps> = ({
  info,
  sim,
  onUpdateSim,
  onClose,
  onZoomTo,
  onFocusCalibrationTarget,
  onStartGuidedCalibration,
  pausedCalibration,
  onResumeGuidedCalibration,
  onEnterElectricalRoom,
  onOpenControlWindow,
  onOpenRuhrModal,
  onEnterPlcRoom,
  onOpenPlcWindow,
  onEnterPowerStation,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<InspectorTab>('info');
  const [plcNotice, setPlcNotice] = useState<string | null>(null);

  const toggleTab = (next: Exclude<InspectorTab, 'none'>) => {
    setTab(next);
  };

  const statusIcon =
    info.statusTone === 'active' ? (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
    ) : info.statusTone === 'standby' ? (
      <PauseCircle className="h-4 w-4 shrink-0 text-amber-400" />
    ) : info.statusTone === 'off' ? (
      <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
    ) : (
      <Eye className="h-4 w-4 shrink-0 text-sky-400" />
    );

  const statusToneClasses =
    info.statusTone === 'active'
      ? 'border-emerald-800/70 bg-emerald-950/60 text-emerald-200'
      : info.statusTone === 'standby'
        ? 'border-amber-800/70 bg-amber-950/60 text-amber-200'
        : info.statusTone === 'off'
          ? 'border-red-800/70 bg-red-950/60 text-red-200'
          : 'border-sky-800/70 bg-sky-950/60 text-sky-200';

  const calDefaults = resolveDefaultCalibrationModule(info.id);
  const trainKey = resolveValveTrainKey(info.id);
  const sepKey = resolveSeparatorId(info.id);
  const hasControls = equipmentHasControls(info.id, trainKey, sepKey);
  const hasCalibration =
    Boolean(trainKey || sepKey) ||
    info.id.includes('12813') ||
    info.id.startsWith('pc_') ||
    info.id.includes('_cv');

  const renderToggleRow = (
    label: string,
    sub: string,
    active: boolean,
    onToggle: () => void,
    activeLabel = 'مفتوح / يعمل',
    inactiveLabel = 'مغلق / متوقف',
  ) => (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-stone-800 bg-stone-950/75 p-2.5">
      <div className="min-w-0">
        <div className="text-xs font-bold text-stone-100">{label}</div>
        <div className="text-[11px] text-stone-400">{sub}</div>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
          active
            ? 'border-emerald-600/80 bg-emerald-950/70 text-emerald-200 hover:bg-emerald-900/70'
            : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
        }`}
      >
        {active ? (
          <ToggleRight className="h-4 w-4 text-emerald-400" />
        ) : (
          <ToggleLeft className="h-4 w-4 text-stone-400" />
        )}
        <span>{active ? activeLabel : inactiveLabel}</span>
      </button>
    </div>
  );

  const renderControls = () => {
    const id = info.id;

    // 0. Safety Relief Valves (PSV): ONLY set pressure control!
    if (id.endsWith('_psv')) {
      const psvSepKey = id.replace('_psv', '') as SeparatorId;
      const sep = sim.separators[psvSepKey] ?? sim.separators.sep_1;
      const isLow = psvSepKey === 'sep_3';
      return (
        <div className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-2 font-mono-num">
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 text-center">
              <div className="text-[10px] text-stone-400">ضغط العازلة الحالي</div>
              <div className="mt-0.5 text-sm font-bold text-sky-300">
                {sep.pressure.toFixed(1)} kg/cm²
              </div>
            </div>
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 text-center">
              <div className="text-[10px] text-stone-400">حالة الـ PSV</div>
              <div className={`mt-0.5 text-sm font-bold ${sep.psvOpen ? 'text-red-400' : 'text-emerald-300'}`}>
                {sep.psvOpen ? 'مفتوح ينفّس!' : 'مغلق'}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-stone-800 bg-stone-950/80 p-3 space-y-2">
            <div className="flex justify-between">
              <span className="font-bold text-stone-100">قيمة ضغط ضبط الأمان (Set Pressure)</span>
              <span className="font-mono-num font-bold text-amber-300">
                {sep.psvSetPressure.toFixed(1)} kg/cm²
              </span>
            </div>
            <input
              type="range"
              min={isLow ? 0.5 : 4}
              max={isLow ? 6 : 18}
              step={0.5}
              value={sep.psvSetPressure}
              onChange={(e) => {
                const nextP = Number(e.target.value);
                onUpdateSim((p) => ({
                  ...p,
                  separators: {
                    ...p.separators,
                    [psvSepKey]: { ...p.separators[psvSepKey], psvSetPressure: nextP },
                  },
                }));
              }}
              className="w-full accent-amber-500 cursor-pointer"
            />
            <p className="text-[11px] text-stone-400">
              عندما يتجاوز ضغط العازلة هذه القيمة يفتح صمام الأمان تلقائياً لتصريف الغاز نحو {isLow ? 'Low Flare' : 'High Flare'}.
            </p>
          </div>
        </div>
      );
    }

    // 1A. Individual Well (show ONLY that well's 2 valves: Test & S1)
    if (id.startsWith('well_')) {
      const match = id.match(/^well_(\d+)/);
      const wellNum = match ? Number(match[1]) : 1;
      const w = sim.wells.find((x) => x.wellNumber === wellNum) ?? sim.wells[0];
      const tPct = Math.round(w.testValveOpen * 100);
      const sPct = Math.round(w.s1ValveOpen * 100);

      return (
        <div className="space-y-2.5">
          {renderToggleRow(
            `صمام خط الاختبار (Test) للبئر #${String(w.wellNumber).padStart(2, '0')}`,
            'يوجّه إنتاج هذا البئر نحو عازلة الاختبار (Test)',
            tPct > 4,
            () =>
              onUpdateSim((p) =>
                setManualValveOpening(p, `well_${w.wellNumber}_test_valve`, tPct > 4 ? 0 : 1),
              ),
            `مفتوح (${tPct}%)`,
            'مغلق',
          )}
          {renderToggleRow(
            `صمام خط الإنتاج (S1) للبئر #${String(w.wellNumber).padStart(2, '0')}`,
            'يوجّه إنتاج هذا البئر نحو خط الإنتاج الرئيسي (S1)',
            sPct > 4,
            () =>
              onUpdateSim((p) =>
                setManualValveOpening(p, `well_${w.wellNumber}_s1_valve`, sPct > 4 ? 0 : 1),
              ),
            `مفتوح (${sPct}%)`,
            'مغلق',
          )}
        </div>
      );
    }

    // 1B. Manifold Skid (18 wells, 2 valves each: Test & S1)
    if (id === 'manifold' || id.startsWith('manifold_')) {
      const testCount = sim.wells.filter((w) => w.testValveOpen > 0.04).length;
      const prodCount = sim.wells.filter((w) => w.s1ValveOpen > 0.04).length;
      const closedCount = sim.wells.filter((w) => w.testValveOpen <= 0.04 && w.s1ValveOpen <= 0.04).length;

      return (
        <div className="space-y-3">
          <div className="rounded-xl border border-amber-800/60 bg-amber-950/30 p-2.5 text-xs text-amber-200">
            لكل بئر من الآبار الـ 18 صمامان مستقلان: صمام لخط الاختبار (Test) وصمام لخط الإنتاج (S1).
            <div className="mt-1 font-mono-num text-[11px] text-stone-300">
              مفتوح نحو S1: {prodCount} · مفتوح نحو Test: {testCount} · مغلق كلياً: {closedCount}
            </div>
          </div>

          <div className="space-y-2">
            {renderToggleRow(
              'صمام المني فولد الرئيسي إلى Test',
              'يغذي عازلة الاختبار Test بضغط 10 kg/cm²',
              sim.manifoldToTestOpen,
              () =>
                onUpdateSim((p) =>
                  setManualValveOpening(p, 'manifold_to_test_valve', p.manifoldToTestOpen ? 0 : 1),
                ),
              'مفتوح',
              'مغلق',
            )}
            {renderToggleRow(
              'صمام المني فولد الرئيسي إلى S1 مباشرة',
              'يتجاوز عازلة Test ويغذي S1 مباشرة',
              sim.manifoldToSep1Open,
              () =>
                onUpdateSim((p) =>
                  setManualValveOpening(p, 'manifold_to_sep1_valve', p.manifoldToSep1Open ? 0 : 1),
                ),
              'مفتوح',
              'مغلق',
            )}
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() =>
                onUpdateSim((p) => {
                  let next = p;
                  for (let i = 1; i <= 18; i++) {
                    next = setManualValveOpening(next, `well_${i}_test_valve`, i === 1 ? 1 : 0);
                    next = setManualValveOpening(next, `well_${i}_s1_valve`, i === 1 ? 0 : 1);
                  }
                  return next;
                })
              }
              className="flex-1 rounded-lg border border-stone-700 bg-stone-800 py-2 text-[11px] font-bold text-stone-200 hover:bg-stone-700 cursor-pointer"
            >
              الوضع القياسي (بئر 1 لـ Test)
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSim((p) => {
                  let next = p;
                  for (let i = 1; i <= 18; i++) {
                    next = setManualValveOpening(next, `well_${i}_test_valve`, 0);
                    next = setManualValveOpening(next, `well_${i}_s1_valve`, 0);
                  }
                  return next;
                })
              }
              className="flex-1 rounded-lg border border-red-800/70 bg-red-950/60 py-2 text-[11px] font-bold text-red-200 hover:bg-red-900/60 cursor-pointer"
            >
              إغلاق كل صمامات الآبار
            </button>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-1.5 pl-1">
            {sim.wells.map((w) => {
              const tPct = Math.round(w.testValveOpen * 100);
              const sPct = Math.round(w.s1ValveOpen * 100);
              return (
                <div
                  key={w.wellNumber}
                  className="flex items-center justify-between gap-2 rounded-xl border border-stone-800 bg-stone-950/75 px-2.5 py-2 text-xs"
                >
                  <span className="font-mono-num font-bold text-amber-300">
                    بئر #{String(w.wellNumber).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSim((p) =>
                          setManualValveOpening(
                            p,
                            `well_${w.wellNumber}_test_valve`,
                            tPct > 4 ? 0 : 1,
                          ),
                        )
                      }
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        tPct > 4
                          ? 'border-amber-500 bg-amber-500 text-stone-950'
                          : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                      }`}
                    >
                      صمام Test: {tPct > 4 ? `${tPct}%` : 'مغلق'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSim((p) =>
                          setManualValveOpening(
                            p,
                            `well_${w.wellNumber}_s1_valve`,
                            sPct > 4 ? 0 : 1,
                          ),
                        )
                      }
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        sPct > 4
                          ? 'border-emerald-600 bg-emerald-600 text-stone-950'
                          : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                      }`}
                    >
                      صمام S1: {sPct > 4 ? `${sPct}%` : 'مغلق'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // 2. Test PD Meter (Reset Counter button only — details are in Details tab)
    if (id.startsWith('test_pd_')) {
      return (
        <div className="space-y-2.5 text-xs">
          <button
            type="button"
            onClick={() => onUpdateSim((p) => ({ ...p, testPdTotalM3: 0 }))}
            className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 font-bold text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            <span>تصفير العداد</span>
          </button>
          <p className="text-[11px] text-stone-400 text-center">
            باقي قراءات الجريان والتفاصيل موجودة في تبويب «التفاصيل».
          </p>
        </div>
      );
    }

    // 3. Control Valve Trains (Oil ATO / Gas ATC / Block / Bypass)
    if (trainKey) {
      const vt = sim.valveTrains[trainKey];
      const isOil = trainKey.endsWith('_oil');
      const isPumpsGas = trainKey === 'pumps_gas';
      const liveOpening = isPumpsGas
        ? Math.round(sim.pumpsGasCvOpening * 100)
        : trainKey === 'test_oil'
          ? Math.round(sim.separators.sep_test.oilCvOpening * 100)
          : trainKey === 'sep1_oil'
            ? Math.round(sim.separators.sep_1.oilCvOpening * 100)
            : trainKey === 'sep2_oil'
              ? Math.round(sim.separators.sep_2.oilCvOpening * 100)
              : trainKey === 'test_gas'
                ? Math.round(sim.separators.sep_test.gasCvOpening * 100)
                : trainKey === 'sep1_gas'
                  ? Math.round(sim.separators.sep_1.gasCvOpening * 100)
                  : Math.round(sim.separators.sep_2.gasCvOpening * 100);

      const updateTrain = (patch: Partial<typeof vt>) =>
        onUpdateSim((p) => ({
          ...p,
          valveTrains: {
            ...p.valveTrains,
            [trainKey]: { ...p.valveTrains[trainKey], ...patch },
          },
        }));

      return (
        <div className="space-y-2.5">
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-stone-400">نوع الأمان</span>
              <span className="font-bold text-amber-300">
                {isOil || isPumpsGas ? 'Air To Open (ATO)' : 'Air To Close (ATC)'}
              </span>
            </div>
            <div className="mt-1 flex justify-between font-mono-num">
              <span className="text-stone-400">فتحة الصمام الحالية</span>
              <span className="font-bold text-emerald-300">{liveOpening}%</span>
            </div>
          </div>

          {renderToggleRow(
            'صمام العزل اليدوي قبل الصمام (Upstream Block)',
            'يُغلق فقط بعد فتح صمام الباي باص',
            vt.upBlockOpen,
            () => updateTrain({ upBlockOpen: !vt.upBlockOpen }),
            'مفتوح',
            'مغلق',
          )}
          {renderToggleRow(
            'صمام العزل اليدوي بعد الصمام (Downstream Block)',
            'عزل مخرج صمام السيطرة للصيانة',
            vt.downBlockOpen,
            () => updateTrain({ downBlockOpen: !vt.downBlockOpen }),
            'مفتوح',
            'مغلق',
          )}

          {renderToggleRow(
            'صمام المسار الجانبي (Manual Bypass Valve)',
            'يسمح بتمرير الجريان يدوياً عند عزل صمام السيطرة',
            vt.bypassOpen,
            () => updateTrain({ bypassOpen: !vt.bypassOpen }),
            'مفتوح',
            'مغلق',
          )}

          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-stone-100">التحكم اليدوي بفتحة الصمام (Manual Override)</span>
              <button
                type="button"
                onClick={() => updateTrain({ manualCvOverride: null })}
                className={`rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer ${
                  vt.manualCvOverride === null
                    ? 'bg-emerald-600 text-stone-950'
                    : 'bg-stone-800 text-amber-300 hover:bg-stone-700'
                }`}
              >
                {vt.manualCvOverride === null ? 'تلقائي (AUTO)' : 'إرجاع للتلقائي'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={
                vt.manualCvOverride !== null
                  ? Math.round(vt.manualCvOverride * 100)
                  : liveOpening
              }
              onChange={(e) =>
                updateTrain({ manualCvOverride: Number(e.target.value) / 100 })
              }
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>
        </div>
      );
    }

    // 4. Separators, Gauge Glass, Float Chamber, Level/Pressure Controllers
    if (sepKey) {
      const s = sim.separators[sepKey];
      const updateSep = (patch: Partial<typeof s>) =>
        onUpdateSim((p) => ({
          ...p,
          separators: {
            ...p.separators,
            [sepKey]: { ...p.separators[sepKey], ...patch },
          },
        }));

      const oilTrainKey: ValveTrainKey | null =
        sepKey === 'sep_test'
          ? 'test_oil'
          : sepKey === 'sep_1'
            ? 'sep1_oil'
            : sepKey === 'sep_2'
              ? 'sep2_oil'
              : null;

      return (
        <div className="space-y-2.5">
          {/* Live Separator Metrics */}
          <div className="grid grid-cols-3 gap-1.5 text-center font-mono-num text-xs">
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2">
              <div className="text-[10px] text-stone-400">المستوى (0–60)</div>
              <div className="mt-0.5 text-sm font-bold text-amber-300">{s.level.toFixed(1)}</div>
            </div>
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2">
              <div className="text-[10px] text-stone-400">الضغط (PI)</div>
              <div className="mt-0.5 text-sm font-bold text-sky-300">{s.pressure.toFixed(1)}</div>
            </div>
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2">
              <div className="text-[10px] text-stone-400">الحرارة (TI)</div>
              <div className="mt-0.5 text-sm font-bold text-emerald-300">{s.temp.toFixed(0)}°C</div>
            </div>
          </div>

          {sepKey === 'sep_test' &&
            renderToggleRow(
              'وضع الاختبار (Test Separator)',
              'تشغيل أو عزل خط الاختبار عن المني فولد',
              sim.testActive,
              () => onUpdateSim((p) => ({ ...p, testActive: !p.testActive })),
              'في الخدمة',
              'معزولة',
            )}

          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 space-y-2 text-xs">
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
                  تحذير: أغلق الصمامين العلوي والسفلي أولاً قبل فتح الـ Drain وإلا سيتسرب النفط وتفرغ العازلة!
                </span>
              </div>
            )}
            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() =>
                  onUpdateSim((p) =>
                    setSeparatorGaugeGlassValve(p, sepKey, 'top', !s.gaugeGlassTopValveOpen),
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
                    setSeparatorGaugeGlassValve(p, sepKey, 'bottom', !s.gaugeGlassBottomValveOpen),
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
                    setSeparatorGaugeGlassValve(p, sepKey, 'drain', !s.gaugeGlassDrainOpen),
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

          {renderToggleRow(
            'صماما عزل الطوافة (Float Isolation Valves)',
            'يُغلقان قبل وأسفل الطوافة عند المعايرة بالگاز أو الصيانة',
            !s.floatIsolated,
            () =>
              onUpdateSim((p) => {
                const openNext = s.floatIsolated;
                const s1 = setSeparatorFloatValve(p, sepKey, 'top', openNext);
                return setSeparatorFloatValve(s1, sepKey, 'bottom', openNext);
              }),
            'بالخدمة (مفتوح)',
            'معزولة',
          )}

          {renderToggleRow(
            'صمام التصريف السفلي (Drain Valve)',
            'تصريف الماء أو النفط المحصور إلى حوض المُعدة',
            s.drainOpen,
            () => updateSep({ drainOpen: !s.drainOpen }),
            'مفتوح',
            'مغلق',
          )}

          {/* Setpoint Sliders */}
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-3 space-y-2.5 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-stone-300">نقطة ضبط المستوى (Level Setpoint)</span>
                <span className="font-mono-num font-bold text-amber-300">
                  {s.levelSetpoint.toFixed(0)} / 60
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={55}
                step={1}
                value={s.levelSetpoint}
                onChange={(e) => updateSep({ levelSetpoint: Number(e.target.value) })}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            {sepKey !== 'sep_3' && (
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-stone-300">نقطة ضبط الضغط (4150K Setpoint)</span>
                  <span className="font-mono-num font-bold text-sky-300">
                    {s.pressureSetpoint.toFixed(1)} kg/cm²
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={14}
                  step={0.5}
                  value={s.pressureSetpoint}
                  onChange={(e) => updateSep({ pressureSetpoint: Number(e.target.value) })}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>
            )}
          </div>

          {oilTrainKey && (
            <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 space-y-1.5">
              <div className="text-[11px] font-bold text-stone-300">
                صمامات خط خروج النفط من {sepKey.toUpperCase()}
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSim((p) => ({
                      ...p,
                      valveTrains: {
                        ...p.valveTrains,
                        [oilTrainKey]: {
                          ...p.valveTrains[oilTrainKey],
                          upBlockOpen: !p.valveTrains[oilTrainKey].upBlockOpen,
                        },
                      },
                    }))
                  }
                  className={`rounded-lg border py-1.5 font-bold cursor-pointer ${
                    sim.valveTrains[oilTrainKey].upBlockOpen
                      ? 'border-emerald-700 bg-emerald-950/70 text-emerald-200'
                      : 'border-red-700 bg-red-950/70 text-red-200'
                  }`}
                >
                  قبل: {sim.valveTrains[oilTrainKey].upBlockOpen ? 'مفتوح' : 'مغلق'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSim((p) => ({
                      ...p,
                      valveTrains: {
                        ...p.valveTrains,
                        [oilTrainKey]: {
                          ...p.valveTrains[oilTrainKey],
                          downBlockOpen: !p.valveTrains[oilTrainKey].downBlockOpen,
                        },
                      },
                    }))
                  }
                  className={`rounded-lg border py-1.5 font-bold cursor-pointer ${
                    sim.valveTrains[oilTrainKey].downBlockOpen
                      ? 'border-emerald-700 bg-emerald-950/70 text-emerald-200'
                      : 'border-red-700 bg-red-950/70 text-red-200'
                  }`}
                >
                  بعد: {sim.valveTrains[oilTrainKey].downBlockOpen ? 'مفتوح' : 'مغلق'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSim((p) => ({
                      ...p,
                      valveTrains: {
                        ...p.valveTrains,
                        [oilTrainKey]: {
                          ...p.valveTrains[oilTrainKey],
                          bypassOpen: !p.valveTrains[oilTrainKey].bypassOpen,
                        },
                      },
                    }))
                  }
                  className={`rounded-lg border py-1.5 font-bold cursor-pointer ${
                    sim.valveTrains[oilTrainKey].bypassOpen
                      ? 'border-amber-500 bg-amber-950/70 text-amber-200'
                      : 'border-stone-700 bg-stone-800 text-stone-300'
                  }`}
                >
                  Bypass: {sim.valveTrains[oilTrainKey].bypassOpen ? 'مفتوح' : 'مغلق'}
                </button>
              </div>
            </div>
          )}
        </div>
      );
    }

    // 5. Flares (strictly per-flare)
    if (id === 'high_flare') {
      return (
        <div className="space-y-2.5">
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 text-xs font-mono-num flex justify-between">
            <span className="text-stone-400">حمل الغاز على الفلير العالي</span>
            <span className="font-bold text-amber-300">{Math.round(sim.highFlareLoad * 100)}%</span>
          </div>
          {renderToggleRow(
            'شعلة الفلير العالي (High Flare)',
            'يحرق حصة الغاز الموزّعة من Test و S1 و S2 وصمامات PSV',
            sim.highFlareLit,
            () => onUpdateSim((p) => ({ ...p, highFlareLit: !p.highFlareLit })),
            'مشتعل',
            'مطفأ',
          )}
        </div>
      );
    }

    if (id === 'low_flare') {
      return (
        <div className="space-y-2.5">
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 text-xs font-mono-num flex justify-between">
            <span className="text-stone-400">حمل الغاز على الفلير الواطئ</span>
            <span className="font-bold text-amber-300">{Math.round(sim.lowFlareLoad * 100)}%</span>
          </div>
          {renderToggleRow(
            'شعلة الفلير الواطئ (Low Flare)',
            'يحرق غاز أعلى السكربر وغاز S3 وفائض غاز المضخات الترددية',
            sim.lowFlareLit,
            () => onUpdateSim((p) => ({ ...p, lowFlareLit: !p.lowFlareLit })),
            'مشتعل',
            'مطفأ',
          )}
        </div>
      );
    }

    // 6. Individual Reciprocating Pumps (Strictly Gas-Driven — NO manual on/off)
    if (id === 'pump_a' || id === 'pump_b' || id === 'pump_c') {
      const key = id === 'pump_a' ? 'a' : id === 'pump_b' ? 'b' : 'c';
      const label = key.toUpperCase();
      const suctionOpen = (sim.manualValves[`pump_${key}_suction_valve`] ?? 1) > 0.04;
      const vt = sim.valveTrains.pumps_gas;
      const totalGasSrc =
        sim.separators.sep_test.gasOutFlow * 0.28 +
        sim.separators.sep_1.gasOutFlow * 0.45 +
        sim.separators.sep_2.gasOutFlow * 0.35;
      const gasAvail = Math.min(1, totalGasSrc / 0.25);
      const rawGasDrive =
        (vt.upBlockOpen && vt.downBlockOpen ? sim.pumpsGasCvOpening : 0) +
        (vt.bypassOpen ? 0.9 : 0);
      const effectiveGasDrive = rawGasDrive * gasAvail;
      const gasRunning = effectiveGasDrive > 0.03;
      const pumpingNow = gasRunning && suctionOpen && sim.separators.sep_3.level > 2.2;
      const strokesPerMin = gasRunning
        ? Math.round(Math.max(21, Math.min(156, (0.35 + effectiveGasDrive * 1.45) * 60)))
        : 0;

      return (
        <div className="space-y-2.5 text-xs">
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 space-y-1.5 font-mono-num">
            <div className="flex justify-between">
              <span className="text-stone-400 font-sans">حالة المضخة {label}</span>
              <span className={`font-bold font-sans ${pumpingNow ? 'text-emerald-300' : gasRunning ? 'text-amber-300' : 'text-red-300'}`}>
                {!gasRunning
                  ? 'متوقفة (انقطاع الغاز)'
                  : !suctionOpen
                    ? 'تعمل بالغاز (صمام السحب مغلق)'
                    : 'تعمل بالغاز وتضخ للتصدير'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400 font-sans">نسبة الغاز المشغّل</span>
              <span className="font-bold text-amber-300">
                {Math.round(effectiveGasDrive * 100)}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400 font-sans">سرعة الضربات</span>
              <span className="font-bold text-sky-300">
                {strokesPerMin} ضربة/دقيقة
              </span>
            </div>
          </div>
          <div className="rounded-xl border border-sky-800/60 bg-sky-950/30 p-2.5 text-[11px] text-sky-200 leading-relaxed">
            هذه المضخة لا تحتوي على زر تشغيل أو إطفاء يدوي؛ تعمل وتنطفئ تلقائياً حسب توفر الغاز من السكربر وتزداد سرعتها كلما زادت كمية الغاز الداخلة.
          </div>
        </div>
      );
    }

    if (id === 'export_metering_pd') {
      return (
        <div className="space-y-2.5 text-xs">
          <button
            type="button"
            onClick={() => onUpdateSim((p) => ({ ...p, exportTotalM3: 0 }))}
            className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 font-bold text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            <span>تصفير العداد</span>
          </button>
          <p className="text-[11px] text-stone-400 text-center">
            باقي قراءات التصدير والتفاصيل موجودة في تبويب «التفاصيل».
          </p>
        </div>
      );
    }

    if (id === 'roher_pump') {
      const ruhr = sim.switchgear.ruhr;
      const suctionOpen = (sim.manualValves.roher_suction_valve ?? 1) > 0.1;
      const gasValSwitched = (sim.manualValves.ruhr_gas_air_valve ?? 0) >= 0.5;
      return (
        <div className="space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 font-mono-num">
            <div>
              <div className="text-[10px] text-stone-400">الحالة</div>
              <div className={`font-bold ${ruhr.motorRunning ? 'text-emerald-300' : 'text-stone-300'}`}>
                {ruhr.motorRunning ? 'تعمل (380V)' : 'متوقفة'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-stone-400">التيار</div>
              <div className="font-bold text-amber-300">
                {ruhr.motorRunning ? `${ruhr.currentA[0].toFixed(1)} A` : '0.0 A'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-stone-400">ضغط الطرد</div>
              <div className="font-bold text-sky-300">{ruhr.dischargePressureBar.toFixed(1)} bar</div>
            </div>
            <div>
              <div className="text-[10px] text-stone-400">صمام الغازيات</div>
              <div className={`font-bold ${gasValSwitched ? 'text-cyan-300' : 'text-amber-300'}`}>
                {gasValSwitched ? 'نحو الروهر' : 'مسار الغازيات'}
              </div>
            </div>
          </div>

          {renderToggleRow(
            'صمام سحب مضخة الروهر',
            'تغذية السحب للمضخة من مجمع السحب في العازلة الثالثة',
            suctionOpen,
            () =>
              onUpdateSim((p) =>
                setManualValveOpening(p, 'roher_suction_valve', suctionOpen ? 0 : 1),
              ),
            'مفتوح',
            'مغلق',
          )}

          {onOpenRuhrModal && (
            <button
              type="button"
              onClick={() => onOpenRuhrModal('steps')}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-cyan-500/80 bg-cyan-950/90 px-3 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-900 cursor-pointer"
            >
              <span>معلومات وخطوات تشغيل ودائرة مضخة الروهر</span>
            </button>
          )}

          {onOpenControlWindow && (
            <button
              type="button"
              onClick={onOpenControlWindow}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-500/75 bg-amber-500 px-3 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer"
            >
              <span>فتح نافذة التحكم ببنل الروهر والسويج گير</span>
            </button>
          )}
        </div>
      );
    }

    // 7. Scrubber & Sump Pit (strictly separated)
    if (id === 'scrubber') {
      return (
        <div className="space-y-2.5">
          {renderToggleRow(
            'صمام تصريف السكربر السفلي (Scrubber Drain)',
            'تفريغ المتكثفات والسوائل الهاربة من أسفل السكربر إلى حوض المُعدة',
            sim.scrubberDrainOpen,
            () =>
              onUpdateSim((p) =>
                setManualValveOpening(p, 'scrubber_drain_valve', p.scrubberDrainOpen ? 0 : 1),
              ),
            'مفتوح',
            'مغلق',
          )}
        </div>
      );
    }

    if (id === 'sump_pit') {
      return (
        <div className="space-y-2.5">
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 text-xs font-mono-num flex justify-between">
            <span className="text-stone-400">مستوى السوائل في حوض المُعدة</span>
            <span className="font-bold text-sky-300">{Math.round(sim.sumpLevel * 100)}%</span>
          </div>
          {renderToggleRow(
            'مضخة حوض المُعدة (Sump Pump)',
            'تضخ السوائل المتجمعة في حفرة التصريف خارج الحوض',
            sim.sumpPumpRunning,
            () => onUpdateSim((p) => ({ ...p, sumpPumpRunning: !p.sumpPumpRunning })),
            'تعمل',
            'متوقفة',
          )}
        </div>
      );
    }

    // 8. Electrical Building, Generators A/B, Air Compressors & Vertical Air Tank (strictly per-equipment)
    if (id === 'elec_building') {
      const hasGen = sim.generatorsRunning.a || sim.generatorsRunning.b;
      return (
        <div className="space-y-2.5">
          {onEnterElectricalRoom && (
            <button
              type="button"
              onClick={onEnterElectricalRoom}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors shadow"
            >
              <span>دخول البناية (السويج گير + بنل الروهر)</span>
            </button>
          )}
          {onOpenControlWindow && (
            <button
              type="button"
              onClick={onOpenControlWindow}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-sky-500/70 bg-sky-950/90 px-3 py-2 text-xs font-bold text-sky-100 hover:bg-sky-900 cursor-pointer transition-colors"
            >
              <span>التحكم من النافذة (اللوحات مباشرة)</span>
            </button>
          )}
          {onOpenRuhrModal && (
            <button
              type="button"
              onClick={() => onOpenRuhrModal('info')}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-cyan-500/70 bg-cyan-950/85 px-3 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-900 cursor-pointer transition-colors"
            >
              <span>دليل ودائرة مضخة الروهر</span>
            </button>
          )}
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 text-xs flex justify-between">
            <span className="text-stone-400">حالة التغذية الكهربائية</span>
            <span className={`font-bold ${sim.powerOk || hasGen ? 'text-emerald-300' : 'text-red-300'}`}>
              {sim.powerOk || hasGen ? 'الكهرباء متوفرة في المحطة' : 'الكهرباء منقطعة'}
            </span>
          </div>
          {renderToggleRow(
            'القاطع الرئيسي لبناية الكهرباء (Main Power)',
            'إيصال أو قطع التغذية الكهربائية عن لوحات المحطة',
            sim.powerOk,
            () => onUpdateSim((p) => ({ ...p, powerOk: !p.powerOk })),
            'موصولة',
            'مقطوعة',
          )}
        </div>
      );
    }

    if (id === 'gen_a') {
      return (
        <div className="space-y-2.5">
          {renderToggleRow(
            'المولدة الكهربائية A',
            'مصدر التغذية الرئيسي لبناية الكهرباء والضاغطات الكهربائية',
            sim.generatorsRunning.a,
            () =>
              onUpdateSim((p) => ({
                ...p,
                powerOk: !p.generatorsRunning.a || p.generatorsRunning.b ? true : p.powerOk,
                generatorsRunning: { ...p.generatorsRunning, a: !p.generatorsRunning.a },
              })),
          )}
        </div>
      );
    }

    if (id === 'gen_b') {
      return (
        <div className="space-y-2.5">
          {renderToggleRow(
            'المولدة الكهربائية B (الاحتياطية)',
            'تُشغّل لتعويض التغذية عند توقف المولدة الرئيسية A',
            sim.generatorsRunning.b,
            () =>
              onUpdateSim((p) => ({
                ...p,
                powerOk: !p.generatorsRunning.b || p.generatorsRunning.a ? true : p.powerOk,
                generatorsRunning: { ...p.generatorsRunning, b: !p.generatorsRunning.b },
              })),
          )}
        </div>
      );
    }

    if (id === 'comp_a' || id === 'comp_b') {
      const compKey = id === 'comp_a' ? 'a' : 'b';
      const compLabel = compKey.toUpperCase();
      const hasElectricPower = sim.powerOk && (sim.generatorsRunning.a || sim.generatorsRunning.b);
      const isSelected = sim.activeElecComp === compKey;
      const isRunning = isSelected && hasElectricPower;

      return (
        <div className="space-y-2.5">
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 text-xs flex justify-between">
            <span className="text-stone-400">حالة الضاغطة {compLabel}</span>
            <span
              className={`font-bold ${
                isRunning ? 'text-emerald-300' : !hasElectricPower ? 'text-red-300' : 'text-amber-300'
              }`}
            >
              {!hasElectricPower
                ? 'لا توجد تغذية كهربائية'
                : isSelected
                  ? 'تعمل بالخدمة الآن'
                  : 'في وضع الاحتياط (Standby)'}
            </span>
          </div>
          {renderToggleRow(
            `تشغيل الضاغطة الكهربائية ${compLabel}`,
            'تضغط الهواء إلى خزان الهواء العمودي لتغذية منظومة السيطرة',
            isSelected,
            () =>
              onUpdateSim((p) => ({
                ...p,
                activeElecComp: compKey === 'a' ? (isSelected ? 'b' : 'a') : isSelected ? 'a' : 'b',
              })),
            'في الخدمة',
            'احتياط',
          )}
        </div>
      );
    }

    if (id === 'comp_diesel') {
      return (
        <div className="space-y-2.5">
          {renderToggleRow(
            'ضاغطة الديزل الاحتياطية (Diesel Compressor)',
            'تؤمّن الهواء المضغوط عند انقطاع الكهرباء وتوقف الضاغطات الكهربائية',
            sim.dieselRunning,
            () =>
              onUpdateSim((p) => ({
                ...p,
                dieselRunning: !p.dieselRunning,
                instrumentAirOk: !p.dieselRunning ? true : p.instrumentAirOk,
              })),
          )}
        </div>
      );
    }

    if (id === 'air_tank') {
      const hasSupply = sim.instrumentAirOk && sim.airHeaderValveOpen && sim.airTankBar > 1.4;
      return (
        <div className="space-y-2.5 text-xs">
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 font-mono-num flex justify-between">
            <span className="text-stone-400">ضغط خزان الهواء العمودي</span>
            <span
              className={`font-bold ${
                sim.airTankBar >= 5 ? 'text-emerald-300' : 'text-red-300'
              }`}
            >
              {sim.airTankBar.toFixed(1)} bar
            </span>
          </div>
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 flex justify-between">
            <span className="text-stone-400">شبكة هواء الأجهزة</span>
            <span className={`font-bold ${hasSupply ? 'text-emerald-300' : 'text-red-300'}`}>
              {hasSupply ? 'هواء 20 psi متصل' : 'مقطوع عن الأجهزة!'}
            </span>
          </div>
          <div className="rounded-xl border border-sky-800/60 bg-sky-950/30 p-2.5 text-[11px] text-sky-200 leading-relaxed">
            يمكنك فتح أو غلق صمام التصريف السفلي (Drain) وصمام تغذية هواء الأجهزة مباشرةً بالنقر عليهما بجانب الخزان في المشهد ثلاثي الأبعاد.
          </div>
        </div>
      );
    }

    if (id === 'power_station') {
      const sg = sim.switchgear;
      const busUp =
        sg.sourceSelector === 'utility'
          ? sim.powerOk && sg.utilityBreakerClosed && !sg.faults.utilityLoss
          : sim.generatorsRunning.a || sim.generatorsRunning.b;
      const psLive = busUp && sim.powerStationBreakerClosed;
      return (
        <div className="space-y-2.5 text-xs">
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 flex justify-between">
            <span className="text-stone-400">تغذية مضخات الخزانات</span>
            <span className={`font-bold ${psLive ? 'text-emerald-300' : 'text-red-300'}`}>
              {psLive ? '380V موصولة' : busUp ? 'القاطع مفصول' : 'انقطاع من بناية الكهرباء'}
            </span>
          </div>
          {onEnterPowerStation && (
            <button
              type="button"
              onClick={onEnterPowerStation}
              className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-3 py-2 font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
            >
              <span>دخول جملون Power Station (بنل المغذيات)</span>
            </button>
          )}
          {renderToggleRow(
            'قاطع تغذية مضخات الخزانات (Power Station)',
            'توصيل أو فصل التغذية الكهربائية عن P-101A/B وP-102A/B وصمامات MOV',
            sim.powerStationBreakerClosed,
            () => onUpdateSim((p) => setPowerStationBreaker(p, !p.powerStationBreakerClosed)),
            'مغلق (ON)',
            'مفتوح (OFF)',
          )}
        </div>
      );
    }

    if (id === 'inst_building') {
      return (
        <div className="space-y-2.5 text-xs">
          {onEnterPlcRoom && (
            <button
              type="button"
              onClick={onEnterPlcRoom}
              className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-3 py-2 font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
            >
              <span>دخول غرفة PLC (الطابق الثاني) · شاشة + بطاريات UPS</span>
            </button>
          )}
          {onOpenPlcWindow && (
            <button
              type="button"
              onClick={onOpenPlcWindow}
              className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-sky-500/75 bg-sky-950/90 px-3 py-2 font-bold text-sky-100 hover:bg-sky-900 cursor-pointer"
            >
              <span>فتح شاشة MISSAN OIL COMPANY PLC مباشرة</span>
            </button>
          )}
        </div>
      );
    }

    if (id === 'flow_tank_a' || id === 'flow_tank_b') {
      const isA = id === 'flow_tank_a';
      const lvl = isA ? sim.flowTankALevel : sim.flowTankBLevel;
      return (
        <div className="space-y-2.5 text-xs">
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 flex justify-between font-mono-num">
            <span className="text-stone-400 font-sans">المستوى الحي للخزان</span>
            <span className="font-bold text-emerald-300">{lvl.toFixed(1)}%</span>
          </div>
          {onOpenPlcWindow && (
            <button
              type="button"
              onClick={onOpenPlcWindow}
              className="flex w-full min-h-[40px] items-center justify-center gap-2 rounded-xl border border-sky-500/75 bg-sky-950/90 px-3 py-2 font-bold text-sky-100 hover:bg-sky-900 cursor-pointer"
            >
              <span>فتح شاشة PLC لمضخات الخزانات</span>
            </button>
          )}
        </div>
      );
    }

    if (id === 'water_seal_drum') {
      return (
        <div className="space-y-2.5 text-xs">
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 flex justify-between font-mono-num">
            <span className="text-stone-400 font-sans">منسوب حاجز الماء المانع لرجوع الشعلة</span>
            <span className="font-bold text-sky-300">{Math.round(sim.waterSealLevelPct)}%</span>
          </div>
        </div>
      );
    }

    if (id === 'p101a' || id === 'p101b' || id === 'p102a' || id === 'p102b') {
      const pState = sim.plc.pumps[id];
      return (
        <div className="space-y-2.5 text-xs">
          {plcNotice && (
            <div className="rounded-xl border border-amber-500/70 bg-amber-950/75 p-2 text-[11px] font-bold text-amber-200">
              {plcNotice}
            </div>
          )}
          <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-2.5 font-mono-num space-y-1">
            <div className="flex justify-between">
              <span className="text-stone-400 font-sans">الحالة</span>
              <span className={`font-bold font-sans ${pState.running ? 'text-emerald-300' : 'text-red-300'}`}>
                {pState.running ? 'تعمل' : 'متوقفة'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400 font-sans">التيار</span>
              <span className="font-bold text-amber-300">{pState.currentA.toFixed(1)} A</span>
            </div>
          </div>
          {renderToggleRow(
            `تشغيل / إيقاف ${info.tagCode}`,
            'يخضع لشروط الإنترلوك وتغذية Power Station ووضع شاشة PLC',
            pState.running,
            () =>
              onUpdateSim((p) => {
                const res = operatePlcControl(p, {
                  type: 'set_pump',
                  id,
                  run: !p.plc.pumps[id].running,
                });
                setPlcNotice(res.blockedReason ?? null);
                return res.next;
              }),
            'تشغيل',
            'إيقاف',
          )}
          {onOpenPlcWindow && (
            <button
              type="button"
              onClick={onOpenPlcWindow}
              className="flex w-full min-h-[40px] items-center justify-center gap-2 rounded-xl border border-sky-500/75 bg-sky-950/90 px-3 py-2 font-bold text-sky-100 hover:bg-sky-900 cursor-pointer"
            >
              <span>فتح شاشة PLC الكاملة</span>
            </button>
          )}
        </div>
      );
    }

    if (/^mov_00[1-9]$/.test(id)) {
      const movId = id as keyof SimulationState['plc']['movs'];
      const mv = sim.plc.movs[movId];
      const isOpen = mv.position === 'open';
      return (
        <div className="space-y-2.5 text-xs">
          {plcNotice && (
            <div className="rounded-xl border border-amber-500/70 bg-amber-950/75 p-2 text-[11px] font-bold text-amber-200">
              {plcNotice}
            </div>
          )}
          {renderToggleRow(
            `صمام ${info.tagCode} الآلي`,
            'تحكم عن بعد من غرفة PLC في بناية الدقيقة (يتطلب تغذية Power Station)',
            isOpen,
            () =>
              onUpdateSim((p) => {
                const res = operatePlcControl(p, {
                  type: 'set_mov',
                  id: movId,
                  open: p.plc.movs[movId].position !== 'open',
                });
                setPlcNotice(res.blockedReason ?? null);
                return res.next;
              }),
            'مفتوح (OPEN)',
            'مغلق (CLOSED)',
          )}
          {onOpenPlcWindow && (
            <button
              type="button"
              onClick={onOpenPlcWindow}
              className="flex w-full min-h-[40px] items-center justify-center gap-2 rounded-xl border border-sky-500/75 bg-sky-950/90 px-3 py-2 font-bold text-sky-100 hover:bg-sky-900 cursor-pointer"
            >
              <span>فتح شاشة PLC الكاملة</span>
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="rounded-xl border border-stone-800 bg-stone-950/70 p-3 text-xs text-stone-300 leading-relaxed">
        هذه القطعة ميكانيكية ثابتة؛ يمكنك متابعة تفاصيلها في تبويب «معلومات» أو فحص المعايرة في تبويب «معايرة».
      </div>
    );
  };

  const buttonColsClass =
    hasControls && hasCalibration
      ? 'grid-cols-3'
      : hasControls || hasCalibration
        ? 'grid-cols-2'
        : 'grid-cols-1';

  return (
    <aside
      aria-label="تفاصيل المعدة المختارة"
      className={`pointer-events-auto relative flex flex-col rounded-2xl border border-amber-500/80 bg-stone-900/96 shadow-2xl ${
        expanded ? 'w-[min(380px,calc(100vw-20px))]' : 'w-[248px]'
      }`}
    >
      {/* Compact Header */}
      <div className="flex items-start justify-between gap-1.5 border-b border-stone-800 px-2.5 pt-2.5 pb-1.5">
        <div className="min-w-0">
          <h2 className="text-xs font-bold text-stone-50 leading-snug truncate">
            {info.nameAr}
          </h2>
          <div className="text-[10px] text-amber-400 font-mono-num truncate">
            {info.tagCode}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setExpanded((prev) => {
                const next = !prev;
                if (next && tab === 'none') {
                  setTab(hasControls ? 'control' : 'info');
                }
                return next;
              });
            }}
            aria-expanded={expanded}
            title={expanded ? 'تصغير' : 'توسيع'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/30 cursor-pointer"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => onZoomTo(info.id)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 cursor-pointer"
            title="تقريب الكاميرا على هذه المعدة"
            aria-label="تقريب الكاميرا"
          >
            <Focus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق النافذة"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Compact Live Status Pill */}
      <div className="px-2.5 py-1.5">
        <div
          className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium ${statusToneClasses}`}
        >
          {statusIcon}
          <span className="truncate">{info.statusLabel}</span>
        </div>
      </div>

      {expanded && (
        <>
          <div
            className={`grid gap-1.5 border-y border-stone-800 bg-stone-950/65 px-2.5 py-2 ${buttonColsClass}`}
          >
            <button
              type="button"
              onClick={() => toggleTab('info')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl border py-1 text-[11px] font-bold cursor-pointer ${
                tab === 'info'
                  ? 'border-amber-400 bg-amber-500 text-stone-950'
                  : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
              }`}
            >
              <Info className="h-3.5 w-3.5" />
              <span>التفاصيل</span>
            </button>

            {hasControls && (
              <button
                type="button"
                onClick={() => toggleTab('control')}
                className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl border py-1 text-[11px] font-bold cursor-pointer ${
                  tab === 'control'
                    ? 'border-amber-400 bg-amber-500 text-stone-950'
                    : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
                }`}
              >
                {info.category === 'flare' ? (
                  <Flame className="h-3.5 w-3.5" />
                ) : (
                  <Wrench className="h-3.5 w-3.5" />
                )}
                <span>التشغيل والتحكم</span>
              </button>
            )}

            {hasCalibration && (
              <button
                type="button"
                onClick={() => toggleTab('calibration')}
                className={`flex min-h-[36px] items-center justify-center gap-1 rounded-xl border py-1 text-[11px] font-bold cursor-pointer ${
                  tab === 'calibration'
                    ? 'border-amber-400 bg-amber-500 text-stone-950'
                    : 'border-stone-700 bg-stone-800/80 text-stone-200 hover:bg-stone-700'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                <span>المعايرة</span>
              </button>
            )}
          </div>

          <div className="max-h-[48vh] overflow-y-auto p-3 space-y-2.5">
            {tab === 'info' && (
              <>
                <div>
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-stone-400">
                    <Activity className="h-3.5 w-3.5 text-amber-400" />
                    <span>الحالة الحالية</span>
                  </div>
                  <div
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${statusToneClasses}`}
                  >
                    {statusIcon}
                    <span>{info.statusLabel}</span>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-stone-400">
                    <Wrench className="h-3.5 w-3.5 text-amber-400" />
                    <span>الوظيفة الهندسية</span>
                  </div>
                  <p className="text-xs text-stone-200 leading-relaxed">{info.functionAr}</p>
                </div>

                <div>
                  <EquipmentCutawaySVG type={info.cutawayType} tagCode={info.tagCode} />
                  <p className="mt-2 text-xs text-stone-300 leading-relaxed">{info.howItWorksAr}</p>
                </div>

                {info.specs.length > 0 && (
                  <div className="border-t border-stone-800 pt-2.5">
                    <dl className="grid grid-cols-1 gap-1.5 text-xs">
                      {info.specs.map((sp, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 rounded-lg bg-stone-950/70 px-2.5 py-1.5"
                        >
                          <dt className="text-stone-400">{sp.label}</dt>
                          <dd className="font-mono-num font-medium text-stone-100 text-left">
                            {sp.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}

                {info.id === 'roher_pump' && (
                  <div className="rounded-xl border border-cyan-500/45 bg-cyan-950/35 p-3 space-y-2.5 text-[11px] leading-relaxed text-stone-200">
                    <div className="font-extrabold text-cyan-300 text-xs">
                      شرح تفصيلي — مضخة الروهر الكهربائية (باللهجة العراقية)
                    </div>

                    <div>
                      <span className="font-bold text-amber-300">شنو شغلها وموقعها؟ </span>
                      مضخة كهربائية تشتغل على <span className="font-mono-num">380V</span> ومكانهه صار ملاصق لصف المضخات الترددية (<span className="font-mono-num">Pump A / B / C</span>) على اليمين وبنفس اتجاههن. تسحب النفط من مجمع سحب العازلة الثالثة (<span className="font-mono-num">S3</span>) وتضخه باتجاه مجمع الطرد للتصدير أو الخزانات كمساندة أو بديل للغازيات.
                    </div>

                    <div className="space-y-1 rounded-lg border border-stone-800 bg-stone-950/65 p-2.5">
                      <div className="font-bold text-cyan-300">شنو موجود ببنل الروهر (البابين داخل بناية الكهرباء)؟</div>
                      <div>
                        • <span className="font-bold text-stone-100">الباب الأيسر (اللمبات والمفاتيح):</span> لمبة التغذية <span className="font-mono-num">220V</span> (زرقاء)، ولمبة السيطرة <span className="font-mono-num">24VDC (-H1)</span> (خضراء)، ولمبات سلامة الضغط (<span className="font-mono-num">P1</span> سحب و<span className="font-mono-num">P2</span> طرد).
                      </div>
                      <div>
                        • لمبات الفصل الحمراء: عطل القاطع <span className="font-mono-num">MCC Fault (-H13)</span>، ضغط الطرد العالي <span className="font-mono-num">Dis. P.S. (-H5)</span>، هبوط ضغط السحب <span className="font-mono-num">Suction P.S. (-H4)</span>، إيقاف الطوارئ <span className="font-mono-num">E.S. (-H3)</span>، وصف لمبات فصل الحرارة <span className="font-mono-num">TE1..TE7 (HH)</span>.
                      </div>
                      <div>
                        • صف التحذير الأصفر: <span className="font-mono-num">TE1..TE7 (H)</span> ينبهك قبل لا توصل الحرارة لحد الفصل. ولمبتي <span className="font-mono-num">Start (-KM1)</span> و<span className="font-mono-num">Ready (-H2)</span>، مع السلكتر الأخضر (<span className="font-mono-num">24V</span>)، ومفتاح الوضع الأسود (<span className="font-mono-num">0/1/2</span>)، وأزرار <span className="font-mono-num">Silent (-S17)</span> و<span className="font-mono-num">Reset (-S4)</span> وزر التشغيل <span className="font-mono-num">I (-S3)</span>.
                      </div>
                      <div>
                        • <span className="font-bold text-stone-100">الباب الأيمن (7 شاشات حرارة رقمية EMKO):</span>
                      </div>
                      <div className="pr-2 space-y-0.5 text-[10.5px] text-stone-300">
                        <div>- <span className="font-mono-num">TE1</span> رولمان حوض زيت المضخة: تحذير <span className="font-mono-num">85°C</span> | فصل <span className="font-mono-num">95°C</span></div>
                        <div>- <span className="font-mono-num">TE2</span> غلاف المضخة (Casing): تحذير <span className="font-mono-num">90°C</span> | فصل <span className="font-mono-num">100°C</span></div>
                        <div>- <span className="font-mono-num">TE3</span> رولمان الماطور الأمامي (DE): تحذير <span className="font-mono-num">110°C</span> | فصل <span className="font-mono-num">120°C</span></div>
                        <div>- <span className="font-mono-num">TE4</span> رولمان الماطور الخلفي (NDE): تحذير <span className="font-mono-num">110°C</span> | فصل <span className="font-mono-num">120°C</span></div>
                        <div>- <span className="font-mono-num">TE5 / TE6 / TE7</span> ملفات الماطور <span className="font-mono-num">U / V / W</span>: تحذير <span className="font-mono-num">135°C</span> | فصل <span className="font-mono-num">145°C</span></div>
                      </div>
                    </div>

                    <div className="space-y-1 rounded-lg border border-stone-800 bg-stone-950/65 p-2.5">
                      <div className="font-bold text-emerald-300">طرق الربط الكهربائي ودائرة السيطرة:</div>
                      <div>
                        • <span className="font-bold text-stone-100">دائرة القدرة:</span> تجي الكهرباء <span className="font-mono-num">380VAC</span> من قسم الروهر بالسويج گير (وطنية أو مولدة) → القاطع الثلاثي الرئيسي <span className="font-mono-num">-Q6</span> → الكونتاكتور الرئيسي <span className="font-mono-num">-KM1</span> → ماطور المضخة <span className="font-mono-num">-M1</span>.
                      </div>
                      <div>
                        • <span className="font-bold text-stone-100">دائرة السيطرة:</span> تاخذ <span className="font-mono-num">220VAC</span> وتدخل لمحول القدرة <span className="font-mono-num">-V1</span> يحوّلها إلى <span className="font-mono-num">24VDC</span>، تمر بالسلكتر الأخضر ثم القواطع الفرعية <span className="font-mono-num">-Q1..-Q5</span> لتغذية اللمبات والريليات والبزر <span className="font-mono-num">-H15</span> وشاشات <span className="font-mono-num">EMKO</span>.
                      </div>
                      <div>
                        • <span className="font-bold text-stone-100">ربط الحمايات بالتوالي:</span> الطوارئ (<span className="font-mono-num">-S6/-K2</span>) وضغط السحب (<span className="font-mono-num">-H4</span>) وضغط الطرد (<span className="font-mono-num">-H5</span>) وعطل <span className="font-mono-num">MCC (-H13)</span> وفصل حرارة <span className="font-mono-num">HH</span> كلهم مربوطين بسلسلة وحدة؛ أي واحد يفصل يقطع عن الكونتاكتور <span className="font-mono-num">-KM1</span> ويوقف المضخة فوراً.
                      </div>
                      <div>
                        • <span className="font-bold text-stone-100">دور Reset وSilent:</span> زر <span className="font-mono-num">Silent (-S17)</span> يكتم صوت البزر بس مع بقاء لمبة العطل مشتعلة، وريلي <span className="font-mono-num">Reset (-S4/-K4)</span> يمنع رجوع المضخة للعمل لوحدها بعد العطل حتى تتأكد وتصفّر بنفسك.
                      </div>
                      <div>
                        • <span className="font-bold text-stone-100">الربط الميداني بالهواء:</span> بجانب المضخة أكو صمام الروهر الهوائي مربوط بخط إشارة من <b>صمام تحويل هواء الغازيات ع الروهر</b> حتى تحوّل المسار بين الترددية والروهر.
                      </div>
                    </div>

                    <div className="space-y-1 rounded-lg border border-stone-800 bg-stone-950/65 p-2.5">
                      <div className="font-bold text-amber-300">طريقة التشغيل بالتسلسل (6 خطوات):</div>
                      <div>1. شغل تغذية قسم الروهر من السويج گير الرئيسي (<span className="font-mono-num">ON</span>) حتى يوصل <span className="font-mono-num">380/220V</span>.</div>
                      <div>2. دوّر السلكتر سويج الأخضر لتشغيل دائرة <span className="font-mono-num">24VDC (-H1)</span>.</div>
                      <div>3. أول ما يرن البزر (<span className="font-mono-num">-H15</span>) اضغط <span className="font-mono-num">Silent (-S17)</span>.</div>
                      <div>4. اضغط <span className="font-mono-num">Reset (-S4)</span> حتى تشتغل لمبة <span className="font-mono-num">Ready (-H2)</span> الخضراء (تأكد ماكو أي Trip).</div>
                      <div>5. افتح صمام السحب وحوّل صمام هواء الغازيات نحو الروهر.</div>
                      <div>6. حط المفتاح الأسود على الوضع <span className="font-mono-num">2 (Remote)</span> واضغط زر التشغيل الأخضر <span className="font-mono-num">I (-S3)</span> وراقب الأمبير وضغط الطرد والحرارة.</div>
                    </div>

                    <div className="rounded-lg border border-amber-500/35 bg-amber-950/35 p-2 text-amber-100">
                      <span className="font-bold text-amber-300">ملاحظة بخصوص الـ PLC: </span>
                      مضخة الروهر <b>ما مربوطة بشاشة الـ PLC</b> الخاصة بمضخات الخزانات؛ تشغيلها وحمايتها ومراقبتها تصير بالكامل محلياً من <b>بنل الروهر المزدوج والسويج گير</b> داخل بناية الكهرباء، وتكدر تفتح مخطط الدائرة الحي من تبويب «التشغيل والتحكم».
                    </div>
                  </div>
                )}

                {(info.id === 'p101a' || info.id === 'p101b' || info.id === 'p102a' || info.id === 'p102b') && (() => {
                  const isBooster = info.id === 'p101a' || info.id === 'p101b';
                  const tag = info.id.toUpperCase().replace('P', 'P-');
                  const movs =
                    info.id === 'p101a'
                      ? 'MOV-001 (سحب) و MOV-002 (طرد)'
                      : info.id === 'p101b'
                        ? 'MOV-003 (سحب) و MOV-004 (طرد)'
                        : info.id === 'p102a'
                          ? 'MOV-006 (سحب) و MOV-007 (طرد)'
                          : 'MOV-008 (سحب) و MOV-009 (طرد)';
                  return (
                    <div className="rounded-xl border border-sky-500/45 bg-sky-950/35 p-3 space-y-2.5 text-[11px] leading-relaxed text-stone-200">
                      <div className="font-extrabold text-sky-300 text-xs">
                        شرح تفصيلي — مضخة {tag} (باللهجة العراقية)
                      </div>

                      {isBooster ? (
                        <div>
                          <span className="font-bold text-amber-300">النوع والموديل: </span>
                          مضخة رافعة (بوستر) <span className="font-mono-num">ClydeUnion · CUP BB1 8x10x12 1D - 1st.</span> بقدرة <span className="font-mono-num">132 kW</span> (داتاشيت <span className="font-mono-num">F135962</span>). شغلها تسحب النفط من خزانات الجريان وتدفع بيه بضغط ثابت حتى تغذي المضخات الرئيسية <span className="font-mono-num">P-102A/B</span> بدون نقص سحب أو تجويف (Cavitation).
                        </div>
                      ) : (
                        <div>
                          <span className="font-bold text-amber-300">النوع والموديل: </span>
                          مضخة رئيسية متعددة المراحل <span className="font-mono-num">ClydeUnion · DVMX 4.6.10 CT - 5 Et</span> بقدرة <span className="font-mono-num">615 kW</span> (داتاشيت <span className="font-mono-num">F135888</span>). شغلها تستلم النفط من البوستر وترفع ضغطه للتصدير عبر العدادات <span className="font-mono-num">FT-018A/B</span> باتجاه خط <span className="font-mono-num">BUZRGAN - FAO</span>.
                        </div>
                      )}

                      <div className="space-y-1 rounded-lg border border-stone-800 bg-stone-950/65 p-2.5">
                        <div className="font-bold text-sky-300">البنل ولوحات الكهرباء (المخطط الأحادي):</div>
                        <div>
                          • <span className="font-mono-num font-bold text-stone-100">SWB-01 (11 kV Switchboard):</span> القاطع الرئيسي القادم من شبكة <span className="font-mono-num">MOC</span>، يغذي مباشرة مضختي المين <span className="font-mono-num">P-102A/B</span> عبر مغيري السرعة <span className="font-mono-num">11/4.16 kV VSD</span> (متحكم السرعة <span className="font-mono-num">SIC-010A/B</span>).
                        </div>
                        <div>
                          • <span className="font-mono-num font-bold text-stone-100">TR-01A / TR-01B (11 / 0.42 kV):</span> محولتا خفض الجهد من <span className="font-mono-num">SWB-01</span> نحو لوحة الماطورات.
                        </div>
                        <div>
                          • <span className="font-mono-num font-bold text-stone-100">PMCC-01 (400V Motor Control Center):</span> اللوحة اللي تغذي مضختي البوستر <span className="font-mono-num">P-101A/B</span> بنظام إقلاع مباشر (<span className="font-mono-num">DOL</span>) وتغذي مشغلات الصمامات الكهربائية <span className="font-mono-num">MOV-001..009</span>.
                        </div>
                      </div>

                      <div className="space-y-1 rounded-lg border border-stone-800 bg-stone-950/65 p-2.5">
                        <div className="font-bold text-emerald-300">طرق الربط والتشغيل والإنترلوكات:</div>
                        <div>
                          • شروط عامة قبل أي تشغيل: قاطع <span className="font-mono-num">Power Station</span> مغلق (التغذية واصلة)، ومفتاح <span className="font-mono-num">PLC</span> على <span className="font-mono-num">AUTO</span> أو <span className="font-mono-num">MANUAL</span> (مو <span className="font-mono-num">OFF</span>)، والمضخة على وضع <span className="font-mono-num">REMOTE</span> (مو <span className="font-mono-num">LOCAL</span>)، وماكو عطل فعال قبل <span className="font-mono-num">Reset All</span>.
                        </div>
                        <div>
                          • صمامات هاي المضخة: <span className="font-mono-num font-bold text-stone-100">{movs}</span> (وصمام <span className="font-mono-num">MOV-005</span> هو خط الإرجاع للخزانات لحماية البوستر من قلة الجريان أو زيادة الضغط).
                        </div>
                        {isBooster ? (
                          <div>
                            • <span className="font-bold text-stone-100">إنترلوك البوستر:</span> لازم مجموع مستوى خزانات الجريان أكثر من <span className="font-mono-num">10%</span> وصماما السحب والطرد مفتوحين بالكامل قبل ما يقبل الـ <span className="font-mono-num">PLC</span> يشغلها.
                          </div>
                        ) : (
                          <div>
                            • <span className="font-bold text-stone-100">إنترلوك المين:</span> ما تشتغل نهائياً إلا إذا وحدة من مضخات البوستر (<span className="font-mono-num">P-101A</span> أو <span className="font-mono-num">P-101B</span>) شغالة وتضغط سحب، وصماما السحب والطرد مالتها مفتوحين بالكامل. والتحكم بسرعة التدفق يصير من <span className="font-mono-num">SIC-010A/B (VSD)</span>.
                          </div>
                        )}
                      </div>

                      <div className="space-y-0.5 rounded-lg border border-stone-800 bg-stone-950/65 p-2.5">
                        <div className="font-bold text-amber-300">حساسات الحماية وحدود الإنذار والفصل:</div>
                        {isBooster ? (
                          <>
                            <div>• اهتزاز بيرنك المضخة (DE/NDE · <span className="font-mono-num">IMI EXM641B00</span>): إنذار <span className="font-mono-num">4.5 mm/s</span> | فصل <span className="font-mono-num">7.0 mm/s</span> (المدى <span className="font-mono-num">0–12.7</span>).</div>
                            <div>• حرارة بيرنك المضخة (<span className="font-mono-num">PYROCONTROLE PT100</span>): إنذار <span className="font-mono-num">80°C</span> | فصل <span className="font-mono-num">85°C</span>.</div>
                            <div>• حرارة ملفات الماطور (<span className="font-mono-num">ABB TTH200 E1</span> · W1–W3): إنذار <span className="font-mono-num">145°C</span> | فصل <span className="font-mono-num">155°C</span>.</div>
                            <div>• حرارة جسم المضخة (<span className="font-mono-num">BOURDON TI-03</span>): مدى محلي <span className="font-mono-num">0–80°C</span>.</div>
                            <div>• مستوى منظومة العزل (<span className="font-mono-num">API 65 · KSR-KUBLER</span>): مدى <span className="font-mono-num">0–270 mm</span>.</div>
                          </>
                        ) : (
                          <>
                            <div>• اهتزاز بيرنك المضخة (DE/NDE · <span className="font-mono-num">IMI EXM641B00</span>): إنذار <span className="font-mono-num">4.5 mm/s</span> | فصل <span className="font-mono-num">7.0 mm/s</span>.</div>
                            <div>• حرارة بيرنك المضخة (<span className="font-mono-num">PYROCONTROLE 5335A</span>): إنذار <span className="font-mono-num">80°C</span> | فصل <span className="font-mono-num">85°C</span>.</div>
                            <div>• حرارة بيرنك الماطور (<span className="font-mono-num">EPHY MESS LT-24</span>): إنذار <span className="font-mono-num">105°C</span> | فصل <span className="font-mono-num">115°C</span>.</div>
                            <div>• حرارة ملفات الماطور (<span className="font-mono-num">EPHY MESS NWT-M</span> · W1–W6): إنذار <span className="font-mono-num">130°C</span> | فصل <span className="font-mono-num">145°C</span>.</div>
                            <div>• حرارة جسم المضخة (<span className="font-mono-num">BAUMER TI-03</span>): مدى محلي <span className="font-mono-num">0–80°C</span>.</div>
                            <div>• مستوى منظومة العزل (<span className="font-mono-num">API 65 · KSR-KUBLER</span>): مدى <span className="font-mono-num">0–270 mm</span>.</div>
                          </>
                        )}
                      </div>

                      {info.id === 'p102b' && (
                        <div className="rounded-lg border border-amber-500/45 bg-amber-950/45 p-2 text-amber-200">
                          <span className="font-bold">تنبيه إنذار مهم: </span>
                          الإنذار <span className="font-mono-num">I_102B2_BRN_ALM</span> بشاشة الـ HMI معناه عطل حرق/انقطاع فعلي في قراءة التيار داخل <span className="font-mono-num">SWB-01</span> لمضخة P-102B، مو تسريب سيل.
                        </div>
                      )}

                      <div className="space-y-1 rounded-lg border border-stone-800 bg-stone-950/65 p-2.5">
                        <div className="font-bold text-cyan-300">شنو موجود بشاشة الـ PLC / HMI؟ (التبويبات الـ 7 والألوان)</div>
                        <div>• <span className="font-mono-num font-bold text-stone-100">PROCESS:</span> المخطط الحي للخزانات والمصافي (<span className="font-mono-num">STR-A/B</span> و<span className="font-mono-num">PDT-001A/B</span>) والمضخات الـ 4 والصمامات <span className="font-mono-num">MOV-001..009</span> ومتحكمات السرعة <span className="font-mono-num">SIC-010A/B</span>.</div>
                        <div>• <span className="font-mono-num font-bold text-stone-100">BOOSTER PUMP / MAIN PUMP:</span> صفحات تفاصيل كل مضخة مع قراءات الحرارة والاهتزاز ومستوى العزل <span className="font-mono-num">API 65</span> وحدود الإنذار والفصل.</div>
                        <div>• <span className="font-mono-num font-bold text-stone-100">ONE LINE DIAGRAM:</span> المخطط الكهربائي من <span className="font-mono-num">SWB-01 (11kV)</span> والمحولات <span className="font-mono-num">TR-01A/B</span> إلى <span className="font-mono-num">PMCC-01 (400V)</span> ومغيرات السرعة <span className="font-mono-num">VSD</span>.</div>
                        <div>• <span className="font-mono-num font-bold text-stone-100">PLC AI 01 / AI 02:</span> كل القنوات التناظرية من <span className="font-mono-num">AI_1</span> إلى <span className="font-mono-num">AI_6</span> (16 قناة بكل راك)؛ تقرأ حرارات <span className="font-mono-num">TT</span>، مستويات <span className="font-mono-num">LT</span>، ضغوط <span className="font-mono-num">PT-010/012/014/016/019A/B</span>، فرق ضغط المصافي <span className="font-mono-num">PDT-001A/B</span>، جريان <span className="font-mono-num">FT-018A/B</span>، سرعة/تيار/قدرة المين <span className="font-mono-num">I_102A/B</span>، واهتزازات <span className="font-mono-num">VT</span>.</div>
                        <div>• <span className="font-mono-num font-bold text-stone-100">ARCHITECTURE:</span> هيكل المنظومة؛ راكات <span className="font-mono-num">RACK-M/S/1/2</span>، سيرفرات <span className="font-mono-num">HMI1/HMI2</span>، محولات الشبكة <span className="font-mono-num">HUB1/HUB2</span>، شاشتي المشغل <span className="font-mono-num">VKS-A/B 24&quot;</span>، وطابعتي الإنذارات والتقارير <span className="font-mono-num">PR1/PR2</span>.</div>
                        <div className="pt-1 border-t border-stone-800/80 text-stone-300">
                          <span className="font-bold text-stone-100">دليل ألوان الشاشة: </span>
                          <span className="text-emerald-300 font-bold">الأخضر</span> مفتوح/يعمل ·{' '}
                          <span className="text-red-300 font-bold">الأحمر</span> مسدود/متوقف ·{' '}
                          <span className="text-yellow-300 font-bold">الأصفر</span> وضع محلي LOCAL أو MISMATCH ·{' '}
                          <span className="text-purple-300 font-bold">البنفسجي</span> عطل FAULT/TRIP.
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {(info.id === 'inst_building' || info.id === 'power_station') && (
                  <PlcUpsAndPowerPanel sim={sim} onUpdateSim={onUpdateSim} compact showGuide />
                )}

                {resolveControllerManualByEquipmentId(info.id) && (
                  <ControllerAnnotatedDiagram equipmentId={info.id} />
                )}
              </>
            )}

            {tab === 'control' && renderControls()}

            {tab === 'calibration' && (
              <CalibrationPanel
                key={`${info.id}_${calDefaults.moduleId}`}
                initialModuleId={calDefaults.moduleId}
                singleModuleOnly={true}
                deviceHeaderAr={info.nameAr}
                contextNoteAr={calDefaults.note}
                deviceId={info.id}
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
