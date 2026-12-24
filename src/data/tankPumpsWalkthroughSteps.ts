import { SimulationState } from '../scene/types';

export interface TankPumpsStepSpec {
  index: number;
  title: string;
  hint: string;
  targetTag: string;
  target3dId: string;
  actionLabel: string;
  isDone: (sim: SimulationState) => boolean;
}

export const TANK_PUMPS_WALKTHROUGH_STEPS: TankPumpsStepSpec[] = [
  {
    index: 0,
    title: '1 · الدخول إلى جملون Power Station وتوصيل التغذية',
    hint: 'تم الدخول إلى داخل جملون محطة الطاقة — شغّل القواطع بالترتيب (أولاً 160A ← ثانياً POWER STATION ← ثالثاً 63A 220V) أو اضغط الزر للتوصيل.',
    targetTag: 'Power Station',
    target3dId: 'power_station',
    actionLabel: 'فتح البنل وتوصيل القاطع',
    isDone: (sim) => sim.powerStationBreakerClosed,
  },
  {
    index: 1,
    title: '2 · تفعيل وضع شاشة PLC',
    hint: 'حوّل مفتاح وضع التشغيل أعلى شاشة PLC من OFF إلى MAN (يدوي) أو AUTO (تلقائي).',
    targetTag: 'PLC Mode',
    target3dId: 'inst_building',
    actionLabel: 'تحويل إلى MAN',
    isDone: (sim) => sim.plc.mode !== 'off',
  },
  {
    index: 2,
    title: '3 · فتح صمام سحب البوستر (MOV-001 أو MOV-003)',
    hint: 'افتح صمام سحب الخزان نحو المصفاة ومضخة التعزيز لتأمين خط السحب قبل التشغيل.',
    targetTag: 'MOV-001',
    target3dId: 'mov_001',
    actionLabel: 'فتح MOV-001',
    isDone: (sim) =>
      sim.plc.movs.mov_001.position === 'open' || sim.plc.movs.mov_003.position === 'open',
  },
  {
    index: 3,
    title: '4 · فتح صمام دفع البوستر (MOV-002 أو MOV-004)',
    hint: 'افتح صمام مخرج مضخة التعزيز لتفريغ الضغط نحو مجمع سحب المضخات الرئيسية.',
    targetTag: 'MOV-002',
    target3dId: 'mov_002',
    actionLabel: 'فتح MOV-002',
    isDone: (sim) =>
      sim.plc.movs.mov_002.position === 'open' || sim.plc.movs.mov_004.position === 'open',
  },
  {
    index: 4,
    title: '5 · تشغيل مضخة التعزيز (P-101A أو P-101B)',
    hint: 'شغّل إحدى مضخات البوستر الحمراء لرفع ضغط السحب فوق 2.5 bar وتأمين إنترلوك المضخة الرئيسية.',
    targetTag: 'P-101A',
    target3dId: 'p101a',
    actionLabel: 'تشغيل P-101A',
    isDone: (sim) => sim.plc.pumps.p101a.running || sim.plc.pumps.p101b.running,
  },
  {
    index: 5,
    title: '6 · فتح MOV-006/007 وتشغيل المين (P-102A)',
    hint: 'افتح صمامي سحب ودفع المضخة الرئيسية الصفراء ثم شغّلها لضخ النفط العائد نحو منظومة العدادات المشتركة.',
    targetTag: 'P-102A',
    target3dId: 'p102a',
    actionLabel: 'فتح الصمامين وتشغيل P-102A',
    isDone: (sim) => sim.plc.pumps.p102a.running || sim.plc.pumps.p102b.running,
  },
];
