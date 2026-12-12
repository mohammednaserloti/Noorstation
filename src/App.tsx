/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  Gamepad2,
  Hand,
  Home,
  Loader2,
  LogIn,
  Moon,
  MousePointerClick,
  Move,
  PointerOff,
  RotateCcw,
  Sparkles,
  Sun,
  UserCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
const APP_ICON_URL = './assets/aistudio/icon_05b049dc.jpg';
const INTRO_VIDEO_URL = './assets/aistudio/video__17__d5d7d8fc.mp4';
const APP_UPDATE_VERSION = '2026.12.1';
const UPDATE_NOTICE_STORAGE_KEY = 'noor_simu_seen_update_version';
import {
  CAMERA_PRESETS,
  CameraButtonAction,
  StationSceneEngine,
} from './scene/StationScene';
import {
  ActiveFaultScenario,
  CameraMode,
  CameraPresetId,
  PipeSelectionInfo,
  SeparatorId,
  SimulationState,
} from './scene/types';
import {
  createInitialSimulationState,
  injectFaultScenario,
} from './simulation/stationSimulation';
import { getEquipmentInfo } from './data/equipmentCatalog';
import { EquipmentInspector } from './components/EquipmentInspector';
import {
  ControllerPopup,
  ControlValvePopup,
  FloatAndGaugePopup,
  isControllerId,
  isControlValveId,
  isFloatOrGaugeId,
  isManualValveId,
  isSeparatorId,
  ManualValvePopup,
  PipePathPopup,
  SeparatorPopup,
} from './components/StationPopups';
import { DepartmentMenusBar } from './components/DepartmentMenusBar';
import { FaultSimulationModal } from './components/FaultSimulationModal';
import { TroubleshootingModal } from './components/TroubleshootingModal';

type SplashDialog = 'none' | 'about_station' | 'about_designer';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StationSceneEngine | null>(null);

  const [entered, setEntered] = useState(false);
  const [splashDialog, setSplashDialog] = useState<SplashDialog>('none');
  const [cameraMode, setCameraMode] = useState<CameraMode>('orbit');
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [dockOpen, setDockOpen] = useState(true);
  const [nightMode, setNightMode] = useState(false);
  const [selectionEnabled, setSelectionEnabled] = useState(true);
  const [showFaultPicker, setShowFaultPicker] = useState(false);
  const [showTroubleshooting, setShowTroubleshooting] = useState(false);
  const [taskNotice, setTaskNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const [simState, setSimState] = useState<SimulationState>(() =>
    createInitialSimulationState(),
  );
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>(null);
  const [selectedPipe, setSelectedPipe] = useState<PipeSelectionInfo | null>(null);
  const [transparentSeps, setTransparentSeps] = useState<Record<SeparatorId, boolean>>({
    sep_test: false,
    sep_1: false,
    sep_2: false,
    sep_3: false,
  });
  const [contextLost, setContextLost] = useState(false);
  const [bootProgress, setBootProgress] = useState(12);
  const [bootReady, setBootReady] = useState(false);
  const [showIntroVideo, setShowIntroVideo] = useState(true);
  const [showUpdateNotice, setShowUpdateNotice] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(UPDATE_NOTICE_STORAGE_KEY) !== APP_UPDATE_VERSION;
    } catch {
      return true;
    }
  });
  const introVideoRef = useRef<HTMLVideoElement | null>(null);

  const handleDismissUpdateNotice = () => {
    try {
      window.localStorage.setItem(UPDATE_NOTICE_STORAGE_KEY, APP_UPDATE_VERSION);
    } catch {
      // Ignore storage write errors in private/restricted environments
    }
    setShowUpdateNotice(false);
  };

  useEffect(() => {
    if (!showIntroVideo) return;
    const vid = introVideoRef.current;
    let unmuteOnGesture: (() => void) | null = null;

    if (vid) {
      vid.muted = false;
      vid.volume = 1;
      void vid.play().catch(() => {
        // Fallback if browser blocks unmuted autoplay before first gesture
        vid.muted = true;
        void vid.play().catch(() => {});
        unmuteOnGesture = () => {
          if (introVideoRef.current) {
            introVideoRef.current.muted = false;
            introVideoRef.current.volume = 1;
            void introVideoRef.current.play().catch(() => {});
          }
          if (unmuteOnGesture) {
            window.removeEventListener('pointerdown', unmuteOnGesture);
            window.removeEventListener('keydown', unmuteOnGesture);
          }
        };
        window.addEventListener('pointerdown', unmuteOnGesture, { once: true });
        window.addEventListener('keydown', unmuteOnGesture, { once: true });
      });
    }

    const safetyTimer = window.setTimeout(() => {
      setShowIntroVideo(false);
    }, 14500);
    return () => {
      window.clearTimeout(safetyTimer);
      if (unmuteOnGesture) {
        window.removeEventListener('pointerdown', unmuteOnGesture);
        window.removeEventListener('keydown', unmuteOnGesture);
      }
    };
  }, [showIntroVideo]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    setBootProgress(38);
    const engine = new StationSceneEngine(el, {
      onSelectEquipment: (id) => {
        setSelectedEquipmentId(id);
        if (id) {
          setSelectedPipe(null);
          setShowFaultPicker(false);
          setShowTroubleshooting(false);
        }
      },
      onSelectPipe: (pipe) => {
        setSelectedPipe(pipe);
        if (pipe) {
          setSelectedEquipmentId(null);
          setShowFaultPicker(false);
          setShowTroubleshooting(false);
        }
      },
      onSimulationTick: (sim) => setSimState(sim),
      onContextLost: (lost) => setContextLost(lost),
    });
    engineRef.current = engine;
    setBootProgress(78);

    const t1 = window.setTimeout(() => setBootProgress(100), 360);
    const t2 = window.setTimeout(() => setBootReady(true), 880);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleToggleCameraMode = () => {
    const next: CameraMode = cameraMode === 'orbit' ? 'buttons' : 'orbit';
    setCameraMode(next);
    engineRef.current?.setCameraMode(next);
  };

  const handlePresetClick = (id: CameraPresetId) => {
    setActivePreset(id);
    engineRef.current?.goToPreset(id);
  };

  const handleResetCamera = () => {
    setActivePreset('overview');
    engineRef.current?.resetCamera();
  };

  const handleToggleNightMode = () => {
    const next = !nightMode;
    setNightMode(next);
    engineRef.current?.setNightMode(next);
  };

  const handleEnterStation = () => {
    setEntered(true);
    engineRef.current?.setEntered(true);
  };

  const handleToggleSelection = () => {
    const next = !selectionEnabled;
    setSelectionEnabled(next);
    engineRef.current?.setSelectionEnabled(next);
    handleNotifyTask(
      next
        ? 'تم تفعيل الضغط على العناصر في المشهد.'
        : 'تم إلغاء الضغط على العناصر — تصفح وحرّك الكاميرا بحرية.',
    );
  };

  const handleReturnHome = () => {
    setShowFaultPicker(false);
    setShowTroubleshooting(false);
    setSelectedEquipmentId(null);
    setSelectedPipe(null);
    engineRef.current?.highlightEquipment(null);
    engineRef.current?.setEntered(false);
    setSplashDialog('none');
    setEntered(false);
  };

  const handleCloseInspector = () => {
    setSelectedEquipmentId(null);
    setSelectedPipe(null);
    engineRef.current?.highlightEquipment(null);
  };

  const handleToggleSeparatorTransparency = (sepId: SeparatorId) => {
    const next = engineRef.current?.toggleSeparatorTransparency(sepId);
    if (typeof next === 'boolean') {
      setTransparentSeps((prev) => ({ ...prev, [sepId]: next }));
    }
  };

  const handleZoomToEquipment = (equipmentId: string) => {
    engineRef.current?.zoomToEquipment(equipmentId);
  };

  const handleFocusAndInspect = (equipmentId: string) => {
    engineRef.current?.highlightEquipment(equipmentId);
    engineRef.current?.zoomToEquipment(equipmentId);
    setSelectedPipe(null);
    setSelectedEquipmentId(equipmentId);
    setShowFaultPicker(false);
    setShowTroubleshooting(false);
  };

  const handleShowTroubleshootingLocation = (
    preset: CameraPresetId,
    equipmentId: string,
  ) => {
    setActivePreset(preset);
    engineRef.current?.goToPreset(preset);
    window.setTimeout(() => {
      engineRef.current?.highlightEquipment(equipmentId);
      engineRef.current?.zoomToEquipment(equipmentId);
      setSelectedPipe(null);
      setSelectedEquipmentId(equipmentId);
    }, 320);
  };

  const handleLaunchFault = (scenario: Exclude<ActiveFaultScenario, 'none'>) => {
    setShowFaultPicker(false);
    setShowTroubleshooting(false);
    setSelectedEquipmentId(null);
    setSelectedPipe(null);
    if (!selectionEnabled) {
      setSelectionEnabled(true);
      engineRef.current?.setSelectionEnabled(true);
    }
    engineRef.current?.highlightEquipment(null);
    engineRef.current?.updateSimulation((prev) => injectFaultScenario(prev, scenario));
    engineRef.current?.focusFaultScenario(scenario);
  };

  const handleStopFaultSimulation = () => {
    engineRef.current?.resetSimulation();
    setShowFaultPicker(false);
  };

  const handleNotifyTask = (msg: string) => {
    setTaskNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setTaskNotice(null);
    }, 5200);
  };

  const selectedInfo = selectedEquipmentId
    ? getEquipmentInfo(selectedEquipmentId, {
        flareLit: simState.highFlareLit || simState.lowFlareLit,
        sim: simState,
      })
    : null;

  const liveCarrySep =
    (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).find(
      (sid) => simState.separators[sid].carryOverActive,
    ) ?? null;

  const hasTopAlertBanner =
    (simState.activeFault !== 'none' && !simState.faultResolvedReport) ||
    Boolean(liveCarrySep);

  const bindHoldButton = (action: CameraButtonAction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      engineRef.current?.setButtonAction(action);
    },
    onPointerUp: () => engineRef.current?.setButtonAction(null),
    onPointerLeave: () => engineRef.current?.setButtonAction(null),
    onPointerCancel: () => engineRef.current?.setButtonAction(null),
    onClick: () => engineRef.current?.stepButtonAction(action, 0.08),
  });

  return (
    <div
      dir="rtl"
      onClickCapture={(e) => {
        const el = e.target as HTMLElement | null;
        if (!el) return;
        const btn = el.closest('button, [role="button"], select');
        if (btn && !btn.hasAttribute('data-silent-click')) {
          engineRef.current?.playUiClick();
        }
      }}
      className="relative w-full h-full overflow-hidden bg-stone-950 text-stone-100"
    >
      {/* Isolated 3D WebGL Viewport Container */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="منظور ثلاثي الأبعاد لتطبيق NOOR SIMU"
      />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-stone-950/95 p-6 text-center">
          <div className="max-w-md rounded-xl border border-stone-700 bg-stone-900 p-6">
            <h2 className="text-lg font-bold text-amber-400">
              تم إيقاف محرك الرسوميات مؤقتاً
            </h2>
            <p className="mt-2 text-sm text-stone-300">
              يرجى إعادة تحميل الصفحة لاستئناف العرض ثلاثي الأبعاد للمحطة.
            </p>
          </div>
        </div>
      )}

      {/* Fullscreen Intro Video on App Launch (Sound Always On) */}
      {showIntroVideo && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#dce5ec]">
          <video
            ref={introVideoRef}
            src={INTRO_VIDEO_URL}
            autoPlay
            playsInline
            preload="auto"
            onEnded={() => setShowIntroVideo(false)}
            onError={() => setShowIntroVideo(false)}
            className="h-full w-full object-contain portrait:object-cover"
          />
        </div>
      )}

      {/* Opening Loading Screen (shown only if video skipped before 3D finishes loading) */}
      {!showIntroVideo && !bootReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-stone-950/88 backdrop-blur-sm p-6">
          <div className="relative z-10 flex w-full max-w-xs flex-col items-center text-center space-y-5">
            <img
              src={APP_ICON_URL}
              alt="أيقونة NOOR SIMU"
              referrerPolicy="no-referrer"
              className="h-24 w-24 rounded-3xl bg-white object-cover shadow-2xl"
            />
            <div className="space-y-1">
              <h1 dir="ltr" className="text-2xl font-bold tracking-wider text-stone-50 drop-shadow">
                NOOR SIMU
              </h1>
              <p className="text-xs text-stone-300">
                جاري تحميل المحطة ثلاثية الأبعاد...
              </p>
            </div>

            <div className="w-full space-y-2">
              <div className="h-2 w-full overflow-hidden rounded-full bg-stone-800/90 border border-stone-700/70">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${bootProgress}%` }}
                />
              </div>
              <div className="flex items-center justify-center gap-2 text-xs font-mono-num text-amber-300">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{bootProgress}%</span>
              </div>
            </div>
          </div>

          <footer className="pointer-events-none absolute bottom-4 inset-x-0 z-10 text-center text-[11px] text-stone-400/70 select-none">
            تصميم وتنفيذ المهندس محمد الخفاجي
          </footer>
        </div>
      )}

      {/* One-Time Post-Install Updates Dialog (Strictly after Intro Video ends) */}
      {!showIntroVideo && bootReady && showUpdateNotice && (
        <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-stone-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-500/60 bg-stone-900/96 p-5 shadow-2xl space-y-4 text-right">
            <div className="flex items-start justify-between gap-2 border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/40">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-amber-300">
                    التحديثات الجديدة في <span dir="ltr">NOOR SIMU</span>
                  </h2>
                  <p className="text-[11px] text-stone-400">
                    تظهر هذه الرسالة مرة واحدة فقط بعد التثبيت
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDismissUpdateNotice}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ul className="space-y-2 text-xs sm:text-sm text-stone-200 leading-relaxed list-disc pr-5">
              <li>
                تحديث هوية التطبيق إلى <strong dir="ltr" className="text-amber-300">NOOR SIMU</strong> مع أيقونة كاملة الحواف وفيديو مقدمة بالصوت.
              </li>
              <li>
                شاشة دخول جديدة بعرض حي بزاوية 360° للمحطة نفسها، مع تبسيط الشريط العلوي.
              </li>
              <li>
                رسائل منبثقة صغيرة ومختصرة عند الضغط على أي معدة أو صمام أو أنبوب.
              </li>
              <li>
                إبراز مستوى السائل باللون الأحمر في مبين المستوى وتوضيح النفط والماء وفقاعات الغاز عند تفعيل شفافية العازلة.
              </li>
              <li>
                إضافة صوت الضغط على العناصر، وصوت ضربات ترددية واقعي للمضخات، وربط الإغلاق الخاطئ للصمامات بتنبيه الكري أوفر.
              </li>
            </ul>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleDismissUpdateNotice}
                className="w-full sm:w-auto min-h-[42px] rounded-xl bg-amber-500 px-6 py-2 text-xs sm:text-sm font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
              >
                فهمت، متابعة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Entry Screen over Live 360° Rotating Station */}
      {!showIntroVideo && bootReady && !entered && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-gradient-to-b from-stone-950/30 via-transparent to-stone-950/45 p-5">
          <div className="pointer-events-auto relative z-10 w-full max-w-md rounded-2xl border border-stone-200/25 bg-stone-950/60 backdrop-blur-md p-7 text-center shadow-2xl space-y-5">
            <div className="flex flex-col items-center gap-3">
              <img
                src={APP_ICON_URL}
                alt="شعار NOOR SIMU"
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-2xl bg-white object-cover shadow-lg"
              />
              <h1 dir="ltr" className="text-2xl sm:text-3xl font-bold tracking-wider text-stone-50 leading-snug drop-shadow">
                NOOR SIMU
              </h1>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleEnterStation}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl border border-stone-200/35 bg-stone-950/40 px-5 py-2.5 text-sm sm:text-base font-semibold text-stone-50 transition-colors hover:border-amber-400/70 hover:bg-stone-900/60 cursor-pointer"
              >
                <LogIn className="h-4 w-4 text-amber-300" />
                <span>دخول إلى المحطة</span>
              </button>

              <button
                type="button"
                onClick={() => setSplashDialog('about_station')}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl border border-stone-200/35 bg-stone-950/40 px-5 py-2.5 text-sm sm:text-base font-semibold text-stone-50 transition-colors hover:border-amber-400/70 hover:bg-stone-900/60 cursor-pointer"
              >
                <Building2 className="h-4 w-4 text-amber-300" />
                <span>نبذة عن المحطة</span>
              </button>

              <button
                type="button"
                onClick={() => setSplashDialog('about_designer')}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl border border-stone-200/35 bg-stone-950/40 px-5 py-2.5 text-sm sm:text-base font-semibold text-stone-50 transition-colors hover:border-amber-400/70 hover:bg-stone-900/60 cursor-pointer"
              >
                <UserCheck className="h-4 w-4 text-amber-300" />
                <span>نبذة عن المصمم</span>
              </button>
            </div>
          </div>

          {/* About Station / About Designer Dialog */}
          {splashDialog !== 'none' && (
            <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-stone-950/80 p-4">
              <div className="w-full max-w-md rounded-2xl border border-stone-700 bg-stone-900 p-5 shadow-2xl space-y-4 text-right">
                <div className="flex items-center justify-between border-b border-stone-800 pb-3">
                  <h2 className="text-base font-bold text-amber-400">
                    {splashDialog === 'about_station'
                      ? 'نبذة عن المحطة'
                      : 'نبذة عن المصمم'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSplashDialog('none')}
                    className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
                    aria-label="إغلاق"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {splashDialog === 'about_station' ? (
                  <p className="text-sm text-stone-200 leading-loose">
                    أنشئت عام 2009، تستلم النفط الخام من 18 بئراً، وتعزل الغاز المصاحب على مراحل بضغط متدرج، ثم تضخ النفط للتصدير. تعتمد على سيطرة هوائية للمستوى والضغط.
                  </p>
                ) : (
                  <div className="space-y-2 text-sm text-stone-200 leading-relaxed">
                    <p className="font-bold text-stone-50">
                      تصميم وتنفيذ: المهندس محمد الخفاجي
                    </p>
                    <p className="font-semibold text-amber-300">
                      مهندس أقدم - قسم السيطرة والنظم
                    </p>
                    <p className="font-semibold text-emerald-300">
                      موظف في شركة نفط ميسان
                    </p>
                    <p className="text-stone-300 leading-loose">
                      مهندس كهرباء يعمل في محطة النور لعزل الغاز. أعدّ هذا التطبيق لتبسيط فهم المعدات والسيطرة والمعايرة الميدانية.
                    </p>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSplashDialog('none')}
                    className="min-h-[40px] rounded-xl bg-amber-500 px-5 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </div>
          )}

          <footer className="pointer-events-none absolute bottom-3 inset-x-0 text-center text-[11px] font-normal text-stone-200/75 drop-shadow select-none">
            تصميم وتنفيذ المهندس محمد الخفاجي
          </footer>
        </div>
      )}

      {/* Main Active Station HUD */}
      {entered && (
        <>
          {/* Clean Top Bar: Home Button Only + Action Menus */}
          <header className="pointer-events-none absolute top-0 inset-x-0 z-20 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
            <button
              type="button"
              onClick={handleReturnHome}
              className="pointer-events-auto flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-stone-700/80 bg-stone-900/92 text-amber-300 hover:bg-stone-800 hover:text-amber-200 transition-colors shadow-lg cursor-pointer shrink-0"
              title="العودة إلى البداية"
              aria-label="العودة إلى البداية"
            >
              <Home className="h-4 w-4" />
            </button>

            <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
              {/* Combined Departments Icon-Only Button */}
              <DepartmentMenusBar
                sim={simState}
                onUpdateSim={(updater) => engineRef.current?.updateSimulation(updater)}
                onFocusEquipment={handleFocusAndInspect}
                onGoToPreset={handlePresetClick}
                onNotifyTask={handleNotifyTask}
              />

              {/* Toggle Element Click Selection (for easy touch navigation) */}
              <button
                type="button"
                data-silent-click="true"
                onClick={handleToggleSelection}
                className={`flex h-[40px] w-[40px] items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                  selectionEnabled
                    ? 'border-emerald-600/80 bg-stone-900/92 text-emerald-300 hover:bg-stone-800'
                    : 'border-red-500/80 bg-red-950/85 text-red-300 hover:bg-red-900/90'
                }`}
                title={
                  selectionEnabled
                    ? 'الضغط على العناصر مفعّل (اضغط للإلغاء وتسهيل التنقل)'
                    : 'الضغط على العناصر ملغى (اضغط للتفعيل)'
                }
                aria-label={
                  selectionEnabled
                    ? 'إلغاء الضغط على العناصر'
                    : 'تفعيل الضغط على العناصر'
                }
              >
                {selectionEnabled ? (
                  <MousePointerClick className="h-4 w-4" />
                ) : (
                  <PointerOff className="h-4 w-4" />
                )}
              </button>

              {/* Independent Icon 1: المحاكاة والأعطال */}
              <button
                type="button"
                onClick={() => {
                  setShowFaultPicker((v) => !v);
                  setShowTroubleshooting(false);
                }}
                className={`flex min-h-[40px] items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  simState.activeFault !== 'none' || Boolean(liveCarrySep)
                    ? 'border-red-500 bg-red-950/92 text-red-200 hover:bg-red-900'
                    : showFaultPicker
                      ? 'border-amber-500 bg-amber-950/92 text-amber-200'
                      : 'border-amber-700/70 bg-stone-900/92 text-amber-300 hover:bg-stone-800'
                }`}
                title="المحاكاة والأعطال"
              >
                <AlertTriangle
                  className={`h-4 w-4 ${
                    simState.activeFault !== 'none' || Boolean(liveCarrySep)
                      ? 'text-red-400'
                      : 'text-amber-400'
                  }`}
                />
                <span className="hidden sm:inline">المحاكاة والأعطال</span>
              </button>

              {/* Independent Icon 2: المشاكل وعلاجها */}
              <button
                type="button"
                onClick={() => {
                  setShowTroubleshooting((v) => !v);
                  setShowFaultPicker(false);
                }}
                className={`flex min-h-[40px] items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  showTroubleshooting
                    ? 'border-sky-400 bg-sky-950/92 text-sky-100'
                    : 'border-sky-700/70 bg-stone-900/92 text-sky-200 hover:bg-stone-800'
                }`}
                title="المشاكل وعلاجها"
              >
                <BookOpen className="h-4 w-4 text-sky-400" />
                <span className="hidden sm:inline">المشاكل وعلاجها</span>
              </button>

              {/* Night Mode Toggle */}
              <button
                type="button"
                onClick={handleToggleNightMode}
                className={`flex min-h-[40px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  nightMode
                    ? 'border-indigo-500 bg-indigo-950/92 text-indigo-200 hover:bg-indigo-900'
                    : 'border-stone-700 bg-stone-900/92 text-stone-200 hover:bg-stone-800'
                }`}
                title={nightMode ? 'الوضع النهاري' : 'الوضع الليلي'}
                aria-label={nightMode ? 'الوضع النهاري' : 'الوضع الليلي'}
              >
                {nightMode ? (
                  <Sun className="h-4 w-4 text-amber-300" />
                ) : (
                  <Moon className="h-4 w-4 text-indigo-300" />
                )}
                <span className="hidden md:inline">{nightMode ? 'نهاري' : 'ليلي'}</span>
              </button>
            </div>
          </header>

          {/* Brief Action Notice Toast */}
          {taskNotice && (
            <div className="pointer-events-none fixed top-16 sm:top-[70px] left-1/2 -translate-x-1/2 z-30 max-w-[90vw] rounded-xl border border-amber-500/70 bg-stone-900/95 px-4 py-2 text-xs sm:text-sm font-medium text-amber-200 shadow-xl text-center">
              {taskNotice}
            </div>
          )}

          {/* Specialized Popups (Pipes / Manual Valves / Pneumatic CVs / Controllers / Separators) & Equipment Inspector */}
          {!showFaultPicker && !showTroubleshooting && (
            <>
              {selectedPipe ? (
                <PipePathPopup
                  key={selectedPipe.id}
                  pipe={selectedPipe}
                  sim={simState}
                  compactTopOffset={hasTopAlertBanner}
                  onClose={handleCloseInspector}
                />
              ) : isSeparatorId(selectedEquipmentId) ? (
                <SeparatorPopup
                  key={selectedEquipmentId}
                  sepId={selectedEquipmentId}
                  sim={simState}
                  isTransparent={transparentSeps[selectedEquipmentId]}
                  compactTopOffset={hasTopAlertBanner}
                  onToggleTransparency={handleToggleSeparatorTransparency}
                  onUpdateSim={(updater) => engineRef.current?.updateSimulation(updater)}
                  onClose={handleCloseInspector}
                  onZoomTo={handleZoomToEquipment}
                />
              ) : isControlValveId(selectedEquipmentId) ? (
                <ControlValvePopup
                  key={selectedEquipmentId}
                  cvId={selectedEquipmentId}
                  sim={simState}
                  compactTopOffset={hasTopAlertBanner}
                  onUpdateSim={(updater) => engineRef.current?.updateSimulation(updater)}
                  onClose={handleCloseInspector}
                  onZoomTo={handleZoomToEquipment}
                />
              ) : isControllerId(selectedEquipmentId) && selectedEquipmentId ? (
                <ControllerPopup
                  key={selectedEquipmentId}
                  controllerId={selectedEquipmentId}
                  sim={simState}
                  compactTopOffset={hasTopAlertBanner}
                  onUpdateSim={(updater) => engineRef.current?.updateSimulation(updater)}
                  onClose={handleCloseInspector}
                  onZoomTo={handleZoomToEquipment}
                />
              ) : isFloatOrGaugeId(selectedEquipmentId) && selectedEquipmentId ? (
                <FloatAndGaugePopup
                  key={selectedEquipmentId}
                  equipmentId={selectedEquipmentId}
                  sim={simState}
                  compactTopOffset={hasTopAlertBanner}
                  onUpdateSim={(updater) => engineRef.current?.updateSimulation(updater)}
                  onClose={handleCloseInspector}
                  onZoomTo={handleZoomToEquipment}
                />
              ) : isManualValveId(selectedEquipmentId) && selectedEquipmentId ? (
                <ManualValvePopup
                  key={selectedEquipmentId}
                  valveId={selectedEquipmentId}
                  sim={simState}
                  compactTopOffset={hasTopAlertBanner}
                  onUpdateSim={(updater) => engineRef.current?.updateSimulation(updater)}
                  onClose={handleCloseInspector}
                  onZoomTo={handleZoomToEquipment}
                />
              ) : (
                selectedInfo && (
                  <EquipmentInspector
                    key={selectedInfo.id}
                    info={selectedInfo}
                    sim={simState}
                    compactTopOffset={hasTopAlertBanner}
                    onUpdateSim={(updater) => engineRef.current?.updateSimulation(updater)}
                    onClose={handleCloseInspector}
                    onZoomTo={handleZoomToEquipment}
                  />
                )
              )}
            </>
          )}

          {/* Fault Simulation Modal / Floating Stop Bar / Resolution Report */}
          <FaultSimulationModal
            isOpen={showFaultPicker}
            inspectorOpen={Boolean(selectedInfo || selectedPipe)}
            sim={simState}
            onClosePicker={() => setShowFaultPicker(false)}
            onLaunchFault={handleLaunchFault}
            onStopSimulation={handleStopFaultSimulation}
            onFocusFault={(sc) => engineRef.current?.focusFaultScenario(sc)}
            onFocusCarryOverSep={(sid) => engineRef.current?.focusCarryOverSeparator(sid)}
          />

          {/* Troubleshooting Guide Modal (8 Problems + أرني مكانها) */}
          {showTroubleshooting && (
            <TroubleshootingModal
              onClose={() => setShowTroubleshooting(false)}
              onShowLocation={handleShowTroubleshootingLocation}
            />
          )}

          {/* On-Screen Directional 360 Camera Buttons Pad */}
          {cameraMode === 'buttons' && (
            <div className="pointer-events-auto absolute left-3 bottom-36 sm:bottom-32 z-20 rounded-2xl border border-stone-700/90 bg-stone-900/92 p-3 shadow-xl">
              <div className="text-[11px] font-medium text-stone-400 mb-2 text-center">
                توجيه الكاميرا 360°
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div />
                <button
                  type="button"
                  {...bindHoldButton('up')}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-100 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="أعلى"
                >
                  <ArrowUp className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  {...bindHoldButton('zoomIn')}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="تقريب"
                >
                  <ZoomIn className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  {...bindHoldButton('right')}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-100 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="يمين"
                >
                  <ArrowRight className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  {...bindHoldButton('down')}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-100 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="أسفل"
                >
                  <ArrowDown className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  {...bindHoldButton('left')}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-100 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="يسار"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  {...bindHoldButton('panRight')}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-stone-700 bg-stone-800/70 text-sky-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  title="تحريك لليمين"
                  aria-label="تحريك لليمين"
                >
                  <Move className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  {...bindHoldButton('panForward')}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-stone-700 bg-stone-800/70 text-xs font-medium text-sky-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  title="تحريك للأمام"
                >
                  أمام
                </button>
                <button
                  type="button"
                  {...bindHoldButton('zoomOut')}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-amber-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="تبعيد"
                >
                  <ZoomOut className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  {...bindHoldButton('panLeft')}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-stone-700 bg-stone-800/70 text-xs font-medium text-sky-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  title="تحريك لليسار"
                >
                  يسار
                </button>
                <button
                  type="button"
                  {...bindHoldButton('panBack')}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-stone-700 bg-stone-800/70 text-xs font-medium text-sky-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  title="تحريك للخلف"
                >
                  خلف
                </button>
                <button
                  type="button"
                  onClick={handleResetCamera}
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-200 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  title="إعادة الكاميرا"
                  aria-label="إعادة الكاميرا"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Collapsible Bottom Camera Dock */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center px-2 pb-1.5">
            <button
              type="button"
              onClick={() => setDockOpen((o) => !o)}
              className="pointer-events-auto mb-1 flex items-center gap-1.5 rounded-t-xl border border-b-0 border-stone-700/80 bg-stone-900/92 px-3.5 py-1 text-xs font-medium text-stone-300 hover:text-stone-50 cursor-pointer"
            >
              {dockOpen ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  <span>إخفاء شريط الكاميرا</span>
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  <span>إظهار شريط الكاميرا</span>
                </>
              )}
            </button>

            {dockOpen && (
              <div className="pointer-events-auto w-full max-w-[940px] rounded-2xl border border-stone-700/85 bg-stone-900/92 p-2.5 shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleToggleCameraMode}
                      className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-stone-700 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {cameraMode === 'orbit' ? (
                        <>
                          <Hand className="h-3.5 w-3.5" />
                          <span>360° لمسي</span>
                        </>
                      ) : (
                        <>
                          <Gamepad2 className="h-3.5 w-3.5" />
                          <span>أزرار الشاشة</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleResetCamera}
                      className="flex min-h-[36px] items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1.5 text-xs font-medium text-stone-200 hover:bg-stone-700 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>إعادة</span>
                    </button>
                  </div>

                  {/* Preset Viewpoints */}
                  <div className="flex items-center gap-1 overflow-x-auto py-0.5">
                    <Compass className="h-3.5 w-3.5 text-stone-400 shrink-0 ml-1" />
                    {CAMERA_PRESETS.map((preset) => {
                      const active = activePreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handlePresetClick(preset.id)}
                          className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-amber-500 text-stone-950 font-bold'
                              : 'bg-stone-800/90 text-stone-300 hover:bg-stone-700'
                          }`}
                        >
                          {preset.labelAr}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-1 text-center text-[11px] font-normal text-stone-400/55 select-none">
              تصميم وتنفيذ المهندس محمد الخفاجي
            </div>
          </div>
        </>
      )}
    </div>
  );
}
