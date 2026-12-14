import { EquipmentInfo, SeparatorId, SimulationState } from '../scene/types';

export interface LiveEquipmentContext {
  flareLit: boolean;
  sim?: SimulationState;
}

const STATIC_CATALOG: Record<string, EquipmentInfo> = {
  sep_test: {
    id: 'sep_test',
    nameAr: 'عازلة الاختبار (Test Separator)',
    nameEn: 'Test Separator',
    tagCode: 'V-100 · 10 kg/cm²',
    category: 'separator',
    cutawayType: 'separator',
    statusLabel: 'في الخدمة · الضغط 10 kg/cm² · المستوى 35/60',
    statusTone: 'active',
    functionAr:
      'عازلة أفقية ثلاثية الطور تُستخدم لقياس إنتاج بئر محدد من المني فولد بدقة عبر عداد PD Meter (PMS) قبل دمج التدفق إلى العازلة الأولى S1.',
    howItWorksAr:
      'يدخل الخليط من أعلى العازلة ليصطدم بعاكس الدخول، فيصعد الغاز للأعلى عبر مستخلص الرذاذ ليتوزع بين السكربر والفلير العالي (High Flare)، ويستقر الماء في القاع للتصريف اليدوي نحو المُعدة، بينما يخرج النفط من الأسفل نحو عداد PMS ثم صمام السيطرة Fisher 2503.',
    specs: [
      { label: 'ضغط التشغيل', value: '10 kg/cm²' },
      { label: 'المستوى الاعتيادي', value: '35 / 60 (Gauge Glass)' },
      { label: 'مسيطر المستوى', value: 'Fisher 2503 (ATO)' },
      { label: 'صمام الأمان PSV', value: '12 kg/cm²' },
    ],
  },
  sep_1: {
    id: 'sep_1',
    nameAr: 'العازلة الأولى (Separator S1)',
    nameEn: 'First Stage Separator (S1)',
    tagCode: 'V-101 · 10 kg/cm²',
    category: 'separator',
    cutawayType: 'separator',
    statusLabel: 'في الخدمة · الضغط 10 kg/cm² · المستوى 35/60',
    statusTone: 'active',
    functionAr:
      'المرحلة الأولى الأساسية لعزل النفط الخام القادم من المني فولد (أو من عازلة الاختبار Test) عن الغاز المصاحب والماء الحر عند ضغط عالٍ.',
    howItWorksAr:
      'يدخل النفط من المني فولد مباشرةً إلى أعلى العازلة بدون صمام سيطرة على الدخول. ينفصل الغاز من أعلى العازلة عبر صمام Fisher 4150K ليتوزع بين السكربر والفلير العالي، ويخرج النفط من الأسفل عبر صمام Fisher 2502 متجهاً إلى مدخل S2 العلوي.',
    specs: [
      { label: 'ضغط التشغيل', value: '10 kg/cm²' },
      { label: 'المستوى الاعتيادي', value: '35 / 60 (Gauge Glass)' },
      { label: 'مسيطر المستوى', value: 'Fisher 2502 (ATO)' },
      { label: 'صمام الأمان PSV', value: '12 kg/cm²' },
    ],
  },
  sep_2: {
    id: 'sep_2',
    nameAr: 'العازلة الثانية (Separator S2)',
    nameEn: 'Second Stage Separator (S2)',
    tagCode: 'V-102 · 5 kg/cm²',
    category: 'separator',
    cutawayType: 'separator',
    statusLabel: 'في الخدمة · الضغط 5 kg/cm² · المستوى 35/60',
    statusTone: 'active',
    functionAr:
      'المرحلة الثانية للعزل عند ضغط متوسط (5 kg/cm²) لتحرير الغازات الخفيفة الإضافية من النفط القادم من S1 ورفع كفاءة الاستقرار.',
    howItWorksAr:
      'عند دخول النفط من أعلى العازلة S2 ينخفض الضغط إلى 5 kg/cm² فيتحرر الغاز المتبقي للأعلى ليتوزع بين السكربر والفلير العالي، ثم يُدفع النفط من الأسفل عبر صمام Fisher 2503 ليصعد إلى المدخل العلوي للعازلة S3.',
    specs: [
      { label: 'ضغط التشغيل', value: '5 kg/cm²' },
      { label: 'المستوى الاعتيادي', value: '35 / 60 (Gauge Glass)' },
      { label: 'مسيطر المستوى', value: 'Fisher 2503 (ATO)' },
      { label: 'صمام الأمان PSV', value: '7 kg/cm²' },
    ],
  },
  sep_3: {
    id: 'sep_3',
    nameAr: 'العازلة الثالثة (S3)',
    nameEn: 'Third Stage Separator (S3)',
    tagCode: 'V-103 · 0 kg/cm² · 5m',
    category: 'separator',
    cutawayType: 'separator',
    statusLabel: 'في الخدمة · الضغط 0 kg/cm² · المستوى 15/60 · ارتفاع 5 م',
    statusTone: 'active',
    functionAr:
      'المرحلة النهائية للعزل عند الضغط الجوي (0 kg/cm²) والمثبتة على هيكل حديدي بارتفاع 5 أمتار لتأمين صافي ضغط سحب إيجابي (NPSH) للمضخات الترددية.',
    howItWorksAr:
      'يتدفق النفط من أسفل S3 بالجاذبية نحو سحب المضخات الترددية A و B و C. بينما يتجه غاز S3 من الأعلى إلى الفلير الواطئ (Low Flare). يراقب مسيطر Masoneilan 12813 مستوى العازلة ليفتح صمام غاز المضخات (Air To Open) كلما ارتفع المستوى.',
    specs: [
      { label: 'ضغط التشغيل', value: '0 kg/cm² (جوي)' },
      { label: 'الارتفاع الإنشائي', value: '5.0 متر مع سلم حديدي' },
      { label: 'المستوى الاعتيادي', value: '15 / 60 (Gauge Glass)' },
      { label: 'مسيطر المستوى', value: 'Masoneilan 12813' },
      { label: 'صمام الأمان PSV', value: '2 kg/cm²' },
    ],
  },
  scrubber: {
    id: 'scrubber',
    nameAr: 'وعاء تنقية الغاز (Scrubber)',
    nameEn: 'Gas Scrubber',
    tagCode: 'V-201',
    category: 'vessel',
    cutawayType: 'scrubber',
    statusLabel: 'في الخدمة · يغذي المضخات ويرسل الفائض للفلير الواطئ',
    statusTone: 'active',
    functionAr:
      'وعاء عمودي لفصل قطرات السوائل والنفط المكثف من الغاز القادم من Test و S1 و S2 قبل استخدامه لتشغيل المضخات وإرسال الفائض للفلير الواطئ.',
    howItWorksAr:
      'يدخل الغاز الموزّع من Test و S1 و S2 إلى السكربر فتسقط القطرات الثقيلة نحو القاع وتُصرف يدوياً إلى المُعدة، بينما يمر الغاز النظيف عبر شبكة Mist Extractor نحو المضخات الترددية، ويتجه الغاز الفائض من أعلى السكربر إلى الفلير الواطئ (Low Flare).',
    specs: [
      { label: 'النوع', value: 'وعاء عمودي' },
      { label: 'مصادر الغاز', value: 'حصة من Test + S1 + S2' },
      { label: 'التغذية', value: 'غاز المضخات + Low Flare' },
      { label: 'التصريف السفلي', value: 'يدوي إلى المُعدة' },
    ],
  },
  manifold: {
    id: 'manifold',
    nameAr: 'المجمع الرئيسي للآبار (Manifold)',
    nameEn: '18-Well Gathering Manifold',
    tagCode: 'MAN-01 · 18 Wells',
    category: 'manifold',
    cutawayType: 'manifold',
    statusLabel: 'في الخدمة · 18 بئراً موصلة (صمامان لكل بئر)',
    statusTone: 'active',
    functionAr:
      'تجميع إنتاج 18 بئراً نفطياً وتوجيه أي بئر يدوياً عبر صمامين إما إلى خط الإنتاج الرئيسي (S1) أو إلى خط الاختبار (Test Separator).',
    howItWorksAr:
      'يحتوي كل خط بئر على صمامي بوابة يدويين (Gate Valves) للعزل والتوجيه بين المجمع الرئيسي ومجمع الاختبار، مع إمكانية تغذية S1 مباشرةً من المني فولد.',
    specs: [
      { label: 'عدد الآبار', value: '18 بئراً (W-01 إلى W-18)' },
      { label: 'الصمامات لكل بئر', value: '2 Gate Valves' },
      { label: 'التوجيه', value: 'S1 (إنتاج) أو Test (اختبار)' },
    ],
  },
  test_pd_meter: {
    id: 'test_pd_meter',
    nameAr: 'عداد الإزاحة الموجبة للاختبار (PD Meter)',
    nameEn: 'Test Positive Displacement Meter (PMS)',
    tagCode: 'PMS-100 · m³',
    category: 'meter',
    cutawayType: 'pd_meter',
    statusLabel: 'في الخدمة · محاط بصمامي عزل و Bypass يدوي',
    statusTone: 'active',
    functionAr:
      'قياس الحجم الفعلي للنفط الخارج من عازلة الاختبار (Test) بوحدة m³ مع وجود صمام عزل يدوي قبله وصمام عزل يدوي بعده ومسار Bypass.',
    howItWorksAr:
      'يمر النفط في حجرة العداد فيدير دوّارات ميكانيكية تنقل كل دورة حجماً محدداً إلى القرص الدائري والعدادين الرقميين. عند صيانة العداد يُفتح الـ Bypass وتُغلق صمامات العزل قبله وبعده.',
    specs: [
      { label: 'الموقع', value: 'على خرج نفط Test قبل صمام السيطرة' },
      { label: 'الصمامات الملحقة', value: 'عزل قبل + عزل بعد + Bypass' },
      { label: 'وحدة القياس', value: 'متر مكعب (m³)' },
    ],
  },
  export_metering_pd: {
    id: 'export_metering_pd',
    nameAr: 'منظومة قياس التصدير (Metering System)',
    nameEn: 'Export Metering System (PD Meter)',
    tagCode: 'PMS-EXP · m³',
    category: 'meter',
    cutawayType: 'pd_meter',
    statusLabel: 'في الخدمة · قياس النفط المصدّر',
    statusTone: 'active',
    functionAr:
      'حساب الكميات النهائية للنفط المعزول والمدفوع من المضخات الترددية نحو خط التصدير الرئيسي.',
    howItWorksAr:
      'يدخل النفط من مجمع دفع المضخات عبر العداد ليُحسب الحجم الكلي بوحدة m³ قبل خروجه عبر صمام التصدير الرئيسي إلى الأنبوب الناقل.',
    specs: [
      { label: 'الموقع', value: 'بعد المضخات وقبل التصدير' },
      { label: 'وحدة القياس', value: 'متر مكعب (m³)' },
    ],
  },
  pump_a: {
    id: 'pump_a',
    nameAr: 'المضخة الترددية الغازية A',
    nameEn: 'Gas Reciprocating Pump A',
    tagCode: 'P-101A',
    category: 'pump',
    cutawayType: 'reciprocating_pump',
    statusLabel: 'تعمل حالياً',
    statusTone: 'active',
    functionAr:
      'ضخ النفط الخام المعزول من أسفل العازلة الثالثة S3 عبر منظومة القياس إلى خط التصدير باستخدام طاقة الغاز من السكربر.',
    howItWorksAr:
      'يدفع الغاز القادم من السكربر (المتحكم به عبر صمام غاز المضخات ومسيطر S3 Masoneilan 12813) المكبس الترددي لسحب النفط وضخه نحو منظومة القياس والتصدير.',
    specs: [
      { label: 'التشغيل', value: 'بالغاز من السكربر' },
      { label: 'التحكم', value: 'مسيطر مستوى S3 (Masoneilan 12813)' },
    ],
  },
  pump_b: {
    id: 'pump_b',
    nameAr: 'المضخة الترددية الغازية B',
    nameEn: 'Gas Reciprocating Pump B',
    tagCode: 'P-101B',
    category: 'pump',
    cutawayType: 'reciprocating_pump',
    statusLabel: 'تعمل بالغاز تلقائياً',
    statusTone: 'active',
    functionAr:
      'ضخ النفط الخام المعزول من العازلة الثالثة S3 نحو التصدير؛ تعمل وتنطفئ تلقائياً تبعاً لوجود الغاز القادم من السكربر.',
    howItWorksAr:
      'تعتمد على أسطوانة قدرة غازية مرتبطة بمكبس؛ تزداد سرعتها كلما زاد الغاز الداخل عبر صمام غاز المضخات وتتوقف تلقائياً عند انقطاع الغاز.',
    specs: [
      { label: 'التشغيل', value: 'بالغاز من السكربر (تلقائي)' },
      { label: 'التحكم بالسرعة', value: 'كمية الغاز الداخلة' },
    ],
  },
  pump_c: {
    id: 'pump_c',
    nameAr: 'المضخة الترددية الغازية C',
    nameEn: 'Gas Reciprocating Pump C',
    tagCode: 'P-101C',
    category: 'pump',
    cutawayType: 'reciprocating_pump',
    statusLabel: 'تعمل بالغاز تلقائياً',
    statusTone: 'active',
    functionAr:
      'العمل بالتوازي لدفع إنتاج النفط من S3 إلى منظومة القياس والتصدير تلقائياً بوجود الغاز المشغّل.',
    howItWorksAr:
      'يزداد معدل ضربات المكبس بارتفاع كمية الغاز الممررة عبر صمام غاز المضخات (ATO) أو مسار الـ Bypass ويتوقف بانقطاع الغاز.',
    specs: [
      { label: 'التشغيل', value: 'بالغاز من السكربر (تلقائي)' },
      { label: 'التحكم بالسرعة', value: 'كمية الغاز الداخلة' },
    ],
  },
  roher_pump: {
    id: 'roher_pump',
    nameAr: 'مضخة روهر (Roher Pump)',
    nameEn: 'Electric Roher Pump',
    tagCode: 'P-102 · OOS',
    category: 'pump',
    cutawayType: 'roher_pump',
    statusLabel: 'خارج الخدمة (Out of Service)',
    statusTone: 'off',
    functionAr:
      'مضخة كهربائية إضافية في سقيفة المضخات ولكنها معزولة وخارج الخدمة حالياً.',
    howItWorksAr:
      'معزولة ميكانيكياً بصمام سحب مغلق ولا تشارك في الضخ الحالي.',
    specs: [
      { label: 'النوع', value: 'كهربائية' },
      { label: 'الحالة', value: 'خارج الخدمة' },
    ],
  },
  elec_building: {
    id: 'elec_building',
    nameAr: 'بناية الكهرباء ولوحات القدرة',
    nameEn: 'Electrical Switchgear Building',
    tagCode: 'EL-BLDG-01',
    category: 'electrical',
    cutawayType: 'electrical_building',
    statusLabel: 'في الخدمة · تغذي الضواغط الكهربائية والإنارة',
    statusTone: 'active',
    functionAr:
      'توزيع القدرة الكهربائية (380V / MCC) من المولدات والشبكة إلى ضاغطات الهواء الكهربائية A و B وإنارة المحطة ولوحات التغذية.',
    howItWorksAr:
      'تستقبل البناية التغذية من المولدات الكهربائية A و B عبر قواطع التحويل الرئيسية وتوزعها عبر لوحات MCC وحماية القواطع.',
    specs: [
      { label: 'الجهد الرئيسي', value: '380V / 220V AC' },
      { label: 'الأحمال الرئيسية', value: 'الضواغط A و B + الإنارة' },
    ],
  },
  gen_a: {
    id: 'gen_a',
    nameAr: 'المولدة الكهربائية A',
    nameEn: 'Power Generator A',
    tagCode: 'GEN-A · Duty',
    category: 'generator',
    cutawayType: 'generator',
    statusLabel: 'تعمل (Duty)',
    statusTone: 'active',
    functionAr:
      'توليد الطاقة الكهربائية لتغذية بناية الكهرباء وضواغط الهواء وإنارة المحطة.',
    howItWorksAr:
      'يدير محرك القدرة مولد التيار المتناوب لتغذية القضبان العمومية في بناية الكهرباء.',
    specs: [
      { label: 'الجهد', value: '380V 3-Phase' },
      { label: 'الحالة', value: 'Duty' },
    ],
  },
  gen_b: {
    id: 'gen_b',
    nameAr: 'المولدة الكهربائية B',
    nameEn: 'Power Generator B',
    tagCode: 'GEN-B · Standby',
    category: 'generator',
    cutawayType: 'generator',
    statusLabel: 'احتياط (Standby)',
    statusTone: 'standby',
    functionAr:
      'مولدة كهربائية احتياطية تدخل للخدمة عند توقف المولدة A أو أعمال الصيانة.',
    howItWorksAr:
      'متصلة عبر قواطع التزامن/التحويل داخل بناية الكهرباء لتأمين استمرارية الطاقة.',
    specs: [
      { label: 'الجهد', value: '380V 3-Phase' },
      { label: 'الحالة', value: 'Standby' },
    ],
  },
  comp_a: {
    id: 'comp_a',
    nameAr: 'ضاغطة الهواء الكهربائية A',
    nameEn: 'Electric Air Compressor A',
    tagCode: 'K-301A',
    category: 'compressor',
    cutawayType: 'compressor',
    statusLabel: 'تعمل (Duty) · تشحن خزان الهواء',
    statusTone: 'active',
    functionAr:
      'توليد الهواء المضغوط اللازم لتشغيل أجهزة القياس والسيطرة وصمامات التحكم (Instrument Air).',
    howItWorksAr:
      'يدير المحرك الكهربائي مكبسي الضغط لضغط الهواء الجوي وشحن خزان الهواء العمودي بضغط 5–7 bar.',
    specs: [
      { label: 'النوع', value: 'كهربائية' },
      { label: 'الدور', value: 'عاملة بالتناوب مع B' },
    ],
  },
  comp_b: {
    id: 'comp_b',
    nameAr: 'ضاغطة الهواء الكهربائية B',
    nameEn: 'Electric Air Compressor B',
    tagCode: 'K-301B',
    category: 'compressor',
    cutawayType: 'compressor',
    statusLabel: 'احتياط (Standby)',
    statusTone: 'standby',
    functionAr:
      'ضاغطة هواء كهربائية احتياطية تتدخل عند توقف الضاغطة A.',
    howItWorksAr:
      'موصولة على نفس مجمع الشحن المتجه إلى خزان الهواء العمودي.',
    specs: [
      { label: 'النوع', value: 'كهربائية' },
      { label: 'الدور', value: 'احتياط للضاغطة A' },
    ],
  },
  comp_diesel: {
    id: 'comp_diesel',
    nameAr: 'ضاغطة الهواء الديزل الاحتياطية',
    nameEn: 'Diesel Backup Air Compressor',
    tagCode: 'K-302D',
    category: 'compressor',
    cutawayType: 'compressor',
    statusLabel: 'جاهزة للطوارئ وانقطاع الكهرباء',
    statusTone: 'standby',
    functionAr:
      'تأمين هواء الأجهزة (Instrument Air) عند انقطاع التيار الكهربائي عن الضاغطتين A و B.',
    howItWorksAr:
      'يعمل محرك الديزل المستقل على تدوير وحدة الضغط وشحن خزان الهواء العمودي مباشرةً بدون الحاجة للكهرباء.',
    specs: [
      { label: 'الوقود', value: 'ديزل' },
      { label: 'الدور', value: 'دعم طارئ عند انقطاع الكهرباء' },
    ],
  },
  air_tank: {
    id: 'air_tank',
    nameAr: 'خزان الهواء العمودي (Air Receiver)',
    nameEn: 'Vertical Air Tank',
    tagCode: 'V-301 · 5–7 bar',
    category: 'vessel',
    cutawayType: 'air_tank',
    statusLabel: 'في الخدمة · الضغط 6.2 bar',
    statusTone: 'active',
    functionAr:
      'تخزين الهواء المضغوط وتثبيت ضغط شبكة هواء السيطرة (5–7 bar) ومراقبته بمقياس ضغط مع صمامات مستقلة للتصريف وتغذية أجهزة السيطرة.',
    howItWorksAr:
      'يدخل الهواء من الضواغط إلى الخزان العمودي على يسار بناية الكهرباء، وتُقرأ قيمته من مقياس الضغط المثبت عليه، بينما تُفتح أو تُغلق صمامات الـ Drain وتغذية الهواء مباشرةً بالنقر على الصمامين بجانب الخزان.',
    specs: [
      { label: 'الضغط التشغيلي', value: '5–7 bar' },
      { label: 'القياس', value: 'مقياس ضغط (PI)' },
      { label: 'التحكم بالصمامات', value: 'من صمامي الـ Drain والخط الرئيسيين مباشرةً' },
    ],
  },
  high_flare: {
    id: 'high_flare',
    nameAr: 'برج الشعلة العالي (High Flare)',
    nameEn: 'High Pressure Flare Stack',
    tagCode: 'FL-401',
    category: 'flare',
    cutawayType: 'flare',
    statusLabel: 'مشتعل · يستقبل غاز Test و S1 و S2 و PSVs',
    statusTone: 'active',
    functionAr:
      'حرق حصة الغاز الموزّعة من عازلات Test و S1 و S2 بالإضافة إلى الغازات المنفسة من صمامات الأمان (PSV) فيها.',
    howItWorksAr:
      'يصعد الغاز عالي/متوسط الضغط عبر الأنبوب الرأسي ويُحرق عند القمة. عند حدوث Carry Over يخرج الغاز باللون الأسود ويتصاعد دخان أسود كثيف من الشعلة.',
    specs: [
      { label: 'المصادر', value: 'غاز Test + S1 + S2 + PSVs' },
      { label: 'التشغيل', value: 'إشعال / إطفاء من العنصر' },
    ],
  },
  low_flare: {
    id: 'low_flare',
    nameAr: 'برج الشعلة الواطئ (Low Flare)',
    nameEn: 'Low Pressure Flare Stack',
    tagCode: 'FL-402',
    category: 'flare',
    cutawayType: 'flare',
    statusLabel: 'مشتعل · يستقبل أعلى السكربر و S3 وفائض المضخات',
    statusTone: 'active',
    functionAr:
      'حرق الغاز القادم من أعلى السكربر، وغاز العازلة S3 (0 kg/cm²)، وفائض الغاز العادم من المضخات الترددية.',
    howItWorksAr:
      'يتجمع الغاز منخفض الضغط من أعلى السكربر و S3 وعادم المضخات في مجمع Low Flare ويصعد بالبرج ليُحرق عند القمة.',
    specs: [
      { label: 'المصادر', value: 'أعلى Scrubber + S3 + فائض المضخات' },
      { label: 'التشغيل', value: 'إشعال / إطفاء من العنصر' },
    ],
  },
  sump_pit: {
    id: 'sump_pit',
    nameAr: 'المُعدة (حفرة التصريف) ومضختها',
    nameEn: 'Drain Sump Pit & Sump Pump',
    tagCode: 'SP-501',
    category: 'sump',
    cutawayType: 'sump_texsteam',
    statusLabel: 'في الخدمة · تستقبل أسفل السكربر وتصريف العازلات',
    statusTone: 'active',
    functionAr:
      'تجميع السوائل المصرفة من أسفل السكربر وتصريف العازلات، وتفريغها عبر مضخة المُعدة.',
    howItWorksAr:
      'تتجمع السوائل في حوض المُعدة وتضخها المضخة الخاصة بها لتصريفها بأمان.',
    specs: [
      { label: 'الوارد', value: 'أسفل Scrubber + Drain العازلات' },
      { label: 'التفريغ', value: 'مضخة المُعدة' },
    ],
  },
  pumps_gas_cv: {
    id: 'pumps_gas_cv',
    nameAr: 'صمام سيطرة غاز المضخات',
    nameEn: 'Pumps Gas Control Valve (ATO)',
    tagCode: 'LV-103 · Fisher 3582',
    category: 'control_valve',
    cutawayType: 'control_valve',
    statusLabel: 'ATO · يتحكم به مسيطر مستوى S3 (Masoneilan 12813)',
    statusTone: 'active',
    functionAr:
      'تنظيم كمية الغاز المشغّل للمضخات الترددية A و B و C الخارجة من السكربر بما يتناسب مع مستوى النفط في العازلة S3، ومحاط بصمامي عزل يدويين قبله وبعده وصمام Bypass.',
    howItWorksAr:
      'صمام من نوع Air To Open مزود بـ Fisher 3582 Positioner؛ يستقبل إشارة 3–15 psi من مسيطر مستوى S3 (Masoneilan 12813). عند صيانته يُفتح صمام الـ Bypass أولاً ثم يُغلق صماما العزل اليدويان قبله وبعده.',
    specs: [
      { label: 'النوع', value: 'Air To Open (ATO)' },
      { label: 'الـ Positioner', value: 'Fisher 3582' },
      { label: 'المسيطر', value: 'Masoneilan 12813 (على S3)' },
      { label: 'الصمامات المحيطة', value: 'عزل يدوي قبل + بعد + Bypass' },
    ],
  },
};

export function getEquipmentInfo(
  rawId: string,
  ctx: LiveEquipmentContext = { flareLit: true },
): EquipmentInfo {
  const sim = ctx.sim;
  const fmt = (n: number, dec = 1) => n.toFixed(dec);

  // Separators
  if (
    sim &&
    (rawId === 'sep_test' || rawId === 'sep_1' || rawId === 'sep_2' || rawId === 'sep_3')
  ) {
    const base = STATIC_CATALOG[rawId];
    const st = sim.separators[rawId];
    const activeNote =
      rawId === 'sep_test' && !sim.testActive
        ? 'معزولة · '
        : !sim.instrumentAirOk
          ? 'فقدان الهواء · '
          : '';
    return {
      ...base,
      statusLabel: `${activeNote}الضغط ${fmt(st.pressure)} kg/cm² · المستوى ${fmt(st.level, 0)}/60`,
      statusTone:
        rawId === 'sep_test' && !sim.testActive
          ? 'standby'
          : st.carryOverActive || st.blowByActive || !sim.instrumentAirOk
            ? 'off'
            : 'active',
      specs: [
        { label: 'ضغط العازلة (PI)', value: `${fmt(st.pressure)} kg/cm²` },
        { label: 'درجة الحرارة (TI)', value: `${fmt(st.temp, 0)} °C` },
        { label: 'المستوى الحالي (0–60)', value: `${fmt(st.level, 1)} / 60` },
        { label: 'جريان النفط الخارج', value: `${fmt(st.oilOutFlow)} m³/h` },
        { label: 'صمام النفط (ATO)', value: `${Math.round(st.oilCvOpening * 100)}%` },
        ...(rawId !== 'sep_3'
          ? [{ label: 'صمام الغاز (ATC)', value: `${Math.round(st.gasCvOpening * 100)}%` }]
          : []),
      ],
    };
  }

  // Exact match
  if (STATIC_CATALOG[rawId]) {
    const base = STATIC_CATALOG[rawId];
    if (rawId === 'high_flare') {
      const lit = sim ? sim.highFlareLit : ctx.flareLit;
      const load = sim ? sim.highFlareLoad : 0.7;
      return {
        ...base,
        statusLabel: lit ? `مشتعل · حمل الغاز ${Math.round(load * 100)}%` : 'مطفأ · بدون لهب',
        statusTone: lit ? 'active' : 'off',
      };
    }
    if (rawId === 'low_flare') {
      const lit = sim ? sim.lowFlareLit : ctx.flareLit;
      const load = sim ? sim.lowFlareLoad : 0.65;
      return {
        ...base,
        statusLabel: lit ? `مشتعل · حمل الغاز ${Math.round(load * 100)}%` : 'مطفأ · بدون لهب',
        statusTone: lit ? 'active' : 'off',
      };
    }
    if (sim && rawId === 'air_tank') {
      return {
        ...base,
        statusLabel: sim.instrumentAirOk
          ? `في الخدمة · الضغط ${fmt(sim.airTankBar)} bar`
          : `انخفاض ضغط الهواء! ${fmt(sim.airTankBar)} bar`,
        statusTone: sim.airTankBar > 2.0 && sim.instrumentAirOk ? 'active' : 'off',
      };
    }
    if (sim && rawId === 'elec_building') {
      const genOn = sim.generatorsRunning.a || sim.generatorsRunning.b;
      return {
        ...base,
        statusLabel:
          sim.powerOk && genOn
            ? 'التيار متصل · يغذي الضواغط الكهربائية'
            : 'انقطاع التيار الكهربائي!',
        statusTone: sim.powerOk && genOn ? 'active' : 'off',
      };
    }
    if (sim && (rawId === 'gen_a' || rawId === 'gen_b')) {
      const k = rawId === 'gen_a' ? 'a' : 'b';
      const running = sim.generatorsRunning[k] && sim.powerOk;
      return {
        ...base,
        statusLabel: running ? 'تعمل الآن وتغذي بناية الكهرباء' : 'متوقفة / احتياط',
        statusTone: running ? 'active' : 'standby',
      };
    }
    if (sim && (rawId === 'pump_a' || rawId === 'pump_b' || rawId === 'pump_c')) {
      const key = rawId.replace('pump_', '') as 'a' | 'b' | 'c';
      const suctionOpen = (sim.manualValves[`pump_${key}_suction_valve`] ?? 1) > 0.04;
      const vt = sim.valveTrains.pumps_gas;
      const gasAvail =
        sim.separators.sep_test.gasOutFlow * 0.28 +
          sim.separators.sep_1.gasOutFlow * 0.45 +
          sim.separators.sep_2.gasOutFlow * 0.35 >
        0.05;
      const gasDrive =
        ((vt.upBlockOpen && vt.downBlockOpen ? sim.pumpsGasCvOpening : 0) +
          (vt.bypassOpen ? 0.9 : 0)) *
        (gasAvail ? 1 : 0);
      const running = gasDrive > 0.03;
      const pumpingNow = running && suctionOpen && sim.separators.sep_3.level > 2.2;
      return {
        ...base,
        statusLabel: !running
          ? 'متوقفة تلقائياً (لا يوجد غاز تشغيل)'
          : !suctionOpen
            ? `تعمل بالغاز (${Math.round(gasDrive * 100)}%) · صمام السحب مغلق`
            : pumpingNow
              ? `تعمل بالغاز (${Math.round(gasDrive * 100)}%) وتضخ للتصدير`
              : `تعمل بالغاز (${Math.round(gasDrive * 100)}%) · بانتظار مستوى S3`,
        statusTone: running ? 'active' : 'off',
      };
    }
    if (sim && (rawId === 'comp_a' || rawId === 'comp_b')) {
      const compKey = rawId === 'comp_a' ? 'a' : 'b';
      const isDuty = sim.activeElecComp === compKey;
      const powered = sim.powerOk && (sim.generatorsRunning.a || sim.generatorsRunning.b);
      const running = powered && sim.instrumentAirOk && isDuty;
      return {
        ...base,
        statusLabel: !powered
          ? 'متوقفة (انقطاع الكهرباء)'
          : running
            ? 'تعمل الآن (Duty) · تشحن خزان الهواء'
            : 'احتياط (Standby)',
        statusTone: !powered ? 'off' : running ? 'active' : 'standby',
      };
    }
    if (sim && rawId === 'comp_diesel') {
      return {
        ...base,
        statusLabel: sim.dieselRunning ? 'تعمل الآن · تعوّض شبكة الهواء' : 'جاهزة للطوارئ (Standby)',
        statusTone: sim.dieselRunning ? 'active' : 'standby',
      };
    }
    if (sim && rawId === 'test_pd_meter') {
      return {
        ...base,
        statusLabel: sim.testPdBypassOpen && !(sim.testPdUpOpen && sim.testPdDownOpen)
          ? 'معزول (الجريان عبر الـ Bypass)'
          : sim.testActive
            ? `يقيس: ${fmt(sim.testPdRateM3h)} m³/h · التراكمي ${Math.round(sim.testPdTotalM3)} m³`
            : 'متوقف (خط الاختبار متوقف)',
        statusTone: sim.testActive ? 'active' : 'standby',
      };
    }
    if (sim && rawId === 'export_metering_pd') {
      return {
        ...base,
        statusLabel: `التدفق المصدّر: ${fmt(sim.exportRateM3h)} m³/h · التراكمي ${Math.round(sim.exportTotalM3)} m³`,
        statusTone: sim.exportRateM3h > 1 ? 'active' : 'off',
      };
    }
    if (sim && rawId === 'pumps_gas_cv') {
      const pct = Math.round(sim.pumpsGasCvOpening * 100);
      const vt = sim.valveTrains.pumps_gas;
      const isolated = !vt.upBlockOpen || !vt.downBlockOpen;
      return {
        ...base,
        statusLabel: !sim.instrumentAirOk
          ? `Fail Closed (0%) — فقدان الهواء (${fmt(sim.pumpsGasSignalPsi)} psi)${vt.bypassOpen ? ' · Bypass مفتوح' : ''}`
          : isolated
            ? `معزول بالصمامات اليدوية${vt.bypassOpen ? ' · Bypass مفتوح' : ''}`
            : `مفتوح ${pct}% · إشارة S3 (12813): ${fmt(sim.pumpsGasSignalPsi)} psi${vt.bypassOpen ? ' · Bypass مفتوح' : ''}`,
        statusTone: !sim.instrumentAirOk || (isolated && !vt.bypassOpen) || (!isolated && pct === 0 && !vt.bypassOpen)
          ? 'off'
          : isolated
            ? 'standby'
            : 'active',
      };
    }
    if (sim && rawId === 'sump_pit') {
      return {
        ...base,
        statusLabel: sim.sumpPumpRunning
          ? `مضخة المُعدة تعمل · منسوب الحوض ${Math.round(sim.sumpLevel * 100)}%`
          : `مضخة المُعدة متوقفة · منسوب الحوض ${Math.round(sim.sumpLevel * 100)}%`,
        statusTone: sim.sumpPumpRunning ? 'active' : 'standby',
      };
    }
    return base;
  }

  // Float Chamber (طوافة)
  if (rawId.endsWith('_float')) {
    const sepKey = rawId.replace('_float', '') as SeparatorId;
    const st = sim?.separators[sepKey];
    const topOpen = st?.floatTopValveOpen ?? true;
    const botOpen = st?.floatBottomValveOpen ?? true;
    const isolated = !topOpen || !botOpen;
    const floatLvl = st?.floatLevel ?? (sepKey === 'sep_3' ? 15 : 35);
    return {
      id: rawId,
      nameAr: `غرفة الطوافة (Displacer Float · ${sepKey.toUpperCase()})`,
      nameEn: 'Level Displacer Chamber (طوافة)',
      tagCode: `LT-${sepKey.toUpperCase()}`,
      category: 'float',
      cutawayType: 'float_chamber',
      statusLabel: isolated
        ? `معزولة (${fmt(floatLvl, 1)} / 60 داخل الطوافة)`
        : `في الخدمة · المستوى المحسوس ${fmt(floatLvl, 1)} / 60`,
      statusTone: isolated ? 'standby' : 'active',
      functionAr:
        'استشعار التغير في مستوى السائل داخل العازلة عبر قوة الطفو على الطوافة ونقل الحركة الميكانيكية (Torque Tube) إلى مسيطر المستوى المعلق بأعلاها، ومزودة بصمام عزل علوي وصمام عزل سفلي وصمام Drain.',
      howItWorksAr:
        'تتصل الطوافة بالعازلة عبر أنبوبي ربط علوي وسفلي عليهما صماما عزل يدويان، وفي أسفلها صمام Drain. عند إغلاق صمامي العزل وفتح الـ Drain ينخفض مستوى السائل داخل غرفة الطوافة فيستجيب المسيطر ويغلق صمام النفط حتى لو كانت العازلة ممتلئة.',
      specs: [
        { label: 'مستوى الطوافة', value: `${fmt(floatLvl, 1)} / 60` },
        { label: 'الصمامات', value: 'عزل علوي + عزل سفلي + Drain' },
        { label: 'المسيطر المعلق بأعلاها', value: sepKey === 'sep_3' ? 'Masoneilan 12813' : sepKey === 'sep_1' ? 'Fisher 2502' : 'Fisher 2503' },
        { label: 'المعايرة', value: 'معايرة المستوى بالگاز (الديزل)' },
      ],
    };
  }

  // Gauge Glass on separators (no alarms/sensors!)
  if (rawId.endsWith('_gauge_glass')) {
    const sepKey = rawId.replace('_gauge_glass', '') as SeparatorId;
    const liveLvl = sim?.separators[sepKey]?.level ?? (sepKey === 'sep_3' ? 15 : 35);
    const glassOpen = sim?.separators[sepKey]?.gaugeGlassOpen ?? true;
    return {
      id: rawId,
      nameAr: `مبين المستوى الزجاجي (Gauge Glass · ${sepKey.toUpperCase()})`,
      nameEn: 'Level Gauge Glass (0–60)',
      tagCode: `LG-${sepKey.toUpperCase()}`,
      category: 'gauge',
      cutawayType: 'gauge_glass',
      statusLabel: glassOpen
        ? `مفتوح · القراءة الحالية: ${fmt(liveLvl, 1)} / 60`
        : 'معزول (صماما العزل قبل/بعد مغلقان)',
      statusTone: glassOpen ? 'active' : 'standby',
      functionAr:
        'عرض مستوى السائل الفعلي داخل العازلة بصرياً على مسطرة مدرجة من 0 إلى 60، ومزود بصمام عزل يدوي قبله وصمام عزل يدوي بعده وصمام Drain للتنظيف.',
      howItWorksAr:
        'يتصل أنبوب الزجاج بالوعاء من الأعلى والأسفل عبر صمامي عزل يدويين؛ فيتساوى سطح السائل داخل الزجاجة مع مستوى النفط داخل العازلة. يُفتح صمام Drain لتنظيف الزجاجة عند اتساخها.',
      specs: [
        { label: 'التدريج', value: '0 – 60' },
        { label: 'القراءة الحية', value: `${fmt(liveLvl, 1)}` },
        { label: 'المستوى الاعتيادي', value: sepKey === 'sep_3' ? '15' : '35' },
        { label: 'الملحقات', value: 'صمام قبل + صمام بعد + Drain' },
      ],
    };
  }

  // Safety Valves (PSV)
  if (rawId.endsWith('_psv')) {
    const sepKey = rawId.replace('_psv', '') as SeparatorId;
    const psvMap: Record<string, number> = {
      sep_test: 12,
      sep_1: 12,
      sep_2: 7,
      sep_3: 2,
    };
    const setPNum = sim?.separators[sepKey]?.psvSetPressure ?? psvMap[sepKey] ?? 12;
    const setP = fmt(setPNum, 1);
    const flareDest = sepKey === 'sep_3' ? 'Low Flare' : 'High Flare';
    const psvOpen = sim?.separators[sepKey]?.psvOpen ?? false;
    const curP = sim?.separators[sepKey]?.pressure;
    return {
      id: rawId,
      nameAr: `صمام الأمان (Safety Valve · ${sepKey.toUpperCase()})`,
      nameEn: 'Spring-Loaded Safety Relief Valve (PSV)',
      tagCode: `PSV-${sepKey.toUpperCase()}`,
      category: 'safety_valve',
      cutawayType: 'safety_valve',
      statusLabel: psvOpen
        ? `مفتوح ينفّس إلى ${flareDest} (${curP !== undefined ? fmt(curP) : setP} kg/cm²)`
        : `مغلق · قيمة الضبط: ${setP} kg/cm²`,
      statusTone: psvOpen ? 'off' : 'active',
      functionAr:
        `حماية العازلة ميكانيكياً من ارتفاع الضغط الزائد عبر تصريف الغاز تلقائياً نحو خط ${flareDest}.`,
      howItWorksAr:
        'يبقى قرص الصمام مضغوطاً بنابض معاير؛ وعندما يتجاوز ضغط العازلة قيمة الضبط يرتفع القرص ليفتح التصريف نحو الفلير.',
      specs: [
        { label: 'ضغط الضبط الحالي', value: `${setP} kg/cm²` },
        { label: 'الضغط الحالي بالعازلة', value: curP !== undefined ? `${fmt(curP)} kg/cm²` : 'طبيعي' },
        { label: 'اتجاه التصريف', value: flareDest },
      ],
    };
  }

  // Level Controllers (Fisher 2502 / 2503 / Masoneilan 12813)
  if (rawId.startsWith('lc_')) {
    const is2502 = rawId.includes('2502');
    const is12813 = rawId.includes('12813');
    const model = is2502
      ? 'Fisher 2502'
      : is12813
        ? 'Masoneilan 12813'
        : 'Fisher 2503';
    const sepKey: SeparatorId = rawId.includes('test')
      ? 'sep_test'
      : rawId.includes('sep1')
        ? 'sep_1'
        : rawId.includes('sep2')
          ? 'sep_2'
          : 'sep_3';
    const sigPsi = sim?.separators[sepKey]?.levelSignalPsi ?? 9.5;
    const airOk = sim ? sim.instrumentAirOk && sim.airTankBar > 1.4 && sim.airHeaderValveOpen : true;
    return {
      id: rawId,
      nameAr: `مسيطر المستوى الهوائي (${model})`,
      nameEn: `Pneumatic Level Controller (${model})`,
      tagCode: model.toUpperCase(),
      category: 'controller',
      cutawayType: 'controller_level',
      statusLabel: airOk
        ? `في الخدمة · تغذية 20 psi · الخرج ${fmt(sigPsi)} psi`
        : `انقطاع هواء التغذية! الخرج ${fmt(sigPsi)} psi`,
      statusTone: airOk ? 'active' : 'off',
      functionAr: is12813
        ? 'مثبت بجوار مبين مستوى S3؛ يراقب المستوى ويرسل إشارة 3–15 psi إلى صمام غاز المضخات (ATO) لزيادة الضخ عند ارتفاع المستوى.'
        : 'مثبت بجوار مبين المستوى؛ يراقب مستوى النفط عبر الطوافة ويرسل إشارة 3–15 psi إلى صمام خروج النفط (ATO).',
      howItWorksAr:
        'تتحرك الطوافة مع تغير مستوى السائل فتدير ذراع العزم، مما يغير المسافة بين الـ Flapper والـ Nozzle لتوليد إشارة 3–15 psi نحو Fisher 3582 Positioner. يُعاير عملياً بطريقة المعايرة بالگاز (الديزل).',
      specs: [
        { label: 'الموديل', value: model },
        { label: 'هواء التغذية', value: airOk ? '20 psi' : '0 psi (مقطوع)' },
        { label: 'إشارة الخرج الحية', value: `${fmt(sigPsi)} psi` },
        { label: 'المعايرة', value: 'معايرة المستوى بالگاز (3–15 psi)' },
      ],
    };
  }

  // Gas Pressure Controllers (Fisher 4150K)
  if (rawId.startsWith('pc_')) {
    const sepKey: SeparatorId = rawId.includes('test')
      ? 'sep_test'
      : rawId.includes('sep1')
        ? 'sep_1'
        : 'sep_2';
    const sigPsi = sim?.separators[sepKey]?.gasSignalPsi ?? 9.0;
    const airOk = sim ? sim.instrumentAirOk && sim.airTankBar > 1.4 && sim.airHeaderValveOpen : true;
    return {
      id: rawId,
      nameAr: 'مسيطر الضغط الهوائي (Fisher 4150K)',
      nameEn: 'Pneumatic Pressure Controller (Fisher 4150K)',
      tagCode: 'FISHER 4150K',
      category: 'controller',
      cutawayType: 'controller_pressure',
      statusLabel: airOk
        ? `في الخدمة · تغذية 20 psi · الخرج ${fmt(sigPsi)} psi`
        : `انقطاع هواء التغذية! الخرج ${fmt(sigPsi)} psi`,
      statusTone: airOk ? 'active' : 'off',
      functionAr:
        'تثبيت ضغط الغاز داخل العازلة عند القيمة المطلوبة عبر التحكم بصمام خروج الغاز (Air To Close) المتجه إلى السكربر.',
      howItWorksAr:
        'يستشعر أنبوب بوردون ضغط العازلة ويحرك الـ Flapper أمام الـ Nozzle مقارنةً بنقطة الضبط، فيرسل إشارة 3–15 psi إلى Fisher 3582 Positioner.',
      specs: [
        { label: 'الموديل', value: 'Fisher 4150K' },
        { label: 'هواء التغذية', value: airOk ? '20 psi' : '0 psi (مقطوع)' },
        { label: 'إشارة الخرج الحية', value: `${fmt(sigPsi)} psi` },
      ],
    };
  }

  // Control Valves (7 pneumatic control valves with exact per-valve details)
  if (rawId.includes('_cv')) {
    const airOk = sim ? sim.instrumentAirOk && sim.airTankBar > 1.4 && sim.airHeaderValveOpen : true;
    const cvMeta: Record<
      string,
      {
        nameAr: string;
        nameEn: string;
        tagCode: string;
        isGas: boolean;
        sepKey: SeparatorId;
        controllerAr: string;
        locationAr: string;
        functionAr: string;
      }
    > = {
      test_oil_train_cv: {
        nameAr: 'صمام سيطرة نفط عازلة Test (LCV-100)',
        nameEn: 'Test Separator Oil Control Valve (ATO)',
        tagCode: 'LCV-100 · ATO · Fisher 3582',
        isGas: false,
        sepKey: 'sep_test',
        controllerAr: 'Fisher 2503 (مسيطر مستوى Test)',
        locationAr: 'خط خروج النفط أسفل عازلة الاختبار (بعد عداد PD Meter) باتجاه S1',
        functionAr:
          'تنظيم مستوى النفط في عازلة الاختبار Test عند نقطة الضبط بتصريف النفط عبر عداد الاختبار إلى S1، ويغلق تلقائياً عند انقطاع الهواء (ATO).',
      },
      sep1_oil_train_cv: {
        nameAr: 'صمام سيطرة نفط العازلة S1 (LCV-101)',
        nameEn: 'S1 Separator Oil Control Valve (ATO)',
        tagCode: 'LCV-101 · ATO · Fisher 3582',
        isGas: false,
        sepKey: 'sep_1',
        controllerAr: 'Fisher 2502 (مسيطر مستوى S1)',
        locationAr: 'خط خروج النفط بين العازلة الأولى S1 والعازلة الثانية S2',
        functionAr:
          'التحكم بمستوى النفط داخل S1 عبر تمرير النفط نحو S2 بمساعدة فرق الضغط، ويغلق عند انقطاع الهواء لمنع هروب الغاز (ATO).',
      },
      sep2_oil_train_cv: {
        nameAr: 'صمام سيطرة نفط العازلة S2 (LCV-102)',
        nameEn: 'S2 Separator Oil Control Valve (ATO)',
        tagCode: 'LCV-102 · ATO · Fisher 3582',
        isGas: false,
        sepKey: 'sep_2',
        controllerAr: 'Fisher 2503 (مسيطر مستوى S2)',
        locationAr: 'خط خروج النفط الصاعد من العازلة الثانية S2 إلى العازلة الثالثة S3',
        functionAr:
          'تثبيت مستوى النفط في S2 عبر دفعه إلى العازلة S3 (على ارتفاع 5 أمتار)، ويغلق عند فقدان هواء السيطرة (ATO).',
      },
      sep_test_gas_train_cv: {
        nameAr: 'صمام سيطرة غاز عازلة Test (PCV-100)',
        nameEn: 'Test Separator Gas Control Valve (ATC)',
        tagCode: 'PCV-100 · ATC · Fisher 3582',
        isGas: true,
        sepKey: 'sep_test',
        controllerAr: 'Fisher 4150K (مسيطر ضغط Test)',
        locationAr: 'خط الغاز العلوي لعازلة Test المتجه نحو مجمع السكربر والفلير العالي',
        functionAr:
          'حفظ ضغط عازلة Test عند 10 kg/cm² بتوزيع الغاز نحو السكربر والفلير العالي، ويفتح كلياً عند انقطاع الهواء كوضع أمان (ATC).',
      },
      sep_1_gas_train_cv: {
        nameAr: 'صمام سيطرة غاز العازلة S1 (PCV-101)',
        nameEn: 'S1 Separator Gas Control Valve (ATC)',
        tagCode: 'PCV-101 · ATC · Fisher 3582',
        isGas: true,
        sepKey: 'sep_1',
        controllerAr: 'Fisher 4150K (مسيطر ضغط S1)',
        locationAr: 'خط الغاز العلوي للعازلة S1 المتجه نحو مجمع السكربر والفلير العالي',
        functionAr:
          'تثبيت ضغط العازلة الأولى S1 عند 10 kg/cm² بتصريف الغاز نحو السكربر والفلير العالي، ويفتح كلياً عند فقدان الهواء (ATC).',
      },
      sep_2_gas_train_cv: {
        nameAr: 'صمام سيطرة غاز العازلة S2 (PCV-102)',
        nameEn: 'S2 Separator Gas Control Valve (ATC)',
        tagCode: 'PCV-102 · ATC · Fisher 3582',
        isGas: true,
        sepKey: 'sep_2',
        controllerAr: 'Fisher 4150K (مسيطر ضغط S2)',
        locationAr: 'خط الغاز العلوي للعازلة S2 المتجه نحو مجمع السكربر والفلير العالي',
        functionAr:
          'ضبط ضغط العازلة الثانية S2 عند 5 kg/cm² بتصريف الغاز نحو السكربر والفلير العالي، ويفتح كلياً عند فقدان الهواء (ATC).',
      },
    };

    const m = cvMeta[rawId];
    if (m) {
      const st = sim?.separators[m.sepKey];
      const opening = st ? Math.round((m.isGas ? st.gasCvOpening : st.oilCvOpening) * 100) : 55;
      const sig = st ? fmt(m.isGas ? st.gasSignalPsi : st.levelSignalPsi) : '9.5';

      return {
        id: rawId,
        nameAr: m.nameAr,
        nameEn: m.nameEn,
        tagCode: m.tagCode,
        category: 'control_valve',
        cutawayType: 'control_valve',
        statusLabel: !airOk
          ? m.isGas
            ? `Fail Open (${opening}%) عند فقدان الهواء`
            : `Fail Closed (${opening}%) عند فقدان الهواء`
          : `الفتحة الحالية: ${opening}% · إشارة ${sig} psi`,
        statusTone: !airOk ? (m.isGas ? 'standby' : 'off') : 'active',
        functionAr: m.functionAr,
        howItWorksAr:
          'تصل إشارة 3–15 psi من المسيطر المرتبط إلى الـ Fisher 3582 Positioner المثبت على الصمام، فيضبط ضغط الهواء على المشغل الغشائي لتحريك الساق بدقة.',
        specs: [
          { label: 'الفتحة الحية', value: `${opening}% (${sig} psi)` },
          { label: 'الـ Positioner', value: 'Fisher 3582' },
          { label: 'المسيطر المرتبط', value: m.controllerAr },
          { label: 'الموقع', value: m.locationAr },
          { label: 'وضعية الأمان', value: m.isGas ? 'Fail Open (ATC)' : 'Fail Closed (ATO)' },
        ],
      };
    }
  }

  // Manual Gate Valves (per-valve metadata + live continuous % opening)
  const meta = getManualValveMeta(rawId, sim);
  return {
    id: rawId,
    nameAr: meta.titleAr,
    nameEn: 'Manual Flanged Gate Valve',
    tagCode: meta.tagCode,
    category: 'valve',
    cutawayType: 'gate_valve',
    statusLabel:
      meta.openingPct <= 4
        ? 'مغلق يدوياً (0%)'
        : meta.openingPct >= 96
          ? `مفتوح بالكامل (${meta.openingPct}%)`
          : `مفتوح جزئياً (${meta.openingPct}%)`,
    statusTone: meta.openingPct > 4 ? 'active' : 'standby',
    functionAr: meta.whatItDoesAr,
    howItWorksAr:
      'عند تدوير العجلة اليدوية يرتفع أو ينخفض المحور المسنن حاملاً البوابة المعدنية للتحكم التدريجي بالجريان من الغلق الكامل (0%) إلى الفتح الكامل (100%).',
    specs: [
      { label: 'مقدار الفتحة الحية', value: `${meta.openingPct}%` },
      { label: 'الموقع في المحطة', value: meta.locationAr },
      { label: 'النوع', value: 'صمام بوابة يدوي (Gate Valve)' },
    ],
  };
}

export interface ManualValveMeta {
  titleAr: string;
  tagCode: string;
  whatItDoesAr: string;
  locationAr: string;
  openingPct: number;
}

export function getManualValveMeta(
  rawId: string,
  sim?: SimulationState,
): ManualValveMeta {
  const rawOpen =
    sim?.manualValves?.[rawId] !== undefined
      ? sim.manualValves[rawId]
      : rawId.includes('bypass') || rawId.includes('drain') || rawId.includes('roher')
        ? 0
        : 1;
  const openingPct = Math.round(rawOpen * 100);

  const wellMatch = rawId.match(/^well_(\d+)_(test|s1)_valve$/);
  if (wellMatch) {
    const wellNo = Number(wellMatch[1]);
    const branch = wellMatch[2];
    const wTag = String(wellNo).padStart(2, '0');
    if (branch === 'test') {
      return {
        titleAr: `صمام بئر ${wTag} نحو الاختبار (Test)`,
        tagCode: `MV-W${wTag}-TEST`,
        whatItDoesAr: `يتحكم بتمرير أو عزل إنتاج البئر رقم ${wellNo} إلى مجمع الاختبار المتجه لعازلة الاختبار (Test Separator) لقياس إنتاج البئر عبر عداد PD Meter.`,
        locationAr: `الفرع العلوي للبئر ${wTag} على المني فولد (خط الاختبار Test Header)`,
        openingPct,
      };
    }
    return {
      titleAr: `صمام بئر ${wTag} نحو الإنتاج (S1)`,
      tagCode: `MV-W${wTag}-S1`,
      whatItDoesAr: `يتحكم بتمرير أو عزل إنتاج البئر رقم ${wellNo} إلى المجمع الرئيسي المتجه مباشرةً إلى العازلة الأولى (S1).`,
      locationAr: `الفرع السفلي للبئر ${wTag} على المني فولد (خط الإنتاج S1 Header)`,
      openingPct,
    };
  }

  const fixedManualMap: Record<
    string,
    { titleAr: string; tagCode: string; whatItDoesAr: string; locationAr: string }
  > = {
    manifold_to_test_valve: {
      titleAr: 'صمام المجمع الرئيسي إلى عازلة Test',
      tagCode: 'MV-MAN-TEST',
      whatItDoesAr: 'يعزل أو يفتح مجمع آبار الاختبار بالكامل قبل دخوله إلى عازلة الاختبار (Test).',
      locationAr: 'مخرج مجمع الاختبار على طرف المني فولد باتجاه عازلة Test',
    },
    manifold_to_sep1_valve: {
      titleAr: 'صمام المجمع الرئيسي إلى العازلة S1',
      tagCode: 'MV-MAN-S1',
      whatItDoesAr: 'يعزل أو يفتح خط الإنتاج الكلي القادم من آبار المني فولد نحو العازلة الأولى S1.',
      locationAr: 'مخرج مجمع الإنتاج على المني فولد باتجاه مدخل العازلة S1',
    },
    air_header_valve: {
      titleAr: 'صمام خط تغذية هواء السيطرة الرئيسي',
      tagCode: 'MV-AIR-HDR',
      whatItDoesAr: 'يتحكم بإيصال هواء الأجهزة المضغوط (20 psi) من خزان الهواء العمودي إلى جميع مسيطرات وصمامات المحطة. غلقه يسبب فقدان هواء السيطرة!',
      locationAr: 'مخرج خزان الهواء العمودي بجوار بناية الكهرباء وضواغط الهواء',
    },
    air_tank_drain_valve: {
      titleAr: 'صمام تصريف خزان الهواء (Drain)',
      tagCode: 'DV-AIR-301',
      whatItDoesAr: 'يصرف الماء والرطوبة المتكثفة من أسفل خزان الهواء العمودي إلى الخارج.',
      locationAr: 'أسفل خزان الهواء العمودي يسار بناية الكهرباء',
    },
    scrubber_drain_valve: {
      titleAr: 'صمام تصريف السكربر السفلي (Drain)',
      tagCode: 'DV-SCR-201',
      whatItDoesAr: 'يصرف السوائل والنفط المكثف المتجمع في قاع السكربر نحو حوض المُعدة.',
      locationAr: 'الخط السفلي لوعاء تنقية الغاز (Scrubber) باتجاه المُعدة',
    },
    sep_test_drain_valve: {
      titleAr: 'صمام تصريف عازلة Test (Drain)',
      tagCode: 'DV-V100',
      whatItDoesAr: 'يصرف الماء والرواسب من قاع عازلة الاختبار Test نحو حوض المُعدة.',
      locationAr: 'أسفل جسم عازلة الاختبار (Test)',
    },
    sep_1_drain_valve: {
      titleAr: 'صمام تصريف العازلة S1 (Drain)',
      tagCode: 'DV-V101',
      whatItDoesAr: 'يصرف الماء الحر المتجمع في قاع العازلة الأولى S1 نحو حوض المُعدة.',
      locationAr: 'أسفل جسم العازلة الأولى (S1)',
    },
    sep_2_drain_valve: {
      titleAr: 'صمام تصريف العازلة S2 (Drain)',
      tagCode: 'DV-V102',
      whatItDoesAr: 'يصرف الماء المتجمع في قاع العازلة الثانية S2 نحو حوض المُعدة.',
      locationAr: 'أسفل جسم العازلة الثانية (S2)',
    },
    sep_3_drain_valve: {
      titleAr: 'صمام تصريف العازلة S3 (Drain)',
      tagCode: 'DV-V103',
      whatItDoesAr: 'يصرف الماء أو الرواسب من قاع العازلة الثالثة S3 نحو حوض المُعدة.',
      locationAr: 'أسفل جسم العازلة الثالثة (S3)',
    },
    test_pd_up_bv: {
      titleAr: 'صمام العزل قبل عداد الاختبار (PD Meter)',
      tagCode: 'BV-PMS-UP',
      whatItDoesAr: 'يعزل مدخل عداد الإزاحة الموجبة للاختبار (PMS) عند الصيانة بعد فتح صمام الـ Bypass.',
      locationAr: 'قبل عداد PD Meter على خط نفط عازلة Test',
    },
    test_pd_down_bv: {
      titleAr: 'صمام العزل بعد عداد الاختبار (PD Meter)',
      tagCode: 'BV-PMS-DN',
      whatItDoesAr: 'يعزل مخرج عداد الاختبار PMS بالتكامل مع صمام العزل القبلي عند فحص العداد.',
      locationAr: 'بعد عداد PD Meter وقبل صمام سيطرة نفط Test',
    },
    test_pd_bypass: {
      titleAr: 'صمام الباي باص لعداد الاختبار (Bypass)',
      tagCode: 'BYP-PMS',
      whatItDoesAr: 'يمرر نفط عازلة Test حول عداد PD Meter دون المرور عبره أثناء معايرة أو صيانة العداد.',
      locationAr: 'الخط الجانبي الموازي لعداد PD Meter',
    },
    pump_a_suction_valve: {
      titleAr: 'صمام السحب اليدوي للمضخة الترددية A',
      tagCode: 'MV-PA-SUC',
      whatItDoesAr: 'يفتح أو يعزل خط سحب النفط القادم من أسفل العازلة S3 إلى المضخة الترددية A.',
      locationAr: 'على خط السحب أمام المضخة الترددية A في سقيفة المضخات',
    },
    pump_b_suction_valve: {
      titleAr: 'صمام السحب اليدوي للمضخة الترددية B',
      tagCode: 'MV-PB-SUC',
      whatItDoesAr: 'يفتح أو يعزل خط سحب النفط القادم من أسفل العازلة S3 إلى المضخة الاحتياطية B.',
      locationAr: 'على خط السحب أمام المضخة الترددية B في سقيفة المضخات',
    },
    pump_c_suction_valve: {
      titleAr: 'صمام السحب اليدوي للمضخة الترددية C',
      tagCode: 'MV-PC-SUC',
      whatItDoesAr: 'يفتح أو يعزل خط سحب النفط القادم من أسفل العازلة S3 إلى المضخة الترددية C.',
      locationAr: 'على خط السحب أمام المضخة الترددية C في سقيفة المضخات',
    },
    roher_suction_valve: {
      titleAr: 'صمام السحب لمضخة روهر (خارج الخدمة)',
      tagCode: 'MV-ROHER-OOS',
      whatItDoesAr: 'صمام عزل سحب مضخة روهر الكهربائية المعزولة خارج الخدمة.',
      locationAr: 'أمام مضخة روهر في سقيفة المضخات',
    },
    export_line_valve: {
      titleAr: 'صمام خط التصدير الرئيسي',
      tagCode: 'MV-EXPORT',
      whatItDoesAr: 'يتحكم بتمرير أو إغلاق النفط المعزول الخارج من منظومة القياس إلى خط التصدير النهائي.',
      locationAr: 'بعد منظومة قياس التصدير (Export Metering) باتجاه خط التصدير',
    },
  };

  if (fixedManualMap[rawId]) {
    const f = fixedManualMap[rawId];
    return { ...f, openingPct };
  }

  // Valve train manual valves (bv1, bv2, bypass)
  const trainLabels: [string, string, string][] = [
    ['test_oil_train_', 'صمام سيطرة نفط Test', 'خط نفط عازلة Test نحو S1'],
    ['sep1_oil_train_', 'صمام سيطرة نفط S1', 'خط نفط العازلة S1 نحو S2'],
    ['sep2_oil_train_', 'صمام سيطرة نفط S2', 'خط نفط العازلة S2 نحو S3'],
    ['sep_test_gas_train_', 'صمام سيطرة غاز Test', 'خط الغاز العلوي لعازلة Test'],
    ['sep_1_gas_train_', 'صمام سيطرة غاز S1', 'خط الغاز العلوي للعازلة S1'],
    ['sep_2_gas_train_', 'صمام سيطرة غاز S2', 'خط الغاز العلوي للعازلة S2'],
    ['pumps_gas_train_', 'صمام سيطرة غاز المضخات', 'خط غاز التشغيل من السكربر للمضخات'],
  ];
  for (const [prefix, cvLabel, loc] of trainLabels) {
    if (rawId === `${prefix}bv1`) {
      return {
        titleAr: `صمام العزل اليدوي قبل ${cvLabel}`,
        tagCode: rawId.toUpperCase(),
        whatItDoesAr: `يعزل الجريان قبل ${cvLabel} عند الصيانة بعد فتح صمام الباي باص؛ إغلاقه يوقف الجريان عبر مسار السيطرة.`,
        locationAr: `الجهة الداخلة (Upstream) على ${loc}`,
        openingPct,
      };
    }
    if (rawId === `${prefix}bv2`) {
      return {
        titleAr: `صمام العزل اليدوي بعد ${cvLabel}`,
        tagCode: rawId.toUpperCase(),
        whatItDoesAr: `يعزل مخرج ${cvLabel}؛ بقاؤه مغلقاً على خط النفط يمنع التصريف ويرفع مستوى العازلة مسبباً هروب النفط مع الغاز (Carry Over).`,
        locationAr: `الجهة الخارجة (Downstream) على ${loc}`,
        openingPct,
      };
    }
    if (rawId === `${prefix}bypass`) {
      return {
        titleAr: `صمام المسار الجانبي (Bypass) حول ${cvLabel}`,
        tagCode: rawId.toUpperCase(),
        whatItDoesAr: `يمرر الجريان يدوياً بالتوازي مع ${cvLabel} أثناء الصيانة. فتحه أكثر من اللازم على خط نفط S1 يخفض المستوى مسبباً هروب الغاز (Gas Blow-by).`,
        locationAr: `الخط الموازي الجانبي على ${loc}`,
        openingPct,
      };
    }
  }

  return {
    titleAr: 'صمام العزل اليدوي (Gate Valve)',
    tagCode: rawId.toUpperCase(),
    whatItDoesAr: 'فتح أو غلق المسار يدوياً عبر تدوير العجلة اليدوية للتحكم بنسبة التدفق.',
    locationAr: 'شبكة أنابيب المحطة',
    openingPct,
  };
}

