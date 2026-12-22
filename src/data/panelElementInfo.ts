import { PanelElementInfo } from '../components/PanelElementInfoCard';
import { SimulationState } from '../scene/types';
import { RUHR_EMKO_CHANNELS, RuhrLampSpec } from './ruhrPanelModel';

export function getRuhrLampInfo(lamp: RuhrLampSpec, lit: boolean): PanelElementInfo {
  const detailsMap: Record<string, { details: string; purpose: string }> = {
    ruhr_lamp_220v: {
      details: 'لمبة زرقاء أعلى الباب الأيسر تضيء عند وصول تغذية 220/380VAC من قسم الروهر بالسويج گير.',
      purpose: 'التأكد الفوري من وجود الجهد الرئيسي داخل البنل قبل تشغيل دائرة السيطرة.',
    },
    ruhr_lamp_24v: {
      details: 'لمبة خضراء (-H1) تضيء بعد تدوير السلكتر سويج الأخضر وتجهيز محول -V1 بجهد 24VDC.',
      purpose: 'إثبات جاهزية تغذية جميع الريليات ولمبات الإنذار وشاشات الحرارة EMKO.',
    },
    ruhr_lamp_p1: {
      details: 'لمبة خضراء (P1) تشير إلى سلامة تغذية وضغط خط السحب لمضخة الروهر.',
      purpose: 'السماح بإقلاع المضخة والتأكد من عدم جفاف خط السحب.',
    },
    ruhr_lamp_p2: {
      details: 'لمبة خضراء (P2) تشير إلى سلامة ضغط الطرد وجاهزية خط الدفع.',
      purpose: 'التأكد من عدم وجود انسداد أو فصل على خط دفع التصدير.',
    },
    ruhr_lamp_mcc_fault: {
      details: 'لمبة حمراء (-H13) تضيء عند فصل قاطع الحماية الرئيسي أو مرحل زيادة الحمل (Overload) في MCC.',
      purpose: 'حماية محرك مضخة الروهر من القصر والتيار العالي.',
    },
    ruhr_lamp_dis_ps: {
      details: 'لمبة حمراء (-H5) تضيء عند ارتفاع ضغط الطرد عن الحد المسموح به (High Discharge Pressure).',
      purpose: 'إيقاف المضخة تلقائياً عند انسداد خط الدفع لحماية الأنابيب والمضخة.',
    },
    ruhr_lamp_suc_ps: {
      details: 'لمبة حمراء (-H4) تضيء عند هبوط ضغط السحب أو إغلاق صمام سحب الروهر (-S5).',
      purpose: 'منع تشغيل المضخة على الجفاف (Dry Run) وحماية الحشوات والمحاور.',
    },
    ruhr_lamp_es: {
      details: 'لمبة حمراء (-H3) تضيء عند تفعيل زر إيقاف الطوارئ (ESD / -S6).',
      purpose: 'إيقاف فوري وآمن للمضخة في حالات الطوارئ أو الخطر.',
    },
    ruhr_lamp_start: {
      details: 'لمبة خضراء (-KM1) تضيء عند إغلاق الكونتاكتور الرئيسي ودوران محرك مضخة الروهر.',
      purpose: 'تأكيد التشغيل الفعلي للمضخة في الموقع.',
    },
    ruhr_lamp_ready: {
      details: 'لمبة خضراء (-H2) تضيء بعد الضغط على Reset وخلو المنظومة من أي فصل حماية.',
      purpose: 'بيان أن دائرة السيطرة متماسكة وجاهزة لقبول أمر التشغيل (I).',
    },
  };

  if (lamp.id.startsWith('ruhr_lamp_te')) {
    const isHH = lamp.id.endsWith('_hh');
    const num = lamp.label.replace(/[^\d]/g, '');
    const ch = RUHR_EMKO_CHANNELS.find((c) => c.tag === `TE${num}`);
    return {
      id: lamp.id,
      nameAr: lamp.labelAr,
      tag: `${lamp.label}${lamp.schematicRef ? ` · ${lamp.schematicRef}` : ''}`,
      statusLabel: lit ? (isHH ? 'فصل حماية نشط' : 'تحذير حرارة') : 'طبيعية',
      statusTone: lit ? (isHH ? 'fault' : 'warn') : 'ok',
      detailsAr: ch
        ? `مؤشر ${isHH ? 'فصل (HH)' : 'تحذير (H)'} لقناة الحرارة ${ch.tag} (${ch.titleAr}) عند تجاوز ${isHH ? ch.highHighC : ch.highC}°C.`
        : lamp.labelAr,
      purposeAr: isHH
        ? 'إيقاف المضخة فوراً لحماية الرولمانات أو ملفات المحرك من التلف الحراري.'
        : 'تنبيه المشغل صوتياً وضوئياً قبل وصول الحرارة إلى حد الفصل (Trip).',
    };
  }

  const found = detailsMap[lamp.id];
  return {
    id: lamp.id,
    nameAr: lamp.labelAr,
    tag: `${lamp.label}${lamp.schematicRef ? ` · ${lamp.schematicRef}` : ''}`,
    statusLabel: lit ? 'مضيئة' : 'مطفأة',
    statusTone: lit ? (lamp.color === 'red' ? 'fault' : lamp.color === 'yellow' ? 'warn' : 'ok') : 'idle',
    detailsAr: found?.details ?? `لمبة إشارة ${lamp.labelAr} على الباب الأيسر لبنل مضخة الروهر.`,
    purposeAr: found?.purpose ?? 'توضيح حالة الإشارة أو الاحتياط في لوحة التحكم بالروهر.',
  };
}

export function getRuhrEmkoInfo(index: number, tempC: number, powered: boolean): PanelElementInfo {
  const ch = RUHR_EMKO_CHANNELS[index] ?? RUHR_EMKO_CHANNELS[0];
  const isHH = powered && tempC >= ch.highHighC;
  const isH = powered && !isHH && tempC >= ch.highC;
  return {
    id: `emko_${ch.tag}`,
    nameAr: `${ch.tag} — ${ch.titleAr}`,
    tag: `${ch.tag} · H=${ch.highC}°C / HH=${ch.highHighC}°C`,
    statusLabel: !powered ? 'مطفأة' : isHH ? `${tempC.toFixed(1)}°C (فصل HH)` : isH ? `${tempC.toFixed(1)}°C (تحذير H)` : `${tempC.toFixed(1)}°C (طبيعي)`,
    statusTone: !powered ? 'idle' : isHH ? 'fault' : isH ? 'warn' : 'ok',
    detailsAr: `جهاز قياس حرارة رقمي EMKO على الباب الأيمن لبنل الروهر يقرأ حساس RTD لـ ${ch.titleAr}. القراءة الطبيعية أثناء التشغيل حوالي ${ch.runningNominalC}°C.`,
    purposeAr: `مراقبة الحرارة المستمرة وإصدار تحذير (H) عند ${ch.highC}°C ثم فصل حماية فوري (HH) عند ${ch.highHighC}°C لمنع احتراق المحرك أو تلف الرولمانات.`,
  };
}

export function getRuhrCircuitElementInfo(elementId: string, sim: SimulationState): PanelElementInfo | null {
  const ruhr = sim.switchgear.ruhr;
  const map: Record<string, PanelElementInfo> = {
    q6: {
      id: 'ruhr_q6',
      nameAr: 'قاطع القدرة الرئيسي (-Q6)',
      tag: '-Q6 · 3P CB 380V',
      statusLabel: ruhr.voltageV > 100 ? `${ruhr.voltageV}V واصل` : 'بدون تغذية',
      statusTone: ruhr.voltageV > 100 ? 'ok' : 'idle',
      detailsAr: 'قاطع ثلاثي الأقطاب يفصل ويوصل جهد التغذية 380VAC القادم من السويج گير نحو الكونتاكتور الرئيسي.',
      purposeAr: 'حماية الدائرة الكهربائية الرئيسية للمضخة من القصر والعزل الآمن أثناء الصيانة.',
    },
    km1: {
      id: 'ruhr_km1',
      nameAr: 'الكونتاكتور الرئيسي (-KM1)',
      tag: '-KM1 · Main Contactor',
      statusLabel: ruhr.motorRunning ? 'مغلق (تشغيل)' : 'مفتوح (متوقف)',
      statusTone: ruhr.motorRunning ? 'ok' : 'idle',
      detailsAr: 'مفتاح كهرومغناطيسي يعمل بإشارة 24VDC من دائرة السيطرة عند ضغط زر التشغيل I ووجود Readiness.',
      purposeAr: 'توصيل أو فصل التيار العالي عن محرك مضخة الروهر الكهربائية بأمان وعن بُعد.',
    },
    m1: {
      id: 'ruhr_m1',
      nameAr: 'محرك مضخة الروهر (-M1)',
      tag: '-M1 · 3~ 380V Motor',
      statusLabel: ruhr.motorRunning ? `يعمل (${ruhr.currentA[0].toFixed(1)} A)` : 'متوقف',
      statusTone: ruhr.motorRunning ? 'ok' : 'idle',
      detailsAr: 'محرك كهربائي ثلاثي الأطوار يدير مضخة الروهر لسحب النفط من العازلة الثالثة S3 وضخه لخط التصدير.',
      purposeAr: 'تعويض أو مساندة المضخات الترددية الغازية في ضخ النفط نحو التصدير.',
    },
    v1: {
      id: 'ruhr_v1',
      nameAr: 'محول التغذية (-V1 PSU)',
      tag: '-V1 · 220VAC → 24VDC',
      statusLabel: ruhr.voltageV > 100 ? 'يعمل' : 'متوقف',
      statusTone: ruhr.voltageV > 100 ? 'ok' : 'idle',
      detailsAr: 'مزود قدرة يحوّل جهد 220VAC إلى 24VDC لتشغيل جميع ريليات ولمبات الحماية والسيطرة.',
      purposeAr: 'توفير جهد تحكم آمن ومنخفض لدوائر الحماية والإشارة داخل البنل.',
    },
    green_sel: {
      id: 'ruhr_green_sel',
      nameAr: 'السلكتر سويج الأخضر (24VDC)',
      tag: 'Green Selector',
      statusLabel: ruhr.greenSelectorOn ? 'تشغيل (ON)' : 'إيقاف (OFF)',
      statusTone: ruhr.greenSelectorOn ? 'ok' : 'idle',
      detailsAr: 'مفتاح اختيار دوار يفعّل جهد السيطرة 24VDC (-H1) داخل بنل الروهر.',
      purposeAr: 'الخطوة الثانية لتجهيز البنل قبل كتم البزر وعمل Reset.',
    },
    mcb_ctrl: {
      id: 'ruhr_mcb_ctrl',
      nameAr: 'قواطع السيطرة (-Q1 .. -Q5)',
      tag: '-Q1..-Q5 Control MCBs',
      statusLabel: ruhr.greenSelectorOn ? 'مغذّاة 24V' : 'مطفأة',
      statusTone: ruhr.greenSelectorOn ? 'ok' : 'idle',
      detailsAr: 'قواطع فرعية تفصل وتوزع تغذية 24VDC على اللمبات، الريليات، البزر، وشاشات الحرارة EMKO.',
      purposeAr: 'حماية كل فرع من فروع السيطرة وعزل أي عطل دون إسقاط كامل البنل.',
    },
    h1: {
      id: 'ruhr_h1',
      nameAr: 'لمبة جهد السيطرة (-H1)',
      tag: '-H1 · 24VDC OK',
      statusLabel: ruhr.greenSelectorOn && ruhr.voltageV > 100 ? 'مضيئة' : 'مطفأة',
      statusTone: ruhr.greenSelectorOn && ruhr.voltageV > 100 ? 'ok' : 'idle',
      detailsAr: 'مؤشر ضوئي أخضر يؤكد وصول 24VDC إلى القضيب الرئيسي لدائرة السيطرة.',
      purposeAr: 'إعطاء تأكيد بصري سريع بسلامة مزود القدرة والسلكتر الأخضر.',
    },
    k2_esd: {
      id: 'ruhr_k2',
      nameAr: 'دائرة الطوارئ والحماية (ESD / -K2)',
      tag: '-S6 / -K2 / -H3',
      statusLabel: ruhr.faults.esd ? 'مفصولة (ESD)' : 'سليمة',
      statusTone: ruhr.faults.esd ? 'fault' : 'ok',
      detailsAr: 'ريلي إيقاف الطوارئ المرتبط بزر -S6 ومفتاح الحماية؛ يقطع التغذية عن الكونتاكتور فوراً.',
      purposeAr: 'ضمان الإيقاف الفوري للمضخة عند الخطر.',
    },
    k4_reset: {
      id: 'ruhr_k4',
      nameAr: 'زر وريلي التصفير (Reset / -S4)',
      tag: '-S4 / -K4 / Ready',
      statusLabel: ruhr.resetLatched ? 'مصفّر (Ready)' : 'بانتظار Reset',
      statusTone: ruhr.resetLatched ? 'ok' : 'warn',
      detailsAr: 'يقوم بإعادة تماسك ريليات الحماية وإضاءة لمبة الجاهزية Ready (-H2) بعد زوال أي عطل.',
      purposeAr: 'منع إعادة التشغيل التلقائي المفاجئ بعد فصل الحماية إلا بعد تأكيد المشغل.',
    },
    s17_silent: {
      id: 'ruhr_s17',
      nameAr: 'زر كتم البزر (Silent / -S17)',
      tag: '-S17 / -H15 Buzzer',
      statusLabel: ruhr.buzzerLatched && !ruhr.buzzerSilenced ? 'البزر يرن' : 'صامت',
      statusTone: ruhr.buzzerLatched && !ruhr.buzzerSilenced ? 'warn' : 'ok',
      detailsAr: 'يكتم صوت الجرس (-H15) دون إزالة لمبة العطل حتى يراجع المشغل سبب الإنذار.',
      purposeAr: 'السماح للمشغل بالتعامل الهادئ مع الإنذار مع بقاء التنبيه الضوئي ظاهراً.',
    },
    s3_start: {
      id: 'ruhr_s3',
      nameAr: 'زر التشغيل الأخضر (I / -S3)',
      tag: '-S3 · Start Pushbutton',
      statusLabel: ruhr.motorRunning ? 'تعمل' : 'متوقفة',
      statusTone: ruhr.motorRunning ? 'ok' : 'idle',
      detailsAr: 'بوش بوتن يرسل أمر الإقلاع إلى الكونتاكتور -KM1 عند تحقق جاهزية البنل ووضع المفتاح على 2 (Remote).',
      purposeAr: 'تشغيل مضخة الروهر بأمان بعد استيفاء جميع شروط الحماية والسحب.',
    },
  };
  return map[elementId] ?? null;
}

export function getPlcElementInfo(elementId: string, sim: SimulationState): PanelElementInfo | null {
  const plc = sim.plc;
  const movDesc: Record<string, { name: string; details: string; purpose: string }> = {
    mov_001: {
      name: 'صمام سحب المصفاة A (MOV-001)',
      details: 'صمام كهربائي على مدخل Strainer A القادم من خزانات الجريان نحو البوستر P-101A.',
      purpose: 'عزل أو فتح مسار السحب A بأمان من شاشة PLC أو أثناء تنظيف المصفاة.',
    },
    mov_002: {
      name: 'صمام دفع البوستر A (MOV-002)',
      details: 'صمام كهربائي بعد مضخة التعزيز P-101A نحو مجمع دفع البوسترات.',
      purpose: 'حماية المضخة ومنع الارتداد العكسي عند إيقاف البوستر A.',
    },
    mov_003: {
      name: 'صمام سحب المصفاة B (MOV-003)',
      details: 'صمام كهربائي على مدخل Strainer B القادم من خزانات الجريان نحو البوستر P-101B.',
      purpose: 'عزل أو فتح مسار السحب B للتشغيل الاحتياطي أو المتوازي.',
    },
    mov_004: {
      name: 'صمام دفع البوستر B (MOV-004)',
      details: 'صمام كهربائي بعد مضخة التعزيز P-101B نحو مجمع دفع البوسترات.',
      purpose: 'فصل وتوجيه التدفق الخارج من مضخة البوستر B.',
    },
    mov_005: {
      name: 'صمام التدوير والرجوع (MOV-005)',
      details: 'صمام خط الإرجاع (Recirculation) من مجمع دفع البوسترات عائداً إلى خزانات الجريان.',
      purpose: 'حماية مضخات البوستر من انخفاض التدفق أو ارتفاع الضغط وتقليب النفط داخل الخزانات.',
    },
    mov_006: {
      name: 'صمام سحب المين A (MOV-006)',
      details: 'صمام كهربائي على سحب المضخة الرئيسية P-102A من مجمع البوسترات.',
      purpose: 'تأمين سحب المضخة الرئيسية A وتحقيق شرط الإنترلوك قبل تشغيلها.',
    },
    mov_007: {
      name: 'صمام دفع المين A (MOV-007)',
      details: 'صمام كهربائي على خط دفع المضخة الرئيسية P-102A نحو خط التصدير العائد لمنظومة العدادات.',
      purpose: 'توجيه نفط المضخة الرئيسية A بأمان نحو التصدير المشترك.',
    },
    mov_008: {
      name: 'صمام سحب المين B (MOV-008)',
      details: 'صمام كهربائي على سحب المضخة الرئيسية P-102B من مجمع البوسترات.',
      purpose: 'عزل أو تشغيل مسار سحب المضخة الرئيسية B.',
    },
    mov_009: {
      name: 'صمام دفع المين B (MOV-009)',
      details: 'صمام كهربائي على دفع المضخة الرئيسية P-102B نحو خط التصدير المشترك.',
      purpose: 'التحكم بتفريغ المضخة الرئيسية B نحو منظومة العدادات.',
    },
  };

  if (elementId in movDesc) {
    const mov = plc.movs[elementId as keyof typeof plc.movs];
    const m = movDesc[elementId];
    return {
      id: elementId,
      nameAr: m.name,
      tag: elementId.toUpperCase().replace('_', '-'),
      statusLabel: mov.position === 'open' ? 'مفتوح (OPEN)' : 'مغلق (CLOSED)',
      statusTone: mov.position === 'open' ? 'ok' : 'idle',
      detailsAr: m.details,
      purposeAr: m.purpose,
    };
  }

  const fixed: Record<string, PanelElementInfo> = {
    flow_tank_a: {
      id: 'flow_tank_a',
      nameAr: 'خزان الجريان A (Flow Tank A)',
      tag: 'TK-101A',
      statusLabel: `${sim.flowTankALevel.toFixed(1)}%`,
      statusTone: sim.flowTankALevel <= 15 ? 'warn' : 'ok',
      detailsAr: 'يستقبل النفط الخام من المضخات الترددية (المسار الثاني) ليتم تهدئته وتغذية مضخات الخزانات.',
      purposeAr: 'توفير سعة خزن مرنة لاستقرار التدفق قبل الضخ نحو التصدير المشترك.',
    },
    flow_tank_b: {
      id: 'flow_tank_b',
      nameAr: 'خزان الجريان B (Flow Tank B)',
      tag: 'TK-101B',
      statusLabel: `${sim.flowTankBLevel.toFixed(1)}%`,
      statusTone: sim.flowTankBLevel <= 15 ? 'warn' : 'ok',
      detailsAr: 'خزان الجريان الثاني يعمل بالتوازي أو كاحتياط للخزان A لتأمين التغذية المستمرة.',
      purposeAr: 'رفع موثوقية المحطة وتأمين استمرارية الضخ عند صيانة أحد الخزانين.',
    },
    strainer_a: {
      id: 'strainer_a',
      nameAr: 'المصفاة A وحساس فرق الضغط',
      tag: 'STR-A / PDT-001A',
      statusLabel: `${plc.pdt001a.toFixed(2)} bar`,
      statusTone: plc.pdt001a >= 1.2 ? 'fault' : 'ok',
      detailsAr: 'مصفاة سحب تلتقط الشوائب قبل دخول النفط إلى مضخة البوستر P-101A مع مرسلة فرق ضغط PDT-001A.',
      purposeAr: 'حماية بشارات المضخات من التآكل والتلف والتنبيه المبكر عند انسداد المصفاة.',
    },
    strainer_b: {
      id: 'strainer_b',
      nameAr: 'المصفاة B وحساس فرق الضغط',
      tag: 'STR-B / PDT-001B',
      statusLabel: `${plc.pdt001b.toFixed(2)} bar`,
      statusTone: plc.pdt001b >= 1.2 ? 'fault' : 'ok',
      detailsAr: 'مصفاة سحب المسار B مزودة بمرسلة PDT-001B لقياس درجة الانسداد.',
      purposeAr: 'ضمان نقاء السحب وحماية البوستر P-101B.',
    },
    p101a: {
      id: 'p101a',
      nameAr: 'مضخة التعزيز A (Booster Pump · 132 kW)',
      tag: '00-P-101A',
      statusLabel: plc.pumps.p101a.running ? `تعمل (${plc.pumps.p101a.currentA.toFixed(1)} A)` : plc.pumps.p101a.faultTrip ? 'عطل / فصل' : 'متوقفة',
      statusTone: plc.pumps.p101a.faultTrip ? 'fault' : plc.pumps.p101a.running ? 'ok' : 'idle',
      detailsAr: 'مضخة ClydeUnion CUP BB1 8x10x12 1D بقدرة 132 kW وجهد 400V من لوحة PMCC-01 (عبر TR-01A). تسحب من الخزانات عبر MOV-001 وStrainer A وتدفع عبر MOV-002.',
      purposeAr: 'رفع ضغط السحب لتفادي التكهف (Cavitation) وتغذية المضخات الرئيسية P-102A/B. حدود الحماية: اهتزاز 4.5/7 mm/s، بيرنك 80/85°C، ملفات 145/155°C.',
    },
    p101b: {
      id: 'p101b',
      nameAr: 'مضخة التعزيز B (Booster Pump · 132 kW)',
      tag: '00-P-101B',
      statusLabel: plc.pumps.p101b.running ? `تعمل (${plc.pumps.p101b.currentA.toFixed(1)} A)` : plc.pumps.p101b.faultTrip ? 'عطل / فصل' : 'متوقفة',
      statusTone: plc.pumps.p101b.faultTrip ? 'fault' : plc.pumps.p101b.running ? 'ok' : 'idle',
      detailsAr: 'مضخة ClydeUnion CUP BB1 8x10x12 1D بقدرة 132 kW وجهد 400V من لوحة PMCC-01 (عبر TR-01B). تعمل عبر MOV-003 وStrainer B وMOV-004.',
      purposeAr: 'ضمان استمرارية التغذية عند صيانة أو عطل المسار A. حدود الحماية: اهتزاز 4.5/7 mm/s، بيرنك 80/85°C، ملفات 145/155°C.',
    },
    p102a: {
      id: 'p102a',
      nameAr: 'المضخة الرئيسية للتصدير A (Main Pump · 615 kW)',
      tag: '00-P-102A',
      statusLabel: plc.pumps.p102a.running ? `تعمل (${(plc.ft018a ?? plc.ft010a).toFixed(1)} m³/h)` : plc.pumps.p102a.faultTrip ? 'عطل / فصل' : 'متوقفة',
      statusTone: plc.pumps.p102a.faultTrip ? 'fault' : plc.pumps.p102a.running ? 'ok' : 'idle',
      detailsAr: 'مضخة ClydeUnion DVMX 4.6.10 CT - 5 Et بقدرة 615 kW وتغذية 11/4.16 kV VSD من SWB-01. تشترط عمل إحدى مضخات البوستر وفتح MOV-006 وMOV-007.',
      purposeAr: 'رفع الضغط للتصدير نحو منظومة العدادات المشتركة. حدود الحماية: اهتزاز 4.5/7 mm/s، بيرنك مضخة 80/85°C، بيرنك محرك 105/115°C، ملفات W1-W6 130/145°C.',
    },
    p102b: {
      id: 'p102b',
      nameAr: 'المضخة الرئيسية للتصدير B (Main Pump · 615 kW)',
      tag: '00-P-102B',
      statusLabel: plc.pumps.p102b.running ? `تعمل (${(plc.ft018b ?? plc.ft010b).toFixed(1)} m³/h)` : plc.pumps.p102b.faultTrip ? 'عطل / فصل' : 'متوقفة',
      statusTone: plc.pumps.p102b.faultTrip ? 'fault' : plc.pumps.p102b.running ? 'ok' : 'idle',
      detailsAr: 'مضخة ClydeUnion DVMX 4.6.10 CT - 5 Et بقدرة 615 kW وتغذية 11/4.16 kV VSD من SWB-01. تعمل عبر MOV-008 وMOV-009.',
      purposeAr: 'تأمين سعة تصدير عالية واحتياطي تشغيلي دائم. حدود الحماية: اهتزاز 4.5/7 mm/s، بيرنك مضخة 80/85°C، بيرنك محرك 105/115°C، ملفات W1-W6 130/145°C.',
    },
    pt010: {
      id: 'pt010',
      nameAr: 'مرسلة ضغط سحب البوستر A',
      tag: 'PT-010',
      statusLabel: `${plc.pt010.toFixed(2)} bar`,
      statusTone: 'ok',
      detailsAr: 'تقيس ضغط النفط قبل دخول مضخة التعزيز P-101A (قناة PLC AI_3 ch 11).',
      purposeAr: 'التحقق من سلامة السحب وكشف هبوط الضغط الناتج عن انسداد المصفاة A.',
    },
    pt012: {
      id: 'pt012',
      nameAr: 'مرسلة ضغط سحب البوستر B',
      tag: 'PT-012',
      statusLabel: `${plc.pt012.toFixed(2)} bar`,
      statusTone: 'ok',
      detailsAr: 'تقيس ضغط النفط قبل دخول مضخة التعزيز P-101B (قناة PLC AI_3 ch 13).',
      purposeAr: 'التحقق من سلامة السحب وكشف انسداد المصفاة B.',
    },
    pt014: {
      id: 'pt014',
      nameAr: 'مرسلة ضغط سحب المين A',
      tag: 'PT-014',
      statusLabel: `${plc.pt014.toFixed(2)} bar`,
      statusTone: 'ok',
      detailsAr: 'تقيس الضغط الواصل من البوسترات إلى سحب المضخة الرئيسية P-102A (قناة PLC AI_3 ch 15).',
      purposeAr: 'تأكيد توفر ضغط التغذية المطلوب لحماية المضخة الرئيسية من التكهف.',
    },
    pt016: {
      id: 'pt016',
      nameAr: 'مرسلة ضغط سحب المين B',
      tag: 'PT-016',
      statusLabel: `${plc.pt016.toFixed(2)} bar`,
      statusTone: 'ok',
      detailsAr: 'تقيس الضغط الواصل من البوسترات إلى سحب المضخة الرئيسية P-102B (قناة PLC AI_3 ch 16).',
      purposeAr: 'تأكيد جاهزية سحب المضخة الرئيسية B قبل التشغيل.',
    },
    pt019: {
      id: 'pt019',
      nameAr: 'مرسلتا ضغط التصدير الرئيسي',
      tag: 'PT-019A / PT-019B',
      statusLabel: `${plc.pt019a.toFixed(1)} / ${plc.pt019b.toFixed(1)} bar`,
      statusTone: 'ok',
      detailsAr: 'تقيسان ضغط الطرد الخارج من المضخات الرئيسية P-102A وP-102B (قنوات PLC AI_4 ch 01/02).',
      purposeAr: 'مراقبة كفاءة الضخ واكتشاف أي ارتفاع ضغط غير طبيعي أو انسداد في خط التصدير.',
    },
    sic: {
      id: 'sic',
      nameAr: 'متحكم السرعة (SIC-010A)',
      tag: 'SIC-010A · VSD',
      statusLabel: `${plc.sic010a}%`,
      statusTone: 'ok',
      detailsAr: 'يتحكم بنسبة سرعة المضخة الرئيسية P-102A عبر محول السرعة 11/4.16 kV VSD في لوحة SWB-01.',
      purposeAr: 'ضبط معدل التدفق المصدّر بدقة عبر FT-018A وتقليل استهلاك القدرة.',
    },
    export_header: {
      id: 'export_header',
      nameAr: 'خط تصدير الخزانات (CRUDE OIL TO BUZRGAN FAO)',
      tag: 'FT-018A / FT-018B',
      statusLabel: `${((plc.ft018a ?? plc.ft010a) + (plc.ft018b ?? plc.ft010b)).toFixed(1)} m³/h`,
      statusTone: (plc.ft018a ?? plc.ft010a) + (plc.ft018b ?? plc.ft010b) > 0.5 ? 'ok' : 'idle',
      detailsAr: 'يجمع خرج المضخات الرئيسية P-102A/B عبر مقياسي الجريان FT-018A وFT-018B (قنوات AI_4 ch 03/04) نحو خط التصدير المشترك.',
      purposeAr: 'توحيد تصدير المحطة الكلي وقياس كامل الكمية المصدّرة.',
    },
  };

  return fixed[elementId] ?? null;
}
