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
  BatteryCharging,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Compass,
  DoorOpen,
  Gamepad2,
  Hand,
  Home,
  LogIn,
  Monitor,
  Moon,
  MousePointerClick,
  Play,
  PointerOff,
  RotateCcw,
  Sun,
  User as UserIcon,
  UserCheck,
  Wind,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  deleteStationSnapshotFromCloud,
  loadStationSnapshotFromCloud,
  saveStationSnapshotToCloud,
} from './firebase';
import { AccountAuthModal } from './components/AccountAuthModal';
import { initLiveUpdater, type OtaUpdateInfo } from './utils/otaUpdater';
import { initUpdateNotificationSystem } from './utils/updateNotifications';
import { TankPumpsWalkthroughCard } from './components/TankPumpsWalkthroughCard';
import { TANK_PUMPS_WALKTHROUGH_STEPS } from './data/tankPumpsWalkthroughSteps';
const APP_ICON_URL = './assets/aistudio/icon_05b049dc.jpg';
const INTRO_VIDEO_URL = './assets/aistudio/video__17__d5d7d8fc.mp4';
const CALIBRATION_PAUSE_STORAGE_KEY = 'noor_simu_paused_calibration_v1';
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
  SwitchgearBayId,
} from './scene/types';
import {
  applySimulationSnapshot,
  clearAllSwitchgearFaults,
  clearRoFault,
  injectFaultScenario,
  loadSimulationState,
  setManualValveOpening,
  setRuhrEmkoTempOverride,
  setRuhrFaultFlag,
  setSwitchgearSectionFault,
  triggerRoFault,
} from './simulation/stationSimulation';
import {
  evaluateRuhrPanel,
  isRuhrBaySupplied,
} from './data/ruhrPanelModel';
import { SwitchgearItemInfo } from './data/switchgearCatalog';
import { SwitchgearHud } from './components/SwitchgearHud';
import { ElectricalBuildingDialog } from './components/ElectricalBuildingDialog';
import { ElectricalControlWindow } from './components/ElectricalControlWindow';
import { RuhrModalTab, RuhrPanelModal } from './components/RuhrPanelModal';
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
import { FaultSimulationModal } from './components/FaultSimulationModal';
import { TroubleshootingModal } from './components/TroubleshootingModal';
import { CalibrationModuleId } from './data/calibrationModules';
import {
  buildGuidedCalibrationSteps,
  GuidedCalibrationSession,
} from './data/guidedCalibrationSteps';
import { GuidedCalibrationOverlay } from './components/GuidedCalibrationOverlay';
import { SearchAndTroubleshootingBar } from './components/SearchAndTroubleshootingBar';
import { InstrumentationDialog } from './components/InstrumentationDialog';
import { PlcProcessModal } from './components/PlcProcessModal';
import { PlcUpsAndPowerPanel } from './components/PlcUpsAndPowerPanel';
import { ActiveFaultGuideBar } from './components/ActiveFaultGuideBar';
import { FaultGuideEntry, getActiveFaultGuides } from './data/faultGuidance';
import {
  applyManualAtmospherePreset,
  AtmospherePresetId,
  buildClockFallbackAtmosphere,
  fetchRealAtmosphere,
  LiveAtmosphereState,
} from './services/liveWeather';

type SplashDialog = 'none' | 'about_station' | 'about_designer';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StationSceneEngine | null>(null);

  const [entered, setEntered] = useState(false);
  const [splashDialog, setSplashDialog] = useState<SplashDialog>('none');
  const [cameraMode, setCameraMode] = useState<CameraMode>('orbit');
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [dockOpen, setDockOpen] = useState(true);
  const [selectionEnabled, setSelectionEnabled] = useState(true);
  const [showFaultPicker, setShowFaultPicker] = useState(false);
  const [showTroubleshooting, setShowTroubleshooting] = useState(false);
  const [troubleshootingInitialId, setTroubleshootingInitialId] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [taskNotice, setTaskNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const [simState, setSimState] = useState<SimulationState>(() =>
    loadSimulationState(),
  );
  const mainOverlayRef = useRef<HTMLDivElement | null>(null);
  const calOverlayRef = useRef<HTMLDivElement | null>(null);
  const sgItemOverlayRef = useRef<HTMLDivElement | null>(null);
  const ruhrStepOverlayRef = useRef<HTMLDivElement | null>(null);
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>(null);
  const [selectedPipe, setSelectedPipe] = useState<PipeSelectionInfo | null>(null);
  const [insideElecRoom, setInsideElecRoom] = useState(false);
  const [insidePlcRoom, setInsidePlcRoom] = useState(false);
  const [insidePowerStation, setInsidePowerStation] = useState(false);
  const [elecActiveBay, setElecActiveBay] = useState<SwitchgearBayId>('overview');
  const [inspectedSgItem, setInspectedSgItem] = useState<SwitchgearItemInfo | null>(null);
  const [sgWarning, setSgWarning] = useState<string | null>(null);
  const [showElecDialog, setShowElecDialog] = useState(false);
  const [showInstDialog, setShowInstDialog] = useState(false);
  const [showPlcModal, setShowPlcModal] = useState(false);
  const [showUpsModal, setShowUpsModal] = useState(false);
  const [showPowerPanelModal, setShowPowerPanelModal] = useState(false);
  const [plcActionWarning, setPlcActionWarning] = useState<string | null>(null);
  const [showElecControlWindow, setShowElecControlWindow] = useState(false);
  const [showRuhrModal, setShowRuhrModal] = useState(false);
  const [ruhrModalTab, setRuhrModalTab] = useState<RuhrModalTab>('info');
  const [ruhrWalkthroughStep, setRuhrWalkthroughStep] = useState<number | null>(null);
  const [tankPumpsWalkthroughStep, setTankPumpsWalkthroughStep] = useState<number | null>(null);
  const liveBaseAtmosphereRef = useRef<LiveAtmosphereState>(buildClockFallbackAtmosphere());
  const [atmoPreset, setAtmoPreset] = useState<AtmospherePresetId>('auto');
  const [atmosphere, setAtmosphere] = useState<LiveAtmosphereState>(() =>
    buildClockFallbackAtmosphere(),
  );
  const [weatherMenuOpen, setWeatherMenuOpen] = useState(false);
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
  const [readyOtaUpdate, setReadyOtaUpdate] = useState<OtaUpdateInfo | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authEmailVerified, setAuthEmailVerified] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [lastCloudSaveMs, setLastCloudSaveMs] = useState<number | null>(null);
  const [hasCloudSave, setHasCloudSave] = useState(false);
  const [cloudBusy, setCloudBusy] = useState<'none' | 'save' | 'load' | 'delete'>('none');
  const introVideoRef = useRef<HTMLVideoElement | null>(null);
  const showIntroRef = useRef(true);
  showIntroRef.current = showIntroVideo;

  useEffect(() => {
    void initUpdateNotificationSystem();
    void initLiveUpdater((info) => {
      setReadyOtaUpdate(info);
    });
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setAuthUser(u);
      setAuthEmailVerified(Boolean(u?.emailVerified));
      setAuthReady(true);
      if (!u || !u.emailVerified) {
        setHasCloudSave(false);
        setLastCloudSaveMs(null);
      }
    });
    return unsub;
  }, []);

  const authUid = authUser?.uid;
  useEffect(() => {
    if (!authReady || !authUser || !authUid || !authEmailVerified) return;
    let cancelled = false;
    void loadStationSnapshotFromCloud(authUser)
      .then((snap) => {
        if (cancelled) return;
        if (snap) {
          setHasCloudSave(true);
          setLastCloudSaveMs(snap.updatedAtMs);
        } else {
          setHasCloudSave(false);
          setLastCloudSaveMs(null);
        }
      })
      .catch(() => {
        // Handled cleanly inside firebase.ts error logger; leave UI usable offline
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, authUid, authEmailVerified, authUser]);

  // Lock full app viewport height so the mobile soft keyboard never pushes up the screen, 3D view, or camera buttons
  useEffect(() => {
    let lockedWidth = window.innerWidth;
    let lockedHeight = window.innerHeight;
    const applyHeight = (h: number) => {
      if (h > 100) {
        document.documentElement.style.setProperty('--app-vh', `${Math.round(h)}px`);
      }
    };
    const isInputFocused = () => {
      const el = document.activeElement;
      return (
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        (el instanceof HTMLElement && el.isContentEditable)
      );
    };
    const forceScrollZero = () => {
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
      if (document.documentElement.scrollTop !== 0) {
        document.documentElement.scrollTop = 0;
      }
      if (document.body.scrollTop !== 0) {
        document.body.scrollTop = 0;
      }
    };
    const syncViewport = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const widthChanged = Math.abs(w - lockedWidth) > 12;
      if (widthChanged) {
        lockedWidth = w;
        lockedHeight = h;
        applyHeight(h);
        forceScrollZero();
        return;
      }
      // Freeze locked height whenever a text input is focused or height abruptly drops (soft keyboard)
      if (isInputFocused() || h < lockedHeight * 0.8) {
        forceScrollZero();
        return;
      }
      lockedHeight = h;
      applyHeight(h);
      forceScrollZero();
    };
    const onOrientationChange = () => {
      window.setTimeout(() => {
        lockedWidth = window.innerWidth;
        lockedHeight = window.innerHeight;
        applyHeight(lockedHeight);
        forceScrollZero();
      }, 220);
    };
    const onFocusIn = () => {
      window.setTimeout(forceScrollZero, 0);
      window.setTimeout(forceScrollZero, 150);
    };

    applyHeight(lockedHeight);
    window.addEventListener('resize', syncViewport);
    window.addEventListener('scroll', forceScrollZero, { passive: true });
    window.addEventListener('orientationchange', onOrientationChange);
    document.addEventListener('focusin', onFocusIn);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', forceScrollZero);

    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('scroll', forceScrollZero);
      window.removeEventListener('orientationchange', onOrientationChange);
      document.removeEventListener('focusin', onFocusIn);
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', forceScrollZero);
    };
  }, []);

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
          setShowElecDialog(false);
          setShowInstDialog(false);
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
          setShowElecDialog(false);
          setShowInstDialog(false);
          setShowFaultPicker(false);
          setShowTroubleshooting(false);
        }
      },
      onEmptyClick: () => {
        setSelectedEquipmentId(null);
        setSelectedPipe(null);
        setShowElecDialog(false);
        setShowInstDialog(false);
        setShowFaultPicker(false);
        setShowTroubleshooting(false);
        setShowResetConfirm(false);
        setWeatherMenuOpen(false);
        setInspectedSgItem(null);
        engineRef.current?.clearMainAnchor();
      },
      onSimulationTick: (sim) => setSimState(sim),
      onContextLost: (lost) => setContextLost(lost),
      onInsideElecChange: (inside, bayId) => {
        setInsideElecRoom(inside);
        setElecActiveBay(bayId);
        if (!inside) {
          setInspectedSgItem(null);
          setSgWarning(null);
        }
      },
      onInspectSwitchgearItem: (item, warning) => {
        setInspectedSgItem(item);
        setSgWarning(warning ?? null);
      },
      onRequestElecBuildingDialog: () => {
        setShowInstDialog(false);
        setShowElecDialog(true);
      },
      onOpenRuhrModal: () => {
        setShowPlcModal(false);
        setShowElecControlWindow(false);
        setShowElecDialog(false);
        setShowInstDialog(false);
        setRuhrModalTab('info');
        setShowRuhrModal(true);
      },
      onRequestInstBuildingDialog: () => {
        setShowElecDialog(false);
        setShowInstDialog(true);
      },
      onInsidePlcChange: (inside) => {
        setInsidePlcRoom(inside);
      },
      onOpenPlcModal: () => {
        setShowRuhrModal(false);
        setShowElecControlWindow(false);
        setShowElecDialog(false);
        setShowInstDialog(false);
        setShowUpsModal(false);
        setShowPowerPanelModal(false);
        setPlcActionWarning(null);
        setShowPlcModal(true);
      },
      onOpenUpsModal: () => {
        setShowPlcModal(false);
        setShowPowerPanelModal(false);
        setShowUpsModal(true);
      },
      onInsidePowerStationChange: (inside) => {
        setInsidePowerStation(inside);
        if (!inside) setShowPowerPanelModal(false);
      },
      onOpenPowerStationPanel: () => {
        setShowPlcModal(false);
        setShowUpsModal(false);
        setShowPowerPanelModal(true);
      },
    });
    engine.setRenderPaused(showIntroRef.current);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [readyToInitEngine]);

  // Live Real-World Clock & Open-Meteo Weather Synchronization
  useEffect(() => {
    let cancelled = false;
    const syncWeather = async () => {
      const live = await fetchRealAtmosphere();
      if (cancelled) return;
      liveBaseAtmosphereRef.current = live;
      if (atmoPreset === 'auto') {
        setAtmosphere(live);
      }
    };
    void syncWeather();
    const timer = window.setInterval(syncWeather, 10 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [atmoPreset]);

  useEffect(() => {
    engineRef.current?.applyAtmosphere(atmosphere);
  }, [readyToInitEngine, atmosphere]);

  useEffect(() => {
    engineRef.current?.setRenderPaused(showIntroVideo);
  }, [showIntroVideo]);

  useEffect(() => {
    engineRef.current?.bindFloatingOverlayRefs(
      mainOverlayRef.current,
      calOverlayRef.current,
    );
    engineRef.current?.bindIndoorOverlayRefs(
      sgItemOverlayRef.current,
      ruhrStepOverlayRef.current,
    );
  }, [
    readyToInitEngine,
    entered,
    insideElecRoom,
    insidePlcRoom,
    inspectedSgItem,
    ruhrWalkthroughStep,
    tankPumpsWalkthroughStep,
    selectedEquipmentId,
    selectedPipe,
    showElecDialog,
    showInstDialog,
    showPlcModal,
    showRuhrModal,
    showElecControlWindow,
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

  const closeAllForWalkthrough = () => {
    setShowPlcModal(false);
    setShowRuhrModal(false);
    setShowElecControlWindow(false);
    setShowFaultPicker(false);
    setShowTroubleshooting(false);
    setShowElecDialog(false);
    setShowInstDialog(false);
    setSelectedEquipmentId(null);
    setSelectedPipe(null);
    if (guidedCalibrationRef.current) {
      setPausedCalibration(guidedCalibrationRef.current);
      setGuidedCalibration(null);
      engineRef.current?.setCalibrationAnchorId(null);
    }
  };

  // Guided Tank Pumps 6-step outdoor field walkthrough camera tracking
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (tankPumpsWalkthroughStep === null) {
      if (ruhrWalkthroughStep === null) {
        engine.setRuhrStepAnchor(null);
        engine.highlightEquipment(null);
      }
      return;
    }

    const spec = TANK_PUMPS_WALKTHROUGH_STEPS[tankPumpsWalkthroughStep];
    if (!spec) return;

    const wasIndoor = insideElecRoom || insidePlcRoom;
    if (insideElecRoom) engine.exitElectricalRoom();
    if (insidePlcRoom) engine.exitPlcRoom();

    const focusStep = () => {
      const eng = engineRef.current;
      if (!eng) return;
      const isBuilding =
        spec.target3dId === 'power_station' || spec.target3dId === 'inst_building';
      if (isBuilding) {
        eng.highlightEquipment(spec.target3dId);
        eng.zoomToEquipment(spec.target3dId);
      } else {
        eng.focusCalibrationTarget(spec.target3dId);
      }
      eng.setRuhrStepAnchor(spec.target3dId);
    };

    if (wasIndoor) {
      const timer = window.setTimeout(focusStep, 280);
      return () => window.clearTimeout(timer);
    }
    focusStep();
  }, [tankPumpsWalkthroughStep, insideElecRoom, insidePlcRoom, ruhrWalkthroughStep]);

  // Guided Ruhr Pump 6-step cross-boundary walkthrough automation
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (ruhrWalkthroughStep === null) {
      engine.setHighlightedSgControl(null);
      if (tankPumpsWalkthroughStep === null) {
        engine.setRuhrStepAnchor(null);
      }
      return;
    }

    const sg = simState.switchgear;
    const roSupplied = isRuhrBaySupplied(simState);
    const ev = evaluateRuhrPanel(sg.ruhr, simState.simTimeSec, roSupplied);
    const busUp =
      sg.sourceSelector === 'utility'
        ? simState.powerOk && sg.utilityBreakerClosed && !sg.faults?.utilityLoss
        : simState.generatorsRunning.a || simState.generatorsRunning.b;
    const gasValveSwitched = (simState.manualValves.ruhr_gas_air_valve ?? 0) >= 0.5;

    if (ruhrWalkthroughStep === 0 && roSupplied) {
      setRuhrWalkthroughStep(1);
      return;
    }
    if (ruhrWalkthroughStep === 1 && roSupplied && sg.ruhr.greenSelectorOn) {
      setRuhrWalkthroughStep(2);
      return;
    }
    if (
      ruhrWalkthroughStep === 2 &&
      roSupplied &&
      sg.ruhr.greenSelectorOn &&
      !ev.buzzerSounding
    ) {
      setRuhrWalkthroughStep(3);
      return;
    }
    if (ruhrWalkthroughStep === 3 && ev.ready) {
      setRuhrWalkthroughStep(4);
      return;
    }
    if (ruhrWalkthroughStep === 4 && gasValveSwitched) {
      setRuhrWalkthroughStep(5);
      return;
    }
    if (ruhrWalkthroughStep === 5 && sg.ruhr.motorRunning) {
      setRuhrWalkthroughStep(null);
      engine.setHighlightedSgControl(null);
      engine.setRuhrStepAnchor(null);
      handleNotifyTask('تم تشغيل مضخة الروهر الكهربائية بنجاح وفق الخطوات الست!');
      return;
    }

    if (ruhrWalkthroughStep === 4) {
      engine.setHighlightedSgControl(null);
      if (insideElecRoom) {
        engine.exitElectricalRoom();
        window.setTimeout(() => {
          engineRef.current?.focusCalibrationTarget('ruhr_gas_air_valve');
          engineRef.current?.highlightEquipment('ruhr_gas_air_valve');
          engineRef.current?.setRuhrStepAnchor('ruhr_gas_air_valve');
        }, 260);
      } else {
        engine.focusCalibrationTarget('ruhr_gas_air_valve');
        engine.highlightEquipment('ruhr_gas_air_valve');
        engine.setRuhrStepAnchor('ruhr_gas_air_valve');
      }
      return;
    }

    // Steps 0, 1, 2, 3, 5 happen inside the electrical room panels
    if (!insideElecRoom) {
      engine.highlightEquipment(null);
      engine.enterElectricalRoom();
    }

    const focusTimer = window.setTimeout(() => {
      const eng = engineRef.current;
      if (!eng) return;
      if (ruhrWalkthroughStep === 0) {
        if (!busUp && sg.sourceSelector === 'utility' && !sg.utilityBreakerClosed) {
          eng.zoomToSwitchgearBay('bay_utility');
          eng.setHighlightedSgControl('sg_utility_breaker');
          eng.setRuhrStepAnchor('sg_utility_breaker');
        } else {
          eng.zoomToSwitchgearBay('bay_ro');
          eng.setHighlightedSgControl('ro_btn_on');
          eng.setRuhrStepAnchor('ro_btn_on');
        }
      } else if (ruhrWalkthroughStep === 1) {
        eng.zoomToSwitchgearBay('bay_ruhr_left');
        eng.setHighlightedSgControl('ruhr_green_selector');
        eng.setRuhrStepAnchor('ruhr_green_selector');
      } else if (ruhrWalkthroughStep === 2) {
        eng.zoomToSwitchgearBay('bay_ruhr_left');
        eng.setHighlightedSgControl('ruhr_btn_silent');
        eng.setRuhrStepAnchor('ruhr_btn_silent');
      } else if (ruhrWalkthroughStep === 3) {
        eng.zoomToSwitchgearBay('bay_ruhr_left');
        eng.setHighlightedSgControl('ruhr_btn_reset');
        eng.setRuhrStepAnchor('ruhr_btn_reset');
      } else if (ruhrWalkthroughStep === 5) {
        const target = sg.ruhr.modeSelector !== '2' ? 'ruhr_mode_selector' : 'ruhr_btn_start';
        eng.zoomToSwitchgearBay('bay_ruhr_left');
        eng.setHighlightedSgControl(target);
        eng.setRuhrStepAnchor(target);
      }
    }, insideElecRoom ? 40 : 280);

    return () => window.clearTimeout(focusTimer);
  }, [ruhrWalkthroughStep, tankPumpsWalkthroughStep, insideElecRoom, simState]);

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
    setInsideElecRoom(false);
    setInsidePlcRoom(false);
    setElecActiveBay('overview');
    setInspectedSgItem(null);
    setSgWarning(null);
    setShowElecDialog(false);
    setShowInstDialog(false);
    setShowPlcModal(false);
    setShowElecControlWindow(false);
    setShowRuhrModal(false);
    setRuhrWalkthroughStep(null);
    setTankPumpsWalkthroughStep(null);
    engineRef.current?.setHighlightedSgControl(null);
    engineRef.current?.setRuhrStepAnchor(null);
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
    setTankPumpsWalkthroughStep(null);
    setRuhrWalkthroughStep(null);
    setGuidedCalibration(null);
    setSelectedEquipmentId(null);
    setSelectedPipe(null);
    engineRef.current?.setCalibrationAnchorId(null);
    engineRef.current?.setRuhrStepAnchor(null);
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
    setShowElecDialog(false);
    setShowInstDialog(false);
    setShowPlcModal(false);
    setShowElecControlWindow(false);
    setShowRuhrModal(false);
    setTankPumpsWalkthroughStep(null);
    setRuhrWalkthroughStep(null);
    engineRef.current?.setHighlightedSgControl(null);
    engineRef.current?.setRuhrStepAnchor(null);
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

  const handleSelectAtmospherePreset = (preset: AtmospherePresetId) => {
    setAtmoPreset(preset);
    setWeatherMenuOpen(false);
    if (preset === 'auto') {
      setAtmosphere(liveBaseAtmosphereRef.current);
      void fetchRealAtmosphere().then((live) => {
        liveBaseAtmosphereRef.current = live;
        setAtmosphere(live);
      });
    } else {
      setAtmosphere(applyManualAtmospherePreset(liveBaseAtmosphereRef.current, preset));
    }
  };

  const handleSaveCloudSnapshot = async () => {
    if (!authUser || !authEmailVerified) {
      throw new Error('فعّل بريدك الإلكتروني أولاً قبل الحفظ السحابي.');
    }
    setCloudBusy('save');
    try {
      const res = await saveStationSnapshotToCloud(authUser, simState, {
        cameraMode,
        atmoPreset,
        dockOpen,
        selectionEnabled,
        label: 'الحالة الأخيرة للمحطة',
      });
      setHasCloudSave(true);
      setLastCloudSaveMs(res.updatedAtMs);
      handleNotifyTask('تم حفظ حالة المحطة وإعداداتك في السحابة.');
    } finally {
      setCloudBusy('none');
    }
  };

  const handleRestoreCloudSnapshot = async () => {
    if (!authUser || !authEmailVerified) return;
    setCloudBusy('load');
    try {
      const snap = await loadStationSnapshotFromCloud(authUser);
      if (!snap) {
        setHasCloudSave(false);
        setLastCloudSaveMs(null);
        throw new Error('لا توجد نسخة محفوظة في السحابة حالياً.');
      }
      const restored = applySimulationSnapshot(snap.stateData);
      engineRef.current?.updateSimulation(() => restored);
      setCameraMode(snap.cameraMode);
      engineRef.current?.setCameraMode(snap.cameraMode);
      setAtmoPreset(snap.atmoPreset);
      setDockOpen(snap.dockOpen);
      setSelectionEnabled(snap.selectionEnabled);
      engineRef.current?.setSelectionEnabled(snap.selectionEnabled);
      setHasCloudSave(true);
      setLastCloudSaveMs(snap.updatedAtMs);
      handleNotifyTask('تمت استعادة حالة المحطة وإعداداتك من السحابة.');
    } finally {
      setCloudBusy('none');
    }
  };

  const handleDeleteCloudSnapshot = async () => {
    if (!authUser || !authEmailVerified) return;
    setCloudBusy('delete');
    try {
      await deleteStationSnapshotFromCloud(authUser);
      setHasCloudSave(false);
      setLastCloudSaveMs(null);
      handleNotifyTask('تم حذف النسخة السحابية.');
    } finally {
      setCloudBusy('none');
    }
  };

  const handleNavigateFaultGuide = (guide: FaultGuideEntry) => {
    setShowFaultPicker(false);
    setShowTroubleshooting(false);
    if (guide.location === 'plc') {
      setPlcActionWarning(null);
      setShowPlcModal(true);
      return;
    }
    if (guide.location === 'switchgear') {
      if (insidePlcRoom) engineRef.current?.exitPlcRoom();
      if (!insideElecRoom) {
        engineRef.current?.enterElectricalRoom();
      }
      window.setTimeout(() => {
        const eng = engineRef.current;
        if (!eng) return;
        if (guide.switchgearControlId) {
          eng.focusAndInspectSgControl(guide.switchgearControlId);
        } else if (guide.switchgearBayId) {
          eng.zoomToSwitchgearBay(guide.switchgearBayId);
        }
      }, insideElecRoom ? 40 : 280);
      return;
    }
    if (insideElecRoom) engineRef.current?.exitElectricalRoom();
    if (insidePlcRoom) engineRef.current?.exitPlcRoom();
    const targetId =
      guide.location === 'power_station'
        ? 'power_station'
        : guide.outdoorTargetId;
    if (targetId) {
      window.setTimeout(() => {
        handleFocusAndInspect(targetId);
      }, insideElecRoom || insidePlcRoom ? 280 : 20);
    }
  };

  const activeFaultGuides = getActiveFaultGuides(simState);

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

  const liveGaugeWarnSep =
    (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).find(
      (sid) => simState.separators[sid].gaugeGlassDrainWarningActive,
    ) ?? null;

  const hasTopAlertBanner =
    (simState.activeFault !== 'none' && !simState.faultResolvedReport) ||
    Boolean(liveCarrySep) ||
    Boolean(liveEmptySep) ||
    Boolean(liveGaugeWarnSep) ||
    simState.pumpsTrippedByLowLevel;

  const bindHoldButton = (action: CameraButtonAction) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failures on synthetic pointers
      }
      engineRef.current?.setButtonAction(action);
    },
    onPointerUp: () => engineRef.current?.setButtonAction(null),
    onPointerLeave: () => engineRef.current?.setButtonAction(null),
    onPointerCancel: () => engineRef.current?.setButtonAction(null),
    onClick: () => engineRef.current?.stepButtonAction(action, 0.14),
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
      className="fixed top-0 left-0 right-0 w-full h-[var(--app-vh,100dvh)] overflow-hidden bg-stone-950 text-stone-100"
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
        <div className="pointer-events-auto fixed bottom-4 sm:bottom-6 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[460px] z-50 rounded-2xl border border-amber-500/75 bg-stone-900/98 p-3.5 text-stone-100 shadow-2xl">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 space-y-0.5 text-right">
              <div className="text-xs sm:text-sm font-bold text-amber-300">
                يتوفر تحديث جديد للمحطة ({readyOtaUpdate.version})
              </div>
              <p className="text-[11px] sm:text-xs text-stone-300 leading-relaxed line-clamp-2">
                {readyOtaUpdate.releaseSummary ||
                  'تم تحميل التحديث تلقائياً في الخلفية ويمكنك تطبيقه الآن.'}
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

      {/* Indoor Electrical Room Switchgear & RO HUD */}
      {!showIntroVideo && entered && insideElecRoom && (
        <SwitchgearHud
          sim={simState}
          activeBay={elecActiveBay}
          inspectedItem={inspectedSgItem}
          actionWarning={sgWarning}
          sgItemOverlayRef={sgItemOverlayRef}
          onSelectBay={(bayId) => {
            setSgWarning(null);
            setInspectedSgItem(null);
            engineRef.current?.clearSgAnchor();
            engineRef.current?.zoomToSwitchgearBay(bayId);
          }}
          onSelectSearchResult={(targetId) => {
            setSgWarning(null);
            engineRef.current?.focusAndInspectSgControl(targetId);
          }}
          onOpenRuhrModal={(tab = 'info') => {
            setRuhrModalTab(tab);
            setShowRuhrModal(true);
          }}
          onExitBuilding={() => engineRef.current?.exitElectricalRoom()}
          onDismissInfo={() => {
            setInspectedSgItem(null);
            setSgWarning(null);
            engineRef.current?.clearSgAnchor();
          }}
          onTriggerRoFault={() => {
            setSgWarning('تم تفعيل محاكاة عطل (FAULT) في منظومة الروهر — توقف التشغيل.');
            engineRef.current?.updateSimulation((prev) => triggerRoFault(prev));
          }}
          onClearRoFault={() => {
            setSgWarning(null);
            engineRef.current?.updateSimulation((prev) => clearRoFault(prev));
          }}
          onSetSectionFault={(faultKey, active, feederId) => {
            engineRef.current?.updateSimulation((prev) =>
              setSwitchgearSectionFault(prev, faultKey, active, feederId),
            );
          }}
          onSetRuhrFault={(key, active) => {
            engineRef.current?.updateSimulation((prev) =>
              setRuhrFaultFlag(prev, key, active),
            );
          }}
          onClearAllFaults={() => {
            setSgWarning(null);
            engineRef.current?.updateSimulation((prev) => clearAllSwitchgearFaults(prev));
          }}
        />
      )}

      {/* Indoor 2nd-Floor PLC Control Room HUD (بناية الدقيقة) */}
      {!showIntroVideo && entered && insidePlcRoom && (
        <div
          dir="rtl"
          className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4"
        >
          <div className="flex flex-col items-center gap-2">
            <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 w-full max-w-[680px] rounded-2xl border border-sky-500/75 bg-stone-950/92 px-3 py-2 shadow-2xl">
              <div className="flex items-center gap-2">
                <Monitor className="h-4 w-4 text-sky-400 shrink-0" />
                <span className="text-xs sm:text-sm font-extrabold text-stone-50">
                  غرفة PLC · بناية الدقيقة (الطابق الثاني)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPlcActionWarning(null);
                    setShowPlcModal(true);
                  }}
                  className="flex min-h-[36px] items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-sky-400 cursor-pointer"
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>فتح شاشة PLC</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPlcModal(false);
                    setShowUpsModal(true);
                  }}
                  className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-emerald-500/80 bg-emerald-950/85 px-3 py-1.5 text-xs font-extrabold text-emerald-200 hover:bg-emerald-900 cursor-pointer"
                >
                  <BatteryCharging className="h-3.5 w-3.5" />
                  <span>بطارية UPS</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.exitPlcRoom()}
                  className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-amber-500/80 bg-amber-950/85 px-3 py-1.5 text-xs font-extrabold text-amber-200 hover:bg-amber-900 cursor-pointer"
                >
                  <DoorOpen className="h-3.5 w-3.5" />
                  <span>خروج</span>
                </button>
              </div>
            </div>
            <ActiveFaultGuideBar
              guides={activeFaultGuides}
              onNavigate={handleNavigateFaultGuide}
            />
          </div>
          <div className="pointer-events-none text-center text-[11px] text-sky-200/90 drop-shadow">
            اضغط على شاشة الحاسوب لفتح PLC، أو اضغط على وحدة البطاريات / UPS على يمين الغرفة لفتح المحاكاة خطوة بخطوة
          </div>
        </div>
      )}

      {/* Indoor Power Station Truss Shed HUD (جملون Power Station) */}
      {!showIntroVideo && entered && insidePowerStation && (
        <div
          dir="rtl"
          className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4"
        >
          <div className="flex flex-col items-center gap-2">
            <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 w-full max-w-[680px] rounded-2xl border border-amber-500/75 bg-stone-950/92 px-3 py-2 shadow-2xl">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="text-xs sm:text-sm font-extrabold text-stone-50">
                  داخل جملون Power Station · بنل مغذيات السيطرة و PLC
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowPowerPanelModal(true)}
                  className="flex min-h-[36px] items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>فتح بنل المغذيات</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.exitPowerStation()}
                  className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-amber-500/80 bg-amber-950/85 px-3 py-1.5 text-xs font-extrabold text-amber-200 hover:bg-amber-900 cursor-pointer"
                >
                  <DoorOpen className="h-3.5 w-3.5" />
                  <span>خروج</span>
                </button>
              </div>
            </div>
          </div>
          <div className="pointer-events-none text-center text-[11px] text-amber-200/90 drop-shadow">
            اضغط على بنل المغذيات البيج أمامك (أولاً 160A / ثانياً Power Station / ثالثاً 63A إلى PLC الدقيقة) للتحكم بالقواطع
          </div>
        </div>
      )}

      {/* Main Active Station HUD */}
      {entered && !insideElecRoom && !insidePlcRoom && !insidePowerStation && (
        <>
          {/* Clean Top Bar: Home + Live Weather + Action Menus */}
          <header className="pointer-events-none absolute top-0 inset-x-0 z-20 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
            <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleReturnHome}
                className="flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-stone-700/80 bg-stone-900/92 text-amber-300 hover:bg-stone-800 hover:text-amber-200 transition-colors shadow-lg cursor-pointer shrink-0"
                title="العودة إلى البداية"
                aria-label="العودة إلى البداية"
              >
                <Home className="h-4 w-4" />
              </button>

              {/* Real-Time Clock & Live Weather Pill + Preview Selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setWeatherMenuOpen((v) => !v)}
                  className="flex h-[40px] items-center gap-1.5 rounded-xl border border-stone-700/80 bg-stone-900/92 px-2.5 text-xs font-bold text-stone-100 hover:bg-stone-800 shadow-lg cursor-pointer"
                  title={`${atmosphere.locationLabelAr} · ${atmosphere.weatherLabelAr} · رياح ${atmosphere.windSpeedMs} m/s`}
                >
                  {atmosphere.weather === 'storm' ? (
                    <CloudLightning className="h-4 w-4 text-amber-400 shrink-0" />
                  ) : atmosphere.weather === 'rain' ? (
                    <CloudRain className="h-4 w-4 text-sky-400 shrink-0" />
                  ) : atmosphere.weather === 'dust' ? (
                    <Wind className="h-4 w-4 text-amber-300 shrink-0" />
                  ) : !atmosphere.isDay ? (
                    <Moon className="h-4 w-4 text-sky-300 shrink-0" />
                  ) : atmosphere.weather === 'cloudy' || atmosphere.weather === 'fog' ? (
                    <Cloud className="h-4 w-4 text-slate-300 shrink-0" />
                  ) : atmosphere.weather === 'partly_cloudy' ? (
                    <CloudSun className="h-4 w-4 text-amber-300 shrink-0" />
                  ) : (
                    <Sun className="h-4 w-4 text-amber-400 shrink-0" />
                  )}
                  <span className="font-mono-num text-[11px]">{atmosphere.temperatureC}°</span>
                  <span className="hidden md:inline text-[11px] text-stone-300">
                    {atmosphere.weatherLabelAr}
                  </span>
                </button>

                {weatherMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 rounded-2xl border border-stone-700 bg-stone-950/98 p-2 shadow-2xl space-y-1.5 z-40">
                    <div className="border-b border-stone-800 pb-1.5 text-[10px] text-stone-400">
                      <div>{atmosphere.locationLabelAr}</div>
                      <div className="text-stone-200 font-bold">
                        {atmosphere.weatherLabelAr} · رياح {atmosphere.windSpeedMs} m/s
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-[11px]">
                      {(
                        [
                          { id: 'auto', label: 'تلقائي (واقعي)' },
                          { id: 'day', label: 'نهار مشمس' },
                          { id: 'night', label: 'ليل مظلم' },
                          { id: 'cloudy', label: 'غيوم' },
                          { id: 'fog', label: 'ضباب' },
                          { id: 'night_fog', label: 'ليل وضباب' },
                          { id: 'rain', label: 'مطر' },
                          { id: 'storm', label: 'عاصفة رعدية' },
                          { id: 'dust', label: 'غبار' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectAtmospherePreset(opt.id)}
                          className={`rounded-lg px-2 py-1.5 text-right font-bold cursor-pointer ${
                            atmoPreset === opt.id
                              ? 'bg-amber-500 text-stone-950'
                              : 'bg-stone-900 text-stone-200 hover:bg-stone-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Account / Email Login & Cloud Save Button */}
              <button
                type="button"
                onClick={() => {
                  setWeatherMenuOpen(false);
                  setShowAccountModal(true);
                }}
                className={`relative flex h-[40px] w-[40px] items-center justify-center rounded-xl border transition-colors shadow-lg cursor-pointer shrink-0 ${
                  authEmailVerified
                    ? 'border-emerald-600/80 bg-stone-900/92 text-emerald-300 hover:bg-stone-800'
                    : authUser
                      ? 'border-amber-500/80 bg-stone-900/92 text-amber-300 hover:bg-stone-800'
                      : 'border-stone-700/80 bg-stone-900/92 text-sky-300 hover:bg-stone-800'
                }`}
                title={
                  authEmailVerified
                    ? `الحساب: ${authUser?.email ?? ''} (حفظ سحابي جاهز)`
                    : authUser
                      ? 'بانتظار تفعيل البريد الإلكتروني'
                      : 'تسجيل الدخول بالإيميل والحفظ السحابي'
                }
                aria-label="الحساب والحفظ السحابي"
              >
                {authEmailVerified ? (
                  <UserCheck className="h-4 w-4" />
                ) : (
                  <UserIcon className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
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

              {/* Merged Search + Operational Problems & Solutions */}
              <SearchAndTroubleshootingBar
                sim={simState}
                onSelectEquipment={(eqId) => handleFocusAndInspect(eqId)}
                onOpenTroubleshooting={(problemId) => {
                  if (guidedCalibration) {
                    setPausedCalibration(guidedCalibration);
                    setGuidedCalibration(null);
                    engineRef.current?.setCalibrationAnchorId(null);
                  }
                  setTroubleshootingInitialId(problemId ?? null);
                  setShowTroubleshooting(true);
                  setShowFaultPicker(false);
                }}
              />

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

          {/* Outdoor Universal Active Fault Guidance Bar */}
          {!showFaultPicker && !showTroubleshooting && activeFaultGuides.length > 0 && (
            <div className="pointer-events-none fixed top-14 inset-x-0 z-20 flex justify-center px-3">
              <ActiveFaultGuideBar
                guides={activeFaultGuides}
                onNavigate={handleNavigateFaultGuide}
              />
            </div>
          )}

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
            !showPlcModal &&
            !showRuhrModal &&
            !showElecControlWindow &&
            tankPumpsWalkthroughStep === null &&
            ruhrWalkthroughStep !== 4 &&
            (selectedPipe || selectedEquipmentId || showElecDialog || showInstDialog) && (
              <div
                ref={mainOverlayRef}
                style={{ top: 0, left: 0 }}
                className="pointer-events-none fixed z-20"
              >
                {showElecDialog ? (
                  <ElectricalBuildingDialog
                    open={true}
                    onEnterBuilding={() => {
                      setShowElecDialog(false);
                      setSelectedEquipmentId(null);
                      engineRef.current?.clearMainAnchor();
                      engineRef.current?.enterElectricalRoom();
                    }}
                    onOpenControlWindow={() => {
                      setShowElecDialog(false);
                      setSelectedEquipmentId(null);
                      engineRef.current?.clearMainAnchor();
                      setShowElecControlWindow(true);
                    }}
                    onClose={() => {
                      setShowElecDialog(false);
                      engineRef.current?.clearMainAnchor();
                    }}
                  />
                ) : showInstDialog ? (
                  <InstrumentationDialog
                    open={true}
                    onEnterPlcRoom={() => {
                      setShowInstDialog(false);
                      setSelectedEquipmentId(null);
                      engineRef.current?.clearMainAnchor();
                      engineRef.current?.enterPlcRoom();
                    }}
                    onOpenPlcWindow={() => {
                      setShowInstDialog(false);
                      setSelectedEquipmentId(null);
                      engineRef.current?.clearMainAnchor();
                      setPlcActionWarning(null);
                      setShowPlcModal(true);
                    }}
                    onClose={() => {
                      setShowInstDialog(false);
                      engineRef.current?.clearMainAnchor();
                    }}
                  />
                ) : selectedPipe ? (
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
                      onEnterElectricalRoom={() => {
                        setSelectedEquipmentId(null);
                        engineRef.current?.enterElectricalRoom();
                      }}
                      onOpenControlWindow={() => {
                        setSelectedEquipmentId(null);
                        setShowElecControlWindow(true);
                      }}
                      onOpenRuhrModal={(tab = 'info') => {
                        setRuhrModalTab(tab);
                        setShowRuhrModal(true);
                      }}
                      onEnterPlcRoom={() => {
                        setSelectedEquipmentId(null);
                        engineRef.current?.enterPlcRoom();
                      }}
                      onOpenPlcWindow={() => {
                        setPlcActionWarning(null);
                        setShowPlcModal(true);
                      }}
                      onEnterPowerStation={() => {
                        setSelectedEquipmentId(null);
                        engineRef.current?.enterPowerStation();
                      }}
                    />
                  )
                )}
              </div>
            )}

          {/* Small Floating Guided Calibration Step Overlay */}
          {!showFaultPicker &&
            !showTroubleshooting &&
            !showPlcModal &&
            !showRuhrModal &&
            !showElecControlWindow &&
            tankPumpsWalkthroughStep === null &&
            ruhrWalkthroughStep === null &&
            guidedCalibration && (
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
            onFocusMusterPoint={() => {
              setActivePreset('muster_point');
              engineRef.current?.goToPreset('muster_point');
            }}
          />

          {/* Troubleshooting Guide Modal (9 Problems + أرني مكانها) */}
          {showTroubleshooting && (
            <TroubleshootingModal
              initialExpandedId={troubleshootingInitialId}
              onClose={() => {
                setShowTroubleshooting(false);
                setTroubleshootingInitialId(null);
              }}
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

          {/* On-Screen Directional 360 Camera Buttons Pad (48px mobile touch targets) */}
          {cameraMode === 'buttons' && (
            <div className="pointer-events-auto select-none touch-none absolute left-3 bottom-32 sm:bottom-28 z-20 rounded-2xl border border-stone-700/90 bg-stone-900/94 p-3 shadow-2xl">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold text-stone-300">
                  التحكم 360°
                </span>
                <button
                  type="button"
                  onClick={handleToggleCameraMode}
                  className="flex h-6 w-6 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-800 hover:text-stone-100 cursor-pointer"
                  aria-label="إخفاء أزرار التوجيه"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div />
                <button
                  type="button"
                  {...bindHoldButton('up')}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-stone-100 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="أعلى"
                >
                  <ArrowUp className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  {...bindHoldButton('zoomIn')}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-amber-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="تقريب"
                >
                  <ZoomIn className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  {...bindHoldButton('right')}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-stone-100 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="يمين"
                >
                  <ArrowRight className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  {...bindHoldButton('down')}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-stone-100 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="أسفل"
                >
                  <ArrowDown className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  {...bindHoldButton('left')}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-stone-100 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="يسار"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  {...bindHoldButton('panRight')}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800/80 text-xs font-bold text-sky-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  title="تحريك لليمين"
                  aria-label="تحريك لليمين"
                >
                  يمين
                </button>
                <button
                  type="button"
                  {...bindHoldButton('panForward')}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800/80 text-xs font-bold text-sky-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  title="تحريك للأمام"
                >
                  أمام
                </button>
                <button
                  type="button"
                  {...bindHoldButton('zoomOut')}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-amber-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="تبعيد"
                >
                  <ZoomOut className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  {...bindHoldButton('panLeft')}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800/80 text-xs font-bold text-sky-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  title="تحريك لليسار"
                >
                  يسار
                </button>
                <button
                  type="button"
                  {...bindHoldButton('panBack')}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800/80 text-xs font-bold text-sky-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  title="تحريك للخلف"
                >
                  خلف
                </button>
                <button
                  type="button"
                  onClick={handleResetCamera}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-stone-200 active:bg-amber-500 active:text-stone-950 cursor-pointer"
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
              className="pointer-events-auto mb-1 flex min-h-[34px] items-center gap-1.5 rounded-t-xl border border-b-0 border-stone-700/80 bg-stone-900/94 px-4 py-1 text-xs font-bold text-stone-200 hover:text-stone-50 cursor-pointer"
            >
              {dockOpen ? (
                <>
                  <ChevronDown className="h-4 w-4" />
                  <span>إخفاء شريط الكاميرا</span>
                </>
              ) : (
                <>
                  <ChevronUp className="h-4 w-4" />
                  <span>إظهار شريط الكاميرا</span>
                </>
              )}
            </button>

            {dockOpen && (
              <div className="pointer-events-auto w-full max-w-[960px] rounded-2xl border border-stone-700/85 bg-stone-900/94 p-2 shadow-2xl">
                <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto touch-pan-x py-0.5">
                  <button
                    type="button"
                    onClick={handleToggleCameraMode}
                    className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-stone-700 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {cameraMode === 'orbit' ? (
                      <>
                        <Hand className="h-4 w-4" />
                        <span>360° لمسي</span>
                      </>
                    ) : (
                      <>
                        <Gamepad2 className="h-4 w-4" />
                        <span>أزرار الشاشة</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleResetCamera}
                    className="flex min-h-[42px] items-center gap-1 rounded-xl border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-bold text-stone-200 hover:bg-stone-700 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>إعادة</span>
                  </button>

                  <div className="h-6 w-px bg-stone-700/80 shrink-0 mx-0.5" />

                  <Compass className="h-4 w-4 text-stone-400 shrink-0" />
                  {CAMERA_PRESETS.map((preset) => {
                    const active = activePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handlePresetClick(preset.id)}
                        className={`min-h-[42px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-amber-500 text-stone-950'
                            : 'bg-stone-800/90 text-stone-200 hover:bg-stone-700'
                        }`}
                      >
                        {preset.labelAr}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-1 text-center text-[11px] font-normal text-stone-400/55 select-none">
              تصميم وتنفيذ المهندس محمد الخفاجي
            </div>
          </div>
        </>
      )}

      {/* Synchronized Outdoor Switchgear & Ruhr Control Window */}
      <ElectricalControlWindow
        open={entered && showElecControlWindow}
        sim={simState}
        onOperateControl={(controlId) =>
          engineRef.current?.operateSwitchgear(controlId) ?? null
        }
        onSetRuhrMode={(mode) => engineRef.current?.setRuhrMode(mode)}
        onTriggerRoFault={() =>
          engineRef.current?.updateSimulation((prev) => triggerRoFault(prev))
        }
        onClearRoFault={() =>
          engineRef.current?.updateSimulation((prev) => clearRoFault(prev))
        }
        onEnterBuilding={() => {
          setShowElecControlWindow(false);
          engineRef.current?.enterElectricalRoom();
        }}
        onOpenRuhrModal={() => {
          setRuhrModalTab('info');
          setShowRuhrModal(true);
        }}
        onClose={() => setShowElecControlWindow(false)}
      />

      {/* Floating 3-Tab Ruhr Pump Info / Steps / Live CADe SIMU Schematic */}
      <RuhrPanelModal
        open={entered && showRuhrModal}
        initialTab={ruhrModalTab}
        sim={simState}
        onOperateControl={(controlId) =>
          engineRef.current?.operateSwitchgear(controlId) ?? null
        }
        onSetRuhrMode={(mode) => engineRef.current?.setRuhrMode(mode)}
        onSetFault={(key, active) =>
          engineRef.current?.updateSimulation((prev) =>
            setRuhrFaultFlag(prev, key, active),
          )
        }
        onSetEmkoTemp={(idx, tempC) =>
          engineRef.current?.updateSimulation((prev) =>
            setRuhrEmkoTempOverride(prev, idx, tempC),
          )
        }
        onStartPracticalWalkthrough={() => {
          closeAllForWalkthrough();
          setTankPumpsWalkthroughStep(null);
          setRuhrWalkthroughStep(0);
        }}
        onOpenControlWindow={() => setShowElecControlWindow(true)}
        onEnterElectricalRoom={() => engineRef.current?.enterElectricalRoom()}
        onClose={() => setShowRuhrModal(false)}
      />

      {/* MISSAN OIL COMPANY (MOC) PLC Process Diagram Modal */}
      <PlcProcessModal
        open={entered && showPlcModal}
        sim={simState}
        actionWarning={plcActionWarning}
        onAction={(action) => {
          const warn = engineRef.current?.operatePlc(action) ?? null;
          setPlcActionWarning(warn);
        }}
        onTogglePowerStation={() => {
          setPlcActionWarning(null);
          engineRef.current?.togglePowerStationBreaker();
        }}
        onUpdateSim={(updater) => engineRef.current?.updateSimulation(updater)}
        onLocateIn3D={(eqId) => {
          setShowPlcModal(false);
          if (insidePlcRoom) engineRef.current?.exitPlcRoom();
          if (insideElecRoom) engineRef.current?.exitElectricalRoom();
          window.setTimeout(() => {
            handleFocusAndInspect(eqId);
          }, insidePlcRoom || insideElecRoom ? 280 : 30);
        }}
        onStartWalkthrough={() => {
          setPlcActionWarning(null);
          closeAllForWalkthrough();
          setRuhrWalkthroughStep(null);
          setTankPumpsWalkthroughStep(0);
        }}
        onClose={() => {
          setPlcActionWarning(null);
          setShowPlcModal(false);
        }}
      />

      {/* Step-by-Step UPS / Battery Simulation Modal (opened by clicking UPS inside بناية الدقيقة) */}
      {entered && showUpsModal && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5"
          onClick={() => setShowUpsModal(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-[680px] flex-col overflow-hidden rounded-2xl border border-emerald-500/70 bg-stone-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-800 px-4 py-3">
              <div className="flex items-center gap-2">
                <BatteryCharging className="h-5 w-5 text-emerald-400 shrink-0" />
                <div>
                  <h2 className="text-sm font-extrabold text-stone-50">
                    محاكاة بطاريات و UPS منظومة PLC (خطوة بخطوة)
                  </h2>
                  <p className="text-[11px] text-stone-400">
                    غرفة PLC · بناية الدقيقة · حسب الملف المرفق
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUpsModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-700 bg-stone-900 text-stone-200 hover:bg-stone-800 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-4">
              <PlcUpsAndPowerPanel
                sim={simState}
                onUpdateSim={(updater) => engineRef.current?.updateSimulation(updater)}
                viewMode="ups_steps"
                showGuide={false}
                onEnterPowerStation={() => {
                  setShowUpsModal(false);
                  engineRef.current?.enterPowerStation();
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Power Station Feeder Panel Modal (opened by clicking feeder panel inside Power Station truss shed) */}
      {entered && showPowerPanelModal && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5"
          onClick={() => setShowPowerPanelModal(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-[620px] flex-col overflow-hidden rounded-2xl border border-amber-500/75 bg-stone-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-800 px-4 py-3">
              <div className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-amber-400 shrink-0" />
                <div>
                  <h2 className="text-sm font-extrabold text-stone-50">
                    بنل مغذيات جملون Power Station
                  </h2>
                  <p className="text-[11px] text-stone-400">
                    تشغيل بالترتيب: أولاً 160A ← ثانياً محطة القدرة ← ثالثاً 63A (220V الى PLC الدقيقة)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPowerPanelModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-700 bg-stone-900 text-stone-200 hover:bg-stone-800 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-4 space-y-3">
              <PlcUpsAndPowerPanel
                sim={simState}
                onUpdateSim={(updater) => engineRef.current?.updateSimulation(updater)}
                viewMode="power_panel"
                showGuide
              />
            </div>
          </div>
        </div>
      )}

      {/* Floating Field-Tracked Tank Pumps 6-Step Walkthrough Card */}
      {entered &&
        tankPumpsWalkthroughStep !== null &&
        ruhrWalkthroughStep === null && (
          <div
            ref={ruhrStepOverlayRef}
            style={{ top: 0, left: 0 }}
            className="pointer-events-none fixed z-[45]"
          >
            <TankPumpsWalkthroughCard
              step={tankPumpsWalkthroughStep}
              sim={simState}
              onExecuteStep={(idx) => {
                const eng = engineRef.current;
                if (!eng) return;
                setPlcActionWarning(null);
                if (idx === 0) {
                  if (!simState.powerStationBreakerClosed) eng.togglePowerStationBreaker();
                } else if (idx === 1) {
                  eng.operatePlc({ type: 'set_mode', mode: 'manual' });
                } else if (idx === 2) {
                  eng.operatePlc({ type: 'set_mov', id: 'mov_001', open: true });
                } else if (idx === 3) {
                  eng.operatePlc({ type: 'set_mov', id: 'mov_002', open: true });
                } else if (idx === 4) {
                  eng.operatePlc({ type: 'set_pump', id: 'p101a', run: true });
                } else if (idx === 5) {
                  eng.operatePlc({ type: 'set_mov', id: 'mov_006', open: true });
                  eng.operatePlc({ type: 'set_mov', id: 'mov_007', open: true });
                  window.setTimeout(() => {
                    engineRef.current?.operatePlc({ type: 'set_pump', id: 'p102a', run: true });
                  }, 650);
                }
                if (idx < TANK_PUMPS_WALKTHROUGH_STEPS.length - 1) {
                  window.setTimeout(() => {
                    setTankPumpsWalkthroughStep((cur) => (cur === idx ? idx + 1 : cur));
                  }, 450);
                }
              }}
              onPrev={() =>
                setTankPumpsWalkthroughStep((s) => (s !== null && s > 0 ? s - 1 : s))
              }
              onNext={() =>
                setTankPumpsWalkthroughStep((s) =>
                  s !== null && s < TANK_PUMPS_WALKTHROUGH_STEPS.length - 1 ? s + 1 : s,
                )
              }
              onClose={() => {
                setTankPumpsWalkthroughStep(null);
                engineRef.current?.setRuhrStepAnchor(null);
                engineRef.current?.highlightEquipment(null);
              }}
            />
          </div>
        )}

      {/* Cross-Boundary Small Floating Ruhr 6-Step Guided Walkthrough Box Beside Target Element */}
      {entered && ruhrWalkthroughStep !== null && (() => {
        const titles = [
          '1 · تجهيز البنل (ON بالروهر)',
          '2 · السلكتر الأخضر (24VDC)',
          '3 · كتم البزر (Silent)',
          '4 · تصفير الحماية (Reset)',
          '5 · تحويل صمام الغازيات ع الروهر',
          simState.switchgear.ruhr.modeSelector !== '2'
            ? '6 · تحويل للوضع 2 ثم I'
            : '6 · تشغيل المضخة (بوش I)',
        ];
        const hints = [
          'اضغط ON في قسم الروهر بالسويج گير (تأكد من إغلاق القاطع الرئيسي أولاً).',
          'أدر السلكتر سويج الأخضر لتشغيل دائرة السيطرة 24VDC.',
          'اضغط زر Silent الأخضر لإطفاء صوت البزر.',
          'اضغط زر Reset الأخضر لتجهيز الريليات وإضاءة Ready.',
          'اضغط الصمام الأصفر المزدوج وحوّله لمسار الروهر.',
          simState.switchgear.ruhr.modeSelector !== '2'
            ? 'أدر المفتاح الأسود إلى الوضع 2 (Remote) ثم اضغط زر I.'
            : 'اضغط البوش بوتن I الأخضر لإقلاع مضخة الروهر.',
        ];
        return (
          <div
            ref={ruhrStepOverlayRef}
            style={{ top: 0, left: 0 }}
            className="pointer-events-none fixed z-[45]"
          >
            <div
              dir="rtl"
              className="pointer-events-auto w-[min(258px,calc(100vw-24px))] rounded-2xl border-2 border-cyan-400/90 bg-stone-950/96 p-2.5 shadow-2xl space-y-1.5"
            >
              <div className="flex items-center justify-between gap-1.5 border-b border-stone-800 pb-1">
                <div className="flex items-center gap-1.5 text-cyan-300 text-[11px] font-extrabold">
                  <Play className="h-3.5 w-3.5 fill-current shrink-0" />
                  <span>خطوة {ruhrWalkthroughStep + 1} / 6</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRuhrWalkthroughStep(null);
                    engineRef.current?.setHighlightedSgControl(null);
                    engineRef.current?.setRuhrStepAnchor(null);
                  }}
                  className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-white cursor-pointer"
                  aria-label="إنهاء التشغيل العملي"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="text-xs font-extrabold text-stone-50 leading-snug">
                {titles[ruhrWalkthroughStep]}
              </div>
              <p className="text-[11px] text-stone-300 leading-snug">
                {hints[ruhrWalkthroughStep]}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                {ruhrWalkthroughStep === 4 ? (
                  <button
                    type="button"
                    onClick={() =>
                      engineRef.current?.updateSimulation((prev) =>
                        setManualValveOpening(prev, 'ruhr_gas_air_valve', 1.0),
                      )
                    }
                    className="min-h-[34px] flex items-center gap-1 rounded-xl bg-cyan-500 px-2.5 py-1 text-[11px] font-extrabold text-stone-950 hover:bg-cyan-400 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>تحويل ع الروهر</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-1">
                  {ruhrWalkthroughStep > 0 && (
                    <button
                      type="button"
                      onClick={() => setRuhrWalkthroughStep((s) => (s !== null && s > 0 ? s - 1 : s))}
                      className="min-h-[32px] rounded-lg border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] font-bold text-stone-200 hover:bg-stone-700 cursor-pointer"
                    >
                      السابق
                    </button>
                  )}
                  {ruhrWalkthroughStep < 5 && (
                    <button
                      type="button"
                      onClick={() => setRuhrWalkthroughStep((s) => (s !== null && s < 5 ? s + 1 : s))}
                      className="min-h-[32px] rounded-lg border border-amber-500/70 bg-stone-800 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-stone-700 cursor-pointer"
                    >
                      تخطي
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <AccountAuthModal
        open={showAccountModal}
        user={authUser}
        emailVerified={authEmailVerified}
        authReady={authReady}
        lastSavedAtMs={lastCloudSaveMs}
        hasCloudSave={hasCloudSave}
        busyAction={cloudBusy}
        onClose={() => setShowAccountModal(false)}
        onSaveCloud={handleSaveCloudSnapshot}
        onRestoreCloud={handleRestoreCloudSnapshot}
        onDeleteCloud={handleDeleteCloudSnapshot}
        onUserRefreshed={(u) => {
          setAuthUser(u);
          setAuthEmailVerified(Boolean(u?.emailVerified));
        }}
      />
    </div>
  );
}
