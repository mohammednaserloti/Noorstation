export interface StationUpdateNote {
  id: string;
  category: string;
  title: string;
  detail: string;
  highlights?: string[];
}

export const APP_UPDATE_VERSION = '2026.12.26.3';
export const APP_UPDATE_DATE_AR = '26 ديسمبر 2026';
export const APP_UPDATE_TITLE_AR = 'أبرز التحديثات الجديدة';
export const APP_UPDATE_SUMMARY_AR = 'تحسينات في السرعة والبحث والمنبه وغرفة الـ PLC والروهر.';
export const UPDATE_NOTICE_STORAGE_KEY = 'noor_simu_seen_update_version';
export const OTA_MODAL_SEEN_STORAGE_KEY = 'noor_simu_seen_ota_modal_version';
export const APK_NOTICE_SEEN_STORAGE_KEY = 'noor_simu_seen_apk_notice_v1';
/**
 * Optional direct download link (https://...) for the latest Android APK
 * (e.g. GitHub Releases or Google Drive). Leave empty to show text notice only.
 */
export const APK_DOWNLOAD_URL: string =
  'https://drive.google.com/file/d/1JhkHXORzeULMkkYuLERA2W0qVfu3d0NF/view?usp=drivesdk';
export const APK_REQUIRED_NOTICE_AR: string =
  'نزّل أحدث نسخة APK وثبّتها فوق القديمة لتفعيل صوت المنبه والإشعارات بالخلفية وتقليل حجم التطبيق.';

export const STATION_UPDATE_NOTES: StationUpdateNote[] = [
  {
    id: 'whats_new_20261226_3',
    category: 'الجديد',
    title: 'السرعة والبحث والمنبه',
    detail: '',
    highlights: [
      'بحث سريع وفوري في منتصف الشاشة',
      'تخفيف ثقل التطبيق وتقليل حجم التحديثات',
      'إصلاح صوت منبّه بصمة الدوام',
      'ظهور رسالة التحديث تلقائياً عند صدور نسخة جديدة',
    ],
  },
  {
    id: 'station_plc_roher_20261226_2',
    category: 'المحطة وPLC',
    title: 'تحديثات المحطة والغرف',
    detail: '',
    highlights: [
      'إعادة تصميم ربط مضخة الروهر وخطوط الإنتاج والريسايكل',
      'إزالة التقاطعات الوهمية في خطوط الخزانات والتصدير',
      'تلوين المضخة B والروهر بالرمادي وغرف غاز المضخات مربعة',
      'أسماء الأنابيب وتفاصيلها بالعربي عند الضغط على السهم',
      'بناية الدقيقة الواقعية (حاسوبان PLC، بنل ببابين أماماً وخلفاً، وبطارية UPS سوداء)',
      'تقسيم نافذتي الـ PLC والبطاريات إلى: التفاصيل والمعلومات / التحكم',
      'دليل المكونات والرموز داخل نافذة البحث',
      'محاكاة الشمس والقمر والنجوم حسب الوقت',
    ],
  },
  {
    id: 'notifications_lights_20261226',
    category: 'سابقاً',
    title: 'الإشعارات والإنارة ومنبه البصمة',
    detail: '',
    highlights: [
      'إشعارات OneSignal الفورية بالخلفية',
      'إنارة شوارع وسقيفة واقعية وأعمدة كل 50 متراً',
      'تلوين خزان الإطفاء بالأزرق',
      'منبه بصمة الدوام (يومي أو شفتات)',
    ],
  },
];

export const PREVIOUS_UPDATE_NOTES_VERSION = '2026.12.3';

export const PREVIOUS_UPDATE_NOTES: StationUpdateNote[] = [
  {
    id: 'prev_tanks_ups',
    category: 'المحطة',
    title: 'تكبير الخزانات ودخول جملون Power Station',
    detail: 'خزانات الجريان بالرمادي، محاكاة بطارية UPS، ولوحة المغذيات.',
  },
  {
    id: 'prev_bypass_drain',
    category: 'المحاكاة',
    title: 'تفريغ العازلة عند فتح الباي باص',
    detail: 'محاكاة كاملة لتفريغ العازلة وإنذاراتها وتأثيرها على الفلير.',
  },
  {
    id: 'prev_calibration',
    category: 'المعايرة',
    title: 'المعايرة الميدانية وربط المسيطرات',
    detail: 'ربط Fisher 3582 و4160/4150K وغرفة الطوافة وصمام الأمان PSV.',
  },
];
