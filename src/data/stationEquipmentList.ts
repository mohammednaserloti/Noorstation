export interface StationEquipmentOption {
  id: string;
  label: string;
  group: string;
  keywords?: string;
}

export const STATION_EQUIPMENT_GROUPS: string[] = [
  'عام',
  'العازلات والسكربر',
  'المانيفولد والآبار',
  'المضخات الترددية والمُعدة',
  'مضخات الخزانات (البوستر والمين)',
  'الخزانات',
  'منظومة الروهر',
  'الضاغطات وهواء الأجهزة',
  'المولدات والكهرباء',
  'السيطرة والقياس والفلير',
];

export const STATION_EQUIPMENT_OPTIONS: StationEquipmentOption[] = [
  // عام
  { id: '', label: 'عام / المحطة بالكامل', group: 'عام', keywords: 'general station all' },

  // العازلات والسكربر
  { id: 'sep_test', label: 'عازلة الاختبار (V-100 / Test Sep)', group: 'العازلات والسكربر', keywords: 'test separator v100 v-100 اختبار' },
  { id: 'sep_1', label: 'العازلة الأولى (S1 / Production Sep 1)', group: 'العازلات والسكربر', keywords: 's1 separator 1 انتاج' },
  { id: 'sep_2', label: 'العازلة الثانية (S2 / Production Sep 2)', group: 'العازلات والسكربر', keywords: 's2 separator 2 انتاج' },
  { id: 'sep_3', label: 'العازلة الثالثة (S3 / LP Separator)', group: 'العازلات والسكربر', keywords: 's3 separator 3 lp واطئ' },
  { id: 'scrubber', label: 'السكربر (V-201 / Gas Scrubber)', group: 'العازلات والسكربر', keywords: 'scrubber v201 v-201 غاز' },
  { id: 'water_seal', label: 'عازل الماء (Water Seal)', group: 'العازلات والسكربر', keywords: 'water seal ماء عازل فلير' },

  // المانيفولد والآبار
  { id: 'manifold_main', label: 'المانيفولد الرئيسي (Main Manifold)', group: 'المانيفولد والآبار', keywords: 'manifold main header مانيفولد هيدر' },
  { id: 'manifold_prod_s1', label: 'خط الإنتاج بالمانيفولد (S1 Header)', group: 'المانيفولد والآبار', keywords: 'production header s1 خط انتاج' },
  { id: 'manifold_test', label: 'خط الاختبار بالمانيفولد (Test Header)', group: 'المانيفولد والآبار', keywords: 'test header خط اختبار' },
  ...Array.from({ length: 18 }, (_, i) => ({
    id: `well_${i + 1}`,
    label: `بئر رقم ${i + 1} / صمام البئر (Well-${i + 1})`,
    group: 'المانيفولد والآبار',
    keywords: `well ${i + 1} بئر صمام`,
  })),

  // المضخات الترددية والمُعدة
  { id: 'pump_a', label: 'المضخة الترددية A (Reciprocating Pump A)', group: 'المضخات الترددية والمُعدة', keywords: 'pump a reciprocating ترددية' },
  { id: 'pump_b', label: 'المضخة الترددية B (Reciprocating Pump B)', group: 'المضخات الترددية والمُعدة', keywords: 'pump b reciprocating ترددية' },
  { id: 'pump_c', label: 'المضخة الترددية C (Reciprocating Pump C)', group: 'المضخات الترددية والمُعدة', keywords: 'pump c reciprocating ترددية' },
  { id: 'sump_pit', label: 'حفرة المُعدة / مضخة التكس ستيم (Sump Pit)', group: 'المضخات الترددية والمُعدة', keywords: 'sump pit تكس ستيم معدة حفرة' },
  { id: 'pump_gas_valves', label: 'صمامات غاز المضخات الترددية', group: 'المضخات الترددية والمُعدة', keywords: 'gas valve pump صمام غاز مضخات' },

  // مضخات الخزانات (البوستر والمين)
  { id: 'booster_p101a', label: 'مضخة البوستر P-101A (Booster Pump A)', group: 'مضخات الخزانات (البوستر والمين)', keywords: 'booster p101a p-101a بوستر' },
  { id: 'booster_p101b', label: 'مضخة البوستر P-101B (Booster Pump B)', group: 'مضخات الخزانات (البوستر والمين)', keywords: 'booster p101b p-101b بوستر' },
  { id: 'main_p102a', label: 'المضخة الرئيسية/المين P-102A (Main Pump A)', group: 'مضخات الخزانات (البوستر والمين)', keywords: 'main p102a p-102a مين رئيسية تصدير' },
  { id: 'main_p102b', label: 'المضخة الرئيسية/المين P-102B (Main Pump B)', group: 'مضخات الخزانات (البوستر والمين)', keywords: 'main p102b p-102b مين رئيسية تصدير' },
  { id: 'strainer_a', label: 'المصفاة / الفلتر A (Strainer A)', group: 'مضخات الخزانات (البوستر والمين)', keywords: 'strainer filter a مصفاة فلتر' },
  { id: 'strainer_b', label: 'المصفاة / الفلتر B (Strainer B)', group: 'مضخات الخزانات (البوستر والمين)', keywords: 'strainer filter b مصفاة فلتر' },
  ...Array.from({ length: 9 }, (_, i) => ({
    id: `mov_00${i + 1}`,
    label: `صمام كهربائي MOV-00${i + 1}`,
    group: 'مضخات الخزانات (البوستر والمين)',
    keywords: `mov 00${i + 1} mov-00${i + 1} صمام كهربائي خزانات`,
  })),

  // الخزانات
  { id: 'flow_tank_a', label: 'خزان الجريان A (Flow Tank A)', group: 'الخزانات', keywords: 'flow tank a خزان جريان' },
  { id: 'flow_tank_b', label: 'خزان الجريان B (Flow Tank B)', group: 'الخزانات', keywords: 'flow tank b خزان جريان' },

  // منظومة الروهر
  { id: 'ruhr_pump', label: 'مضخة الروهر (Ruhr Pump)', group: 'منظومة الروهر', keywords: 'ruhr pump روهر مضخة' },
  { id: 'ruhr_prod_valve', label: 'صمام الإنتاج الهوائي 4" (Ruhr Prod Valve)', group: 'منظومة الروهر', keywords: 'ruhr production valve صمام انتاج روهر هوائي' },
  { id: 'ruhr_recirc_valve', label: 'صمام التدوير الهوائي 4" (Ruhr Recirc Valve)', group: 'منظومة الروهر', keywords: 'ruhr recirc valve صمام تدوير روهر هوائي' },
  { id: 'ruhr_gas_air_valve', label: 'لوحة وصمامات تحكم الروهر', group: 'منظومة الروهر', keywords: 'ruhr panel gas air لوحة روهر' },

  // الضاغطات وهواء الأجهزة
  { id: 'air_comp_a', label: 'ضاغط الهواء الكهربائي A (Air Compressor A)', group: 'الضاغطات وهواء الأجهزة', keywords: 'compressor a ضاغط هواء كهربائي' },
  { id: 'air_comp_b', label: 'ضاغط الهواء الكهربائي B (Air Compressor B)', group: 'الضاغطات وهواء الأجهزة', keywords: 'compressor b ضاغط هواء كهربائي' },
  { id: 'air_comp_diesel', label: 'ضاغط الديزل الاحتياطي (Diesel Compressor)', group: 'الضاغطات وهواء الأجهزة', keywords: 'diesel compressor ديزل ضاغط احتياطي' },
  { id: 'air_receiver_tank', label: 'خزان هواء الأجهزة (Air Receiver Tank)', group: 'الضاغطات وهواء الأجهزة', keywords: 'air tank receiver خزان هواء' },
  { id: 'air_header_valve', label: 'هيدر هواء الأجهزة (Instrument Air Header)', group: 'الضاغطات وهواء الأجهزة', keywords: 'air header instrument هيدر هواء' },

  // المولدات والكهرباء
  { id: 'gen_a', label: 'المولدة الكهربائية A (Generator A)', group: 'المولدات والكهرباء', keywords: 'generator a مولدة' },
  { id: 'gen_b', label: 'المولدة الكهربائية B (Generator B)', group: 'المولدات والكهرباء', keywords: 'generator b مولدة' },
  { id: 'power_station', label: 'محطة الطاقة (Power Station)', group: 'المولدات والكهرباء', keywords: 'power station محطة طاقة' },
  { id: 'elec_building', label: 'بناية الكهرباء والمفاتيح (Switchgear)', group: 'المولدات والكهرباء', keywords: 'switchgear elec building كهرباء مفاتيح' },
  { id: 'ro_unit', label: 'منظومة التناضح العكسي (RO Unit)', group: 'المولدات والكهرباء', keywords: 'ro reverse osmosis تناضح ماء' },

  // السيطرة والقياس والفلير
  { id: 'plc_building', label: 'بناية الـ PLC / بناية الدقيقة', group: 'السيطرة والقياس والفلير', keywords: 'plc control building دقيقة سيطرة' },
  { id: 'ups_battery', label: 'بطارية ومنظومة الـ UPS', group: 'السيطرة والقياس والفلير', keywords: 'ups battery بطارية كهرباء مستمر' },
  { id: 'pd_metering_test', label: 'منظومة عدادات PD — خط الاختبار (Test)', group: 'السيطرة والقياس والفلير', keywords: 'pd meter test عدادات اختبار' },
  { id: 'pd_metering_export', label: 'منظومة عدادات PD — خط التصدير (Export)', group: 'السيطرة والقياس والفلير', keywords: 'pd meter export عدادات تصدير' },
  { id: 'high_flare', label: 'الفلير العالي (High Flare)', group: 'السيطرة والقياس والفلير', keywords: 'high flare فلير عالي شعلة' },
  { id: 'low_flare', label: 'الفلير الواطئ (Low Flare)', group: 'السيطرة والقياس والفلير', keywords: 'low flare فلير واطئ شعلة' },
  { id: 'muster_point', label: 'نقطة التجمع والسلامة (Muster Point)', group: 'السيطرة والقياس والفلير', keywords: 'muster safety hse سلامة تجمع' },
];

/** Maps report equipment IDs to exact 3D scene mesh/tag IDs in StationScene. */
export const SCENE_TARGET_ALIASES: Record<string, string> = {
  sep_test: 'sep_test',
  sep_1: 'sep_1',
  sep_2: 'sep_2',
  sep_3: 'sep_3',
  scrubber: 'scrubber',
  water_seal: 'water_seal_drum',
  manifold_main: 'manifold',
  manifold_prod_s1: 'manifold',
  manifold_test: 'manifold',
  pump_a: 'pump_a',
  pump_b: 'pump_b',
  pump_c: 'pump_c',
  sump_pit: 'pumps_sump',
  pump_gas_valves: 'pumps_shed',
  booster_p101a: 'tank_pumps',
  booster_p101b: 'tank_pumps',
  main_p102a: 'tank_pumps',
  main_p102b: 'tank_pumps',
  strainer_a: 'tank_pumps',
  strainer_b: 'tank_pumps',
  flow_tank_a: 'flow_tank_a',
  flow_tank_b: 'flow_tank_b',
  ruhr_pump: 'ruhr_gas_air_valve',
  ruhr_prod_valve: 'ruhr_gas_air_valve',
  ruhr_recirc_valve: 'ruhr_gas_air_valve',
  ruhr_gas_air_valve: 'ruhr_gas_air_valve',
  air_comp_a: 'electrical_air',
  air_comp_b: 'electrical_air',
  air_comp_diesel: 'electrical_air',
  air_receiver_tank: 'electrical_air',
  air_header_valve: 'electrical_air',
  gen_a: 'gen_a',
  gen_b: 'gen_b',
  power_station: 'power_station',
  elec_building: 'elec_building',
  ro_unit: 'power_station',
  plc_building: 'plc_building',
  ups_battery: 'plc_building',
  pd_metering_test: 'sep_test',
  pd_metering_export: 'tank_pumps',
  high_flare: 'high_flare_in',
  low_flare: 'low_flare_in',
  muster_point: 'electrical_air',
};

export function resolveEquipmentSceneTargetId(equipmentId: string): string | null {
  if (!equipmentId) return null;
  if (SCENE_TARGET_ALIASES[equipmentId]) return SCENE_TARGET_ALIASES[equipmentId];
  if (equipmentId.startsWith('well_')) return 'manifold';
  if (equipmentId.startsWith('mov_')) return 'tank_pumps';
  return null;
}

/** IDs that exist as jumpable 3D targets in StationScene (direct or mapped). */
export const JUMPABLE_EQUIPMENT_IDS = new Set<string>([
  ...Object.keys(SCENE_TARGET_ALIASES),
  ...Array.from({ length: 18 }, (_, i) => `well_${i + 1}`),
  ...Array.from({ length: 9 }, (_, i) => `mov_00${i + 1}`),
]);

export const SUB_LOCATION_CHIPS: string[] = [
  'صمام دخول',
  'صمام خروج',
  'ميكانيكال سيل',
  'بيرنگ',
  'مسيطر مستوى',
  'كيج زجاجي',
  'تسرب غاز',
  'تسرب نفط',
  'قاطع كهرباء',
  'حساس ضغط',
  'حساس حرارة',
  'صوت / اهتزاز',
];

export const LESSON_UNIT_OPTIONS: Array<{ value: string; label: string; group: string }> = [
  { value: 'العازلات', label: 'العازلات (Test / S1 / S2 / S3)', group: 'الوحدات' },
  { value: 'السكربر وعازل الماء', label: 'السكربر وعازل الماء', group: 'الوحدات' },
  { value: 'المانيفولد والآبار', label: 'المانيفولد والآبار', group: 'الوحدات' },
  { value: 'المضخات الترددية والمُعدة', label: 'المضخات الترددية والمُعدة', group: 'الوحدات' },
  { value: 'مضخات البوستر والمين', label: 'مضخات الخزانات (البوستر والمين)', group: 'الوحدات' },
  { value: 'خزانات الجريان', label: 'خزانات الجريان (A / B)', group: 'الوحدات' },
  { value: 'منظومة الروهر', label: 'منظومة الروهر', group: 'الوحدات' },
  { value: 'الضاغطات وهواء الأجهزة', label: 'الضاغطات وهواء الأجهزة', group: 'الوحدات' },
  { value: 'المولدات والكهرباء', label: 'المولدات ومحطة الطاقة والـ Switchgear', group: 'الوحدات' },
  { value: 'منظومة RO', label: 'منظومة التناضح العكسي (RO)', group: 'الوحدات' },
  { value: 'الـ PLC والقياس', label: 'الـ PLC والـ UPS وعدّادات PD', group: 'الوحدات' },
  { value: 'الفلير والسلامة', label: 'الفلير العالي / الواطئ والسلامة', group: 'الوحدات' },
];

export function findEquipmentOption(id: string): StationEquipmentOption | undefined {
  return STATION_EQUIPMENT_OPTIONS.find((opt) => opt.id === id);
}
