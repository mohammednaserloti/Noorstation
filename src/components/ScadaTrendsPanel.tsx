import React, { useMemo } from 'react';
import { Activity, X } from 'lucide-react';

export interface ScadaTrendSample {
  t: number;
  s1Level: number;
  s2Level: number;
  s3Level: number;
  s1Pressure: number;
  exportRate: number;
  airBar: number;
}

interface ScadaTrendsPanelProps {
  open: boolean;
  samples: ScadaTrendSample[];
  onClose: () => void;
}

function buildPolyline(
  values: number[],
  minVal: number,
  maxVal: number,
  width: number,
  height: number,
): string {
  if (values.length === 0) return '';
  const span = Math.max(0.001, maxVal - minVal);
  const stepX = values.length > 1 ? width / (values.length - 1) : width;
  return values
    .map((v, idx) => {
      const clamped = Math.max(minVal, Math.min(maxVal, v));
      const x = idx * stepX;
      const y = height - ((clamped - minVal) / span) * (height - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export const ScadaTrendsPanel: React.FC<ScadaTrendsPanelProps> = ({
  open,
  samples,
  onClose,
}) => {
  const latest = samples[samples.length - 1] ?? null;

  const charts = useMemo(() => {
    const W = 230;
    const H = 48;
    const s1Levels = samples.map((s) => s.s1Level);
    const s2Levels = samples.map((s) => s.s2Level);
    const s3Levels = samples.map((s) => s.s3Level);
    const pressures = samples.map((s) => s.s1Pressure);
    const flows = samples.map((s) => s.exportRate);
    const airVals = samples.map((s) => s.airBar);
    const maxFlow = Math.max(100, ...flows) * 1.15;

    return {
      W,
      H,
      s1LevelLine: buildPolyline(s1Levels, 0, 60, W, H),
      s2LevelLine: buildPolyline(s2Levels, 0, 60, W, H),
      s3LevelLine: buildPolyline(s3Levels, 0, 60, W, H),
      pressureLine: buildPolyline(pressures, 0, 16, W, H),
      flowLine: buildPolyline(flows, 0, maxFlow, W, H),
      maxFlow,
      airLine: buildPolyline(airVals, 0, 9, W, H),
    };
  }, [samples]);

  if (!open) return null;

  return (
    <div
      dir="rtl"
      className="pointer-events-auto fixed bottom-[88px] right-2 sm:right-3 z-30 w-[min(290px,calc(100vw-16px))] rounded-2xl border border-sky-500/55 bg-stone-950/94 p-3 text-stone-100 shadow-2xl space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Activity className="h-4 w-4 text-sky-400 shrink-0" />
          <span className="text-xs font-black text-white truncate">الترندات الحية (آخر دقيقة)</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-stone-800 text-stone-300 hover:bg-red-900/70 hover:text-white cursor-pointer"
          aria-label="إغلاق الترندات الحية"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Levels S1 / S2 / S3 */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-bold">
          <span className="text-stone-300">مستوى العازلات (0-60)</span>
          <div className="flex items-center gap-1.5 font-mono-num">
            <span className="text-emerald-400">S1:{latest ? latest.s1Level.toFixed(0) : '-'}</span>
            <span className="text-sky-400">S2:{latest ? latest.s2Level.toFixed(0) : '-'}</span>
            <span className="text-amber-400">S3:{latest ? latest.s3Level.toFixed(0) : '-'}</span>
          </div>
        </div>
        <svg viewBox={`0 0 ${charts.W} ${charts.H}`} className="w-full h-12 rounded-lg bg-stone-900 border border-stone-800">
          <line x1="0" y1={charts.H / 2} x2={charts.W} y2={charts.H / 2} stroke="#292524" strokeDasharray="3,3" />
          {charts.s1LevelLine && <polyline fill="none" stroke="#34d399" strokeWidth="1.8" points={charts.s1LevelLine} />}
          {charts.s2LevelLine && <polyline fill="none" stroke="#38bdf8" strokeWidth="1.8" points={charts.s2LevelLine} />}
          {charts.s3LevelLine && <polyline fill="none" stroke="#fbbf24" strokeWidth="1.8" points={charts.s3LevelLine} />}
        </svg>
      </div>

      {/* S1 Pressure */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-bold">
          <span className="text-stone-300">ضغط العازلة الأولى S1</span>
          <span className="font-mono-num text-yellow-300">
            {latest ? `${latest.s1Pressure.toFixed(1)} kg/cm²` : '-'}
          </span>
        </div>
        <svg viewBox={`0 0 ${charts.W} ${charts.H}`} className="w-full h-10 rounded-lg bg-stone-900 border border-stone-800">
          {charts.pressureLine && <polyline fill="none" stroke="#fde047" strokeWidth="1.8" points={charts.pressureLine} />}
        </svg>
      </div>

      {/* Export Flow */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-bold">
          <span className="text-stone-300">تصدير النفط (m³/h)</span>
          <span className="font-mono-num text-emerald-300">
            {latest ? `${latest.exportRate.toFixed(0)} m³/h` : '-'}
          </span>
        </div>
        <svg viewBox={`0 0 ${charts.W} ${charts.H}`} className="w-full h-10 rounded-lg bg-stone-900 border border-stone-800">
          {charts.flowLine && <polyline fill="none" stroke="#4ade80" strokeWidth="1.8" points={charts.flowLine} />}
        </svg>
      </div>

      {/* Instrument Air */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-bold">
          <span className="text-stone-300">هواء الأجهزة (Bar)</span>
          <span className="font-mono-num text-cyan-300">
            {latest ? `${latest.airBar.toFixed(1)} bar` : '-'}
          </span>
        </div>
        <svg viewBox={`0 0 ${charts.W} ${charts.H}`} className="w-full h-10 rounded-lg bg-stone-900 border border-stone-800">
          {charts.airLine && <polyline fill="none" stroke="#22d3ee" strokeWidth="1.8" points={charts.airLine} />}
        </svg>
      </div>
    </div>
  );
};
