import { CONTROLLER_MANUALS } from '../data/controllerManuals';
import { getAllSearchableEquipment, getEquipmentInfo } from '../data/equipmentCatalog';
import { getActiveFaultGuides } from '../data/faultGuidance';
import { TANK_PUMPS_WALKTHROUGH_STEPS } from '../data/tankPumpsWalkthroughSteps';
import { TROUBLESHOOTING_ITEMS } from '../data/troubleshootingData';
import { SimulationState } from '../scene/types';

export interface LocalAssistantResult {
  answer: string;
  matchedProblemId?: string;
  matchedEquipmentId?: string;
}

function normalizeArabicText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s_/-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripAlPrefix(token: string): string {
  if (token.length >= 4 && token.startsWith('ال')) {
    return token.slice(2);
  }
  return token;
}

/** Lightweight bounded Levenshtein distance for Arabic typo tolerance (e.g. "المستور" -> "المستوى"). */
function editDistanceAtMost(a: string, b: string, maxDist: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp = new Array<number>(cols);
  for (let j = 0; j < cols; j += 1) dp[j] = j;

  for (let i = 1; i < rows; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    let minInRow = dp[0];
    for (let j = 1; j < cols; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
      if (dp[j] < minInRow) minInRow = dp[j];
    }
    if (minInRow > maxDist) return maxDist + 1;
  }
  return dp[cols - 1];
}

function tokenMatchesKeyword(rawToken: string, rawKeyword: string): boolean {
  const t = stripAlPrefix(normalizeArabicText(rawToken));
  const k = stripAlPrefix(normalizeArabicText(rawKeyword));
  if (!t || !k) return false;
  if (t === k) return true;
  if (t.length >= 3 && k.length >= 3 && (t.includes(k) || k.includes(t))) return true;
  const maxDist = Math.max(t.length, k.length) >= 5 ? 2 : 1;
  if (t.length >= 4 && k.length >= 4 && editDistanceAtMost(t, k, maxDist) <= 1) {
    return true;
  }
  return false;
}

function scoreGroup(tokens: string[], normalizedQuery: string, keywords: string[], weight = 1): number {
  let score = 0;
  for (const kw of keywords) {
    const nkw = normalizeArabicText(kw);
    if (!nkw) continue;
    if (nkw.includes(' ')) {
      if (normalizedQuery.includes(nkw)) {
        score += 3.5 * weight;
      }
      continue;
    }
    if (tokens.some((tk) => tokenMatchesKeyword(tk, nkw))) {
      score += 2 * weight;
    }
  }
  return score;
}

interface IntentRule {
  id: string;
  groups: { keywords: string[]; weight: number; required?: boolean }[];
  buildAnswer: (sim: SimulationState) => LocalAssistantResult;
}

const INTENT_RULES: IntentRule[] = [
  {
    id: 'active_faults_query',
    groups: [
      {
        keywords: ['الانذار', 'انذار', 'العطل الحالي', 'شنو العطل', 'ليش يرن', 'ليش يصفر', 'اعطال حاليه', 'شنو صاير', 'مشكله حاليه'],
        weight: 2.2,
      },
    ],
    buildAnswer: (sim) => {
      const active = getActiveFaultGuides(sim);
      if (active.length === 0) {
        return {
          answer:
            'لا توجد أعطال أو إنذارات فعالة في المحطة حالياً؛ كل المؤشرات ضمن الوضع الطبيعي.\n' +
            'يمكنك سؤالي عن أي حالة تشغيلية مثل: «إذا صعد المستوى»، «انخفاض الضغط»، «انقطاع الهواء»، «تشغيل الروهر»، أو «مضخات الخزانات».',
        };
      }
      const lines = active.slice(0, 4).map((g, i) => {
        const fix = g.fixStepsAr[0] ?? 'تحقق من المعدة في المشهد.';
        return `${i + 1}) ${g.titleAr} (${g.locationLabelAr}): ${fix}`;
      });
      return {
        answer: `يوجد حالياً ${active.length} تنبيه/عطل نشط في المحطة:\n${lines.join('\n')}`,
        matchedEquipmentId: active[0].outdoorTargetId,
      };
    },
  },
  {
    id: 'high_level_carry_over',
    groups: [
      { keywords: ['مستوى', 'مستور', 'ليفل', 'level', 'سائل', 'طواف', 'منسوب'], weight: 2.2, required: true },
      { keywords: ['صعد', 'ارتفاع', 'ارتفع', 'عالي', 'فوق', 'زود', 'زاد', 'زايد', 'يمتلي', 'مليان', 'فول', 'فل', 'فيضان', 'امتلاء'], weight: 2.2 },
      { keywords: ['كاري اوفر', 'carry over', 'هروب النفط', 'دخان اسود'], weight: 1.8 },
    ],
    buildAnswer: () => {
      const item = TROUBLESHOOTING_ITEMS.find((t) => t.id === 'carry_over')!;
      return {
        answer:
          `إذا ارتفع مستوى النفط في العازلة (المعدل الطبيعي: 35/60 لـ Test/S1/S2 و 15/60 لـ S3) فهناك خطر «هروب النفط مع الغاز Carry Over»:\n` +
          `• الأسباب المحتملة: ${item.causesAr[0]} أو ${item.causesAr[1]}\n` +
          `• الإجراءات الفورية:\n` +
          item.treatmentStepsAr.map((s, i) => `${i + 1}) ${s}`).join('\n'),
        matchedProblemId: 'carry_over',
        matchedEquipmentId: 'sep_1',
      };
    },
  },
  {
    id: 'black_smoke_flare',
    groups: [
      { keywords: ['دخان اسود', 'دخان', 'الفلير', 'فلير', 'مشعل', 'شعله'], weight: 2.4, required: true },
      { keywords: ['اسود', 'كثيف', 'نفط', 'حرق', 'عالي', 'واطي'], weight: 1.2 },
    ],
    buildAnswer: () => ({
      answer:
        'تصاعد الدخان الأسود من الفلير يعني عادةً وصول نفط سائل مع الغاز (Carry Over) من العازلة S1 أو امتلاء العازلة الثالثة S3:\n' +
        '1) افحص مستوى العازلتين S1 و S3 على مبين المستوى فوراً.\n' +
        '2) تأكد من فتح صمامي العزل حول صمام خروج النفط وافتح الـ Bypass مؤقتاً لتنزيل المستوى.\n' +
        '3) افتح صمام Drain أسفل السكربر لتصريف النفط المتجمع.\n' +
        '4) إذا كان الفلير الواطي يدخن فتأكد من عمل المضخات الترددية وفتح خط التصدير.',
      matchedProblemId: 'carry_over',
      matchedEquipmentId: 'high_flare',
    }),
  },
  {
    id: 'low_level_blow_by',
    groups: [
      { keywords: ['مستوى', 'مستور', 'ليفل', 'level', 'سائل', 'منسوب'], weight: 2.2, required: true },
      { keywords: ['نزل', 'هبط', 'هبوط', 'انخفض', 'انخفاض', 'واطي', 'قل', 'فرغ', 'فارغ', 'صفر', 'نفذ'], weight: 2.2 },
      { keywords: ['blow by', 'بلو باي', 'هروب الغاز'], weight: 1.8 },
    ],
    buildAnswer: () => {
      const item = TROUBLESHOOTING_ITEMS.find((t) => t.id === 'gas_blow_by')!;
      return {
        answer:
          `إذا هبط مستوى السائل في العازلة قريباً من الصفر فهناك خطر «هروب الغاز من الأسفل Gas Blow-by» نحو العازلة التالية:\n` +
          `• الأسباب المحتملة: ${item.causesAr[0]} أو ${item.causesAr[1]}\n` +
          `• الإجراءات الفورية:\n` +
          item.treatmentStepsAr.map((s, i) => `${i + 1}) ${s}`).join('\n'),
        matchedProblemId: 'gas_blow_by',
        matchedEquipmentId: 'sep1_oil_train_cv',
      };
    },
  },
  {
    id: 'separator_level_general',
    groups: [
      { keywords: ['مستوى', 'مستور', 'ليفل', 'level', 'منسوب'], weight: 2.5, required: true },
      { keywords: ['عازله', 'سبريتر', 'separator', 's1', 's2', 's3', 'test', 'طبيعي', 'معدل', 'كم'], weight: 1.2 },
    ],
    buildAnswer: (sim) => ({
      answer:
        `المستويات القياسية في العازلات (وقراءاتك الحالية):\n` +
        `• Test: الطبيعي 35/60 | الحالي ${Math.round(sim.separators.sep_test.level)}/60\n` +
        `• S1: الطبيعي 35/60 | الحالي ${Math.round(sim.separators.sep_1.level)}/60\n` +
        `• S2: الطبيعي 35/60 | الحالي ${Math.round(sim.separators.sep_2.level)}/60\n` +
        `• S3: الطبيعي 15/60 | الحالي ${Math.round(sim.separators.sep_3.level)}/60\n` +
        'إذا صعد المستوى فوق 50/60 → افتح عزل/باي باص خط النفط لمنع Carry Over. وإذا هبط تحت 6/60 → أغلق الباي باص لمنع Gas Blow-by.',
      matchedProblemId: 'carry_over',
      matchedEquipmentId: 'sep_1',
    }),
  },
  {
    id: 'high_pressure',
    groups: [
      { keywords: ['ضغط', 'برشر', 'pressure', 'psv', 'سيفتي', 'صمام امان'], weight: 2.2, required: true },
      { keywords: ['صعد', 'ارتفاع', 'ارتفع', 'عالي', 'فوق', 'زاد', 'زايد', 'انفتح', 'تنفيس'], weight: 2.0 },
    ],
    buildAnswer: () => {
      const item = TROUBLESHOOTING_ITEMS.find((t) => t.id === 'high_pressure')!;
      return {
        answer:
          `عند ارتفاع ضغط العازلة فوق الحد الطبيعي (Test/S1: 10 kg/cm²، S2: 5، S3: 0):\n` +
          `• الأسباب المحتملة: ${item.causesAr[0]} أو ${item.causesAr[1]}\n` +
          `• خطوات المعالجة:\n` +
          item.treatmentStepsAr.map((s, i) => `${i + 1}) ${s}`).join('\n'),
        matchedProblemId: 'high_pressure',
        matchedEquipmentId: 'pc_sep1_4150k',
      };
    },
  },
  {
    id: 'h2s_leak',
    groups: [
      { keywords: ['h2s', 'سام', 'تسرب', 'تسريب', 'غاز سام', 'اخلاء', 'نقطه التجمع', 'muster', 'كبريتيد', 'ريحه'], weight: 2.6 },
    ],
    buildAnswer: () => {
      const item = TROUBLESHOOTING_ITEMS.find((t) => t.id === 'h2s_gas_evacuation')!;
      return {
        answer:
          'إجراء الطوارئ عند تسرب غاز H₂S السام:\n' +
          item.treatmentStepsAr.map((s, i) => `${i + 1}) ${s}`).join('\n'),
        matchedProblemId: 'h2s_gas_evacuation',
        matchedEquipmentId: 'muster_point',
      };
    },
  },
  {
    id: 'instrument_air',
    groups: [
      { keywords: ['هواء', 'هوه', 'air', 'ضاغطه', 'كمبريسر', 'ديزل', 'خزان الهواء'], weight: 2.4, required: true },
      { keywords: ['نزل', 'انقطع', 'انقطاع', 'هبط', 'هبوط', 'انخفاض', 'قليل', 'ماكو', 'توقف', 'صفر'], weight: 1.4 },
    ],
    buildAnswer: () => {
      const item = TROUBLESHOOTING_ITEMS.find((t) => t.id === 'low_air_pressure')!;
      return {
        answer:
          'عند انخفاض أو انقطاع ضغط هواء السيطرة (الطبيعي 5–7 bar، و20 psi لتغذية المسيطرات):\n' +
          'تُغلق صمامات النفط وغاز المضخات (ATO) وتُفتح صمامات الغاز (ATC) تلقائياً للحماية.\n' +
          '• خطوات المعالجة:\n' +
          item.treatmentStepsAr.map((s, i) => `${i + 1}) ${s}`).join('\n'),
        matchedProblemId: 'low_air_pressure',
        matchedEquipmentId: 'air_tank',
      };
    },
  },
  {
    id: 'gauge_glass',
    groups: [
      { keywords: ['مبين', 'زجاج', 'زجاجي', 'gauge glass', 'قراءه خاطئه', 'ثابت', 'كاذب', 'درين المبين'], weight: 2.5 },
    ],
    buildAnswer: () => {
      const item = TROUBLESHOOTING_ITEMS.find((t) => t.id === 'false_level_reading')!;
      return {
        answer:
          'لتشخيص وتنظيف مبين المستوى الزجاجي (Gauge Glass) بأمان:\n' +
          item.treatmentStepsAr.map((s, i) => `${i + 1}) ${s}`).join('\n'),
        matchedProblemId: 'false_level_reading',
        matchedEquipmentId: 'sep_1_gauge_glass',
      };
    },
  },
  {
    id: 'valve_hunting',
    groups: [
      { keywords: ['تذبذب', 'يهتز', 'يرجف', 'يلعب', 'hunting', 'oscillation', 'ساق الصمام', 'positioner', 'بوزشنر'], weight: 2.5 },
    ],
    buildAnswer: () => {
      const item = TROUBLESHOOTING_ITEMS.find((t) => t.id === 'valve_hunting')!;
      return {
        answer:
          'لعلاج تذبذب صمام السيطرة (Hunting / Oscillation):\n' +
          item.treatmentStepsAr.map((s, i) => `${i + 1}) ${s}`).join('\n'),
        matchedProblemId: 'valve_hunting',
        matchedEquipmentId: 'sep1_oil_train_cv',
      };
    },
  },
  {
    id: 'recip_pumps_stop',
    groups: [
      { keywords: ['مضخات تردديه', 'مضخه تردديه', 'التردديه', 'المضخات', 'مكبس', 'تصدير'], weight: 2.2, required: true },
      { keywords: ['توقف', 'توقفت', 'وكفت', 'طفت', 'ما تشتغل', 'انسداد', 's3'], weight: 1.4 },
    ],
    buildAnswer: () => {
      const item = TROUBLESHOOTING_ITEMS.find((t) => t.id === 'pumps_stop')!;
      return {
        answer:
          'عند توقف المضخات الترددية (A / B / C):\n' +
          item.treatmentStepsAr.map((s, i) => `${i + 1}) ${s}`).join('\n'),
        matchedProblemId: 'pumps_stop',
        matchedEquipmentId: 'pumps_gas_cv',
      };
    },
  },
  {
    id: 'ruhr_pump_startup',
    groups: [
      { keywords: ['روهر', 'roher', 'ruhr', 'امكو', 'emko', 'بزر'], weight: 2.8 },
    ],
    buildAnswer: () => ({
      answer:
        'خطوات تشغيل مضخة الروهر الكهربائية (مرتبطة ببناية الكهرباء والصمام الأصفر الخارجي):\n' +
        '1) ادخل بناية الكهرباء وتأكد من توصيل قاطع الوطنية (أو المولدات) واضغط ON في قسم الروهر.\n' +
        '2) في لوحة الروهر حوّل السلكتر الأخضر إلى ON.\n' +
        '3) اضغط Silent لكتم البزر ثم Reset لتضيء لمبة Ready.\n' +
        '4) اخرج لصمام تحويل الهواء الأصفر قرب S3 وحوّله إلى مسار الروهر.\n' +
        '5) ارجع للوحة وضع السلكتر على الوضع 2 واضغط Start لتعمل المضخة.\n' +
        'ملاحظة: تحويل الهواء للروهر يوقف المضخات الترددية مؤقتاً.',
      matchedEquipmentId: 'roher_pump',
    }),
  },
  {
    id: 'tank_pumps_plc',
    groups: [
      { keywords: ['بوستر', 'مين', 'خزانات', 'مضخات الخزانات', 'p101', 'p-101', 'p102', 'p-102', 'mov', 'موف', 'plc', 'power station', 'باور ستيشن', 'مصفاه', 'strainer'], weight: 2.6 },
    ],
    buildAnswer: () => ({
      answer:
        'خطوات تشغيل منظومة مضخات الخزانات عبر شاشة PLC:\n' +
        TANK_PUMPS_WALKTHROUGH_STEPS.map((s) => `${s.title}: ${s.hint}`).join('\n'),
      matchedEquipmentId: 'p101a',
    }),
  },
  {
    id: 'power_blackout',
    groups: [
      { keywords: ['كهرباء', 'وطنيه', 'مولده', 'مولدات', 'سويج', 'قاطع', 'انقطاع الكهرباء', 'طفت الكهرباء', 'تريب', 'بلاك اوت'], weight: 2.4 },
    ],
    buildAnswer: () => ({
      answer:
        'عند انقطاع الكهرباء أو فصل القاطع الرئيسي:\n' +
        '1) ادخل بناية الكهرباء وتحقق من جهد الوطنية أو حوّل سلكتر المصدر إلى «المولدات».\n' +
        '2) شغّل ضاغطة الديزل الاحتياطية فوراً في سقيفة الضاغطات للحفاظ على هواء السيطرة (5–7 bar).\n' +
        '3) بعد عودة التغذية أعد تشغيل الضاغطتين A أو B وتحقق من قواطع المغذيات وPower Station.',
      matchedEquipmentId: 'elec_building',
    }),
  },
  {
    id: 'calibration_controllers',
    groups: [
      { keywords: ['معايره', 'كالبريشن', 'zero', 'span', 'فيشر', 'fisher', 'ماسونيلان', 'masoneilan', '4150', '2502', '2503', '12813', '3582'], weight: 2.6 },
    ],
    buildAnswer: (_sim) => {
      const m = CONTROLLER_MANUALS.masoneilan_12813;
      const p = CONTROLLER_MANUALS.pressure_4150k;
      return {
        answer:
          'ملخص معايرة المسيطرات الهوائية في المحطة:\n' +
          '1) التهيئة: افتح الـ Bypass اليدوي، اعزل الجهاز وفرّغه، وتأكد أن تغذية الهواء 20 psi.\n' +
          '2) الصفر (Zero): عند 0% اضبط الخرج على 3 psi (برغي Zero / Alignment Micrometer).\n' +
          '3) المدى (Span): عند 100% اضبط الخرج على 15 psi (توسيع/تضييق Proportional Band).\n' +
          '4) كرر فحص 0% و100% ثم أعد الجهاز للخدمة وأغلق الـ Bypass.\n' +
          `• أشهر الأجهزة: ${m.modelLabel} (مستوى S3 عند 15/60) و ${p.modelLabel} (ضغط العازلات).\n` +
          'اضغط على أي مسيطر في المشهد لفتح خطوات المعايرة التفاعلية مباشرة.',
        matchedEquipmentId: 'pc_sep1_4150k',
      };
    },
  },
  {
    id: 'float_fault',
    groups: [
      { keywords: ['طوافه', 'مسيطر المستوى', 'انحشار', 'stuck', 'displacer', 'لا يستجيب'], weight: 2.5 },
    ],
    buildAnswer: () => {
      const item = TROUBLESHOOTING_ITEMS.find((t) => t.id === 'float_controller_fault')!;
      return {
        answer:
          'عند عطل الطوافة أو عدم استجابة مسيطر المستوى:\n' +
          item.treatmentStepsAr.map((s, i) => `${i + 1}) ${s}`).join('\n'),
        matchedProblemId: 'float_controller_fault',
        matchedEquipmentId: 'sep_1_float',
      };
    },
  },
];

/**
 * Generates an accurate, instant local Arabic engineering answer grounded in
 * NOOR SIMU's real equipment catalog, troubleshooting manual, and live state.
 */
export function answerWithLocalSmartAssistant(
  rawQuery: string,
  sim: SimulationState,
): LocalAssistantResult {
  const normalizedQuery = normalizeArabicText(rawQuery);
  const tokens = normalizedQuery.split(' ').filter((t) => t.length >= 2);

  // 1. Score curated intent rules with typo-tolerant Arabic matching
  let bestRule: IntentRule | null = null;
  let bestRuleScore = 0;

  for (const rule of INTENT_RULES) {
    let total = 0;
    let missingRequired = false;
    for (const grp of rule.groups) {
      const gs = scoreGroup(tokens, normalizedQuery, grp.keywords, grp.weight);
      if (grp.required && gs === 0) {
        missingRequired = true;
        break;
      }
      total += gs;
    }
    if (!missingRequired && total > bestRuleScore) {
      bestRuleScore = total;
      bestRule = rule;
    }
  }

  if (bestRule && bestRuleScore >= 2.2) {
    return bestRule.buildAnswer(sim);
  }

  // 2. Fuzzy match against TROUBLESHOOTING_ITEMS
  let bestProblem = TROUBLESHOOTING_ITEMS[0];
  let bestProbScore = 0;
  for (const prob of TROUBLESHOOTING_ITEMS) {
    const haystack = normalizeArabicText(
      `${prob.titleAr} ${prob.titleEn} ${prob.symptomsAr.join(' ')} ${prob.causesAr.join(' ')}`,
    );
    const hayWords = haystack.split(' ').filter((w) => w.length >= 3);
    let score = 0;
    for (const tk of tokens) {
      if (hayWords.some((hw) => tokenMatchesKeyword(tk, hw))) {
        score += 1.5;
      }
    }
    if (score > bestProbScore) {
      bestProbScore = score;
      bestProblem = prob;
    }
  }

  // 3. Fuzzy match against searchable equipment catalog
  const eqList = getAllSearchableEquipment(sim);
  let bestEq: (typeof eqList)[number] | null = null;
  let bestEqScore = 0;
  for (const eq of eqList) {
    const hay = normalizeArabicText(`${eq.nameAr} ${eq.tagCode} ${eq.keywords}`);
    const hayWords = hay.split(' ').filter((w) => w.length >= 2);
    let score = 0;
    for (const tk of tokens) {
      if (hayWords.some((hw) => tokenMatchesKeyword(tk, hw))) {
        score += 1.6;
      }
    }
    if (score > bestEqScore) {
      bestEqScore = score;
      bestEq = eq;
    }
  }

  if (bestEq && bestEqScore >= bestProbScore && bestEqScore >= 1.6) {
    const info = getEquipmentInfo(bestEq.id, {
      flareLit: sim.highFlareLit || sim.lowFlareLit,
      sim,
    });
    if (info) {
      const notes: string[] = [
        `${info.nameAr} (${info.tagCode})`,
        info.functionAr,
      ];
      if (info.specs && info.specs.length > 0) {
        const specLine = info.specs
          .slice(0, 3)
          .map((s) => `${s.label}: ${s.value}`)
          .join(' | ');
        notes.push(`القيم الحالية: ${specLine}`);
      }
      return {
        answer: notes.join('\n'),
        matchedEquipmentId: bestEq.id,
      };
    }
  }

  if (bestProbScore >= 1.5) {
    return {
      answer:
        `${bestProblem.titleAr}\n` +
        `• أبرز عرض: ${bestProblem.symptomsAr[0]}\n` +
        `• خطوات العلاج:\n` +
        bestProblem.treatmentStepsAr.map((s, i) => `${i + 1}) ${s}`).join('\n'),
      matchedProblemId: bestProblem.id,
      matchedEquipmentId: bestProblem.targetEquipmentId,
    };
  }

  // 4. Helpful fallback guide listing supported quick questions
  return {
    answer:
      'لم أجد تطابقاً مباشراً لهذا السؤال بعد. جرّب كتابة عبارة أقصر مثل:\n' +
      '• «إذا صعد المستوى» أو «هبط المستوى»\n' +
      '• «ارتفاع الضغط» أو «دخان أسود»\n' +
      '• «انقطاع الهواء» أو «انقطاع الكهرباء»\n' +
      '• «تشغيل الروهر» أو «مضخات الخزانات»\n' +
      '• «تسرب H2S» أو «معايرة المسيطر» أو اسم أي معدة في المحطة.',
  };
}
