import type { ChallengeDifficulty } from '../firebase';
import { SimulationState } from '../scene/types';
import {
  createInitialSimulationState,
  injectFaultScenario,
  operatePlcControl,
} from '../simulation/stationSimulation';

export type ChallengeMode = 'quiz' | 'fault_hunt';

export const QUIZ_ROUND_LENGTH = 10;

export const DIFFICULTY_META: Record<
  ChallengeDifficulty,
  {
    labelAr: string;
    descAr: string;
    scoreMultiplier: number;
    timeLimitSec: number;
    hintPenalty: number;
  }
> = {
  beginner: {
    labelAr: 'مبتدئ',
    descAr: 'أساسيات التشغيل والتشخيص السريع مع تلميحات واضحة',
    scoreMultiplier: 1.0,
    timeLimitSec: 45,
    hintPenalty: 25,
  },
  intermediate: {
    labelAr: 'متوسط',
    descAr: 'حدود الحماية والتشابكات (Interlocks) ومسارات الصمامات',
    scoreMultiplier: 1.35,
    timeLimitSec: 35,
    hintPenalty: 40,
  },
  expert: {
    labelAr: 'خبير',
    descAr: 'أعطال دقيقة وقيم PLC و UPS وحماية المضخات تحت ضغط الوقت',
    scoreMultiplier: 1.75,
    timeLimitSec: 25,
    hintPenalty: 55,
  },
};

export interface ChallengeQuestion {
  id: string;
  difficulty: ChallengeDifficulty;
  categoryAr: string;
  questionAr: string;
  optionsAr: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanationAr: string;
}

export const CHALLENGE_QUESTIONS: ChallengeQuestion[] = [
  // ==================== BEGINNER (10 questions) ====================
  {
    id: 'beg_1',
    difficulty: 'beginner',
    categoryAr: 'العازلات',
    questionAr: 'ما هو ضغط التشغيل الطبيعي للعازلة الأولى (S1) وعازلة الاختبار (Test) في المحطة؟',
    optionsAr: ['2 kg/cm²', '5 kg/cm²', '10 kg/cm²', '18 kg/cm²'],
    correctIndex: 2,
    explanationAr: 'العازلة الأولى S1 وعازلة الاختبار تعملان بضغط 10 kg/cm²، بينما تعمل العازلة الثانية S2 بضغط 5 kg/cm² والعازلة الثالثة S3 بضغط صفري تقريباً.',
  },
  {
    id: 'beg_2',
    difficulty: 'beginner',
    categoryAr: 'مبين المستوى',
    questionAr: 'ماذا يحدث إذا فتحت صمام درين مبين المستوى (Gauge Glass) قبل غلق الصمامين العلوي والسفلي؟',
    optionsAr: [
      'يستقر مستوى العازلة تلقائياً',
      'يتسرب النفط للخارج ويصدر تحذير تفريغ',
      'تتحول العازلة لوضع الاختبار',
      'ينغلق صمام الأمان PSV',
    ],
    correctIndex: 1,
    explanationAr: 'يجب عزل مبين المستوى بإغلاق الصمامين العلوي والسفلي قبل فتح الدرين لتفادي خروج النفط تحت الضغط وتفريغ العازلة.',
  },
  {
    id: 'beg_3',
    difficulty: 'beginner',
    categoryAr: 'الـ UPS والبطاريات',
    questionAr: 'في منظومة UPS الخاصة بـ PLC الدقيقة، أي وضع يُستخدم للصيانة فقط؟',
    optionsAr: ['Online', 'Battery', 'ByPass', 'Standby'],
    correctIndex: 2,
    explanationAr: 'وضع ByPass مخصّص للصيانة فقط، حيث يوجّه مصدر الكهرباء مباشرة إلى اللوحة متجاوزاً دائرة الشحن والبطاريات.',
  },
  {
    id: 'beg_4',
    difficulty: 'beginner',
    categoryAr: 'الـ UPS والبطاريات',
    questionAr: 'عند انقطاع مصدر الكهرباء عن منظومة UPS، كيف تتصرف المنظومة؟',
    optionsAr: [
      'تتحول تلقائياً إلى وضع Battery',
      'تنطفئ فوراً وتفصل PLC',
      'تتحول تلقائياً إلى ByPass',
      'تنتظر ضغطة يدوية من المشغل',
    ],
    correctIndex: 0,
    explanationAr: 'في حال انقطاع المصدر الكهربائي يتحول الـ UPS تلقائياً إلى حالة Battery للحفاظ على تغذية لوحة الـ PLC دون انقطاع.',
  },
  {
    id: 'beg_5',
    difficulty: 'beginner',
    categoryAr: 'الأعطال والفلير',
    questionAr: 'ماذا يعني خروج دخان أسود كثيف من الفلير العالي (High Flare)؟',
    optionsAr: [
      'انقطاع الكهرباء عن الإنارة',
      'هروب نفط مع الغاز (Carry Over) من إحدى العازلات',
      'انتهاء معايرة المبين',
      'تشغيل ضاغطة الهواء الاحتياطية',
    ],
    correctIndex: 1,
    explanationAr: 'الدخان الأسود يدل على احتراق سوائل نفطية هربت مع خط الغاز نتيجة ارتفاع مستوى العازلة فوق الحد الطبيعي (Carry Over).',
  },
  {
    id: 'beg_6',
    difficulty: 'beginner',
    categoryAr: 'الـ Power Station',
    questionAr: 'ما هو الترتيب الصحيح لتشغيل قواطع مغذي الـ PLC في بنل الـ Power Station؟',
    optionsAr: [
      '63A ثم 160A ثم POWER STATION',
      'POWER STATION ثم 63A ثم 160A',
      '160A (أولاً) ثم POWER STATION (ثانياً) ثم 63A (ثالثاً)',
      '63A أولاً دائماً قبل الجميع',
    ],
    correctIndex: 2,
    explanationAr: 'وفق اللوحة المعتمدة داخل جملون Power Station: أولاً مغذي السيطرة الرئيسي 160A، ثانياً POWER STATION، وثالثاً قاطع 63A المتجه بـ 220V إلى PLC الدقيقة.',
  },
  {
    id: 'beg_7',
    difficulty: 'beginner',
    categoryAr: 'السلامة',
    questionAr: 'أين يجب الإخلاء عند حدوث تسرّب غاز H₂S السام قرب المضخات الترددية؟',
    optionsAr: [
      'داخل بناية الكهرباء مباشرة',
      'باتجاه الريح نحو نقطة التجمع',
      'أعلى خزانات الجريان',
      'خلف جدار العازلات مباشرة',
    ],
    correctIndex: 1,
    explanationAr: 'عند تسرب H₂S يُخلى الموقع باتجاه الريح نحو نقطة التجمع (Muster Point) مع عزل صمام سحب المضخة وغاز التشغيل عند الأمان.',
  },
  {
    id: 'beg_8',
    difficulty: 'beginner',
    categoryAr: 'العازلات',
    questionAr: 'ما هو المستوى المرجعي (Setpoint) الطبيعي لمعظم العازلات (Test, S1, S2) على تدريج 0–60؟',
    optionsAr: ['10 / 60', '20 / 60', '35 / 60', '55 / 60'],
    correctIndex: 2,
    explanationAr: 'الـ Setpoint الافتراضي لمستوى عازلات Test و S1 و S2 هو 35 على مقياس 0–60، بينما للعازلة الثالثة S3 هو 15.',
  },
  {
    id: 'beg_9',
    difficulty: 'beginner',
    categoryAr: 'الـ UPS والبطاريات',
    questionAr: 'ما هي أول خطوة لإطفاء منظومة الـ UPS بشكل صحيح وآمن؟',
    optionsAr: [
      'سحب كابل البطارية مباشرة',
      'إطفاء المصدر أولاً ثم الضغط مطوّلاً على زر Power لبضعة ثوانٍ',
      'تحويلها إلى Online ثم فصل القاطع الخلفي',
      'فصل قاطع التبريد VFD B فقط',
    ],
    correctIndex: 1,
    explanationAr: 'الإطفاء الصحيح يكون بإطفاء المصدر الكهربائي أولاً، ثم الضغط المستمر على زر Power لبضعة ثوانٍ حتى تتوقف الـ UPS بالكامل.',
  },
  {
    id: 'beg_10',
    difficulty: 'beginner',
    categoryAr: 'مضخات الخزانات',
    questionAr: 'ما الفرق الأساسي بين مضختي البوستر (P-101) والمضختين الرئيسيتين (P-102)؟',
    optionsAr: [
      'P-101 هي الرئيسية بقدرة 615 kW و P-102 بوستر',
      'P-101 مضخة بوستر بقدرة 132 kW و P-102 مضخة رئيسية بقدرة 615 kW',
      'كلتاهما تعملان على 220V من الـ UPS',
      'كلتاهما مضختان يدويتان للتصفية فقط',
    ],
    correctIndex: 1,
    explanationAr: 'مضخات البوستر 00-P-101A/B بقدرة 132 kW (400V) تغذي سحب المضخات الرئيسية 00-P-102A/B بقدرة 615 kW.',
  },

  // ==================== INTERMEDIATE (10 questions) ====================
  {
    id: 'int_1',
    difficulty: 'intermediate',
    categoryAr: 'التشابكات (Interlocks)',
    questionAr: 'قبل تشغيل مضخة البوستر P-101A من شاشة PLC، ما هما صماما MOV اللذان يجب فتحهما بالكامل؟',
    optionsAr: ['MOV-003 و MOV-004', 'MOV-001 و MOV-002', 'MOV-006 و MOV-007', 'MOV-008 و MOV-009'],
    correctIndex: 1,
    explanationAr: 'إنترلوك التشغيل يمنع تشغيل البوستر P-101A إلا إذا كان صماما MOV-001 و MOV-002 مفتوحين بالكامل (مع مستوى خزانات أعلى من 10%).',
  },
  {
    id: 'int_2',
    difficulty: 'intermediate',
    categoryAr: 'التشابكات (Interlocks)',
    questionAr: 'ما الشرط المسبق لتشغيل إحدى المضخات الرئيسية P-102A أو P-102B؟',
    optionsAr: [
      'فتح صمام التدوير MOV-005 فقط',
      'تشغيل مضخة بوستر (P-101A أو P-101B) وفتح صمامَي MOV الخاصين بها',
      'تحويل وضع UPS إلى ByPass',
      'إغلاق جميع صمامات السحب أولاً',
    ],
    correctIndex: 1,
    explanationAr: 'يتطلب تشغيل P-102A وجود بوستر عامل مع فتح MOV-006 و MOV-007، وللمضخة P-102B فتح MOV-008 و MOV-009.',
  },
  {
    id: 'int_3',
    difficulty: 'intermediate',
    categoryAr: 'الأعطال والعمليات',
    questionAr: 'ما سبب ظاهرة هروب الغاز نحو S2 (Gas Blow-by) في العازلة الأولى؟',
    optionsAr: [
      'انغلاق صمام خط الغاز بالكامل',
      'بقاء صمام المسار الجانبي (Bypass) لنفط S1 مفتوحاً مما فرّغ السائل',
      'ارتفاع مستوى خزان الهواء',
      'فصل الإنارة الخارجية',
    ],
    correctIndex: 1,
    explanationAr: 'فتح الـ Bypass على خط نفط S1 يفرّغ السائل بسرعة فتنزل العازلة دون مستوى السد المائي ويهرب الغاز مباشرة إلى العازلة الثانية S2.',
  },
  {
    id: 'int_4',
    difficulty: 'intermediate',
    categoryAr: 'صمامات السيطرة',
    questionAr: 'ما هو نطاق الإشارة الهوائية القياسي لصمامات السيطرة والمسطرات في المحطة؟',
    optionsAr: ['0–5 psi', '3–15 psi', '20–40 psi', '1–10 bar'],
    correctIndex: 1,
    explanationAr: 'إشارة السيطرة الهوائية (Pneumatic Signal) بين المسيطرات وصمامات السيطرة والموضّعات (Positioner) تعمل في النطاق القياسي 3–15 psi.',
  },
  {
    id: 'int_5',
    difficulty: 'intermediate',
    categoryAr: 'مضخة الروهر',
    questionAr: 'ماذا يحدث عند تحويل صمام الهواء الأصفر المزدوج بجانب العازلة S3 من «مسار الغازيات» إلى «الروهر»؟',
    optionsAr: [
      'يتضاعف ضغط العازلة الأولى فوراً',
      'تنقطع إشارة الهواء (3–15 psi) عن صمام غاز المضخات الترددية فيُغلق تلقائياً',
      'تُفصل تغذية برج الاتصالات',
      'يتحول UPS إلى وضع Off',
    ],
    correctIndex: 1,
    explanationAr: 'تحويل صمام الهواء إلى مسار الروهر يقطع الهواء عن صمام غاز المضخات الترددية (ATO / Fail-Closed) فيُغلق وتُعزل المضخات الترددية.',
  },
  {
    id: 'int_6',
    difficulty: 'intermediate',
    categoryAr: 'مضخات الخزانات',
    questionAr: 'ما هو حد الإنذار (ALM) وحد الفصل (TRIP) لاهتزاز البيرنك في مضخات البروجيتي (P-101 / P-102)؟',
    optionsAr: [
      'ALM 2.0 / TRIP 4.0 mm/s',
      'ALM 4.5 / TRIP 7.0 mm/s RMS',
      'ALM 6.5 / TRIP 12.0 mm/s',
      'ALM 8.0 / TRIP 15.0 mm/s',
    ],
    correctIndex: 1,
    explanationAr: 'حدود الاهتزاز المعتمدة على مجسات VE/VT هي: إنذار (ALM) عند 4.5 mm/s RMS وفصل (TRIP) عند 7.0 mm/s RMS من مدى أقصى 12.7 mm/s.',
  },
  {
    id: 'int_7',
    difficulty: 'intermediate',
    categoryAr: 'صمامات الأمان',
    questionAr: 'عند أي ضغط تقريباً يفتح صمام الأمان PSV في العازلة الأولى S1؟',
    optionsAr: ['6 kg/cm²', '10 kg/cm²', '12 kg/cm²', '25 kg/cm²'],
    correctIndex: 2,
    explanationAr: 'ضغط تشغيل S1 هو 10 kg/cm²، وعند ارتفاع الضغط فوق 12 kg/cm² يفتح صمام الأمان PSV لحماية الوعاء وتنفيس الغاز إلى الفلير العالي.',
  },
  {
    id: 'int_8',
    difficulty: 'intermediate',
    categoryAr: 'الـ UPS والبطاريات',
    questionAr: 'عند تشغيل الـ UPS لأول مرة بعد رفع مصدر Power Station والمفتاح الخلفي، على أي وضع تبدأ مباشرة؟',
    optionsAr: ['Online مباشرة', 'ByPass ثم نضغط مرة ثانية للتحويل إلى Online', 'Battery فقط', 'Fault حتى يُصفَّر'],
    correctIndex: 1,
    explanationAr: 'تعمل الـ UPS مباشرة في وضع ByPass عند التشغيل الأولي، ثم نضغط مرة ثانية لتحويلها إلى Online لتغذية اللوحة وشحن البطاريات معاً.',
  },
  {
    id: 'int_9',
    difficulty: 'intermediate',
    categoryAr: 'مضخة الروهر',
    questionAr: 'بعد معالجة إشارة حماية أو تريب في لوحة مضخة الروهر، ما الإجراء الصحيح قبل إعادة التشغيل؟',
    optionsAr: [
      'إعادة رفع قاطع الوطنية فقط',
      'الضغط على Silent لكتم البزر ثم Reset لتضيء لمبة Ready',
      'فتح صمام درين مبين المستوى',
      'تحويل السلكتر من 1 إلى 2 مرتين بسرعة',
    ],
    correctIndex: 1,
    explanationAr: 'بعد زوال سبب الفصل، تُكتم الصافرة بزر Silent ثم يُضغط Reset لتصفير الحماية وإضاءة مؤشر Ready.',
  },
  {
    id: 'int_10',
    difficulty: 'intermediate',
    categoryAr: 'الـ PLC',
    questionAr: 'ما الذي يدل عليه ارتفاع فرق الضغط PDT-001A فوق 1.5 bar في شاشة PLC؟',
    optionsAr: [
      'انقطاع التغذية عن بناية المطعم',
      'انسداد المصفاة Strainer A مما يقيّد سحب البوستر P-101A',
      'فتح صمام التدوير MOV-005 بالكامل',
      'اكتمال شحن بطاريات UPS',
    ],
    correctIndex: 1,
    explanationAr: 'ارتفاع PDT-001A فوق 1.5 bar يشير لانسداد المصفاة A، ويُعالج بالتحويل للمسار البديل Train B ثم عزل وتنظيف المصفاة A.',
  },

  // ==================== EXPERT (10 questions) ====================
  {
    id: 'exp_1',
    difficulty: 'expert',
    categoryAr: 'حماية البوستر P-101',
    questionAr: 'ما هما حدا الإنذار والفصل الرسميان لحرارة ملفات محرك مضخة البوستر P-101 (132 kW)؟',
    optionsAr: [
      'ALM 110°C / TRIP 125°C',
      'ALM 130°C / TRIP 145°C',
      'ALM 145°C / TRIP 155°C',
      'ALM 160°C / TRIP 175°C',
    ],
    correctIndex: 2,
    explanationAr: 'حرارة ملفات محرك البوستر P-101 (W1..W3) تضبط على إنذار 145°C وفصل 155°C (ABB TTH200 E1)، بينما المضخة الرئيسية P-102 تضبط على 130°C / 145°C.',
  },
  {
    id: 'exp_2',
    difficulty: 'expert',
    categoryAr: 'حماية المضخة الرئيسية P-102',
    questionAr: 'ما هي حدود حرارة ملفات محرك المضخة الرئيسية 00-P-102 (615 kW VSD)؟',
    optionsAr: [
      'ALM 105°C / TRIP 115°C',
      'ALM 130°C / TRIP 145°C',
      'ALM 145°C / TRIP 155°C',
      'ALM 80°C / TRIP 85°C',
    ],
    correctIndex: 1,
    explanationAr: 'ملفات المحرك الرئيسي P-102 (6 قنوات W1..W6) تضبط على ALM 130°C و TRIP 145°C، أما 105°C / 115°C فهي حدود حرارة بيرنك المحرك (TT-MF/MR-TE).',
  },
  {
    id: 'exp_3',
    difficulty: 'expert',
    categoryAr: 'حماية البيرنك',
    questionAr: 'ما هو حد الإنذار والفصل لحرارة بيرنك المضخة نفسها (TT-xxx-PO / PS) في P-101 و P-102؟',
    optionsAr: [
      'ALM 60°C / TRIP 70°C',
      'ALM 80°C / TRIP 85°C',
      'ALM 105°C / TRIP 115°C',
      'ALM 130°C / TRIP 145°C',
    ],
    correctIndex: 1,
    explanationAr: 'درجة حرارة بيرنك المضخة (DE و NDE) في كل من البوستر والرئيسية لها حد إنذار 80°C وحد فصل 85°C.',
  },
  {
    id: 'exp_4',
    difficulty: 'expert',
    categoryAr: 'الـ PLC والصمامات',
    questionAr: 'ما وظيفة صمام MOV-005 في منظومة مضخات الخزانات؟',
    optionsAr: [
      'سحب البوستر P-101A فقط',
      'صمام خط التدوير (Recirculation) بين الطرد والخزانات',
      'تفريغ العازلة الثالثة S3',
      'عزل المصفاة B عن خط التصدير',
    ],
    correctIndex: 1,
    explanationAr: 'صمام MOV-005 هو صمام خط التدوير (Recirculation)، وعند حدوث Mismatch أو Fault فيه يظهر تعارض بين الأمر والموقع الفعلي في شاشة PLC.',
  },
  {
    id: 'exp_5',
    difficulty: 'expert',
    categoryAr: 'الـ PLC والإنذارات',
    questionAr: 'ماذا يمثّل الإنذار I_102B2_BRN_ALM على المضخة الرئيسية P-102B؟',
    optionsAr: [
      'ارتفاع حرارة الكيسنغ TI-03',
      'احتراق/انقطاع إشارة تيار المحرك الفعلية (Actual Current Burn Out)',
      'توقف مروحة تبريد VFD B',
      'فتح صمام الأمان PSV في S2',
    ],
    correctIndex: 1,
    explanationAr: 'إشارة I_102B2_BRN_ALM تشير لعطل حلقة قياس التيار الفعلي (Actual Current Burn Out) في لوحة SWB-01، وتؤدي لفصل P-102B لحمايتها.',
  },
  {
    id: 'exp_6',
    difficulty: 'expert',
    categoryAr: 'تغذية المضخات',
    questionAr: 'ما جهد وتغذية المضخات الرئيسية 00-P-102A/B مقارنةً بالبوستر 00-P-101A/B؟',
    optionsAr: [
      'الرئيسية 400V من PMCC-01، والبوستر 11kV',
      'الرئيسية 11/4.16 kV VSD من SWB-01، والبوستر 400V من PMCC-01 / TR-01',
      'كلتاهما 220V AC من UPS الدقيقة',
      'كلتاهما 380V من مولدة الديزل فقط',
    ],
    correctIndex: 1,
    explanationAr: 'تُغذى البوستر P-101 بـ 400V من PMCC-01/TR-01، أما الرئيسية P-102 فتعمل بنظام سرعة متغيرة VSD بجهد 11/4.16 kV من SWB-01.',
  },
  {
    id: 'exp_7',
    difficulty: 'expert',
    categoryAr: 'التشغيل الهوائي',
    questionAr: 'إذا فُقد هواء السيطرة كلياً (0 psi)، ماذا يكون وضع صمام غاز المضخات الترددية وصمام نفط العازلة؟',
    optionsAr: [
      'كلاهما يفتح بالكامل (Fail-Open)',
      'الصمامات من نوع ATO (Air To Open) تُغلق تلقائياً عند انقطاع الهواء',
      'تبقى ثابتة بدون أي تغيير',
      'تتحول للتحكم عبر PLC مباشرة',
    ],
    correctIndex: 1,
    explanationAr: 'صمامات ATO (Air-to-Open) تحتاج هواء سيطرة لتبقى مفتوحة، لذا تنغلق تلقائياً عند هبوط الهواء لحماية المعدات ومنع هروب السائل أو الغاز.',
  },
  {
    id: 'exp_8',
    difficulty: 'expert',
    categoryAr: 'المضخة الرئيسية',
    questionAr: 'ما هو حد الإنذار والفصل لحرارة بيرنك محرك المضخة الرئيسية (TT-MF-TE / TT-MR-TE)؟',
    optionsAr: [
      'ALM 80°C / TRIP 85°C',
      'ALM 90°C / TRIP 100°C',
      'ALM 105°C / TRIP 115°C',
      'ALM 130°C / TRIP 145°C',
    ],
    correctIndex: 2,
    explanationAr: 'حدود حرارة بيرنك المحرك الرئيسي (DE و NDE) هي ALM 105°C و TRIP 115°C ضمن مدى قياس -40 إلى 120°C.',
  },
  {
    id: 'exp_9',
    difficulty: 'expert',
    categoryAr: 'التشغيل الكهربائي',
    questionAr: 'أي قاطع في جملون Power Station مخصّص لتبريد محرك VFD B؟',
    optionsAr: ['SPARE 160A', 'SPARE 63A', 'COOLING VFD 2', 'CONTROL ROOM SWITCHBOARD'],
    correctIndex: 2,
    explanationAr: 'القاطع العلوي المسمّى COOLING VFD 2 مخصّص لتغذية منظومة تبريد V.F.D B، بينما SPARE 63A يغذي PLC الدقيقة بجهد 220V.',
  },
  {
    id: 'exp_10',
    difficulty: 'expert',
    categoryAr: 'حماية العازلات',
    questionAr: 'عند انسداد خط التصدير الرئيسي خلف المضخات الترددية، ما أول أثر يظهر على العازلة الثالثة S3؟',
    optionsAr: [
      'هبوط ضغط S1 إلى الصفر فوراً',
      'ارتفاع مستوى العازلة S3 وحدوث Carry Over نحو الفلير الواطئ (Low Flare)',
      'انفصال قاطع الإنارة الخارجية',
      'انخفاض حرارة محرك البوستر',
    ],
    correctIndex: 1,
    explanationAr: 'إغلاق صمام خط التصدير يوقف تفريغ S3، فيرتفع مستواها فوق الحد ويبدأ خروج النفط مع الغاز نحو الفلير الواطئ.',
  },
];

export function pickQuizRound(difficulty: ChallengeDifficulty, count = QUIZ_ROUND_LENGTH): ChallengeQuestion[] {
  const sameTier = CHALLENGE_QUESTIONS.filter((q) => q.difficulty === difficulty);
  const otherTiers = CHALLENGE_QUESTIONS.filter((q) => q.difficulty !== difficulty);
  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  return [...shuffle(sameTier), ...shuffle(otherTiers)].slice(0, count);
}

export type FaultHuntScenarioId =
  | 'carry_over'
  | 'overpressure_psv'
  | 'pump_vib_hh'
  | 'pump_winding_hh'
  | 'mov_005_fault';

export interface FaultHuntScenarioDef {
  id: FaultHuntScenarioId;
  titleAr: string;
  shortTagAr: string;
  symptomAr: string;
  hintByDifficulty: Record<ChallengeDifficulty, string>;
  causeAr: string;
  fixSummaryAr: string;
  location: 'outdoor' | 'plc';
  targetId?: string;
  minDifficulty: ChallengeDifficulty[];
  inject: (prev: SimulationState) => SimulationState;
  isResolved: (sim: SimulationState) => boolean;
}

export const FAULT_HUNT_SCENARIOS: FaultHuntScenarioDef[] = [
  {
    id: 'carry_over',
    titleAr: 'ارتفاع مستوى عازلة (Carry Over)',
    shortTagAr: 'مستوى S1 عالٍ',
    symptomAr: 'انطلاق دخان أسود من الفلير العالي وارتفاع مستوى العازلة الأولى S1 فوق 50/60.',
    hintByDifficulty: {
      beginner: 'توجه إلى خط نفط العازلة الأولى S1 وافتح الصمام اليدوي المغلق (sep1_oil_train_bv2).',
      intermediate: 'تحقق من صمامات العزل اليدوية على خط خروج النفط في العازلة S1.',
      expert: 'راقب مسار تصريف السائل خارج صمام السيطرة لعازلة الضغط العالي S1.',
    },
    causeAr: 'انغلاق الصمام اليدوي بعد صمام سيطرة نفط S1 تسبّب في حبس السائل وهروب النفط مع الغاز.',
    fixSummaryAr: 'فتح الصمام اليدوي على خط نفط العازلة S1 وإعادة المستوى إلى القيمة الطبيعية.',
    location: 'outdoor',
    targetId: 'sep1_oil_train_bv2',
    minDifficulty: ['beginner', 'intermediate', 'expert'],
    inject: (prev) => injectFaultScenario(prev, 'carry_over'),
    isResolved: (sim) =>
      sim.faultResolvedReport?.scenario === 'carry_over' ||
      ((sim.manualValves.sep1_oil_train_bv2 ?? 0) >= 0.6 && !sim.separators.sep_1.carryOverActive),
  },
  {
    id: 'overpressure_psv',
    titleAr: 'ضغط غاز عالٍ وفتح PSV',
    shortTagAr: 'ضغط S1 عالٍ',
    symptomAr: 'ارتفاع ضغط العازلة الأولى S1 فوق 12 kg/cm² مع فتح صمام الأمان PSV وزيادة شعلة الفلير.',
    hintByDifficulty: {
      beginner: 'توجه إلى خط غاز العازلة الأولى S1 وافتح الصمام اليدوي المغلق بعد صمام السيطرة.',
      intermediate: 'افحص خط خروج الغاز من العازلة S1 للتأكد من عدم انغلاق صمام العزل اليدوي.',
      expert: 'حدّد نقطة احتباس الغاز في مسار S1 العلوي قبل أن يعود الضغط إلى 10 kg/cm².',
    },
    causeAr: 'انغلاق الصمام اليدوي على خط خروج غاز S1 احتبس الضغط حتى وصل لعتبة فتح صمام الأمان PSV.',
    fixSummaryAr: 'فتح الصمام اليدوي على خط غاز S1 لعودة الضغط إلى 10 kg/cm² وإغلاق PSV تلقائياً.',
    location: 'outdoor',
    targetId: 'sep_1_gas_train_bv2',
    minDifficulty: ['beginner', 'intermediate', 'expert'],
    inject: (prev) => injectFaultScenario(prev, 'overpressure_psv'),
    isResolved: (sim) =>
      sim.faultResolvedReport?.scenario === 'overpressure_psv' ||
      ((sim.manualValves.sep_1_gas_train_bv2 ?? 0) >= 0.6 && sim.separators.sep_1.pressure < 11.4),
  },
  {
    id: 'pump_vib_hh',
    titleAr: 'اهتزاز عالٍ في مضخة البوستر P-101A',
    shortTagAr: 'اهتزاز P-101A',
    symptomAr: 'توقفت مضخة البوستر P-101A بفصل حماية اهتزاز البيرنك (> 7.0 mm/s RMS) على شاشة PLC.',
    hintByDifficulty: {
      beginner: 'افتح شاشة PLC ← تبويب الأعطال ← أزل عطل اهتزاز P-101A ثم اضغط Reset All.',
      intermediate: 'راجع إنذارات VT-101A في شاشة PLC ثم أزل تفعيل عطل الاهتزاز وصفّر الإنذار.',
      expert: 'افحص تشخيصات مضخة البوستر في PLC وعالج فصل الحماية الميكانيكية وأعد التصفير.',
    },
    causeAr: 'تجاوز اهتزاز بيرنك المضخة P-101A حد الفصل الرسمي (7.0 mm/s RMS) فأوقفها الـ PLC لحماية المحور.',
    fixSummaryAr: 'الدخول إلى شاشة PLC وإزالة عطل p101aVibHH ثم الضغط على Reset All.',
    location: 'plc',
    targetId: 'inst_building',
    minDifficulty: ['beginner', 'intermediate', 'expert'],
    inject: (prev) => {
      const base = createInitialSimulationState();
      base.running = true;
      base.speed = prev.speed;
      return operatePlcControl(base, {
        type: 'set_fault',
        key: 'p101aVibHH',
        active: true,
      }).next;
    },
    isResolved: (sim) => !sim.plc.faults.p101aVibHH && !sim.plc.pumps.p101a.faultTrip,
  },
  {
    id: 'pump_winding_hh',
    titleAr: 'ارتفاع حرارة ملفات مضخة P-101A',
    shortTagAr: 'حرارة P-101A',
    symptomAr: 'فصلت مضخة البوستر P-101A بسبب ارتفاع حرارة ملفات المحرك فوق حد الفصل الرسمي (155°C).',
    hintByDifficulty: {
      beginner: 'افتح شاشة PLC ← تبويب الأعطال ← أطفئ عطل حرارة ملفات P-101A ثم اضغط Reset All.',
      intermediate: 'راقب قراءات TT-101A-W1..W3 داخل PLC وأزل حالة الفصل بعد معالجة العطل.',
      expert: 'أزل سبب تريب ملفات المحرك في وحدة PLC وتأكد من زوال حالة Trip.',
    },
    causeAr: 'تجاوز حرارة ملفات محرك البوستر 155°C (إنذار 145°C) أدى لفصل الحماية الحرارية.',
    fixSummaryAr: 'معالجة عطل حرارة ملفات P-101A داخل شاشة PLC وتصفير الإنذارات بزر Reset All.',
    location: 'plc',
    targetId: 'inst_building',
    minDifficulty: ['intermediate', 'expert'],
    inject: (prev) => {
      const base = createInitialSimulationState();
      base.running = true;
      base.speed = prev.speed;
      return operatePlcControl(base, {
        type: 'set_fault',
        key: 'p101aWindingHH',
        active: true,
      }).next;
    },
    isResolved: (sim) => !sim.plc.faults.p101aWindingHH && !sim.plc.pumps.p101a.faultTrip,
  },
  {
    id: 'mov_005_fault',
    titleAr: 'صمام MOV-005 في حالة Fault / Mismatch',
    shortTagAr: 'عطل MOV-005',
    symptomAr: 'ظهر تعارض موقع وعطل (Fault / Mismatch) على صمام خط التدوير MOV-005 في شاشة PLC.',
    hintByDifficulty: {
      beginner: 'افتح شاشة PLC واضغط زر Reset All بعد التحقق من إنذار صمام MOV-005.',
      intermediate: 'ابحث عن إنذار MOV-005 Mismatch في شاشة PLC وأعد تصفير الصمام.',
      expert: 'عالج تعارض وضع صمام التدوير في نظام PLC وأعد إزاحة العطل عن المشغل.',
    },
    causeAr: 'عدم تطابق إشارة الوضع الفعلي مع أمر الفتح/الغلق في صمام التدوير MOV-005 أدى لإطلاق حالة Fault.',
    fixSummaryAr: 'فتح شاشة PLC وفحص صمام MOV-005 ثم تصفير العطل باستخدام Reset All.',
    location: 'plc',
    targetId: 'inst_building',
    minDifficulty: ['beginner', 'intermediate', 'expert'],
    inject: (prev) => {
      const base = createInitialSimulationState();
      base.running = true;
      base.speed = prev.speed;
      const res = operatePlcControl(base, {
        type: 'set_fault',
        key: 'mov005Mismatch',
        active: true,
      }).next;
      return {
        ...res,
        plc: {
          ...res.plc,
          movs: {
            ...res.plc.movs,
            mov_005: {
              ...res.plc.movs.mov_005,
              fault: true,
              mismatch: true,
            },
          },
        },
      };
    },
    isResolved: (sim) => !sim.plc.faults.mov005Mismatch && !sim.plc.movs.mov_005.fault,
  },
];

export function pickNextFaultScenario(
  difficulty: ChallengeDifficulty,
  lastId: FaultHuntScenarioId | null,
): FaultHuntScenarioDef {
  const eligible = FAULT_HUNT_SCENARIOS.filter((s) =>
    s.minDifficulty.includes(difficulty),
  );
  const candidates = eligible.length > 1 ? eligible.filter((s) => s.id !== lastId) : eligible;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
