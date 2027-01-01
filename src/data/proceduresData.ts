import { CameraPresetId, SimulationState } from '../scene/types';

export type ProcedureId = 'startup' | 'shutdown' | 'loto';

export interface ProcedureStep {
  id: string;
  titleAr: string;
  instructionAr: string;
  presetId?: CameraPresetId;
  checkLive?: (sim: SimulationState) => boolean;
  liveHintAr?: (sim: SimulationState) => string;
}

export interface ProcedureDefinition {
  id: ProcedureId;
  titleAr: string;
  subtitleAr: string;
  steps: ProcedureStep[];
}

export const STATION_PROCEDURES: ProcedureDefinition[] = [
  {
    id: 'startup',
    titleAr: 'تشغيل المحطة بأمان (Start-up)',
    subtitleAr: 'تسلسل منظم يربط الفحص مباشرة بقراءات المحاكي الحية',
    steps: [
      {
        id: 'pwr',
        titleAr: '1) التحقق من الكهرباء والـ UPS',
        instructionAr: 'تأكد من توفر التغذية الكهربائية وأن قاطع محطة الطاقة مغلق والـ UPS يعمل.',
        presetId: 'power_station',
        checkLive: (sim) => sim.powerOk && sim.powerStationBreakerClosed,
        liveHintAr: (sim) =>
          sim.powerOk && sim.powerStationBreakerClosed
            ? 'الكهرباء جاهزة وقاطع المحطة مغلق.'
            : 'انتظر أو أغلق قاطع محطة الطاقة وشغّل الكهرباء.',
      },
      {
        id: 'air',
        titleAr: '2) تأمين هواء الأجهزة (Instrument Air)',
        instructionAr: 'افتح صمام هيدر هواء الأجهزة وتأكد أن ضغط الهواء طبيعي لتشغيل الصمامات الهوائية.',
        presetId: 'electrical_air',
        checkLive: (sim) => sim.instrumentAirOk && sim.airHeaderValveOpen && sim.airTankBar >= 4.5,
        liveHintAr: (sim) =>
          sim.instrumentAirOk && sim.airHeaderValveOpen
            ? `هواء الأجهزة جاهز (${sim.airTankBar.toFixed(1)} bar).`
            : 'افتح هيدر هواء الأجهزة وشغّل الضاغط.',
      },
      {
        id: 'valves',
        titleAr: '3) التأكد من وضع الصمامات الرئيسية',
        instructionAr: 'افحص صمامات العزل على عازلة S1 وتأكد من فتح خط المانيفولد نحو S1.',
        presetId: 'sep_1',
        checkLive: (sim) => sim.manifoldToSep1Open && (sim.valveTrains.sep1_oil.upBlockOpen ?? true),
        liveHintAr: (sim) =>
          sim.manifoldToSep1Open
            ? 'مسار المانيفولد إلى S1 مفتوح.'
            : 'افتح صمام المانيفولد إلى العازلة S1.',
      },
      {
        id: 'controllers',
        titleAr: '4) وضع المسيطرات على AUTO',
        instructionAr: 'تحقق من أن مسيطر مستوى العازلة S1 ومسيطر الغاز في وضع التشغيل الآلي AUTO.',
        presetId: 'sep_1',
        checkLive: (sim) =>
          sim.cvControllers.sep1_oil_train_cv.autoMode && sim.cvControllers.sep_1_gas_train_cv.autoMode,
        liveHintAr: (sim) =>
          sim.cvControllers.sep1_oil_train_cv.autoMode && sim.cvControllers.sep_1_gas_train_cv.autoMode
            ? 'مسيطرات S1 بوضع AUTO.'
            : 'حوّل مسيطر النفط والغاز لـ S1 إلى AUTO.',
      },
      {
        id: 'steady',
        titleAr: '5) استقرار التشغيل ومراقبة التدفق',
        instructionAr: 'تأكد من أن المحاكاة شغّالة بدون عطل فعّال وأن مستوى S1 ضمن النطاق الآمن (15–50).',
        presetId: 'overview',
        checkLive: (sim) =>
          sim.running &&
          sim.activeFault === 'none' &&
          sim.separators.sep_1.level >= 15 &&
          sim.separators.sep_1.level <= 50,
        liveHintAr: (sim) =>
          `المستوى الحالي: ${sim.separators.sep_1.level.toFixed(1)}/60 · الأعطال: ${sim.activeFault === 'none' ? 'لا يوجد' : 'موجود عطل'}`,
      },
    ],
  },
  {
    id: 'shutdown',
    titleAr: 'إيقاف المحطة الآمن (Shutdown)',
    subtitleAr: 'خطوات التخفيض والتفريغ والعزل بالترتيب الصحيح',
    steps: [
      {
        id: 'stop_inlet',
        titleAr: '1) إغلاق دخول المانيفولد إلى S1',
        instructionAr: 'أوقف التغذية الداخلة إلى العازلة الأولى S1 قبل أي إجراء عزل أو تفريغ.',
        presetId: 'manifold',
        checkLive: (sim) => !sim.manifoldToSep1Open,
        liveHintAr: (sim) =>
          !sim.manifoldToSep1Open ? 'الدخول إلى S1 مغلق بأمان.' : 'أغلق صمام المانيفولد المتجه إلى S1.',
      },
      {
        id: 'verify_flares',
        titleAr: '2) التأكد من جاهزية الفلير للتنفيس',
        instructionAr: 'تأكد أن الفلير العالي مشتعل وجاهز لاستيعاب أي غاز متبقٍ أثناء الإيقاف.',
        presetId: 'flare',
        checkLive: (sim) => sim.highFlareLit,
        liveHintAr: (sim) =>
          sim.highFlareLit ? 'الفلير العالي مشتعل وجاهز.' : 'تأكد من إشعال الفلير العالي.',
      },
      {
        id: 'stop_pumps',
        titleAr: '3) إيقاف مضخات الدفع (إن كانت تعمل)',
        instructionAr: 'أوقف مضخات الخزانات P-101A/B و P-102A/B أو أكد عدم تشغيلها.',
        presetId: 'tank_pumps',
        checkLive: (sim) =>
          !sim.plc.pumps.p101a.running &&
          !sim.plc.pumps.p101b.running &&
          !sim.plc.pumps.p102a.running &&
          !sim.plc.pumps.p102b.running,
        liveHintAr: (sim) =>
          !sim.plc.pumps.p101a.running && !sim.plc.pumps.p102a.running
            ? 'جميع مضخات الخزانات متوقفة.'
            : 'أوقف مضخات الخزانات من شاشة PLC.',
      },
      {
        id: 'isolate_train',
        titleAr: '4) إغلاق صمامات العزل على خط S1',
        instructionAr: 'أغلق صمامات البلوك (Up/Down Block) بعد تفريغ الضغط تدريجياً ثم وثّق الإيقاف.',
        presetId: 'sep_1',
      },
    ],
  },
  {
    id: 'loto',
    titleAr: 'العزل الآمن للصيانة (LOTO)',
    subtitleAr: 'قفل ووضع بطاقة تحذير (Lockout / Tagout) قبل تسليم المعدة للصيانة',
    steps: [
      {
        id: 'identify',
        titleAr: '1) تحديد المعدة وتصريح العمل',
        instructionAr: 'راجع رقم المعدة وموقعها واطلب تصريح العمل (PTW) من المشرف قبل اللمس.',
        presetId: 'overview',
      },
      {
        id: 'close_iso',
        titleAr: '2) إغلاق صمامات الدخول والخروج',
        instructionAr: 'أغلق جميع صمامات التغذية والتصريف وأوقف الكهرباء عن المحرك أو المضخة.',
        presetId: 'pumps_sump',
      },
      {
        id: 'depressurize',
        titleAr: '3) تنفيس الضغط وتصريف السائل',
        instructionAr: 'نفّس الضغط المحصور نحو الفلير وتأكد من تفريغ السوائل بأمان نحو المُعدة.',
        presetId: 'scrubber',
      },
      {
        id: 'zero_energy',
        titleAr: '4) التحقق من الصفر طاقة (Zero Energy)',
        instructionAr: 'تأكد من أن جميع العدادات تقرأ صفراً ولا يوجد ضغط أو كهرباء قبل بدء الصيانة.',
        presetId: 'sep_1',
      },
      {
        id: 'apply_tag',
        titleAr: '5) وضع القفل والبطاقة الحمراء (LOTO)',
        instructionAr: 'ثبّت القفل والبطاقة الحمراء على الصمامات والقواطع وبلّغ الشفت وسجّلها بالمحطة المشتركة.',
        presetId: 'electrical_air',
      },
    ],
  },
];
