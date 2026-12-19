import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Flame,
  Gauge,
  PowerOff,
  ShieldAlert,
  Square,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { ActiveFaultScenario, SeparatorId, SimulationState } from '../scene/types';

interface FaultSimulationModalProps {
  isOpen: boolean;
  inspectorOpen?: boolean;
  sim: SimulationState;
  onClosePicker: () => void;
  onLaunchFault: (scenario: Exclude<ActiveFaultScenario, 'none'>) => void;
  onStopSimulation: () => void;
  onFocusFault: (scenario: Exclude<ActiveFaultScenario, 'none'>) => void;
  onFocusCarryOverSep?: (sepId: SeparatorId) => void;
  onFocusMusterPoint?: () => void;
}

const SEP_NAMES_AR: Record<SeparatorId, string> = {
  sep_test: 'عازلة الاختبار (Test)',
  sep_1: 'العازلة الأولى (S1)',
  sep_2: 'العازلة الثانية (S2)',
  sep_3: 'العازلة الثالثة (S3)',
};

const FAULT_SCENARIOS: {
  id: Exclude<ActiveFaultScenario, 'none'>;
  titleAr: string;
  titleEn: string;
  effectAr: string;
  hintAr: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'carry_over',
    titleAr: 'هروب النفط مع الغاز (Carry Over)',
    titleEn: 'Carry Over Fault',
    effectAr:
      'انغلاق الصمام اليدوي بعد صمام سيطرة نفط S1 يرفع المستوى فوق 50/60، فيخرج الغاز بلون أسود من العازلة ويتصاعد دخان أسود من الشعلة.',
    hintAr:
      'للمعالجة: اضغط على الصمام اليدوي المغلق بعد صمام سيطرة نفط S1 وافتحه (100%) لينخفض المستوى ويختفي التحذير والدخان الأسود.',
    icon: <Droplets className="h-5 w-5 text-emerald-400" />,
  },
  {
    id: 'gas_blow_by',
    titleAr: 'هروب الغاز مع النفط (Gas Blow-by)',
    titleEn: 'Gas Blow-by Fault',
    effectAr:
      'بقاء صمام المسار الجانبي (Bypass) مفتوحاً يهبط بالمستوى في S1 قرب الصفر (< 6/60) فيندفع الغاز عبر أنبوب النفط نحو S2.',
    hintAr:
      'للمعالجة: اضغط على صمام الباي باص اليدوي المفتوح على خط نفط S1 وأغلقه (0%) حتى يعود المستوى للاستقرار.',
    icon: <Flame className="h-5 w-5 text-amber-400" />,
  },
  {
    id: 'air_loss',
    titleAr: 'فقدان هواء السيطرة (Instrument Air Loss)',
    titleEn: 'Control Air Failure',
    effectAr:
      'انغلاق صمام تغذية هواء السيطرة الرئيسي يخفض ضغط الهواء؛ فتُغلق صمامات النفط وغاز المضخات (ATO) وتنفتح صمامات الغاز (ATC).',
    hintAr:
      'للمعالجة: اضغط على الصمام اليدوي عند مخرج خزان الهواء العمودي وافتحه (100%) لاستعادة ضغط هواء السيطرة.',
    icon: <Wind className="h-5 w-5 text-red-400" />,
  },
  {
    id: 'overpressure_psv',
    titleAr: 'ارتفاع الضغط وفتح صمام الأمان (PSV Lift)',
    titleEn: 'Overpressure & PSV Lift',
    effectAr:
      'انغلاق الصمام اليدوي لخط غاز S1 يحبس الغاز ويرفع الضغط فوق 12 kg/cm²، فيفتح صمام الأمان (PSV) لتصريف الغاز مباشرة إلى الفلير العالي.',
    hintAr:
      'للمعالجة: اضغط على الصمام اليدوي المغلق على خط غاز S1 وافتحه (أو افتح الباي باص) لينخفض الضغط ويُغلق صمام الأمان.',
    icon: <Gauge className="h-5 w-5 text-orange-400" />,
  },
  {
    id: 'pump_export_block',
    titleAr: 'انسداد خط تصدير المضخات (Export Block)',
    titleEn: 'Export Line Blockage',
    effectAr:
      'انغلاق صمام خط التصدير الرئيسي يوقف تصريف النفط من S3 فيرتفع مستواها إلى Carry Over ويتصاعد دخان أسود من الفلير الواطئ.',
    hintAr:
      'للمعالجة: اضغط على صمام خط التصدير اليدوي المغلق في منطقة المضخات وافتحه (100%) لاستئناف الضخ وخفض مستوى S3.',
    icon: <AlertTriangle className="h-5 w-5 text-rose-400" />,
  },
  {
    id: 'power_blackout',
    titleAr: 'انقطاع الكهرباء وهبوط الهواء (Power Blackout)',
    titleEn: 'Power & Compressors Trip',
    effectAr:
      'توقف التغذية الكهربائية والمولدات يوقف الضواغط الكهربائية فينخفض ضغط خزان الهواء وتدخل صمامات المحطة وضع الأمان.',
    hintAr:
      'للمعالجة: افتح غرفة الكهرباء والمولدات أو ضاغط الديزل الاحتياطي وأعد تشغيل المولد/الكهرباء أو ضاغط الديزل.',
    icon: <Zap className="h-5 w-5 text-yellow-400" />,
  },
  {
    id: 'h2s_pump_leak',
    titleAr: 'تسرب غاز H₂S السام عند المضخات (H₂S Gas Leak)',
    titleEn: 'Toxic H2S Leak at Pump B',
    effectAr:
      'تسرّب غاز كبريتيد الهيدروجين السام (H₂S) من حشوة المضخة الترددية B مع انتشار سحابة صفراء مخضرّة في منطقة المضخات.',
    hintAr:
      'للطوارئ: اهرب فوراً بإتجاه الهواء نحو نقطة التجمع (أسفل خلف المولدات ≥ 200م). ولإيقاف التسرب: أغلق صمام السحب اليدوي للمضخة B (0%) وصمام عزل غاز المضخات (BV1/BV2).',
    icon: <ShieldAlert className="h-5 w-5 text-lime-400" />,
  },
];

export const FaultSimulationModal: React.FC<FaultSimulationModalProps> = ({
  isOpen,
  inspectorOpen = false,
  sim,
  onClosePicker,
  onLaunchFault,
  onStopSimulation,
  onFocusFault,
  onFocusCarryOverSep,
  onFocusMusterPoint,
}) => {
  // 1. Resolution Report Dialog when user successfully fixed the fault from 3D elements
  if (sim.faultResolvedReport) {
    const rep = sim.faultResolvedReport;
    return (
      <div
        className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-stone-950/75 p-4"
        onClick={onStopSimulation}
      >
        <div
          className="w-full max-w-md rounded-2xl border border-emerald-600/80 bg-stone-900 p-5 shadow-2xl space-y-3.5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2.5 text-emerald-400">
            <CheckCircle2 className="h-6 w-6 shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-stone-50">
              {rep.resultTitleAr}
            </h2>
          </div>

          <div className="rounded-xl border border-stone-800 bg-stone-950/70 p-3 space-y-2 text-xs sm:text-sm">
            <div>
              <span className="font-bold text-amber-300">سبب المشكلة: </span>
              <span className="text-stone-200 leading-relaxed">{rep.causeAr}</span>
            </div>
            <div className="border-t border-stone-800 pt-2">
              <span className="font-bold text-emerald-300">الإجراء التصحيحي المتخذ: </span>
              <span className="text-stone-200 leading-relaxed">{rep.fixSummaryAr}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={onStopSimulation}
              className="flex-1 min-h-[44px] rounded-xl bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-bold text-stone-950 hover:bg-emerald-400 cursor-pointer"
            >
              إيقاف المحاكاة والعودة للوضع الطبيعي
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Active Fault Non-Blocking Floating Banner (while trainee solves it from 3D elements)
  if (sim.activeFault !== 'none' && !isOpen) {
    const activeMeta = FAULT_SCENARIOS.find((f) => f.id === sim.activeFault);
    if (!activeMeta) return null;

    return (
      <div
        className={`pointer-events-auto absolute z-20 rounded-2xl border border-red-600/80 bg-stone-900/96 shadow-2xl transition-all ${
          inspectorOpen
            ? 'top-[58px] inset-x-2.5 px-2.5 py-1.5 md:top-[68px] md:left-4 md:right-auto md:w-[325px] lg:w-[370px] md:p-3'
            : 'top-16 md:top-[68px] left-1/2 -translate-x-1/2 md:translate-x-0 md:left-4 w-[calc(100%-1.25rem)] max-w-xl md:w-[370px] p-3'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 text-xs sm:text-sm font-bold text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            <span className="shrink-0">{activeMeta.icon}</span>
            <span className="truncate">عطل نشط: {activeMeta.titleAr}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeMeta.id === 'h2s_pump_leak' && onFocusMusterPoint && (
              <button
                type="button"
                onClick={onFocusMusterPoint}
                className="rounded-lg border border-emerald-500/80 bg-emerald-950/85 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-900 cursor-pointer"
                title="التوجه لنقطة التجمع الآمنة (+200 م خلف المولدات)"
              >
                نقطة التجمع
              </button>
            )}
            <button
              type="button"
              onClick={() => onFocusFault(activeMeta.id)}
              className="rounded-lg border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-stone-700 cursor-pointer"
              title="توجيه الكاميرا للعطل"
            >
              <span className={inspectorOpen ? 'md:inline hidden' : ''}>توجيه الكاميرا للعطل</span>
              {inspectorOpen && <span className="md:hidden">الكاميرا</span>}
            </button>
            <button
              type="button"
              onClick={onStopSimulation}
              className="flex items-center gap-1 rounded-lg bg-red-600 px-2 py-1 text-[11px] font-bold text-stone-50 hover:bg-red-500 cursor-pointer"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>إيقاف</span>
            </button>
          </div>
        </div>
        <p
          className={`mt-1.5 text-[11px] sm:text-xs text-stone-300 leading-relaxed ${
            inspectorOpen ? 'hidden md:block' : ''
          }`}
        >
          {activeMeta.hintAr}
        </p>
      </div>
    );
  }

  // 2B. Spontaneous Carry Over Alert (dynamically diagnoses actual cause: closed valve vs air loss vs float isolated vs pump capacity)
  const diagnoseCarryOverReason = (sepId: SeparatorId): string => {
    const s = sim.separators[sepId];
    const airLost = !sim.instrumentAirOk || !sim.airHeaderValveOpen || sim.airTankBar <= 1.4;
    if (s.floatIsolated) {
      return 'صماما عزل غرفة الطوافة مغلقان مما منع مسيطر المستوى من التحسس؛ أعد فتح صمامي الطوافة.';
    }
    if (sepId === 'sep_3') {
      const exportOpen = (sim.manualValves.export_line_valve ?? 1) > 0.15;
      if (!exportOpen) {
        return 'انغلق صمام خط التصدير الرئيسي؛ أعد فتحه لاستئناف الضخ وخفض مستوى S3.';
      }
      const anyPumpRunning = sim.pumpsRunning.a || sim.pumpsRunning.b || sim.pumpsRunning.c;
      if (!anyPumpRunning) {
        return 'جميع مضخات التصدير متوقفة؛ شغّل مضختين من سقيفة المضخات لتصريف S3.';
      }
      const runningHasClosedSuction =
        (sim.pumpsRunning.a && (sim.manualValves.pump_a_suction_valve ?? 1) <= 0.15) ||
        (sim.pumpsRunning.b && (sim.manualValves.pump_b_suction_valve ?? 1) <= 0.15) ||
        (sim.pumpsRunning.c && (sim.manualValves.pump_c_suction_valve ?? 1) <= 0.15);
      if (runningHasClosedSuction) {
        return 'صمام السحب اليدوي لإحدى المضخات العاملة مغلق؛ أعد فتح صمام السحب.';
      }
      const pgTrain = sim.valveTrains.pumps_gas;
      const pumpGasBlocked = (!pgTrain.upBlockOpen || !pgTrain.downBlockOpen) && !pgTrain.bypassOpen;
      if (pumpGasBlocked) {
        return 'صمام خط غاز تشغيل المضخات مغلق؛ أعد فتحه لكي تضخ المضخات وتخفض مستوى S3.';
      }
      if ((sim.manualValves.ruhr_gas_air_valve ?? 0) >= 0.5) {
        return 'صمام تحويل الهواء محوّل إلى الروهر مما قطع هواء صمام غاز المضخات الترددية وأغلقه؛ أرجعه إلى «مسار الغازيات» أو شغّل مضخة الروهر الكهربائية.';
      }
      if (airLost) {
        return 'فُقد هواء السيطرة مما أغلق صمام غاز المضخات (ATO) تلقائياً؛ استعد هواء السيطرة أو افتح الباي باص.';
      }
      const pgCtrl = sim.cvControllers.pumps_gas_cv;
      if (!pgCtrl.autoMode && pgCtrl.manualOpening < 0.3) {
        return 'صمام غاز المضخات في الوضع اليدوي بفتحة منخفضة؛ أعده للتشغيل التلقائي (Auto) أو زد الفتحة.';
      }
      return 'جميع الصمامات مفتوحة؛ ارتفع المستوى لتجاوز التدفق الداخل سعة الضخ الحالية — شغّل مضخة إضافية أو اضغط إعادة ضبط.';
    }

    const trainKey = sepId === 'sep_test' ? 'test_oil' : sepId === 'sep_1' ? 'sep1_oil' : 'sep2_oil';
    const cvId = sepId === 'sep_test' ? 'test_oil_train_cv' : sepId === 'sep_1' ? 'sep1_oil_train_cv' : 'sep2_oil_train_cv';
    const train = sim.valveTrains[trainKey];
    const oilPathBlocked = (!train.upBlockOpen || !train.downBlockOpen) && !train.bypassOpen;
    const pdBlocked =
      sepId === 'sep_test' && (!sim.testPdUpOpen || !sim.testPdDownOpen) && !sim.testPdBypassOpen;
    if (oilPathBlocked || pdBlocked) {
      return 'ارتفع مستوى النفط فوق الحد الآمن بسبب انغلاق صمام التصريف اليدوي على الخط؛ أعد فتح الصمام المغلق لإزالة التنبيه والدخان الأسود.';
    }
    if (airLost) {
      return 'فُقد هواء السيطرة مما أغلق صمام تصريف النفط (ATO) تلقائياً؛ استعد هواء السيطرة أو افتح صمام الباي باص.';
    }
    const ctrl = sim.cvControllers[cvId];
    if (!ctrl.autoMode && ctrl.manualOpening < 0.3) {
      return 'صمام السيطرة في الوضع اليدوي بفتحة منخفضة؛ أعده للتشغيل التلقائي (Auto) أو زد الفتحة.';
    }
    return 'جميع الصمامات مفتوحة؛ التدفق الداخل أعلى من قدرة التصريف الحالية، خفّض عدد الآبار أو افتح الباي باص قليلاً.';
  };

  const liveCarrySep = (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).find(
    (sid) => sim.separators[sid].carryOverActive,
  );
  if (sim.activeFault === 'none' && liveCarrySep && !isOpen) {
    return (
      <div
        className={`pointer-events-auto absolute z-20 rounded-2xl border border-red-600/85 bg-stone-900/96 shadow-2xl transition-all ${
          inspectorOpen
            ? 'top-[58px] inset-x-2.5 px-2.5 py-1.5 md:top-[68px] md:left-4 md:right-auto md:w-[325px] lg:w-[370px] md:p-3'
            : 'top-16 md:top-[68px] left-1/2 -translate-x-1/2 md:translate-x-0 md:left-4 w-[calc(100%-1.25rem)] max-w-xl md:w-[370px] p-3'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 text-xs sm:text-sm font-bold text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            <Droplets className="h-4 w-4 shrink-0 text-amber-400" />
            <span className="truncate">
              تنبيه Carry Over في {SEP_NAMES_AR[liveCarrySep]}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onFocusCarryOverSep && (
              <button
                type="button"
                onClick={() => onFocusCarryOverSep(liveCarrySep)}
                className="rounded-lg border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-stone-700 cursor-pointer"
                title="توجيه الكاميرا للعازلة"
              >
                <span className={inspectorOpen ? 'md:inline hidden' : ''}>الكاميرا للعازلة</span>
                {inspectorOpen && <span className="md:hidden">الكاميرا</span>}
              </button>
            )}
            <button
              type="button"
              onClick={onStopSimulation}
              className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-bold text-stone-50 hover:bg-red-500 cursor-pointer"
            >
              إعادة ضبط
            </button>
          </div>
        </div>
        <p
          className={`mt-1.5 text-[11px] sm:text-xs text-stone-300 leading-relaxed ${
            inspectorOpen ? 'hidden md:block' : ''
          }`}
        >
          {diagnoseCarryOverReason(liveCarrySep)}
        </p>
      </div>
    );
  }

  // 2C. Empty Separator Cascade & Pump Low-Level Trip Alert
  const liveEmptySep = (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).find(
    (sid) => sim.separators[sid].emptyAlarmActive,
  );
  if (
    sim.activeFault === 'none' &&
    !liveCarrySep &&
    (liveEmptySep || sim.pumpsTrippedByLowLevel) &&
    !isOpen
  ) {
    const targetSep: SeparatorId = liveEmptySep ?? 'sep_3';
    return (
      <div
        className={`pointer-events-auto absolute z-20 rounded-2xl border border-red-600/85 bg-stone-900/96 shadow-2xl transition-all ${
          inspectorOpen
            ? 'top-[58px] inset-x-2.5 px-2.5 py-1.5 md:top-[68px] md:left-4 md:right-auto md:w-[325px] lg:w-[370px] md:p-3'
            : 'top-16 md:top-[68px] left-1/2 -translate-x-1/2 md:translate-x-0 md:left-4 w-[calc(100%-1.25rem)] max-w-xl md:w-[370px] p-3'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 text-xs sm:text-sm font-bold text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            <span className="truncate">
              {sim.pumpsTrippedByLowLevel
                ? 'إنذار: توقف المضخات والفلير (فراغ S3)'
                : `إنذار: فراغ ${SEP_NAMES_AR[targetSep]}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onFocusCarryOverSep && (
              <button
                type="button"
                onClick={() => onFocusCarryOverSep(targetSep)}
                className="rounded-lg border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-stone-700 cursor-pointer"
              >
                الكاميرا
              </button>
            )}
            <button
              type="button"
              onClick={onStopSimulation}
              className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-bold text-stone-50 hover:bg-red-500 cursor-pointer"
            >
              إعادة ضبط
            </button>
          </div>
        </div>
        <p
          className={`mt-1.5 text-[11px] sm:text-xs text-stone-300 leading-relaxed ${
            inspectorOpen ? 'hidden md:block' : ''
          }`}
        >
          {sim.pumpsTrippedByLowLevel
            ? 'انخفض مستوى S3 مع إغلاق صمامات العازلات اللاحقة تدريجياً فتوقفت المضخات وانطفأت الشعلة تلقائياً. أغلق صمام الباي باص المفتوح لاستعادة التوازن أو اضغط إعادة ضبط.'
            : 'فرغت العازلة نتيجة فتح صمام الـ Bypass؛ العازلات التالية تغلق صماماتها تدريجياً للحفاظ على مستواها.'}
        </p>
      </div>
    );
  }

  // 2D. Un-isolated Gauge Glass Drain Warning Alert
  const liveGaugeWarnSep = (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).find(
    (sid) => sim.separators[sid].gaugeGlassDrainWarningActive,
  );
  if (
    sim.activeFault === 'none' &&
    !liveCarrySep &&
    !liveEmptySep &&
    !sim.pumpsTrippedByLowLevel &&
    liveGaugeWarnSep &&
    !isOpen
  ) {
    return (
      <div
        className={`pointer-events-auto absolute z-20 rounded-2xl border border-red-500/90 bg-red-950/95 shadow-2xl transition-all ${
          inspectorOpen
            ? 'top-[58px] inset-x-2.5 px-2.5 py-1.5 md:top-[68px] md:left-4 md:right-auto md:w-[325px] lg:w-[370px] md:p-3'
            : 'top-16 md:top-[68px] left-1/2 -translate-x-1/2 md:translate-x-0 md:left-4 w-[calc(100%-1.25rem)] max-w-xl md:w-[370px] p-3'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 text-xs sm:text-sm font-bold text-red-200 animate-pulse">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            <span className="truncate">
              تحذير: Drain مبين {SEP_NAMES_AR[liveGaugeWarnSep]} مفتوح قبل العزل!
            </span>
          </div>

          {onFocusCarryOverSep && (
            <button
              type="button"
              onClick={() => onFocusCarryOverSep(liveGaugeWarnSep)}
              className="shrink-0 rounded-lg border border-red-400/60 bg-stone-900 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-stone-800 cursor-pointer"
            >
              الكاميرا للعازلة
            </button>
          )}
        </div>
        <p
          className={`mt-1.5 text-[11px] sm:text-xs text-red-100 leading-relaxed ${
            inspectorOpen ? 'hidden md:block' : ''
          }`}
        >
          أغلق الصمامين العلوي والسفلي لمبين المستوى أولاً وإلا سيتسرب النفط وتفرغ العازلة (لا يتأثر مسيطر الطوافة بعزل المبين).
        </p>
      </div>
    );
  }

  if (!isOpen) return null;

  // 3. Fault Scenario Picker Modal
  return (
    <div
      className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-stone-950/75 p-3 sm:p-4"
      onClick={onClosePicker}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-stone-700 bg-stone-900 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-stone-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-stone-50">
                المحاكاة والأعطال التشغيلية
              </h2>
              <p className="text-[11px] text-stone-400">
                اختر عطلاً لتوجيه الكاميرا ورؤية تأثيره ثم معالجته من المعدات
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClosePicker}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {FAULT_SCENARIOS.map((sc) => {
            const isRunningThis = sim.activeFault === sc.id;
            return (
              <div
                key={sc.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  isRunningThis
                    ? 'border-red-500/80 bg-red-950/30'
                    : 'border-stone-800 bg-stone-950/70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 shrink-0">{sc.icon}</div>
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-stone-100">
                        {sc.titleAr}
                      </h3>
                      <p className="mt-1 text-xs text-stone-300 leading-relaxed">
                        {sc.effectAr}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onLaunchFault(sc.id)}
                    className="min-h-[40px] rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
                  >
                    تشغيل المحاكاة والتوجه للعطل
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {sim.activeFault !== 'none' && (
          <div className="border-t border-stone-800 bg-stone-950/80 p-3 flex justify-between items-center">
            <span className="text-xs text-red-300 font-bold">يوجد عطل قيد المحاكاة حالياً</span>
            <button
              type="button"
              onClick={onStopSimulation}
              className="flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-stone-50 hover:bg-red-500 cursor-pointer"
            >
              <PowerOff className="h-4 w-4" />
              <span>إيقاف المحاكاة</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
