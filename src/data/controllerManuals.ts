import { CalibrationModuleId } from './calibrationModules';

export interface ControllerPartDef {
  num: number | string;
  name: string;
  functionAr: string;
}

export interface ReadOnlyCalibrationSection {
  headingAr: string;
  bullets: string[];
}

export interface ControllerManualDoc {
  id: CalibrationModuleId;
  modelLabel: string;
  titleAr: string;
  summaryAr: string;
  operatingNotesAr: string[];
  diagramTitleAr: string;
  parts: ControllerPartDef[];
  readOnlyTitleAr: string;
  readOnlySections: ReadOnlyCalibrationSection[];
}

export const CONTROLLER_MANUALS: Record<CalibrationModuleId, ControllerManualDoc> = {
  masoneilan_12813: {
    id: 'masoneilan_12813',
    modelLabel: 'Masoneilan 12800 / 12813',
    titleAr: 'مسيطر المستوى الهوائي Masoneilan 12800 (العازلة S3)',
    summaryAr:
      'مسيطر مستوى يعمل بمبدأ الطوافة (Displacer) ونظام الفلابر والنوزل والـ Relay؛ مُعاير بنمط Direct على العازلة الثالثة S3 لتنظيم إشارة 3–15 psi نحو صمام غاز المضخات الترددية.',
    operatingNotesAr: [
      'مؤشر الكثافة النوعية (Specific Gravity) يُضبط على القوس (#2) بين 0.85 و 0.87 للنفط الخام.',
      'نقطة التشغيل القياسية في العازلة الثالثة S3 هي عند المستوى 15/60 (~2.5 على مقبض Set Point).',
      'مقياس التغذية الأيسر يقرأ 20 psi، ومقياس الخرج الأيمن يقرأ 3–15 psi نحو صمام غاز المضخات.',
    ],
    diagramTitleAr: 'المخطط التوضيحي وأجزاء جهاز Masoneilan 12800 (شكل 1)',
    parts: [
      {
        num: 1,
        name: 'Control Link (ذراع الربط)',
        functionAr: 'حلقة ربط معدنية تنقل حركة ذراع الطوافة إلى القوس وتُضبط عليها الكثافة النوعية (0.85–0.87).',
      },
      {
        num: 2,
        name: 'Reversing Arc (القوس العاكس)',
        functionAr: 'القوس الصغير في الأعلى المكتوب عليه DIRECT / REVERSE؛ يحدد نمط العمل الطردي أو العكسي.',
      },
      {
        num: 3,
        name: 'Relay (الريليه المضخّم)',
        functionAr: 'القطعة الأفقية أعلى الجهاز التي تضخّم إشارة الفوهة الضعيفة إلى 3–15 psi (وبداخله Metering Orifice ينسد بالهواء الملوث).',
      },
      {
        num: '5-6',
        name: 'Proportional Band & Clamp Screws',
        functionAr: 'المسطرة الأفقية المدرجة (2 إلى 100%) مع براغي التثبيت (#5 و #6) لضبط حساسية واستقرار السيطرة (Span).',
      },
      {
        num: 12,
        name: 'Alignment Micrometer (ميكرومتر الضبط)',
        functionAr: 'برغي الضبط الناعم يمين Control Setting Cam؛ يُستخدم لضبط نقطة الصفر (Zero = 3 psi) عند فراغ الطوافة.',
      },
      {
        num: 'SP',
        name: 'Control Setting Knob (مقبض نقطة الضبط)',
        functionAr: 'القرص المدرج (HIGH LEVEL / LOW LEVEL) لتحديد المستوى المطلوب تثبيته في العازلة S3 (عند 15/60).',
      },
      {
        num: 'G',
        name: 'Supply & Output Gauges',
        functionAr: 'المقياس الأيسر لهواء التغذية (20 psi) والمقياس الأيمن لإشارة الخرج (3–15 psi).',
      },
      {
        num: 'F/N',
        name: 'Flapper & Nozzle + Displacer',
        functionAr: 'يتحرك الغطاء المعدني (Flapper) مقابل الفوهة (Nozzle) بتأثير صعود وهبوط الطوافة (Displacer) لتوليد الإشارة.',
      },
    ],
    readOnlyTitleAr: 'خطوات معايرة مسيطر Masoneilan 12800 (للقراءة فقط)',
    readOnlySections: [
      {
        headingAr: '1. التهيئة قبل المعايرة',
        bullets: [
          'حوّل الصمام للوضع اليدوي أو افتح الـ Bypass اليدوي لتأمين جريان العازلة.',
          'أغلق صمامات العزل على غرفة الطوافة (Chamber) وفرّغها بالكامل إلى مستوى صفر.',
          'تأكد من أن مقياس التغذية (Supply Gauge) يقرأ 20 psi قبل أي ضبط.',
        ],
      },
      {
        headingAr: '2. ضبط الصفر (Zero Calibration)',
        bullets: [
          'تأكد أن Control Link (#1) مضبوط على كثافة النفط النوعية (0.85 – 0.87).',
          'ضع مسطرة Proportional Band على 100% ومقبض Control Setting Knob على 5.',
          'لفّ برغي Alignment Micrometer (#12) تدريجياً حتى يقرأ مقياس الخرج 3 psi بدقة.',
        ],
      },
      {
        headingAr: '3. ضبط المدى (Span Calibration)',
        bullets: [
          'املأ غرفة الطوافة إلى أعلى مستوى (100%) وراقب مقياس الخرج: المطلوب 15 psi.',
          'إذا كان الخرج أقل من 15 psi: ضيّق الـ Span بتحريك المؤشر نحو اليمين؛ وإذا أكثر من 15 psi: وسّعه نحو اليسار بعد فك برغي المشبك نصف لفة فقط.',
          'كرر فحص القمة والصفر بالتبادل حتى يستقر الخرج عند 3 و 15 psi تماماً ثم أحكم شد البراغي.',
        ],
      },
      {
        headingAr: '4. الإرجاع وضبط نقطة التشغيل (15/60)',
        bullets: [
          'أرجع الجهاز للوضع التلقائي وافتح صمامات العزل وأغلق الـ Bypass.',
          'اضبط مقبض Set Point مبدئياً عند 2.5 ثم عدّله تدريجياً حتى يستقر المستوى عند 15/60 (تدوير نحو LOW LEVEL يخفض المستوى ونحو HIGH LEVEL يرفعه).',
        ],
      },
    ],
  },

  pressure_4150k: {
    id: 'pressure_4150k',
    modelLabel: 'Fisher 4160 / 4150K',
    titleAr: 'مسيطر الضغط الهوائي Fisher 4160 / 4150K',
    summaryAr:
      'مسيطر ضغط هوائي يعتمد على أنبوب بوردون (Bourdon Tube) وآلية الفلابر والنوزل مع منظومة Proportional و Reset للتحكم بصمامات الغاز (Air To Close) على العازلات Test و S1 و S2.',
    operatingNotesAr: [
      'يُعاير بمصدر ضغط هواء جاف 0–1000 psi وبفصل الخرج عن الصمام (Open Loop).',
      'لنمط Direct تكون الفوهة (Nozzle) في الأعلى، ولنمط Reverse تكون في الأسفل.',
      'تغيير موضع قطعة السبان (#5) يتطلب فك البراغي (#6) قليلاً ثم إعادة الشد ومراقبة القراءة بعد الشد.',
    ],
    diagramTitleAr: 'المخطط التوضيحي وأجزاء جهاز Fisher 4160 / 4150K (شكل 1)',
    parts: [
      {
        num: 1,
        name: 'Reset Adjustment Knob',
        functionAr: 'مقبض ضبط الريسيت؛ يحدد سرعة تصحيح الفرق بين الضغط الفعلي ونقطة الضبط (الرقم الأقل = استجابة أسرع).',
      },
      {
        num: 2,
        name: 'Proportional Band Knob',
        functionAr: 'مقبض نطاق التناسب؛ يحدد حساسية السيطرة ومدرج من 0 إلى 10 (حيث 10 تعني 100%).',
      },
      {
        num: 3,
        name: 'Pressure Setting Knob',
        functionAr: 'مقبض تدوير وتحديد نقطة الضبط المطلوبة (Set Point).',
      },
      {
        num: 4,
        name: 'Pressure Setting Dial',
        functionAr: 'قرص قراءة قيمة الضغط المطلوب ضبطها (مدرج لغاية 1000 psi).',
      },
      {
        num: 5,
        name: 'Calibration Adjuster (ضابط المدى Span)',
        functionAr: 'قطعة ضبط السبان؛ تُرخى براغيها وتُحرّك يميناً أو يساراً بحذر لضبط المدى.',
      },
      {
        num: 6,
        name: 'Adjuster Screws',
        functionAr: 'براغي تثبيت قطعة المعايرة رقم (5)؛ تُرخى قليلاً أثناء التحريك وتُشد قبل القراءة النهائية.',
      },
      {
        num: 7,
        name: 'Flapper (الريشة / الفلابر)',
        functionAr: 'الصفيحة المعدنية المتحركة المقابلة للفوهة للتحكم بمرور الهواء وضغط الخرج.',
      },
      {
        num: 8,
        name: 'Nozzle (الفوهة — ضبط Zero)',
        functionAr: 'فوهة خروج الهواء؛ يضبط بها الصفر (Zero) بتقريبها من الفلابر أو إبعادها عنه.',
      },
    ],
    readOnlyTitleAr: 'خطوات معايرة مسيطر الضغط Fisher 4160 / 4150K (للقراءة فقط)',
    readOnlySections: [
      {
        headingAr: '1. التهيئة الأولية (Open Loop)',
        bullets: [
          'افصل مخرج الجهاز عن صمام السيطرة ووجّه الخرج إلى مقياس (Gauge) فقط.',
          'وصّل مصدر ضغط جاف 0–1000 psi بمدخل الحساس واضبط هواء التغذية (Supply) على 20 psi.',
          'اضبط مقبض Proportional Band (#2) على 1.5 ومقبض Reset (#1) على 0.01.',
        ],
      },
      {
        headingAr: '2. نقطة المنتصف وضبط التوازن',
        bullets: [
          'اضبط قرص نقطة الضبط (#4) عند المنتصف مع تسليط ضغط عملية مطابق.',
          'حرّك الفوهة (#8 Nozzle) بلطف حتى يستقر مقياس الخرج عند منتصف المدى (9 psi).',
        ],
      },
      {
        headingAr: '3. ضبط الصفر (Zero) والمدى (Span)',
        bullets: [
          'الصفر (Zero): أعطِ الحساس 0 psi وضع عتلة Set Point على 1000 psi (أو عند أقصى ضغط 1000 psi وقرص 1000)، ثم اضبط الـ Nozzle (#8) ليقرأ الخرج 9 psi (أو ضمن 8–10 psi).',
          'المدى (Span): أعطِ الحساس 1000 psi وضع Set Point على 0 psi (أو أقل ضغط 0)، ثم رخّ البراغي (#6) قليلاً وحرّك قطعة المعايرة (#5) ليقرأ الخرج 9 psi (لليسار إذا أعلى من 10 ولليمين إذا أقل من 8).',
          'كرر فحص النقطتين مرتين للتقريب وأعد الشد وملاحظة القراءة لأن الشد يغيرها قليلاً.',
        ],
      },
      {
        headingAr: '4. ما بعد المعايرة',
        bullets: [
          'تأكد أن الفوهة (#8) متمركزة في منتصف الفلابر (#7).',
          'أعد ضبط Proportional Band (مثلاً 100% كبداية) و Reset للتشغيل الفعلي، ثم أعد الربط مع الصمام وأغلق الـ Bypass.',
        ],
      },
    ],
  },

  wet_cal_2502: {
    id: 'wet_cal_2502',
    modelLabel: 'Fisher 2502',
    titleAr: 'مسيطر المستوى الهوائي Fisher 2502 (Test و S2)',
    summaryAr:
      'مسيطر مستوى تناسبي يقرأ تغير الطوافة عبر عمود التورك (Torque Tube) ويحوّله عبر الفلابر والنوزل والريليه إلى إشارة 3–15 psi نحو صمام نفط العازلتين Test و S2.',
    operatingNotesAr: [
      'يُحسب معامل Proportional Band (#9) من منحنى الباب: sg × 10 ثم تقاطع 100% ولا يُغيّر أثناء المعايرة.',
      'قيمة الكيج (Output Gauge #8) يجب أن تكون 3 psi عند أقل مستوى و 15 psi عند أعلى مستوى.',
      'تحريك ذراع المستوى (#2) لتصحيح السبان يؤثر على الزيرو أيضاً لذا يُعاد فحص الزيرو بعده.',
    ],
    diagramTitleAr: 'المخطط التوضيحي وأجزاء جهاز Fisher 2502 (شكل 1)',
    parts: [
      {
        num: 1,
        name: 'Mounting Screws (برغيا تثبيت الذراع)',
        functionAr: 'برغيان يثبتان ذراع المستوى (#2) على فتحة طويلة؛ يُرخَيان لتحريك الذراع يميناً أو يساراً عند ضبط السبان 15 psi ثم يُشدان.',
      },
      {
        num: 2,
        name: 'Level Set Arm (ذراع المستوى)',
        functionAr: 'الذراع الحامل لأنبوب بوردون؛ تحريكه يضبط السبان (15 psi) ويؤثر قليلاً على الزيرو.',
      },
      {
        num: 3,
        name: 'Alignment Screw (برغي المحاذاة)',
        functionAr: 'يضبط وضع الفلابر حتى يكون عمودياً تماماً على النوزل عند تعذر ضبط الزيرو بمقبض RAISE LEVEL.',
      },
      {
        num: 4,
        name: 'Hex Nut (صامولة الفلابر)',
        functionAr: 'تثبت قاعدة الفلابر على عمود التورك تيوب لتوسيط الفلابر مقابل النوزل.',
      },
      {
        num: 5,
        name: 'Nozzle (النوزل)',
        functionAr: 'فتحة خروج الهواء التي يضغطها الفلابر؛ يجب التأكد من توسيط الفلابر في منتصفها.',
      },
      {
        num: 6,
        name: 'RAISE LEVEL (مقبض نقطة الضبط / Zero)',
        functionAr: 'قرص تحديد نقطة الضبط (Set Point) ويُضبط به الزيرو (3 psi) عند فراغ الطوافة.',
      },
      {
        num: 8,
        name: 'Output Gauge (مقياس الخرج)',
        functionAr: 'يقرأ إشارة الهواء المتجهة لصمام السيطرة: 3 psi عند الصفر و 15 psi عند أقصى مستوى.',
      },
      {
        num: 9,
        name: 'Proportional Band (نطاق التناسب)',
        functionAr: 'يحدد مقدار تغير المستوى اللازم لتحريك الخرج من 3 إلى 15 psi (مثلاً 8.5 حسب كثافة النفط).',
      },
      {
        num: 10,
        name: 'Relay (الريليه)',
        functionAr: 'يضخّم إشارة النوزل الضعيفة ويخرج ضغط التشغيل نحو الصمام.',
      },
      {
        num: 11,
        name: 'Supply Gauge (مقياس التغذية)',
        functionAr: 'يجب أن يقرأ 20 psi باستمرار قبل بدء المعايرة.',
      },
    ],
    readOnlyTitleAr: 'خطوات معايرة مسيطر المستوى Fisher 2502 (للقراءة فقط)',
    readOnlySections: [
      {
        headingAr: '1. التهيئة وضبط الـ PB من منحنى الباب',
        bullets: [
          'أغلق صمام العزل قبل/بعد الصمام الهوائي وافتح الـ Bypass لتأمين الجريان (Open Loop).',
          'تأكد أن مقياس التغذية (#11 Supply Gauge) يقرأ 20 psi.',
          'اضرب الكثافة النوعية للنفط × 10 وحدد قيمة PB (#9) من منحنى الباب ثم ثبّتها ولا تغيّرها أثناء المعايرة.',
        ],
      },
      {
        headingAr: '2. ضبط الصفر (Zero = 3 psi)',
        bullets: [
          'أغلق صمامي عزل الطوافة وافتح الـ Drain لتفريغ السائل بالكامل (مستوى صفر / Displacer خارج السائل).',
          'أدر مقبض RAISE LEVEL (#6) حتى يقرأ مقياس الخرج (#8) قيمة 3 psi.',
          'إذا لم يصل إلى 3 psi: فك الصامولة (#4) لتوسيط الفلابر أمام النوزل (#5)، ثم عدّل برغي Alignment (#3) ليكون الفلابر عمودياً.',
        ],
      },
      {
        headingAr: '3. ضبط المدى (Span = 15 psi)',
        bullets: [
          'أغلق الـ Drain واملأ الطوافة بالگاز لأعلى حد (Displacer مغمور 100%).',
          'راقب مقياس الخرج (#8): المطلوب 15 psi. إذا اختلفت القيمة فك البرغيين (#1) وحرّك ذراع المستوى (#2) — لليسار يكبّر المدى ولليمين يصغّره.',
          'شد البرغيين وأعد فحص الصفر (الخطوة 2) لأن تحريك الذراع يغيّر الصفر قليلاً.',
        ],
      },
      {
        headingAr: '4. التشغيل بعد المعايرة',
        bullets: [
          'ضع PB على أعرض ضبط مؤقتاً، وأدر RAISE LEVEL إلى مستوى التشغيل المطلوب (35/60).',
          'افتح صمامات الطوافة وصمامي العزل ببطء وأغلق الـ Bypass، ثم ضيّق PB تدريجياً حتى يبدأ تذبذب بسيط ثم وسّعه قليلاً ليستقر.',
        ],
      },
    ],
  },

  level_2503: {
    id: 'level_2503',
    modelLabel: 'Fisher 2500 / 2503',
    titleAr: 'مسيطر المستوى الهوائي Fisher 2500 / 2503 (العازلة S1)',
    summaryAr:
      'مسيطر مستوى مزود بمنفاخين (Proportional & Reset Bellows) يتيح المعايرة إما بطريقة المنتصف السريعة أو بطريقة الصفر والسبان الدقيقة.',
    operatingNotesAr: [
      'المنفاخ العلوي (#1) خاص بالتناسب والسفلي خاص بالـ Reset (التغذية الراجعة).',
      'معايرة 2500/2503 تدعم فحص 0% ← 3 psi و 100% ← 15 psi مع ضبط PB و Reset.',
      'بعد الانتهاء يُوضع PB = 200 و Reset = 0.05 ثم يُضيّق PB تدريجياً حتى الاستقرار.',
    ],
    diagramTitleAr: 'المخطط التوضيحي وأجزاء جهاز Fisher 2500 / 2503 (شكل 1)',
    parts: [
      {
        num: 1,
        name: 'Proportional & Reset Bellows',
        functionAr: 'منفاخ التناسب (الأعلى) ومنفاخ الريسيت (الأسفل) لاستقبال ضغط التغذية الراجعة.',
      },
      {
        num: 2,
        name: 'Output Gauge (مقياس الخرج)',
        functionAr: 'يقرأ ضغط الإشارة الخارجة للصمام من 3 إلى 15 psi.',
      },
      {
        num: 3,
        name: 'Clamp (المشبك)',
        functionAr: 'يربط الذراع بعمود التورك تيوب؛ يُفك ويُضبط منه معيار المنتصف على 9 psi.',
      },
      {
        num: 4,
        name: 'Reset Adjustment (ضابط الريسيت)',
        functionAr: 'يحدد سرعة إلغاء الخطأ المستمر بوحدة دقيقة لكل تكرار (0.01 أثناء المعايرة).',
      },
      {
        num: 5,
        name: 'Supply Gauge (مقياس التغذية)',
        functionAr: 'يقرأ هواء التغذية الداخل (20 psi).',
      },
      {
        num: 6,
        name: 'Percent Proportional Band',
        functionAr: 'يحدد التغير بالمستوى المطلوب لتحريك الخرج بالكامل من 3 إلى 15 psi.',
      },
      {
        num: 7,
        name: 'RAISE LEVEL (مقبض نقطة الضبط)',
        functionAr: 'يحدد المستوى الذي يثبته المسيطر في العازلة (Set Point).',
      },
      {
        num: 8,
        name: 'Nozzle (الفوهة — ضبط Zero)',
        functionAr: 'الفوهة التي يضبط منها الصفر بتقريبها من الريشة أو إبعادها عنها.',
      },
      {
        num: 9,
        name: 'Seal Screws / Calibration Adjuster',
        functionAr: 'براغي تُرخى لتحريك القطعة يميناً ويساراً لضبط المدى (Span).',
      },
      {
        num: 10,
        name: 'Relay (الريليه)',
        functionAr: 'يضخّم إشارة النوزل لإنتاج ضغط الخرج القياسي.',
      },
    ],
    readOnlyTitleAr: 'خطوات معايرة مسيطر Fisher 2500 / 2503 (للقراءة فقط)',
    readOnlySections: [
      {
        headingAr: 'الطريقة الأولى: المعايرة بالمنتصف (9 psi)',
        bullets: [
          'اعزل الصمام (Open Loop)، وتأكد أن Supply Gauge (#5) يقرأ 20 psi، وأنزل الطوافة لنصفها.',
          'اشحن منفاخ الريسيت بضغط 9 psi عبر مقبض RAISE LEVEL ثم أغلق الـ Reset وضع PB على 100.',
          'ضع مقبض RAISE LEVEL (#7) على 50% (رقم 5)، ثم فك المشبك (#3 Clamp) وحرّك الذراع يدوياً حتى يقرأ الخرج (#2) 9 psi وشد المشبك.',
          'افتح الـ Reset وافحص (Direct): عند SP 70% ≈ 6.6 psi وعند SP 30% ≈ 11.4 psi.',
        ],
      },
      {
        headingAr: 'الطريقة الثانية: المعايرة بالزيرو والسبان',
        bullets: [
          'أغلق صمامات الطوافة وافتح الـ Drain، واضبط Supply = 20 psi و Reset (#4) = 0.01 و PB (#6) = 0.',
          'ضبط الصفر (Zero): أنزل السائل لأقل حد، ثبّت RAISE LEVEL (#7) عند الصفر، وحرّك Nozzle (#8) حتى يقرأ مقياس الخرج (#2) قيمة 3 psi.',
          'ضبط السبان (Span): ارفع السائل لأعلى حد وأدر RAISE LEVEL (#7) حتى يقرأ مقياس الخرج 15 psi؛ يجب أن يقف المقبض بين 9 و 10 (أقل من 9 = Span زائد فأبعد القطعة عن التورك تيوب؛ فوق 10 = Span ناقص فقرّبها) ثم أعد فحص الصفر.',
        ],
      },
      {
        headingAr: 'ما بعد المعايرة والتشغيل',
        bullets: [
          'اضبط PB = 200 و Reset = 0.05، وافتح صمامات الطوافة وأعد الصمام للخدمة.',
          'ضيّق PB تدريجياً حتى يبدأ النظام بالتذبذب ثم وسّعه قليلاً ليستقر المستوى عند 35/60.',
        ],
      },
    ],
  },

  positioner_3582: {
    id: 'positioner_3582',
    modelLabel: 'Fisher 3582 Positioner',
    titleAr: 'متموضع الصمام الهوائي Fisher 3582 Positioner',
    summaryAr:
      'يركب على ساق صمام السيطرة لضمان تطابق فتحة الصمام الميكانيكية (0–100%) مع إشارة الدخل القادمة من المسيطر (3–15 psi) باستخدام الكام ومجموعة الفلابر والنوزل.',
    operatingNotesAr: [
      'يحتوي على 3 مقاييس ضغط: التغذية (20 psi)، إشارة الدخل (3–15 psi)، وضغط الخرج نحو الدايفرام.',
      'مفتاح Bypass في أعلى اليمين يسمح بتمرير الإشارة مباشرة في الطوارئ.',
      'فتحة التنفيس الشبكية (Screened Vent) في الأسفل تمنع تراكم الضغط داخل الغطاء.',
    ],
    diagramTitleAr: 'مخطط أجزاء متموضع Fisher 3582 Positioner',
    parts: [
      {
        num: 1,
        name: '3 Pressure Gauges',
        functionAr: 'مقاييس ضغط التغذية (Supply 20 psi)، إشارة الدخل (Instrument 3–15 psi)، وضغط الخرج نحو المشغل.',
      },
      {
        num: 2,
        name: 'Bypass Lever (عتلة التحويل)',
        functionAr: 'في أعلى اليمين لتجاوز المتموضع وإيصال إشارة الدخل مباشرة إلى دايفرام الصمام عند الحاجة.',
      },
      {
        num: 3,
        name: 'Bellows (المنفاخ)',
        functionAr: 'يستقبل إشارة الهواء (3–15 psi) من المسيطر ويحوّلها لحركة ميكانيكية تحرك ذراع التغذية.',
      },
      {
        num: 4,
        name: 'Adjusting Screw — SPAN',
        functionAr: 'برغي ضبط المدى (أعلى اليمين فوق الكام) لتحديد مشوار 100% عند إشارة 15 psi.',
      },
      {
        num: 5,
        name: 'Operating Cam (الكامة الدوارة)',
        functionAr: 'قطعة دوارة تحدد العلاقة بين إشارة الدخل ومشوار الصمام (Direct أو Reverse).',
      },
      {
        num: 6,
        name: 'Nozzle & Flapper + ZERO',
        functionAr: 'النوزل والفلابر مع برغي ZERO (يمين الفلابر) لضبط بداية الحركة (0%) عند 3 psi.',
      },
      {
        num: 7,
        name: 'Rotary Shaft Arm (ذراع محور التغذية الراجعة)',
        functionAr: 'يتصل ميكانيكياً بساق الصمام لنقل الموضع الفعلي للساق ومقارنته بإشارة الدخل.',
      },
      {
        num: 8,
        name: 'Screened Vent (فتحة التنفيس)',
        functionAr: 'فتحة تنفيس محمية بشبك في الأسفل لتصريف هواء التشغيل الزائد.',
      },
    ],
    readOnlyTitleAr: 'خطوات معايرة Fisher 3582 Positioner',
    readOnlySections: [
      {
        headingAr: 'خطوات الضبط الأساسية',
        bullets: [
          'أدخل هواء تغذية 20 psi وتحقق من حركة ساق الصمام الحرة.',
          'سلّط إشارة دخل 3.0 psi واضبط برغي ZERO ليكون مشوار الساق 0% بالضبط.',
          'ارفع إشارة الدخل إلى 15.0 psi واضبط ADJUSTING SCREW (SPAN) للوصول إلى 100%، ثم أعد فحص المنتصف (9 psi → 50%).',
        ],
      },
    ],
  },
};

export function resolveControllerManualByEquipmentId(
  equipmentId: string,
): ControllerManualDoc | null {
  if (equipmentId.includes('12813')) return CONTROLLER_MANUALS.masoneilan_12813;
  if (equipmentId.startsWith('pc_') || equipmentId.includes('4150k')) {
    return CONTROLLER_MANUALS.pressure_4150k;
  }
  if (equipmentId.includes('2502')) return CONTROLLER_MANUALS.wet_cal_2502;
  if (equipmentId.includes('2503')) return CONTROLLER_MANUALS.level_2503;
  if (equipmentId.endsWith('_cv')) return CONTROLLER_MANUALS.positioner_3582;
  return null;
}
