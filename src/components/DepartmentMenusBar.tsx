import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  Cog,
  Droplets,
  Flame,
  Gauge,
  LayoutGrid,
  Power,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Wrench,
  Zap,
} from 'lucide-react';
import { CameraPresetId, SimulationState } from '../scene/types';
import { setManualValveOpening } from '../simulation/stationSimulation';

export type DepartmentId = 'production' | 'control' | 'electrical' | 'mechanical';

interface DepartmentMenusBarProps {
  sim: SimulationState;
  onUpdateSim: (updater: (prev: SimulationState) => SimulationState) => void;
  onFocusEquipment: (equipmentId: string) => void;
  onGoToPreset: (preset: CameraPresetId) => void;
  onNotifyTask: (msg: string) => void;
  onRequestResetStation?: () => void;
}

interface TaskItem {
  id: string;
  labelAr: string;
  subAr: string;
  badge?: string;
  run: () => void;
}

export const DepartmentMenusBar: React.FC<DepartmentMenusBarProps> = ({
  sim,
  onUpdateSim,
  onFocusEquipment,
  onGoToPreset,
  onNotifyTask,
  onRequestResetStation,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedDept, setSelectedDept] = useState<DepartmentId | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const departments: {
    id: DepartmentId;
    labelAr: string;
    icon: React.ReactNode;
    accentClass: string;
    tasks: TaskItem[];
  }[] = [
    {
      id: 'production',
      labelAr: 'الإنتاج',
      icon: <Droplets className="h-3.5 w-3.5 text-amber-400" />,
      accentClass: 'border-amber-700/70 text-amber-200',
      tasks: [
        {
          id: 'prod_manifold',
          labelAr: 'إدارة صمامات الآبار على المني فولد (18 بئر)',
          subAr: 'صمامان لكل بئر: صمام لخط Test وصمام لخط S1',
          run: () => {
            onGoToPreset('manifold');
            onFocusEquipment('manifold');
            onNotifyTask('كل بئر يملك صمامين على المني فولد (صمام Test وصمام S1).');
          },
        },
        {
          id: 'prod_test_line',
          labelAr: sim.testActive ? 'عزل خط عازلة الاختبار (Test)' : 'تفعيل خط عازلة الاختبار (Test)',
          subAr: 'تشغيل أو عزل Test وعداد PD Meter على خرج النفط',
          badge: sim.testActive ? 'فعّال' : 'معزول',
          run: () => {
            const nextVal = !sim.testActive;
            onUpdateSim((p) => ({ ...p, testActive: nextVal }));
            onFocusEquipment('sep_test');
            onNotifyTask(
              nextVal
                ? 'تم تفعيل خط عازلة الاختبار Test وعداد PD Meter.'
                : 'تم عزل خط الاختبار وتوجيه الإنتاج إلى S1 مباشرة.',
            );
          },
        },
        {
          id: 'prod_sep3',
          labelAr: 'مراقبة العازلة الثالثة (S3) ومبين المستوى',
          subAr: 'التحقق من مستوى 15/60 وضغط 0 kg/cm² وتغذية المضخات',
          run: () => {
            onGoToPreset('sep_3');
            onFocusEquipment('sep_3');
            onNotifyTask('تم التركيز على العازلة S3 (المستوى الاعتيادي 15/60).');
          },
        },
        {
          id: 'prod_drain',
          labelAr: 'تصريف السوائل من السكربر والمعدة',
          subAr: 'فتح صمام Drain أسفل السكربر ومراقبة حوض المعدة',
          badge: sim.scrubberDrainOpen ? 'مفتوح' : 'مغلق',
          run: () => {
            onUpdateSim((p) =>
              setManualValveOpening(p, 'scrubber_drain_valve', p.scrubberDrainOpen ? 0 : 1),
            );
            onFocusEquipment('scrubber');
            onNotifyTask('تم تبديل صمام تصريف السكربر نحو حوض المعدة.');
          },
        },
        {
          id: 'prod_flare',
          labelAr: 'تفقد الفلير العالي والواطئ والتحكم بالشعلة',
          subAr: 'العالي يستقبل غاز Test/S1/S2 وPSV، والواطئ يستقبل السكربر وS3 والمضخات',
          badge: sim.highFlareLit || sim.lowFlareLit ? 'مشتعل' : 'مطفأ',
          run: () => {
            onGoToPreset('flare');
            onFocusEquipment('high_flare');
            onNotifyTask('يمكنك تشغيل أو إطفاء الفلير العالي والواطئ من تبويب «تحكم».');
          },
        },
        {
          id: 'prod_muster',
          labelAr: 'نقطة التجمع الآمنة (طوارئ H₂S والخطر)',
          subAr: 'أسفل خلف المولدات بمسافة لا تقل عن 200 متر — اهرب بإتجاه الهواء',
          badge: '≥ 200m',
          run: () => {
            onGoToPreset('muster_point');
            onFocusEquipment('muster_point');
            onNotifyTask('عند تسرب الغاز أو الخطر: اهرب بإتجاه الهواء نحو نقطة التجمع خلف المولدات.');
          },
        },
      ],
    },
    {
      id: 'control',
      labelAr: 'السيطرة والنظم',
      icon: <Sliders className="h-3.5 w-3.5 text-sky-400" />,
      accentClass: 'border-sky-700/70 text-sky-200',
      tasks: [
        {
          id: 'ctrl_wet_cal',
          labelAr: 'معايرة المستوى بالگاز (Fisher 2502 / 2503)',
          subAr: 'أهم معايرة: عزل الطوافة وضبط 3–15 psi بالگاز مع الـ Bypass',
          run: () => {
            onFocusEquipment('lc_sep1_2503');
            onNotifyTask('افتح تبويب «معايرة» في نافذة Fisher 2500/2503 للبدء بالمعايرة بالگاز.');
          },
        },
        {
          id: 'ctrl_12813',
          labelAr: 'مسيطر Masoneilan 12813 على S3',
          subAr: 'ربط مستوى S3 بصمام غاز المضخات (Air To Open)',
          run: () => {
            onGoToPreset('sep_3');
            onFocusEquipment('lc_sep3_12813');
            onNotifyTask('افتح تبويب «تحكم» أو «معايرة» لمسيطر Masoneilan 12813.');
          },
        },
        {
          id: 'ctrl_4150k',
          labelAr: 'مسيطر الغاز Fisher 4150K',
          subAr: 'ضبط ضغط العازلة عبر صمام الغاز (Air To Close)',
          run: () => {
            onFocusEquipment('pc_sep1_4150k');
            onNotifyTask('مسيطر الضغط Fisher 4150K يغذي صمام الغاز (ATC) بإشارة 3–15 psi.');
          },
        },
        {
          id: 'ctrl_3582',
          labelAr: 'معايرة Fisher Positioner وصمام السيطرة',
          subAr: 'فحص ساق الصمام وربطه مع إشارة 3–15 psi وهواء 20 psi',
          run: () => {
            onFocusEquipment('sep1_oil_train_cv');
            onNotifyTask('اختر تبويب «تحكم» أو «معايرة» لفحص صمام النفط والـ Positioner.');
          },
        },
        {
          id: 'ctrl_float_gg',
          labelAr: 'عزل وتنظيف الطوافة ومبين المستوى',
          subAr: 'صمامات العزل قبل وبعد وصمام الـ Drain لكل طوافة ومبين',
          run: () => {
            onFocusEquipment('sep_1_float');
            onNotifyTask('يمكنك عزل الطوافة أو فتح الـ Drain من تبويب «تحكم».');
          },
        },
      ],
    },
    {
      id: 'electrical',
      labelAr: 'الكهرباء',
      icon: <Zap className="h-3.5 w-3.5 text-yellow-400" />,
      accentClass: 'border-yellow-700/70 text-yellow-200',
      tasks: [
        {
          id: 'elec_building',
          labelAr: 'بناية الكهرباء والقواطع الرئيسية',
          subAr: 'التحكم بتغذية الضواغط الكهربائية وإنارة المحطة',
          badge: sim.powerOk ? 'موصولة' : 'مقطوعة',
          run: () => {
            onGoToPreset('electrical_air');
            onFocusEquipment('elec_building');
            onNotifyTask('تم فتح لوحة بناية الكهرباء — تحكم بالتغذية من تبويب «تحكم».');
          },
        },
        {
          id: 'elec_gen_a',
          labelAr: 'المولدة الكهربائية A (تحت السقف)',
          subAr: 'تشغيل أو إيقاف المولدة الرئيسية للضواغط الكهربائية',
          badge: sim.generatorsRunning.a ? 'تعمل' : 'متوقفة',
          run: () => {
            onGoToPreset('electrical_air');
            onFocusEquipment('gen_a');
            onNotifyTask('تم تحديد المولدة الكهربائية A أمام بناية الكهرباء.');
          },
        },
        {
          id: 'elec_gen_b',
          labelAr: 'المولدة الكهربائية B (الاحتياطية)',
          subAr: 'تشغيل المولدة الاحتياطية عند صيانة أو توقف المولدة A',
          badge: sim.generatorsRunning.b ? 'تعمل' : 'احتياط',
          run: () => {
            onGoToPreset('electrical_air');
            onFocusEquipment('gen_b');
            onNotifyTask('تم تحديد المولدة الكهربائية B — شغّلها من تبويب «تحكم».');
          },
        },
        {
          id: 'elec_roher',
          labelAr: 'فحص عزل مضخة روهر الكهربائية (OOS)',
          subAr: 'التحقق من فصل القاطع الكهربائي وعزل المضخة خارج الخدمة',
          badge: 'OOS',
          run: () => {
            onGoToPreset('pumps_sump');
            onFocusEquipment('roher_pump');
            onNotifyTask('مضخة روهر الكهربائية معزولة كهربائياً وخارج الخدمة.');
          },
        },
      ],
    },
    {
      id: 'mechanical',
      labelAr: 'الميكانيك',
      icon: <Wrench className="h-3.5 w-3.5 text-emerald-400" />,
      accentClass: 'border-emerald-700/70 text-emerald-200',
      tasks: [
        {
          id: 'mech_comps',
          labelAr: 'الضواغط A و B والديزل (تحت السقف)',
          subAr: 'المناوبة بين الضاغطتين A/B أو تشغيل ضاغطة الديزل',
          badge: `Duty: ${sim.activeElecComp.toUpperCase()}`,
          run: () => {
            onGoToPreset('electrical_air');
            onFocusEquipment(sim.dieselRunning ? 'comp_diesel' : `comp_${sim.activeElecComp}`);
            onNotifyTask('تم عرض الضواغط — بدّل بين A و B أو الديزل من تبويب «تحكم».');
          },
        },
        {
          id: 'mech_air_tank',
          labelAr: 'خزان الهواء العمودي وتصريف الرطوبة',
          subAr: 'فحص مقياس ضغط الخزان وفتح/غلق صمام الـ Drain السفلي',
          badge: `${sim.airTankBar.toFixed(1)} bar`,
          run: () => {
            onGoToPreset('electrical_air');
            onFocusEquipment('air_tank');
            onNotifyTask('خزان الهواء العمودي يسار بناية الكهرباء (مزود بمقياس ضغط وDrain).');
          },
        },
        {
          id: 'mech_pumps',
          labelAr: 'المضخات الترددية A, B, C ومنظومة القياس',
          subAr: 'تعمل وتنطفئ تلقائياً بالغاز من السكربر وتزداد سرعتها بزيادة الغاز',
          run: () => {
            onGoToPreset('pumps_sump');
            onFocusEquipment('pump_b');
            onNotifyTask('المضخات تعمل بالغاز تلقائياً وتتغير سرعتها مع كمية الغاز الداخلة.');
          },
        },
        {
          id: 'mech_sump',
          labelAr: 'حفرة التصريف (المعدة) ومضختها',
          subAr: 'تشغيل مضخة المعدة لتفريغ السوائل المتجمعة في الحوض',
          badge: sim.sumpPumpRunning ? 'تعمل' : 'متوقفة',
          run: () => {
            onGoToPreset('pumps_sump');
            onFocusEquipment('sump_pit');
            onNotifyTask('تم التركيز على حوض المعدة ومضختها أمام المضخات.');
          },
        },
        {
          id: 'mech_psv',
          labelAr: 'فحص صمامات الأمان PSV (12 / 12 / 7 / 2)',
          subAr: 'التأكد من جاهزية صمامات الأمان أعلى العازلات نحو الفلير',
          run: () => {
            onFocusEquipment('sep_1_psv');
            onNotifyTask('تم عرض صمام الأمان PSV على Sep 1 (الضبط: 12 kg/cm²).');
          },
        },
      ],
    },
  ];

  const activeDept = departments.find((d) => d.id === selectedDept) ?? null;

  return (
    <div ref={wrapRef} className="relative">
      {/* Single Combined Departments Icon-Only Button */}
      <button
        type="button"
        onClick={() => {
          setMenuOpen((prev) => {
            const next = !prev;
            if (!next) setSelectedDept(null);
            return next;
          });
        }}
        aria-expanded={menuOpen}
        aria-label="الأقسام"
        title="الأقسام"
        className={`flex h-[40px] w-[40px] items-center justify-center rounded-xl border transition-colors cursor-pointer ${
          menuOpen
            ? 'border-amber-400 bg-stone-800 text-amber-300'
            : 'border-stone-700/80 bg-stone-900/92 text-amber-400 hover:bg-stone-800'
        }`}
      >
        <LayoutGrid className="h-4 w-4" />
      </button>

      {/* Popover Panel: Choose Department -> View Department Tasks */}
      {menuOpen && (
        <div
          role="menu"
          aria-label="قائمة أقسام المحطة"
          className="fixed top-[60px] left-3 right-3 sm:left-5 sm:right-auto sm:w-[340px] z-30 rounded-2xl border border-stone-700 bg-stone-900/98 p-2.5 shadow-2xl"
        >
          {!activeDept ? (
            <>
              <div className="mb-2 border-b border-stone-800 px-1.5 pb-1.5 text-xs font-bold text-stone-300">
                اختر القسم للدخول إلى مهامه
              </div>
              <div className="grid grid-cols-2 gap-2">
                {departments.map((dept) => (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => setSelectedDept(dept.id)}
                    className={`flex min-h-[54px] items-center justify-between gap-2 rounded-xl border bg-stone-950/75 px-3 py-2.5 text-right text-xs font-bold transition-colors hover:border-amber-500/70 hover:bg-stone-800 cursor-pointer ${dept.accentClass}`}
                  >
                    <div className="flex items-center gap-2">
                      {dept.icon}
                      <span>{dept.labelAr}</span>
                    </div>
                    <ChevronLeft className="h-3.5 w-3.5 text-stone-400 shrink-0" />
                  </button>
                ))}
              </div>
              {onRequestResetStation && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setSelectedDept(null);
                    onRequestResetStation();
                  }}
                  className="mt-2 flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-stone-700/80 bg-stone-950/80 px-3 py-2 text-xs font-bold text-amber-300 transition-colors hover:border-amber-500/70 hover:bg-stone-800 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>العودة إلى الإعدادات الأولية للمحطة</span>
                </button>
              )}
            </>
          ) : (
            <>
              <div className="mb-1.5 flex items-center justify-between border-b border-stone-800 px-1 pb-1.5 text-xs font-bold text-stone-200">
                <button
                  type="button"
                  onClick={() => setSelectedDept(null)}
                  className="flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] font-semibold text-amber-300 hover:bg-stone-700 cursor-pointer"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  <span>الأقسام</span>
                </button>
                <div className="flex items-center gap-1.5">
                  {activeDept.icon}
                  <span>قسم {activeDept.labelAr}</span>
                </div>
              </div>

              <div className="max-h-[55vh] overflow-y-auto space-y-1">
                {activeDept.tasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      task.run();
                      setMenuOpen(false);
                      setSelectedDept(null);
                    }}
                    className="w-full rounded-xl border border-stone-800 bg-stone-950/70 px-3 py-2 text-right transition-colors hover:border-amber-600/60 hover:bg-stone-800/90 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-stone-100">
                        {task.id.includes('flare') ? (
                          <Flame className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                        ) : task.id.includes('elec') || task.id.includes('gen') ? (
                          <Power className="h-3.5 w-3.5 shrink-0 text-yellow-400" />
                        ) : task.id.includes('comp') || task.id.includes('pump') ? (
                          <Cog className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        ) : (
                          <Gauge className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        )}
                        <span>{task.labelAr}</span>
                      </div>
                      {task.badge && (
                        <span className="shrink-0 rounded-md border border-stone-700 bg-stone-800 px-1.5 py-0.5 font-mono-num text-[10px] text-amber-300">
                          {task.badge}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-stone-400 leading-snug">
                      {task.subAr}
                    </p>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
