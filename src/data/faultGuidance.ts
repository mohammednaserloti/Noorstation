import { RUHR_EMKO_CHANNELS, evaluateRuhrPanel, isRuhrBaySupplied } from './ruhrPanelModel';
import {
  FeederBreakerId,
  SeparatorId,
  SimulationState,
  SwitchgearBayId,
} from '../scene/types';

export interface FaultGuideEntry {
  id: string;
  severity: 'critical' | 'warning';
  location: 'outdoor' | 'switchgear' | 'plc' | 'power_station';
  locationLabelAr: string;
  titleAr: string;
  causeAr: string;
  fixStepsAr: string[];
  outdoorTargetId?: string;
  switchgearBayId?: SwitchgearBayId;
  switchgearControlId?: string;
  plcHighlightTag?: string;
}

const FEEDER_NAMES: Record<FeederBreakerId, string> = {
  prod_inst: 'بناية الإنتاج والدقيقة',
  elec_ctrl_room: 'غرفة السيطرة الكهربائية',
  cathodic_prot: 'الحماية الكاثودية',
  liquefaction_telecom: 'الإسالة + الاتصالات',
  safety_caravans: 'كرفانات السلامة',
  fire_bldg: 'بناية الإطفاء',
  metering_bldg: 'بناية العدادات',
  telecom_tower: 'برج الاتصالات',
  canteen_bldg: 'بناية المطعم',
};

const SEP_NAMES: Record<SeparatorId, string> = {
  sep_test: 'عازلة الاختبار (Test)',
  sep_1: 'العازلة الأولى (S1)',
  sep_2: 'العازلة الثانية (S2)',
  sep_3: 'العازلة الثالثة (S3)',
};

export function getActiveFaultGuides(sim: SimulationState): FaultGuideEntry[] {
  const guides: FaultGuideEntry[] = [];

  // 1. Outdoor Process Fault Scenarios
  if (sim.activeFault !== 'none' && !sim.faultResolvedReport) {
    if (sim.activeFault === 'carry_over') {
      guides.push({
        id: 'fault_carry_over',
        severity: 'critical',
        location: 'outdoor',
        locationLabelAr: 'العازلة الأولى S1 (خط النفط)',
        titleAr: 'هروب النفط مع الغاز (Carry Over)',
        causeAr: 'انغلاق الصمام اليدوي بعد صمام سيطرة نفط العازلة S1 رفع المستوى فوق 50/60.',
        fixStepsAr: [
          'افتح الصمام اليدوي لخط نفط S1 (أو افتح الباي باص مؤقتاً).',
          'راقب هبوط مستوى S1 وتوقف الدخان الأسود من الفلير العالي.',
        ],
        outdoorTargetId: 'sep1_oil_train_bv2',
      });
    } else if (sim.activeFault === 'gas_blow_by') {
      guides.push({
        id: 'fault_gas_blow_by',
        severity: 'critical',
        location: 'outdoor',
        locationLabelAr: 'العازلة الأولى S1 (صمام الباي باص)',
        titleAr: 'هروب الغاز نحو S2 (Gas Blow-by)',
        causeAr: 'بقاء صمام المسار الجانبي (Bypass) مفتوحاً فرّغ S1 وسمح للغاز بالعبور إلى S2.',
        fixStepsAr: [
          'أغلق صمام الباي باص لنفط العازلة S1 فوراً.',
          'انتظر ارتفاع مستوى السائل وعودة ضغط S2 إلى 5 kg/cm².',
        ],
        outdoorTargetId: 'sep1_oil_train_bypass',
      });
    } else if (sim.activeFault === 'air_loss') {
      guides.push({
        id: 'fault_air_loss',
        severity: 'critical',
        location: 'outdoor',
        locationLabelAr: 'خزان الهواء العمودي',
        titleAr: 'انقطاع هواء السيطرة (Instrument Air Loss)',
        causeAr: 'انغلاق صمام تغذية هواء السيطرة الرئيسي أو هبوط ضغط الخزان.',
        fixStepsAr: [
          'افتح صمام هواء السيطرة الرئيسي عند خزان الهواء العمودي.',
          'تأكد من عمل إحدى الضاغطات حتى يرتفع الضغط فوق 4.2 bar.',
        ],
        outdoorTargetId: 'air_header_valve',
      });
    } else if (sim.activeFault === 'overpressure_psv') {
      guides.push({
        id: 'fault_overpressure_psv',
        severity: 'critical',
        location: 'outdoor',
        locationLabelAr: 'العازلة الأولى S1 (خط الغاز)',
        titleAr: 'ارتفاع الضغط وفتح صمام الأمان (PSV)',
        causeAr: 'انغلاق الصمام اليدوي لخط غاز S1 احتبس الغاز ورفع الضغط فوق 12 kg/cm².',
        fixStepsAr: [
          'افتح الصمام اليدوي على خط غاز العازلة S1.',
          'سيعود الضغط إلى 10 kg/cm² ويُغلق صمام الأمان PSV تلقائياً.',
        ],
        outdoorTargetId: 'sep_1_gas_train_bv2',
      });
    } else if (sim.activeFault === 'pump_export_block') {
      guides.push({
        id: 'fault_pump_export_block',
        severity: 'critical',
        location: 'outdoor',
        locationLabelAr: 'منطقة المضخات الترددية (صمام التصدير)',
        titleAr: 'انسداد خط التصدير وامتلاء S3',
        causeAr: 'انغلاق صمام التصدير الرئيسي أوقف تفريغ العازلة الثالثة S3.',
        fixStepsAr: [
          'افتح صمام خط التصدير (أو وجّه التدفق نحو الخزانات).',
          'راقب انخفاض مستوى العازلة S3 وتوقف الدخان الأسود.',
        ],
        outdoorTargetId: 'export_line_valve',
      });
    } else if (sim.activeFault === 'power_blackout') {
      guides.push({
        id: 'fault_power_blackout',
        severity: 'critical',
        location: 'switchgear',
        locationLabelAr: 'بناية الكهرباء — قسم الوطنية',
        titleAr: 'انقطاع الكهرباء وهبوط ضغط الهواء',
        causeAr: 'فصل القاطع الرئيسي أو انقطاع التغذية أوقف ضاغطات الهواء الكهربائية.',
        fixStepsAr: [
          'ادخل بناية الكهرباء وأغلق القاطع الرئيسي للوطنية أو حوّل السلكتر للمولدات.',
          'أو شغّل ضاغطة الديزل الاحتياطية في سقيفة الضاغطات.',
        ],
        switchgearBayId: 'bay_utility',
        switchgearControlId: 'sg_utility_breaker',
      });
    } else if (sim.activeFault === 'h2s_pump_leak') {
      guides.push({
        id: 'fault_h2s_pump_leak',
        severity: 'critical',
        location: 'outdoor',
        locationLabelAr: 'سقيفة المضخات الترددية (المضخة B)',
        titleAr: 'تسرّب غاز H₂S السام عند المضخة B',
        causeAr: 'تلف حشوة المضخة الترددية B مع استمرار سحب النفط وتغذية غاز التشغيل.',
        fixStepsAr: [
          'أخلِ باتجاه الريح نحو نقطة التجمع (جنوب بوابة الدخول).',
          'أغلق صمام سحب المضخة B وأغلق صمام تغذية غاز المضخات.',
        ],
        outdoorTargetId: 'pump_b_suction_valve',
      });
    }
  }

  // 2. Gauge Glass Un-isolated Drain Warning
  for (const sid of ['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]) {
    const s = sim.separators[sid];
    if (s.gaugeGlassDrainWarningActive) {
      guides.push({
        id: `fault_gg_drain_${sid}`,
        severity: 'critical',
        location: 'outdoor',
        locationLabelAr: `${SEP_NAMES[sid]} — مبين المستوى`,
        titleAr: `تحذير درين مبين المستوى مفتوح (${SEP_NAMES[sid]})`,
        causeAr: 'فتح صمام الدرين قبل غلق الصمامين العلوي والسفلي يسبب خروج النفط وتفريغ العازلة!',
        fixStepsAr: [
          'أغلق الصمامين العلوي والسفلي لمبين المستوى فوراً أو أغلق صمام الدرين.',
        ],
        outdoorTargetId: `${sid}_gauge_glass`,
      });
    }
  }

  // 3. Switchgear & Ruhr Electrical Room Faults
  const sg = sim.switchgear;
  const f = sg.faults;

  if (f?.utilityLoss) {
    guides.push({
      id: 'sg_utility_loss',
      severity: 'critical',
      location: 'switchgear',
      locationLabelAr: 'بناية الكهرباء — قسم الوطنية (1)',
      titleAr: 'انقطاع جهد خط الوطنية',
      causeAr: 'غياب الجهد على خط التغذية الوطني الرئيسي (380V).',
      fixStepsAr: [
        'حوّل سلكتر المصدر إلى «المولدات» لتغذية المحطة مؤقتاً.',
        'أو أزل عطل الوطنية من قائمة أعطال اللوحة.',
      ],
      switchgearBayId: 'bay_utility',
      switchgearControlId: 'sg_source_selector',
    });
  }

  if (f?.extLightingTrip) {
    guides.push({
      id: 'sg_ext_light_trip',
      severity: 'warning',
      location: 'switchgear',
      locationLabelAr: 'بناية الكهرباء — قسم الإنارة (3)',
      titleAr: 'تريب قاطع الإنارة الخارجية',
      causeAr: 'فصل قاطع الإنارة الخارجية بسبب حمل زائد أو قصر.',
      fixStepsAr: [
        'افحص عطل الإنارة وأزل الفصل ثم أعد تشغيل سلكتر الإنارة.',
      ],
      switchgearBayId: 'bay_lighting_ab',
      switchgearControlId: 'sg_ext_lighting',
    });
  }

  if (f?.compAFault) {
    guides.push({
      id: 'sg_comp_a_fault',
      severity: 'critical',
      location: 'switchgear',
      locationLabelAr: 'بناية الكهرباء — الضاغطة A (2)',
      titleAr: 'عطل حراري في الضاغطة A',
      causeAr: 'فصل مرحل الحماية الحراري لمحرك الضاغطة A.',
      fixStepsAr: [
        'حوّل سلكتر الضاغطتين إلى B وشغّل الضاغطة B كبديل فوري.',
        'ثم أعد ضبط عطل الضاغطة A من قائمة الأعطال.',
      ],
      switchgearBayId: 'bay_lighting_ab',
      switchgearControlId: 'sg_comp_ab_selector',
    });
  }

  if (f?.compBFault) {
    guides.push({
      id: 'sg_comp_b_fault',
      severity: 'critical',
      location: 'switchgear',
      locationLabelAr: 'بناية الكهرباء — الضاغطة B (4)',
      titleAr: 'عطل حراري في الضاغطة B',
      causeAr: 'فصل مرحل الحماية الحراري لمحرك الضاغطة B.',
      fixStepsAr: [
        'حوّل سلكتر الضاغطتين إلى A وشغّل الضاغطة A.',
        'أزل عطل الضاغطة B من قائمة الأعطال.',
      ],
      switchgearBayId: 'bay_comp_b',
      switchgearControlId: 'sg_comp_b_on',
    });
  }

  for (const [fid, active] of Object.entries(f?.feederFaults || {}) as [FeederBreakerId, boolean][]) {
    if (!active) continue;
    const bay: SwitchgearBayId =
      fid === 'prod_inst'
        ? 'bay_lighting_ab'
        : fid === 'elec_ctrl_room' || fid === 'cathodic_prot' || fid === 'fire_bldg' || fid === 'metering_bldg'
          ? 'bay_feeders_left'
          : 'bay_feeders_right';
    guides.push({
      id: `sg_feeder_${fid}`,
      severity: 'warning',
      location: 'switchgear',
      locationLabelAr: 'بناية الكهرباء — قواطع المغذيات',
      titleAr: `تريب مغذي: ${FEEDER_NAMES[fid]}`,
      causeAr: `فصل قاطع تغذية ${FEEDER_NAMES[fid]} بالحماية.`,
      fixStepsAr: [
        'أزل حالة التريب من أيقونة الأعطال ثم أعد توصيل القاطع من اللوحة.',
      ],
      switchgearBayId: bay,
      switchgearControlId: `sg_feeder_${fid}`,
    });
  }

  if (sg.ro.faultActive || sg.ro.emergencyLatched) {
    guides.push({
      id: 'sg_ro_trip',
      severity: 'critical',
      location: 'switchgear',
      locationLabelAr: 'بناية الكهرباء — قسم الروهر (7)',
      titleAr: sg.ro.emergencyLatched ? 'قسم الروهر مقفول بزر الطوارئ EMERGENCY' : 'عطل FAULT في قسم الروهر',
      causeAr: sg.ro.emergencyLatched
        ? 'تم ضغط زر EMERGENCY الفطري في قسم الروهر.'
        : 'انقطاع أو حمل زائد في تغذية منظومة الروهر.',
      fixStepsAr: sg.ro.emergencyLatched
        ? ['اضغط زر EMERGENCY الأحمر لتحريره ثم اضغط ON الأخضر.']
        : ['أزل العطل من قائمة الأعطال ثم اضغط زر ON الأخضر.'],
      switchgearBayId: 'bay_ro',
      switchgearControlId: sg.ro.emergencyLatched ? 'ro_btn_emergency' : 'ro_btn_on',
    });
  }

  const ruhrDerived = evaluateRuhrPanel(sg.ruhr, sim.simTimeSec, isRuhrBaySupplied(sim));
  if (ruhrDerived.anyTripCondition) {
    const tripNames: string[] = [];
    if (ruhrDerived.suctionPsTripped) tripNames.push('ضغط السحب (-S5)');
    if (ruhrDerived.dischargePsTripped) tripNames.push('ضغط الطرد');
    if (ruhrDerived.mccFault) tripNames.push('حماية القاطع (-S7 MCC)');
    if (ruhrDerived.esdTripped) tripNames.push('إيقاف الطوارئ (-S6 ESD)');
    if (sg.ruhr.faults.spareTrip) tripNames.push('الحماية الإضافية (Spare)');
    ruhrDerived.teHighHighTrips.forEach((t, i) => {
      if (t) tripNames.push(`حرارة ${RUHR_EMKO_CHANNELS[i].tag} (HH)`);
    });

    guides.push({
      id: 'sg_ruhr_trip',
      severity: 'critical',
      location: 'switchgear',
      locationLabelAr: 'بناية الكهرباء — بنل مضخة الروهر (8 & 9)',
      titleAr: `فصل حماية مضخة الروهر (${tripNames.join('، ')})`,
      causeAr: 'تحققت إشارة حماية منعت تشغيل الكونتاكتور (-K1/-KM1).',
      fixStepsAr: [
        'عالج إشارة العطل (افتح صمام السحب/التصدير أو برّد EMKO أو أزل تريب الحماية).',
        'اضغط Silent لكتم البزر ثم اضغط Reset لتضيء Ready.',
      ],
      switchgearBayId: 'bay_ruhr_left',
      switchgearControlId: 'ruhr_btn_reset',
    });
  }

  // 3B. Gas Pumps Air Starvation caused by Ruhr Air Selector Valve
  if ((sim.manualValves.ruhr_gas_air_valve ?? 0) >= 0.5) {
    guides.push({
      id: 'ruhr_air_diverted_fault',
      severity: 'warning',
      location: 'outdoor',
      locationLabelAr: 'صمام تحويل الهواء (بجانب العازلة S3 والروهر)',
      titleAr: 'خلل: انقطاع هواء صمام غاز المضخات (محوّل إلى الروهر)',
      causeAr:
        'تحويل صمام الهواء اليدوي إلى مسار مضخة الروهر قطع إشارة الهواء (3-15 psi) عن صمام غاز المضخات الترددية فأُغلق تلقائياً (Fail-Closed ATO) وتوقفت المضخات الترددية.',
      fixStepsAr: [
        'إن كنت تريد إعادة تشغيل المضخات الترددية: أرجع الصمام الأصفر المزدوج إلى «مسار الغازيات».',
        'وإن كنت تشغّل الروهر: تأكد من فتح صمام سحب الروهر وعمل مضخة الروهر الكهربائية لتعويض الضخ.',
      ],
      outdoorTargetId: 'ruhr_gas_air_valve',
    });
  }

  // 4. Power Station Shed Breaker Off
  if (!sim.powerStationBreakerClosed) {
    guides.push({
      id: 'power_station_off',
      severity: 'critical',
      location: 'power_station',
      locationLabelAr: 'محطة الطاقة (Power Station)',
      titleAr: 'فصل التغذية عن مضخات الخزانات (Power Station)',
      causeAr: 'قاطع جملون Power Station مفصول، ما يمنع تشغيل مضخات الخزانات وصمامات MOV.',
      fixStepsAr: [
        'توجه إلى Power Station وأغلق القاطع الرئيسي لتغذية المضخات P-101/P-102.',
      ],
      outdoorTargetId: 'power_station',
    });
  }

  // 5. Tank Pumps & PLC SCADA Faults
  const plc = sim.plc;
  if (plc.faults.strainerAClog || plc.pdt001a >= 1.5) {
    guides.push({
      id: 'plc_strainer_a_clog',
      severity: 'critical',
      location: 'plc',
      locationLabelAr: 'مضخات الخزانات / شاشة PLC — Strainer A',
      titleAr: `انسداد المصفاة A — فرق ضغط عالٍ PDT-001A (${plc.pdt001a.toFixed(2)} bar)`,
      causeAr: 'تراكم الشوائب في Strainer A رفع فرق الضغط إلى حد HH وأضعف سحب البوستر P-101A.',
      fixStepsAr: [
        'حوّل الضخ إلى المسار الاحتياطي Train B (افتح MOV-003 و MOV-004 وشغّل P-101B).',
        'أغلق MOV-001 ونظّف/أعد ضبط Strainer A من نافذة PLC.',
      ],
      outdoorTargetId: 'strainer_a',
      plcHighlightTag: 'PDT-001A',
    });
  }
  if (plc.faults.strainerBClog || plc.pdt001b >= 1.5) {
    guides.push({
      id: 'plc_strainer_b_clog',
      severity: 'critical',
      location: 'plc',
      locationLabelAr: 'مضخات الخزانات / شاشة PLC — Strainer B',
      titleAr: `انسداد المصفاة B — فرق ضغط عالٍ PDT-001B (${plc.pdt001b.toFixed(2)} bar)`,
      causeAr: 'تراكم الشوائب في Strainer B يقيّد تغذية المضخة P-101B.',
      fixStepsAr: [
        'حوّل الضخ إلى المسار Train A (MOV-001/002 + P-101A).',
        'اعزل ونظّف Strainer B من شاشة PLC.',
      ],
      outdoorTargetId: 'strainer_b',
      plcHighlightTag: 'PDT-001B',
    });
  }
  if (plc.faults.p101aWindingHH || plc.pumps.p101a.faultTrip) {
    guides.push({
      id: 'plc_p101a_trip',
      severity: 'critical',
      location: 'plc',
      locationLabelAr: 'شاشة PLC — Booster Pump 00-P-101A (132 kW)',
      titleAr: 'فصل مضخة البوستر P-101A (TT-101A-W1 / حماية)',
      causeAr:
        plc.faults.p101aWindingHH
          ? 'ارتفاع حرارة ملفات المحرك فوق حد الفصل الرسمي (إنذار 145°C / فصل 155°C — ABB TTH200 E1).'
          : plc.faults.p101aVibHH
            ? 'ارتفاع اهتزاز بيرنك المضخة فوق حد الفصل (إنذار 4.5 / فصل 7.0 mm/s RMS).'
            : 'فصل المضخة بسبب إنترلوك صمامات MOV-001/002 أو انقطاع التغذية.',
      fixStepsAr: [
        'تحقق من قيم TT-101A-W1..W3 و VT-101A-A/B في تبويب BOOSTER PUMP.',
        'أزل العطل بعد التبريد أو شغّل البوستر البديلة P-101B بعد فتح MOV-003 و MOV-004.',
      ],
      outdoorTargetId: 'p101a',
      plcHighlightTag: 'P-101A',
    });
  }
  if (plc.faults.p102bSealLeak || plc.pumps.p102b.faultTrip) {
    guides.push({
      id: 'plc_p102b_trip',
      severity: 'critical',
      location: 'plc',
      locationLabelAr: 'شاشة PLC — Main Pump 00-P-102B (615 kW VSD)',
      titleAr: 'فصل المضخة الرئيسية P-102B (I_102B2_BRN_ALM)',
      causeAr:
        plc.faults.p102bSealLeak
          ? 'عطل إشارة تيار/سرعة محرك P-102B في SWB-01 (I_102B2_BRN_ALM — ACTUAL CURRENT BURN OUT).'
          : 'فصل المضخة لعدم فتح MOV-008/009 أو توقف مضخات البوستر أو فصل تغذية 11kV SWB-01.',
      fixStepsAr: [
        'راجع حالة VSD وقنوات I_102B1/B2/B3 في تبويبي ONE LINE DIAGRAM و PLC AI 02.',
        'استمر بالتصدير عبر المضخة الرئيسية P-102A مع بوستر شغّال ثم اعمل Reset All بعد الإصلاح.',
      ],
      outdoorTargetId: 'p102b',
      plcHighlightTag: 'P-102B',
    });
  }

  return guides;
}
