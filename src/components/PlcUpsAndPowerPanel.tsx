import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  BatteryLow,
  BatteryWarning,
  CheckCircle2,
  Power,
  ShieldCheck,
  Zap,
  ZapOff,
} from 'lucide-react';
import { PlcUpsState, SimulationState } from '../scene/types';
import {
  getPlcUps,
  isPlcUpsBusLive,
  isPlcUpsSourceLive,
  operatePlcUps,
} from '../simulation/stationSimulation';

interface PlcUpsAndPowerPanelProps {
  sim: SimulationState;
  onUpdateSim: (updater: (prev: SimulationState) => SimulationState) => void;
  compact?: boolean;
  showGuide?: boolean;
  viewMode?: 'all' | 'ups_steps' | 'power_panel';
  onEnterPowerStation?: () => void;
}

const FEEDER_ROWS: {
  key: keyof PlcUpsState['feeders'];
  seq?: string;
  enTag: string;
  arLabel: string;
  note?: string;
  loadA: string;
}[] = [
  {
    key: 'coolingVfdB',
    enTag: 'COOLING VFD 2',
    arLabel: 'تبريد V.F.D B',
    loadA: '14 A',
  },
  {
    key: 'plc220v63A',
    seq: 'ثالثاً',
    enTag: 'SPARE 63A',
    arLabel: '220V الى PLC الدقيقة',
    note: 'تأكد من تشغيل القواطع (أولاً ثم ثانياً) قبل تشغيله',
    loadA: '18 A',
  },
  {
    key: 'controlMain160A',
    seq: 'أولاً',
    enTag: 'SPARE 160A',
    arLabel: 'مغذي السيطرة الرئيسي حالياً',
    loadA: '62 A',
  },
  {
    key: 'powerStationFeed',
    seq: 'ثانياً',
    enTag: 'CONTROL ROOM SWITCHBOARD',
    arLabel: 'محطة القدرة POWER STATION',
    loadA: '88 A',
  },
];

export const PlcUpsAndPowerPanel: React.FC<PlcUpsAndPowerPanelProps> = ({
  sim,
  onUpdateSim,
  compact = false,
  showGuide = true,
  viewMode = 'all',
  onEnterPowerStation,
}) => {
  const ups = getPlcUps(sim);
  const busUp = isPlcUpsBusLive(sim);
  const sourceLive = isPlcUpsSourceLive(sim);

  const [holdPct, setHoldPct] = useState(0);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

  const clearHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldPct(0);
  };

  useEffect(() => () => clearHold(), []);

  const startHoldPowerOff = () => {
    clearHold();
    holdStartRef.current = Date.now();
    holdTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - holdStartRef.current;
      const pct = Math.min(100, (elapsed / 1800) * 100);
      setHoldPct(pct);
      if (pct >= 100) {
        clearHold();
        onUpdateSim((p) => operatePlcUps(p, { type: 'hold_power_off' }));
      }
    }, 60);
  };

  const modeBadge =
    ups.mode === 'online'
      ? { label: 'ONLINE (تغذية + شحن)', cls: 'border-emerald-400 bg-emerald-950/80 text-emerald-200' }
      : ups.mode === 'bypass'
        ? { label: 'BYPASS (للصيانة فقط)', cls: 'border-amber-400 bg-amber-950/80 text-amber-200' }
        : ups.mode === 'battery'
          ? { label: 'BATTERY (انقطاع المصدر!)', cls: 'border-red-400 bg-red-950/80 text-red-200 animate-pulse' }
          : { label: 'OFF (متوقف)', cls: 'border-stone-600 bg-stone-900 text-stone-300' };

  const battColor =
    ups.batteryPct > 50
      ? 'bg-emerald-500'
      : ups.batteryPct > 20
        ? 'bg-amber-400'
        : 'bg-red-500';

  const step1Done =
    busUp &&
    ups.feeders.controlMain160A &&
    ups.feeders.powerStationFeed &&
    ups.feeders.plc220v63A;
  const step2Done = ups.rearBreakerOn && ups.mode !== 'off';
  const step3Done = ups.mode === 'online';
  const step4BatteryActive = ups.mode === 'battery';

  const showUpsStatusBlock = viewMode !== 'power_panel';
  const showFeederPanelBlock = viewMode !== 'ups_steps';

  return (
    <div className="space-y-3 text-xs" dir="rtl">
      {showUpsStatusBlock && (
        <div className="rounded-xl border border-slate-700 bg-slate-950/90 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {ups.charging ? (
                <BatteryCharging className="h-4 w-4 text-emerald-400" />
              ) : ups.discharging ? (
                <BatteryWarning className="h-4 w-4 text-red-400 animate-pulse" />
              ) : ups.batteryPct <= 20 ? (
                <BatteryLow className="h-4 w-4 text-red-400" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-sky-400" />
              )}
              <span className="font-extrabold text-slate-100">محاكاة بطاريات و UPS منظومة PLC</span>
            </div>
            <span className={`rounded-lg border px-2 py-0.5 text-[10.5px] font-extrabold ${modeBadge.cls}`}>
              {modeBadge.label}
            </span>
          </div>

          {/* Mini live power flow bar */}
          <div className="grid grid-cols-4 gap-1 text-center text-[10px] font-bold">
            <div className={`rounded-lg border p-1.5 ${sourceLive ? 'border-emerald-500/70 bg-emerald-950/40 text-emerald-200' : 'border-red-500/60 bg-red-950/35 text-red-200'}`}>
              <div>{sourceLive ? '220V واصل' : 'مقطوع'}</div>
              <div className="text-[9px] text-slate-400">Power Station</div>
            </div>
            <div className={`rounded-lg border p-1.5 ${ups.rearBreakerOn ? 'border-sky-500/70 bg-sky-950/40 text-sky-200' : 'border-stone-700 bg-stone-900 text-stone-400'}`}>
              <div>{ups.rearBreakerOn ? 'ON' : 'OFF'}</div>
              <div className="text-[9px] text-slate-400">القاطع الخلفي</div>
            </div>
            <div className={`rounded-lg border p-1.5 ${ups.mode === 'online' ? 'border-emerald-500/70 bg-emerald-950/40 text-emerald-200' : ups.mode === 'bypass' ? 'border-amber-500/70 bg-amber-950/40 text-amber-200' : ups.mode === 'battery' ? 'border-red-500/80 bg-red-950/45 text-red-200' : 'border-stone-700 bg-stone-900 text-stone-400'}`}>
              <div className="font-mono-num">{ups.mode.toUpperCase()}</div>
              <div className="text-[9px] text-slate-400">حالة الـ UPS</div>
            </div>
            <div className={`rounded-lg border p-1.5 ${ups.output220vOk ? 'border-emerald-500/70 bg-emerald-950/40 text-emerald-200' : 'border-red-500/70 bg-red-950/40 text-red-200'}`}>
              <div>{ups.output220vOk ? 'PLC شغال' : 'بدون تغذية'}</div>
              <div className="text-[9px] text-slate-400">خرج 220V</div>
            </div>
          </div>

          {/* Battery bank bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300 font-bold">
                خزين البطاريات ({ups.charging ? 'جاري الشحن...' : ups.discharging ? 'تفريغ لتغذية PLC!' : 'مستقر'})
              </span>
              <span className="font-mono-num font-extrabold text-amber-300">
                {Math.round(ups.batteryPct)}%
              </span>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-full border border-slate-700 bg-slate-900">
              <div
                className={`h-full transition-all duration-300 ${battColor}`}
                style={{ width: `${Math.round(ups.batteryPct)}%` }}
              />
            </div>
          </div>

          {ups.lastNotice && (
            <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/60 bg-amber-950/50 p-2 text-[11px] text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400 mt-0.5" />
              <span>{ups.lastNotice}</span>
            </div>
          )}

          {/* UPS Interactive Controls */}
          <div className={`grid gap-1.5 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'}`}>
            <button
              type="button"
              onClick={() => onUpdateSim((p) => operatePlcUps(p, { type: 'toggle_rear_breaker' }))}
              className={`min-h-[40px] rounded-xl border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
                ups.rearBreakerOn
                  ? 'border-emerald-500/80 bg-emerald-950/70 text-emerald-200'
                  : 'border-stone-600 bg-stone-800 text-stone-200'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              <span>القاطع الخلفي: {ups.rearBreakerOn ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateSim((p) => operatePlcUps(p, { type: 'press_mode_button' }))}
              className={`min-h-[40px] rounded-xl border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
                ups.mode === 'online'
                  ? 'border-sky-400 bg-sky-950/80 text-sky-100'
                  : ups.mode === 'bypass'
                    ? 'border-amber-400 bg-amber-500 text-stone-950'
                    : 'border-stone-700 bg-stone-800 text-stone-300'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>
                {ups.mode === 'bypass'
                  ? 'تحويل إلى Online'
                  : ups.mode === 'online'
                    ? 'تحويل إلى ByPass (صيانة)'
                    : 'تشغيل (ByPass)'}
              </span>
            </button>

            <button
              type="button"
              onPointerDown={startHoldPowerOff}
              onPointerUp={clearHold}
              onPointerLeave={clearHold}
              onPointerCancel={clearHold}
              className="relative overflow-hidden min-h-[40px] rounded-xl border border-red-500/75 bg-red-950/75 px-2.5 py-1.5 text-[11px] font-bold text-red-100 cursor-pointer flex items-center justify-center gap-1.5 select-none"
            >
              {holdPct > 0 && (
                <span
                  className="absolute inset-y-0 right-0 bg-red-500/45 transition-all"
                  style={{ width: `${holdPct}%` }}
                />
              )}
              <ZapOff className="relative h-3.5 w-3.5" />
              <span className="relative">
                {holdPct > 0 ? 'ابقَ ضاغطاً للإطفاء...' : 'اضغط مطوّلاً لإطفاء الـ UPS'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Step-by-Step Guided Battery/UPS Simulation (when clicking UPS inside بناية الدقيقة) */}
      {viewMode === 'ups_steps' && (
        <div className="space-y-2">
          <div className="text-[11px] font-extrabold text-amber-300">
            خطوات تشغيل وإطفاء بطاريات و UPS منظومة PLC (خطوة بخطوة):
          </div>

          {/* Step 1: Power Station Source */}
          <div className={`rounded-xl border p-2.5 space-y-1.5 ${step1Done ? 'border-emerald-500/70 bg-emerald-950/25' : 'border-amber-500/70 bg-amber-950/20'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-stone-100">
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${step1Done ? 'bg-emerald-500 text-stone-950' : 'bg-amber-400 text-stone-950'}`}>
                  1
                </span>
                <span>تغذية مصدر 220V من بنل Power Station</span>
              </div>
              <span className={`text-[10px] font-extrabold ${step1Done ? 'text-emerald-300' : 'text-amber-300'}`}>
                {step1Done ? 'مكتملة' : 'بانتظار التشغيل'}
              </span>
            </div>
            <p className="text-[10.5px] leading-relaxed text-stone-300">
              من داخل جملون <span className="font-mono-num">Power Station</span> شغّل بالترتيب: <b className="text-red-300">أولاً</b> <span className="font-mono-num">SPARE 160A</span> مغذي السيطرة الرئيسي → <b className="text-red-300">ثانياً</b> <span className="font-mono-num">POWER STATION</span> محطة القدرة → <b className="text-red-300">ثالثاً</b> <span className="font-mono-num">SPARE 63A (220V)</span> إلى <span className="font-mono-num">PLC</span> الدقيقة.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {onEnterPowerStation && (
                <button
                  type="button"
                  onClick={onEnterPowerStation}
                  className="min-h-[34px] rounded-lg border border-amber-400 bg-amber-500 px-2.5 py-1 text-[10.5px] font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer"
                >
                  الدخول إلى جملون Power Station
                </button>
              )}
              {!step1Done && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSim((p) => {
                      let next = p;
                      if (!getPlcUps(next).feeders.controlMain160A) {
                        next = operatePlcUps(next, { type: 'toggle_feeder', key: 'controlMain160A' });
                      }
                      if (!getPlcUps(next).feeders.powerStationFeed) {
                        next = operatePlcUps(next, { type: 'toggle_feeder', key: 'powerStationFeed' });
                      }
                      if (!getPlcUps(next).feeders.plc220v63A) {
                        next = operatePlcUps(next, { type: 'toggle_feeder', key: 'plc220v63A' });
                      }
                      return next;
                    })
                  }
                  className="min-h-[34px] rounded-lg border border-emerald-500/70 bg-emerald-950/75 px-2.5 py-1 text-[10.5px] font-bold text-emerald-200 hover:bg-emerald-900 cursor-pointer"
                >
                  تشغيل المغذيات بالترتيب
                </button>
              )}
            </div>
          </div>

          {/* Step 2: Rear Breaker -> ByPass */}
          <div className={`rounded-xl border p-2.5 space-y-1.5 ${step2Done ? 'border-emerald-500/70 bg-emerald-950/25' : step1Done ? 'border-amber-500/70 bg-amber-950/20' : 'border-stone-700 bg-stone-900/50'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-stone-100">
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${step2Done ? 'bg-emerald-500 text-stone-950' : 'bg-stone-700 text-stone-200'}`}>
                  2
                </span>
                <span>تشغيل مفتاح القاطع خلف الـ UPS (يشتغل ByPass)</span>
              </div>
              <span className={`text-[10px] font-extrabold ${step2Done ? 'text-emerald-300' : 'text-stone-400'}`}>
                {ups.rearBreakerOn ? 'ON' : 'OFF'}
              </span>
            </div>
            <p className="text-[10.5px] text-stone-300">
              عند تشغيل القاطع الخلفي يشتغل الـ UPS مباشرة على وضع <span className="font-mono-num font-bold text-amber-300">ByPass</span> (تمرير المصدر مباشرة للوحة بدون بطاريات — للصيانة فقط).
            </p>
            <button
              type="button"
              onClick={() => onUpdateSim((p) => operatePlcUps(p, { type: 'toggle_rear_breaker' }))}
              className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-[10.5px] font-bold cursor-pointer ${
                ups.rearBreakerOn
                  ? 'border-emerald-500/70 bg-emerald-950/75 text-emerald-200'
                  : 'border-amber-400 bg-amber-500 text-stone-950'
              }`}
            >
              {ups.rearBreakerOn ? 'فصل القاطع الخلفي' : 'تشغيل القاطع الخلفي'}
            </button>
          </div>

          {/* Step 3: Switch to Online */}
          <div className={`rounded-xl border p-2.5 space-y-1.5 ${step3Done ? 'border-emerald-500/70 bg-emerald-950/25' : step2Done ? 'border-amber-500/70 bg-amber-950/20' : 'border-stone-700 bg-stone-900/50'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-stone-100">
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${step3Done ? 'bg-emerald-500 text-stone-950' : 'bg-stone-700 text-stone-200'}`}>
                  3
                </span>
                <span>الضغط مرة ثانية للتحويل إلى Online</span>
              </div>
              <span className={`text-[10px] font-extrabold font-mono-num ${step3Done ? 'text-emerald-300' : 'text-stone-400'}`}>
                {ups.mode.toUpperCase()}
              </span>
            </div>
            <p className="text-[10.5px] text-stone-300">
              في وضع <span className="font-mono-num font-bold text-emerald-300">Online</span> يقوم الـ UPS بتغذية اللوحة وشحن البطاريات بآن واحد دون الحاجة للأخذ من خزين البطاريات.
            </p>
            <button
              type="button"
              onClick={() => onUpdateSim((p) => operatePlcUps(p, { type: 'press_mode_button' }))}
              className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-[10.5px] font-bold cursor-pointer ${
                ups.mode === 'bypass'
                  ? 'border-sky-400 bg-sky-500 text-stone-950'
                  : 'border-stone-600 bg-stone-800 text-stone-200'
              }`}
            >
              {ups.mode === 'bypass' ? 'تحويل الآن إلى Online' : ups.mode === 'online' ? 'تحويل إلى ByPass (صيانة)' : 'اضغط زر التحويل'}
            </button>
          </div>

          {/* Step 4: Test Power Loss -> Automatic Battery */}
          <div className={`rounded-xl border p-2.5 space-y-1.5 ${step4BatteryActive ? 'border-red-500/80 bg-red-950/30' : 'border-stone-700 bg-stone-900/50'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-stone-100">
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${step4BatteryActive ? 'bg-red-500 text-white' : 'bg-stone-700 text-stone-200'}`}>
                  4
                </span>
                <span>اختبار انقطاع المصدر ← التحوّل التلقائي إلى Battery</span>
              </div>
            </div>
            <p className="text-[10.5px] text-stone-300">
              عند انقطاع قاطع <span className="font-mono-num">220V</span> يتحول الـ UPS تلقائياً لحالة <span className="font-mono-num font-bold text-red-300">Battery</span> ويبدأ بتفريغ البطاريات حتى تبقى منظومة <span className="font-mono-num">PLC</span> شغّالة.
            </p>
            <button
              type="button"
              onClick={() => onUpdateSim((p) => operatePlcUps(p, { type: 'toggle_feeder', key: 'plc220v63A' }))}
              className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-[10.5px] font-bold cursor-pointer ${
                ups.feeders.plc220v63A
                  ? 'border-red-500/70 bg-red-950/75 text-red-100 hover:bg-red-900'
                  : 'border-emerald-500/70 bg-emerald-950/75 text-emerald-200 hover:bg-emerald-900'
              }`}
            >
              {ups.feeders.plc220v63A ? 'محاكاة قطع مصدر 220V' : 'إرجاع مصدر 220V (عودة Online)'}
            </button>
          </div>

          {/* Step 5: Safe Shutdown */}
          <div className="rounded-xl border border-red-500/35 bg-red-950/20 p-2.5 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-red-200">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-800 text-white text-[10px] font-black">
                5
              </span>
              <span>عملية الإطفاء الصحيحة</span>
            </div>
            <p className="text-[10.5px] text-stone-300">
              إطفاء المصدر أولاً (قاطع <span className="font-mono-num">220V</span>) ثم الضغط المطوّل على زر <span className="font-mono-num font-bold text-red-300">Power</span> أعلاه لبضعة ثوانٍ فيتم إيقاف الـ UPS بأمان.
            </p>
          </div>
        </div>
      )}

      {/* Authentic Power Station Feeder Panel Replica (Matching Attached Photo Page 2) */}
      {showFeederPanelBlock && (
        <div className="rounded-xl border-2 border-stone-500 bg-[#d5d0c5] p-2.5 text-stone-900 shadow-inner space-y-1.5">
          <div className="flex items-center justify-between border-b border-stone-400 pb-1.5">
            <div className="text-[11px] font-black text-stone-900">
              بنل مغذيات Power Station (مطابق لصورة المحطة)
            </div>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                busUp ? 'bg-emerald-700 text-white' : 'bg-red-700 text-white'
              }`}
            >
              {busUp ? 'BUS مغذّى' : 'انقطاع من الكهرباء'}
            </span>
          </div>

          <div className="space-y-1.5">
            {FEEDER_ROWS.map((row) => {
              const on = ups.feeders[row.key];
              const energized = busUp && on;
              return (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-2 rounded-lg border border-stone-500/80 bg-[#e2ddd2] px-2 py-2 shadow-xs"
                >
                  {/* Red Handwritten-style Sequence Badge (أولاً / ثانياً / ثالثاً) */}
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    {row.seq ? (
                      <span className="shrink-0 rounded border border-red-700/40 bg-red-600/10 px-1.5 py-0.5 text-[11px] font-black text-red-700">
                        {row.seq}
                      </span>
                    ) : (
                      <span className="w-[40px] shrink-0" />
                    )}

                    {/* White printed Arabic sticker */}
                    <div className="min-w-0">
                      <div className="inline-block rounded bg-white/95 border border-stone-400 px-1.5 py-0.5 text-[10.5px] font-black text-stone-900 leading-tight">
                        {row.arLabel}
                      </div>
                      <div className="font-mono-num text-[9.5px] font-bold text-stone-600 mt-0.5">
                        {row.enTag}
                      </div>
                      {row.note && (
                        <div className="mt-0.5 rounded bg-amber-200/85 border border-amber-500/60 px-1 py-0.5 text-[9px] font-bold text-amber-950">
                          {row.note}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* MCCB Breaker Switch + Mini Analog Ammeter */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div
                      className="hidden sm:flex flex-col items-center justify-center h-9 w-9 rounded border border-stone-700 bg-white text-[8px] font-mono-num font-bold text-stone-800"
                      title="أميتر تناظري"
                    >
                      <span>A</span>
                      <span className={energized ? 'text-emerald-700' : 'text-stone-400'}>
                        {energized ? row.loadA : '0 A'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSim((p) => operatePlcUps(p, { type: 'toggle_feeder', key: row.key }))
                      }
                      className={`min-h-[38px] min-w-[66px] rounded-md border-2 px-2 py-1 text-[10.5px] font-black cursor-pointer transition-colors ${
                        on
                          ? 'border-stone-800 bg-emerald-700 text-white hover:bg-emerald-600'
                          : 'border-stone-700 bg-red-700 text-white hover:bg-red-600'
                      }`}
                    >
                      {on ? 'ON مغلق' : 'OFF مفتوح'}
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Bottom strip visible in photo */}
            <div className="flex items-center justify-between rounded-lg border border-stone-400 bg-[#d8d3c8] px-2 py-1 text-[10px] text-stone-700">
              <span className="font-bold">مسقفة الإنارة</span>
              <span className="font-mono-num text-[9px]">INT. LGT S/S SCKT + HVAC</span>
            </div>
          </div>
        </div>
      )}

      {/* Clear Iraqi / Arabic Guide from Attached PDF */}
      {showGuide && viewMode !== 'ups_steps' && (
        <div className="rounded-xl border border-cyan-500/40 bg-cyan-950/35 p-3 space-y-2 text-[11px] leading-relaxed text-stone-200">
          <div className="flex items-center gap-1.5 font-extrabold text-cyan-300 text-xs">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>تفاصيل عمل بطاريات و UPS منظومة PLC (من الملف المرفق)</span>
          </div>

          <div>
            <span className="font-bold text-amber-300">أوضاع تشغيل الـ UPS: </span>
            بوجود كهرباء يشتغل بحالتين: <span className="font-mono-num font-bold">1. ByPass</span> (للصيانة فقط، يمرر المصدر مباشرة للوحة بدون بطاريات)، و<span className="font-mono-num font-bold">2. Online</span> (يغذي اللوحة ويشحن البطاريات بآن واحد بدون ما يسحب منها). وعند انقطاع المصدر يتحول تلقائياً إلى <span className="font-mono-num font-bold">Battery</span> حتى ما يطفى الـ PLC.
          </div>

          <div className="space-y-0.5 rounded-lg border border-stone-800 bg-stone-950/65 p-2">
            <div className="font-bold text-emerald-300">طريقة التشغيل بالترتيب:</div>
            <div>1. من بنل Power Station: شغّل <span className="text-red-300 font-bold">أولاً</span> مغذي السيطرة الرئيسي (<span className="font-mono-num">160A</span>) → <span className="text-red-300 font-bold">ثانياً</span> محطة القدرة <span className="font-mono-num">POWER STATION</span> → <span className="text-red-300 font-bold">ثالثاً</span> قاطع <span className="font-mono-num">220V</span> إلى <span className="font-mono-num">PLC</span> الدقيقة (<span className="font-mono-num">63A</span>).</div>
            <div>2. شغّل مفتاح القاطع الموجود <b>خلف الـ UPS</b>.</div>
            <div>3. راح يشتغل الـ UPS مباشرة على وضع <span className="font-mono-num">ByPass</span>.</div>
            <div>4. اضغط مرة ثانية للتحويل إلى وضع <span className="font-mono-num">Online</span> حتى يغذي اللوحة ويشحن البطاريات.</div>
          </div>

          <div className="rounded-lg border border-red-500/35 bg-red-950/35 p-2 text-red-100">
            <span className="font-bold text-red-300">طريقة الإطفاء الصحيحة: </span>
            تطفي مصدر الـ <span className="font-mono-num">220V</span> أولاً، وبعدين تضغط على زر الـ <span className="font-mono-num">Power</span> لبضعة ثوانٍ حتى يطفى الـ UPS بأمان.
          </div>
        </div>
      )}
    </div>
  );
};
