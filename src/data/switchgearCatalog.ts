import { evaluateRuhrPanel, isRuhrBaySupplied, RUHR_EMKO_CHANNELS, RUHR_LEFT_DOOR_LAMPS } from './ruhrPanelModel';
import { SimulationState, SwitchgearBayId } from '../scene/types';

export interface SwitchgearItemInfo {
  id: string;
  bayId: SwitchgearBayId;
  nameAr: string;
  nameEn: string;
  kind: 'toggle' | 'momentary_on' | 'momentary_off' | 'estop' | 'selector' | 'info' | 'bay';
  descriptionAr: string;
  effectAr: string;
}

export interface SwitchgearBayMeta {
  id: SwitchgearBayId;
  labelAr: string;
  labelEn: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

// Room is inside elec_building at X = -45, Z = -2. 9-column cabinet front is at Z = -4.57 facing +Z.
export const SWITCHGEAR_BAYS: SwitchgearBayMeta[] = [
  {
    id: 'overview',
    labelAr: 'اللوحة كاملة',
    labelEn: 'Full Switchgear & Ruhr',
    cameraPos: [-45.0, 1.52, 2.35],
    cameraTarget: [-45.0, 1.38, -4.57],
  },
  {
    id: 'bay_utility',
    labelAr: 'الوطنية',
    labelEn: 'Utility Incomer',
    cameraPos: [-48.52, 1.48, -2.75],
    cameraTarget: [-48.52, 1.32, -4.57],
  },
  {
    id: 'bay_comp_a',
    labelAr: 'الضاغطة A',
    labelEn: 'Compressor A',
    cameraPos: [-47.64, 1.45, -2.75],
    cameraTarget: [-47.64, 1.3, -4.57],
  },
  {
    id: 'bay_lighting_ab',
    labelAr: 'الإنارة وسلكتر A/B',
    labelEn: 'Lighting & Duty A/B',
    cameraPos: [-46.76, 1.45, -2.75],
    cameraTarget: [-46.76, 1.3, -4.57],
  },
  {
    id: 'bay_comp_b',
    labelAr: 'الضاغطة B',
    labelEn: 'Compressor B',
    cameraPos: [-45.88, 1.45, -2.75],
    cameraTarget: [-45.88, 1.3, -4.57],
  },
  {
    id: 'bay_feeders_left',
    labelAr: 'المغذيات (1)',
    labelEn: 'MCC Feeders L',
    cameraPos: [-45.0, 1.42, -2.65],
    cameraTarget: [-45.0, 1.24, -4.57],
  },
  {
    id: 'bay_feeders_right',
    labelAr: 'المغذيات (2)',
    labelEn: 'MCC Feeders R',
    cameraPos: [-44.12, 1.42, -2.65],
    cameraTarget: [-44.12, 1.24, -4.57],
  },
  {
    id: 'bay_ro',
    labelAr: 'قسم الروهر',
    labelEn: 'Ruhr Supply Section',
    cameraPos: [-43.24, 1.48, -2.8],
    cameraTarget: [-43.24, 1.36, -4.57],
  },
  {
    id: 'bay_ruhr_left',
    labelAr: 'بنل الروهر (التحكم)',
    labelEn: 'Ruhr Control Door',
    cameraPos: [-42.36, 1.42, -2.55],
    cameraTarget: [-42.36, 1.32, -4.57],
  },
  {
    id: 'bay_ruhr_right',
    labelAr: 'بنل الروهر (EMKO)',
    labelEn: 'Ruhr EMKO & Pressures',
    cameraPos: [-41.48, 1.42, -2.55],
    cameraTarget: [-41.48, 1.32, -4.57],
  },
];

export const SWITCHGEAR_ITEMS: Record<string, SwitchgearItemInfo> = {
  // === Bay 1: Utility & Source Selector ===
  sg_utility_breaker: {
    id: 'sg_utility_breaker',
    bayId: 'bay_utility',
    nameAr: 'القاطع الرئيسي للوطنية (MCCB Main Breaker)',
    nameEn: 'Main Utility Circuit Breaker',
    kind: 'toggle',
    descriptionAr:
      'القاطع الرئيسي لتغذية قضبان التوزيع العمومية (380V AC) من شبكة الكهرباء الوطنية مع حماية ضد الحمل الزائد والقصر.',
    effectAr: 'فصله يقطع التغذية عن اللوحة وعن الضاغطتين وقسم الروهر عند اختيار الوطنية.',
  },
  sg_source_selector: {
    id: 'sg_source_selector',
    bayId: 'bay_utility',
    nameAr: 'سلكتر التحويل بين الوطنية والمولدات',
    nameEn: 'Utility / Generator Transfer Selector',
    kind: 'selector',
    descriptionAr:
      'مفتاح اختيار مصدر الطاقة الرئيسي للوحة التوزيع بين خط الوطنية (Utility) ومولدات المحطة الاحتياطية A/B.',
    effectAr: 'يحول مصدر التغذية الفعلي بين الشبكة الوطنية والمولدات في المحاكاة.',
  },
  sg_utility_voltmeter: {
    id: 'sg_utility_voltmeter',
    bayId: 'bay_utility',
    nameAr: 'فولتميتر جهد الوطنية (0–500V)',
    nameEn: 'Utility Line Voltmeter (VAC)',
    kind: 'info',
    descriptionAr: 'يعرض فرق الجهد الثلاثي الأطوار على قضبان التغذية (القيمة القياسية ~380–400 فولت).',
    effectAr: 'يهبط إلى 0 فولت عند انقطاع الوطنية أو فتح القاطع الرئيسي.',
  },
  sg_utility_ammeters: {
    id: 'sg_utility_ammeters',
    bayId: 'bay_utility',
    nameAr: 'أميترات تيار الوطنية (L1 · L2 · L3)',
    nameEn: 'Three-Phase Utility Ammeters',
    kind: 'info',
    descriptionAr: 'ثلاثة مقاييس تيار تناظرية لقياس سحب الأحمال في كل طور من أطوار التغذية الرئيسية.',
    effectAr: 'ترتفع قراءتها حسب عدد الضاغطات ومنظومة الروهر والمغذيات العاملة.',
  },
  sg_utility_lamps: {
    id: 'sg_utility_lamps',
    bayId: 'bay_utility',
    nameAr: 'لمبات إشارة التغذية الرئيسية',
    nameEn: 'Utility Status Pilot Lamps',
    kind: 'info',
    descriptionAr: 'لمبة خضراء لتوفر الجهد وإغلاق القاطع الرئيسي، ولمبة حمراء لحالة الفصل أو غياب التغذية.',
    effectAr: 'تعكس فوراً حالة القاطع الرئيسي للوطنية ومصدر التحويل.',
  },

  // === Bay 2: Compressor A ===
  sg_comp_a_on: {
    id: 'sg_comp_a_on',
    bayId: 'bay_comp_a',
    nameAr: 'زر تشغيل الضاغطة الكهربائية A',
    nameEn: 'Compressor A Start Pushbutton (ON)',
    kind: 'momentary_on',
    descriptionAr: 'زر تشغيل كهرومغناطيسي (Start Pushbutton) يغلق الكونتاكتور لتشغيل محرك ضاغطة هواء السيطرة A.',
    effectAr: 'يشغّل الضاغطة A ويجعلها في الخدمة لتزويد خزان الهواء العمودي بالضغط.',
  },
  sg_comp_a_off: {
    id: 'sg_comp_a_off',
    bayId: 'bay_comp_a',
    nameAr: 'زر إطفاء الضاغطة الكهربائية A',
    nameEn: 'Compressor A Stop Pushbutton (OFF)',
    kind: 'momentary_off',
    descriptionAr: 'زر إيقاف (Stop Pushbutton) يفصل دائرة السيطرة عن محرك الضاغطة A بأمان.',
    effectAr: 'يوقف الضاغطة A؛ وإذا لم تعمل الضاغطة B أو الديزل ينخفض ضغط هواء السيطرة.',
  },
  sg_comp_a_meters: {
    id: 'sg_comp_a_meters',
    bayId: 'bay_comp_a',
    nameAr: 'أجهزة قياس وسلكتر الضاغطة A',
    nameEn: 'Compressor A Meters & Control Selector',
    kind: 'info',
    descriptionAr: 'تضم أميتر تيار المحرك وفولتميتر التغذية ولمبات الحالة وسلكتر التبديل المحلي/التلقائي للضاغطة A.',
    effectAr: 'تؤشر تيار الحمل عند تشغيل الضاغطة A (~38A) وتصفر عند التوقف.',
  },

  // === Bay 3: External Lighting, A/B Selector & Prod/Inst Breaker ===
  sg_ext_lighting: {
    id: 'sg_ext_lighting',
    bayId: 'bay_lighting_ab',
    nameAr: 'قاطع وسلكتر الإنارة الخارجية للمحطة',
    nameEn: 'External Plant Lighting Selector & Breaker',
    kind: 'selector',
    descriptionAr: 'يتحكم بأعمدة الإنارة الخارجية ومحيط المحطة ليلاً مع لمبتي إشارة لتأكيد التوصيل والفصل.',
    effectAr: 'يشغّل ويطفئ مصابيح الإنارة الخارجية في المحطة ثلاثية الأبعاد.',
  },
  sg_comp_ab_selector: {
    id: 'sg_comp_ab_selector',
    bayId: 'bay_lighting_ab',
    nameAr: 'سلكتر التحويل بين الضاغطتين A و B',
    nameEn: 'Compressor A / B Duty Transfer Selector',
    kind: 'selector',
    descriptionAr: 'مفتاح تحويل مركزي يحدد الضاغطة الرئيسية العاملة (Duty A أو Duty B) لضمان موازنة ساعات التشغيل.',
    effectAr: 'ينقل العمل مباشرةً بين الضاغطة A والضاغطة B في ساحة الهواء.',
  },
  sg_feeder_prod_inst: {
    id: 'sg_feeder_prod_inst',
    bayId: 'bay_lighting_ab',
    nameAr: 'قاطع بناية الإنتاج وبناية الدقيقة',
    nameEn: 'Production & Instrumentation Bldg Feeder',
    kind: 'toggle',
    descriptionAr: 'قاطع مغذي فرعي يزود بناية الإنتاج وقسم الآلات الدقيقة بالطاقة الكهربائية المستقرة.',
    effectAr: 'يفصل أو يوصل التغذية عن بناية الإنتاج والدقيقة.',
  },

  // === Bay 4: Compressor B ===
  sg_comp_b_on: {
    id: 'sg_comp_b_on',
    bayId: 'bay_comp_b',
    nameAr: 'زر تشغيل الضاغطة الكهربائية B',
    nameEn: 'Compressor B Start Pushbutton (ON)',
    kind: 'momentary_on',
    descriptionAr: 'زر تشغيل محرك الضاغطة الاحتياطية/المناوبة B لإمداد شبكة هواء الأجهزة بالضغط.',
    effectAr: 'يشغّل الضاغطة B وينقل إليها الحمل فوراً.',
  },
  sg_comp_b_off: {
    id: 'sg_comp_b_off',
    bayId: 'bay_comp_b',
    nameAr: 'زر إطفاء الضاغطة الكهربائية B',
    nameEn: 'Compressor B Stop Pushbutton (OFF)',
    kind: 'momentary_off',
    descriptionAr: 'زر إيقاف محرك الضاغطة B وفصل تغذيتها عن طريق الكونتاكتور.',
    effectAr: 'يوقف الضاغطة B عن العمل.',
  },
  sg_comp_b_meters: {
    id: 'sg_comp_b_meters',
    bayId: 'bay_comp_b',
    nameAr: 'أجهزة قياس وسلكتر الضاغطة B',
    nameEn: 'Compressor B Meters & Control Selector',
    kind: 'info',
    descriptionAr: 'تضم مقاييس التيار والجهد ولمبات التشغيل/الإيقاف وسلكتر السيطرة الخاص بالضاغطة B.',
    effectAr: 'تعرض سحب تيار الضاغطة B وحالة جاهزيتها.',
  },

  // === Bays 5 & 6: Annunciator Lamps & MCC Feeders ===
  sg_annunciator_lamps: {
    id: 'sg_annunciator_lamps',
    bayId: 'bay_feeders_left',
    nameAr: 'لوحة لمبات الإشارة والإنذار (Annunciator Panel)',
    nameEn: 'Switchgear Status & Alarm Pilot Lamps',
    kind: 'info',
    descriptionAr: 'مصفوفة لمبات إشارة (حمراء/صفراء/خضراء) لمراقبة جاهزية القضبان وحالة القواطع وأي إنذار فصل في المحطة.',
    effectAr: 'تضيء بلون العطل عند فصل أي مغذٍ أو وجود عطل في الروهر أو انقطاع التغذية.',
  },
  sg_feeder_elec_ctrl_room: {
    id: 'sg_feeder_elec_ctrl_room',
    bayId: 'bay_feeders_left',
    nameAr: 'قاطع غرفة السيطرة الكهربائية',
    nameEn: 'Electrical Control Room Feeder Breaker',
    kind: 'toggle',
    descriptionAr: 'قاطع تغذية أجهزة المراقبة والإنارة ومنظومة التحكم داخل غرفة السيطرة الكهربائية.',
    effectAr: 'يوصل أو يفصل التغذية عن غرفة السيطرة الكهربائية.',
  },
  sg_feeder_cathodic_prot: {
    id: 'sg_feeder_cathodic_prot',
    bayId: 'bay_feeders_left',
    nameAr: 'قاطع الحماية الكاثودية (Cathodic Protection)',
    nameEn: 'Cathodic Protection System Breaker',
    kind: 'toggle',
    descriptionAr: 'يغذي محولات مقوم التيار (Transformer-Rectifier) لمنع تآكل الأنابيب والعازلات المدفونة.',
    effectAr: 'يفصل أو يوصل التيار عن منظومة الحماية الكاثودية للأنابيب.',
  },
  sg_feeder_liquefaction_telecom: {
    id: 'sg_feeder_liquefaction_telecom',
    bayId: 'bay_feeders_right',
    nameAr: 'قاطع الإسالة وبناية الاتصالات',
    nameEn: 'Liquefaction & Telecom Building Feeder',
    kind: 'toggle',
    descriptionAr: 'مغذي مزدوج يخدم وحدة الإسالة وتجهيزات الربط والاتصالات السلكية في بناية الاتصالات.',
    effectAr: 'يتحكم بتوصيل الطاقة إلى الإسالة وبناية الاتصالات.',
  },
  sg_feeder_safety_caravans: {
    id: 'sg_feeder_safety_caravans',
    bayId: 'bay_feeders_right',
    nameAr: 'قاطع كرفانات السلامة (Safety Caravans)',
    nameEn: 'Safety Caravans Feeder Breaker',
    kind: 'toggle',
    descriptionAr: 'يؤمن الطاقة الكهربائية لكرفانات كادر السلامة المهنية وأجهزة شحن أجهزة الفحص المحمولة.',
    effectAr: 'يفصل أو يوصل التغذية عن كرفانات السلامة.',
  },
  sg_feeder_fire_bldg: {
    id: 'sg_feeder_fire_bldg',
    bayId: 'bay_feeders_left',
    nameAr: 'قاطع بناية الإطفاء (Fire Station Feeder)',
    nameEn: 'Fire Fighting Building Feeder Breaker',
    kind: 'toggle',
    descriptionAr: 'يغذي بناية الإطفاء ومعدات الطوارئ وأجهزة الإنذار المبكر وشحن آليات الإطفاء.',
    effectAr: 'يتحكم بتغذية بناية الإطفاء.',
  },
  sg_feeder_metering_bldg: {
    id: 'sg_feeder_metering_bldg',
    bayId: 'bay_feeders_left',
    nameAr: 'قاطع بناية العدادات (Metering Building)',
    nameEn: 'Metering Building Feeder Breaker',
    kind: 'toggle',
    descriptionAr: 'يغذي حاسبات التدفق ولوحات عدادات التصدير والفحص المختبري داخل بناية العدادات.',
    effectAr: 'يفصل أو يوصل التغذية عن بناية العدادات.',
  },
  sg_feeder_telecom_tower: {
    id: 'sg_feeder_telecom_tower',
    bayId: 'bay_feeders_right',
    nameAr: 'قاطع برج الاتصالات (Telecom Tower)',
    nameEn: 'Telecom Tower Feeder Breaker',
    kind: 'toggle',
    descriptionAr: 'يزود منظومة الإرسال اللاسلكي وأضواء التحذير العلوية في برج الاتصالات بالطاقة.',
    effectAr: 'يتحكم بتغذية برج الاتصالات.',
  },
  sg_feeder_canteen_bldg: {
    id: 'sg_feeder_canteen_bldg',
    bayId: 'bay_feeders_right',
    nameAr: 'قاطع بناية المطعم (Canteen Building)',
    nameEn: 'Canteen Building Feeder Breaker',
    kind: 'toggle',
    descriptionAr: 'مغذي خدمي يزود بناية المطعم وأجهزة التبريد والإنارة بالطاقة الكهربائية.',
    effectAr: 'يفصل أو يوصل الكهرباء عن بناية المطعم.',
  },

  // === Bay 7: Integrated Ruhr Supply Section ===
  ro_ld1: {
    id: 'ro_ld1',
    bayId: 'bay_ro',
    nameAr: 'لمبة الحالة LD1 (خضراء — جاهزية التغذية)',
    nameEn: 'Ruhr Indicator Lamp LD1 (Green - Supply Ready)',
    kind: 'info',
    descriptionAr: 'مصباح الإشارة العلوي الأول LD1 في قسم الروهر، يضيء باللون الأخضر للدلالة على سلامة التغذية الرئيسية.',
    effectAr: 'تعمل متزامنة مع جاهزية الطاقة في منظومة الروهر.',
  },
  ro_ld2: {
    id: 'ro_ld2',
    bayId: 'bay_ro',
    nameAr: 'لمبة الحالة LD2 (صفراء — وضع التشغيل)',
    nameEn: 'Ruhr Indicator Lamp LD2 (Yellow - Supply Active)',
    kind: 'info',
    descriptionAr: 'مصباح الإشارة العلوي الثاني LD2 في قسم الروهر، يضيء بالأصفر عند تفعيل تغذية منظومة الروهر.',
    effectAr: 'تضيء عند ضغط زر ON وتجهيز تغذية الروهر بنجاح.',
  },
  ro_ld3: {
    id: 'ro_ld3',
    bayId: 'bay_ro',
    nameAr: 'لمبة الحالة LD3 (حمراء — إنذار الإيقاف أو العطل)',
    nameEn: 'Ruhr Indicator Lamp LD3 (Red - Trip / Alarm)',
    kind: 'info',
    descriptionAr: 'مصباح الإشارة العلوي الثالث LD3، يضيء بالأحمر عند ضغط زر EMERGENCY أو حدوث عطل FAULT.',
    effectAr: 'ينبّه المشغل فوراً لوجود قفل طوارئ أو عطل يتطلب الفحص.',
  },
  ro_digital_voltmeter: {
    id: 'ro_digital_voltmeter',
    bayId: 'bay_ro',
    nameAr: 'الفولتميتر الرقمي لمنظومة الروهر',
    nameEn: 'Ruhr Digital Voltmeter (380V VAC)',
    kind: 'info',
    descriptionAr: 'مقياس جهد رقمي يعرض جهد التشغيل الواصل إلى قسم الروهر بالوقت الحقيقي (~380 فولت).',
    effectAr: 'يعرض 0.0 عند انقطاع التغذية أو فتح القاطع الرئيسي.',
  },
  ro_digital_ammeters: {
    id: 'ro_digital_ammeters',
    bayId: 'bay_ro',
    nameAr: 'الأميترات الرقمية الثلاثة (A1 · A2 · A3)',
    nameEn: 'Ruhr Three-Phase Digital Ammeters (L1, L2, L3)',
    kind: 'info',
    descriptionAr: 'ثلاثة مقاييس تيار رقمية تقيس تيار الأطوار الثلاثة لمحرك منظومة الروهر أثناء التشغيل.',
    effectAr: 'تعرض قراءات التيار الفعلية عند التشغيل وتعود إلى 0.0 A عند الإيقاف أو الطوارئ.',
  },
  ro_lamp_power: {
    id: 'ro_lamp_power',
    bayId: 'bay_ro',
    nameAr: 'لمبة التغذية POWER (خضراء)',
    nameEn: 'Ruhr POWER Indicator Lamp (Green)',
    kind: 'info',
    descriptionAr: 'تؤشر وجود مصدر تغذية كهربائي فعّال داخل قسم الروهر وجاهزيته لتلقي أمر التشغيل.',
    effectAr: 'تضيء باللون الأخضر طالما وصلت الكهرباء إلى اللوحة.',
  },
  ro_lamp_run: {
    id: 'ro_lamp_run',
    bayId: 'bay_ro',
    nameAr: 'لمبة التشغيل RUN (صفراء)',
    nameEn: 'Ruhr RUN Indicator Lamp (Yellow)',
    kind: 'info',
    descriptionAr: 'مصباح تشغيل يدل على أن تغذية قسم الروهر تعمل حالياً بعد ضغط زر ON.',
    effectAr: 'تضيء بالأصفر أثناء العمل وتنطفئ فوراً عند OFF أو EMERGENCY أو FAULT.',
  },
  ro_lamp_fault: {
    id: 'ro_lamp_fault',
    bayId: 'bay_ro',
    nameAr: 'لمبة العطل FAULT (حمراء)',
    nameEn: 'Ruhr FAULT Indicator Lamp (Red)',
    kind: 'info',
    descriptionAr: 'مصباح إنذار عطل يضيء عند حدوث حمل زائد أو عطل قاطع أو تفعيل «محاكاة عطل».',
    effectAr: 'يوقف المنظومة ويمنع إعادة تشغيلها حتى إلغاء العطل.',
  },
  ro_btn_emergency: {
    id: 'ro_btn_emergency',
    bayId: 'bay_ro',
    nameAr: 'زر إيقاف الطوارئ الفطري EMERGENCY',
    nameEn: 'Ruhr Mushroom Emergency Stop Button (E-Stop)',
    kind: 'estop',
    descriptionAr: 'زر طوارئ أحمر فطري الشكل بقاعدة صفراء؛ عند ضغطه يقفل ميكانيكياً ويقطع دائرة التشغيل فوراً.',
    effectAr: 'يوقف الروهر فوراً ولا يُسمح بالتشغيل بزر ON إلا بعد الضغط عليه لتحرير القفل ثم ضغط ON.',
  },
  ro_btn_on: {
    id: 'ro_btn_on',
    bayId: 'bay_ro',
    nameAr: 'زر تشغيل قسم الروهر (ON)',
    nameEn: 'Ruhr Supply Start Pushbutton (ON)',
    kind: 'momentary_on',
    descriptionAr: 'الجزء الأخضر من الزر المزدوج أسفل الطوارئ لتشغيل وتجهيز تغذية منظومة الروهر بعد توفر POWER وخلو الأعطال.',
    effectAr: 'يشغّل التغذية نحو بنل مضخة الروهر، فتضيء لمبة RUN وتظهر قراءات التيار الرقمية.',
  },
  ro_btn_off: {
    id: 'ro_btn_off',
    bayId: 'bay_ro',
    nameAr: 'زر إطفاء قسم الروهر (OFF)',
    nameEn: 'Ruhr Supply Stop Pushbutton (OFF)',
    kind: 'momentary_off',
    descriptionAr: 'الجزء الأحمر من الزر المزدوج لإيقاف تغذية منظومة الروهر بشكل اعتيادي وآمن.',
    effectAr: 'يوقف التغذية، فتطفئ لمبة RUN وتعود قراءات الأميترات الرقمية إلى الصفر.',
  },

  // === Bay 8 & 9: Two-Door Ruhr Pump Panel ===
  ruhr_panel_header: {
    id: 'ruhr_panel_header',
    bayId: 'bay_ruhr_left',
    nameAr: 'لوحة مضخة الروهر (اضغط لفتح القائمة)',
    nameEn: 'Ruhr Pump Control Panel Menu',
    kind: 'info',
    descriptionAr: 'واجهة لوحة مضخة الروهر الكهربائية؛ الضغط عليها يفتح قائمة المعلومات، خطوات التشغيل الست العملية، والدائرة الكهربائية الحية.',
    effectAr: 'يتيح استعراض المخطط التفاعلي CADe SIMU وبدء التشغيل العملي الموجّه.',
  },
  ruhr_green_selector: {
    id: 'ruhr_green_selector',
    bayId: 'bay_ruhr_left',
    nameAr: 'السلكتر سويج الأخضر (تغذية 24VDC للبنل)',
    nameEn: 'Green Selector Switch (24VDC Control Supply)',
    kind: 'selector',
    descriptionAr: 'يشغّل دائرة السيطرة 24VDC لبنل مضخة الروهر، وبعد تشغيله يعمل البزر الإنذاري الحمائي (-H15) لتأكيد الجاهزية قبل التصفير.',
    effectAr: 'تشغيله يضيء لمبة 24V ويفعّل الحماية وشاشات EMKO.',
  },
  ruhr_mode_selector: {
    id: 'ruhr_mode_selector',
    bayId: 'bay_ruhr_left',
    nameAr: 'مفتاح الاختيار الأسود (2 - 0 - 1)',
    nameEn: 'Mode Selector Switch (2=Remote / 0=Off / 1=Local)',
    kind: 'selector',
    descriptionAr: 'مفتاح 3 وضعيات: (2 = Remote للتشغيل عبر زر البوش I)، (0 = Off فصل)، (1 = Local).',
    effectAr: 'يجب وضعه على 2 (Remote) لكي يعمل زر البوش I (-S3).',
  },
  ruhr_btn_start: {
    id: 'ruhr_btn_start',
    bayId: 'bay_ruhr_left',
    nameAr: 'بوش بوتن التشغيل I (-S3 Start)',
    nameEn: 'Ruhr Pump Start Pushbutton (I / -S3)',
    kind: 'momentary_on',
    descriptionAr: 'يعمل في وضع Remote (2) فقط بعد توفر تغذية 24V وتصفير الحماية بـ Reset وخلو الأعطال.',
    effectAr: 'يغلق الكونتاكتور -KM1 وتدور مضخة الروهر الكهربائية وتضخ للتصدير.',
  },
  ruhr_btn_stop: {
    id: 'ruhr_btn_stop',
    bayId: 'bay_ruhr_left',
    nameAr: 'بوش بوتن الإيقاف O (-S26 Stop)',
    nameEn: 'Ruhr Pump Stop Pushbutton (O / -S26)',
    kind: 'momentary_off',
    descriptionAr: 'يفصل دائرة الكونتاكتور -K1 / -KM1 ويوقف مضخة الروهر فوراً.',
    effectAr: 'تتوقف مضخة الروهر وتبقى تغذية 24V متوفرة.',
  },
  ruhr_btn_reset: {
    id: 'ruhr_btn_reset',
    bayId: 'bay_ruhr_left',
    nameAr: 'زر إعادة الضبط Reset (-S4)',
    nameEn: 'Protection Latch Reset Pushbutton (-S4)',
    kind: 'momentary_on',
    descriptionAr: 'يصفر قفل الحماية ويلقط مرحل الجاهزية (-K4/-K5) بشرط عدم وجود فصل حرارة HH أو ضغط أو MCC أو طوارئ.',
    effectAr: 'تضيء لمبة Ready الخضراء (-H2) ويصبح البنل جاهزاً للتشغيل.',
  },
  ruhr_btn_silent: {
    id: 'ruhr_btn_silent',
    bayId: 'bay_ruhr_left',
    nameAr: 'زر إطفاء صوت البزر Silent (-S17)',
    nameEn: 'Buzzer Silence Pushbutton (-S17)',
    kind: 'momentary_off',
    descriptionAr: 'يكتم صوت البزر الإنذاري (-H15) عند الضغط عليه دون إلغاء الحماية.',
    effectAr: 'يسكت البزر مع بقاء حالة اللوحة ومصابيح الإشارة واضحة.',
  },
  ruhr_btn_ltest: {
    id: 'ruhr_btn_ltest',
    bayId: 'bay_ruhr_left',
    nameAr: 'زر فحص المصابيح L.Test (-S1)',
    nameEn: 'Lamp Test Pushbutton (-S1)',
    kind: 'momentary_on',
    descriptionAr: 'يختبر سلامة جميع لمبات الإشارة على واجهة بنل الروهر لمدة 3 ثوانٍ.',
    effectAr: 'تضيء كافة مصابيح الواجهة لحظياً للتأكد من عدم احتراق أي لمبة.',
  },
  ruhr_btn_spare_green: {
    id: 'ruhr_btn_spare_green',
    bayId: 'bay_ruhr_left',
    nameAr: 'زر احتياط أخضر (Spare)',
    nameEn: 'Green Spare Pushbutton',
    kind: 'info',
    descriptionAr: 'زر احتياط غير مستخدم حالياً في دائرة التشغيل الميدانية لمحطة النور.',
    effectAr: 'ضغطه يعطي استجابة ميكانيكية دون تغيير على دائرة الضخ.',
  },
  ruhr_suc_pressure: {
    id: 'ruhr_suc_pressure',
    bayId: 'bay_ruhr_right',
    nameAr: 'مؤشر ضغط السحب (Suc. Pressure)',
    nameEn: 'Suction Header Pressure Indicator',
    kind: 'info',
    descriptionAr: 'يعرض ضغط السحب الواصل لمضخة الروهر من العازلة S3 وصمام السحب.',
    effectAr: 'هبطه تحت الحد يفعل مفتاح ضغط السحب (-H4) ويفصل المضخة.',
  },
  ruhr_dis_pressure: {
    id: 'ruhr_dis_pressure',
    bayId: 'bay_ruhr_right',
    nameAr: 'مؤشر ضغط الطرد (Dis. Pressure)',
    nameEn: 'Discharge Pressure Indicator',
    kind: 'info',
    descriptionAr: 'يعرض ضغط الطرد لمضخة الروهر باتجاه خط التصدير الرئيسي.',
    effectAr: 'ارتفاعه الزائد بسبب إغلاق التصدير يفعل مفتاح ضغط الطرد (-H5).',
  },
  ...Object.fromEntries(
    RUHR_LEFT_DOOR_LAMPS.map((l) => [
      l.id,
      {
        id: l.id,
        bayId: 'bay_ruhr_left' as SwitchgearBayId,
        nameAr: `لمبة ${l.label} (${l.labelAr})`,
        nameEn: `Ruhr Lamp ${l.label}`,
        kind: 'info' as const,
        descriptionAr: `مصباح إشارة على الباب الأيسر لبنل الروهر (${l.labelAr})${l.schematicRef ? ` · المرجع بالمخطط: ${l.schematicRef}` : ''}.`,
        effectAr: 'يعرض الحالة اللحظية لدائرة التغذية أو الحماية أو الإشارات الحرارية.',
      },
    ]),
  ),
  ...Object.fromEntries(
    RUHR_EMKO_CHANNELS.map((ch) => [
      `ruhr_emko_te${ch.index + 1}`,
      {
        id: `ruhr_emko_te${ch.index + 1}`,
        bayId: 'bay_ruhr_right' as SwitchgearBayId,
        nameAr: `متحكم الحرارة الرقمي ${ch.tag} — ${ch.titleAr}`,
        nameEn: `EMKO ${ch.tag} (${ch.titleEn})`,
        kind: 'info' as const,
        descriptionAr: `وحدة قراءة وحماية EMKO لـ ${ch.titleEn}. إنذار تحذيري (H) عند ${ch.highC}°C وفصل تلقائي (HH) عند ${ch.highHighC}°C.`,
        effectAr: 'يرسل إشارة تحذير صفراء وإنذار صوتي عند H، وإشارة فصل حمراء للكونتاكتور عند HH.',
      },
    ]),
  ),
};

export function getSwitchgearItemLiveStatus(
  itemId: string,
  sim: SimulationState,
): { statusTextAr: string; tone: 'active' | 'standby' | 'fault' | 'off' } {
  const sg = sim.switchgear;
  const faults = sg.faults;
  const busUp =
    sg.sourceSelector === 'utility'
      ? sim.powerOk && sg.utilityBreakerClosed && !faults?.utilityLoss
      : sim.generatorsRunning.a || sim.generatorsRunning.b;

  if (itemId === 'sg_utility_breaker') {
    if (sg.sourceSelector === 'utility' && faults?.utilityLoss) {
      return { statusTextAr: 'عطل انقطاع جهد الوطنية (Loss of Utility)', tone: 'fault' };
    }
    return sg.utilityBreakerClosed
      ? { statusTextAr: 'مغلق (موصل)', tone: 'active' }
      : { statusTextAr: 'مفتوح (مفصول)', tone: 'off' };
  }
  if (itemId === 'sg_source_selector') {
    return {
      statusTextAr: sg.sourceSelector === 'utility' ? 'الوضع الحالي: الوطنية' : 'الوضع الحالي: المولدات',
      tone: busUp ? 'active' : 'fault',
    };
  }
  if (itemId === 'sg_utility_voltmeter' || itemId === 'sg_utility_ammeters' || itemId === 'sg_utility_lamps') {
    if (sg.sourceSelector === 'utility' && faults?.utilityLoss) {
      return { statusTextAr: 'انقطاع خط الوطنية (0V Fault)', tone: 'fault' };
    }
    return busUp
      ? { statusTextAr: `تغذية نشطة · ${Math.round(sg.ro.voltageV)}V`, tone: 'active' }
      : { statusTextAr: 'لا توجد تغذية (0V)', tone: 'fault' };
  }
  if (itemId === 'sg_ext_lighting') {
    if (faults?.extLightingTrip) {
      return { statusTextAr: 'عطل / تريب قاطع الإنارة الخارجية (TRIP)', tone: 'fault' };
    }
    return sg.extLightingOn && busUp
      ? { statusTextAr: 'الإنارة الخارجية: تعمل (ON)', tone: 'active' }
      : sg.extLightingOn
        ? { statusTextAr: 'مفعل بانتظار التغذية العمومية', tone: 'standby' }
        : { statusTextAr: 'الإنارة الخارجية: مطفأة (OFF)', tone: 'off' };
  }
  if (itemId === 'sg_comp_ab_selector') {
    return {
      statusTextAr: sg.compSelector === 'a' ? 'الوضع النشط: الضاغطة A' : 'الوضع النشط: الضاغطة B',
      tone: busUp ? 'active' : 'off',
    };
  }
  if (itemId.startsWith('sg_comp_a')) {
    if (faults?.compAFault) {
      return { statusTextAr: 'عطل حراري / فصل الضاغطة A (FAULT)', tone: 'fault' };
    }
    const on = busUp && sg.compARunCmd && (sg.compSelector === 'a' || !sg.compBRunCmd);
    return on
      ? { statusTextAr: 'الضاغطة A: تعمل (RUN)', tone: 'active' }
      : { statusTextAr: 'الضاغطة A: متوقفة (STOP)', tone: 'off' };
  }
  if (itemId.startsWith('sg_comp_b')) {
    if (faults?.compBFault) {
      return { statusTextAr: 'عطل حراري / فصل الضاغطة B (FAULT)', tone: 'fault' };
    }
    const on = busUp && sg.compBRunCmd && (sg.compSelector === 'b' || !sg.compARunCmd);
    return on
      ? { statusTextAr: 'الضاغطة B: تعمل (RUN)', tone: 'active' }
      : { statusTextAr: 'الضاغطة B: متوقفة (STOP)', tone: 'off' };
  }
  if (itemId.startsWith('sg_feeder_')) {
    const key = itemId.replace('sg_feeder_', '') as keyof typeof sg.feeders;
    const tripped = Boolean(faults?.feederFaults?.[key]);
    if (tripped) {
      return { statusTextAr: 'تريب / عطل قاطع المغذي (TRIP)', tone: 'fault' };
    }
    const closed = sg.feeders[key] ?? true;
    return busUp && closed
      ? { statusTextAr: 'القاطع موصّل (ON)', tone: 'active' }
      : !closed
        ? { statusTextAr: 'القاطع مفصول (OFF)', tone: 'off' }
        : { statusTextAr: 'بانتظار التغذية العمومية', tone: 'standby' };
  }
  if (itemId === 'ro_btn_emergency') {
    return sg.ro.emergencyLatched
      ? { statusTextAr: 'مضغوط ومقفل (اضغط للتحرير)', tone: 'fault' }
      : { statusTextAr: 'محرر (جاهز)', tone: 'active' };
  }
  if (itemId === 'ro_lamp_fault' || itemId === 'ro_ld3') {
    return sg.ro.faultActive || sg.ro.emergencyLatched
      ? {
          statusTextAr: sg.ro.faultActive ? 'عطل نشط (FAULT)!' : 'مقفول بالطوارئ (EMERGENCY)',
          tone: 'fault',
        }
      : { statusTextAr: 'لا يوجد عطل', tone: 'off' };
  }
  if (itemId === 'ro_lamp_power' || itemId === 'ro_ld1' || itemId === 'ro_digital_voltmeter') {
    return sg.ro.powerOn
      ? { statusTextAr: `تغذية متوفرة · ${sg.ro.voltageV.toFixed(0)}V`, tone: 'active' }
      : { statusTextAr: 'POWER منطفئ (0V)', tone: 'off' };
  }
  if (
    itemId === 'ro_lamp_run' ||
    itemId === 'ro_ld2' ||
    itemId === 'ro_digital_ammeters' ||
    itemId === 'ro_btn_on' ||
    itemId === 'ro_btn_off'
  ) {
    if (sg.ro.running) {
      return {
        statusTextAr: `تعمل (RUN) · تيار ${sg.ro.currentA.map((v) => v.toFixed(1)).join(' / ')} A`,
        tone: 'active',
      };
    }
    if (sg.ro.emergencyLatched) return { statusTextAr: 'متوقفة بسبب زر EMERGENCY', tone: 'fault' };
    if (sg.ro.faultActive) return { statusTextAr: 'متوقفة بسبب عطل FAULT', tone: 'fault' };
    return { statusTextAr: 'متوقفة (اضغط ON للتشغيل)', tone: 'standby' };
  }

  if (itemId.startsWith('ruhr_')) {
    const derived = evaluateRuhrPanel(sg.ruhr, sim.simTimeSec, isRuhrBaySupplied(sim));
    if (itemId === 'ruhr_green_selector') {
      return sg.ruhr.greenSelectorOn
        ? { statusTextAr: 'ON — تغذية 24VDC مفعلة', tone: derived.power220V ? 'active' : 'standby' }
        : { statusTextAr: 'OFF — دائرة 24VDC مفصولة', tone: 'off' };
    }
    if (itemId === 'ruhr_mode_selector') {
      const m = sg.ruhr.modeSelector;
      return {
        statusTextAr: m === '2' ? 'الوضع 2: Remote (بوش I فعّال)' : m === '0' ? 'الوضع 0: Off (محايد)' : 'الوضع 1: Local',
        tone: m === '2' ? 'active' : 'standby',
      };
    }
    if (itemId === 'ruhr_btn_start' || itemId === 'ruhr_btn_stop') {
      if (derived.running) {
        return {
          statusTextAr: `المضخة تعمل · ${Math.round(sg.ruhr.currentA[0])} A · طرد ${sg.ruhr.dischargePressureBar.toFixed(1)} bar`,
          tone: 'active',
        };
      }
      if (derived.anyTripCondition) return { statusTextAr: 'مفصول بالحماية — عالج العطل ثم اضغط Reset', tone: 'fault' };
      if (!derived.power24V) return { statusTextAr: 'بانتظار تغذية الروهر + السلكتر الأخضر', tone: 'off' };
      if (!derived.ready) return { statusTextAr: 'اضغط Reset لتصفير الحماية قبل التشغيل', tone: 'standby' };
      if (sg.ruhr.modeSelector !== '2') return { statusTextAr: 'حوّل المفتاح الأسود إلى وضع 2 (Remote)', tone: 'standby' };
      return { statusTextAr: 'جاهزة (Ready) — اضغط I للتشغيل', tone: 'standby' };
    }
    if (itemId === 'ruhr_btn_reset') {
      return derived.ready
        ? { statusTextAr: 'Ready فعّال (-K4/-K5 ملقط)', tone: 'active' }
        : derived.anyTripCondition
          ? { statusTextAr: 'يوجد عطل يمنع Reset!', tone: 'fault' }
          : { statusTextAr: 'اضغط Reset لتجهيز المضخة', tone: 'standby' };
    }
    if (itemId === 'ruhr_btn_silent') {
      return derived.buzzerSounding
        ? { statusTextAr: 'البزر يدق الآن — اضغط Silent لكتمه', tone: 'fault' }
        : sg.ruhr.buzzerSilenced
          ? { statusTextAr: 'البزر مكتوم (Silent)', tone: 'active' }
          : { statusTextAr: 'البزر صامت', tone: 'off' };
    }
    if (itemId === 'ruhr_btn_ltest') {
      return derived.lampTestActive
        ? { statusTextAr: 'جاري اختبار جميع اللمبات!', tone: 'active' }
        : { statusTextAr: 'اضغط لفحص جميع لمبات البنل', tone: 'standby' };
    }
    if (itemId === 'ruhr_suc_pressure') {
      return {
        statusTextAr: `${sg.ruhr.suctionPressureBar.toFixed(2)} bar${derived.suctionPsTripped ? ' (فصل سحب!)' : ''}`,
        tone: derived.suctionPsTripped ? 'fault' : derived.power24V ? 'active' : 'off',
      };
    }
    if (itemId === 'ruhr_dis_pressure') {
      return {
        statusTextAr: `${sg.ruhr.dischargePressureBar.toFixed(2)} bar${derived.dischargePsTripped ? ' (فصل طرد!)' : ''}`,
        tone: derived.dischargePsTripped ? 'fault' : derived.power24V ? 'active' : 'off',
      };
    }
    if (itemId.startsWith('ruhr_emko_te')) {
      const idx = Math.max(0, Math.min(6, Number(itemId.replace('ruhr_emko_te', '')) - 1));
      const val = sg.ruhr.emkoTempOverrides[idx] ?? sg.ruhr.emkoTemps[idx] ?? 36;
      const trip = derived.teHighHighTrips[idx];
      const warn = derived.teHighWarnings[idx];
      return {
        statusTextAr: `${val.toFixed(1)}°C ${trip ? '· فصل HH!' : warn ? '· تحذير H' : '· طبيعي'}`,
        tone: trip ? 'fault' : warn ? 'standby' : derived.power24V ? 'active' : 'off',
      };
    }
    if (itemId in derived.lampStates) {
      const lit = derived.lampStates[itemId];
      const isFaultLamp =
        itemId.includes('fault') || itemId.includes('_ps') || itemId.includes('_es') || itemId.includes('_hh');
      return {
        statusTextAr: lit ? 'مضيئة (ON)' : 'مطفأة (OFF)',
        tone: lit ? (isFaultLamp ? 'fault' : 'active') : 'off',
      };
    }
  }

  return { statusTextAr: busUp ? 'في الخدمة' : 'بدون تغذية', tone: busUp ? 'active' : 'off' };
}
