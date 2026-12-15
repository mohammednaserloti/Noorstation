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
  LogIn,
  Moon,
  MousePointerClick,
  Move,
  PointerOff,
  RotateCcw,
  Sun,
  UserCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { initLiveUpdater, type ApplyUpdateHandler } from './utils/otaUpdater';
const APP_ICON_URL = './assets/aistudio/icon_05b049dc.jpg';
const INTRO_VIDEO_URL = './assets/aistudio/video__17__d5d7d8fc.mp4';
const APP_UPDATE_VERSION = '2026.12.3';
const UPDATE_NOTICE_STORAGE_KEY = 'noor_simu_seen_update_version';
const CALIBRATION_PAUSE_STORAGE_KEY = 'noor_simu_paused_calibration_v1';

const STATION_UPDATE_NOTES: { title: string; detail: string }[] = [
  {
    title: 'محاكاة كاملة لتفريغ العازلة عند فتح الباي باص',
    detail:
      'عند فتح صمام الباي باص بشكل كامل تفرغ العازلة مع ظهور إنذار واضح، وتتأثر العازلة التي تليها تلقائياً فتقلّل فتحة صمامها تدريجياً للحفاظ على مستواها حتى تصل المحطة إلى توقف المضخات وإطفاء شعلة الفلير تلقائياً.',
  },
  {
    title: 'تطوير المعايرة الميدانية خطوة بخطوة على واقع المحطة',
    detail:
      'عند الضغط على «بدء المعايرة» تنتقل الكاميرا تلقائياً بين الصمامات وغرفة الطوافة والمسيطر مع رسالة عائمة صغيرة، وتبدأ كل معايرة بفتح صمام الباي باص أولاً ثم غلق الصمام اليدوي قبل الصمام الهوائي.',
  },
  {
    title: 'إكمال المعايرة المؤجلة ونافذة الضبط الموحّدة',
    detail:
      'يمكنك ترك المعايرة في أي خطوة للقيام بعمل آخر ثم العودة بزر «إكمال المعايرة»، مع جمع أزرار الاختبار (0% و50% و100%) مع الـ Zero والـ Span والـ Reset في نافذة واحدة وقفل الـ Span عند 0% وقفل الـ Zero عند 100%.',
  },
  {
    title: 'تفاعل غرفة الطوافة الحقيقي وربط مسيطرات المستوى',
    detail:
      'تم تعليق كل مسيطر مستوى في الجزء العلوي من غرفة الطوافة لارتباطه بذراع الطوافة، وعند عزل صماميها وفتح الـ Drain ينخفض النفط داخلها ويتفاعل الصمام فوراً حتى لو كانت العازلة ممتلئة، ويعود للتفاعل مع المستوى الحقيقي بعد إعادة فتحهما.',
  },
  {
    title: 'معايرة البوزشنر Fisher 3582 وتأثيره المباشر على الصمام',
    detail:
      'الضغط على أي صمام سيطرة يفتح معايرة البوزشنر الخاصة به مع إظهار فتحة الصمام (%) وقيمة خرج الهواء للمشغل (psi)، وتتأثر فتحة الصمام فعلياً عند تعديل قيم البوزشنر حتى خارج وضع المعايرة، مع إزالة إعدادات المسيطر من تبويب التحكم.',
  },
  {
    title: 'معايرة مسيطر الغاز Fisher 4160/4150K وعتلة السيت بوينت',
    detail:
      'تتم المعايرة بمصدر ضغط هواء جاف (0–1000 psi) مع إضافة عتلة السيت بوينت (0–1000 psi) وتنفيذ طريقة التقريب مرتين بين (ضغط 0 / SP 1000 للـ Zero) و(ضغط 1000 / SP 0 للـ Span) لاستقرار الخرج عند 9.0 psi، كما يغلق مسيطر الغاز الصمام تلقائياً عند فتح الباي باص للحفاظ على الضغط.',
  },
  {
    title: 'تحديث نافذة صمام الأمان (PSV) والعدادات والگيجات',
    detail:
      'تم حصر نافذة صمام الأمان بمعلوماته وضبط قيمة الضغط فقط، مع جعل گيجات الضغط والعدادات أكثر وضوحاً وتفاعلاً مع كل تغيير في المحطة.',
  },
  {
    title: 'تفاعل الفلير وأصوات التنفيس وتوصيلات الهواء والأنابيب',
    detail:
      'يزداد ارتفاع نار الفلير وشدة صوته مع زيادة فتح صمام الغاز أو الباي باص، مع إضافة صوت خروج الهواء من الفينت عند إغلاق صمام النفط أو فتح صمام الغاز، وربط أنبوب الهواء من أعلى مشغل صمام الغاز ومن أسفل مشغل صمام النفط، وإزالة التداخل بين أنبوب غاز الاختبار وأنبوب النفط.',
  },
  {
    title: 'المضخات، المولدات والضاغطات، وممشى الصيانة المرتفع',
    detail:
      'أصبحت المضخات تعمل تلقائياً حسب وجود الغاز وتزداد سرعتها مع زيادته وبإيقاع صوتي أبطأ وواقعي، وتدوير المولدات والضاغطات 90° بترتيبها الصحيح مع دخان للمولدة العاملة، وإضافة ممشى صيانة مرتفع بمحاجر حديدية بمحاذاة العازلات ينتهي بدرج العازلة الثالثة.',
  },
  {
    title: 'البطاقات العائمة، تحسين اللمس، وحفظ الحالة تلقائياً',
    detail:
      'تظهر البطاقات الآن عائمة ومصغرة قرب العنصر مع سهم توسيع وبدون المربع الصغير الزائد، مع تسهيل اللمس وإلغاء التحديد عند الضغط في أي مكان فارغ، وحفظ جميع تغييرات المحطة عند الخروج والدخول، وإضافة خيار العودة إلى الإعدادات الأولية.',
  },
];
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
  injectFaultScenario,
  loadSimulationState,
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
import { CalibrationModuleId } from './data/calibrationModules';
import {
  buildGuidedCalibrationSteps,
  GuidedCalibrationSession,
} from './data/guidedCalibrationSteps';
import { GuidedCalibrationOverlay } from './components/GuidedCalibrationOverlay';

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
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [taskNotice, setTaskNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const [simState, setSimState] = useState<SimulationState>(() =>
    loadSimulationState(),
  );
  const mainOverlayRef = useRef<HTMLDivElement | null>(null);
  const calOverlayRef = useRef<HTMLDivElement | null>(null);
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>(null);
  const [selectedPipe, setSelectedPipe] = useState<PipeSelectionInfo | null>(null);
  const [guidedCalibration, setGuidedCalibration] =
    useState<GuidedCalibrationSession | null>(null);
  const [pausedCalibration, setPausedCalibration] = useState<GuidedCalibrationSession | null>(
    () => {
      try {
        const raw = window.localStorage.getItem(CALIBRATION_PAUSE_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as GuidedCalibrationSession;
        if (parsed && typeof parsed.deviceId === 'string' && typeof parsed.stepIdx === 'number') {
          return {
            ...parsed,
            resetTrim: typeof parsed.resetTrim === 'number' ? parsed.resetTrim : -0.2,
            setpointPct: typeof parsed.setpointPct === 'number' ? parsed.setpointPct : 100,
          };
        }
        return null;
      } catch {
        return null;
      }
    },
  );
  const guidedCalibrationRef = useRef<GuidedCalibrationSession | null>(null);
  guidedCalibrationRef.current = guidedCalibration;
  const [transparentSeps, setTransparentSeps] = useState<Record<SeparatorId, boolean>>({
    sep_test: false,
    sep_1: false,
    sep_2: false,
    sep_3: false,
  });
  const [contextLost, setContextLost] = useState(false);
  const [showIntroVideo, setShowIntroVideo] = useState(true);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [readyToInitEngine, setReadyToInitEngine] = useState(false);
  const [showUpdateNotice, setShowUpdateNotice] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(UPDATE_NOTICE_STORAGE_KEY) !== APP_UPDATE_VERSION;
    } catch {
      return true;
    }
  });
  const [readyOtaUpdate, setReadyOtaUpdate] = useState<{
    version: string;
    apply: ApplyUpdateHandler;
  } | null>(null);
  const introVideoRef = useRef<HTMLVideoElement | null>(null);
  const showIntroRef = useRef(true);
  showIntroRef.current = showIntroVideo;

  useEffect(() => {
    void initLiveUpdater((apply, version) => {
      setReadyOtaUpdate({ version, apply });
    });
  }, []);

  const handleDismissUpdateNotice = () => {
    try {
      window.localStorage.setItem(UPDATE_NOTICE_STORAGE_KEY, APP_UPDATE_VERSION);
    } catch {
      // Ignore storage write errors in private/restricted environments
    }
    setShowUpdateNotice(false);
  };

  useEffect(() => {
    if (!showIntroVideo) {
      setReadyToInitEngine(true);
      return;
    }
    const vid = introVideoRef.current;
    let unmuteOnGesture: (() => void) | null = null;

    if (vid) {
      vid.muted = false;
      vid.volume = 1;
      void vid.play().catch(() => {
        // Fallback if browser blocks unmuted autoplay before first gesture
        vid.muted = true;
        void vid.play().catch(() => {
          setShowIntroVideo(false);
        });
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

    // Pre-build 3D engine quietly after the intro video starts so transition has zero loading screen
    const initDelay = window.setTimeout(() => {
      setReadyToInitEngine(true);
    }, 1400);

    const safetyTimer = window.setTimeout(() => {
      setShowIntroVideo(false);
    }, 12500);
    return () => {
      window.clearTimeout(initDelay);
      window.clearTimeout(safetyTimer);
      if (unmuteOnGesture) {
        window.removeEventListener('pointerdown', unmuteOnGesture);
        window.removeEventListener('keydown', unmuteOnGesture);
      }
    };
  }, [showIntroVideo]);

  useEffect(() => {
    if (!readyToInitEngine) return;
    const el = mountRef.current;
    if (!el) return;

    const engine = new StationSceneEngine(el, {
      onSelectEquipment: (id) => {
        if (id && guidedCalibrationRef.current) {
          setPausedCalibration(guidedCalibrationRef.current);
          setGuidedCalibration(null);
          engineRef.current?.setCalibrationAnchorId(null);
        }
        setSelectedEquipmentId(id);
        if (id) {
          setSelectedPipe(null);
          setShowFaultPicker(false);
          setShowTroubleshooting(false);
        }
      },
      onSelectPipe: (pipe) => {
        if (pipe && guidedCalibrationRef.current) {
          setPausedCalibration(guidedCalibrationRef.current);
          setGuidedCalibration(null);
          engineRef.current?.setCalibrationAnchorId(null);
        }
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
    engine.setRenderPaused(showIntroRef.current);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [readyToInitEngine]);

  useEffect(() => {
    engineRef.current?.setRenderPaused(showIntroVideo);
  }, [showIntroVideo]);

  useEffect(() => {
    engineRef.current?.bindFloatingOverlayRefs(
      mainOverlayRef.current,
      calOverlayRef.current,
    );
  }, [
    readyToInitEngine,
    entered,
    selectedEquipmentId,
    selectedPipe,
    guidedCalibration,
    showFaultPicker,
    showTroubleshooting,
  ]);

  useEffect(() => {
    try {
      if (pausedCalibration) {
        window.localStorage.setItem(
          CALIBRATION_PAUSE_STORAGE_KEY,
          JSON.stringify(pausedCalibration),
        );
      } else {
        window.localStorage.removeItem(CALIBRATION_PAUSE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [pausedCalibration]);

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
    if (guidedCalibration) {
      setPausedCalibration(guidedCalibration);
    }
    setGuidedCalibration(null);
    setSelectedEquipmentId(null);
    setSelectedPipe(null);
    engineRef.current?.setCalibrationAnchorId(null);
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

  const handleStartGuidedCalibration = ({
    deviceId,
    moduleId,
  }: {
    deviceId: string;
    moduleId: CalibrationModuleId;
  }) => {
    const steps = buildGuidedCalibrationSteps(moduleId, deviceId);
    const firstStep = steps[0];
    setPausedCalibration(null);
    setSelectedEquipmentId(null);
    setSelectedPipe(null);
    setShowFaultPicker(false);
    setShowTroubleshooting(false);
    setGuidedCalibration({
      deviceId,
      moduleId,
      stepIdx: 0,
      inputPct: firstStep?.suggestedInputPct ?? 0,
      setpointPct: firstStep?.suggestedSetpointPct ?? 100,
      zeroShift:
        moduleId === 'pressure_4150k'
          ? -2.4
          : moduleId === 'positioner_3582'
            ? 1.2
            : -1.2,
      spanScale: moduleId === 'pressure_4150k' ? 0.8 : 0.84,
      resetTrim: -0.2,
      supplyPsi: 20,
      feedback: null,
    });
    if (firstStep) {
      engineRef.current?.focusCalibrationTarget(firstStep.target3dId);
      engineRef.current?.setCalibrationAnchorId(firstStep.target3dId);
    }
  };

  const handlePauseGuidedCalibration = () => {
    if (!guidedCalibration) return;
    setPausedCalibration(guidedCalibration);
    setGuidedCalibration(null);
    engineRef.current?.setCalibrationAnchorId(null);
    engineRef.current?.highlightEquipment(null);
    handleNotifyTask('تم حفظ تقدم المعايرة — يمكنك إكمالها في أي وقت.');
  };

  const handleResumeGuidedCalibration = () => {
    if (!pausedCalibration) return;
    const steps = buildGuidedCalibrationSteps(
      pausedCalibration.moduleId,
      pausedCalibration.deviceId,
    );
    const step = steps[pausedCalibration.stepIdx] ?? steps[0];
    setSelectedEquipmentId(null);
    setSelectedPipe(null);
    setShowFaultPicker(false);
    setShowTroubleshooting(false);
    setGuidedCalibration(pausedCalibration);
    setPausedCalibration(null);
    if (step) {
      engineRef.current?.focusCalibrationTarget(step.target3dId);
      engineRef.current?.setCalibrationAnchorId(step.target3dId);
    }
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
    if (guidedCalibration) {
      setPausedCalibration(guidedCalibration);
    }
    setGuidedCalibration(null);
    engineRef.current?.setCalibrationAnchorId(null);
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
    setGuidedCalibration(null);
    setSelectedEquipmentId(null);
    setSelectedPipe(null);
    engineRef.current?.setCalibrationAnchorId(null);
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
    setTransparentSeps({
      sep_test: false,
      sep_1: false,
      sep_2: false,
      sep_3: false,
    });
    setGuidedCalibration(null);
    engineRef.current?.setCalibrationAnchorId(null);
    setShowFaultPicker(false);
  };

  const handleConfirmResetStation = () => {
    engineRef.current?.resetSimulation();
    setTransparentSeps({
      sep_test: false,
      sep_1: false,
      sep_2: false,
      sep_3: false,
    });
    setGuidedCalibration(null);
    setPausedCalibration(null);
    engineRef.current?.setCalibrationAnchorId(null);
    setSelectedEquipmentId(null);
    setSelectedPipe(null);
    setShowFaultPicker(false);
    setShowTroubleshooting(false);
    setShowResetConfirm(false);
    handleNotifyTask('تمت إعادة المحطة إلى الإعدادات الأولية.');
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

  const liveEmptySep =
    (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).find(
      (sid) => simState.separators[sid].emptyAlarmActive,
    ) ?? null;

  const hasTopAlertBanner =
    (simState.activeFault !== 'none' && !simState.faultResolvedReport) ||
    Boolean(liveCarrySep) ||
    Boolean(liveEmptySep) ||
    simState.pumpsTrippedByLowLevel;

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
          {!videoPlaying && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#dce5ec]">
              <img
                src={APP_ICON_URL}
                alt="NOOR SIMU"
                className="h-24 w-24 rounded-3xl bg-white object-cover shadow-lg"
              />
            </div>
          )}
          <video
            ref={introVideoRef}
            src={INTRO_VIDEO_URL}
            autoPlay
            playsInline
            preload="auto"
            disablePictureInPicture
            disableRemotePlayback
            onPlaying={() => setVideoPlaying(true)}
            onEnded={() => setShowIntroVideo(false)}
            onError={() => setShowIntroVideo(false)}
            className={`h-full w-full object-contain portrait:object-cover transition-opacity duration-200 ${
              videoPlaying ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      )}

      {/* Discreet Banner When a Background OTA Station Update Has Downloaded */}
      {!showIntroVideo && readyOtaUpdate && (
        <div className="pointer-events-auto fixed bottom-4 sm:bottom-6 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[440px] z-50 rounded-2xl border border-amber-500/75 bg-stone-900/98 p-3.5 text-stone-100 shadow-2xl">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 space-y-0.5 text-right">
              <div className="text-xs sm:text-sm font-bold text-amber-300">
                يتوفر تحديث جديد للمحطة ({readyOtaUpdate.version})
              </div>
              <p className="text-[11px] sm:text-xs text-stone-300 leading-relaxed">
                تم تحميل التحديث تلقائياً في الخلفية ويمكنك تطبيقه الآن.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReadyOtaUpdate(null)}
              className="shrink-0 rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
              aria-label="تأجيل التحديث للمرة القادمة"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setReadyOtaUpdate(null)}
              className="rounded-xl border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-medium text-stone-300 hover:bg-stone-700 cursor-pointer transition-colors"
            >
              لاحقاً
            </button>
            <button
              type="button"
              onClick={() => {
                void readyOtaUpdate.apply();
              }}
              className="rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-bold text-stone-950 hover:bg-amber-400 whitespace-nowrap cursor-pointer transition-colors"
            >
              تحديث الآن
            </button>
          </div>
        </div>
      )}

      {/* One-Time Post-Install Station Updates Dialog (Strictly after Intro Video ends) */}
      {!showIntroVideo && showUpdateNotice && (
        <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-stone-950/85 backdrop-blur-md p-3 sm:p-5">
          <div className="flex w-full max-w-xl max-h-[88dvh] flex-col overflow-hidden rounded-2xl border border-amber-500/45 bg-stone-900/98 shadow-2xl text-right">
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-stone-800 bg-stone-950/60 px-4 py-3.5 sm:px-6 sm:py-4">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={APP_ICON_URL}
                  alt="شعار محطة نور"
                  referrerPolicy="no-referrer"
                  className="h-11 w-11 shrink-0 rounded-xl bg-white object-cover shadow"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-lg font-bold text-amber-300">
                      آخر التحديثات على المحطة
                    </h2>
                    <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono-num text-[10px] font-bold text-amber-200">
                      {APP_UPDATE_VERSION}
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-stone-400 truncate">
                    محطة عزل غاز نور · ملخص التطوير والتحسينات الميدانية
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDismissUpdateNotice}
                className="shrink-0 rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer transition-colors"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-4 space-y-2.5">
              {STATION_UPDATE_NOTES.map((item, idx) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-xl border border-stone-800/90 bg-stone-950/65 p-3"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 font-mono-num text-xs font-bold text-amber-300">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs sm:text-sm font-bold text-amber-200 leading-snug">
                      {item.title}
                    </div>
                    <p className="text-[11px] sm:text-xs text-stone-300 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-stone-800 bg-stone-950/75 px-4 py-3 sm:px-6">
              <span className="text-center sm:text-right text-[11px] text-stone-400">
                {STATION_UPDATE_NOTES.length} تحديثات جديدة جاهزة للتجربة
              </span>
              <button
                type="button"
                onClick={handleDismissUpdateNotice}
                className="w-full sm:w-auto min-h-[44px] rounded-xl bg-amber-500 px-6 py-2.5 text-xs sm:text-sm font-bold text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors shadow-lg shadow-amber-500/15"
              >
                متابعة إلى المحطة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Redesigned Entry Screen over Live 360° Rotating Station */}
      {!showIntroVideo && !entered && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-gradient-to-b from-stone-950/35 via-stone-950/10 to-stone-950/65 p-4 sm:p-6">
          <div className="pointer-events-auto relative z-10 w-full max-w-md rounded-2xl border border-stone-700/70 bg-stone-950/75 backdrop-blur-xl p-6 sm:p-7 text-center shadow-2xl space-y-6">
            {/* Brand Header */}
            <div className="flex flex-col items-center gap-3">
              <div className="rounded-2xl p-1 bg-gradient-to-b from-amber-400/50 to-stone-700/40 shadow-lg">
                <img
                  src={APP_ICON_URL}
                  alt="شعار NOOR SIMU"
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-[14px] bg-white object-cover"
                />
              </div>
              <div className="space-y-1.5">
                <h1
                  dir="ltr"
                  className="text-2xl sm:text-3xl font-bold tracking-widest text-stone-50 leading-none"
                >
                  NOOR SIMU
                </h1>
                <p className="text-xs sm:text-sm text-stone-300 font-medium">
                  محاكاة محطة عزل غاز نور <span aria-hidden="true" className="text-amber-400/80 mx-1">·</span> 3D التفاعلية
                </p>
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-stone-700/80 to-transparent" />

            {/* Actions: Dominant Entry CTA + 2-column About Links */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleEnterStation}
                className="flex w-full min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-6 py-3 text-sm sm:text-base font-bold text-stone-950 shadow-lg shadow-amber-500/20 transition-all hover:bg-amber-400 active:scale-[0.99] cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                <span>دخول إلى المحطة</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSplashDialog('about_station')}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-stone-700/80 bg-stone-900/75 px-3 py-2.5 text-xs sm:text-sm font-semibold text-stone-200 transition-colors hover:border-amber-400/60 hover:bg-stone-800/85 hover:text-stone-50 whitespace-nowrap cursor-pointer"
                >
                  <Building2 className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>نبذة عن المحطة</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSplashDialog('about_designer')}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-stone-700/80 bg-stone-900/75 px-3 py-2.5 text-xs sm:text-sm font-semibold text-stone-200 transition-colors hover:border-amber-400/60 hover:bg-stone-800/85 hover:text-stone-50 whitespace-nowrap cursor-pointer"
                >
                  <UserCheck className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>نبذة عن المصمم</span>
                </button>
              </div>
            </div>
          </div>

          {/* Redesigned About Station / About Designer Dialog */}
          {splashDialog !== 'none' && (
            <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-stone-950/80 backdrop-blur-md p-4">
              <div className="w-full max-w-lg rounded-2xl border border-stone-700/85 bg-stone-900/95 p-6 shadow-2xl space-y-5 text-right">
                {/* Segmented Switcher + Close */}
                <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-4">
                  <div className="flex items-center gap-1 rounded-xl bg-stone-950/80 p-1 border border-stone-800">
                    <button
                      type="button"
                      onClick={() => setSplashDialog('about_station')}
                      className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        splashDialog === 'about_station'
                          ? 'bg-amber-500 text-stone-950 font-bold'
                          : 'text-stone-300 hover:text-stone-100'
                      }`}
                    >
                      نبذة عن المحطة
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplashDialog('about_designer')}
                      className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        splashDialog === 'about_designer'
                          ? 'bg-amber-500 text-stone-950 font-bold'
                          : 'text-stone-300 hover:text-stone-100'
                      }`}
                    >
                      نبذة عن المصمم
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSplashDialog('none')}
                    className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer transition-colors"
                    aria-label="إغلاق"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {splashDialog === 'about_station' ? (
                  <div className="space-y-4">
                    <p className="text-sm text-stone-200 leading-loose">
                      محطة عزل غاز نور أنشئت عام 2009، تستلم النفط الخام والغاز المصاحب من 18 بئراً لعزل الغاز على مراحل ضغط متدرجة، ثم دفع النفط المعزول نحو التصدير مع منظومة سيطرة هوائية للمستوى والضغط.
                    </p>

                    <div className="grid grid-cols-3 divide-x divide-x-reverse divide-stone-800 border-y border-stone-800 py-3 text-center">
                      <div className="px-2">
                        <div className="font-mono-num text-lg font-bold text-amber-400">2009</div>
                        <div className="text-[11px] text-stone-400">سنة الإنشاء</div>
                      </div>
                      <div className="px-2">
                        <div className="font-mono-num text-lg font-bold text-amber-400">18</div>
                        <div className="text-[11px] text-stone-400">بئراً منتجاً</div>
                      </div>
                      <div className="px-2">
                        <div className="font-mono-num text-lg font-bold text-amber-400">4</div>
                        <div className="text-[11px] text-stone-400">عازلات أفقية</div>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs sm:text-sm text-stone-300 leading-relaxed">
                      <div className="flex items-baseline justify-between gap-2 py-1 border-b border-stone-800/70">
                        <span className="font-semibold text-stone-100">مراحل العزل</span>
                        <span className="text-stone-400 font-mono-num" dir="ltr">Test · S1 (10) · S2 (5) · S3 (0) kg/cm²</span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 py-1">
                        <span className="font-semibold text-stone-100">السيطرة والحماية</span>
                        <span className="text-stone-400">متحكمات هوائية · سكربر · فلير عالي ومنخفض</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3.5">
                      <img
                        src={APP_ICON_URL}
                        alt="NOOR SIMU"
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 rounded-xl bg-white object-cover shrink-0 shadow"
                      />
                      <div className="space-y-0.5">
                        <h3 className="text-base font-bold text-stone-50">
                          المهندس محمد الخفاجي
                        </h3>
                        <p className="text-xs text-amber-300 font-medium">
                          مهندس أقدم — قسم السيطرة والنظم <span aria-hidden="true" className="text-stone-500 mx-1">·</span> شركة نفط ميسان
                        </p>
                      </div>
                    </div>

                    <div className="h-px bg-stone-800" />

                    <p className="text-sm text-stone-200 leading-loose">
                      مهندس كهرباء يعمل في محطة النور لعزل الغاز. قام بتصميم وتنفيذ تطبيق <span dir="ltr" className="font-semibold text-amber-300">NOOR SIMU</span> لتبسيط فهم المعدات الميدانية، وحلقات السيطرة الهوائية، والمعايرة، والتعامل العملي مع الأعطال داخل المحطة.
                    </p>
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setSplashDialog('none')}
                    className="min-h-[40px] rounded-xl bg-amber-500 px-5 py-2 text-xs sm:text-sm font-bold text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </div>
          )}

          <footer className="pointer-events-none absolute bottom-3 inset-x-0 text-center text-[11px] font-normal text-stone-300/80 drop-shadow select-none">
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
                onRequestResetStation={() => setShowResetConfirm(true)}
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
                  if (guidedCalibration) {
                    setPausedCalibration(guidedCalibration);
                    setGuidedCalibration(null);
                    engineRef.current?.setCalibrationAnchorId(null);
                  }
                  setShowFaultPicker((v) => !v);
                  setShowTroubleshooting(false);
                }}
                className={`flex min-h-[40px] items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  hasTopAlertBanner
                    ? 'border-red-500 bg-red-950/92 text-red-200 hover:bg-red-900'
                    : showFaultPicker
                      ? 'border-amber-500 bg-amber-950/92 text-amber-200'
                      : 'border-amber-700/70 bg-stone-900/92 text-amber-300 hover:bg-stone-800'
                }`}
                title="المحاكاة والأعطال"
              >
                <AlertTriangle
                  className={`h-4 w-4 ${
                    hasTopAlertBanner ? 'text-red-400' : 'text-amber-400'
                  }`}
                />
                <span className="hidden sm:inline">المحاكاة والأعطال</span>
              </button>

              {/* Independent Icon 2: المشاكل وعلاجها */}
              <button
                type="button"
                onClick={() => {
                  if (guidedCalibration) {
                    setPausedCalibration(guidedCalibration);
                    setGuidedCalibration(null);
                    engineRef.current?.setCalibrationAnchorId(null);
                  }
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

              {/* Return to Initial Station Settings */}
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900/92 px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-stone-200 hover:border-amber-500/70 hover:bg-stone-800 hover:text-amber-300 transition-colors whitespace-nowrap cursor-pointer"
                title="العودة إلى الإعدادات الأولية للمحطة"
                aria-label="العودة إلى الإعدادات الأولية للمحطة"
              >
                <RotateCcw className="h-4 w-4 text-amber-400" />
                <span className="hidden lg:inline">الإعدادات الأولية</span>
              </button>
            </div>
          </header>

          {/* Brief Action Notice Toast */}
          {taskNotice && (
            <div className="pointer-events-none fixed top-16 sm:top-[70px] left-1/2 -translate-x-1/2 z-30 max-w-[90vw] rounded-xl border border-amber-500/70 bg-stone-900/95 px-4 py-2 text-xs sm:text-sm font-medium text-amber-200 shadow-xl text-center">
              {taskNotice}
            </div>
          )}

          {/* Resume Paused Calibration Floating Pill */}
          {!showFaultPicker &&
            !showTroubleshooting &&
            !guidedCalibration &&
            pausedCalibration && (() => {
              const pausedSteps = buildGuidedCalibrationSteps(
                pausedCalibration.moduleId,
                pausedCalibration.deviceId,
              );
              const curStep =
                pausedSteps[pausedCalibration.stepIdx] ?? pausedSteps[0];
              return (
                <div className="pointer-events-auto fixed top-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 rounded-xl border border-emerald-500/80 bg-stone-900/95 px-2.5 py-1.5 text-xs shadow-xl">
                  <button
                    type="button"
                    onClick={handleResumeGuidedCalibration}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-stone-950 hover:bg-emerald-400 cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      إكمال المعايرة ({pausedCalibration.stepIdx + 1}/{pausedSteps.length})
                    </span>
                  </button>
                  <span className="hidden sm:inline text-[11px] text-amber-200 truncate max-w-[180px]">
                    {curStep?.titleAr}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPausedCalibration(null)}
                    className="rounded-md p-1 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
                    title="إلغاء المعايرة المحفوظة"
                    aria-label="إلغاء المعايرة المحفوظة"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })()}

          {/* Anchored Floating Popups Near Tapped 3D Elements */}
          {!showFaultPicker &&
            !showTroubleshooting &&
            !guidedCalibration &&
            (selectedPipe || selectedEquipmentId) && (
              <div
                ref={mainOverlayRef}
                style={{ top: 0, left: 0 }}
                className="pointer-events-none fixed z-20"
              >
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
                    onFocusCalibrationTarget={(eqId) =>
                      engineRef.current?.focusCalibrationTarget(eqId)
                    }
                    onStartGuidedCalibration={handleStartGuidedCalibration}
                    pausedCalibration={pausedCalibration}
                    onResumeGuidedCalibration={handleResumeGuidedCalibration}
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
                    onFocusCalibrationTarget={(eqId) =>
                      engineRef.current?.focusCalibrationTarget(eqId)
                    }
                    onStartGuidedCalibration={handleStartGuidedCalibration}
                    pausedCalibration={pausedCalibration}
                    onResumeGuidedCalibration={handleResumeGuidedCalibration}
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
                    onFocusCalibrationTarget={(eqId) =>
                      engineRef.current?.focusCalibrationTarget(eqId)
                    }
                    onStartGuidedCalibration={handleStartGuidedCalibration}
                    pausedCalibration={pausedCalibration}
                    onResumeGuidedCalibration={handleResumeGuidedCalibration}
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
                      onFocusCalibrationTarget={(eqId) =>
                        engineRef.current?.focusCalibrationTarget(eqId)
                      }
                      onStartGuidedCalibration={handleStartGuidedCalibration}
                      pausedCalibration={pausedCalibration}
                      onResumeGuidedCalibration={handleResumeGuidedCalibration}
                    />
                  )
                )}
              </div>
            )}

          {/* Small Floating Guided Calibration Step Overlay */}
          {!showFaultPicker && !showTroubleshooting && guidedCalibration && (
            <GuidedCalibrationOverlay
              overlayRef={calOverlayRef}
              session={guidedCalibration}
              sim={simState}
              onChangeSession={setGuidedCalibration}
              onUpdateSim={(updater) => engineRef.current?.updateSimulation(updater)}
              onFocusTarget={(targetId) => {
                engineRef.current?.focusCalibrationTarget(targetId);
                engineRef.current?.setCalibrationAnchorId(targetId);
              }}
              onPause={handlePauseGuidedCalibration}
              onComplete={() => {
                setGuidedCalibration(null);
                setPausedCalibration(null);
                engineRef.current?.setCalibrationAnchorId(null);
                engineRef.current?.highlightEquipment(null);
                handleNotifyTask('تمت المعايرة الميدانية الكاملة بنجاح!');
              }}
              onCancel={() => {
                setGuidedCalibration(null);
                setPausedCalibration(null);
                engineRef.current?.setCalibrationAnchorId(null);
                engineRef.current?.highlightEquipment(null);
              }}
            />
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

          {/* Confirm Reset to Initial Station Settings Modal */}
          {showResetConfirm && (
            <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 backdrop-blur-sm p-4">
              <div className="w-full max-w-sm rounded-2xl border border-stone-700/85 bg-stone-900/98 p-5 shadow-2xl space-y-4 text-right">
                <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-3">
                  <div className="flex items-center gap-2 text-amber-300 font-bold text-sm sm:text-base">
                    <RotateCcw className="h-4 w-4 shrink-0" />
                    <span>العودة إلى الإعدادات الأولية</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(false)}
                    className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
                    aria-label="إغلاق"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                  هل تريد إرجاع المحطة بالكامل إلى إعداداتها الأولية؟ سيتم إعادة ضبط جميع الصمامات، المسيطرات، المعايرات، الضاغطات، المولدات، والمضخات إلى الوضع القياسي.
                </p>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(false)}
                    className="min-h-[40px] rounded-xl border border-stone-700 bg-stone-800 px-4 py-2 text-xs sm:text-sm font-semibold text-stone-200 hover:bg-stone-700 cursor-pointer transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmResetStation}
                    className="min-h-[40px] rounded-xl bg-amber-500 px-4 py-2 text-xs sm:text-sm font-bold text-stone-950 hover:bg-amber-400 cursor-pointer transition-colors"
                  >
                    إعادة الإعدادات الأولية
                  </button>
                </div>
              </div>
            </div>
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
