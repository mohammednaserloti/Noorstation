import * as THREE from 'three';
import { StationMaterials } from './materials';
import {
  FluidType,
  LooseEndInfo,
  NozzlePort,
  PipePathRecord,
  PipeSegment,
  PipeSelectionInfo,
  VerificationResult,
} from './types';

const PIPE_HIT_MATERIAL = new THREE.MeshBasicMaterial({ visible: false });

function resolveOwnerNameAr(ownerId: string): string {
  const wellMatch = /^well_(\d+)_(test|s1)_valve$/.exec(ownerId);
  if (wellMatch) {
    return wellMatch[2] === 'test'
      ? `صمام فحص البئر (${wellMatch[1]})`
      : `صمام إنتاج S1 للبئر (${wellMatch[1]})`;
  }
  const splitMatch = /^well_(\d+)_split_tee$/.exec(ownerId);
  if (splitMatch) return `تفرع البئر رقم (${splitMatch[1]})`;

  const map: Record<string, string> = {
    manifold: 'المني فولد (رؤوس الآبار)',
    manifold_test_header_out_tee: 'مجمع خط الاختبار في المني فولد',
    manifold_prod_header_out_tee: 'مجمع خط الإنتاج في المني فولد',
    manifold_to_test_valve: 'صمام خط الفحص الرئيسي',
    manifold_to_sep1_valve: 'صمام خط الإنتاج إلى S1',
    sep_test: 'عازلة الاختبار (Test)',
    sep_1: 'العازلة الأولى (S1)',
    sep_2: 'العازلة الثانية (S2)',
    sep_3: 'العازلة الثالثة (S3)',
    sep_test_psv: 'صمام أمان عازلة الاختبار (PSV)',
    sep_1_psv: 'صمام أمان العازلة S1 (PSV)',
    sep_2_psv: 'صمام أمان العازلة S2 (PSV)',
    sep_3_psv: 'صمام أمان العازلة S3 (PSV)',
    sep1_inlet_merge_tee: 'نقطة التقاء مدخل العازلة S1',
    test_pd_entry_tee: 'مدخل مجموعة عداد PMS',
    test_pd_exit_tee: 'مخرج مجموعة عداد PMS',
    test_pd_up_bv: 'صمام حصر دخول عداد PMS',
    test_pd_down_bv: 'صمام حصر خروج عداد PMS',
    test_pd_bypass: 'صمام المسار الجانبي لعداد PMS',
    test_pd_meter: 'عداد الإزاحة الإيجابية (PMS)',
    test_oil_train_cv: 'صمام سيطرة نفط Test',
    sep1_oil_train_cv: 'صمام سيطرة نفط S1',
    sep2_oil_train_cv: 'صمام سيطرة نفط S2',
    sep_test_gas_train_cv: 'صمام سيطرة غاز Test',
    sep_1_gas_train_cv: 'صمام سيطرة غاز S1',
    sep_2_gas_train_cv: 'صمام سيطرة غاز S2',
    pumps_gas_cv: 'صمام سيطرة غاز المضخات',
    scrubber: 'السكربر (Scrubber)',
    gas_to_scrubber_hdr: 'الناقل الرئيسي لتجميع الغاز',
    high_flare_hdr: 'الناقل الرئيسي للفلير العالي (High Flare)',
    low_flare_hdr: 'الناقل الرئيسي للفلير المنخفض (Low Flare)',
    flare: 'شعلة الفلير',
    pumps_oil_suction_hdr: 'مجمع سحب المضخات الترددية',
    pumps_oil_discharge_hdr: 'مجمع دفع المضخات الترددية',
    pumps_gas_supply_hdr: 'مجمع تغذية غاز المضخات',
    pumps_gas_exhaust_hdr: 'مجمع غاز عادم المضخات',
    pump_a: 'المضخة الترددية A',
    pump_b: 'المضخة الترددية B',
    pump_c: 'المضخة الترددية C',
    roher_pump: 'مضخة روهر الكهربائية',
    pump_a_suction_valve: 'صمام سحب المضخة A',
    pump_b_suction_valve: 'صمام سحب المضخة B',
    pump_c_suction_valve: 'صمام سحب المضخة C',
    roher_suction_valve: 'صمام عزل مضخة روهر',
    roher_pneumatic_valve: 'صمام خط إنتاج الروهر الهوائي (4 إنج)',
    roher_recycle_cv: 'صمام خط ريسايكل الروهر الهوائي (4 إنج)',
    roher_dis_split_tee: 'مفرع دفع مضخة الروهر (إنتاج / ريسايكل)',
    roher_recycle_suction_tee: 'نقطة عودة ريسايكل الروهر قبل السحب',
    roher_prod_merge_tee: 'نقطة دمج خط إنتاج الروهر بالتصدير',
    roher_air_split_tee: 'موزع هواء السيطرة لصمامي الروهر',
    s3_direct_to_tanks_valve: 'صمام الخط المباشر من S3 إلى الخزانات (8 إنج)',
    ruhr_gas_air_valve: 'صمام تحويل هواء الغازيات ع الروهر',
    export_metering_merge_tee: 'نقطة دمج خطوط التصدير (مشترك)',
    export_metering_pd: 'منظومة قياس التصدير',
    export_line_valve: 'صمام خط التصدير الرئيسي',
    export: 'خط أنابيب التصدير الخارجي',
    water_drain_hdr: 'الخط الرئيسي لتصريف المياه',
    sump_pit: 'حوض التصريف (المُعدة)',
    texsteam: 'مضخة تصريف المُعدة',
    scrubber_drain_valve: 'صمام تصريف السكربر',
    sep_test_drain_valve: 'صمام تصريف مياه Test',
    sep_1_drain_valve: 'صمام تصريف مياه S1',
    sep_2_drain_valve: 'صمام تصريف مياه S2',
    sep_3_drain_valve: 'صمام تصريف مياه S3',
    comp_a: 'الضاغطة الكهربائية A',
    comp_b: 'الضاغطة الكهربائية B',
    comp_diesel: 'ضاغطة الديزل الاحتياطية',
    comp_discharge_hdr: 'مجمع دفع الضاغطات',
    air_tank: 'خزان الهواء (5–7 بار)',
    air_tank_drain_valve: 'صمام تصريف خزان الهواء',
    air_header_valve: 'الصمام الرئيسي لهواء السيطرة',
    inst_air_manifold_hdr: 'الخط الرئيسي لهواء السيطرة (20 psi)',
    lc_test_2502: 'مسيطر مستوى Test (2502)',
    pc_test_4150k: 'مسيطر ضغط Test (4150K)',
    lc_sep1_2503: 'مسيطر مستوى S1 (2503)',
    pc_sep1_4150k: 'مسيطر ضغط S1 (4150K)',
    lc_sep2_2502: 'مسيطر مستوى S2 (2502)',
    pc_sep2_4150k: 'مسيطر ضغط S2 (4150K)',
    lc_sep3_12813: 'مسيطر مستوى S3 (12813)',
    flow_tank_a: 'خزان الجريان A',
    flow_tank_b: 'خزان الجريان B',
    tanks_inlet_hdr: 'مجمع تغذية خزانات الجريان',
    p101a: 'مضخة التعزيز P-101A',
    p101b: 'مضخة التعزيز P-101B',
    p102a: 'مضخة التصدير P-102A',
    p102b: 'مضخة التصدير P-102B',
    strainer_a: 'مصفاة السحب A',
    strainer_b: 'مصفاة السحب B',
    water_seal_drum: 'غرفة الحصى وعازل الماء للفلير',
    flare_check_valve: 'صمام مانع رجوع للفلير',
    buzrgan_fao_tiein: 'خط عودة مضخات الخزانات إلى التصدير',
    metering_station_feed: 'مدخل منظومة عدادات التصدير',
    low_flare: 'شعلة الفلير الواطئ (Low Flare)',
    high_flare: 'شعلة الفلير العالي (High Flare)',
  };
  if (map[ownerId]) return map[ownerId];

  const movMatch = /^mov_00(\d)$/.exec(ownerId);
  if (movMatch) return `الصمام الكهربائي MOV-00${movMatch[1]}`;

  // Dynamic valve-train nodes (e.g. sep1_oil_train_bv1, sep_1_gas_train_entry_tee)
  const trainMatch = /^(test_oil|sep1_oil|sep2_oil|sep_test_gas|sep_1_gas|sep_2_gas|pumps_gas|roher_prod|roher_recycle)_train_(entry_tee|exit_tee|bv1|bv2|bypass)$/.exec(ownerId);
  if (trainMatch) {
    const trMap: Record<string, string> = {
      test_oil: 'مجموعة سيطرة نفط Test',
      sep1_oil: 'مجموعة سيطرة نفط S1',
      sep2_oil: 'مجموعة سيطرة نفط S2',
      sep_test_gas: 'مجموعة سيطرة غاز Test',
      sep_1_gas: 'مجموعة سيطرة غاز S1',
      sep_2_gas: 'مجموعة سيطرة غاز S2',
      pumps_gas: 'مجموعة سيطرة غاز المضخات',
      roher_prod: 'مجموعة صمام خط إنتاج الروهر (4 إنج)',
      roher_recycle: 'مجموعة صمام خط ريسايكل الروهر (4 إنج)',
    };
    const partMap: Record<string, string> = {
      entry_tee: 'نقطة دخول',
      exit_tee: 'نقطة خروج',
      bv1: 'صمام حصر الدخول في',
      bv2: 'صمام حصر الخروج في',
      bypass: 'صمام المسار الجانبي في',
    };
    return `${partMap[trainMatch[2]]} ${trMap[trainMatch[1]]}`;
  }
  return ownerId;
}

function resolvePipeSizeAr(radius: number, fluidType: FluidType): string {
  if (fluidType === 'pneumatic_signal') return 'أنبوب إشارة هوائية نحاسي (3–15 psi)';
  if (radius >= 0.14) return '12 إنج تقريباً';
  if (radius >= 0.11) return '8 إنج';
  if (radius >= 0.075) return '6 إنج';
  if (radius >= 0.062) return '4 إنج';
  if (radius >= 0.048) return '3 إنج';
  if (radius >= 0.03) return '2 إنج';
  return '1 إنج (خط هواء/خدمة)';
}

function resolvePipeLabelAndPurpose(
  seg: PipeSegment,
  fromAr: string,
  toAr: string,
): { labelAr: string; purposeAr: string } {
  const id = seg.id;
  const wellMatch = /^pipe_well_(\d+)_(in|to_test|test_hdr|to_s1|s1_hdr)$/.exec(id);
  if (wellMatch) {
    const wn = wellMatch[1];
    const kind = wellMatch[2];
    if (kind === 'in') {
      return {
        labelAr: `خط دخول البئر رقم ${wn}`,
        purposeAr: `ينقل النفط الخام والغاز المصاحب مباشرةً من البئر رقم ${wn} إلى صمامي التوجيه في المني فولد.`,
      };
    }
    if (kind === 'to_test' || kind === 'test_hdr') {
      return {
        labelAr: `خط فحص البئر رقم ${wn}`,
        purposeAr: `يوجه إنتاج البئر رقم ${wn} نحو خط وعازلة الاختبار (Test) لقياس معدل إنتاجه بدقة.`,
      };
    }
    return {
      labelAr: `خط إنتاج البئر رقم ${wn} إلى S1`,
      purposeAr: `يرسل إنتاج البئر رقم ${wn} إلى مجمع الإنتاج الرئيسي المتجه نحو العازلة الأولى (S1).`,
    };
  }

  const exact: Record<string, { labelAr: string; purposeAr: string }> = {
    pipe_manifold_test_hdr_to_val: {
      labelAr: 'خط مجمع الاختبار نحو الصمام الرئيسي',
      purposeAr: 'يجمع إنتاج الآبار الموجهة للفحص قبل صمام العزل الرئيسي لعازلة الاختبار.',
    },
    pipe_manifold_to_test_inlet: {
      labelAr: 'خط تغذية عازلة الاختبار (Test)',
      purposeAr: 'ينقل النفط الخام القادم من المني فولد إلى داخل عازلة الاختبار لفصل النفط والغاز والماء.',
    },
    pipe_manifold_to_sep1_valve: {
      labelAr: 'خط مجمع الإنتاج نحو صمام S1',
      purposeAr: 'ينقل كامل إنتاج آبار الإنتاج الرئيسية إلى صمام عزل العازلة الأولى.',
    },
    pipe_manifold_to_sep1_inlet: {
      labelAr: 'خط تغذية العازلة الأولى (S1)',
      purposeAr: 'يدخل النفط الخام القادم من المني فولد إلى المرحلة الأولى من العزل عند ضغط عالٍ (10 kg/cm²).',
    },
    pipe_roher_suc_a: {
      labelAr: 'خط سحب مضخة الروهر من العازلة S3',
      purposeAr: 'ينقل النفط من مجمع سحب العازلة الثالثة (S3) نحو نقطة التقاء خط الريسايكل قبل صمام سحب الروهر.',
    },
    pipe_roher_suc_tee_to_val: {
      labelAr: 'خط السحب بعد نقطة الريسايكل نحو صمام الروهر',
      purposeAr: 'يوصل النفط القادم من السحب والريسايكل إلى صمام العزل اليدوي أمام مضخة الروهر.',
    },
    pipe_roher_suc_b: {
      labelAr: 'خط دخول مضخة الروهر',
      purposeAr: 'يدخل النفط الخام من صمام العزل اليدوي مباشرةً إلى مدخل سحب مضخة الروهر الكهربائية.',
    },
    pipe_roher_dis: {
      labelAr: 'خط دفع مضخة الروهر (4 إنج)',
      purposeAr: 'ينقل النفط المضغوط الخارج من مضخة الروهر الكهربائية نحو مفرع خطي الإنتاج والريسايكل.',
    },
    pipe_roher_split_to_prod: {
      labelAr: 'فرع خط إنتاج الروهر (4 إنج)',
      purposeAr: 'يمرر النفط الخارج من الروهر نحو صمام السيطرة الهوائي (ATO) وخط البايباس الموازي المتجه للتصدير.',
    },
    pipe_roher_prod_to_main_dis: {
      labelAr: 'خط إنتاج الروهر إلى مجمع التصدير (4 إنج)',
      purposeAr: 'يدمج النفط الخارج من صمام إنتاج الروهر مع الخط الرئيسي (8 إنج) المتجه نحو موزع العدادات والخزانات.',
    },
    pipe_roher_split_to_recycle: {
      labelAr: 'فرع خط ريسايكل الروهر (4 إنج)',
      purposeAr: 'يوجه جزءاً من الضغط الخارج من الروهر إلى صمام الريسايكل الهوائي (ATC) والبايباس اليدوي الموازي لحماية المضخة.',
    },
    pipe_roher_recycle_return: {
      labelAr: 'خط عودة ريسايكل الروهر قبل السحب (4 إنج)',
      purposeAr: 'يعيد النفط الفائض مباشرةً إلى خط السحب قبل مضخة الروهر لتجنب ارتفاع الضغط والانفجار عند الإغلاق أو الضخ العالي.',
    },
    pipe_s3_hdr_to_direct_tanks_val: {
      labelAr: 'خط تغذية المسار المباشر من S3 للخزانات (8 إنج)',
      purposeAr: 'يمد الصمام اليدوي للخط المباشر بالنفط القادم من أسفل العازلة الثالثة (S3) بالجاذبية.',
    },
    pipe_s3_direct_to_tanks: {
      labelAr: 'الخط المباشر من العازلة S3 إلى الخزانات (8 إنج)',
      purposeAr: 'ينقل النفط مباشرةً من العازلة الثالثة إلى خزانات الجريان دون المرور بالمضخات الترددية أو الروهر، ويمر بجسر فوق خط العدادات لمنع التقاطع.',
    },
    pipe_pumps_hdr_to_export_val: {
      labelAr: 'خط دفع المضخات الترددية الرئيسي (8 إنج)',
      purposeAr: 'يجمع النفط المدفوع من المضخات الترددية A وB وC قبل صمام العزل الرئيسي.',
    },
    pipe_export_val_to_roher_merge: {
      labelAr: 'خط خروج المضخات نحو نقطة دمج الروهر (8 إنج)',
      purposeAr: 'ينقل النفط المدفوع من المضخات الترددية ليلتقي بخط إنتاج مضخة الروهر.',
    },
    pipe_export_val_to_dual_tee: {
      labelAr: 'الخط المشترك للمضخات والروهر نحو الموزع (8 إنج)',
      purposeAr: 'يوصل مجموع إنتاج المضخات الترددية والروهر إلى نقطة التوزيع بين العدادات والخزانات.',
    },
    pipe_dual_tee_to_meter_val: {
      labelAr: 'فرع التوزيع نحو صمام العدادات (8 إنج)',
      purposeAr: 'يوجه النفط من موزع المضخات شمالاً نحو صمام خط منظومة العدادات.',
    },
    pipe_dual_tee_to_tanks_val: {
      labelAr: 'فرع التوزيع نحو صمام الخزانات (8 إنج)',
      purposeAr: 'يوجه النفط من موزع المضخات شرقاً نحو صمام خط ملء خزانات الجريان.',
    },
    pipe_pumps_to_export_meter: {
      labelAr: 'خط المضخات إلى نقطة الدمج المشترك (8 إنج)',
      purposeAr: 'يحمل النفط المتجه إلى العدادات ليدمجه عند موزع المضخات مع الخط العائد من مضخات الخزانات.',
    },
    pipe_tanks_export_to_metering: {
      labelAr: 'خط عودة مضخات الخزانات إلى موزع المضخات (8 إنج)',
      purposeAr: 'ينقل النفط المصدَّر من مضخات الخزانات (P-102A/B) عودةً للالتقاء بخط العدادات عند موزع المضخات.',
    },
    pipe_merge_tee_to_meter: {
      labelAr: 'الخط الموحّد إلى منظومة العدادات (8 إنج)',
      purposeAr: 'يجمع تصدير المضخات والروهر مع عودة مضخات الخزانات ويمررها عبر خط واحد نحو عدادات التصدير.',
    },
    pipe_metering_feed_to_pd: {
      labelAr: 'خط دخول عداد التصدير الرئيسي',
      purposeAr: 'يدخل النفط الموحّد إلى عداد الإزاحة الإيجابية لحساب كمية الإنتاج المصدَّر بوحدة m³.',
    },
    pipe_export_meter_to_tiein: {
      labelAr: 'خط التصدير النهائي خارج المحطة',
      purposeAr: 'ينقل النفط بعد قياسه في منظومة العدادات إلى خط أنابيب التصدير الرئيسي.',
    },
    pipe_pumps_to_flow_tanks: {
      labelAr: 'خط دفع المضخات إلى خزانات الجريان (8 إنج)',
      purposeAr: 'ينقل النفط المدفوع من المضخات الترددية والروهر لملء خزانات الجريان A وB بموازاة الخط المباشر دون تقاطع معه.',
    },
    pipe_air_to_roher_pneumatic: {
      labelAr: 'إشارة مسيطر S3 (12813) إلى موزع صمامي الروهر',
      purposeAr: 'تنقل إشارة السيطرة الهوائية (3–15 psi) من مسيطر مستوى العازلة الثالثة (S3 · Masoneilan 12813) عبر صمام التحويل HV-AIR-RUHR لتغذية صمامي الروهر الهوائيين معاً.',
    },
    pipe_air_to_roher_prod_cv: {
      labelAr: 'إشارة مسيطر S3 إلى صمام إنتاج الروهر (ATO)',
      purposeAr: 'تغذي مشغّل صمام إنتاج الروهر الهوائي (Air-to-Open / مغلق اعتيادياً)؛ كلما زادت إشارة العازلة الثالثة فتح الصمام لتمرير النفط للتصدير.',
    },
    pipe_air_to_roher_recycle_cv: {
      labelAr: 'إشارة مسيطر S3 إلى صمام ريسايكل الروهر (ATC)',
      purposeAr: 'تغذي مشغّل صمام ريسايكل الروهر الهوائي (Air-to-Close / مفتوح اعتيادياً) بعكس صمام الإنتاج؛ كلما زادت إشارة العازلة الثالثة أغلق الصمام تدريجياً، ويفتح كلياً عند فقدان الإشارة.',
    },
    pipe_sig_lc_sep3_to_ruhr_air_v: {
      labelAr: 'إشارة مستوى العازلة S3 إلى صمام التحويل',
      purposeAr: 'تنقل إشارة 3–15 psi من مسيطر مستوى S3 (Masoneilan 12813) نحو صمام التحويل HV-AIR-RUHR.',
    },
    pipe_sig_ruhr_air_v_to_cv: {
      labelAr: 'إشارة صمام التحويل إلى غاز المضخات الترددية',
      purposeAr: 'تتحكم بصمام غاز المضخات الترددية (ATO)؛ وتنقطع تلقائياً عند تحويل الهواء نحو صمامي الروهر.',
    },
    pipe_sep3_gas_to_low_flare: {
      labelAr: 'خط غاز العازلة الثالثة إلى الفلير الواطئ',
      purposeAr: 'ينقل الغاز المحرر عند الضغط الجوي من العازلة S3 إلى مجمع الفلير الواطئ لحرقه بأمان.',
    },
    pipe_sep3_psv_to_low_flare: {
      labelAr: 'خط صمام أمان العازلة S3 إلى الفلير الواطئ',
      purposeAr: 'يفرغ الضغط الزائد من العازلة الثالثة مباشرةً نحو شعلة الفلير الواطئ عند فتح الـ PSV.',
    },
    pipe_pumps_gas_cv_to_hdr: {
      labelAr: 'خط غاز تشغيل المضخات الترددية',
      purposeAr: 'ينقل الغاز المنقّى من السكربر بعد صمام السيطرة إلى مجمع تغذية المضخات الترددية A وB وC.',
    },
    pipe_sump_to_texsteam: {
      labelAr: 'خط سحب مضخة تصريف المُعدة',
      purposeAr: 'ينقل المياه المجمعة في حوض التصريف (المُعدة) نحو مضخة Texsteam للتخلص منها.',
    },
  };

  if (exact[id]) return exact[id];

  // Reciprocating pump pipes
  const pMatch = /^pipe_(pump_[abc])_(suc_a|suc_b|dis|gas_in|gas_out)$/.exec(id);
  if (pMatch) {
    const pLetter = pMatch[1].slice(-1).toUpperCase();
    const kind = pMatch[2];
    const descMap: Record<string, { labelAr: string; purposeAr: string }> = {
      suc_a: {
        labelAr: `خط سحب المضخة الترددية ${pLetter} قبل الصمام`,
        purposeAr: `ينقل النفط من مجمع سحب العازلة S3 نحو صمام العزل اليدوي للمضخة الترددية ${pLetter}.`,
      },
      suc_b: {
        labelAr: `خط دخول النفط للمضخة الترددية ${pLetter}`,
        purposeAr: `يوصل النفط الخام من صمام العزل اليدوي إلى غرفة السحب في المضخة الترددية ${pLetter}.`,
      },
      dis: {
        labelAr: `خط دفع المضخة الترددية ${pLetter}`,
        purposeAr: `يحمل النفط المضغوط من مخرج المضخة الترددية ${pLetter} إلى مجمع الدفع الرئيسي (8 إنج).`,
      },
      gas_in: {
        labelAr: `خط غاز تشغيل المضخة الترددية ${pLetter}`,
        purposeAr: `يزود أسطوانة القيادة في المضخة ${pLetter} بالغاز الطبيعي لتشغيل المكبس أوتوماتيكياً.`,
      },
      gas_out: {
        labelAr: `خط غاز عادم المضخة الترددية ${pLetter}`,
        purposeAr: `يصرّف غاز العادم بعد تشغيل المضخة ${pLetter} بأمان نحو خط الفلير الواطئ.`,
      },
    };
    return descMap[kind];
  }

  // Valve-train inner pipes
  if (id.includes('roher_prod_train_p_byp')) {
    return {
      labelAr: 'مسار بايباس خط إنتاج الروهر (4 إنج)',
      purposeAr: 'يمرر نفط إنتاج الروهر يدوياً بالتوازي مع الصمام الهوائي أثناء الصيانة أو التشغيل اليدوي.',
    };
  }
  if (id.startsWith('roher_prod_train_p')) {
    return {
      labelAr: 'مسار صمام إنتاج الروهر الهوائي (4 إنج)',
      purposeAr: 'يوصل النفط عبر صمامَي العزل وصمام السيطرة الهوائي (ATO) المتجه نحو خط التصدير.',
    };
  }
  if (id.includes('roher_recycle_train_p_byp')) {
    return {
      labelAr: 'مسار بايباس خط ريسايكل الروهر (4 إنج)',
      purposeAr: 'يتيح فتح مسار الريسايكل يدوياً بالتوازي مع الصمام الهوائي لإرجاع النفط قبل سحب الروهر.',
    };
  }
  if (id.startsWith('roher_recycle_train_p')) {
    return {
      labelAr: 'مسار صمام ريسايكل الروهر الهوائي (4 إنج)',
      purposeAr: 'يرجع النفط الفائض عبر صمام السيطرة الهوائي (ATC) قبل سحب الروهر لحمايتها من الضغط العالي.',
    };
  }
  if (id.includes('_byp')) {
    return {
      labelAr: `خط المسار الجانبي (Bypass) — ${fromAr}`,
      purposeAr: `يمرر الجريان يدوياً بالتوازي مع صمام السيطرة أو العداد عند الصيانة؛ يُضبط بحذر لتجنب تغير مستوى العازلات.`,
    };
  }
  if (id.includes('comp_diesel')) {
    return {
      labelAr: 'خط دفع ضاغطة الديزل الاحتياطية',
      purposeAr: 'يزود خزان هواء السيطرة بالهواء المضغوط عند تعطل الضاغطتين الكهربائيتين أو انقطاع الكهرباء.',
    };
  }
  if (id.includes('comp_a') || id.includes('comp_b')) {
    const ch = id.includes('comp_a') ? 'A' : 'B';
    return {
      labelAr: `خط دفع الضاغطة الكهربائية ${ch}`,
      purposeAr: `ينقل الهواء المضغوط من الضاغطة الكهربائية ${ch} نحو خزان الهواء (5–7 بار) لتغذية أجهزة السيطرة.`,
    };
  }
  if (id.includes('water_seal') || id.includes('flare')) {
    return {
      labelAr: seg.fluidType === 'flare' ? 'خط غاز الحرق نحو الشعلة' : 'خط غاز نحو منظومة الفلير',
      purposeAr: `يوجه الغاز الفائض أو المفرَّغ من ${fromAr} نحو ${toAr} لحرقه بأمان مع منع ارتداد اللهب.`,
    };
  }
  if (id.includes('mov_00') || id.includes('strainer') || id.includes('p101') || id.includes('p102')) {
    return {
      labelAr: `خط منطقة مضخات الخزانات (${fromAr})`,
      purposeAr: `ينقل النفط الخام بين ${fromAr} و${toAr} ضمن منظومة سحب وتعزيز وتصدير خزانات الجريان.`,
    };
  }

  const fluidTitleMap: Record<FluidType, string> = {
    oil: 'أنبوب نفط خام',
    gas: 'أنبوب غاز طبيعي',
    water: 'أنبوب تصريف مياه',
    air: 'أنبوب هواء الآلات',
    flare: 'أنبوب غاز الحرق (الفلير)',
    chemical: 'أنبوب مواد كيميائية',
    pneumatic_signal: 'أنبوب إشارة هوائية (3–15 psi)',
  };
  const fluidPurposeMap: Record<FluidType, string> = {
    oil: `ينقل النفط الخام من ${fromAr} إلى ${toAr} ضمن دورة الإنتاج والمعالجة في المحطة.`,
    gas: `ينقل الغاز الطبيعي المصاحب أو غاز التشغيل من ${fromAr} إلى ${toAr}.`,
    water: `يصرّف المياه والرواسب المفصولة من ${fromAr} إلى ${toAr}.`,
    air: `يوصل هواء الآلات والسيطرة المضغوط من ${fromAr} إلى ${toAr}.`,
    flare: `يوجه الغاز الزائد أو غاز الأمان من ${fromAr} إلى ${toAr} لحرقه بأمان.`,
    chemical: `يحمل المواد الكيميائية المعالجة من ${fromAr} إلى ${toAr}.`,
    pneumatic_signal: `ينقل إشارة الضغط الهوائي (3–15 psi) من ${fromAr} إلى ${toAr} للتحكم بنسبة فتحة الصمام.`,
  };

  return {
    labelAr: seg.labelAr || `${fluidTitleMap[seg.fluidType]}`,
    purposeAr: fluidPurposeMap[seg.fluidType],
  };
}

function resolveArabicPipeMeta(
  seg: PipeSegment,
  fromNozzle: NozzlePort,
  toNozzle: NozzlePort,
): PipeSelectionInfo {
  const fromAr = seg.fromAr || resolveOwnerNameAr(fromNozzle.ownerId);
  const toAr = seg.toAr || resolveOwnerNameAr(toNozzle.ownerId);
  const { labelAr, purposeAr } = resolvePipeLabelAndPurpose(seg, fromAr, toAr);
  const sizeAr = resolvePipeSizeAr(seg.radius, seg.fluidType);

  return {
    id: seg.id,
    labelAr: seg.labelAr || labelAr,
    fromAr,
    toAr,
    fluidType: seg.fluidType,
    sizeAr,
    purposeAr,
  };
}

interface BuiltPipeRecord {
  segment: PipeSegment;
  startPoint: THREE.Vector3;
  endPoint: THREE.Vector3;
}

export class PipingGraphBuilder {
  private nozzles = new Map<string, NozzlePort>();
  private segments: PipeSegment[] = [];
  private builtRecords: BuiltPipeRecord[] = [];
  private pipePaths: PipePathRecord[] = [];
  private pipeMaterialMap: Record<FluidType, THREE.MeshStandardMaterial>;
  private sleeperPositions: THREE.Vector3[] = [];
  private riserSupportTargets: { pos: THREE.Vector3; height: number }[] = [];

  constructor(private materials: StationMaterials) {
    this.pipeMaterialMap = {
      oil: materials.pipeOil,
      gas: materials.pipeGas,
      water: materials.pipeWater,
      air: materials.pipeAir,
      flare: materials.pipeFlare,
      chemical: materials.pipeChemical,
      pneumatic_signal: materials.copperTube,
    };
  }

  registerNozzle(port: NozzlePort): NozzlePort {
    if (this.nozzles.has(port.id)) {
      throw new Error(`Duplicate nozzle ID registered: ${port.id}`);
    }
    this.nozzles.set(port.id, {
      ...port,
      worldPos: port.worldPos.clone(),
      direction: port.direction.clone().normalize(),
      requiredConnected: port.requiredConnected ?? true,
    });
    return port;
  }

  getNozzle(id: string): NozzlePort | undefined {
    return this.nozzles.get(id);
  }

  addPipe(segment: PipeSegment): void {
    this.segments.push({
      ...segment,
      waypoints: segment.waypoints?.map((p) => p.clone()),
    });
  }

  /**
   * Generates orthogonal 90-degree path points starting strictly at fromPos and ending strictly at toPos.
   */
  private computeOrthogonalPoints(
    from: NozzlePort,
    to: NozzlePort,
    waypoints?: THREE.Vector3[],
  ): THREE.Vector3[] {
    const raw: THREE.Vector3[] = [from.worldPos.clone()];
    if (waypoints && waypoints.length > 0) {
      for (const wp of waypoints) {
        raw.push(wp.clone());
      }
    } else {
      // Automatic 90-degree orthogonal routing if no explicit waypoints given
      const a = from.worldPos;
      const b = to.worldPos;
      if (Math.abs(a.y - b.y) > 0.01) {
        raw.push(new THREE.Vector3(a.x, b.y, a.z));
      }
      if (Math.abs(a.x - b.x) > 0.01 && Math.abs(a.z - b.z) > 0.01) {
        raw.push(new THREE.Vector3(b.x, b.y, a.z));
      }
    }
    raw.push(to.worldPos.clone());

    // Deduplicate near-identical consecutive points
    const cleaned: THREE.Vector3[] = [];
    for (const pt of raw) {
      if (cleaned.length === 0 || cleaned[cleaned.length - 1].distanceTo(pt) > 0.005) {
        cleaned.push(pt);
      }
    }

    // Ensure every consecutive segment is strictly axis-aligned (insert orthogonal bridge if diagonal)
    const ortho: THREE.Vector3[] = [cleaned[0]];
    for (let i = 1; i < cleaned.length; i++) {
      const prev = ortho[ortho.length - 1];
      const curr = cleaned[i];
      const dx = Math.abs(curr.x - prev.x);
      const dy = Math.abs(curr.y - prev.y);
      const dz = Math.abs(curr.z - prev.z);

      const nonZeroAxes = (dx > 0.005 ? 1 : 0) + (dy > 0.005 ? 1 : 0) + (dz > 0.005 ? 1 : 0);
      if (nonZeroAxes <= 1) {
        ortho.push(curr);
      } else {
        let cursor = prev.clone();
        if (dx > 0.005) {
          cursor = new THREE.Vector3(curr.x, cursor.y, cursor.z);
          if (cursor.distanceTo(curr) > 0.005) ortho.push(cursor.clone());
        }
        if (dz > 0.005) {
          cursor = new THREE.Vector3(cursor.x, cursor.y, curr.z);
          if (cursor.distanceTo(curr) > 0.005) ortho.push(cursor.clone());
        }
        if (dy > 0.005) {
          cursor = new THREE.Vector3(cursor.x, curr.y, cursor.z);
          if (cursor.distanceTo(curr) > 0.005) ortho.push(cursor.clone());
        }
        ortho.push(curr);
      }
    }

    // Remove collinear middle points
    const finalPts: THREE.Vector3[] = [];
    for (let i = 0; i < ortho.length; i++) {
      if (i === 0 || i === ortho.length - 1) {
        finalPts.push(ortho[i]);
      } else {
        const prev = finalPts[finalPts.length - 1];
        const curr = ortho[i];
        const next = ortho[i + 1];
        const v1 = new THREE.Vector3().subVectors(curr, prev).normalize();
        const v2 = new THREE.Vector3().subVectors(next, curr).normalize();
        if (v1.dot(v2) < 0.999) {
          finalPts.push(curr);
        }
      }
    }
    return finalPts;
  }

  buildAllPipes(parent: THREE.Group, isSoftwareGl: boolean): VerificationResult {
    const pipesGroup = new THREE.Group();
    pipesGroup.name = 'PipingNetwork';
    parent.add(pipesGroup);

    const up = new THREE.Vector3(0, 1, 0);
    const collarGeoCache = new Map<string, THREE.CylinderGeometry>();

    const getCollarGeo = (r: number) => {
      const key = r.toFixed(3);
      if (!collarGeoCache.has(key)) {
        collarGeoCache.set(key, new THREE.CylinderGeometry(r * 1.48, r * 1.48, 0.06, 12));
      }
      return collarGeoCache.get(key)!;
    };

    for (const seg of this.segments) {
      const fromNozzle = this.nozzles.get(seg.fromNozzleId);
      const toNozzle = this.nozzles.get(seg.toNozzleId);

      if (!fromNozzle || !toNozzle) {
        // Record unbuilt broken segment so verifyPipingGraph catches and reports it
        this.builtRecords.push({
          segment: seg,
          startPoint: new THREE.Vector3(NaN, NaN, NaN),
          endPoint: new THREE.Vector3(NaN, NaN, NaN),
        });
        continue;
      }

      const pts = this.computeOrthogonalPoints(fromNozzle, toNozzle, seg.waypoints);
      const mat = this.pipeMaterialMap[seg.fluidType];
      const radialSegs = seg.fluidType === 'pneumatic_signal' ? 6 : 10;
      const pipeGroup = new THREE.Group();
      pipeGroup.name = seg.id;
      const pipeInfo = resolveArabicPipeMeta(seg, fromNozzle, toNozzle);
      pipeGroup.userData.pipeId = seg.id;
      pipeGroup.userData.pipeInfo = pipeInfo;

      // Compute elbow trim distances for smooth 90-degree elbows
      const trimStart: number[] = new Array(pts.length - 1).fill(0);
      const trimEnd: number[] = new Array(pts.length - 1).fill(0);

      for (let i = 1; i < pts.length - 1; i++) {
        const lenIn = pts[i].distanceTo(pts[i - 1]);
        const lenOut = pts[i + 1].distanceTo(pts[i]);
        const bendR = Math.min(lenIn * 0.36, lenOut * 0.36, seg.radius * 2.8);
        if (bendR > 0.015) {
          trimEnd[i - 1] = bendR;
          trimStart[i] = bendR;

          const dirIn = new THREE.Vector3().subVectors(pts[i], pts[i - 1]).normalize();
          const dirOut = new THREE.Vector3().subVectors(pts[i + 1], pts[i]).normalize();
          const pA = pts[i].clone().addScaledVector(dirIn, -bendR);
          const pB = pts[i].clone().addScaledVector(dirOut, bendR);

          const curve = new THREE.QuadraticBezierCurve3(pA, pts[i].clone(), pB);
          const elbowGeo = new THREE.TubeGeometry(curve, 6, seg.radius, radialSegs, false);
          const elbowMesh = new THREE.Mesh(elbowGeo, mat);
          if (!isSoftwareGl && seg.radius >= 0.05) elbowMesh.castShadow = true;
          elbowMesh.receiveShadow = true;
          pipeGroup.add(elbowMesh);
        }
      }

      // Straight cylindrical runs between trimmed endpoints
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const fullLen = a.distanceTo(b);
        const dir = new THREE.Vector3().subVectors(b, a).normalize();
        const segLen = fullLen - trimStart[i] - trimEnd[i];
        if (segLen <= 0.002) continue;

        const mid = a
          .clone()
          .addScaledVector(dir, trimStart[i] + segLen * 0.5);
        const geo = new THREE.CylinderGeometry(seg.radius, seg.radius, segLen, radialSegs);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(mid);
        mesh.quaternion.setFromUnitVectors(up, dir);
        if (!isSoftwareGl && seg.radius >= 0.05) mesh.castShadow = true;
        mesh.receiveShadow = true;
        pipeGroup.add(mesh);

        if (seg.radius < 0.14) {
          const hitR = Math.max(seg.radius * 2.1, 0.14);
          const hitMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(hitR, hitR, segLen, 6),
            PIPE_HIT_MATERIAL,
          );
          hitMesh.position.copy(mid);
          hitMesh.quaternion.setFromUnitVectors(up, dir);
          hitMesh.userData.skipHighlight = true;
          pipeGroup.add(hitMesh);
        }

        // Register sleeper / riser supports for realistic ground/elevated anchoring
        const isHorizontal = Math.abs(dir.y) < 0.1;
        if (
          seg.fluidType !== 'pneumatic_signal' &&
          isHorizontal &&
          mid.y >= 0.18 &&
          mid.y <= 0.72 &&
          segLen > 1.8
        ) {
          const count = Math.max(1, Math.floor(segLen / 3.8));
          for (let s = 1; s <= count; s++) {
            const t = s / (count + 1);
            const sp = new THREE.Vector3().lerpVectors(a, b, t);
            this.sleeperPositions.push(sp);
          }
        }
        if (
          seg.fluidType !== 'pneumatic_signal' &&
          Math.abs(dir.y) > 0.9 &&
          fullLen > 2.2
        ) {
          this.riserSupportTargets.push({
            pos: new THREE.Vector3(a.x, 0, a.z),
            height: Math.max(a.y, b.y) - 0.2,
          });
        }
      }

      // Flanged connection collars at both nozzle interfaces (for process pipes)
      if (pts.length >= 2 && seg.fluidType !== 'pneumatic_signal' && seg.radius >= 0.03) {
        const dirStart = new THREE.Vector3().subVectors(pts[1], pts[0]);
        if (dirStart.lengthSq() > 1e-6) {
          dirStart.normalize();
          const collarStart = new THREE.Mesh(getCollarGeo(seg.radius), this.materials.flangeSteel);
          collarStart.position.copy(pts[0]).addScaledVector(dirStart, 0.03);
          collarStart.quaternion.setFromUnitVectors(up, dirStart);
          pipeGroup.add(collarStart);
        }

        const dirEnd = new THREE.Vector3().subVectors(
          pts[pts.length - 1],
          pts[pts.length - 2],
        );
        if (dirEnd.lengthSq() > 1e-6) {
          dirEnd.normalize();
          const collarEnd = new THREE.Mesh(getCollarGeo(seg.radius), this.materials.flangeSteel);
          collarEnd.position.copy(pts[pts.length - 1]).addScaledVector(dirEnd, -0.03);
          collarEnd.quaternion.setFromUnitVectors(up, dirEnd);
          pipeGroup.add(collarEnd);
        }
      }

      pipeGroup.traverse((child) => {
        child.userData.pipeId = seg.id;
        child.userData.pipeInfo = pipeInfo;
      });
      pipesGroup.add(pipeGroup);
      this.builtRecords.push({
        segment: seg,
        startPoint: pts[0].clone(),
        endPoint: pts[pts.length - 1].clone(),
      });

      const segmentLengths: number[] = [];
      let totalLength = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const len = pts[i].distanceTo(pts[i + 1]);
        segmentLengths.push(len);
        totalLength += len;
      }
      if (totalLength > 0.05) {
        this.pipePaths.push({
          id: seg.id,
          fluidType: seg.fluidType,
          points: pts.map((p) => p.clone()),
          totalLength,
          segmentLengths,
        });
      }
    }

    // Build instanced pipe sleepers & riser stanchions so no pipe floats in mid-air
    this.buildPipeSupports(pipesGroup, isSoftwareGl);

    return this.verifyPipingGraph();
  }

  private buildPipeSupports(parent: THREE.Group, isSoftwareGl: boolean): void {
    // Deduplicate nearby sleeper locations along X/Z grid
    const uniqueSleepers: THREE.Vector3[] = [];
    for (const sp of this.sleeperPositions) {
      const exists = uniqueSleepers.some(
        (u) => Math.hypot(u.x - sp.x, u.z - sp.z) < 1.15 && Math.abs(u.y - sp.y) < 0.25,
      );
      if (!exists) uniqueSleepers.push(sp);
    }

    if (uniqueSleepers.length > 0) {
      const sleeperGeo = new THREE.BoxGeometry(0.9, 0.28, 0.26);
      const inst = new THREE.InstancedMesh(
        sleeperGeo,
        this.materials.concreteDark,
        uniqueSleepers.length,
      );
      const dummy = new THREE.Object3D();
      uniqueSleepers.forEach((sp, idx) => {
        const h = Math.max(0.18, sp.y - 0.14);
        dummy.position.set(sp.x, h * 0.5, sp.z);
        dummy.scale.set(1, h / 0.28, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.receiveShadow = true;
      if (!isSoftwareGl) inst.castShadow = true;
      parent.add(inst);
    }

    // Steel stanchions for vertical risers (e.g. Sep 3 oil & gas risers)
    for (const r of this.riserSupportTargets) {
      if (r.height <= 1.0) continue;
      const stanchion = new THREE.Group();
      const postGeo = new THREE.BoxGeometry(0.14, r.height, 0.14);
      const post = new THREE.Mesh(postGeo, this.materials.steelStruct);
      post.position.set(r.pos.x + 0.32, r.height * 0.5, r.pos.z);
      if (!isSoftwareGl) post.castShadow = true;
      stanchion.add(post);

      const foot = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.22, 0.45),
        this.materials.concreteDark,
      );
      foot.position.set(r.pos.x + 0.32, 0.11, r.pos.z);
      stanchion.add(foot);

      // Clamp brackets every 1.6m
      for (let y = 1.4; y < r.height; y += 1.6) {
        const arm = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.08, 0.16),
          this.materials.steelDark,
        );
        arm.position.set(r.pos.x + 0.16, y, r.pos.z);
        stanchion.add(arm);
      }
      parent.add(stanchion);
    }
  }

  verifyPipingGraph(): VerificationResult {
    const looseEnds: LooseEndInfo[] = [];
    const connectedNozzles = new Set<string>();
    const tolerance = 0.002;
    let verifiedPipes = 0;

    for (const rec of this.builtRecords) {
      const { segment, startPoint, endPoint } = rec;
      const fromNozzle = this.nozzles.get(segment.fromNozzleId);
      const toNozzle = this.nozzles.get(segment.toNozzleId);
      let pipeOk = true;

      if (!fromNozzle) {
        pipeOk = false;
        looseEnds.push({
          pipeId: segment.id,
          pipeLabel: segment.label,
          end: 'start',
          nozzleId: segment.fromNozzleId,
          reason: 'فوهة البداية غير معرفة في السجل',
        });
      } else {
        connectedNozzles.add(fromNozzle.id);
        const dist = startPoint.distanceTo(fromNozzle.worldPos);
        if (Number.isNaN(dist) || dist > tolerance) {
          pipeOk = false;
          looseEnds.push({
            pipeId: segment.id,
            pipeLabel: segment.label,
            end: 'start',
            nozzleId: fromNozzle.id,
            reason: 'نهاية البداية غير ملتصقة بالفوهة',
            distance: dist,
          });
        }
      }

      if (!toNozzle) {
        pipeOk = false;
        looseEnds.push({
          pipeId: segment.id,
          pipeLabel: segment.label,
          end: 'end',
          nozzleId: segment.toNozzleId,
          reason: 'فوهة النهاية غير معرفة في السجل',
        });
      } else {
        connectedNozzles.add(toNozzle.id);
        const dist = endPoint.distanceTo(toNozzle.worldPos);
        if (Number.isNaN(dist) || dist > tolerance) {
          pipeOk = false;
          looseEnds.push({
            pipeId: segment.id,
            pipeLabel: segment.label,
            end: 'end',
            nozzleId: toNozzle.id,
            reason: 'نهاية الأنبوب غير ملتصقة بالفوهة',
            distance: dist,
          });
        }
      }

      if (pipeOk) verifiedPipes++;
    }

    const unconnectedRequiredNozzles: string[] = [];
    for (const [id, nozzle] of this.nozzles.entries()) {
      if (nozzle.requiredConnected && !connectedNozzles.has(id)) {
        unconnectedRequiredNozzles.push(`${id} (${nozzle.label})`);
      }
    }

    const isValid = looseEnds.length === 0 && unconnectedRequiredNozzles.length === 0;

    const summaryLines = [
      `إجمالي الفوهات المسجلة (Nozzles): ${this.nozzles.size}`,
      `إجمالي مسارات الأنابيب (Pipes & Tubing): ${this.segments.length}`,
      `المسارات الموصولة بدقة (< 2mm): ${verifiedPipes} / ${this.segments.length}`,
      `النهايات السائبة (Loose Ends): ${looseEnds.length}`,
      `الفوهات المطلوبة غير الموصولة: ${unconnectedRequiredNozzles.length}`,
    ];

    console.group('=== [محطة النور] نتيجة دالة التحقق من توصيل الأنابيب ===');
    summaryLines.forEach((l) => console.log(l));
    if (looseEnds.length > 0) {
      console.warn('Loose Ends Detected:', looseEnds);
    }
    if (unconnectedRequiredNozzles.length > 0) {
      console.warn('Unconnected Required Nozzles:', unconnectedRequiredNozzles);
    }
    if (isValid) {
      console.log('✅ النتيجة: 100% جميع الأنابيب وإشارات الهواء ملتصقة بفوهات حقيقية بدون أي نهاية سائبة.');
    }
    console.groupEnd();

    return {
      isValid,
      totalNozzles: this.nozzles.size,
      totalPipes: this.segments.length,
      verifiedPipes,
      looseEnds,
      unconnectedRequiredNozzles,
      summaryLines,
    };
  }

  getPipePaths(): PipePathRecord[] {
    return this.pipePaths;
  }
}
