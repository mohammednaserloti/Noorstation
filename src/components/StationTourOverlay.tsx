import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Compass, Pause, Play, X } from 'lucide-react';
import { CameraPresetId } from '../scene/types';

export interface TourStop {
  presetId: CameraPresetId;
  titleAr: string;
  descAr: string;
}

export const STATION_TOUR_STOPS: TourStop[] = [
  {
    presetId: 'overview',
    titleAr: '1) نظرة شاملة على محطة نور',
    descAr: 'المحطة تضم مراحل عزل الغاز عن النفط، المانيفولد، المضخات الترددية، الخزانات، الفلير، ومحطة الطاقة.',
  },
  {
    presetId: 'manifold',
    titleAr: '2) المانيفولد (Manifold)',
    descAr: 'يستقبل الآبار القادمة من الحقل ويوجه كل بئر إما إلى عازلة الاختبار أو إلى خط الإنتاج الرئيسي (S1).',
  },
  {
    presetId: 'sep_test',
    titleAr: '3) عازلة الاختبار (Test Separator)',
    descAr: 'تُستخدم لقياس إنتاج بئر واحد بدقة عبر عداد PD قبل خلط نفطه ويا الإنتاج الرئيسي.',
  },
  {
    presetId: 'sep_1',
    titleAr: '4) العازلة الأولى (S1 — ضغط عالي)',
    descAr: 'تستلم النفط الخام بضغط عالي (~10 kg/cm²) وتفصل الكمية الأكبر من الغاز نحو السكربر والفلير العالي.',
  },
  {
    presetId: 'sep_2',
    titleAr: '5) العازلة الثانية (S2 — ضغط متوسط)',
    descAr: 'تنقل النفط من S1 بضغط متوسط (~5 kg/cm²) لفصل الغازات الخفيفة الإضافية بأمان.',
  },
  {
    presetId: 'sep_3',
    titleAr: '6) العازلة الثالثة (S3 — ضغط جوي)',
    descAr: 'مرفوعة لتأمين سحب ممتاز للمضخات الترددية؛ مسيطر المستوى يتحكم بسرعة المضخات تلقائياً.',
  },
  {
    presetId: 'pumps_sump',
    titleAr: '7) المضخات الترددية والمُعدة',
    descAr: 'تعمل بالغاز المنظّم لدفع النفط نحو الخزانات، وبقربها حفرة المُعدة لتصريف السوائل المتجمعة.',
  },
  {
    presetId: 'tank_pumps',
    titleAr: '8) مضخات الخزانات ومنظومة PLC',
    descAr: 'مضخات الدفع والتدوير وصمامات MOV الكهربائية التي تُدار من شاشة السيطرة PLC بالبناية.',
  },
  {
    presetId: 'electrical_air',
    titleAr: '9) الكهرباء وهواء الأجهزة',
    descAr: 'تؤمّن الطاقة وهواء الأجهزة (20 psi) الضروري لعمل كل الصمامات والمسيطرات الهوائية بالمحطة.',
  },
  {
    presetId: 'power_station',
    titleAr: '10) محطة الطاقة (Power Station)',
    descAr: 'توفر التغذية الكهربائية والمولدات الاحتياطية ولوحات القواطع الرئيسية للمحطة بالكامل.',
  },
  {
    presetId: 'muster_point',
    titleAr: '11) نقطة التجمع والسلامة',
    descAr: 'نقطة التجمع الآمنة عند أي حالة طوارئ أو تسرب غاز H2S — راقب اتجاه كيس الريح دائماً.',
  },
];

interface StationTourOverlayProps {
  open: boolean;
  stepIndex: number;
  playing: boolean;
  onChangeStep: (nextIndex: number) => void;
  onTogglePlaying: () => void;
  onClose: () => void;
}

export const StationTourOverlay: React.FC<StationTourOverlayProps> = ({
  open,
  stepIndex,
  playing,
  onChangeStep,
  onTogglePlaying,
  onClose,
}) => {
  useEffect(() => {
    if (!open || !playing) return;
    const timer = window.setInterval(() => {
      onChangeStep((stepIndex + 1) % STATION_TOUR_STOPS.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [open, playing, stepIndex, onChangeStep]);

  if (!open) return null;
  const current = STATION_TOUR_STOPS[stepIndex] ?? STATION_TOUR_STOPS[0];

  return (
    <div
      dir="rtl"
      className="pointer-events-auto fixed top-[64px] left-1/2 -translate-x-1/2 z-30 w-[min(460px,calc(100vw-20px))] rounded-2xl border border-amber-400/75 bg-stone-950/94 p-3 text-stone-100 shadow-2xl space-y-2"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="h-4 w-4 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-black text-amber-200 truncate">
              {current.titleAr}
            </div>
            <div className="text-[10px] text-stone-400">
              جولة تعريفية · محطة {stepIndex + 1} من {STATION_TOUR_STOPS.length}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-800 text-stone-300 hover:bg-red-900/70 hover:text-white cursor-pointer"
          aria-label="إنهاء الجولة"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="text-[11px] sm:text-xs text-stone-200 leading-relaxed">
        {current.descAr}
      </p>

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => onChangeStep((stepIndex - 1 + STATION_TOUR_STOPS.length) % STATION_TOUR_STOPS.length)}
          className="flex min-h-[34px] items-center gap-1 rounded-xl border border-stone-700 bg-stone-900 px-3 text-xs font-bold text-stone-200 hover:bg-stone-800 cursor-pointer"
        >
          <ChevronRight className="h-3.5 w-3.5" />
          <span>السابق</span>
        </button>

        <button
          type="button"
          onClick={onTogglePlaying}
          className={`flex min-h-[34px] items-center gap-1 rounded-xl px-3.5 text-xs font-black cursor-pointer ${
            playing
              ? 'bg-stone-800 text-amber-300 border border-amber-500/50'
              : 'bg-amber-500 text-stone-950 hover:bg-amber-400'
          }`}
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{playing ? 'إيقاف مؤقت' : 'متابعة الجولة'}</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeStep((stepIndex + 1) % STATION_TOUR_STOPS.length)}
          className="flex min-h-[34px] items-center gap-1 rounded-xl border border-stone-700 bg-stone-900 px-3 text-xs font-bold text-stone-200 hover:bg-stone-800 cursor-pointer"
        >
          <span>التالي</span>
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
