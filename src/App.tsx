/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookMarked,
  BookOpen,
  ClipboardList,
  FileText,
  Lightbulb,
  Wrench,
  BatteryCharging,
  Bell,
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
  Eye,
  EyeOff,
  Fingerprint,
  Gamepad2,
  Hand,
  Home,
  Info,
  LogIn,
  Monitor,
  Moon,
  MousePointerClick,
  Play,
  PointerOff,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sun,
  Trophy,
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
  type ChallengeDifficulty,
  type ChallengeStatsDoc,
  createEmptyChallengeStats,
  deleteStationSnapshotFromCloud,
  loadChallengeStatsFromCloud,
  loadStationSnapshotFromCloud,
  sanitizeChallengeStats,
  saveChallengeStatsToCloud,
  saveStationSnapshotToCloud,
} from './firebase';
import { AccountAuthModal } from './components/AccountAuthModal';
import {
  ChallengeModal,
  type ChallengeReportSummary,
  FaultHuntHudBar,
  type FaultHuntLogEntry,
  type QuizMistakeEntry,
} from './components/ChallengeModal';
import {
  type ChallengeMode,
  type ChallengeQuestion,
  DIFFICULTY_META,
  type FaultHuntScenarioDef,
  pickNextFaultScenario,
  pickQuizRound,
  QUIZ_ROUND_LENGTH,
} from './data/challengeBank';
import { initLiveUpdater, type OtaUpdateInfo } from './utils/otaUpdater';
import { initUpdateNotificationSystem } from './utils/updateNotifications';
import { type IncomingPushMessage } from './utils/oneSignalPush';
import { UpdateNoticeModal } from './components/UpdateNoticeModal';
import { ComponentsGuideModal } from './components/ComponentsGuideModal';
import {
  APK_DOWNLOAD_URL,
  APK_NOTICE_SEEN_STORAGE_KEY,
  APP_UPDATE_VERSION,
  OTA_MODAL_SEEN_STORAGE_KEY,
  UPDATE_NOTICE_STORAGE_KEY,
} from './data/updateNotes';
import { AttendanceAlarmModal } from './components/AttendanceAlarmModal';
import {
  type AttendanceSettings,
  computeAlarmPreview,
  hasAnyEnabledAlarm,
  isAttendanceWorkDay,
  loadAttendanceSettings,
  registerAttendanceAlarmListener,
  ringAttendanceAlarmForeground,
  stopAttendanceAlarmAudio,
  syncAttendanceNotifications,
} from './utils/attendanceAlarms';
import { TankPumpsWalkthroughCard } from './components/TankPumpsWalkthroughCard';
import { TANK_PUMPS_WALKTHROUGH_STEPS } from './data/tankPumpsWalkthroughSteps';
const CHALLENGE_LOCAL_STORAGE_KEY = 'noor_simu_challenge_stats_v1';
const APP_ICON_URL = './assets/aistudio/icon_05b049dc.jpg';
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
  buildSimulationSnapshot,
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
  isRoherPneumaticCvId,
  isSeparatorId,
  ManualValvePopup,
  PipePathPopup,
  RoherPneumaticValvePopup,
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
import {
  resolveAiHealthUrl,
  SearchAndTroubleshootingBar,
} from './components/SearchAndTroubleshootingBar';
import { InstrumentationDialog } from './components/InstrumentationDialog';
import { PlcProcessModal } from './components/PlcProcessModal';
import { PlcUpsAndPowerPanel } from './components/PlcUpsAndPowerPanel';
import { ActiveFaultGuideBar } from './components/ActiveFaultGuideBar';
import { FaultGuideEntry, getActiveFaultGuides } from './data/faultGuidance';
import { SharedStationModal, SharedStationTab } from './components/SharedStationModal';
import { ScadaTrendsPanel, ScadaTrendSample } from './components/ScadaTrendsPanel';
import { STATION_TOUR_STOPS, StationTourOverlay } from './components/StationTourOverlay';
import { ProcedureTrainingModal } from './components/ProcedureTrainingModal';
import { ProcedureId } from './data/proceduresData';
import {
  computeOperatorBadges,
  getEquipmentOfTheDay,
  loadCompletedProcedures,
  markProcedureCompleted,
} from './data/badgesAndTips';
import { resolveEquipmentSceneTargetId } from './data/stationEquipmentList';
import {
  CATEGORY_LABELS,
  checkIsOwnerAdmin,
  DailyStationBrief,
  fetchTodayStationBrief,
  SHIFT_LABELS,
  StationLogRecord,
  STATUS_LABELS,
  subscribeStationLogs,
  upsertLeaderboardEntry,
} from './services/sharedStationService';
import { FluidType } from './scene/types';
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
  const [showSymbolsGuide, setShowSymbolsGuide] = useState(false);
  const [symbolsGuideInitialId, setSymbolsGuideInitialId] = useState<string | null>(null);
  const [symbolsGuideInitialQuery, setSymbolsGuideInitialQuery] = useState('');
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
  const [upsModalTab, setUpsModalTab] = useState<'info' | 'control'>('info');
  const [showPowerPanelModal, setShowPowerPanelModal] = useState(false);
  const [plcActionWarning, setPlcActionWarning] = useState<string | null>(null);
  const [showElecControlWindow, setShowElecControlWindow] = useState(false);
  const [showRuhrModal, setShowRuhrModal] = useState(false);
  const [ruhrModalTab, setRuhrModalTab] = useState<RuhrModalTab>('info');
  const [ruhrWalkthroughStep, setRuhrWalkthroughStep] = useState<number | null>(null);
  const [tankPumpsWalkthroughStep, setTankPumpsWalkthroughStep] = useState<number | null>(null);
  const [tankPumpsWalkthroughPaused, setTankPumpsWalkthroughPaused] = useState(false);
  const liveBaseAtmosphereRef = useRef<LiveAtmosphereState>(buildClockFallbackAtmosphere());
  const [atmoPreset, setAtmoPreset] = useState<AtmospherePresetId>('auto');
  const [atmosphere, setAtmosphere] = useState<LiveAtmosphereState>(() =>
    buildClockFallbackAtmosphere(),
  );
  const [weatherMenuOpen, setWeatherMenuOpen] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [showSharedStation, setShowSharedStation] = useState(false);
  const [sharedStationTab, setSharedStationTab] = useState<SharedStationTab>('report');
  const [showTrendsPanel, setShowTrendsPanel] = useState(false);
  const [trendSamples, setTrendSamples] = useState<ScadaTrendSample[]>([]);
  const [showProcedureModal, setShowProcedureModal] = useState(false);
  const [completedProcedures, setCompletedProcedures] = useState<string[]>(() =>
    loadCompletedProcedures(),
  );
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStepIdx, setTourStepIdx] = useState(0);
  const [tourPlaying, setTourPlaying] = useState(true);
  const [highlightedFlow, setHighlightedFlow] = useState<FluidType | null>(null);
  const [dailyBrief, setDailyBrief] = useState<DailyStationBrief | null>(null);
  const [sharedLogs, setSharedLogs] = useState<StationLogRecord[]>([]);
  const [showReportPins, setShowReportPins] = useState(true);
  const [activePinTargetId, setActivePinTargetId] = useState<string | null>(null);
  const reportPinRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const equipmentOfDay = useMemo(() => getEquipmentOfTheDay(), []);
  const simStateRef = useRef(simState);
  simStateRef.current = simState;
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
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [readyOtaUpdate, setReadyOtaUpdate] = useState<OtaUpdateInfo | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authEmailVerified, setAuthEmailVerified] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [lastCloudSaveMs, setLastCloudSaveMs] = useState<number | null>(null);
  const [hasCloudSave, setHasCloudSave] = useState(false);
  const autoRestoredUidRef = useRef<string | null>(null);
  const cloudAutoReadyUidRef = useRef<string | null>(null);
  const lastAutoSavedSigRef = useRef<string>('');
  const latestCloudPayloadRef = useRef<{
    simState: SimulationState;
    cameraMode: CameraMode;
    atmoPreset: AtmospherePresetId;
    dockOpen: boolean;
    selectionEnabled: boolean;
    challengeStage: 'closed' | 'menu' | 'quiz' | 'fault_hunt' | 'report';
  } | null>(null);
  const [cloudBusy, setCloudBusy] = useState<'none' | 'save' | 'load' | 'delete'>('none');

  // Challenge Mode state (isolated from original simulation via snapshot)
  const [challengeStage, setChallengeStage] = useState<
    'closed' | 'menu' | 'quiz' | 'fault_hunt' | 'report'
  >('closed');
  const [challengeMode, setChallengeMode] = useState<ChallengeMode>('fault_hunt');
  const [challengeDifficulty, setChallengeDifficulty] =
    useState<ChallengeDifficulty>('beginner');
  const [challengeStats, setChallengeStats] = useState<ChallengeStatsDoc>(() => {
    try {
      const raw = window.localStorage.getItem(CHALLENGE_LOCAL_STORAGE_KEY);
      if (!raw) return createEmptyChallengeStats();
      return sanitizeChallengeStats(JSON.parse(raw));
    } catch {
      return createEmptyChallengeStats();
    }
  });
  const challengeSnapshotRef = useRef<Record<string, unknown> | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<ChallengeQuestion[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [quizTimeLeft, setQuizTimeLeft] = useState(DIFFICULTY_META.beginner.timeLimitSec);
  const [quizScore, setQuizScore] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizLastGain, setQuizLastGain] = useState(0);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizTimes, setQuizTimes] = useState<number[]>([]);
  const [quizMistakes, setQuizMistakes] = useState<QuizMistakeEntry[]>([]);
  const [faultScenario, setFaultScenario] = useState<FaultHuntScenarioDef | null>(null);
  const [faultRoundNum, setFaultRoundNum] = useState(1);
  const [faultElapsedSec, setFaultElapsedSec] = useState(0);
  const [faultScore, setFaultScore] = useState(0);
  const [faultStreak, setFaultStreak] = useState(0);
  const [faultBestStreak, setFaultBestStreak] = useState(0);
  const [faultHintShown, setFaultHintShown] = useState(false);
  const [faultResolvedGain, setFaultResolvedGain] = useState<number | null>(null);
  const [faultLogs, setFaultLogs] = useState<FaultHuntLogEntry[]>([]);
  const [challengeReport, setChallengeReport] = useState<ChallengeReportSummary | null>(null);
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [ringingAlarm, setRingingAlarm] = useState<{
    label: string;
    kind: 'start' | 'grace';
    timeStr: string;
    note: string;
  } | null>(null);
  const firedAlarmKeysRef = useRef<Set<string>>(new Set());
  const [attendanceSettings, setAttendanceSettings] = useState<AttendanceSettings>(() =>
    loadAttendanceSettings(),
  );
  const [attendanceToast, setAttendanceToast] = useState<{
    tone: 'ok' | 'warn';
    text: string;
  } | null>(null);
  const [showUpdateNotice, setShowUpdateNotice] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined' && window.location.search.includes('showUpdates=1')) {
        return true;
      }
      return window.localStorage.getItem(UPDATE_NOTICE_STORAGE_KEY) !== APP_UPDATE_VERSION;
    } catch {
      return false;
    }
  });

  const [incomingPushMessage, setIncomingPushMessage] = useState<IncomingPushMessage | null>(null);

  useEffect(() => {
    void initUpdateNotificationSystem(
      () => {
        setShowUpdateNotice(true);
      },
      (msg) => {
        setIncomingPushMessage(msg);
      },
    );
    void initLiveUpdater((info) => {
      setReadyOtaUpdate(info);
      try {
        const seenOta = window.localStorage.getItem(OTA_MODAL_SEEN_STORAGE_KEY);
        const seenApp = window.localStorage.getItem(UPDATE_NOTICE_STORAGE_KEY);
        if (seenOta !== info.version && seenApp !== info.version) {
          window.localStorage.setItem(OTA_MODAL_SEEN_STORAGE_KEY, info.version);
          setShowUpdateNotice(true);
        }
      } catch {
        // Keep subtle bottom banner only when storage is unavailable
      }
    });
    // Background server warm-up ping (/api/health?warmup=1) so first AI search is fast
    const warmupController = new AbortController();
    const warmupTimer = window.setTimeout(() => warmupController.abort(), 10000);
    const warmupUrl = `${resolveAiHealthUrl()}?warmup=1`;
    const warmupStart = performance.now();
    void fetch(warmupUrl, {
      method: 'GET',
      cache: 'no-store',
      signal: warmupController.signal,
    })
      .then(async (resp) => {
        const elapsedMs = Math.round(performance.now() - warmupStart);
        let data: { version?: string; ok?: boolean } = {};
        try {
          data = (await resp.json()) as { version?: string; ok?: boolean };
        } catch {
          data = {};
        }
        console.log('[Server Warmup]', {
          url: warmupUrl,
          status: resp.status,
          ok: resp.ok,
          serverVersion: data.version ?? null,
          appVersion: APP_UPDATE_VERSION,
          elapsedMs,
        });
      })
      .catch((err) => {
        const elapsedMs = Math.round(performance.now() - warmupStart);
        console.warn('[Server Warmup] failed', {
          url: warmupUrl,
          elapsedMs,
          error: err instanceof Error ? err.message : String(err ?? 'Unknown'),
        });
      })
      .finally(() => {
        window.clearTimeout(warmupTimer);
      });
    const savedAlarms = loadAttendanceSettings();
    if (hasAnyEnabledAlarm(savedAlarms)) {
      void syncAttendanceNotifications(savedAlarms, { requestPermission: false });
    }
    let cleanupAlarmListener: (() => void) | null = null;
    void registerAttendanceAlarmListener((evt) => {
      const latest = loadAttendanceSettings();
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const dedupeKey = `native-${now.toDateString()}-${evt.slotId ?? 0}-${evt.kind ?? 'start'}-${timeStr}`;
      if (firedAlarmKeysRef.current.has(dedupeKey)) return;
      firedAlarmKeysRef.current.add(dedupeKey);
      console.log('[AttendanceAlarm] Fired (NATIVE localNotificationReceived)', {
        evt,
        timeStr,
        toneId: latest.toneId,
      });
      ringAttendanceAlarmForeground(latest.toneId);
      setRingingAlarm({
        label: evt.title || 'منبه البصمة',
        kind: evt.kind === 'grace' ? 'grace' : 'start',
        timeStr,
        note: evt.body || 'حان وقت تسجيل البصمة الآن!',
      });
    }).then((fn) => {
      cleanupAlarmListener = fn;
    });
    const onVisibilitySync = () => {
      if (document.visibilityState !== 'visible') return;
      const latest = loadAttendanceSettings();
      if (hasAnyEnabledAlarm(latest)) {
        void syncAttendanceNotifications(latest, { requestPermission: false, onlyIfLowPending: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibilitySync);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilitySync);
      cleanupAlarmListener?.();
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setRenderPaused(
      searchModalOpen ||
        showTroubleshooting ||
        showSymbolsGuide ||
        showPlcModal ||
        showUpsModal ||
        showPowerPanelModal ||
        showRuhrModal ||
        showAttendanceModal ||
        showSharedStation ||
        showProcedureModal ||
        showAccountModal ||
        challengeStage === 'menu' ||
        challengeStage === 'quiz' ||
        challengeStage === 'report' ||
        showUpdateNotice ||
        Boolean(incomingPushMessage) ||
        Boolean(ringingAlarm),
    );
  }, [
    searchModalOpen,
    showTroubleshooting,
    showSymbolsGuide,
    showPlcModal,
    showUpsModal,
    showPowerPanelModal,
    showRuhrModal,
    showAttendanceModal,
    showSharedStation,
    showProcedureModal,
    showAccountModal,
    challengeStage,
    showUpdateNotice,
    incomingPushMessage,
    ringingAlarm,
  ]);

  // Foreground in-app alarm watcher so alarms ALWAYS ring aloud if the app is open when due
  useEffect(() => {
    if (!hasAnyEnabledAlarm(attendanceSettings)) return undefined;
    const checkNow = () => {
      const now = new Date();
      const curMin = now.getHours() * 60 + now.getMinutes();
      const dayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const isTodayWork = isAttendanceWorkDay(now, attendanceSettings);
      const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12, 0, 0, 0);
      const isYesterdayWork = isAttendanceWorkDay(yesterday, attendanceSettings);

      for (const slot of attendanceSettings.alarms) {
        if (!slot.enabled) continue;
        const preview = computeAlarmPreview(slot);
        if (!preview.valid) continue;

        if (isTodayWork) {
          const startKey = `${dayKey}-${slot.id}-start-${preview.startStr}`;
          if (preview.startMinutes === curMin && !firedAlarmKeysRef.current.has(startKey)) {
            firedAlarmKeysRef.current.add(startKey);
            console.log('[AttendanceAlarm] Fired (FOREGROUND start)', {
              slot: slot.label,
              timeStr: preview.startStr,
              localNow: now.toString(),
              toneId: attendanceSettings.toneId,
            });
            ringAttendanceAlarmForeground(attendanceSettings.toneId);
            setRingingAlarm({
              label: slot.label,
              kind: 'start',
              timeStr: preview.startStr,
              note:
                preview.graceMinutes > 0
                  ? `مدة السماحية ${preview.graceMinutes} دقيقة وتنتهي الساعة ${preview.endStr}`
                  : 'حان وقت تسجيل البصمة الآن!',
            });
            return;
          }
        }

        if (preview.hasReminder && preview.reminderStr) {
          const reminderDueToday = preview.wrapsRemNextDay ? isYesterdayWork : isTodayWork;
          if (reminderDueToday) {
            const remMin = preview.reminderMinutesTotal % 1440;
            const remKey = `${dayKey}-${slot.id}-grace-${preview.reminderStr}`;
            if (remMin === curMin && !firedAlarmKeysRef.current.has(remKey)) {
              firedAlarmKeysRef.current.add(remKey);
              console.log('[AttendanceAlarm] Fired (FOREGROUND grace reminder)', {
                slot: slot.label,
                timeStr: preview.reminderStr,
                wrapsRemNextDay: preview.wrapsRemNextDay,
                localNow: now.toString(),
                toneId: attendanceSettings.toneId,
              });
              ringAttendanceAlarmForeground(attendanceSettings.toneId);
              setRingingAlarm({
                label: slot.label,
                kind: 'grace',
                timeStr: preview.reminderStr,
                note: `تبقى ${preview.remindBeforeEndMinutes} دقيقة فقط قبل انتهاء مهلة البصمة الساعة ${preview.endStr}!`,
              });
              return;
            }
          }
        }
      }
    };

    checkNow();
    const timer = window.setInterval(checkNow, 10000);
    return () => window.clearInterval(timer);
  }, [attendanceSettings]);

  useEffect(() => {
    if (!attendanceToast) return;
    const t = window.setTimeout(() => setAttendanceToast(null), 3800);
    return () => window.clearTimeout(t);
  }, [attendanceToast]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setAvatarLoadError(false);
      setAuthUser(u);
      setAuthEmailVerified(Boolean(u?.emailVerified));
      setAuthReady(true);
      if (!u || !u.emailVerified) {
        setHasCloudSave(false);
        setLastCloudSaveMs(null);
        autoRestoredUidRef.current = null;
        cloudAutoReadyUidRef.current = null;
        lastAutoSavedSigRef.current = '';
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
          if (autoRestoredUidRef.current !== authUid) {
            autoRestoredUidRef.current = authUid;
            const restored = applySimulationSnapshot(snap.stateData);
            engineRef.current?.replaceSimulationState(restored, false);
            setCameraMode(snap.cameraMode);
            engineRef.current?.setCameraMode(snap.cameraMode);
            setAtmoPreset(snap.atmoPreset);
            setDockOpen(snap.dockOpen);
            setSelectionEnabled(snap.selectionEnabled);
            engineRef.current?.setSelectionEnabled(snap.selectionEnabled);
          }
        } else {
          setHasCloudSave(false);
          setLastCloudSaveMs(null);
          autoRestoredUidRef.current = authUid;
        }
        cloudAutoReadyUidRef.current = authUid;
      })
      .catch(() => {
        // Leave UI usable offline; retry auto-save safely after user interacts
        if (!cancelled) cloudAutoReadyUidRef.current = authUid;
      });
    void loadChallengeStatsFromCloud(authUser)
      .then((cloud) => {
        if (cancelled || !cloud) return;
        setChallengeStats((local) => {
          const mergeQuiz = (d: ChallengeDifficulty) => ({
            bestScore: Math.max(local.bestQuiz[d].bestScore, cloud.bestQuiz[d].bestScore),
            bestCorrect: Math.max(local.bestQuiz[d].bestCorrect, cloud.bestQuiz[d].bestCorrect),
            fastestSec:
              local.bestQuiz[d].fastestSec > 0 && cloud.bestQuiz[d].fastestSec > 0
                ? Math.min(local.bestQuiz[d].fastestSec, cloud.bestQuiz[d].fastestSec)
                : Math.max(local.bestQuiz[d].fastestSec, cloud.bestQuiz[d].fastestSec),
          });
          const mergeFault = (d: ChallengeDifficulty) => ({
            bestScore: Math.max(local.bestFaultHunt[d].bestScore, cloud.bestFaultHunt[d].bestScore),
            bestStreak: Math.max(local.bestFaultHunt[d].bestStreak, cloud.bestFaultHunt[d].bestStreak),
            bestResolved: Math.max(local.bestFaultHunt[d].bestResolved, cloud.bestFaultHunt[d].bestResolved),
          });
          const merged: ChallengeStatsDoc = {
            bestQuiz: {
              beginner: mergeQuiz('beginner'),
              intermediate: mergeQuiz('intermediate'),
              expert: mergeQuiz('expert'),
            },
            bestFaultHunt: {
              beginner: mergeFault('beginner'),
              intermediate: mergeFault('intermediate'),
              expert: mergeFault('expert'),
            },
            totalRounds: Math.max(local.totalRounds, cloud.totalRounds),
            updatedAtMs: cloud.updatedAtMs ?? local.updatedAtMs,
          };
          try {
            window.localStorage.setItem(CHALLENGE_LOCAL_STORAGE_KEY, JSON.stringify(merged));
          } catch {
            // ignore storage quota errors
          }
          return merged;
        });
      })
      .catch(() => {
        // Offline / rules handled inside firebase.ts
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, authUid, authEmailVerified, authUser]);

  // Keep latest simulation & UI snapshot available for quiet automatic cloud backup
  useEffect(() => {
    latestCloudPayloadRef.current = {
      simState,
      cameraMode,
      atmoPreset,
      dockOpen,
      selectionEnabled,
      challengeStage,
    };
  }, [simState, cameraMode, atmoPreset, dockOpen, selectionEnabled, challengeStage]);

  // Automatic cloud save (silent, change-detected, zero frame-loop writes)
  useEffect(() => {
    if (!authReady || !authUser || !authUid || !authEmailVerified) return;

    const buildControlSig = (p: NonNullable<typeof latestCloudPayloadRef.current>) => {
      try {
        return JSON.stringify({
          cam: p.cameraMode,
          atmo: p.atmoPreset,
          dock: p.dockOpen,
          sel: p.selectionEnabled,
          ta: p.simState.testActive,
          mt: p.simState.manifoldToTestOpen,
          ms: p.simState.manifoldToSep1Open,
          mv: p.simState.manualValves,
          ia: p.simState.instrumentAirOk,
          ah: p.simState.airHeaderValveOpen,
          pw: p.simState.powerOk,
          ac: p.simState.activeElecComp,
          dr: p.simState.dieselRunning,
          gr: p.simState.generatorsRunning,
          hf: p.simState.highFlareLit,
          lf: p.simState.lowFlareLit,
          pr: p.simState.pumpsRunning,
          pb: p.simState.powerStationBreakerClosed,
          ups: p.simState.plcUps,
          sw: p.simState.switchgear,
          sp: p.simState.speed,
        });
      } catch {
        return '';
      }
    };

    const runAutoSave = () => {
      if (cloudAutoReadyUidRef.current !== authUid) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const payload = latestCloudPayloadRef.current;
      if (!payload || payload.challengeStage !== 'closed') return;
      const sig = buildControlSig(payload);
      if (!sig || sig === lastAutoSavedSigRef.current) return;
      lastAutoSavedSigRef.current = sig;
      void saveStationSnapshotToCloud(authUser, payload.simState, {
        cameraMode: payload.cameraMode,
        atmoPreset: payload.atmoPreset,
        dockOpen: payload.dockOpen,
        selectionEnabled: payload.selectionEnabled,
        label: 'الحفظ التلقائي للمحطة',
      })
        .then((res) => {
          setHasCloudSave(true);
          setLastCloudSaveMs(res.updatedAtMs);
        })
        .catch(() => {
          // Allow retry on next cycle when online
          lastAutoSavedSigRef.current = '';
        });
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') runAutoSave();
    }, 30000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') runAutoSave();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [authReady, authUid, authEmailVerified, authUser]);

  // Quiz countdown timer
  useEffect(() => {
    if (challengeStage !== 'quiz' || quizSelected !== null) return;
    if (quizTimeLeft <= 0) {
      const q = quizQuestions[quizIndex];
      if (!q) return;
      setQuizSelected(-1);
      setQuizStreak(0);
      setQuizLastGain(0);
      setQuizTimes((prev) => [...prev, DIFFICULTY_META[challengeDifficulty].timeLimitSec]);
      setQuizMistakes((prev) => [
        ...prev,
        {
          questionAr: q.questionAr,
          chosenAr: 'انتهى الوقت دون إجابة',
          correctAr: q.optionsAr[q.correctIndex],
          explanationAr: q.explanationAr,
        },
      ]);
      return;
    }
    const t = window.setTimeout(() => setQuizTimeLeft((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [challengeStage, quizSelected, quizTimeLeft, quizQuestions, quizIndex, challengeDifficulty]);

  // Fault Hunt live timer
  useEffect(() => {
    if (challengeStage !== 'fault_hunt' || faultResolvedGain !== null) return;
    const t = window.setInterval(() => setFaultElapsedSec((v) => v + 1), 1000);
    return () => window.clearInterval(t);
  }, [challengeStage, faultResolvedGain]);

  // Fault Hunt live resolution watcher
  useEffect(() => {
    if (challengeStage !== 'fault_hunt' || !faultScenario || faultResolvedGain !== null) return;
    if (!faultScenario.isResolved(simState)) return;
    const meta = DIFFICULTY_META[challengeDifficulty];
    const speedBonus = Math.max(0, 120 - faultElapsedSec * 2);
    const hintPenalty = faultHintShown ? meta.hintPenalty : 0;
    const gained = Math.max(
      40,
      Math.round((150 + speedBonus - hintPenalty) * meta.scoreMultiplier),
    );
    setFaultResolvedGain(gained);
    setFaultScore((s) => s + gained);
    setFaultStreak((st) => {
      const next = st + 1;
      setFaultBestStreak((b) => Math.max(b, next));
      return next;
    });
    setFaultLogs((prev) => [
      ...prev,
      {
        titleAr: faultScenario.titleAr,
        resolved: true,
        usedHint: faultHintShown,
        timeSec: faultElapsedSec,
        points: gained,
        causeAr: faultScenario.causeAr,
        fixSummaryAr: faultScenario.fixSummaryAr,
      },
    ]);
  }, [
    simState,
    challengeStage,
    faultScenario,
    faultResolvedGain,
    challengeDifficulty,
    faultElapsedSec,
    faultHintShown,
  ]);

  const refreshDailyBrief = () => {
    if (!authUser || !authEmailVerified) {
      setDailyBrief(null);
      return;
    }
    void fetchTodayStationBrief(authUser).then((brief) => setDailyBrief(brief));
  };

  useEffect(() => {
    if (!authUser || !authEmailVerified) {
      setDailyBrief(null);
      setSharedLogs([]);
      setActivePinTargetId(null);
      return;
    }
    let active = true;
    void fetchTodayStationBrief(authUser).then((brief) => {
      if (active) setDailyBrief(brief);
    });
    const unsubLogs = subscribeStationLogs(
      (items) => setSharedLogs(items),
      () => {
        // Keep simulator clean if offline; errors surface inside SharedStationModal
      },
    );
    return () => {
      active = false;
      unsubLogs();
    };
  }, [authUser, authEmailVerified]);

  const activePinsByTarget = useMemo(() => {
    const map = new Map<
      string,
      {
        targetId: string;
        kind: 'fault' | 'out_of_service' | 'change';
        label: string;
        items: StationLogRecord[];
      }
    >();
    for (const log of sharedLogs) {
      if (log.status === 'resolved' || log.category === 'resolved') continue;
      if (!log.equipmentId) continue;
      const targetId = resolveEquipmentSceneTargetId(log.equipmentId);
      if (!targetId) continue;
      const isOos = log.status === 'out_of_service' || log.category === 'out_of_service';
      const kind: 'fault' | 'out_of_service' | 'change' = isOos
        ? 'out_of_service'
        : log.category === 'fault'
          ? 'fault'
          : 'change';
      const existing = map.get(targetId);
      if (existing) {
        existing.items.push(log);
        if (kind === 'fault' || (kind === 'out_of_service' && existing.kind === 'change')) {
          existing.kind = kind;
        }
      } else {
        map.set(targetId, {
          targetId,
          kind,
          label: log.equipmentName || targetId,
          items: [log],
        });
      }
    }
    return Array.from(map.values());
  }, [sharedLogs]);

  const activePinGroup = useMemo(
    () =>
      activePinTargetId
        ? activePinsByTarget.find((p) => p.targetId === activePinTargetId) ?? null
        : null,
    [activePinTargetId, activePinsByTarget],
  );

  useEffect(() => {
    if (activePinTargetId && !activePinGroup) {
      setActivePinTargetId(null);
    }
  }, [activePinTargetId, activePinGroup]);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    if (!entered || !showReportPins || activePinsByTarget.length === 0) {
      eng.setReportPinElements([]);
      return;
    }
    const entries = activePinsByTarget.map((pin) => ({
      targetId: pin.targetId,
      el: reportPinRefs.current.get(pin.targetId) ?? null,
    }));
    eng.setReportPinElements(entries);
  }, [
    entered,
    showReportPins,
    activePinsByTarget,
    insideElecRoom,
    insidePlcRoom,
    insidePowerStation,
  ]);

  useEffect(() => {
    const activeFluid = highlightedFlow ?? selectedPipe?.fluidType ?? null;
    engineRef.current?.setHighlightedFlow(activeFluid);
  }, [highlightedFlow, selectedPipe]);

  useEffect(() => {
    if (!entered || !showTrendsPanel) return;
    const sampleNow = () => {
      const s = simStateRef.current;
      setTrendSamples((prev) => [
        ...prev.slice(-59),
        {
          t: Date.now(),
          s1Level: s.separators.sep_1.level,
          s2Level: s.separators.sep_2.level,
          s3Level: s.separators.sep_3.level,
          s1Pressure: s.separators.sep_1.pressure,
          exportRate: s.exportRateM3h,
          airBar: s.airTankBar,
        },
      ]);
    };
    sampleNow();
    const id = window.setInterval(sampleNow, 1000);
    return () => window.clearInterval(id);
  }, [entered, showTrendsPanel]);

  const handleTourChangeStep = (nextIdx: number) => {
    const clamped = ((nextIdx % STATION_TOUR_STOPS.length) + STATION_TOUR_STOPS.length) % STATION_TOUR_STOPS.length;
    setTourStepIdx(clamped);
    const stop = STATION_TOUR_STOPS[clamped];
    if (stop) {
      setActivePreset(stop.presetId);
      engineRef.current?.goToPreset(stop.presetId);
    }
  };

  const handleOpenSharedStation = (tab: SharedStationTab = 'report') => {
    setToolsMenuOpen(false);
    setSharedStationTab(tab);
    setShowSharedStation(true);
  };

  const handleCompleteProcedure = (procId: ProcedureId) => {
    const next = markProcedureCompleted(procId);
    setCompletedProcedures(next);
    if (authUser && authEmailVerified) {
      const badgesCount = computeOperatorBadges({
        challengeStats,
        completedProcedures: next,
        reportsCount: 0,
        lessonsCount: 0,
      }).filter((b) => b.earned).length;
      void upsertLeaderboardEntry(authUser, { badgesCount });
    }
  };

  const handleJumpToEquipmentFromCard = (equipmentId: string) => {
    const targetId = resolveEquipmentSceneTargetId(equipmentId) || equipmentId;
    const hasPin = activePinsByTarget.some((p) => p.targetId === targetId);
    if (hasPin) {
      setShowReportPins(true);
      setActivePinTargetId(targetId);
    }
    if (!entered) {
      handleEnterStation();
      window.setTimeout(() => {
        handleFocusAndInspect(targetId);
      }, 280);
    } else {
      handleFocusAndInspect(targetId);
    }
  };

  const persistChallengeStats = (nextStats: ChallengeStatsDoc): boolean => {
    setChallengeStats(nextStats);
    try {
      window.localStorage.setItem(CHALLENGE_LOCAL_STORAGE_KEY, JSON.stringify(nextStats));
    } catch {
      // ignore storage errors
    }
    if (authUser && authEmailVerified) {
      void saveChallengeStatsToCloud(authUser, nextStats).catch(() => {
        // Error logged by handleFirestoreError; local copy remains intact
      });
      const bestScore = Math.max(
        nextStats.bestQuiz.beginner.bestScore,
        nextStats.bestQuiz.intermediate.bestScore,
        nextStats.bestQuiz.expert.bestScore,
        nextStats.bestFaultHunt.beginner.bestScore,
        nextStats.bestFaultHunt.intermediate.bestScore,
        nextStats.bestFaultHunt.expert.bestScore,
      );
      const badgesCount = computeOperatorBadges({
        challengeStats: nextStats,
        completedProcedures,
        reportsCount: 0,
        lessonsCount: 0,
      }).filter((b) => b.earned).length;
      void upsertLeaderboardEntry(authUser, {
        challengeBestScore: bestScore,
        totalRounds: nextStats.totalRounds,
        badgesCount,
      });
      return true;
    }
    return false;
  };

  const backupSimulationForChallenge = () => {
    if (challengeSnapshotRef.current) return;
    const eng = engineRef.current;
    if (!eng) return;
    challengeSnapshotRef.current = buildSimulationSnapshot(eng.getSimulationState());
    eng.setAutosavePaused(true);
  };

  const restoreSimulationFromChallenge = () => {
    const eng = engineRef.current;
    const snap = challengeSnapshotRef.current;
    if (eng && snap) {
      eng.replaceSimulationState(applySimulationSnapshot(snap), false);
    }
    challengeSnapshotRef.current = null;
    eng?.setAutosavePaused(false);
  };

  const handleOpenChallengeMenu = () => {
    setShowFaultPicker(false);
    setShowTroubleshooting(false);
    setWeatherMenuOpen(false);
    setShowPlcModal(false);
    setShowUpsModal(false);
    setShowPowerPanelModal(false);
    if (guidedCalibration) {
      setPausedCalibration(guidedCalibration);
      setGuidedCalibration(null);
      engineRef.current?.setCalibrationAnchorId(null);
    }
    setChallengeReport(null);
    setChallengeStage('menu');
  };

  const handleCloseChallengeAndRestore = () => {
    restoreSimulationFromChallenge();
    setFaultScenario(null);
    setFaultResolvedGain(null);
    setChallengeReport(null);
    setChallengeStage('closed');
  };

  const launchNextFaultRound = (roundNo: number, lastId: FaultHuntScenarioDef['id'] | null) => {
    const eng = engineRef.current;
    if (!eng) return;
    const nextScenario = pickNextFaultScenario(challengeDifficulty, lastId);
    const nextSim = nextScenario.inject(eng.getSimulationState());
    setFaultScenario(nextScenario);
    setFaultRoundNum(roundNo);
    setFaultElapsedSec(0);
    setFaultHintShown(false);
    setFaultResolvedGain(null);
    setShowPlcModal(false);
    setShowFaultPicker(false);
    eng.replaceSimulationState(nextSim, false);
    setChallengeStage('fault_hunt');
  };

  const handleStartChallenge = () => {
    backupSimulationForChallenge();
    setChallengeReport(null);
    if (challengeMode === 'quiz') {
      const qs = pickQuizRound(challengeDifficulty, QUIZ_ROUND_LENGTH);
      setQuizQuestions(qs);
      setQuizIndex(0);
      setQuizSelected(null);
      setQuizTimeLeft(DIFFICULTY_META[challengeDifficulty].timeLimitSec);
      setQuizScore(0);
      setQuizStreak(0);
      setQuizLastGain(0);
      setQuizCorrectCount(0);
      setQuizTimes([]);
      setQuizMistakes([]);
      setChallengeStage('quiz');
    } else {
      setFaultScore(0);
      setFaultStreak(0);
      setFaultBestStreak(0);
      setFaultLogs([]);
      launchNextFaultRound(1, null);
    }
  };

  const handleAnswerQuiz = (optionIdx: number) => {
    if (quizSelected !== null) return;
    const q = quizQuestions[quizIndex];
    if (!q) return;
    const meta = DIFFICULTY_META[challengeDifficulty];
    const spent = Math.max(1, meta.timeLimitSec - quizTimeLeft);
    setQuizTimes((prev) => [...prev, spent]);
    setQuizSelected(optionIdx);
    if (optionIdx === q.correctIndex) {
      const speedBonus = Math.round((quizTimeLeft / Math.max(1, meta.timeLimitSec)) * 60);
      const streakBonus = quizStreak >= 1 ? Math.min(40, quizStreak * 10) : 0;
      const gain = Math.round((100 + speedBonus + streakBonus) * meta.scoreMultiplier);
      setQuizScore((s) => s + gain);
      setQuizStreak((st) => st + 1);
      setQuizCorrectCount((c) => c + 1);
      setQuizLastGain(gain);
    } else {
      setQuizStreak(0);
      setQuizLastGain(0);
      setQuizMistakes((prev) => [
        ...prev,
        {
          questionAr: q.questionAr,
          chosenAr: q.optionsAr[optionIdx] ?? '—',
          correctAr: q.optionsAr[q.correctIndex],
          explanationAr: q.explanationAr,
        },
      ]);
    }
  };

  const handleNextQuiz = () => {
    if (quizIndex + 1 < quizQuestions.length) {
      setQuizIndex((i) => i + 1);
      setQuizSelected(null);
      setQuizTimeLeft(DIFFICULTY_META[challengeDifficulty].timeLimitSec);
      setQuizLastGain(0);
      return;
    }
    // End of 10-question round -> compute report & persist best score
    const totalSec = Math.round(quizTimes.reduce((acc, v) => acc + v, 0));
    const avgSec = Math.round(totalSec / Math.max(1, quizTimes.length));
    const prevBest = challengeStats.bestQuiz[challengeDifficulty].bestScore;
    const isNewBest = quizScore > prevBest;
    const nextStats: ChallengeStatsDoc = {
      ...challengeStats,
      totalRounds: Math.min(100000, challengeStats.totalRounds + 1),
      bestQuiz: {
        ...challengeStats.bestQuiz,
        [challengeDifficulty]: {
          bestScore: Math.max(prevBest, quizScore),
          bestCorrect: Math.max(
            challengeStats.bestQuiz[challengeDifficulty].bestCorrect,
            quizCorrectCount,
          ),
          fastestSec:
            challengeStats.bestQuiz[challengeDifficulty].fastestSec > 0
              ? Math.min(challengeStats.bestQuiz[challengeDifficulty].fastestSec, totalSec)
              : totalSec,
        },
      },
    };
    const savedToCloud = persistChallengeStats(nextStats);
    setChallengeReport({
      mode: 'quiz',
      difficulty: challengeDifficulty,
      score: quizScore,
      previousBest: prevBest,
      isNewBest,
      correctOrResolved: quizCorrectCount,
      totalAttempted: quizQuestions.length,
      avgTimeSec: avgSec,
      quizMistakes,
      faultLogs: [],
      savedToCloud,
    });
    setChallengeStage('report');
  };

  const handleEndFaultHunt = () => {
    const finalLogs = [...faultLogs];
    if (faultScenario && faultResolvedGain === null) {
      finalLogs.push({
        titleAr: faultScenario.titleAr,
        resolved: false,
        usedHint: faultHintShown,
        timeSec: faultElapsedSec,
        points: 0,
        causeAr: faultScenario.causeAr,
        fixSummaryAr: faultScenario.fixSummaryAr,
      });
    }
    const resolvedLogs = finalLogs.filter((l) => l.resolved);
    const avgSec =
      resolvedLogs.length > 0
        ? Math.round(resolvedLogs.reduce((a, l) => a + l.timeSec, 0) / resolvedLogs.length)
        : 0;
    const prevBest = challengeStats.bestFaultHunt[challengeDifficulty].bestScore;
    const isNewBest = faultScore > prevBest;
    const nextStats: ChallengeStatsDoc = {
      ...challengeStats,
      totalRounds: Math.min(100000, challengeStats.totalRounds + 1),
      bestFaultHunt: {
        ...challengeStats.bestFaultHunt,
        [challengeDifficulty]: {
          bestScore: Math.max(prevBest, faultScore),
          bestStreak: Math.max(
            challengeStats.bestFaultHunt[challengeDifficulty].bestStreak,
            faultBestStreak,
          ),
          bestResolved: Math.max(
            challengeStats.bestFaultHunt[challengeDifficulty].bestResolved,
            resolvedLogs.length,
          ),
        },
      },
    };
    const savedToCloud = persistChallengeStats(nextStats);
    setChallengeReport({
      mode: 'fault_hunt',
      difficulty: challengeDifficulty,
      score: faultScore,
      previousBest: prevBest,
      isNewBest,
      correctOrResolved: resolvedLogs.length,
      totalAttempted: finalLogs.length,
      avgTimeSec: avgSec,
      streakBest: faultBestStreak,
      quizMistakes: [],
      faultLogs: finalLogs,
      savedToCloud,
    });
    setFaultScenario(null);
    setFaultResolvedGain(null);
    setChallengeStage('report');
  };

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
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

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
  }, [atmosphere]);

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
    showSymbolsGuide,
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
    setShowSymbolsGuide(false);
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
      setTankPumpsWalkthroughPaused(false);
      if (ruhrWalkthroughStep === null) {
        engine.setRuhrStepAnchor(null);
        engine.highlightEquipment(null);
      }
      return;
    }
    // When paused, leave camera and controls completely free so operator can run custom commands
    if (tankPumpsWalkthroughPaused) {
      engine.setRuhrStepAnchor(null);
      return;
    }

    const spec = TANK_PUMPS_WALKTHROUGH_STEPS[tankPumpsWalkthroughStep];
    if (!spec) return;

    // Step 0 (Power Station): enter inside the truss shed itself to operate the feeder panel
    if (spec.target3dId === 'power_station') {
      if (insideElecRoom) engine.exitElectricalRoom();
      if (insidePlcRoom) engine.exitPlcRoom();
      engine.setRuhrStepAnchor(null);
      if (!insidePowerStation) {
        engine.enterPowerStation();
      }
      return;
    }

    const wasIndoor = insideElecRoom || insidePlcRoom || insidePowerStation;
    if (insideElecRoom) engine.exitElectricalRoom();
    if (insidePlcRoom) engine.exitPlcRoom();
    if (insidePowerStation) engine.exitPowerStation();

    const focusStep = () => {
      const eng = engineRef.current;
      if (!eng) return;
      const isBuilding = spec.target3dId === 'inst_building';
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
  }, [
    tankPumpsWalkthroughStep,
    tankPumpsWalkthroughPaused,
    insideElecRoom,
    insidePlcRoom,
    insidePowerStation,
    ruhrWalkthroughStep,
  ]);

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

      {/* Discreet Banner When a Background OTA Station Update Has Downloaded */}
      {readyOtaUpdate && (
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
      {!entered && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-gradient-to-b from-stone-950/35 via-stone-950/10 to-stone-950/65 p-4 sm:p-6">
          <div className="pointer-events-auto relative z-10 w-full max-w-md rounded-2xl border border-stone-700/80 bg-stone-950/92 p-6 sm:p-7 text-center shadow-2xl space-y-5">
            {/* Circular Account Avatar Button Only (tap to open all account & cloud options) */}
            <button
              type="button"
              onClick={() => setShowAccountModal(true)}
              aria-label={authUser ? 'إدارة الحساب والحفظ السحابي' : 'تسجيل الدخول والحساب'}
              title={authUser ? authUser.displayName || authUser.email || 'الحساب' : 'تسجيل الدخول'}
              className="absolute top-3.5 left-3.5 flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-400/75 bg-stone-900 shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer overflow-hidden"
            >
              {authUser ? (
                authUser.photoURL && !avatarLoadError ? (
                  <img
                    src={authUser.photoURL}
                    alt={authUser.displayName || 'صورة المستخدم'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarLoadError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-sm font-bold text-amber-200">
                    {(authUser.displayName || authUser.email || 'U')
                      .trim()
                      .slice(0, 1)
                      .toUpperCase()}
                  </span>
                )
              ) : (
                <UserIcon className="h-5 w-5 text-amber-300" />
              )}
            </button>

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
                <span>المحاكي الشخصي (دخول للتدريب)</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenSharedStation('report')}
                className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-sky-500/65 bg-sky-950/50 px-4 py-2.5 text-xs sm:text-sm font-bold text-sky-100 transition-colors hover:border-sky-400 hover:bg-sky-900/60 cursor-pointer"
              >
                <FileText className="h-4 w-4 text-sky-300 shrink-0" />
                <span>المحطة المشتركة والتقرير اليومي</span>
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
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-stone-700/80 bg-stone-900/90 px-3 py-2.5 text-xs sm:text-sm font-semibold text-stone-200 transition-colors hover:border-amber-400/60 hover:bg-stone-800 hover:text-stone-50 whitespace-nowrap cursor-pointer"
                >
                  <UserCheck className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>نبذة عن المصمم</span>
                </button>
              </div>

              {/* Attendance Fingerprint Alarm + Daily Station Brief */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowAttendanceModal(true)}
                  className={`relative flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                    hasAnyEnabledAlarm(attendanceSettings)
                      ? 'border-emerald-500/75 bg-emerald-950/45 text-emerald-200 hover:border-emerald-400 hover:bg-emerald-950/70'
                      : 'border-stone-700/80 bg-stone-900/90 text-stone-200 hover:border-amber-400/60 hover:bg-stone-800 hover:text-stone-50'
                  }`}
                >
                  <Fingerprint
                    className={`h-4 w-4 shrink-0 ${
                      hasAnyEnabledAlarm(attendanceSettings) ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  />
                  <span>منبه بصمة الدوام</span>
                  {hasAnyEnabledAlarm(attendanceSettings) && (
                    <span className="rounded-md bg-emerald-500/20 border border-emerald-400/50 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-300">
                      مفعّل
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenSharedStation('report')}
                  className="flex w-full min-h-[44px] flex-col items-center justify-center rounded-xl border border-stone-700/80 bg-stone-900/85 px-3 py-1.5 text-center transition-colors hover:border-sky-400/65 hover:bg-stone-800 cursor-pointer"
                >
                  <span className="text-[11px] font-bold text-sky-300">ملخص اليوم بالمحطة</span>
                  <span className="text-[10px] text-stone-300 truncate max-w-full">
                    {dailyBrief
                      ? `مفتوح ${dailyBrief.openCount} · معزول ${dailyBrief.outOfServiceCount} · إصلاح ${dailyBrief.resolvedCount}`
                      : 'اضغط لفتح التقرير اليومي'}
                  </span>
                </button>
              </div>

              {/* Equipment of the Day Card */}
              <button
                type="button"
                onClick={() => handleJumpToEquipmentFromCard(equipmentOfDay.equipmentId)}
                className="w-full rounded-xl border border-amber-500/35 bg-stone-900/80 px-3 py-2.5 text-right transition-colors hover:border-amber-400/70 hover:bg-stone-800/90 cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-amber-300">
                    <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                    معلومة معدة اليوم: {equipmentOfDay.titleAr}
                  </span>
                  <span className="text-[10px] font-mono-num text-stone-400 shrink-0">
                    {equipmentOfDay.tag}
                  </span>
                </div>
                <p className="text-[11px] text-stone-300 leading-relaxed line-clamp-2">
                  {equipmentOfDay.tipAr}
                </p>
                <div className="text-[10px] font-bold text-sky-300">
                  اضغط للانتقال للمعدة في المجسم ←
                </div>
              </button>
            </div>
          </div>

          {/* Redesigned About Station / About Designer Dialog */}
          {splashDialog !== 'none' && (
            <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-stone-950/90 p-4">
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
      {entered && insideElecRoom && (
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
      {entered && insidePlcRoom && (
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
            {challengeStage !== 'fault_hunt' && (
              <ActiveFaultGuideBar
                guides={activeFaultGuides}
                onNavigate={handleNavigateFaultGuide}
                onFocusMusterPoint={() => {
                  engineRef.current?.exitPlcRoom();
                  engineRef.current?.goToPreset('muster_point');
                }}
              />
            )}
          </div>
          <div className="pointer-events-none text-center text-[11px] text-sky-200/90 drop-shadow">
            اضغط على شاشة الحاسوب لفتح PLC، أو اضغط على وحدة الـ UPS على يمين الغرفة لفتح المحاكاة خطوة بخطوة
          </div>
        </div>
      )}

      {/* Indoor Power Station Truss Shed HUD (جملون Power Station) */}
      {entered && insidePowerStation && (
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
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
              {/* Toggle 3D Report / Warning Pins over Equipment */}
              {activePinsByTarget.length > 0 && (
                <button
                  type="button"
                  data-silent-click="true"
                  onClick={() => {
                    setShowReportPins((prev) => {
                      const next = !prev;
                      if (!next) setActivePinTargetId(null);
                      return next;
                    });
                  }}
                  className={`relative flex h-[40px] w-[40px] items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                    showReportPins
                      ? 'border-amber-500/80 bg-amber-950/90 text-amber-300 hover:bg-amber-900/90'
                      : 'border-stone-700 bg-stone-900/92 text-stone-400 hover:bg-stone-800 hover:text-stone-200'
                  }`}
                  title={
                    showReportPins
                      ? 'إخفاء ملاحظات وتنبيهات التقارير عن المعدات'
                      : 'إظهار ملاحظات وتنبيهات التقارير فوق المعدات'
                  }
                  aria-label={
                    showReportPins
                      ? 'إخفاء علامات التقارير'
                      : 'إظهار علامات التقارير'
                  }
                  aria-pressed={showReportPins}
                >
                  {showReportPins ? (
                    <Eye className="h-4 w-4" />
                  ) : (
                    <EyeOff className="h-4 w-4" />
                  )}
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 font-mono-num text-[9px] font-black text-white shadow">
                    {activePinsByTarget.length}
                  </span>
                </button>
              )}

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

              {/* Search Equipment Button */}
              <SearchAndTroubleshootingBar
                sim={simState}
                onOpenChange={setSearchModalOpen}
                onSelectEquipment={(eqId) => handleFocusAndInspect(eqId)}
                onOpenTroubleshooting={(problemId) => {
                  if (guidedCalibration) {
                    setPausedCalibration(guidedCalibration);
                    setGuidedCalibration(null);
                    engineRef.current?.setCalibrationAnchorId(null);
                  }
                  setTroubleshootingInitialId(problemId ?? null);
                  setShowTroubleshooting(true);
                  setShowSymbolsGuide(false);
                  setShowFaultPicker(false);
                }}
                onOpenSymbolsGuide={(entryId, initialQuery) => {
                  if (guidedCalibration) {
                    setPausedCalibration(guidedCalibration);
                    setGuidedCalibration(null);
                    engineRef.current?.setCalibrationAnchorId(null);
                  }
                  setSymbolsGuideInitialId(entryId ?? null);
                  setSymbolsGuideInitialQuery(initialQuery ?? '');
                  setShowSymbolsGuide(true);
                  setShowTroubleshooting(false);
                  setShowFaultPicker(false);
                }}
              />

              {/* Single clean Wrench / Maintenance Tools menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setToolsMenuOpen((v) => !v)}
                  className={`flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    hasTopAlertBanner
                      ? 'border-red-500 bg-red-950/92 text-red-200 hover:bg-red-900'
                      : toolsMenuOpen || showTrendsPanel || tourOpen || showFaultPicker || challengeStage !== 'closed'
                        ? 'border-amber-400 bg-amber-950/90 text-amber-200'
                        : 'border-stone-700 bg-stone-900/92 text-stone-100 hover:border-sky-400/70 hover:bg-stone-800'
                  }`}
                  title="الصيانة والأدوات والكتيبات"
                  aria-label="الصيانة والأدوات والكتيبات"
                  aria-expanded={toolsMenuOpen}
                >
                  <Wrench className={`h-4 w-4 ${hasTopAlertBanner ? 'text-red-400' : 'text-amber-400'}`} />
                  <span className="hidden sm:inline">الصيانة والأدوات</span>
                </button>

                {toolsMenuOpen && (
                  <>
                    {/* Tap anywhere on screen to dismiss the wrench menu immediately */}
                    <div
                      aria-hidden="true"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setToolsMenuOpen(false);
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setToolsMenuOpen(false);
                      }}
                      className="fixed inset-0 z-30 bg-black/20"
                    />
                    <div
                      dir="rtl"
                      className="fixed sm:absolute top-14 sm:top-12 left-3 sm:left-0 z-50 w-[min(280px,calc(100vw-24px))] max-h-[76dvh] overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-amber-500/45 bg-stone-950 p-2 shadow-2xl space-y-1 text-xs"
                    >
                      {/* Primary Maintenance & Training Group */}
                      <button
                        type="button"
                        onClick={() => {
                          setToolsMenuOpen(false);
                          if (guidedCalibration) {
                            setPausedCalibration(guidedCalibration);
                            setGuidedCalibration(null);
                            engineRef.current?.setCalibrationAnchorId(null);
                          }
                          setShowFaultPicker((v) => !v);
                          setShowTroubleshooting(false);
                          setShowSymbolsGuide(false);
                        }}
                        className={`flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-right font-bold cursor-pointer ${
                          showFaultPicker || hasTopAlertBanner
                            ? 'bg-red-950/70 text-red-200 border border-red-500/50'
                            : 'text-amber-200 hover:bg-stone-800'
                        }`}
                      >
                        <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                        <span>محاكاة الأعطال</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setToolsMenuOpen(false);
                          if (challengeStage === 'closed') {
                            handleOpenChallengeMenu();
                          } else {
                            handleCloseChallengeAndRestore();
                          }
                        }}
                        className={`flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-right font-bold cursor-pointer ${
                          challengeStage !== 'closed'
                            ? 'bg-amber-500 text-stone-950'
                            : 'text-amber-300 hover:bg-stone-800'
                        }`}
                      >
                        <Trophy
                          className={`h-4 w-4 shrink-0 ${
                            challengeStage !== 'closed' ? 'text-stone-950' : 'text-amber-400'
                          }`}
                        />
                        <span>التحدي التفاعلي</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setToolsMenuOpen(false);
                          if (guidedCalibration) {
                            setPausedCalibration(guidedCalibration);
                            setGuidedCalibration(null);
                            engineRef.current?.setCalibrationAnchorId(null);
                          }
                          setTroubleshootingInitialId(null);
                          setShowTroubleshooting(true);
                          setShowSymbolsGuide(false);
                          setShowFaultPicker(false);
                        }}
                        className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-right font-bold text-sky-200 hover:bg-stone-800 cursor-pointer"
                      >
                        <BookOpen className="h-4 w-4 text-sky-400 shrink-0" />
                        <span>دليل المشاكل التشغيلية</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setToolsMenuOpen(false);
                          if (guidedCalibration) {
                            setPausedCalibration(guidedCalibration);
                            setGuidedCalibration(null);
                            engineRef.current?.setCalibrationAnchorId(null);
                          }
                          setSymbolsGuideInitialId(null);
                          setSymbolsGuideInitialQuery('');
                          setShowSymbolsGuide(true);
                          setShowTroubleshooting(false);
                          setShowFaultPicker(false);
                        }}
                        className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-right font-bold text-emerald-200 hover:bg-stone-800 cursor-pointer"
                      >
                        <BookMarked className="h-4 w-4 text-emerald-400 shrink-0" />
                        <span>دليل المكونات والرموز</span>
                      </button>

                      <div className="my-1 h-px bg-stone-800" />

                      <button
                        type="button"
                        onClick={() => {
                          setShowTrendsPanel((v) => !v);
                          setToolsMenuOpen(false);
                        }}
                        className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-right font-bold text-stone-100 hover:bg-stone-800 cursor-pointer"
                      >
                        <Activity className="h-4 w-4 text-sky-400 shrink-0" />
                        <span>{showTrendsPanel ? 'إخفاء الترندات الحية' : 'الترندات الحية (SCADA)'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowProcedureModal(true);
                          setToolsMenuOpen(false);
                        }}
                        className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-right font-bold text-stone-100 hover:bg-stone-800 cursor-pointer"
                      >
                        <ClipboardList className="h-4 w-4 text-emerald-400 shrink-0" />
                        <span>تدريب تشغيل / إيقاف / LOTO</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setToolsMenuOpen(false);
                          setTourOpen(true);
                          setTourPlaying(true);
                          handleTourChangeStep(0);
                        }}
                        className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-right font-bold text-stone-100 hover:bg-stone-800 cursor-pointer"
                      >
                        <Compass className="h-4 w-4 text-amber-400 shrink-0" />
                        <span>جولة تعريفية للمحطة</span>
                      </button>

                      <div className="my-1 h-px bg-stone-800" />

                      <button
                        type="button"
                        onClick={() => handleOpenSharedStation('report')}
                        className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-right font-bold text-sky-200 hover:bg-stone-800 cursor-pointer"
                      >
                        <FileText className="h-4 w-4 text-sky-400 shrink-0" />
                        <span>المحطة المشتركة والتقرير</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenSharedStation('lessons')}
                        className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-right font-bold text-emerald-200 hover:bg-stone-800 cursor-pointer"
                      >
                        <BookOpen className="h-4 w-4 text-emerald-400 shrink-0" />
                        <span>مكتبة الدروس المستفادة</span>
                      </button>
                      {checkIsOwnerAdmin(authUser) && (
                        <button
                          type="button"
                          onClick={() => handleOpenSharedStation('settings')}
                          className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-right font-bold text-amber-300 hover:bg-stone-800 cursor-pointer"
                        >
                          <Settings className="h-4 w-4 text-amber-400 shrink-0" />
                          <span>إعدادات مسؤولي التقارير</span>
                        </button>
                      )}

                      <div className="my-1 h-px bg-stone-800" />
                      <div className="px-2 pt-0.5 pb-1 text-[10px] font-bold text-stone-400">
                        تمييز مسار الجريان بالمجسم:
                      </div>
                      <div className="grid grid-cols-5 gap-1 px-1 pb-1">
                        {(
                          [
                            { id: null, label: 'الكل' },
                            { id: 'oil', label: 'نفط' },
                            { id: 'gas', label: 'غاز' },
                            { id: 'water', label: 'ماء' },
                            { id: 'air', label: 'هواء' },
                          ] as Array<{ id: FluidType | null; label: string }>
                        ).map((fl) => (
                          <button
                            key={fl.label}
                            type="button"
                            onClick={() => {
                              setHighlightedFlow(fl.id);
                              setToolsMenuOpen(false);
                            }}
                            className={`min-h-[34px] rounded-lg py-1 text-[10px] font-bold cursor-pointer ${
                              highlightedFlow === fl.id
                                ? 'bg-amber-500 text-stone-950'
                                : 'bg-stone-900 text-stone-300 hover:bg-stone-800'
                            }`}
                          >
                            {fl.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>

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
          {challengeStage !== 'fault_hunt' &&
            !showFaultPicker &&
            !showTroubleshooting &&
            !showSymbolsGuide &&
            activeFaultGuides.length > 0 && (
              <div className="pointer-events-none fixed top-14 inset-x-0 z-20 flex justify-center px-3">
                <ActiveFaultGuideBar
                  guides={activeFaultGuides}
                  onNavigate={handleNavigateFaultGuide}
                  onFocusMusterPoint={() => {
                    setActivePreset('muster_point');
                    engineRef.current?.goToPreset('muster_point');
                  }}
                />
              </div>
            )}

          {/* Open-Ended Fault Hunt Compact HUD Bar */}
          {challengeStage === 'fault_hunt' && faultScenario && (
            <FaultHuntHudBar
              scenario={faultScenario}
              difficulty={challengeDifficulty}
              roundNumber={faultRoundNum}
              elapsedSec={faultElapsedSec}
              score={faultScore}
              streak={faultStreak}
              hintShown={faultHintShown}
              resolvedGain={faultResolvedGain}
              onShowHint={() => setFaultHintShown(true)}
              onNavigateTarget={() => {
                if (!faultScenario.targetId) return;
                if (faultScenario.location === 'plc') {
                  setPlcActionWarning(null);
                  setShowPlcModal(true);
                } else {
                  handleFocusAndInspect(faultScenario.targetId);
                }
              }}
              onNextFault={() => launchNextFaultRound(faultRoundNum + 1, faultScenario.id)}
              onEndAndReport={handleEndFaultHunt}
            />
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

          {/* Live 3D Report Warning / Note Pins Over Equipment (Zero physics impact) */}
          {entered &&
            showReportPins &&
            !insideElecRoom &&
            !insidePlcRoom &&
            !insidePowerStation &&
            activePinsByTarget.length > 0 && (
              <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
                {activePinsByTarget.map((pin) => {
                  const isActive = activePinTargetId === pin.targetId;
                  const toneClass =
                    pin.kind === 'fault'
                      ? 'border-red-400 bg-red-600 text-white shadow-red-950/80'
                      : pin.kind === 'out_of_service'
                        ? 'border-amber-300 bg-amber-500 text-stone-950 shadow-amber-950/80'
                        : 'border-sky-300 bg-sky-600 text-white shadow-sky-950/80';
                  return (
                    <button
                      key={pin.targetId}
                      type="button"
                      ref={(el) => {
                        if (el) {
                          reportPinRefs.current.set(pin.targetId, el);
                        } else {
                          reportPinRefs.current.delete(pin.targetId);
                        }
                      }}
                      style={{ visibility: 'hidden', top: 0, left: 0 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePinTargetId((prev) =>
                          prev === pin.targetId ? null : pin.targetId,
                        );
                      }}
                      aria-label={`بلاغ أو ملاحظة على ${pin.label}`}
                      title={`${pin.label} (${pin.items.length})`}
                      className={`pointer-events-auto fixed flex h-8 w-8 items-center justify-center rounded-full border-2 shadow-lg cursor-pointer transition-transform ${toneClass} ${
                        isActive ? 'scale-125 ring-2 ring-white/80' : 'hover:scale-110'
                      }`}
                    >
                      {pin.kind === 'change' ? (
                        <Info className="h-4 w-4 stroke-[2.5]" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 stroke-[2.5]" />
                      )}
                      {pin.items.length > 1 && (
                        <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-stone-950 border border-white/70 px-0.5 font-mono-num text-[9px] font-black text-white">
                          {pin.items.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

          {/* Compact Popup Card when Tapping a 3D Report Pin */}
          {entered && showReportPins && activePinGroup && (
            <div
              dir="rtl"
              className="pointer-events-auto fixed bottom-24 sm:bottom-20 left-1/2 -translate-x-1/2 z-30 w-[min(360px,calc(100vw-24px))] rounded-2xl border border-amber-500/60 bg-stone-950/96 p-3 shadow-2xl space-y-2.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-black text-amber-300">
                    {activePinGroup.kind === 'change' ? (
                      <Info className="h-4 w-4 text-sky-400 shrink-0" />
                    ) : (
                      <AlertTriangle
                        className={`h-4 w-4 shrink-0 ${
                          activePinGroup.kind === 'fault' ? 'text-red-400' : 'text-amber-400'
                        }`}
                      />
                    )}
                    <span className="truncate">{activePinGroup.label}</span>
                  </div>
                  <div className="text-[10px] text-stone-400">
                    {activePinGroup.items.length === 1
                      ? 'بلاغ فعّال من المحطة المشتركة'
                      : `${activePinGroup.items.length} بلاغات فعّالة على هذه المعدة`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePinTargetId(null)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800 cursor-pointer"
                  aria-label="إغلاق الملاحظة"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="max-h-[180px] overflow-y-auto overscroll-contain space-y-1.5">
                {activePinGroup.items.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-stone-800 bg-stone-900 px-2.5 py-2 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-bold text-white">{rec.title}</span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold ${
                          rec.status === 'out_of_service' || rec.category === 'out_of_service'
                            ? 'bg-amber-500/20 text-amber-300'
                            : rec.category === 'fault'
                              ? 'bg-red-500/20 text-red-300'
                              : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {CATEGORY_LABELS[rec.category]} · {STATUS_LABELS[rec.status]}
                      </span>
                    </div>
                    {rec.details.trim() && (
                      <p className="text-[11px] text-stone-300 leading-relaxed">{rec.details}</p>
                    )}
                    <div className="text-[10px] text-stone-400">
                      {SHIFT_LABELS[rec.shift]} · {rec.authorName}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setActivePinTargetId(null);
                    handleOpenSharedStation('logs');
                  }}
                  className="flex flex-1 min-h-[36px] items-center justify-center gap-1.5 rounded-xl bg-sky-600 text-[11px] font-black text-white hover:bg-sky-500 cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>فتح في المحطة المشتركة</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowReportPins(false);
                    setActivePinTargetId(null);
                  }}
                  className="flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-stone-700 bg-stone-900 px-3 text-[11px] font-bold text-stone-300 hover:bg-stone-800 cursor-pointer"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>إخفاء الكل</span>
                </button>
              </div>
            </div>
          )}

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
                ) : isRoherPneumaticCvId(selectedEquipmentId) ? (
                  <RoherPneumaticValvePopup
                    key={selectedEquipmentId}
                    valveId={selectedEquipmentId}
                    sim={simState}
                    compactTopOffset={hasTopAlertBanner}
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

          {/* Components & Symbols Guide Modal (PLC, Pumps, Compressors, Valves, Symbols) */}
          {showSymbolsGuide && (
            <ComponentsGuideModal
              initialQuery={symbolsGuideInitialQuery}
              initialExpandedId={symbolsGuideInitialId}
              onClose={() => {
                setShowSymbolsGuide(false);
                setSymbolsGuideInitialId(null);
                setSymbolsGuideInitialQuery('');
              }}
              onSelectEquipment={(eqId) => handleFocusAndInspect(eqId)}
            />
          )}

          {/* Confirm Reset to Initial Station Settings Modal */}
          {showResetConfirm && (
            <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-stone-950/88 p-4">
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

          {/* Simplified On-Screen Camera Pad (clear compass + zoom) */}
          {cameraMode === 'buttons' && (
            <div className="pointer-events-auto select-none touch-none absolute left-3 bottom-32 sm:bottom-28 z-20 rounded-2xl border border-stone-700/90 bg-stone-900/95 p-2.5 shadow-2xl space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-bold text-stone-200">
                  التحكم بالكاميرا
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
              <div className="grid grid-cols-3 gap-1.5">
                <div />
                <button
                  type="button"
                  {...bindHoldButton('up')}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-stone-100 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="أعلى"
                >
                  <ArrowUp className="h-5 w-5" />
                </button>
                <div />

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
                  onClick={handleResetCamera}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-amber-500/60 bg-stone-800 text-amber-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  title="إعادة الكاميرا"
                  aria-label="إعادة الكاميرا"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  {...bindHoldButton('right')}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-stone-100 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="يمين"
                >
                  <ArrowRight className="h-5 w-5" />
                </button>

                <div />
                <button
                  type="button"
                  {...bindHoldButton('down')}
                  className="flex h-12 w-12 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-stone-100 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="أسفل"
                >
                  <ArrowDown className="h-5 w-5" />
                </button>
                <div />
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <button
                  type="button"
                  {...bindHoldButton('zoomIn')}
                  className="flex h-10 items-center justify-center gap-1 rounded-xl border border-stone-700 bg-stone-800 text-xs font-bold text-amber-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="تقريب"
                >
                  <ZoomIn className="h-4 w-4" />
                  <span>تقريب</span>
                </button>
                <button
                  type="button"
                  {...bindHoldButton('zoomOut')}
                  className="flex h-10 items-center justify-center gap-1 rounded-xl border border-stone-700 bg-stone-800 text-xs font-bold text-amber-300 active:bg-amber-500 active:text-stone-950 cursor-pointer"
                  aria-label="تبعيد"
                >
                  <ZoomOut className="h-4 w-4" />
                  <span>تبعيد</span>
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

                  <button
                    type="button"
                    {...bindHoldButton('zoomIn')}
                    className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 active:bg-amber-500 active:text-stone-950 shrink-0 cursor-pointer"
                    title="تقريب"
                    aria-label="تقريب"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    {...bindHoldButton('zoomOut')}
                    className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-amber-300 hover:bg-stone-700 active:bg-amber-500 active:text-stone-950 shrink-0 cursor-pointer"
                    title="تبعيد"
                    aria-label="تبعيد"
                  >
                    <ZoomOut className="h-4 w-4" />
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

      {/* UPS / Battery Modal — Split into Details/Info & Control tabs */}
      {entered && showUpsModal && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5"
          onClick={() => setShowUpsModal(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-[700px] flex-col overflow-hidden rounded-2xl border border-emerald-500/70 bg-stone-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-800 px-4 py-3">
              <div className="flex items-center gap-2">
                <BatteryCharging className="h-5 w-5 text-emerald-400 shrink-0" />
                <div>
                  <h2 className="text-sm font-extrabold text-stone-50">
                    بطاريات و UPS منظومة PLC (APC SRV10KI)
                  </h2>
                  <p className="text-[11px] text-stone-400">
                    غرفة PLC · بناية الدقيقة · الطابق الثاني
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

            {/* Two-tab switcher: Details/Info & Control */}
            <div className="grid grid-cols-2 gap-1.5 border-b border-stone-800 bg-stone-900/70 px-4 py-2">
              <button
                type="button"
                onClick={() => setUpsModalTab('info')}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold cursor-pointer transition-colors ${
                  upsModalTab === 'info'
                    ? 'border-cyan-400 bg-cyan-950/80 text-cyan-200'
                    : 'border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800'
                }`}
              >
                <Info className="h-4 w-4 shrink-0" />
                <span>التفاصيل والمعلومات</span>
              </button>
              <button
                type="button"
                onClick={() => setUpsModalTab('control')}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold cursor-pointer transition-colors ${
                  upsModalTab === 'control'
                    ? 'border-emerald-400 bg-emerald-950/80 text-emerald-200'
                    : 'border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0" />
                <span>التحكم</span>
              </button>
            </div>

            <div className="overflow-y-auto p-4">
              {upsModalTab === 'info' ? (
                <div className="space-y-3 text-xs leading-relaxed text-stone-200">
                  {/* Purpose & Overview */}
                  <div className="rounded-xl border border-cyan-500/40 bg-cyan-950/30 p-3 space-y-1.5">
                    <h3 className="text-xs font-extrabold text-cyan-300">
                      فائدة بطاريات والـ UPS في المحطة
                    </h3>
                    <p className="text-[11.5px] text-stone-200">
                      يعمل جهاز <span className="font-mono-num font-bold text-white">APC Easy UPS SRV10KI</span> كخط حماية أساسي لمنظومة <span className="font-mono-num font-bold">PLC</span> وشاشات المراقبة في الطابق الثاني من بناية الدقيقة. فائدته الأساسية هي ضمان استمرار تغذية لوحة الـ PLC بجهد ثابت ونقي، وعدم انطفائها أو فقدان البيانات والتحكم بالمحطة عند انقطاع مصدر الكهرباء الرئيسي.
                    </p>
                  </div>

                  {/* Real Nameplate Specs */}
                  <div className="rounded-xl border border-stone-700 bg-stone-900/75 p-3 space-y-2">
                    <h3 className="text-xs font-extrabold text-amber-300">
                      المواصفات الفنية للجهاز (من اللوحة الحقيقية)
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                      <div className="rounded-lg border border-stone-800 bg-stone-950/80 p-2">
                        <div className="text-stone-400">الموديل</div>
                        <div className="font-mono-num font-bold text-white">APC SRV10KI</div>
                      </div>
                      <div className="rounded-lg border border-stone-800 bg-stone-950/80 p-2">
                        <div className="text-stone-400">القدرة الكلية</div>
                        <div className="font-mono-num font-bold text-emerald-300">10 kVA / 10 kW</div>
                      </div>
                      <div className="rounded-lg border border-stone-800 bg-stone-950/80 p-2">
                        <div className="text-stone-400">المدخل (Input)</div>
                        <div className="font-mono-num font-bold text-sky-300">220–240V · 49.4A</div>
                      </div>
                      <div className="rounded-lg border border-stone-800 bg-stone-950/80 p-2">
                        <div className="text-stone-400">المخرج (Output)</div>
                        <div className="font-mono-num font-bold text-sky-300">220/230/240V · 45.5A</div>
                      </div>
                      <div className="rounded-lg border border-stone-800 bg-stone-950/80 p-2">
                        <div className="text-stone-400">زمن الاحتياط</div>
                        <div className="font-bold text-amber-200">≈ 10 دقائق (نصف الحمل)</div>
                      </div>
                      <div className="rounded-lg border border-stone-800 bg-stone-950/80 p-2">
                        <div className="text-stone-400">حرارة التشغيل</div>
                        <div className="font-mono-num font-bold text-stone-200">Ta: 0 – 40 °C</div>
                      </div>
                    </div>
                  </div>

                  {/* Modes Explanation: Online / ByPass / Battery */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-extrabold text-stone-100">
                      معنى أوضاع التشغيل (Online · ByPass · Battery)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="rounded-xl border border-emerald-500/60 bg-emerald-950/30 p-2.5 space-y-1">
                        <div className="font-mono-num text-xs font-black text-emerald-300">1. Online</div>
                        <p className="text-[11px] text-stone-200">
                          الوضع الطبيعي للتشغيل بوجود كهرباء. يقوم الـ UPS بتغذية لوحة الـ PLC وشحن البطاريات بآن واحد بدون ما يسحب من خزين البطاريات.
                        </p>
                      </div>
                      <div className="rounded-xl border border-amber-500/60 bg-amber-950/30 p-2.5 space-y-1">
                        <div className="font-mono-num text-xs font-black text-amber-300">2. ByPass</div>
                        <p className="text-[11px] text-stone-200">
                          وضع التمرير المباشر (للصيانة فقط). يمرر مصدر الكهرباء مباشرة إلى اللوحة بدون المرور على البطاريات أو دائرة الحماية الداخلية.
                        </p>
                      </div>
                      <div className="rounded-xl border border-red-500/60 bg-red-950/30 p-2.5 space-y-1">
                        <div className="font-mono-num text-xs font-black text-red-300">3. Battery</div>
                        <p className="text-[11px] text-stone-200">
                          وضع الطوارئ عند انقطاع الكهرباء. يتحول الجهاز إليه تلقائياً ويبدأ بتفريغ البطاريات لتبقى منظومة الـ PLC شغّالة بدون انقطاع.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Startup Steps from Note */}
                  <div className="rounded-xl border border-emerald-500/40 bg-stone-900/80 p-3 space-y-1.5">
                    <h3 className="text-xs font-extrabold text-emerald-300">
                      خطوات التشغيل بالترتيب (حسب ملاحظات المحطة)
                    </h3>
                    <ol className="list-decimal list-inside space-y-1 text-[11.5px] text-stone-200">
                      <li>
                        من داخل جملون <span className="font-mono-num">Power Station</span> شغّل بالترتيب: <b className="text-red-300">أولاً</b> قاطع مغذي السيطرة الرئيسي (<span className="font-mono-num">160A</span>) ← <b className="text-red-300">ثانياً</b> محطة القدرة (<span className="font-mono-num">POWER STATION</span>) ← <b className="text-red-300">ثالثاً</b> قاطع <span className="font-mono-num">220V</span> إلى <span className="font-mono-num">PLC</span> الدقيقة (<span className="font-mono-num">63A</span>).
                      </li>
                      <li>شغّل مفتاح القاطع الموجود <b>خلف الـ UPS</b>.</li>
                      <li>راح يشتغل الـ UPS مباشرة على وضع <span className="font-mono-num font-bold text-amber-300">ByPass</span>.</li>
                      <li>اضغط مرة ثانية للتحويل إلى وضع <span className="font-mono-num font-bold text-emerald-300">Online</span> حتى يغذي اللوحة ويشحن البطاريات.</li>
                    </ol>
                  </div>

                  {/* Safe Shutdown Steps from Note */}
                  <div className="rounded-xl border border-red-500/45 bg-red-950/30 p-3 space-y-1">
                    <h3 className="text-xs font-extrabold text-red-300">
                      طريقة الإطفاء الصحيحة والآمنة
                    </h3>
                    <p className="text-[11.5px] text-red-100">
                      تطفي مصدر الـ <span className="font-mono-num font-bold">220V</span> أولاً، وبعدين تضغط مطوّلاً على زر الـ <span className="font-mono-num font-bold">Power</span> لبضعة ثوانٍ حتى يطفى الـ UPS بأمان.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setUpsModalTab('control')}
                    className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-500 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    <span>الانتقال إلى قسم التحكم والمحاكاة</span>
                  </button>
                </div>
              ) : (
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
              )}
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

      {/* Floating Field-Tracked Tank Pumps 6-Step Walkthrough Card (or Resume Pill when paused) */}
      {entered &&
        tankPumpsWalkthroughStep !== null &&
        ruhrWalkthroughStep === null &&
        (tankPumpsWalkthroughPaused ? (
          <div className="pointer-events-auto fixed bottom-16 left-1/2 -translate-x-1/2 z-[45] flex items-center gap-2 rounded-2xl border-2 border-amber-400/90 bg-stone-950/95 px-3 py-2 shadow-2xl">
            <span className="text-xs font-bold text-amber-200 whitespace-nowrap">
              محاكاة المضخات متوقفة مؤقتاً ({tankPumpsWalkthroughStep + 1}/{TANK_PUMPS_WALKTHROUGH_STEPS.length})
            </span>
            <button
              type="button"
              onClick={() => setTankPumpsWalkthroughPaused(false)}
              className="flex min-h-[34px] items-center gap-1 rounded-xl bg-amber-500 px-3 py-1 text-xs font-extrabold text-stone-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>استئناف</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTankPumpsWalkthroughPaused(false);
                setTankPumpsWalkthroughStep(null);
                engineRef.current?.setRuhrStepAnchor(null);
                engineRef.current?.highlightEquipment(null);
              }}
              className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 hover:text-white cursor-pointer"
              aria-label="إغلاق محاكاة مضخات الخزانات"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div
            ref={ruhrStepOverlayRef}
            style={
              insidePowerStation
                ? { top: 'auto', left: '50%', bottom: 16, transform: 'translateX(-50%)' }
                : { top: 0, left: 0 }
            }
            className="pointer-events-none fixed z-[45]"
          >
            <TankPumpsWalkthroughCard
              step={tankPumpsWalkthroughStep}
              sim={simState}
              paused={tankPumpsWalkthroughPaused}
              onTogglePause={() => setTankPumpsWalkthroughPaused(true)}
              onExecuteStep={(idx) => {
                const eng = engineRef.current;
                if (!eng) return;
                setPlcActionWarning(null);
                if (idx === 0) {
                  if (!insidePowerStation) eng.enterPowerStation();
                  setShowPowerPanelModal(true);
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
                    setShowPowerPanelModal(false);
                    setTankPumpsWalkthroughStep((cur) => (cur === idx ? idx + 1 : cur));
                  }, idx === 0 ? 900 : 450);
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
                setTankPumpsWalkthroughPaused(false);
                setTankPumpsWalkthroughStep(null);
                engineRef.current?.setRuhrStepAnchor(null);
                engineRef.current?.highlightEquipment(null);
              }}
            />
          </div>
        ))}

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

      {(challengeStage === 'menu' ||
        challengeStage === 'quiz' ||
        challengeStage === 'report') && (
        <ChallengeModal
          stage={challengeStage}
          mode={challengeMode}
          difficulty={challengeDifficulty}
          stats={challengeStats}
          cloudReady={Boolean(authUser && authEmailVerified)}
          onSelectMode={setChallengeMode}
          onSelectDifficulty={setChallengeDifficulty}
          onStart={handleStartChallenge}
          onCloseAndRestore={handleCloseChallengeAndRestore}
          quizQuestions={quizQuestions}
          quizIndex={quizIndex}
          quizSelected={quizSelected}
          quizTimeLeft={quizTimeLeft}
          quizScore={quizScore}
          quizStreak={quizStreak}
          quizLastGain={quizLastGain}
          onAnswerQuiz={handleAnswerQuiz}
          onNextQuiz={handleNextQuiz}
          report={challengeReport}
          onPlayAgain={handleStartChallenge}
        />
      )}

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
        onUpdateFound={(info) => setReadyOtaUpdate(info)}
        onOpenUpdates={() => setShowUpdateNotice(true)}
        challengeStats={challengeStats}
        completedProcedures={completedProcedures}
      />

      <AttendanceAlarmModal
        open={showAttendanceModal}
        settings={attendanceSettings}
        dailyBrief={dailyBrief}
        onOpenSharedStation={() => handleOpenSharedStation('report')}
        onSaveSettings={(next) => setAttendanceSettings(next)}
        onSavedToast={(text, tone) => setAttendanceToast({ text, tone })}
        onTestAlarmNow={(label, timeStr, toneId) => {
          console.log('[AttendanceAlarm] Fired (TEST NOW button)', { label, timeStr, toneId });
          ringAttendanceAlarmForeground(toneId);
          setRingingAlarm({
            label: `تجربة: ${label}`,
            kind: 'start',
            timeStr,
            note: 'هذا اختبار فوري للصوت والإشعار. إذا سمعت الصوت وطلع الإشعار فكل شي تمام.',
          });
        }}
        onClose={() => setShowAttendanceModal(false)}
      />

      <SharedStationModal
        open={showSharedStation}
        initialTab={sharedStationTab}
        user={authUser}
        emailVerified={authEmailVerified}
        onClose={() => setShowSharedStation(false)}
        onOpenAccount={() => setShowAccountModal(true)}
        onJumpToEquipment={handleJumpToEquipmentFromCard}
        onDataChanged={refreshDailyBrief}
      />

      <ProcedureTrainingModal
        open={showProcedureModal}
        sim={simState}
        completedIds={completedProcedures}
        onCompleteProcedure={handleCompleteProcedure}
        onGoToPreset={(presetId) => {
          setActivePreset(presetId);
          engineRef.current?.goToPreset(presetId);
        }}
        onClose={() => setShowProcedureModal(false)}
      />

      {entered && (
        <ScadaTrendsPanel
          open={showTrendsPanel}
          samples={trendSamples}
          onClose={() => setShowTrendsPanel(false)}
        />
      )}

      {entered && (
        <StationTourOverlay
          open={tourOpen}
          stepIndex={tourStepIdx}
          playing={tourPlaying}
          onChangeStep={handleTourChangeStep}
          onTogglePlaying={() => setTourPlaying((v) => !v)}
          onClose={() => {
            setTourOpen(false);
            setTourPlaying(false);
          }}
        />
      )}

      {ringingAlarm && (
        <div
          dir="rtl"
          className="pointer-events-auto fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border-2 border-amber-400 bg-stone-950 p-5 text-center shadow-2xl space-y-3.5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/20 border border-amber-400 text-amber-300 animate-pulse">
              <Bell className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-bold text-amber-300">
                {ringingAlarm.kind === 'grace' ? 'تنبيه قبل انتهاء السماحية' : 'منبه بصمة الدوام'}
              </div>
              <h3 className="text-lg font-black text-white">
                {ringingAlarm.label}
              </h3>
              <div className="font-mono-num text-2xl font-black text-emerald-300">
                {ringingAlarm.timeStr}
              </div>
              <p className="text-xs text-stone-300 leading-relaxed pt-1">
                {ringingAlarm.note}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                stopAttendanceAlarmAudio();
                setRingingAlarm(null);
              }}
              className="w-full min-h-[46px] rounded-xl bg-amber-500 text-sm font-black text-stone-950 hover:bg-amber-400 cursor-pointer"
            >
              إيقاف الصوت
            </button>
          </div>
        </div>
      )}

      {showUpdateNotice && (
        <UpdateNoticeModal
          appIconUrl={APP_ICON_URL}
          readyOtaUpdate={readyOtaUpdate}
          onUpdateFound={(info) => setReadyOtaUpdate(info)}
          onDismiss={() => {
            try {
              window.localStorage.setItem(UPDATE_NOTICE_STORAGE_KEY, APP_UPDATE_VERSION);
              if (readyOtaUpdate?.version) {
                window.localStorage.setItem(OTA_MODAL_SEEN_STORAGE_KEY, readyOtaUpdate.version);
              }
              window.localStorage.setItem(
                APK_NOTICE_SEEN_STORAGE_KEY,
                APK_DOWNLOAD_URL || APP_UPDATE_VERSION,
              );
            } catch {
              // Ignore storage quota/privacy failures
            }
            setShowUpdateNotice(false);
          }}
        />
      )}

      {incomingPushMessage && (
        <div
          dir="rtl"
          className="pointer-events-auto fixed inset-0 z-[55] flex items-center justify-center bg-stone-950/90 p-3 sm:p-5"
        >
          <div className="flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-amber-500/45 bg-stone-900 shadow-2xl text-right">
            <div className="flex items-center justify-between gap-3 border-b border-stone-800 bg-stone-950/80 px-4 py-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
                  <Bell className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-amber-400">إشعار من إدارة محطة النور</p>
                  <h3 className="truncate text-sm font-bold text-stone-100">
                    {incomingPushMessage.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIncomingPushMessage(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white cursor-pointer"
                aria-label="إغلاق الرسالة"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-4 py-4 text-sm leading-relaxed text-stone-200 whitespace-pre-wrap">
              {incomingPushMessage.body}
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-stone-800 bg-stone-950/60 px-4 py-3">
              {incomingPushMessage.url && (
                <a
                  href={incomingPushMessage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                >
                  فتح الرابط
                </a>
              )}
              <button
                type="button"
                onClick={() => setIncomingPushMessage(null)}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400 cursor-pointer"
              >
                حسناً
              </button>
            </div>
          </div>
        </div>
      )}

      {attendanceToast && (
        <div
          dir="rtl"
          className={`pointer-events-auto fixed bottom-5 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:max-w-md z-[60] flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-bold shadow-2xl ${
            attendanceToast.tone === 'ok'
              ? 'border-emerald-500/70 bg-stone-950/95 text-emerald-200'
              : 'border-amber-500/70 bg-stone-950/95 text-amber-200'
          }`}
        >
          {attendanceToast.tone === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          )}
          <span className="flex-1 leading-relaxed">{attendanceToast.text}</span>
          <button
            type="button"
            onClick={() => setAttendanceToast(null)}
            className="rounded-lg p-1 text-stone-400 hover:text-white cursor-pointer"
            aria-label="إغلاق الإشعار"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
