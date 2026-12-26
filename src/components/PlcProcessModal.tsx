import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellOff,
  CheckCheck,
  Cpu,
  Focus,
  Gauge,
  HelpCircle,
  Info,
  Network,
  Play,
  Power,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { getPlcElementInfo } from '../data/panelElementInfo';
import { PlcMovId, PlcPumpId, PlcPumpInstruments, SimulationState } from '../scene/types';
import { PlcAction, PROGETTI_PUMP_LIMITS, getPlcUps } from '../simulation/stationSimulation';
import { PanelElementInfo, PanelElementInfoCard } from './PanelElementInfoCard';
import { PlcUpsAndPowerPanel } from './PlcUpsAndPowerPanel';

interface PlcProcessModalProps {
  open: boolean;
  sim: SimulationState;
  actionWarning: string | null;
  onAction: (action: PlcAction) => void;
  onTogglePowerStation: () => void;
  onLocateIn3D: (equipmentId: string) => void;
  onStartWalkthrough?: () => void;
  onUpdateSim?: (updater: (prev: SimulationState) => SimulationState) => void;
  onClose: () => void;
}

type PlcTabId =
  | 'process'
  | 'booster'
  | 'main'
  | 'oneline'
  | 'ai01'
  | 'ai02'
  | 'arch'
  | 'ups';

const MOV_LIST: { id: PlcMovId; label: string; role: string }[] = [
  { id: 'mov_001', label: 'MOV-001', role: 'مدخل سترينر A' },
  { id: 'mov_002', label: 'MOV-002', role: 'دفع P-101A' },
  { id: 'mov_003', label: 'MOV-003', role: 'مدخل سترينر B' },
  { id: 'mov_004', label: 'MOV-004', role: 'دفع P-101B' },
  { id: 'mov_005', label: 'MOV-005', role: 'إرجاع للخزانات' },
  { id: 'mov_006', label: 'MOV-006', role: 'سحب P-102A' },
  { id: 'mov_007', label: 'MOV-007', role: 'تصدير P-102A' },
  { id: 'mov_008', label: 'MOV-008', role: 'سحب P-102B' },
  { id: 'mov_009', label: 'MOV-009', role: 'تصدير P-102B' },
];

const HMI_TABS: { id: PlcTabId; label: string }[] = [
  { id: 'process', label: 'PROCESS' },
  { id: 'booster', label: 'BOOSTER PUMP' },
  { id: 'main', label: 'MAIN PUMP' },
  { id: 'oneline', label: 'ONE LINE DIAGRAM' },
  { id: 'ai01', label: 'PLC AI 01' },
  { id: 'ai02', label: 'PLC AI 02' },
  { id: 'arch', label: 'ARCHITECTURE' },
  { id: 'ups', label: 'UPS & POWER' },
];

function fmtSec(sec?: number): string {
  if (sec === undefined || !Number.isFinite(sec)) return '--:--';
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getSafeInst(pid: PlcPumpId, running: boolean, inst?: PlcPumpInstruments): PlcPumpInstruments {
  if (inst) return inst;
  const isMain = pid === 'p102a' || pid === 'p102b';
  return {
    vibNdeMmS: running ? (isMain ? 1.85 : 1.48) : 0.1,
    vibDeMmS: running ? (isMain ? 1.92 : 1.56) : 0.1,
    pumpBrgTempNdeC: running ? (isMain ? 56.4 : 52.3) : 33,
    pumpBrgTempDeC: running ? (isMain ? 58.1 : 53.6) : 33,
    casingTempC: running ? (isMain ? 44.5 : 40.2) : 32,
    api65LevelAMm: 140,
    api65LevelBMm: 137,
    motorWindingC: isMain
      ? running
        ? [74.2, 75, 74.8, 76.1, 75.4, 74.9]
        : [33, 33, 33, 33, 33, 33]
      : running
        ? [79.5, 81.2, 80.1]
        : [33, 33, 33],
    motorBrgTempDeC: isMain ? (running ? 64.8 : 33) : undefined,
    motorBrgTempNdeC: isMain ? (running ? 62.5 : 33) : undefined,
    shaftPowerKw: isMain ? (running ? 418 : 0) : undefined,
  };
}

function toneForLimit(val: number, alarm: number, trip: number): string {
  if (val >= trip) return 'text-purple-200 bg-purple-900/70 border-purple-400';
  if (val >= alarm) return 'text-amber-200 bg-amber-900/60 border-amber-400';
  return 'text-emerald-300 bg-slate-950/90 border-slate-700';
}

interface PlcCommandHelp {
  titleAr: string;
  tag?: string;
  purposeAr: string;
  detailsAr: string;
  warningAr?: string;
}

const MOV_ROLE_MAP: Record<PlcMovId, { label: string; role: string; pairHint: string }> = {
  mov_001: { label: 'MOV-001', role: 'مدخل سترينر A (سحب P-101A)', pairHint: 'إنترلوك سحب مباشر لمضخة التعزيز P-101A' },
  mov_002: { label: 'MOV-002', role: 'دفع مضخة التعزيز P-101A', pairHint: 'إنترلوك دفع لمضخة التعزيز P-101A باتجاه خط المضخات الرئيسية' },
  mov_003: { label: 'MOV-003', role: 'مدخل سترينر B (سحب P-101B)', pairHint: 'إنترلوك سحب مباشر لمضخة التعزيز P-101B' },
  mov_004: { label: 'MOV-004', role: 'دفع مضخة التعزيز P-101B', pairHint: 'إنترلوك دفع لمضخة التعزيز P-101B باتجاه خط المضخات الرئيسية' },
  mov_005: { label: 'MOV-005', role: 'خط الإرجاع للخزانات (Recirculation)', pairHint: 'يعيد تدوير النفط الخام نحو خزانات الجريان عند الحاجة لتقليل الضغط أو التشغيل التجريبي' },
  mov_006: { label: 'MOV-006', role: 'سحب المضخة الرئيسية P-102A', pairHint: 'إنترلوك سحب إلزامي لتشغيل المضخة الرئيسية P-102A' },
  mov_007: { label: 'MOV-007', role: 'تصدير المضخة الرئيسية P-102A', pairHint: 'إنترلوك دفع/تصدير المضخة الرئيسية P-102A باتجاه خط البزركان' },
  mov_008: { label: 'MOV-008', role: 'سحب المضخة الرئيسية P-102B', pairHint: 'إنترلوك سحب إلزامي لتشغيل المضخة الرئيسية P-102B' },
  mov_009: { label: 'MOV-009', role: 'تصدير المضخة الرئيسية P-102B', pairHint: 'إنترلوك دفع/تصدير المضخة الرئيسية P-102B باتجاه خط البزركان' },
};

function getMovCommandHelp(id: PlcMovId, isOpen: boolean): PlcCommandHelp {
  const info = MOV_ROLE_MAP[id];
  return {
    titleAr: isOpen ? `إغلاق الصمام الكهربائي ${info.label}` : `فتح الصمام الكهربائي ${info.label}`,
    tag: `${info.label} · ${isOpen ? 'CLOSE CMD' : 'OPEN CMD'}`,
    purposeAr: info.role,
    detailsAr: `${info.pairHint}. دلالة ألوان الصمام في اللوحة: الأخضر مفتوح (OPEN)، الأحمر مغلق (CLS)، الأصفر عدم تطابق أو حركة انتقالية (MIS)، البنفسجي عطل (FLT).`,
    warningAr: 'يتطلب تغذية واصلة من SWB-01 / PMCC-01 وأن لا تكون لوحة PLC على الوضع OFF.',
  };
}

function getMovRemoteHelp(id: PlcMovId, isRemote: boolean): PlcCommandHelp {
  const info = MOV_ROLE_MAP[id];
  return {
    titleAr: `تبديل وضع التحكم ${isRemote ? 'إلى محلي' : 'إلى عن بُعد'} (${info.label})`,
    tag: `${info.label} · ${isRemote ? 'REM → LOC' : 'LOC → REM'}`,
    purposeAr: `التبديل بين تحكم غرفة السيطرة (REMOTE) والتحكم الميداني المباشر بجانب الصمام (LOCAL).`,
    detailsAr: `الوضع الحالي: ${isRemote ? 'REMOTE (يمكن إرسال أوامر الفتح والإغلاق من لوحة PLC)' : 'LOCAL (أوامر اللوحة محجوبة للصيانة الميدانية)'}.`,
  };
}

function getPumpRemoteHelp(id: PlcPumpId, isRemote: boolean): PlcCommandHelp {
  const isMain = id === 'p102a' || id === 'p102b';
  const tag = id.toUpperCase().replace('P', 'P-');
  return {
    titleAr: `وضع تحكم المضخة ${tag} (${isRemote ? 'REMOTE' : 'LOCAL'})`,
    tag: `${tag} · ${isMain ? '615 kW VSD' : '132 kW 400V'}`,
    purposeAr: 'تحديد جهة السماح بتشغيل وإيقاف المضخة بين غرفة السيطرة PLC والموقع الميداني.',
    detailsAr: isRemote
      ? 'المضخة حالياً على REMOTE (جاهزة للتشغيل من شاشة PLC). الضغط يبدّلها إلى LOCAL.'
      : 'المضخة حالياً على LOCAL (يُمنع تشغيلها عن بُعد لحماية فريق الصيانة). الضغط يبدّلها إلى REMOTE.',
  };
}

function getPumpStartHelp(id: PlcPumpId): PlcCommandHelp {
  const isMain = id === 'p102a' || id === 'p102b';
  const L = isMain ? PROGETTI_PUMP_LIMITS.main : PROGETTI_PUMP_LIMITS.booster;
  const tag = id.toUpperCase().replace('P', 'P-');
  const interlocks: Record<PlcPumpId, string> = {
    p101a: 'فتح MOV-001 و MOV-002 + وجود تغذية 400V + وضع REMOTE + خلو من أعطال الاهتزاز والحرارة.',
    p101b: 'فتح MOV-003 و MOV-004 + وجود تغذية 400V + وضع REMOTE + خلو من أعطال الحماية.',
    p102a: 'تشغيل مضخة تعزيز (Booster) + فتح MOV-006 و MOV-007 + تغذية 11kV VSD + وضع REMOTE.',
    p102b: 'تشغيل مضخة تعزيز (Booster) + فتح MOV-008 و MOV-009 + تغذية 11kV VSD + وضع REMOTE.',
  };
  return {
    titleAr: `تشغيل المضخة ${tag}`,
    tag: `${tag} · START (${L.powerKw} kW)`,
    purposeAr: isMain
      ? `بدء ضخ النفط الخام للتصدير عبر وحدة تغيير السرعة (${L.voltage} · ${L.model}).`
      : `رفع ضغط السحب القادم من الخزانات لتغذية المضخات الرئيسية (${L.voltage} · ${L.model}).`,
    detailsAr: `حدود الحماية التلقائية (Trip): الاهتزاز إنذار ${L.vibAlarmMmS} / فصل ${L.vibTripMmS} mm/s، حرارة بيرنك المضخة إنذار ${L.pumpBrgAlarmC} / فصل ${L.pumpBrgTripC}°C، حرارة الملفات إنذار ${L.windingAlarmC} / فصل ${L.windingTripC}°C.`,
    warningAr: `شروط الإنترلوك قبل التشغيل: ${interlocks[id]}`,
  };
}

function getPumpStopHelp(id: PlcPumpId): PlcCommandHelp {
  const isMain = id === 'p102a' || id === 'p102b';
  const tag = id.toUpperCase().replace('P', 'P-');
  return {
    titleAr: `إيقاف المضخة ${tag}`,
    tag: `${tag} · STOP`,
    purposeAr: 'إرسال أمر إيقاف فوري وآمن للمضخة وتصفير التيار والسرعة.',
    detailsAr: isMain
      ? 'يوقف دفع المضخة الرئيسية ويخفّض معدل التصدير FT-018A/B.'
      : 'يوقف مضخة التعزيز ويخفّض ضغط السحب للمضخات الرئيسية.',
    warningAr: !isMain
      ? 'إيقاف مضخة التعزيز الوحيدة أثناء عمل مضخة رئيسية قد يسبب فقدان ضغط السحب وتوقف التصدير.'
      : undefined,
  };
}

const MODE_HELP: Record<'off' | 'manual' | 'auto', PlcCommandHelp> = {
  off: {
    titleAr: 'وضع الإيقاف الكلي للوحة (OFF)',
    tag: 'PLC MODE · OFF',
    purposeAr: 'إيقاف جميع المضخات ومنع تنفيذ أي أوامر تشغيل أو حركة صمامات من لوحة PLC.',
    detailsAr: 'يُصفّر تيار وسرعة جميع المضخات ويوقف عمليات الضخ وإرجاع النفط (Recirculation) فوراً.',
    warningAr: 'استخدمه عند الإطفاء الكامل أو الطوارئ أو العزل التشغيلي.',
  },
  manual: {
    titleAr: 'الوضع اليدوي (MANUAL)',
    tag: 'PLC MODE · MAN',
    purposeAr: 'منح المشغّل تحكماً فردياً مباشراً بكل صمام MOV وبكل مضخة مع بقاء حمايات الإنترلوك فعالة.',
    detailsAr: 'مناسب لتسلسل التشغيل خطوة بخطوة واختبار الصمامات أو المضخات بشكل مستقل.',
  },
  auto: {
    titleAr: 'الوضع التلقائي (AUTO)',
    tag: 'PLC MODE · AUTO',
    purposeAr: 'السماح لمنظومة PLC بتنسيق عمل المضخات والصمامات وحسابات التصدير وفق المتطلبات التشغيلية.',
    detailsAr: 'تظل جميع حدود الحماية التلقائية والإنترلوكات نشطة بالكامل.',
  },
};

export const PlcProcessModal: React.FC<PlcProcessModalProps> = ({
  open,
  sim,
  actionWarning,
  onAction,
  onTogglePowerStation,
  onLocateIn3D,
  onStartWalkthrough,
  onUpdateSim,
  onClose,
}) => {
  const [modalSection, setModalSection] = useState<'info' | 'control'>('control');
  const [activeTab, setActiveTab] = useState<PlcTabId>('process');
  const [selectedInfo, setSelectedInfo] = useState<PanelElementInfo | null>(null);
  const [activeHelp, setActiveHelp] = useState<PlcCommandHelp | null>(null);

  const lpTimerRef = useRef<number | null>(null);
  const lpStartRef = useRef<{ x: number; y: number } | null>(null);
  const lpFiredRef = useRef(false);

  const cancelLongPress = () => {
    if (lpTimerRef.current !== null) {
      window.clearTimeout(lpTimerRef.current);
      lpTimerRef.current = null;
    }
    lpStartRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (lpTimerRef.current !== null) {
        window.clearTimeout(lpTimerRef.current);
        lpTimerRef.current = null;
      }
    };
  }, []);

  if (!open) return null;

  const bindLongPress = (info: PlcCommandHelp) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      cancelLongPress();
      lpFiredRef.current = false;
      lpStartRef.current = { x: e.clientX, y: e.clientY };
      lpTimerRef.current = window.setTimeout(() => {
        lpFiredRef.current = true;
        lpTimerRef.current = null;
        setActiveHelp(info);
        try {
          if ('vibrate' in navigator) navigator.vibrate(25);
        } catch {
          // Ignore unavailable vibration API
        }
      }, 480);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!lpStartRef.current) return;
      const dx = Math.abs(e.clientX - lpStartRef.current.x);
      const dy = Math.abs(e.clientY - lpStartRef.current.y);
      if (dx > 10 || dy > 10) cancelLongPress();
    },
    onPointerUp: () => cancelLongPress(),
    onPointerLeave: () => cancelLongPress(),
    onPointerCancel: () => cancelLongPress(),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClickCapture: (e: React.MouseEvent) => {
      if (lpFiredRef.current) {
        e.preventDefault();
        e.stopPropagation();
        lpFiredRef.current = false;
      }
    },
  });

  const showElInfo = (id: string) => {
    const info = getPlcElementInfo(id, sim);
    if (info) setSelectedInfo(info);
  };

  const plc = sim.plc;
  const sg = sim.switchgear;
  const busUp =
    sg.sourceSelector === 'utility'
      ? sim.powerOk && sg.utilityBreakerClosed && !sg.faults.utilityLoss
      : sim.generatorsRunning.a || sim.generatorsRunning.b;
  const powerStationLive = busUp && sim.powerStationBreakerClosed;

  const ft018a = plc.ft018a ?? plc.ft010a;
  const ft018b = plc.ft018b ?? plc.ft010b;

  const activeAlarms = plc.alarms.filter((a) => a.active);
  const unackedCount = activeAlarms.filter((a) => !a.acked).length;

  const inst101a = getSafeInst('p101a', plc.pumps.p101a.running, plc.pumps.p101a.instruments);
  const inst101b = getSafeInst('p101b', plc.pumps.p101b.running, plc.pumps.p101b.instruments);
  const inst102a = getSafeInst('p102a', plc.pumps.p102a.running, plc.pumps.p102a.instruments);
  const inst102b = getSafeInst('p102b', plc.pumps.p102b.running, plc.pumps.p102b.instruments);

  // Official PEG T1 p.1 Valve body colors:
  // FAULT=VIOLET, MISMATCH=YELLOW, OPEN=GREEN, CLOSED=RED
  // Command square: open cmd=GREEN, close cmd=RED
  const renderMovCard = (id: PlcMovId, label: string, compact = false) => {
    const m = plc.movs[id];
    const isOpen = m.position === 'open';
    const isMismatch = Boolean(m.mismatch) || (m.opening > 0.08 && m.opening < 0.92);
    const bodyCls = m.fault
      ? 'border-purple-300 bg-purple-600 text-white'
      : isMismatch
        ? 'border-yellow-200 bg-yellow-400 text-stone-950'
        : isOpen
          ? 'border-emerald-300 bg-emerald-600 text-white'
          : 'border-red-300 bg-red-600 text-white';
    const cardBorder = m.fault
      ? 'border-purple-500/80 bg-purple-950/35'
      : isMismatch
        ? 'border-yellow-400/80 bg-yellow-950/30'
        : isOpen
          ? 'border-emerald-500/70 bg-emerald-950/30'
          : 'border-red-500/60 bg-stone-950/90';

    return (
      <div
        key={id}
        className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 ${cardBorder}`}
      >
        <div className="flex w-full items-center justify-between gap-1 text-[10px]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              showElInfo(id);
            }}
            className="font-mono-num font-extrabold text-slate-100 hover:underline cursor-pointer"
            title={`عرض معلومات وفائدة ${label}`}
          >
            {label}
          </button>
          <button
            type="button"
            onClick={() => onAction({ type: 'toggle_mov_remote', id })}
            {...bindLongPress(getMovRemoteHelp(id, m.remote))}
            className={`rounded px-1 py-0.5 text-[9px] font-bold cursor-pointer select-none touch-manipulation ${
              m.remote ? 'bg-sky-700/80 text-sky-100' : 'bg-yellow-500 text-stone-950'
            }`}
          >
            {m.remote ? 'REM' : 'LOC'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => onAction({ type: 'set_mov', id, open: !isOpen })}
          {...bindLongPress(getMovCommandHelp(id, isOpen))}
          className="group relative flex flex-col items-center py-0.5 cursor-pointer select-none touch-manipulation"
          title={`تبديل ${label} (اضغط مطولاً للشرح)`}
        >
          {/* Open/Close Command Indicator Square */}
          <span
            className={`h-3 w-4 rounded-[2px] border shadow ${
              isOpen ? 'border-emerald-200 bg-emerald-500' : 'border-red-200 bg-red-600'
            }`}
          />
          <span className="h-1.5 w-1 bg-slate-300" />
          {/* Valve Body following official p.1 colors */}
          <span
            className={`flex h-4 w-9 items-center justify-center rounded border text-[8px] font-black tracking-tight transition-colors ${bodyCls}`}
          >
            {m.fault ? 'FLT' : isMismatch ? 'MIS' : isOpen ? 'OPEN' : 'CLS'}
          </span>
        </button>

        {!compact && (
          <div className="text-[9px] font-mono-num text-stone-300">
            {Math.round(m.opening * 100)}%
          </div>
        )}
      </div>
    );
  };

  // Official PEG T1 p.1 Pump colors:
  // FAULT=VIOLET, NO INFO/LOCAL=YELLOW (+ warning triangle), RUN(OPEN)=GREEN, STOP(CLOSE)=RED
  const renderPumpCard = (
    id: PlcPumpId,
    tag: string,
    titleAr: string,
    suctionLabel: string,
    powerKw: number,
  ) => {
    const p = plc.pumps[id];
    const noInfoLocal = !powerStationLive || !p.remote;
    const statusLabel = p.faultTrip
      ? 'FAULT'
      : noInfoLocal
        ? !powerStationLive
          ? 'NO INFO'
          : 'LOCAL'
        : p.running
          ? 'RUN'
          : 'STOP';
    const circleCls = p.faultTrip
      ? 'bg-purple-600 border-purple-200 text-white'
      : noInfoLocal
        ? 'bg-yellow-400 border-yellow-100 text-stone-950'
        : p.running
          ? 'bg-emerald-600 border-emerald-200 text-white'
          : 'bg-red-600 border-red-200 text-white';
    const cardCls = p.faultTrip
      ? 'border-purple-400 bg-purple-950/45'
      : noInfoLocal
        ? 'border-yellow-400/80 bg-yellow-950/25'
        : p.running
          ? 'border-emerald-400/80 bg-emerald-950/30'
          : 'border-red-500/70 bg-red-950/20';

    return (
      <div className={`rounded-2xl border p-2.5 space-y-2 ${cardCls}`}>
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              showElInfo(id);
            }}
            className="flex items-center gap-2 text-right cursor-pointer hover:opacity-90"
            title={`عرض تفاصيل وفائدة ${tag}`}
          >
            <div className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 font-black text-[9px] shrink-0 shadow-inner transition-colors">
              <span className={`flex h-full w-full items-center justify-center rounded-full border ${circleCls}`}>
                {statusLabel === 'NO INFO' ? '!' : statusLabel}
              </span>
              {noInfoLocal && !p.faultTrip && (
                <AlertTriangle className="absolute -left-1.5 -top-1.5 h-3.5 w-3.5 text-yellow-300 fill-stone-950" />
              )}
            </div>
            <div>
              <div className="font-mono-num text-xs font-extrabold text-white underline decoration-dotted decoration-cyan-400/70">
                {tag} · {powerKw}kW
              </div>
              <div className="text-[10px] text-slate-300">{titleAr}</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onAction({ type: 'toggle_pump_remote', id })}
            {...bindLongPress(getPumpRemoteHelp(id, p.remote))}
            className={`rounded-lg border px-1.5 py-0.5 text-[10px] font-bold cursor-pointer select-none touch-manipulation ${
              p.remote
                ? 'border-sky-500/70 bg-sky-900/70 text-sky-200'
                : 'border-yellow-400 bg-yellow-500 text-stone-950'
            }`}
          >
            {p.remote ? 'REMOTE' : 'LOCAL'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-950/80 px-2 py-1 text-[10px] font-mono-num">
          <div className="text-slate-400">
            التيار: <span className="text-cyan-300 font-bold">{p.currentA.toFixed(1)}A</span>
          </div>
          <div className="text-slate-400 text-left">
            السرعة: <span className="text-emerald-300 font-bold">{Math.round(p.speedPct)}%</span>
          </div>
        </div>

        <div className="text-[10px] text-slate-400 truncate">
          إنترلوك: {suctionLabel}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAction({ type: 'set_pump', id, run: true })}
            {...bindLongPress(getPumpStartHelp(id))}
            className={`flex-1 min-h-[34px] rounded-lg text-[11px] font-extrabold cursor-pointer select-none touch-manipulation transition-colors ${
              p.running
                ? 'bg-emerald-500 text-stone-950'
                : 'border border-emerald-500/70 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-800/70'
            }`}
          >
            START
          </button>
          <button
            type="button"
            onClick={() => onAction({ type: 'set_pump', id, run: false })}
            {...bindLongPress(getPumpStopHelp(id))}
            className={`flex-1 min-h-[34px] rounded-lg text-[11px] font-extrabold cursor-pointer select-none touch-manipulation transition-colors ${
              !p.running
                ? 'border border-red-500/80 bg-red-600 text-white'
                : 'border border-red-500/60 bg-slate-900 text-red-300 hover:bg-red-950'
            }`}
          >
            STOP
          </button>
          <button
            type="button"
            onClick={() => onLocateIn3D(id)}
            className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-amber-300 hover:bg-slate-700 cursor-pointer shrink-0"
            title={`عرض ${tag} في المحطة`}
          >
            <Focus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const renderSensorRow = (tag: string, value: string, range: string, cls: string) => (
    <div
      key={tag}
      dir="ltr"
      className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1 text-[11px] font-mono-num ${cls}`}
    >
      <span className="font-bold text-slate-200">{tag}</span>
      <span className="text-[9px] text-slate-400 hidden sm:inline">{range}</span>
      <span className="font-extrabold">{value}</span>
    </div>
  );

  const renderBoosterTab = () => {
    const L = PROGETTI_PUMP_LIMITS.booster;
    const renderUnit = (id: 'p101a' | 'p101b', tag: string, inst: PlcPumpInstruments) => {
      const p = plc.pumps[id];
      const prefix = id === 'p101a' ? '101A' : '101B';
      return (
        <div className="rounded-2xl border border-slate-700 bg-slate-900/90 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div dir="ltr">
              <div className="text-sm font-black text-amber-300">00-{tag} · BOOSTER PUMP</div>
              <div className="text-[10px] text-slate-400">
                ClydeUnion {L.model} · {L.powerKw} kW · {L.voltage}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onAction({ type: 'toggle_pump_remote', id })}
                {...bindLongPress(getPumpRemoteHelp(id, p.remote))}
                className={`rounded-lg px-2 py-1 text-[10px] font-bold cursor-pointer select-none touch-manipulation ${
                  p.remote ? 'bg-sky-700 text-white' : 'bg-yellow-400 text-stone-950'
                }`}
              >
                {p.remote ? 'REMOTE' : 'LOCAL'}
              </button>
              <button
                type="button"
                onClick={() => onAction({ type: 'set_pump', id, run: true })}
                {...bindLongPress(getPumpStartHelp(id))}
                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-extrabold text-white cursor-pointer select-none touch-manipulation"
              >
                START
              </button>
              <button
                type="button"
                onClick={() => onAction({ type: 'set_pump', id, run: false })}
                {...bindLongPress(getPumpStopHelp(id))}
                className="rounded-lg bg-red-600 px-2.5 py-1 text-[10px] font-extrabold text-white cursor-pointer select-none touch-manipulation"
              >
                STOP
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold text-sky-300">PUMP BEARINGS &amp; VIBRATION</div>
              {renderSensorRow(
                `TT-${prefix}-PO (NDE)`,
                `${inst.pumpBrgTempNdeC.toFixed(1)} °C`,
                `ALM ${L.pumpBrgAlarmC} / TRIP ${L.pumpBrgTripC}`,
                toneForLimit(inst.pumpBrgTempNdeC, L.pumpBrgAlarmC, L.pumpBrgTripC),
              )}
              {renderSensorRow(
                `TT-${prefix}-PS (DE)`,
                `${inst.pumpBrgTempDeC.toFixed(1)} °C`,
                `ALM ${L.pumpBrgAlarmC} / TRIP ${L.pumpBrgTripC}`,
                toneForLimit(inst.pumpBrgTempDeC, L.pumpBrgAlarmC, L.pumpBrgTripC),
              )}
              {renderSensorRow(
                `VT-${prefix}-A (NDE)`,
                `${inst.vibNdeMmS.toFixed(2)} mm/s`,
                `ALM ${L.vibAlarmMmS} / TRIP ${L.vibTripMmS}`,
                toneForLimit(inst.vibNdeMmS, L.vibAlarmMmS, L.vibTripMmS),
              )}
              {renderSensorRow(
                `VT-${prefix}-B (DE)`,
                `${inst.vibDeMmS.toFixed(2)} mm/s`,
                `ALM ${L.vibAlarmMmS} / TRIP ${L.vibTripMmS}`,
                toneForLimit(inst.vibDeMmS, L.vibAlarmMmS, L.vibTripMmS),
              )}
              {renderSensorRow(
                'TI-03 (Casing)',
                `${inst.casingTempC.toFixed(1)} °C`,
                `0–${L.casingMaxC} °C (BOURDON)`,
                'text-cyan-300 bg-slate-950/90 border-slate-700',
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-bold text-amber-300">
                MOTOR WINDING (ABB TTH200 E1 · Ex d IIC T4) &amp; API 65
              </div>
              {inst.motorWindingC.map((w, idx) =>
                renderSensorRow(
                  `TT-${prefix}-W${idx + 1}`,
                  `${w.toFixed(1)} °C`,
                  `ALM ${L.windingAlarmC} / TRIP ${L.windingTripC}`,
                  toneForLimit(w, L.windingAlarmC, L.windingTripC),
                ),
              )}
              {renderSensorRow(
                `LT-${prefix}-A (API 65)`,
                `${inst.api65LevelAMm} mm`,
                '0–270 mm (KSR-KUBLER)',
                'text-sky-300 bg-slate-950/90 border-slate-700',
              )}
              {renderSensorRow(
                `LT-${prefix}-B (API 65)`,
                `${inst.api65LevelBMm} mm`,
                '0–270 mm (KSR-KUBLER)',
                'text-sky-300 bg-slate-950/90 border-slate-700',
              )}
              <div className="text-[10px] text-slate-400 px-1">
                API 11 Orifices: <span className="font-mono-num text-slate-200">RO01, RO02 (SPX)</span>
              </div>
            </div>
          </div>
        </div>
      );
    };

    return (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {renderUnit('p101a', 'P-101A', inst101a)}
        {renderUnit('p101b', 'P-101B', inst101b)}
      </div>
    );
  };

  const renderMainTab = () => {
    const L = PROGETTI_PUMP_LIMITS.main;
    const renderUnit = (id: 'p102a' | 'p102b', tag: string, inst: PlcPumpInstruments, which: 'a' | 'b') => {
      const p = plc.pumps[id];
      const prefix = id === 'p102a' ? '102A' : '102B';
      const sic = which === 'a' ? plc.sic010a : plc.sic010b;
      return (
        <div className="rounded-2xl border border-slate-700 bg-slate-900/90 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div dir="ltr">
              <div className="text-sm font-black text-yellow-300">00-{tag} · MAIN PUMP</div>
              <div className="text-[10px] text-slate-400">
                ClydeUnion {L.model} · {L.powerKw} kW · {L.voltage}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onAction({ type: 'toggle_pump_remote', id })}
                {...bindLongPress(getPumpRemoteHelp(id, p.remote))}
                className={`rounded-lg px-2 py-1 text-[10px] font-bold cursor-pointer select-none touch-manipulation ${
                  p.remote ? 'bg-sky-700 text-white' : 'bg-yellow-400 text-stone-950'
                }`}
              >
                {p.remote ? 'REMOTE' : 'LOCAL'}
              </button>
              <button
                type="button"
                onClick={() => onAction({ type: 'set_pump', id, run: true })}
                {...bindLongPress(getPumpStartHelp(id))}
                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-extrabold text-white cursor-pointer select-none touch-manipulation"
              >
                START
              </button>
              <button
                type="button"
                onClick={() => onAction({ type: 'set_pump', id, run: false })}
                {...bindLongPress(getPumpStopHelp(id))}
                className="rounded-lg bg-red-600 px-2.5 py-1 text-[10px] font-extrabold text-white cursor-pointer select-none touch-manipulation"
              >
                STOP
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold text-sky-300">PUMP BEARINGS, VIBRATION &amp; API 65</div>
              {renderSensorRow(
                `TT-${prefix}-PO (NDE)`,
                `${inst.pumpBrgTempNdeC.toFixed(1)} °C`,
                `ALM ${L.pumpBrgAlarmC} / TRIP ${L.pumpBrgTripC}`,
                toneForLimit(inst.pumpBrgTempNdeC, L.pumpBrgAlarmC, L.pumpBrgTripC),
              )}
              {renderSensorRow(
                `TT-${prefix}-PS (DE)`,
                `${inst.pumpBrgTempDeC.toFixed(1)} °C`,
                `ALM ${L.pumpBrgAlarmC} / TRIP ${L.pumpBrgTripC}`,
                toneForLimit(inst.pumpBrgTempDeC, L.pumpBrgAlarmC, L.pumpBrgTripC),
              )}
              {renderSensorRow(
                `VT-${prefix}-A (NDE)`,
                `${inst.vibNdeMmS.toFixed(2)} mm/s`,
                `ALM ${L.vibAlarmMmS} / TRIP ${L.vibTripMmS}`,
                toneForLimit(inst.vibNdeMmS, L.vibAlarmMmS, L.vibTripMmS),
              )}
              {renderSensorRow(
                `VT-${prefix}-B (DE)`,
                `${inst.vibDeMmS.toFixed(2)} mm/s`,
                `ALM ${L.vibAlarmMmS} / TRIP ${L.vibTripMmS}`,
                toneForLimit(inst.vibDeMmS, L.vibAlarmMmS, L.vibTripMmS),
              )}
              {renderSensorRow(
                `LT-${prefix}-A / B`,
                `${inst.api65LevelAMm} / ${inst.api65LevelBMm} mm`,
                '0–270 mm (NA)',
                'text-sky-300 bg-slate-950/90 border-slate-700',
              )}
              {renderSensorRow(
                'TI03 (Casing)',
                `${inst.casingTempC.toFixed(1)} °C`,
                `0–${L.casingMaxC} °C (BAUMER)`,
                'text-cyan-300 bg-slate-950/90 border-slate-700',
              )}
              {/* SIC-010A/B VSD control */}
              <div dir="ltr" className="rounded-lg border border-amber-500/40 bg-slate-950/90 p-2 space-y-1 text-[10px] font-mono-num">
                <div
                  {...bindLongPress({
                    titleAr: `متحكم السرعة SIC-010${which.toUpperCase()} (VSDS)`,
                    tag: `SIC-010${which.toUpperCase()} · VSD SPEED SP`,
                    purposeAr: 'تعديل سرعة دوران المضخة الرئيسية (0% – 100%) عبر محوّل التردد المتغير VSD.',
                    detailsAr: 'التحكم في السرعة يضبط معدل التدفق (FT-018) وضغط خط التصدير واستهلاك القدرة (kW) بسلاسة دون صدمات هيدروليكية.',
                  })}
                  className="flex items-center justify-between text-amber-300 font-bold select-none touch-manipulation cursor-help"
                >
                  <span>SIC-010{which.toUpperCase()} · VSDS</span>
                  <span>{powerStationLive ? 'VSD READY' : 'NO POWER'}</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>PV: {Math.round(p.speedPct)}%</span>
                  <span>SP: {sic}%</span>
                  <span>PWR: {inst.shaftPowerKw ?? 0} kW</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={sic}
                  onChange={(e) => onAction({ type: 'set_sic', which, value: Number(e.target.value) })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-bold text-amber-300">
                MOTOR WINDING W1–W6 &amp; BEARINGS (EPHY MESS)
              </div>
              {inst.motorWindingC.map((w, idx) =>
                renderSensorRow(
                  `TT-${prefix}-W${idx + 1}`,
                  `${w.toFixed(1)} °C`,
                  `ALM ${L.windingAlarmC} / TRIP ${L.windingTripC}`,
                  toneForLimit(w, L.windingAlarmC, L.windingTripC),
                ),
              )}
              {renderSensorRow(
                `TT-${prefix}-MF (Motor DE)`,
                `${(inst.motorBrgTempDeC ?? 33).toFixed(1)} °C`,
                `ALM ${L.motorBrgAlarmC} / TRIP ${L.motorBrgTripC}`,
                toneForLimit(inst.motorBrgTempDeC ?? 33, L.motorBrgAlarmC, L.motorBrgTripC),
              )}
              {renderSensorRow(
                `TT-${prefix}-MR (Motor NDE)`,
                `${(inst.motorBrgTempNdeC ?? 33).toFixed(1)} °C`,
                `ALM ${L.motorBrgAlarmC} / TRIP ${L.motorBrgTripC}`,
                toneForLimit(inst.motorBrgTempNdeC ?? 33, L.motorBrgAlarmC, L.motorBrgTripC),
              )}
            </div>
          </div>
        </div>
      );
    };

    return (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {renderUnit('p102a', 'P-102A', inst102a, 'a')}
        {renderUnit('p102b', 'P-102B', inst102b, 'b')}
      </div>
    );
  };

  const renderOneLineTab = () => {
    const busColor = powerStationLive ? 'border-emerald-400 bg-emerald-950/30 text-emerald-200' : 'border-red-500 bg-red-950/30 text-red-200';
    return (
      <div dir="ltr" className="space-y-3 font-mono-num">
        {/* SWB-01 11kV */}
        <div className="rounded-2xl border border-sky-500/50 bg-slate-900/90 p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-black text-sky-300">SWB-01 · 11 kV SWITCHBOARD (FROM MOC)</div>
            <div className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${busColor}`}>
              {powerStationLive ? '11kV BUS A/B ENERGIZED' : '11kV BUS DEAD'}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-center text-[11px]">
            <div className={`rounded-xl border p-2 ${busColor}`}>
              <div className="font-black">11kV FEEDER A</div>
              <div className="text-[10px] text-slate-300">BUS A - 11kV · CUBICLE INSERTED</div>
            </div>
            <div className="rounded-xl border border-amber-500/60 bg-amber-950/30 p-2 text-amber-200">
              <div className="font-black">AUTOMATIC TRANSFER</div>
              <div className="text-[10px]">TIE BREAKER · {powerStationLive ? 'STANDBY OPEN' : 'TRIP'}</div>
            </div>
            <div className={`rounded-xl border p-2 ${busColor}`}>
              <div className="font-black">11kV FEEDER B</div>
              <div className="text-[10px] text-slate-300">BUS B - 11kV · CUBICLE INSERTED</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
            {[
              { id: 'p102a' as const, label: 'MAIN PUMP P-102A · 615 kW', bus: 'BUS A · 11/4.16 kV VSD' },
              { id: 'p102b' as const, label: 'MAIN PUMP P-102B · 615 kW', bus: 'BUS B · 11/4.16 kV VSD' },
            ].map((item) => {
              const p = plc.pumps[item.id];
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
                    p.faultTrip
                      ? 'border-purple-400 bg-purple-950/45 text-purple-200'
                      : p.running
                        ? 'border-emerald-400 bg-emerald-950/40 text-emerald-200'
                        : 'border-red-500/60 bg-slate-950/90 text-slate-300'
                  }`}
                >
                  <div>
                    <div className="font-extrabold">{item.label}</div>
                    <div className="text-[10px] text-slate-400">{item.bus}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-black">{p.faultTrip ? 'FAULT' : p.running ? 'VSD ON' : 'VSD READY'}</div>
                    <div className="text-[10px]">{p.currentA.toFixed(1)} A · {Math.round(p.speedPct)}%</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Transformers TR-01A / TR-01B */}
        <div className="grid grid-cols-2 gap-2 text-center text-[11px]">
          <div className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-amber-300 font-bold">
            TR-01A · 11 kV / 0.42 kV
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-amber-300 font-bold">
            TR-01B · 11 kV / 0.42 kV
          </div>
        </div>

        {/* PMCC-01 400V */}
        <div className="rounded-2xl border border-emerald-500/50 bg-slate-900/90 p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-black text-emerald-300">PMCC-01 · 400V MOTOR CONTROL CENTER</div>
            <div className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${busColor}`}>
              {powerStationLive ? '400V BUS A/B ENERGIZED' : '400V BUS DEAD'}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-center text-[11px]">
            <div className={`rounded-xl border p-2 ${busColor}`}>BUS A - 400V</div>
            <div className="rounded-xl border border-amber-500/60 bg-amber-950/30 p-2 text-amber-200 font-bold">
              AUTOMATIC TRANSFER
            </div>
            <div className={`rounded-xl border p-2 ${busColor}`}>BUS B - 400V</div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
            {[
              { id: 'p101a' as const, label: 'BOOSTER PUMP P-101A · 132 kW', bus: 'BUS A · 400V DOL' },
              { id: 'p101b' as const, label: 'BOOSTER PUMP P-101B · 132 kW', bus: 'BUS B · 400V DOL' },
            ].map((item) => {
              const p = plc.pumps[item.id];
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
                    p.faultTrip
                      ? 'border-purple-400 bg-purple-950/45 text-purple-200'
                      : p.running
                        ? 'border-emerald-400 bg-emerald-950/40 text-emerald-200'
                        : 'border-red-500/60 bg-slate-950/90 text-slate-300'
                  }`}
                >
                  <div>
                    <div className="font-extrabold">{item.label}</div>
                    <div className="text-[10px] text-slate-400">{item.bus}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-black">{p.faultTrip ? 'FAULT' : p.running ? 'RUNNING' : 'STOPPED'}</div>
                    <div className="text-[10px]">{p.currentA.toFixed(1)} A</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderAiRack = (title: string, channels: { ch: string; tag: string; val: string }[]) => (
    <div dir="ltr" className="rounded-2xl border border-slate-700 bg-slate-900/90 p-2.5 space-y-2">
      <div className="text-xs font-black text-sky-300">{title}</div>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5 font-mono-num">
        {channels.map((c) => (
          <div
            key={`${title}-${c.ch}`}
            className={`rounded-lg border px-1.5 py-1 text-center ${
              c.tag.includes('SPARE')
                ? 'border-slate-800 bg-slate-950/60 text-slate-500'
                : 'border-slate-700 bg-slate-950 text-slate-200'
            }`}
          >
            <div className="text-[9px] text-slate-400">{c.ch}</div>
            <div className="text-[10px] font-bold truncate">{c.tag}</div>
            <div className="text-[10px] text-emerald-300 font-extrabold">{c.val}</div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderAi01Tab = () => (
    <div className="space-y-3">
      {renderAiRack('AI_1 (ch 01 – ch 16)', [
        { ch: 'ch 01', tag: 'AI SPARE 01', val: '--' },
        { ch: 'ch 02', tag: 'AI SPARE 02', val: '--' },
        { ch: 'ch 03', tag: 'TT 101A PO', val: `${inst101a.pumpBrgTempNdeC.toFixed(1)}°C` },
        { ch: 'ch 04', tag: 'TT 101A PS', val: `${inst101a.pumpBrgTempDeC.toFixed(1)}°C` },
        { ch: 'ch 05', tag: 'TT 101A W1', val: `${inst101a.motorWindingC[0].toFixed(1)}°C` },
        { ch: 'ch 06', tag: 'TT 101A W2', val: `${inst101a.motorWindingC[1].toFixed(1)}°C` },
        { ch: 'ch 07', tag: 'TT 101A W3', val: `${inst101a.motorWindingC[2].toFixed(1)}°C` },
        { ch: 'ch 08', tag: 'LT 101A A', val: `${inst101a.api65LevelAMm}mm` },
        { ch: 'ch 09', tag: 'LT 101A B', val: `${inst101a.api65LevelBMm}mm` },
        { ch: 'ch 10', tag: 'AI SPARE 10', val: '--' },
        { ch: 'ch 11', tag: 'AI SPARE 11', val: '--' },
        { ch: 'ch 12', tag: 'TT 101B PO', val: `${inst101b.pumpBrgTempNdeC.toFixed(1)}°C` },
        { ch: 'ch 13', tag: 'TT 101B PS', val: `${inst101b.pumpBrgTempDeC.toFixed(1)}°C` },
        { ch: 'ch 14', tag: 'TT 101B W1', val: `${inst101b.motorWindingC[0].toFixed(1)}°C` },
        { ch: 'ch 15', tag: 'TT 101B W2', val: `${inst101b.motorWindingC[1].toFixed(1)}°C` },
        { ch: 'ch 16', tag: 'TT 101B W3', val: `${inst101b.motorWindingC[2].toFixed(1)}°C` },
      ])}
      {renderAiRack('AI_2 (ch 01 – ch 16)', [
        { ch: 'ch 01', tag: 'LT 101B A', val: `${inst101b.api65LevelAMm}mm` },
        { ch: 'ch 02', tag: 'LT 101B B', val: `${inst101b.api65LevelBMm}mm` },
        { ch: 'ch 03', tag: 'TT 102A PO', val: `${inst102a.pumpBrgTempNdeC.toFixed(1)}°C` },
        { ch: 'ch 04', tag: 'TT 102A PS', val: `${inst102a.pumpBrgTempDeC.toFixed(1)}°C` },
        { ch: 'ch 05', tag: 'TT 102A MF', val: `${(inst102a.motorBrgTempDeC ?? 33).toFixed(1)}°C` },
        { ch: 'ch 06', tag: 'TT 102A MR', val: `${(inst102a.motorBrgTempNdeC ?? 33).toFixed(1)}°C` },
        { ch: 'ch 07', tag: 'TT 102A W1', val: `${inst102a.motorWindingC[0].toFixed(1)}°C` },
        { ch: 'ch 08', tag: 'TT 102A W2', val: `${inst102a.motorWindingC[1].toFixed(1)}°C` },
        { ch: 'ch 09', tag: 'TT 102A W3', val: `${inst102a.motorWindingC[2].toFixed(1)}°C` },
        { ch: 'ch 10', tag: 'TT 102A W4', val: `${inst102a.motorWindingC[3].toFixed(1)}°C` },
        { ch: 'ch 11', tag: 'TT 102A W5', val: `${inst102a.motorWindingC[4].toFixed(1)}°C` },
        { ch: 'ch 12', tag: 'TT 102A W6', val: `${inst102a.motorWindingC[5].toFixed(1)}°C` },
        { ch: 'ch 13', tag: 'LT 102A A', val: `${inst102a.api65LevelAMm}mm` },
        { ch: 'ch 14', tag: 'LT 102A B', val: `${inst102a.api65LevelBMm}mm` },
        { ch: 'ch 15', tag: 'TT 102B MF', val: `${(inst102b.motorBrgTempDeC ?? 33).toFixed(1)}°C` },
        { ch: 'ch 16', tag: 'TT 102B MR', val: `${(inst102b.motorBrgTempNdeC ?? 33).toFixed(1)}°C` },
      ])}
      {renderAiRack('AI_3 (ch 01 – ch 16)', [
        { ch: 'ch 01', tag: 'TT 102B PO', val: `${inst102b.pumpBrgTempNdeC.toFixed(1)}°C` },
        { ch: 'ch 02', tag: 'TT 102B PS', val: `${inst102b.pumpBrgTempDeC.toFixed(1)}°C` },
        { ch: 'ch 03', tag: 'TT 102B W1', val: `${inst102b.motorWindingC[0].toFixed(1)}°C` },
        { ch: 'ch 04', tag: 'TT 102B W2', val: `${inst102b.motorWindingC[1].toFixed(1)}°C` },
        { ch: 'ch 05', tag: 'TT 102B W3', val: `${inst102b.motorWindingC[2].toFixed(1)}°C` },
        { ch: 'ch 06', tag: 'TT 102B W4', val: `${inst102b.motorWindingC[3].toFixed(1)}°C` },
        { ch: 'ch 07', tag: 'TT 102B W5', val: `${inst102b.motorWindingC[4].toFixed(1)}°C` },
        { ch: 'ch 08', tag: 'TT 102B W6', val: `${inst102b.motorWindingC[5].toFixed(1)}°C` },
        { ch: 'ch 09', tag: 'LT 102B A', val: `${inst102b.api65LevelAMm}mm` },
        { ch: 'ch 10', tag: 'LT 102B B', val: `${inst102b.api65LevelBMm}mm` },
        { ch: 'ch 11', tag: 'PT 010', val: `${plc.pt010.toFixed(2)}bar` },
        { ch: 'ch 12', tag: 'PDT 001A', val: `${plc.pdt001a.toFixed(2)}bar` },
        { ch: 'ch 13', tag: 'PT 012', val: `${plc.pt012.toFixed(2)}bar` },
        { ch: 'ch 14', tag: 'PDT 001B', val: `${plc.pdt001b.toFixed(2)}bar` },
        { ch: 'ch 15', tag: 'PT 014', val: `${plc.pt014.toFixed(2)}bar` },
        { ch: 'ch 16', tag: 'PT 016', val: `${plc.pt016.toFixed(2)}bar` },
      ])}
    </div>
  );

  const renderAi02Tab = () => (
    <div className="space-y-3">
      {renderAiRack('AI_4 (ch 01 – ch 16)', [
        { ch: 'ch 01', tag: 'PT 019A', val: `${plc.pt019a.toFixed(2)}bar` },
        { ch: 'ch 02', tag: 'PT 019B', val: `${plc.pt019b.toFixed(2)}bar` },
        { ch: 'ch 03', tag: 'FT 018A', val: `${ft018a.toFixed(1)}m³/h` },
        { ch: 'ch 04', tag: 'FT 018B', val: `${ft018b.toFixed(1)}m³/h` },
        { ch: 'ch 05', tag: 'AI SPARE 53', val: '--' },
        { ch: 'ch 06', tag: 'AI SPARE 54', val: '--' },
        { ch: 'ch 07', tag: 'AI SPARE 55', val: '--' },
        { ch: 'ch 08', tag: 'AI SPARE 56', val: '--' },
        { ch: 'ch 09', tag: 'AI SPARE 57', val: '--' },
        { ch: 'ch 10', tag: 'AI SPARE 58', val: '--' },
        { ch: 'ch 11', tag: 'AI SPARE 59', val: '--' },
        { ch: 'ch 12', tag: 'AI SPARE 60', val: '--' },
        { ch: 'ch 13', tag: 'I_102A1 (rpm)', val: `${Math.round(plc.pumps.p102a.speedPct)}%` },
        { ch: 'ch 14', tag: 'I_102A2 (A)', val: `${plc.pumps.p102a.currentA.toFixed(1)}A` },
        { ch: 'ch 15', tag: 'I_102A3 (kW)', val: `${inst102a.shaftPowerKw ?? 0}kW` },
        { ch: 'ch 16', tag: 'I_102B1 (rpm)', val: `${Math.round(plc.pumps.p102b.speedPct)}%` },
      ])}
      {renderAiRack('AI_5 (ch 01 – ch 16)', [
        { ch: 'ch 01', tag: 'I_102B2 (A)', val: `${plc.pumps.p102b.currentA.toFixed(1)}A` },
        { ch: 'ch 02', tag: 'I_102B3 (kW)', val: `${inst102b.shaftPowerKw ?? 0}kW` },
        { ch: 'ch 03', tag: 'AI SPARE 67', val: '--' },
        { ch: 'ch 04', tag: 'VT 101A A', val: `${inst101a.vibNdeMmS.toFixed(2)}mm/s` },
        { ch: 'ch 05', tag: 'VT 101A B', val: `${inst101a.vibDeMmS.toFixed(2)}mm/s` },
        { ch: 'ch 06', tag: 'VT 101B A', val: `${inst101b.vibNdeMmS.toFixed(2)}mm/s` },
        { ch: 'ch 07', tag: 'VT 101B B', val: `${inst101b.vibDeMmS.toFixed(2)}mm/s` },
        { ch: 'ch 08', tag: 'VT 102A A', val: `${inst102a.vibNdeMmS.toFixed(2)}mm/s` },
        { ch: 'ch 09', tag: 'VT 102A B', val: `${inst102a.vibDeMmS.toFixed(2)}mm/s` },
        { ch: 'ch 10', tag: 'VT 102B A', val: `${inst102b.vibNdeMmS.toFixed(2)}mm/s` },
        { ch: 'ch 11', tag: 'VT 102B B', val: `${inst102b.vibDeMmS.toFixed(2)}mm/s` },
        { ch: 'ch 12', tag: 'AI SPARE 76', val: '--' },
        { ch: 'ch 13', tag: 'AI SPARE 77', val: '--' },
        { ch: 'ch 14', tag: 'AI SPARE 78', val: '--' },
        { ch: 'ch 15', tag: 'AI SPARE 79', val: '--' },
        { ch: 'ch 16', tag: 'AI SPARE 80', val: '--' },
      ])}
      {renderAiRack(
        'AI_6 (ch 01 – ch 08 SPARES)',
        Array.from({ length: 8 }, (_, i) => ({
          ch: `ch 0${i + 1}`,
          tag: `AI SPARE ${81 + i}`,
          val: '--',
        })),
      )}
    </div>
  );

  const renderArchTab = () => (
    <div dir="ltr" className="grid grid-cols-1 lg:grid-cols-2 gap-3 font-mono-num">
      <div className="rounded-2xl border border-slate-700 bg-slate-900/90 p-3 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-black text-amber-300">
          <Cpu className="h-4 w-4" />
          <span>CONTROL CABINET (PLC RACKS &amp; REDUNDANT SERVERS)</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-[11px]">
          {['RACK-M', 'RACK-S', 'RACK-1', 'RACK-2'].map((r) => (
            <div key={r} className="rounded-xl border border-emerald-500/60 bg-emerald-950/35 p-2 font-bold text-emerald-200">
              <div>{r}</div>
              <div className="text-[9px] text-emerald-400">ONLINE</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 text-center text-[11px]">
          {['HMI1 (PRIMARY)', 'HMI2 (SECONDARY)', 'HUB1 (SWITCH)', 'HUB2 (SWITCH)'].map((n) => (
            <div key={n} className="rounded-xl border border-sky-500/60 bg-sky-950/35 p-2 font-bold text-sky-200">
              {n}
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-700 bg-slate-900/90 p-3 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-black text-sky-300">
          <Network className="h-4 w-4" />
          <span>OPERATOR DESK (MONITORS &amp; PRINTERS)</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center text-[11px]">
          {['VKS-A 24"', 'VKS-B 24"'].map((m) => (
            <div key={m} className="rounded-xl border border-cyan-500/60 bg-slate-950 p-3 font-extrabold text-cyan-200">
              {m}
              <div className="text-[9px] text-slate-400">OPERATOR WORKSTATION</div>
            </div>
          ))}
          {['PR1 (ALARM)', 'PR2 (REPORT)'].map((pr) => (
            <div key={pr} className="rounded-xl border border-slate-600 bg-slate-950 p-3 font-bold text-slate-200">
              {pr}
              <div className="text-[9px] text-slate-400">READY</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 backdrop-blur-sm p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[95vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-2xl border border-sky-500/60 bg-slate-950 text-slate-100 shadow-2xl"
      >
        {/* Top MISSAN OIL COMPANY (MOC) Header Bar */}
        <div
          dir="ltr"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 px-3 py-2"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-stone-950 font-black text-xs">
              MOC
            </div>
            <div>
              <div className="text-xs sm:text-sm font-black tracking-wide text-amber-300">
                MISSAN OIL COMPANY (MOC) · PEG T1
              </div>
              <div className="text-[11px] font-semibold text-sky-300">
                NOOR OILFIELD PUMPS · PROGETTI SWB-01 (11kV) &amp; PMCC-01 (400V)
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-[11px] font-extrabold">
              {(['off', 'manual', 'auto'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onAction({ type: 'set_mode', mode: m })}
                  {...bindLongPress(MODE_HELP[m])}
                  className={`rounded-md px-2 py-1 uppercase cursor-pointer select-none touch-manipulation transition-colors ${
                    plc.mode === m
                      ? m === 'off'
                        ? 'bg-red-600 text-white'
                        : m === 'manual'
                          ? 'bg-amber-500 text-stone-950'
                          : 'bg-emerald-500 text-stone-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m === 'manual' ? 'MAN' : m}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onAction({ type: 'toggle_sound' })}
              {...bindLongPress({
                titleAr: 'كتم أو تشغيل جرس الإنذار (Sound)',
                tag: 'ALARM HORN',
                purposeAr: 'التحكم في صوت صافرة التنبيه عند حدوث أعطال أو تجاوز حدود الحماية.',
                detailsAr: 'كتم الصوت لا يُلغي الإنذار ولا يعالجه؛ تبقى الرسالة نشطة في شريط Alarm Summary حتى يتم الإقرار بها وزوال السبب.',
              })}
              className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold cursor-pointer select-none touch-manipulation ${
                plc.soundOn
                  ? 'border-sky-600/80 bg-sky-950/60 text-sky-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
              title="كتم / تشغيل صوت الإنذار (اضغط مطولاً للشرح)"
            >
              {plc.soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>Sound</span>
            </button>

            <button
              type="button"
              onClick={() => onAction({ type: 'ack_all' })}
              {...bindLongPress({
                titleAr: 'الإقرار بجميع الإنذارات (Ack All)',
                tag: 'ACK ALL',
                purposeAr: 'تأكيد اطلاع المشغّل على جميع الإنذارات غير المُقرّ بها حالياً.',
                detailsAr: 'يتحوّل لون الإنذار النشط من الأحمر المتوهج (ON) إلى الكهرماني (ON(ACK)) ويُسجَّل وقت الإقرار في عمود ACK.',
                warningAr: 'الإقرار بالإنذار لا يزيل العطل الفعلي ولا يُعيد تشغيل المضخات المتوقفة.',
              })}
              className="flex h-8 items-center gap-1 rounded-lg border border-amber-500/70 bg-amber-950/60 px-2.5 text-[11px] font-bold text-amber-200 hover:bg-amber-900/70 cursor-pointer select-none touch-manipulation"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Ack All ({unackedCount})</span>
            </button>

            <button
              type="button"
              onClick={() => onAction({ type: 'reset_all' })}
              {...bindLongPress({
                titleAr: 'إعادة ضبط الأعطال (Reset All)',
                tag: 'RESET ALL',
                purposeAr: 'تصفير جميع إشارات الأعطال المُقفلة (Trips) بعد معالجة السبب الميداني.',
                detailsAr: 'يزيل أعطال المصافي (PDT 001A/B)، وحرارة الملفات، والاهتزاز العالي، وتسرّب الختم، وعدم تطابق الصمام MOV-005.',
                warningAr: 'في المحطة الواقعية يُمنع عمل Reset قبل فحص المعدة ميدانياً والتأكد من زوال الخطر.',
              })}
              className="flex h-8 items-center gap-1 rounded-lg border border-emerald-500/70 bg-emerald-950/60 px-2.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-900/70 cursor-pointer select-none touch-manipulation"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset All</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:bg-red-900 hover:text-white cursor-pointer"
              aria-label="Close PLC Screen"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Top Two-Section Switcher: Details/Info & Control */}
        <div className="grid grid-cols-2 gap-1.5 border-b border-slate-800 bg-slate-900/90 px-3 py-2">
          <button
            type="button"
            onClick={() => setModalSection('info')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold cursor-pointer transition-colors ${
              modalSection === 'info'
                ? 'border-cyan-400 bg-cyan-950/85 text-cyan-200'
                : 'border-slate-700 bg-slate-950/80 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Info className="h-4 w-4 shrink-0" />
            <span>التفاصيل والمعلومات</span>
          </button>
          <button
            type="button"
            onClick={() => setModalSection('control')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold cursor-pointer transition-colors ${
              modalSection === 'control'
                ? 'border-emerald-400 bg-emerald-950/85 text-emerald-200'
                : 'border-slate-700 bg-slate-950/80 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" />
            <span>التحكم</span>
          </button>
        </div>

        {modalSection === 'info' ? (
          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs leading-relaxed text-slate-200">
            {/* 1. What is PLC */}
            <div className="rounded-xl border border-cyan-500/45 bg-cyan-950/30 p-3.5 space-y-1.5">
              <h3 className="text-sm font-extrabold text-cyan-300">
                ما هي شاشة ومنظومة الـ PLC (SCADA · PEG T1)؟
              </h3>
              <p className="text-[11.5px] text-slate-200">
                هي وحدة التحكم المنطقي المبرمج وشاشة المراقبة المركزية الموجودة في الطابق الثاني من بناية الدقيقة. مهمتها قراءة جميع إشارات الحساسات من الميدان (المناسيب، الضغوط، درجات الحرارة، الاهتزاز، ومعدل التدفق)، ثم عرضها للمشغّل وإرسال أوامر التشغيل والإيقاف والفتح والإغلاق للمضخات والصمامات الكهربائية مع تطبيق حمايات الأمان التلقائية (<span className="font-mono-num">Interlocks &amp; Trips</span>).
              </p>
            </div>

            {/* 2. How the Process Works */}
            <div className="rounded-xl border border-slate-700 bg-slate-900/80 p-3.5 space-y-2">
              <h3 className="text-xs font-extrabold text-amber-300">
                طريقة العمل ومسار النفط داخل المنظومة
              </h3>
              <ol className="list-decimal list-inside space-y-1 text-[11.5px] text-slate-200">
                <li>
                  <b>خزانات الجريان (<span className="font-mono-num">Tank A / B</span>):</b> يُراقَب مستوى النفط فيها باستمرار لتأمين سحب آمن للمضخات.
                </li>
                <li>
                  <b>صمامات السحب والمصافي (<span className="font-mono-num">MOV-001 / MOV-003 &amp; Strainers</span>):</b> يدخل النفط عبر الصمامات الكهربائية والمصافي لمنع وصول الشوائب؛ ويراقب فرق الضغط (<span className="font-mono-num">PDT 001A/B</span>) للكشف عن انسداد المصفى.
                </li>
                <li>
                  <b>مضخات التعزيز (<span className="font-mono-num">P-101A / B · 132kW</span>):</b> ترفع ضغط السحب القادم من الخزانات وتغذّي المضخات الرئيسية عبر <span className="font-mono-num">MOV-002 / MOV-004</span>.
                </li>
                <li>
                  <b>المضخات الرئيسية (<span className="font-mono-num">P-102A / B · 615kW VSD</span>):</b> تضخ النفط الخام بضغط عالٍ للتصدير مع إمكانية ضبط سرعتها عبر محوّل التردد (<span className="font-mono-num">SIC-010A/B</span>).
                </li>
                <li>
                  <b>خط الإرجاع والتصدير:</b> يتيح <span className="font-mono-num">MOV-005</span> إرجاع النفط للخزانات عند الحاجة، بينما يُقاس التصدير نحو البزركان عبر <span className="font-mono-num">FT-018A / B</span>.
                </li>
              </ol>
            </div>

            {/* 3. Operating Modes & Color Legend */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-700 bg-slate-900/80 p-3 space-y-1.5">
                <h3 className="text-xs font-extrabold text-emerald-300">
                  أنماط التشغيل والتحكم
                </h3>
                <ul className="space-y-1 text-[11px] text-slate-200">
                  <li><b className="font-mono-num text-emerald-300">AUTO:</b> تنسيق التشغيل وحسابات التصدير تلقائياً مع بقاء جميع الحمايات فعالة.</li>
                  <li><b className="font-mono-num text-amber-300">MAN (Manual):</b> تحكم فردي بكل صمام ومضخة من الشاشة مع بقاء شروط الإنترلوك.</li>
                  <li><b className="font-mono-num text-red-300">OFF:</b> إيقاف كلي ومنع أي أوامر تشغيل أو فتح من اللوحة.</li>
                  <li><b className="font-mono-num text-sky-300">REMOTE / LOCAL:</b> لا تقبل المضخة أو الصمام أوامر الشاشة إلا إذا كان على وضع <span className="font-mono-num">REMOTE</span>.</li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900/80 p-3 space-y-1.5">
                <h3 className="text-xs font-extrabold text-sky-300">
                  دلالة ألوان الصمامات والمضخات في الشاشة
                </h3>
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-sm bg-emerald-600 shrink-0" />
                    <span><b>أخضر (<span className="font-mono-num">OPEN / RUN</span>):</b> الصمام مفتوح أو المضخة تعمل.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-sm bg-red-600 shrink-0" />
                    <span><b>أحمر (<span className="font-mono-num">CLOSED / STOP</span>):</b> الصمام مغلق أو المضخة متوقفة.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-sm bg-yellow-400 shrink-0" />
                    <span><b>أصفر (<span className="font-mono-num">MISMATCH / LOCAL</span>):</b> تحكم محلي، فقدان إشارة، أو حركة انتقالية.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-sm bg-purple-600 shrink-0" />
                    <span><b>بنفسجي (<span className="font-mono-num">FAULT / TRIP</span>):</b> عطل أو فصل حماية يتطلب فحصاً ثم <span className="font-mono-num">Reset</span>.</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Sensors, IO Cards & Interlocks */}
            <div className="rounded-xl border border-slate-700 bg-slate-900/80 p-3.5 space-y-2">
              <h3 className="text-xs font-extrabold text-amber-300">
                رموز الحساسات وكروت الإدخال والإخراج (AI / DI / DO)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2"><b className="font-mono-num text-cyan-300">LT</b> — قياس المستوى</div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2"><b className="font-mono-num text-cyan-300">PT</b> — قياس الضغط</div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2"><b className="font-mono-num text-cyan-300">PDT</b> — فرق ضغط المصافي</div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2"><b className="font-mono-num text-cyan-300">TT</b> — حرارة البيرنك والملفات</div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2"><b className="font-mono-num text-cyan-300">VT</b> — قياس الاهتزاز</div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2"><b className="font-mono-num text-cyan-300">FT</b> — معدل التدفق</div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2"><b className="font-mono-num text-cyan-300">AI</b> — إشارات تماثلية 4–20mA</div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2"><b className="font-mono-num text-cyan-300">DI/DO</b> — إشارات رقمية وأوامر</div>
              </div>
              <p className="text-[11px] text-slate-300">
                <b>تداخلات الحماية (Interlocks):</b> لا تعمل مضخة التعزيز إلا بعد فتح صمامَي السحب والدفع الخاصين بها، ولا تعمل المضخة الرئيسية <span className="font-mono-num">P-102</span> إلا بوجود مضخة تعزيز شغّالة وفتح صماماتها مع سلامة القراءات الحرارية والاهتزازية.
              </p>
            </div>

            {/* 5. Power & UPS Dependency */}
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-3.5 space-y-1.5">
              <h3 className="text-xs font-extrabold text-emerald-300">
                ارتباط الشاشة بالتغذية الكهربائية والبطاريات (Power Station &amp; UPS)
              </h3>
              <p className="text-[11.5px] text-slate-200">
                تتغذى لوحة الـ <span className="font-mono-num">PLC</span> بجهد <span className="font-mono-num">220V</span> من جملون <span className="font-mono-num">Power Station</span> عبر بطاريات <span className="font-mono-num font-bold">APC SRV10KI UPS</span> لمنع انطفائها عند انقطاع الكهرباء، بينما تعتمد المضخات الرئيسية على <span className="font-mono-num">SWB-01 (11kV VSD)</span> ومضخات التعزيز والصمامات الكهربائية على <span className="font-mono-num">PMCC-01 (400V)</span>.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setModalSection('control')}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-500 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>الانتقال إلى شاشة التحكم والمراقبة المباشرة</span>
            </button>
          </div>
        ) : (
        <>
        {/* Subtle long-press hint */}
        <div className="flex items-center justify-center gap-1.5 border-b border-slate-800/80 bg-slate-900/70 px-3 py-1 text-[10px] font-semibold text-amber-300/90">
          <HelpCircle className="h-3 w-3 shrink-0" />
          <span>اضغط مطولاً على أي أمر أو زر في اللوحة لعرض شرحه وفائدته وشروط تشغيله</span>
        </div>

        {/* Scrollable SCADA Canvas */}
        <div
          className="flex-1 overflow-y-auto p-3 space-y-3"
          onClick={() => setSelectedInfo(null)}
        >
          {/* Power Feed Strip + Guided Walkthrough Launch */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs">
            <div className="flex items-center gap-2">
              <Zap className={`h-4 w-4 ${powerStationLive ? 'text-emerald-400' : 'text-red-400'}`} />
              <span className="font-bold text-slate-200">تغذية SWB-01 / PMCC-01:</span>
              <span className={`font-extrabold ${powerStationLive ? 'text-emerald-300' : 'text-red-300'}`}>
                {powerStationLive
                  ? '11kV (P-102 VSD 615kW) & 400V (P-101 132kW) واصلة'
                  : busUp
                    ? 'قاطع جملون Power Station مفصول!'
                    : 'لا توجد كهرباء من بناية الكهرباء!'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onStartWalkthrough && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartWalkthrough();
                  }}
                  className="flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>محاكاة التشغيل خطوة بخطوة</span>
                </button>
              )}
              <button
                type="button"
                onClick={onTogglePowerStation}
                {...bindLongPress({
                  titleAr: 'قاطع تغذية محطة القدرة (Power Station)',
                  tag: 'SWB-01 / PMCC-01 BREAKER',
                  purposeAr: 'توصيل أو فصل التغذية الكهربائية القادمة من جملون Power Station إلى لوحة SWB-01 (11kV) و PMCC-01 (400V).',
                  detailsAr: 'عند الإغلاق تصل الكهرباء إلى مشغلات الصمامات MOV ومضخات التعزيز (132kW) والمضخات الرئيسية (615kW VSD).',
                  warningAr: 'يتطلب توفر جهد على القضبان (Bus) من الشبكة الوطنية أو المولدات في بناية الكهرباء.',
                })}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold cursor-pointer select-none touch-manipulation ${
                  sim.powerStationBreakerClosed
                    ? 'bg-emerald-500 text-stone-950'
                    : 'bg-red-600 text-white'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                <span>{sim.powerStationBreakerClosed ? 'قاطع Power Station: مغلق' : 'توصيل قاطع Power Station'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ups')}
                className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-extrabold cursor-pointer ${
                  getPlcUps(sim).mode === 'online'
                    ? 'border-emerald-500/70 bg-emerald-950/75 text-emerald-200'
                    : getPlcUps(sim).mode === 'bypass'
                      ? 'border-amber-400 bg-amber-950/75 text-amber-200'
                      : getPlcUps(sim).mode === 'battery'
                        ? 'border-red-400 bg-red-950/80 text-red-200 animate-pulse'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                <span className="font-mono-num">
                  UPS: {getPlcUps(sim).mode.toUpperCase()} {Math.round(getPlcUps(sim).batteryPct)}%
                </span>
              </button>
              <button
                type="button"
                onClick={() => onLocateIn3D('power_station')}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-slate-700 cursor-pointer"
              >
                <Focus className="h-3.5 w-3.5" />
                <span>عرض في 3D</span>
              </button>
            </div>
          </div>

          {selectedInfo && (
            <div className="sticky top-0 z-10">
              <PanelElementInfoCard info={selectedInfo} onClose={() => setSelectedInfo(null)} />
            </div>
          )}

          {actionWarning && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/80 bg-amber-950/75 px-3 py-2 text-xs font-bold text-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              <span>{actionWarning}</span>
            </div>
          )}

          {/* Active Tab Body */}
          {activeTab === 'booster' && renderBoosterTab()}
          {activeTab === 'main' && renderMainTab()}
          {activeTab === 'oneline' && renderOneLineTab()}
          {activeTab === 'ai01' && renderAi01Tab()}
          {activeTab === 'ai02' && renderAi02Tab()}
          {activeTab === 'arch' && renderArchTab()}
          {activeTab === 'ups' && (
            <PlcUpsAndPowerPanel
              sim={sim}
              onUpdateSim={onUpdateSim ?? (() => {})}
              showGuide
            />
          )}

          {activeTab === 'process' && (
            <>
              {/* Legend strip for official PEG T1 p.1 colors */}
              <div dir="ltr" className="flex flex-wrap items-center justify-center gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1 text-[10px] font-bold">
                <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-600" /> OPEN / RUN</span>
                <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-red-600" /> CLOSED / STOP</span>
                <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-yellow-400" /> MISMATCH / NO INFO / LOCAL</span>
                <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-purple-600" /> FAULT / TRIP</span>
              </div>

              {/* Process Diagram Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                {/* Column 1: Flow Tanks A & B */}
                <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/85 p-2.5 flex flex-col justify-between space-y-2">
                  <div className="text-center">
                    <div className="text-xs font-extrabold text-amber-300">خزانات الجريان</div>
                    <div className="text-[10px] text-slate-400">CRUDE OIL FROM FLOW TANKS</div>
                  </div>
                  {[
                    { id: 'flow_tank_a', label: 'TANK A', val: sim.flowTankALevel },
                    { id: 'flow_tank_b', label: 'TANK B', val: sim.flowTankBLevel },
                  ].map((t) => (
                    <div
                      key={t.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        showElInfo(t.id);
                      }}
                      className="rounded-xl border border-slate-700 bg-slate-950/80 p-2 space-y-1.5 cursor-pointer hover:border-cyan-500/70"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono-num">
                        <span className="font-bold text-white">{t.label}</span>
                        <span className="font-extrabold text-emerald-300">{t.val.toFixed(1)}%</span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${Math.min(100, Math.max(2, t.val))}%` }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onLocateIn3D(t.id);
                        }}
                        className="w-full rounded-md bg-slate-800 py-0.5 text-[10px] text-amber-300 hover:bg-slate-700 cursor-pointer"
                      >
                        تقريب 3D
                      </button>
                    </div>
                  ))}
                </div>

                {/* Column 2: Suction MOVs & Strainers + MOV-005 Recirc */}
                <div className="lg:col-span-3 rounded-2xl border border-slate-800 bg-slate-900/85 p-2.5 space-y-2.5">
                  <div className="text-center text-xs font-extrabold text-slate-200">
                    صمامات السحب والمصافي (Strainers)
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-slate-950/75 p-2">
                    <div className="grid grid-cols-2 gap-1.5 items-center">
                      {renderMovCard('mov_001', 'MOV-001', true)}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          showElInfo('strainer_a');
                        }}
                        className="rounded-xl border border-slate-600 bg-slate-800/90 p-1.5 text-center space-y-1 cursor-pointer hover:border-cyan-400"
                      >
                        <div className="text-[10px] font-extrabold text-slate-100">STR-A</div>
                        <div className="text-[9px] text-slate-400">PDT 001A</div>
                        <div className={`font-mono-num text-xs font-extrabold ${plc.pdt001a >= 1.2 ? 'text-red-400' : 'text-cyan-300'}`}>
                          {plc.pdt001a.toFixed(2)} bar
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-slate-950/75 p-2">
                    <div className="grid grid-cols-2 gap-1.5 items-center">
                      {renderMovCard('mov_003', 'MOV-003', true)}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          showElInfo('strainer_b');
                        }}
                        className="rounded-xl border border-slate-600 bg-slate-800/90 p-1.5 text-center space-y-1 cursor-pointer hover:border-cyan-400"
                      >
                        <div className="text-[10px] font-extrabold text-slate-100">STR-B</div>
                        <div className="text-[9px] text-slate-400">PDT 001B</div>
                        <div className={`font-mono-num text-xs font-extrabold ${plc.pdt001b >= 1.2 ? 'text-red-400' : 'text-cyan-300'}`}>
                          {plc.pdt001b.toFixed(2)} bar
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-2 flex items-center justify-between gap-2">
                    <div className="text-[10px] space-y-0.5">
                      <div className="font-extrabold text-amber-300">خط الإرجاع للخزانات</div>
                      <div className="text-slate-400">CRUDE OIL TO FLOW TANKS</div>
                    </div>
                    <div className="w-24 shrink-0">{renderMovCard('mov_005', 'MOV-005', true)}</div>
                  </div>
                </div>

                {/* Column 3: Booster Pumps P-101A/B (132 kW, 400V) */}
                <div className="lg:col-span-3 rounded-2xl border border-slate-800 bg-slate-900/85 p-2.5 space-y-2">
                  <div className="text-center text-xs font-extrabold text-rose-300">
                    مضخات التعزيز · Booster (132 kW · 400V)
                  </div>
                  {renderPumpCard('p101a', 'P-101A', 'CUP BB1 · PMCC-01', 'MOV-001 & MOV-002', 132)}
                  {renderMovCard('mov_002', 'MOV-002', true)}
                  {renderPumpCard('p101b', 'P-101B', 'CUP BB1 · PMCC-01', 'MOV-003 & MOV-004', 132)}
                  {renderMovCard('mov_004', 'MOV-004', true)}
                </div>

                {/* Column 4: Main Pumps P-102A/B (615 kW, 11/4.16 kV VSD) */}
                <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/85 p-2.5 space-y-2">
                  <div className="text-center text-xs font-extrabold text-yellow-300">
                    المضخات الرئيسية · Main (615 kW · VSD)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {renderMovCard('mov_006', 'MOV-006', true)}
                    {renderMovCard('mov_007', 'MOV-007', true)}
                  </div>
                  {renderPumpCard('p102a', 'P-102A', 'DVMX · SWB-01 VSD', 'Booster + MOV-006/007', 615)}
                  <div className="grid grid-cols-2 gap-1.5">
                    {renderMovCard('mov_008', 'MOV-008', true)}
                    {renderMovCard('mov_009', 'MOV-009', true)}
                  </div>
                  {renderPumpCard('p102b', 'P-102B', 'DVMX · SWB-01 VSD', 'Booster + MOV-008/009', 615)}

                  <button
                    type="button"
                    dir="ltr"
                    onClick={(e) => {
                      e.stopPropagation();
                      showElInfo('export_header');
                    }}
                    className="w-full rounded-xl border border-emerald-500/70 bg-emerald-950/45 p-2.5 text-center space-y-1 cursor-pointer hover:border-emerald-300"
                  >
                    <div className="text-[11px] font-black tracking-wide text-emerald-300">
                      CRUDE OIL TO BUZRGAN FAO
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-mono-num">
                      <span>
                        FT-018A: <strong className="text-white">{ft018a.toFixed(1)} m³/h</strong>
                      </span>
                      <span>
                        FT-018B: <strong className="text-white">{ft018b.toFixed(1)} m³/h</strong>
                      </span>
                      <span>
                        TOTAL: <strong className="text-amber-300">{plc.buzrganTotalM3.toFixed(1)} m³</strong>
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Field Transmitters & Speed/Flow Setpoints Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-2.5 text-[11px] font-mono-num">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); showElInfo('pt010'); }}
                  className="rounded-lg bg-slate-950/80 px-2.5 py-1.5 flex justify-between cursor-pointer hover:ring-1 hover:ring-cyan-500"
                >
                  <span className="text-slate-400">PT 010</span>
                  <span className="font-bold text-cyan-300">{plc.pt010.toFixed(2)} bar</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); showElInfo('pt012'); }}
                  className="rounded-lg bg-slate-950/80 px-2.5 py-1.5 flex justify-between cursor-pointer hover:ring-1 hover:ring-cyan-500"
                >
                  <span className="text-slate-400">PT 012</span>
                  <span className="font-bold text-cyan-300">{plc.pt012.toFixed(2)} bar</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); showElInfo('pt014'); }}
                  className="rounded-lg bg-slate-950/80 px-2.5 py-1.5 flex justify-between cursor-pointer hover:ring-1 hover:ring-cyan-500"
                >
                  <span className="text-slate-400">PT 014</span>
                  <span className="font-bold text-amber-300">{plc.pt014.toFixed(2)} bar</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); showElInfo('pt016'); }}
                  className="rounded-lg bg-slate-950/80 px-2.5 py-1.5 flex justify-between cursor-pointer hover:ring-1 hover:ring-cyan-500"
                >
                  <span className="text-slate-400">PT 016</span>
                  <span className="font-bold text-amber-300">{plc.pt016.toFixed(2)} bar</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); showElInfo('pt019'); }}
                  className="rounded-lg bg-slate-950/80 px-2.5 py-1.5 flex justify-between cursor-pointer hover:ring-1 hover:ring-cyan-500"
                >
                  <span className="text-slate-400">PT 019A/B</span>
                  <span className="font-bold text-emerald-300">
                    {plc.pt019a.toFixed(1)}/{plc.pt019b.toFixed(1)}
                  </span>
                </button>
                <div
                  onClick={(e) => { e.stopPropagation(); showElInfo('sic'); }}
                  {...bindLongPress({
                    titleAr: 'متحكم سرعة المضخة الرئيسية SIC-010A',
                    tag: 'SIC-010A · VSD SP',
                    purposeAr: 'تغيير نسبة سرعة المضخة الرئيسية P-102A (35% – 100%) عبر وحدة VSD.',
                    detailsAr: 'زيادة السرعة ترفع الضغط ومعدل الضخ FT-018A نحو خط البزركان وتزيد من سحب التيار والقدرة.',
                  })}
                  className="rounded-lg bg-slate-950/80 px-2.5 py-1.5 flex items-center justify-between gap-1 cursor-pointer select-none hover:ring-1 hover:ring-amber-500"
                >
                  <Gauge className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span className="text-slate-400">SIC-010A</span>
                  <input
                    type="range"
                    min={35}
                    max={100}
                    step={5}
                    value={plc.sic010a}
                    onPointerDown={(e) => e.stopPropagation()}
                    onChange={(e) => onAction({ type: 'set_sic', which: 'a', value: Number(e.target.value) })}
                    className="w-14 accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>

              {/* Fault Simulation Toggles */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/85 p-2.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold text-amber-300">
                  <span>محاكاة أعطال مشروع النور (Progetti Protection Trips)</span>
                  <span className="text-[10px] text-slate-400">Fault Simulation</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 text-[10px]">
                  {[
                    { key: 'strainerAClog' as const, label: 'انسداد Strainer A (PDT 001A)', active: plc.faults.strainerAClog },
                    { key: 'strainerBClog' as const, label: 'انسداد Strainer B (PDT 001B)', active: plc.faults.strainerBClog },
                    { key: 'p101aWindingHH' as const, label: 'حرارة ملفات P-101A (>155°C)', active: plc.faults.p101aWindingHH },
                    { key: 'p101aVibHH' as const, label: 'اهتزاز بيرنك P-101A (>7mm/s)', active: Boolean(plc.faults.p101aVibHH) },
                    { key: 'p102aWindingHH' as const, label: 'حرارة ملفات P-102A (>145°C)', active: Boolean(plc.faults.p102aWindingHH) },
                    { key: 'p102bSealLeak' as const, label: 'I_102B2_BRN_ALM (P-102B)', active: plc.faults.p102bSealLeak },
                  ].map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => onAction({ type: 'set_fault', key: f.key, active: !f.active })}
                      {...bindLongPress({
                        titleAr: `محاكاة عطل: ${f.label}`,
                        tag: 'FAULT SIMULATION',
                        purposeAr: 'تفعيل أو إيقاف هذا العطل يدوياً لتدريب المشغّل على تشخيص الإنذارات والاستجابة لها.',
                        detailsAr: f.active
                          ? 'العطل مفعّل حالياً؛ الضغط يزيله، كما يمكنك إزالته عبر زر Reset All بعد الفحص.'
                          : 'عند التفعيل يظهر إنذار في Alarm Summary وتُفعّل حماية الفصل (Trip) إن تجاوز الحد المسموح.',
                      })}
                      className={`rounded-xl border px-2 py-2 text-center font-bold cursor-pointer select-none touch-manipulation transition-colors ${
                        f.active
                          ? 'border-purple-400 bg-purple-900/80 text-purple-100'
                          : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Persistent PEG T1 Alarm Summary Bar (visible across all tabs) */}
          <div dir="ltr" className="rounded-2xl border border-slate-800 bg-slate-900/95 p-2 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-red-300 px-1">
              <span>Alarm Summary ({activeAlarms.length} active · {unackedCount} unacked)</span>
              {activeAlarms.length === 0 && (
                <span className="text-emerald-400 font-normal">SYSTEM NORMAL</span>
              )}
            </div>
            <div className="max-h-28 overflow-y-auto">
              {plc.alarms.length === 0 ? (
                <div className="flex items-center gap-2 rounded-lg bg-slate-950/60 px-2.5 py-2 text-[11px] text-slate-400">
                  <BellOff className="h-3.5 w-3.5" />
                  <span>All PLC signals within limits</span>
                </div>
              ) : (
                <table className="w-full text-[10px] font-mono-num">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 text-left">
                      <th className="py-1 pr-2">Alarm Description</th>
                      <th className="py-1 px-1">Sev</th>
                      <th className="py-1 px-1">Status</th>
                      <th className="py-1 px-1">ON</th>
                      <th className="py-1 px-1">ACK</th>
                      <th className="py-1 px-1">OFF</th>
                      <th className="py-1 pl-1">RST</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plc.alarms.slice(0, 8).map((alm) => (
                      <tr
                        key={alm.id}
                        className={
                          alm.active
                            ? alm.acked
                              ? 'bg-amber-950/30 text-amber-200'
                              : 'bg-red-950/60 text-red-100 font-bold'
                            : 'text-slate-500'
                        }
                      >
                        <td className="py-0.5 pr-2 truncate max-w-[340px]">{alm.tag} · {alm.message}</td>
                        <td className="py-0.5 px-1">{alm.severity}</td>
                        <td className="py-0.5 px-1">{alm.active ? (alm.acked ? 'ON(ACK)' : 'ON') : 'OFF(ACK)'}</td>
                        <td className="py-0.5 px-1">{fmtSec(alm.timestampSec)}</td>
                        <td className="py-0.5 px-1">{fmtSec(alm.timeAckSec)}</td>
                        <td className="py-0.5 px-1">{fmtSec(alm.timeOffSec)}</td>
                        <td className="py-0.5 pl-1">{fmtSec(alm.timeResetSec)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className="text-[10px] text-slate-400 text-center">
            {MOV_LIST.map((m) => `${m.label}: ${m.role}`).join(' · ')}
          </div>
        </div>

        {/* Bottom PEG T1 Navigation Tabs */}
        <div
          dir="ltr"
          className="flex flex-wrap items-center justify-center gap-1 border-t border-slate-800 bg-slate-900 px-2 py-1.5"
        >
          {HMI_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg border px-2.5 py-1.5 text-[10px] sm:text-[11px] font-extrabold tracking-wide cursor-pointer transition-colors ${
                activeTab === tab.id
                  ? 'border-emerald-400 bg-emerald-600 text-white shadow'
                  : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        </>
        )}
      </div>

      {/* Long-press Command Help Overlay */}
      {activeHelp && (
        <div
          dir="rtl"
          onClick={(e) => {
            e.stopPropagation();
            setActiveHelp(null);
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-950/75 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-amber-500/70 bg-stone-950 text-stone-100 shadow-2xl overflow-hidden"
          >
            <div className="flex items-start justify-between gap-2 border-b border-stone-800 bg-gradient-to-l from-stone-900 via-amber-950/40 to-stone-900 px-4 py-3">
              <div className="space-y-1">
                {activeHelp.tag && (
                  <div
                    dir="ltr"
                    className="inline-block rounded bg-amber-500/20 border border-amber-500/40 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-amber-300"
                  >
                    {activeHelp.tag}
                  </div>
                )}
                <div className="flex items-center gap-1.5 text-sm font-black text-white">
                  <HelpCircle className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>{activeHelp.titleAr}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveHelp(null)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800 hover:text-white cursor-pointer"
                aria-label="إغلاق شرح الأمر"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 px-4 py-3.5 text-xs leading-relaxed">
              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
                <div className="mb-1 text-[10px] font-extrabold text-sky-300">الغرض والفائدة</div>
                <p className="text-slate-100">{activeHelp.purposeAr}</p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
                <div className="mb-1 text-[10px] font-extrabold text-emerald-300">كيف يعمل وتفاصيل التشغيل</div>
                <p className="text-slate-200">{activeHelp.detailsAr}</p>
              </div>

              {activeHelp.warningAr && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-500/50 bg-amber-950/40 p-2.5 text-amber-200">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <p>{activeHelp.warningAr}</p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setActiveHelp(null)}
                className="w-full rounded-xl bg-amber-500 py-2 text-xs font-black text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors"
              >
                فهمت
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
