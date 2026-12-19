import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  Power,
  RotateCcw,
  Search,
  ShieldAlert,
  Thermometer,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { ActiveFaultGuideBar } from './ActiveFaultGuideBar';
import { FaultGuideEntry, getActiveFaultGuides } from '../data/faultGuidance';
import {
  getSwitchgearItemLiveStatus,
  SWITCHGEAR_BAYS,
  SWITCHGEAR_ITEMS,
  SwitchgearItemInfo,
} from '../data/switchgearCatalog';
import {
  FeederBreakerId,
  RuhrPanelFaults,
  SimulationState,
  SwitchgearBayId,
  SwitchgearFaults,
} from '../scene/types';

interface SwitchgearHudProps {
  sim: SimulationState;
  activeBay: SwitchgearBayId;
  inspectedItem: SwitchgearItemInfo | null;
  actionWarning: string | null;
  sgItemOverlayRef: React.RefObject<HTMLDivElement | null>;
  onSelectBay: (bayId: SwitchgearBayId) => void;
  onSelectSearchResult: (targetId: string) => void;
  onOpenRuhrModal: (tab?: 'info' | 'steps' | 'circuit') => void;
  onExitBuilding: () => void;
  onDismissInfo: () => void;
  onTriggerRoFault: () => void;
  onClearRoFault: () => void;
  onSetSectionFault: (
    faultKey: keyof Omit<SwitchgearFaults, 'feederFaults'> | 'feeder',
    active: boolean,
    feederId?: FeederBreakerId,
  ) => void;
  onSetRuhrFault: (key: keyof RuhrPanelFaults, active: boolean) => void;
  onClearAllFaults: () => void;
  onNavigateFaultGuide?: (guide: FaultGuideEntry) => void;
}

const FEEDER_FAULT_LABELS: { id: FeederBreakerId; labelAr: string }[] = [
  { id: 'prod_inst', labelAr: 'بناية الإنتاج والدقيقة' },
  { id: 'elec_ctrl_room', labelAr: 'غرفة السيطرة الكهربائية' },
  { id: 'cathodic_prot', labelAr: 'الحماية الكاثودية' },
  { id: 'liquefaction_telecom', labelAr: 'الإسالة + الاتصالات' },
  { id: 'safety_caravans', labelAr: 'كرفانات السلامة' },
  { id: 'fire_bldg', labelAr: 'بناية الإطفاء' },
  { id: 'metering_bldg', labelAr: 'بناية العدادات' },
  { id: 'telecom_tower', labelAr: 'برج الاتصالات' },
  { id: 'canteen_bldg', labelAr: 'بناية المطعم' },
];

const RUHR_FAULT_LABELS: { key: keyof RuhrPanelFaults; labelAr: string }[] = [
  { key: 'suctionPs', labelAr: 'تريب ضغط السحب (-S5 P.S.)' },
  { key: 'dischargePs', labelAr: 'تريب ضغط الطرد (Discharge P.S.)' },
  { key: 'mcc', labelAr: 'عطل حماية القاطع (-S7 MCC)' },
  { key: 'esd', labelAr: 'فصل إيقاف الطوارئ (-S6 ESD)' },
  { key: 'spareTrip', labelAr: 'تريب الحماية الإضافية (Spare)' },
];

const FloatingSgItemCard: React.FC<{
  item: SwitchgearItemInfo;
  sim: SimulationState;
  actionWarning: string | null;
  onDismiss: () => void;
}> = ({ item, sim, actionWarning, onDismiss }) => {
  const [expanded, setExpanded] = useState(false);
  const liveStatus = getSwitchgearItemLiveStatus(item.id, sim);
  const hasDetails = Boolean(item.descriptionAr?.trim() || item.effectAr?.trim());

  const statusColorClass =
    liveStatus.tone === 'active'
      ? 'text-emerald-300'
      : liveStatus.tone === 'fault'
        ? 'text-red-300'
        : liveStatus.tone === 'standby'
          ? 'text-amber-300'
          : 'text-stone-400';

  return (
    <div className="pointer-events-auto w-[min(272px,calc(100vw-24px))] rounded-2xl border border-amber-500/80 bg-stone-950/96 p-2.5 text-right shadow-2xl space-y-1.5">
      <div className="flex items-start justify-between gap-1.5">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h3 className="text-xs font-extrabold text-stone-50 leading-snug">
            {item.nameAr}
          </h3>
          <div className={`flex items-center gap-1.5 text-[11px] font-bold ${statusColorClass}`}>
            <Power className="h-3 w-3 shrink-0" />
            <span>{liveStatus.statusTextAr}</span>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {hasDetails && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-amber-300 hover:bg-stone-800 cursor-pointer"
              aria-label={expanded ? 'إخفاء التفاصيل' : 'فتح التفاصيل'}
              title={expanded ? 'إخفاء التفاصيل' : 'التفاصيل'}
            >
              {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {actionWarning && (
        <div className="flex items-start gap-1.5 border-t border-red-500/40 pt-1.5 text-[11px] font-bold text-red-300">
          <ShieldAlert className="h-3.5 w-3.5 text-red-400 shrink-0 mt-0.5" />
          <span>{actionWarning}</span>
        </div>
      )}

      {expanded && hasDetails && (
        <div className="border-t border-stone-800 pt-1.5 space-y-1.5">
          {item.nameEn && (
            <div dir="ltr" className="text-[10px] font-mono text-amber-300/90 text-right">
              {item.nameEn}
            </div>
          )}
          {item.descriptionAr && (
            <p className="text-[11px] text-stone-200 leading-relaxed">
              {item.descriptionAr}
            </p>
          )}
          {item.effectAr && (
            <div className="flex items-start gap-1.5 text-[11px] text-sky-200">
              <Wrench className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
              <span>{item.effectAr}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const SwitchgearHud: React.FC<SwitchgearHudProps> = ({
  sim,
  activeBay,
  inspectedItem,
  actionWarning,
  sgItemOverlayRef,
  onSelectBay,
  onSelectSearchResult,
  onOpenRuhrModal,
  onExitBuilding,
  onDismissInfo,
  onTriggerRoFault,
  onClearRoFault,
  onSetSectionFault,
  onSetRuhrFault,
  onClearAllFaults,
  onNavigateFaultGuide,
}) => {
  const [bottomDockOpen, setBottomDockOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [faultMenuOpen, setFaultMenuOpen] = useState(false);

  const ro = sim.switchgear.ro;
  const sg = sim.switchgear;
  const sgFaults = sg.faults;
  const ruhrFaults = sg.ruhr.faults;
  const busUp =
    sg.sourceSelector === 'utility'
      ? sim.powerOk && sg.utilityBreakerClosed && !sgFaults?.utilityLoss
      : sim.generatorsRunning.a || sim.generatorsRunning.b;

  const activeFaultCount =
    (sgFaults?.utilityLoss ? 1 : 0) +
    (sgFaults?.extLightingTrip ? 1 : 0) +
    (sgFaults?.compAFault ? 1 : 0) +
    (sgFaults?.compBFault ? 1 : 0) +
    Object.values(sgFaults?.feederFaults || {}).filter(Boolean).length +
    (ro.faultActive ? 1 : 0) +
    (ruhrFaults.suctionPs ? 1 : 0) +
    (ruhrFaults.dischargePs ? 1 : 0) +
    (ruhrFaults.mcc ? 1 : 0) +
    (ruhrFaults.esd ? 1 : 0) +
    (ruhrFaults.spareTrip ? 1 : 0) +
    (sg.ruhr.emkoTempOverrides.some((v) => v !== null && v >= 95) ? 1 : 0);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const bays = SWITCHGEAR_BAYS.filter((b) => b.id !== 'overview')
      .filter((b) => !q || b.labelAr.toLowerCase().includes(q) || b.labelEn.toLowerCase().includes(q))
      .map((b) => ({
        id: b.id,
        titleAr: b.labelAr,
        subAr: 'قسم في اللوحة',
        isBay: true,
      }));

    const items = Object.values(SWITCHGEAR_ITEMS)
      .filter(
        (it) =>
          !q ||
          it.nameAr.toLowerCase().includes(q) ||
          it.nameEn.toLowerCase().includes(q) ||
          it.descriptionAr.toLowerCase().includes(q),
      )
      .slice(0, q ? 24 : 12)
      .map((it) => {
        const bayLabel = SWITCHGEAR_BAYS.find((b) => b.id === it.bayId)?.labelAr ?? '';
        return {
          id: it.id,
          titleAr: it.nameAr,
          subAr: bayLabel,
          isBay: false,
        };
      });

    return [...bays, ...items].slice(0, 26);
  }, [searchQuery]);

  return (
    <div dir="rtl" className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Bar: Exit + Live Source Summary + Icon Actions (Search, Ruhr Panel, Faults) */}
      <div className="flex items-start justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onExitBuilding}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-red-500/70 bg-stone-900/95 px-3 py-2 text-xs sm:text-sm font-bold text-red-200 hover:bg-red-950 cursor-pointer shadow-lg"
          >
            <DoorOpen className="h-4 w-4 text-red-400" />
            <span>خروج</span>
          </button>
        </div>

        {/* Clean Unboxed Status Readout */}
        <div className="pointer-events-auto hidden md:flex items-center gap-2 rounded-xl border border-stone-700/80 bg-stone-900/92 px-3 py-2 text-xs shadow-lg">
          <Zap className={`h-4 w-4 ${busUp ? 'text-emerald-400' : 'text-red-400'}`} />
          <span className="font-bold text-stone-100">السويج گير + بنل الروهر</span>
          <span className="text-stone-500">·</span>
          <span className={busUp ? 'text-emerald-300 font-semibold' : 'text-red-300 font-semibold'}>
            {sg.sourceSelector === 'utility' ? 'الوطنية' : 'المولدات'} · {ro.voltageV.toFixed(0)}V
          </span>
        </div>

        {/* Icon-Only Action Buttons: Search + Ruhr Panel + Switchgear Faults */}
        <div className="pointer-events-auto relative flex items-center gap-1.5">
          {/* Search Icon */}
          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              setFaultMenuOpen(false);
            }}
            className={`flex h-[44px] w-[44px] items-center justify-center rounded-xl border shadow-lg cursor-pointer transition-colors ${
              searchOpen
                ? 'border-amber-400 bg-amber-500 text-stone-950'
                : 'border-stone-700 bg-stone-900/95 text-amber-300 hover:bg-stone-800'
            }`}
            aria-label="بحث في البنل"
            title="بحث في البنل"
          >
            <Search className="h-5 w-5" />
          </button>

          {/* Per-Section Faults Simulation Icon */}
          <button
            type="button"
            onClick={() => {
              setFaultMenuOpen((v) => !v);
              setSearchOpen(false);
            }}
            className={`relative flex h-[44px] w-[44px] items-center justify-center rounded-xl border shadow-lg cursor-pointer transition-colors ${
              activeFaultCount > 0
                ? 'border-red-500 bg-red-950/95 text-red-200 hover:bg-red-900'
                : faultMenuOpen
                  ? 'border-amber-400 bg-amber-500 text-stone-950'
                  : 'border-amber-500/80 bg-stone-900/95 text-amber-300 hover:bg-stone-800'
            }`}
            aria-label="محاكاة أعطال الأقسام"
            title="محاكاة أعطال السويج گير والروهر"
          >
            <AlertTriangle className="h-5 w-5" />
            {activeFaultCount > 0 && (
              <span className="absolute -top-1 -left-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white">
                {activeFaultCount}
              </span>
            )}
          </button>

          {/* Panel Search Popover */}
          {searchOpen && (
            <div className="absolute left-0 top-[52px] z-40 w-[min(320px,calc(100vw-24px))] rounded-2xl border border-amber-500/80 bg-stone-950/98 p-2.5 shadow-2xl space-y-2">
              <div className="flex items-center gap-2 border-b border-stone-800 pb-2">
                <Search className="h-4 w-4 text-amber-400 shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن قسم، قاطع، زر، لمبة أو EMKO..."
                  className="w-full bg-transparent text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-stone-400 hover:text-stone-100 cursor-pointer"
                    aria-label="مسح البحث"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="max-h-60 overflow-y-auto space-y-1">
                {searchResults.length === 0 ? (
                  <div className="py-4 text-center text-xs text-stone-400">
                    لا توجد نتائج مطابقة
                  </div>
                ) : (
                  searchResults.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        onSelectSearchResult(r.id);
                        setSearchOpen(false);
                      }}
                      className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-right text-xs hover:bg-stone-800 cursor-pointer transition-colors"
                    >
                      <span className="font-bold text-stone-100 truncate">{r.titleAr}</span>
                      <span className="text-[10px] text-amber-300/90 shrink-0">{r.subAr}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Per-Section Switchgear & Ruhr Faults Popover */}
          {faultMenuOpen && (
            <div className="absolute left-0 top-[52px] z-40 w-[min(340px,calc(100vw-24px))] rounded-2xl border border-amber-500/80 bg-stone-950/98 p-3 shadow-2xl space-y-2.5">
              <div className="flex items-center justify-between border-b border-stone-800 pb-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  <span>محاكاة أعطال أقسام اللوحة</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {activeFaultCount > 0 && (
                    <button
                      type="button"
                      onClick={onClearAllFaults}
                      className="flex items-center gap-1 rounded-lg bg-emerald-800/90 px-2 py-1 text-[10px] font-bold text-emerald-100 hover:bg-emerald-700 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>إلغاء الكل</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFaultMenuOpen(false)}
                    className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
                    aria-label="إغلاق"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="max-h-[60vh] overflow-y-auto space-y-2.5 pl-1">
                {/* Utility + Lighting + Compressors A & B + Bay 7 RO */}
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-stone-400">
                    التغذية والإنارة والضاغطات وقسم الروهر
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {[
                      {
                        label: 'الوطنية: انقطاع جهد خط الوطنية',
                        active: Boolean(sgFaults?.utilityLoss),
                        onToggle: () => onSetSectionFault('utilityLoss', !sgFaults?.utilityLoss),
                      },
                      {
                        label: 'الإنارة الخارجية: تريب القاطع',
                        active: Boolean(sgFaults?.extLightingTrip),
                        onToggle: () => onSetSectionFault('extLightingTrip', !sgFaults?.extLightingTrip),
                      },
                      {
                        label: 'الضاغطة A: عطل حماية حراري',
                        active: Boolean(sgFaults?.compAFault),
                        onToggle: () => onSetSectionFault('compAFault', !sgFaults?.compAFault),
                      },
                      {
                        label: 'الضاغطة B: عطل حماية حراري',
                        active: Boolean(sgFaults?.compBFault),
                        onToggle: () => onSetSectionFault('compBFault', !sgFaults?.compBFault),
                      },
                      {
                        label: 'قسم الروهر (7): عطل FAULT',
                        active: ro.faultActive,
                        onToggle: () => (ro.faultActive ? onClearRoFault() : onTriggerRoFault()),
                      },
                    ].map((row) => (
                      <button
                        key={row.label}
                        type="button"
                        onClick={row.onToggle}
                        className={`flex min-h-[38px] items-center justify-between rounded-xl border px-2.5 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                          row.active
                            ? 'border-red-500 bg-red-950/90 text-red-200'
                            : 'border-stone-800 bg-stone-900 text-stone-200 hover:bg-stone-800'
                        }`}
                      >
                        <span>{row.label}</span>
                        <span className={row.active ? 'text-red-300' : 'text-stone-400'}>
                          {row.active ? 'عطل نشط' : 'تفعيل'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* All 9 Feeders */}
                <div className="space-y-1 border-t border-stone-800 pt-2">
                  <div className="text-[11px] font-bold text-stone-400">
                    قواطع المغذيات (تريب فردي لكل مغذٍ)
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    {FEEDER_FAULT_LABELS.map((f) => {
                      const active = Boolean(sgFaults?.feederFaults?.[f.id]);
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => onSetSectionFault('feeder', !active, f.id)}
                          className={`flex min-h-[36px] items-center justify-between rounded-xl border px-2.5 py-1 text-xs font-bold cursor-pointer transition-colors ${
                            active
                              ? 'border-red-500 bg-red-950/90 text-red-200'
                              : 'border-stone-800 bg-stone-900 text-stone-200 hover:bg-stone-800'
                          }`}
                        >
                          <span>{f.labelAr}</span>
                          <span className={active ? 'text-red-300' : 'text-stone-400'}>
                            {active ? 'مفصول بعطل' : 'تريب'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ruhr 2-Door Panel Faults & EMKO Shortcut */}
                <div className="space-y-1 border-t border-stone-800 pt-2">
                  <div className="text-[11px] font-bold text-stone-400">
                    أعطال وحمايات بنل مضخة الروهر (8 & 9)
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    {RUHR_FAULT_LABELS.map((rf) => {
                      const active = ruhrFaults[rf.key];
                      return (
                        <button
                          key={rf.key}
                          type="button"
                          onClick={() => onSetRuhrFault(rf.key, !active)}
                          className={`flex min-h-[36px] items-center justify-between rounded-xl border px-2.5 py-1 text-xs font-bold cursor-pointer transition-colors ${
                            active
                              ? 'border-red-500 bg-red-950/90 text-red-200'
                              : 'border-stone-800 bg-stone-900 text-stone-200 hover:bg-stone-800'
                          }`}
                        >
                          <span>{rf.labelAr}</span>
                          <span className={active ? 'text-red-300' : 'text-stone-400'}>
                            {active ? 'مفعّل' : 'تفعيل'}
                          </span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setFaultMenuOpen(false);
                        onOpenRuhrModal('circuit');
                      }}
                      className="flex min-h-[38px] items-center justify-between rounded-xl border border-cyan-600/70 bg-cyan-950/70 px-2.5 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-900 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Thermometer className="h-3.5 w-3.5 text-cyan-300" />
                        <span>ضبط أعطال الحرارة EMKO TE1..TE7</span>
                      </span>
                      <span className="text-[10px] text-cyan-300">فتح</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Active Fault Guidance inside Electrical Room */}
      {(() => {
        const guides = getActiveFaultGuides(sim);
        if (guides.length === 0 || !onNavigateFaultGuide) return null;
        return (
          <div className="mx-auto flex justify-center">
            <ActiveFaultGuideBar
              guides={guides}
              onNavigate={onNavigateFaultGuide}
            />
          </div>
        );
      })()}

      {/* Warning Banner Fallback only when no item card is open */}
      {actionWarning && !inspectedItem && (
        <div className="pointer-events-auto mx-auto max-w-md rounded-xl border border-red-500 bg-red-950/95 px-4 py-2 text-center text-xs sm:text-sm font-bold text-red-100 shadow-2xl">
          <div className="flex items-center justify-center gap-2">
            <ShieldAlert className="h-4 w-4 text-red-400 shrink-0" />
            <span>{actionWarning}</span>
          </div>
        </div>
      )}

      {/* Floating Compact Card Anchored Beside Clicked Panel Control */}
      {inspectedItem && (
        <div
          ref={sgItemOverlayRef}
          style={{ top: 0, left: 0 }}
          className="pointer-events-none fixed z-30"
        >
          <FloatingSgItemCard
            key={inspectedItem.id}
            item={inspectedItem}
            sim={sim}
            actionWarning={actionWarning}
            onDismiss={onDismissInfo}
          />
        </div>
      )}

      {/* Collapsible Bottom Bay & Status Strip */}
      <div className="flex flex-col items-center">
        <button
          type="button"
          onClick={() => setBottomDockOpen((v) => !v)}
          className="pointer-events-auto mb-1 flex items-center gap-1.5 rounded-t-xl border border-b-0 border-stone-700/80 bg-stone-900/95 px-3.5 py-1 text-xs font-medium text-stone-300 hover:text-stone-50 cursor-pointer"
        >
          {bottomDockOpen ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>إخفاء لوحة الكاميرا</span>
            </>
          ) : (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>إظهار لوحة الكاميرا</span>
            </>
          )}
        </button>

        {bottomDockOpen && (
          <div className="pointer-events-auto w-full max-w-[920px] rounded-2xl border border-stone-700/90 bg-stone-900/96 p-2 shadow-2xl space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 text-[11px] border-b border-stone-800 pb-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-bold text-amber-300">حالة قسم الروهر:</span>
                <span className={`font-bold ${ro.powerOn ? 'text-emerald-300' : 'text-stone-400'}`}>
                  POWER {ro.powerOn ? 'ON' : 'OFF'}
                </span>
                <span className="text-stone-600">·</span>
                <span className={`font-bold ${ro.running ? 'text-yellow-300' : 'text-stone-400'}`}>
                  RUN {ro.running ? 'ON' : 'OFF'}
                </span>
                <span className="text-stone-600">·</span>
                <span className={`font-bold ${ro.faultActive ? 'text-red-400' : 'text-stone-400'}`}>
                  FAULT {ro.faultActive ? 'ACTIVE' : 'OK'}
                </span>
                {ro.emergencyLatched && (
                  <>
                    <span className="text-stone-600">·</span>
                    <span className="font-bold text-red-400">EMERGENCY مقفل</span>
                  </>
                )}
              </div>
              <div dir="ltr" className="font-mono text-stone-200">
                {ro.voltageV.toFixed(0)}V · I: {ro.currentA.map((a) => a.toFixed(1)).join(' / ')} A
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
              {SWITCHGEAR_BAYS.map((bay) => {
                const selected = activeBay === bay.id;
                return (
                  <button
                    key={bay.id}
                    type="button"
                    onClick={() => onSelectBay(bay.id)}
                    className={`min-h-[44px] rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      selected
                        ? 'bg-amber-500 text-stone-950'
                        : 'bg-stone-800 text-stone-200 hover:bg-stone-700'
                    }`}
                  >
                    {bay.labelAr}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
