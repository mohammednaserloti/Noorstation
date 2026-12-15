import {
  ActiveFaultScenario,
  ControlValveId,
  CvControllerSettings,
  FluidType,
  ManifoldWellState,
  SeparatorId,
  SimulationState,
} from '../scene/types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function approach(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * clamp(rate * dt, 0, 1);
}

function createInitialManualValves(): Record<string, number> {
  const valves: Record<string, number> = {
    manifold_to_test_valve: 1.0,
    manifold_to_sep1_valve: 1.0,
    test_pd_up_bv: 1.0,
    test_pd_down_bv: 1.0,
    test_pd_bypass: 0.0,
    test_oil_train_bv1: 1.0,
    test_oil_train_bv2: 1.0,
    test_oil_train_bypass: 0.0,
    sep1_oil_train_bv1: 1.0,
    sep1_oil_train_bv2: 1.0,
    sep1_oil_train_bypass: 0.0,
    sep2_oil_train_bv1: 1.0,
    sep2_oil_train_bv2: 1.0,
    sep2_oil_train_bypass: 0.0,
    sep_test_gas_train_bv1: 1.0,
    sep_test_gas_train_bv2: 1.0,
    sep_test_gas_train_bypass: 0.0,
    sep_1_gas_train_bv1: 1.0,
    sep_1_gas_train_bv2: 1.0,
    sep_1_gas_train_bypass: 0.0,
    sep_2_gas_train_bv1: 1.0,
    sep_2_gas_train_bv2: 1.0,
    sep_2_gas_train_bypass: 0.0,
    pumps_gas_train_bv1: 1.0,
    pumps_gas_train_bv2: 1.0,
    pumps_gas_train_bypass: 0.0,
    pump_a_suction_valve: 1.0,
    pump_b_suction_valve: 1.0,
    pump_c_suction_valve: 1.0,
    roher_suction_valve: 0.0,
    export_line_valve: 1.0,
    scrubber_drain_valve: 0.0,
    sep_test_drain_valve: 0.0,
    sep_1_drain_valve: 0.0,
    sep_2_drain_valve: 0.0,
    sep_3_drain_valve: 0.0,
    air_tank_drain_valve: 0.0,
    air_header_valve: 1.0,
  };

  for (let w = 1; w <= 18; w++) {
    valves[`well_${w}_test_valve`] = w === 1 ? 1.0 : 0.0;
    valves[`well_${w}_s1_valve`] = w === 1 ? 0.0 : 1.0;
  }
  return valves;
}

function createInitialCvControllers(): Record<ControlValveId, CvControllerSettings> {
  return {
    test_oil_train_cv: {
      setpoint: 35.0,
      pbPct: 50,
      resetRate: 1.0,
      autoMode: true,
      manualOpening: 0.52,
      integralAcc: 0,
    },
    sep1_oil_train_cv: {
      setpoint: 35.0,
      pbPct: 50,
      resetRate: 1.0,
      autoMode: true,
      manualOpening: 0.58,
      integralAcc: 0,
    },
    sep2_oil_train_cv: {
      setpoint: 35.0,
      pbPct: 50,
      resetRate: 1.0,
      autoMode: true,
      manualOpening: 0.6,
      integralAcc: 0,
    },
    sep_test_gas_train_cv: {
      setpoint: 10.0,
      pbPct: 45,
      resetRate: 1.2,
      autoMode: true,
      manualOpening: 0.48,
      integralAcc: 0,
    },
    sep_1_gas_train_cv: {
      setpoint: 10.0,
      pbPct: 45,
      resetRate: 1.2,
      autoMode: true,
      manualOpening: 0.5,
      integralAcc: 0,
    },
    sep_2_gas_train_cv: {
      setpoint: 5.0,
      pbPct: 45,
      resetRate: 1.2,
      autoMode: true,
      manualOpening: 0.52,
      integralAcc: 0,
    },
    pumps_gas_cv: {
      setpoint: 15.0,
      pbPct: 50,
      resetRate: 1.0,
      autoMode: true,
      manualOpening: 0.45,
      integralAcc: 0,
    },
  };
}

function createInitialWells(): ManifoldWellState[] {
  return Array.from({ length: 18 }, (_, i) => ({
    wellNumber: i + 1,
    isoValveOpen: true,
    route: i === 0 ? 'test' : 'prod',
    testValveOpen: i === 0 ? 1.0 : 0.0,
    s1ValveOpen: i === 0 ? 0.0 : 1.0,
  }));
}

export const STATION_STORAGE_KEY = 'noor_simu_station_state_v1';

function createInitialCvMotion(): Record<ControlValveId, number> {
  return {
    test_oil_train_cv: 0,
    sep1_oil_train_cv: 0,
    sep2_oil_train_cv: 0,
    sep_test_gas_train_cv: 0,
    sep_1_gas_train_cv: 0,
    sep_2_gas_train_cv: 0,
    pumps_gas_cv: 0,
  };
}

export function createInitialSimulationState(): SimulationState {
  return {
    running: true,
    speed: 1,
    simTimeSec: 0,
    testActive: true,
    manifoldToTestOpen: true,
    manifoldToSep1Open: true,
    wells: createInitialWells(),
    manualValves: createInitialManualValves(),
    cvControllers: createInitialCvControllers(),
    cvMotion: createInitialCvMotion(),
    instrumentAirOk: true,
    airHeaderValveOpen: true,
    powerOk: true,
    activeElecComp: 'a',
    dieselRunning: false,
    generatorsRunning: { a: true, b: false },
    airTankBar: 6.2,
    airTankDrainOpen: false,
    scrubberDrainOpen: false,
    sumpPumpRunning: true,
    highFlareLit: true,
    lowFlareLit: true,
    pumpsRunning: { a: true, b: true, c: true },
    pumpsTrippedByLowLevel: false,
    pumpsGasCvOpening: 0.45,
    pumpsGasSignalPsi: 8.4,
    testPdUpOpen: true,
    testPdDownOpen: true,
    testPdBypassOpen: false,
    testPdTotalM3: 42815,
    testPdRateM3h: 14.0,
    exportTotalM3: 184920,
    exportRateM3h: 65.0,
    highFlareLoad: 0.72,
    lowFlareLoad: 0.65,
    sumpLevel: 0.35,
    valveTrains: {
      test_oil: { upBlockOpen: true, downBlockOpen: true, bypassOpen: false, manualCvOverride: null },
      sep1_oil: { upBlockOpen: true, downBlockOpen: true, bypassOpen: false, manualCvOverride: null },
      sep2_oil: { upBlockOpen: true, downBlockOpen: true, bypassOpen: false, manualCvOverride: null },
      test_gas: { upBlockOpen: true, downBlockOpen: true, bypassOpen: false, manualCvOverride: null },
      sep1_gas: { upBlockOpen: true, downBlockOpen: true, bypassOpen: false, manualCvOverride: null },
      sep2_gas: { upBlockOpen: true, downBlockOpen: true, bypassOpen: false, manualCvOverride: null },
      pumps_gas: { upBlockOpen: true, downBlockOpen: true, bypassOpen: false, manualCvOverride: null },
    },
    separators: {
      sep_test: {
        id: 'sep_test',
        level: 35.0,
        pressure: 10.0,
        temp: 46.0,
        oilInFlow: 14.0,
        oilOutFlow: 14.0,
        gasOutFlow: 0.7,
        oilCvOpening: 0.52,
        gasCvOpening: 0.48,
        levelSignalPsi: 9.2,
        gasSignalPsi: 9.2,
        levelSetpoint: 35.0,
        pressureSetpoint: 10.0,
        gaugeGlassOpen: true,
        floatIsolated: false,
        floatTopValveOpen: true,
        floatBottomValveOpen: true,
        floatDrainOpen: false,
        floatLevel: 35.0,
        drainOpen: false,
        psvSetPressure: 12.0,
        psvOpen: false,
        carryOverActive: false,
        blowByActive: false,
        emptyAlarmActive: false,
      },
      sep_1: {
        id: 'sep_1',
        level: 35.0,
        pressure: 10.0,
        temp: 45.0,
        oilInFlow: 65.0,
        oilOutFlow: 65.0,
        gasOutFlow: 1.0,
        oilCvOpening: 0.58,
        gasCvOpening: 0.5,
        levelSignalPsi: 10.0,
        gasSignalPsi: 9.0,
        levelSetpoint: 35.0,
        pressureSetpoint: 10.0,
        gaugeGlassOpen: true,
        floatIsolated: false,
        floatTopValveOpen: true,
        floatBottomValveOpen: true,
        floatDrainOpen: false,
        floatLevel: 35.0,
        drainOpen: false,
        psvSetPressure: 12.0,
        psvOpen: false,
        carryOverActive: false,
        blowByActive: false,
        emptyAlarmActive: false,
      },
      sep_2: {
        id: 'sep_2',
        level: 35.0,
        pressure: 5.0,
        temp: 41.0,
        oilInFlow: 65.0,
        oilOutFlow: 65.0,
        gasOutFlow: 0.85,
        oilCvOpening: 0.6,
        gasCvOpening: 0.52,
        levelSignalPsi: 10.2,
        gasSignalPsi: 8.8,
        levelSetpoint: 35.0,
        pressureSetpoint: 5.0,
        gaugeGlassOpen: true,
        floatIsolated: false,
        floatTopValveOpen: true,
        floatBottomValveOpen: true,
        floatDrainOpen: false,
        floatLevel: 35.0,
        drainOpen: false,
        psvSetPressure: 7.0,
        psvOpen: false,
        carryOverActive: false,
        blowByActive: false,
        emptyAlarmActive: false,
      },
      sep_3: {
        id: 'sep_3',
        level: 15.0,
        pressure: 0.0,
        temp: 36.0,
        oilInFlow: 65.0,
        oilOutFlow: 65.0,
        gasOutFlow: 0.55,
        oilCvOpening: 0.45,
        gasCvOpening: 0,
        levelSignalPsi: 8.4,
        gasSignalPsi: 0,
        levelSetpoint: 15.0,
        pressureSetpoint: 0.0,
        gaugeGlassOpen: true,
        floatIsolated: false,
        floatTopValveOpen: true,
        floatBottomValveOpen: true,
        floatDrainOpen: false,
        floatLevel: 15.0,
        drainOpen: false,
        psvSetPressure: 2.0,
        psvOpen: false,
        carryOverActive: false,
        blowByActive: false,
        emptyAlarmActive: false,
      },
    },
    activeFault: 'none',
    faultResolvedReport: null,
  };
}

export function saveSimulationState(sim: SimulationState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const payload = {
      v: 1,
      testActive: sim.testActive,
      manifoldToTestOpen: sim.manifoldToTestOpen,
      manifoldToSep1Open: sim.manifoldToSep1Open,
      manualValves: sim.manualValves,
      cvControllers: sim.cvControllers,
      instrumentAirOk: sim.instrumentAirOk,
      airHeaderValveOpen: sim.airHeaderValveOpen,
      powerOk: sim.powerOk,
      activeElecComp: sim.activeElecComp,
      dieselRunning: sim.dieselRunning,
      generatorsRunning: sim.generatorsRunning,
      airTankBar: sim.airTankBar,
      airTankDrainOpen: sim.airTankDrainOpen,
      scrubberDrainOpen: sim.scrubberDrainOpen,
      sumpPumpRunning: sim.sumpPumpRunning,
      highFlareLit: sim.highFlareLit,
      lowFlareLit: sim.lowFlareLit,
      pumpsRunning: sim.pumpsRunning,
      pumpsTrippedByLowLevel: sim.pumpsTrippedByLowLevel,
      pumpsGasCvOpening: sim.pumpsGasCvOpening,
      pumpsGasSignalPsi: sim.pumpsGasSignalPsi,
      testPdUpOpen: sim.testPdUpOpen,
      testPdDownOpen: sim.testPdDownOpen,
      testPdBypassOpen: sim.testPdBypassOpen,
      testPdTotalM3: sim.testPdTotalM3,
      exportTotalM3: sim.exportTotalM3,
      sumpLevel: sim.sumpLevel,
      separators: sim.separators,
      speed: sim.speed,
    };
    window.localStorage.setItem(STATION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function loadSimulationState(): SimulationState {
  const base = createInitialSimulationState();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return base;
    const raw = window.localStorage.getItem(STATION_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<SimulationState>;
    if (!parsed || typeof parsed !== 'object') return base;

    const mergedManual = { ...base.manualValves, ...(parsed.manualValves || {}) };
    const mergedCv = { ...base.cvControllers };
    if (parsed.cvControllers) {
      (Object.keys(base.cvControllers) as ControlValveId[]).forEach((k) => {
        if (parsed.cvControllers?.[k]) {
          mergedCv[k] = { ...base.cvControllers[k], ...parsed.cvControllers[k] };
        }
      });
    }
    const mergedSeps = { ...base.separators };
    if (parsed.separators) {
      (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).forEach((sid) => {
        if (parsed.separators?.[sid]) {
          mergedSeps[sid] = { ...base.separators[sid], ...parsed.separators[sid] };
        }
      });
    }

    let restored: SimulationState = {
      ...base,
      testActive: parsed.testActive ?? base.testActive,
      manifoldToTestOpen: parsed.manifoldToTestOpen ?? base.manifoldToTestOpen,
      manifoldToSep1Open: parsed.manifoldToSep1Open ?? base.manifoldToSep1Open,
      manualValves: mergedManual,
      cvControllers: mergedCv,
      instrumentAirOk: parsed.instrumentAirOk ?? base.instrumentAirOk,
      airHeaderValveOpen: parsed.airHeaderValveOpen ?? base.airHeaderValveOpen,
      powerOk: parsed.powerOk ?? base.powerOk,
      activeElecComp: parsed.activeElecComp ?? base.activeElecComp,
      dieselRunning: parsed.dieselRunning ?? base.dieselRunning,
      generatorsRunning: parsed.generatorsRunning
        ? { ...base.generatorsRunning, ...parsed.generatorsRunning }
        : base.generatorsRunning,
      airTankBar: typeof parsed.airTankBar === 'number' ? clamp(parsed.airTankBar, 0, 7) : base.airTankBar,
      airTankDrainOpen: parsed.airTankDrainOpen ?? base.airTankDrainOpen,
      scrubberDrainOpen: parsed.scrubberDrainOpen ?? base.scrubberDrainOpen,
      sumpPumpRunning: parsed.sumpPumpRunning ?? base.sumpPumpRunning,
      highFlareLit: parsed.highFlareLit ?? base.highFlareLit,
      lowFlareLit: parsed.lowFlareLit ?? base.lowFlareLit,
      pumpsRunning: parsed.pumpsRunning
        ? { ...base.pumpsRunning, ...parsed.pumpsRunning }
        : base.pumpsRunning,
      pumpsTrippedByLowLevel: parsed.pumpsTrippedByLowLevel ?? false,
      pumpsGasCvOpening:
        typeof parsed.pumpsGasCvOpening === 'number' ? clamp(parsed.pumpsGasCvOpening, 0, 1) : base.pumpsGasCvOpening,
      pumpsGasSignalPsi:
        typeof parsed.pumpsGasSignalPsi === 'number' ? clamp(parsed.pumpsGasSignalPsi, 0, 15) : base.pumpsGasSignalPsi,
      testPdUpOpen: parsed.testPdUpOpen ?? base.testPdUpOpen,
      testPdDownOpen: parsed.testPdDownOpen ?? base.testPdDownOpen,
      testPdBypassOpen: parsed.testPdBypassOpen ?? base.testPdBypassOpen,
      testPdTotalM3: typeof parsed.testPdTotalM3 === 'number' ? parsed.testPdTotalM3 : base.testPdTotalM3,
      exportTotalM3: typeof parsed.exportTotalM3 === 'number' ? parsed.exportTotalM3 : base.exportTotalM3,
      sumpLevel: typeof parsed.sumpLevel === 'number' ? clamp(parsed.sumpLevel, 0.05, 0.95) : base.sumpLevel,
      separators: mergedSeps,
      speed: parsed.speed === 2 || parsed.speed === 4 ? parsed.speed : 1,
    };

    // Re-sync derived valve train & well flags from merged manualValves
    Object.keys(mergedManual).forEach((vid) => {
      restored = setManualValveOpening(restored, vid, mergedManual[vid]);
    });
    return restored;
  } catch {
    return base;
  }
}

export function clearSavedSimulationState(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STATION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function setSeparatorFloatValve(
  prev: SimulationState,
  sepId: SeparatorId,
  valve: 'top' | 'bottom' | 'drain',
  open: boolean,
): SimulationState {
  const s = prev.separators[sepId];
  const floatTopValveOpen = valve === 'top' ? open : s.floatTopValveOpen;
  const floatBottomValveOpen = valve === 'bottom' ? open : s.floatBottomValveOpen;
  const floatDrainOpen = valve === 'drain' ? open : s.floatDrainOpen;
  const floatIsolated = !floatTopValveOpen && !floatBottomValveOpen;

  const levelCvId: ControlValveId =
    sepId === 'sep_test'
      ? 'test_oil_train_cv'
      : sepId === 'sep_1'
        ? 'sep1_oil_train_cv'
        : sepId === 'sep_2'
          ? 'sep2_oil_train_cv'
          : 'pumps_gas_cv';

  // When both isolation valves are reopened (and drain closed), clear calibration integral windup
  // so the control valve reacts immediately to the true float chamber level.
  const restoredToService = floatTopValveOpen && floatBottomValveOpen && !floatDrainOpen;
  const updatedCv = restoredToService
    ? {
        ...prev.cvControllers[levelCvId],
        integralAcc: 0,
      }
    : prev.cvControllers[levelCvId];

  return {
    ...prev,
    cvControllers: {
      ...prev.cvControllers,
      [levelCvId]: updatedCv,
    },
    separators: {
      ...prev.separators,
      [sepId]: {
        ...s,
        floatTopValveOpen,
        floatBottomValveOpen,
        floatDrainOpen,
        floatIsolated,
      },
    },
  };
}

export function applyCalibrationToController(
  prev: SimulationState,
  cvId: ControlValveId,
  params: { zeroShift: number; spanScale: number; resetTrim?: number },
): SimulationState {
  const curr = prev.cvControllers[cvId];
  return {
    ...prev,
    cvControllers: {
      ...prev.cvControllers,
      [cvId]: {
        ...curr,
        autoMode: true,
        integralAcc: 0,
        calZeroOffset: clamp(params.zeroShift, -3.5, 3.5),
        calSpanScale: clamp(params.spanScale, 0.65, 1.35),
        calResetTrim: clamp(params.resetTrim ?? 0, -1.5, 1.5),
      },
    },
  };
}

export function applyPositionerTuning(
  prev: SimulationState,
  cvId: ControlValveId,
  params: { zeroShift: number; spanScale: number; resetTrim?: number },
): SimulationState {
  const curr = prev.cvControllers[cvId];
  return {
    ...prev,
    cvControllers: {
      ...prev.cvControllers,
      [cvId]: {
        ...curr,
        posZeroOffset: clamp(params.zeroShift, -3.5, 3.5),
        posSpanScale: clamp(params.spanScale, 0.65, 1.35),
        posResetTrim: clamp(params.resetTrim ?? 0, -1.5, 1.5),
      },
    },
  };
}

export function fillSeparatorFloatWithGasoil(
  prev: SimulationState,
  sepId: SeparatorId,
  targetLevel = 60,
): SimulationState {
  const s = prev.separators[sepId];
  if (s.floatDrainOpen) return prev;
  return {
    ...prev,
    separators: {
      ...prev.separators,
      [sepId]: {
        ...s,
        floatLevel: clamp(targetLevel, 0, 60),
      },
    },
  };
}

export function setManualValveOpening(
  prev: SimulationState,
  valveId: string,
  rawOpening: number,
): SimulationState {
  const opening = clamp(rawOpening, 0, 1);
  const isOpen = opening > 0.04;
  const next: SimulationState = {
    ...prev,
    manualValves: {
      ...prev.manualValves,
      [valveId]: opening,
    },
    wells: prev.wells.map((w) => ({ ...w })),
    valveTrains: {
      test_oil: { ...prev.valveTrains.test_oil },
      sep1_oil: { ...prev.valveTrains.sep1_oil },
      sep2_oil: { ...prev.valveTrains.sep2_oil },
      test_gas: { ...prev.valveTrains.test_gas },
      sep1_gas: { ...prev.valveTrains.sep1_gas },
      sep2_gas: { ...prev.valveTrains.sep2_gas },
      pumps_gas: { ...prev.valveTrains.pumps_gas },
    },
    separators: {
      sep_test: { ...prev.separators.sep_test },
      sep_1: { ...prev.separators.sep_1 },
      sep_2: { ...prev.separators.sep_2 },
      sep_3: { ...prev.separators.sep_3 },
    },
  };

  // Sync Manifold Well valves
  const wellMatch = valveId.match(/^well_(\d+)_(test|s1)_valve$/);
  if (wellMatch) {
    const wellNo = Number(wellMatch[1]);
    const branch = wellMatch[2];
    next.wells = next.wells.map((w) => {
      if (w.wellNumber !== wellNo) return w;
      const testValveOpen = branch === 'test' ? opening : w.testValveOpen;
      const s1ValveOpen = branch === 's1' ? opening : w.s1ValveOpen;
      const isoValveOpen = testValveOpen > 0.04 || s1ValveOpen > 0.04;
      const route = testValveOpen > 0.04 ? 'test' : s1ValveOpen > 0.04 ? 'prod' : 'closed';
      return { ...w, testValveOpen, s1ValveOpen, isoValveOpen, route };
    });
    return next;
  }

  // Sync Manifold Header Valves
  if (valveId === 'manifold_to_test_valve') next.manifoldToTestOpen = isOpen;
  if (valveId === 'manifold_to_sep1_valve') next.manifoldToSep1Open = isOpen;

  // Sync Test PD Meter Valves
  if (valveId === 'test_pd_up_bv') next.testPdUpOpen = isOpen;
  if (valveId === 'test_pd_down_bv') next.testPdDownOpen = isOpen;
  if (valveId === 'test_pd_bypass') next.testPdBypassOpen = isOpen;

  // Sync Air Header & Drains
  if (valveId === 'air_header_valve') {
    next.airHeaderValveOpen = isOpen;
    if (isOpen) next.instrumentAirOk = true;
  }
  if (valveId === 'air_tank_drain_valve') next.airTankDrainOpen = isOpen;
  if (valveId === 'scrubber_drain_valve') next.scrubberDrainOpen = isOpen;
  if (valveId === 'sep_test_drain_valve') next.separators.sep_test.drainOpen = isOpen;
  if (valveId === 'sep_1_drain_valve') next.separators.sep_1.drainOpen = isOpen;
  if (valveId === 'sep_2_drain_valve') next.separators.sep_2.drainOpen = isOpen;
  if (valveId === 'sep_3_drain_valve') next.separators.sep_3.drainOpen = isOpen;

  // Sync Valve Train Block / Bypass Valves
  const trainPrefixes: [string, keyof SimulationState['valveTrains']][] = [
    ['test_oil_train_', 'test_oil'],
    ['sep1_oil_train_', 'sep1_oil'],
    ['sep2_oil_train_', 'sep2_oil'],
    ['sep_test_gas_train_', 'test_gas'],
    ['sep_1_gas_train_', 'sep1_gas'],
    ['sep_2_gas_train_', 'sep2_gas'],
    ['pumps_gas_train_', 'pumps_gas'],
  ];
  for (const [prefix, key] of trainPrefixes) {
    if (valveId === `${prefix}bv1`) next.valveTrains[key].upBlockOpen = isOpen;
    if (valveId === `${prefix}bv2`) next.valveTrains[key].downBlockOpen = isOpen;
    if (valveId === `${prefix}bypass`) next.valveTrains[key].bypassOpen = isOpen;
  }

  return next;
}

export function updateCvController(
  prev: SimulationState,
  cvId: ControlValveId,
  patch: Partial<CvControllerSettings>,
): SimulationState {
  const updatedCtrl: CvControllerSettings = {
    ...prev.cvControllers[cvId],
    ...patch,
  };
  const next: SimulationState = {
    ...prev,
    cvControllers: {
      ...prev.cvControllers,
      [cvId]: updatedCtrl,
    },
    valveTrains: {
      ...prev.valveTrains,
      test_oil: { ...prev.valveTrains.test_oil },
      sep1_oil: { ...prev.valveTrains.sep1_oil },
      sep2_oil: { ...prev.valveTrains.sep2_oil },
      test_gas: { ...prev.valveTrains.test_gas },
      sep1_gas: { ...prev.valveTrains.sep1_gas },
      sep2_gas: { ...prev.valveTrains.sep2_gas },
      pumps_gas: { ...prev.valveTrains.pumps_gas },
    },
    separators: {
      sep_test: { ...prev.separators.sep_test },
      sep_1: { ...prev.separators.sep_1 },
      sep_2: { ...prev.separators.sep_2 },
      sep_3: { ...prev.separators.sep_3 },
    },
  };

  const trainMap: Record<ControlValveId, keyof SimulationState['valveTrains']> = {
    test_oil_train_cv: 'test_oil',
    sep1_oil_train_cv: 'sep1_oil',
    sep2_oil_train_cv: 'sep2_oil',
    sep_test_gas_train_cv: 'test_gas',
    sep_1_gas_train_cv: 'sep1_gas',
    sep_2_gas_train_cv: 'sep2_gas',
    pumps_gas_cv: 'pumps_gas',
  };
  const trainKey = trainMap[cvId];
  next.valveTrains[trainKey].manualCvOverride = updatedCtrl.autoMode
    ? null
    : clamp(updatedCtrl.manualOpening, 0, 1);

  if (cvId === 'test_oil_train_cv') next.separators.sep_test.levelSetpoint = updatedCtrl.setpoint;
  if (cvId === 'sep1_oil_train_cv') next.separators.sep_1.levelSetpoint = updatedCtrl.setpoint;
  if (cvId === 'sep2_oil_train_cv') next.separators.sep_2.levelSetpoint = updatedCtrl.setpoint;
  if (cvId === 'pumps_gas_cv') next.separators.sep_3.levelSetpoint = updatedCtrl.setpoint;
  if (cvId === 'sep_test_gas_train_cv') next.separators.sep_test.pressureSetpoint = updatedCtrl.setpoint;
  if (cvId === 'sep_1_gas_train_cv') next.separators.sep_1.pressureSetpoint = updatedCtrl.setpoint;
  if (cvId === 'sep_2_gas_train_cv') next.separators.sep_2.pressureSetpoint = updatedCtrl.setpoint;

  return next;
}

export function injectFaultScenario(
  prev: SimulationState,
  scenario: Exclude<ActiveFaultScenario, 'none'>,
): SimulationState {
  let base = createInitialSimulationState();
  base.running = true;
  base.speed = prev.speed;
  base.activeFault = scenario;
  base.faultResolvedReport = null;

  if (scenario === 'carry_over') {
    // Downstream manual gate valve on S1 oil line is CLOSED (0%), blocking oil drainage!
    // Level rises above 51/60 -> Carry Over with black gas exiting S1 & black High Flare smoke!
    base = setManualValveOpening(base, 'sep1_oil_train_bv2', 0.0);
    base.separators.sep_1.level = 54.5;
    base.separators.sep_1.oilCvOpening = 0.92;
    base.separators.sep_1.oilOutFlow = 0.0;
    base.separators.sep_1.carryOverActive = true;
  } else if (scenario === 'gas_blow_by') {
    // S1 oil manual Bypass valve is wide OPEN (100%), over-draining S1 below 6/60 -> Gas Blow-by into S2!
    base = setManualValveOpening(base, 'sep1_oil_train_bypass', 1.0);
    base.separators.sep_1.level = 4.2;
    base.separators.sep_1.blowByActive = true;
    base.separators.sep_2.pressure = 6.7;
  } else if (scenario === 'air_loss') {
    // Air header manual valve from Vertical Air Tank is CLOSED (0%), starving instrument air!
    base = setManualValveOpening(base, 'air_header_valve', 0.0);
    base.instrumentAirOk = false;
    base.airHeaderValveOpen = false;
    base.airTankBar = 0.5;
  } else if (scenario === 'overpressure_psv') {
    // S1 gas outlet manual block valve is CLOSED (0%), trapping gas until PSV lifts at 12 kg/cm²!
    base = setManualValveOpening(base, 'sep_1_gas_train_bv2', 0.0);
    base.separators.sep_1.pressure = 12.35;
    base.separators.sep_1.psvOpen = true;
    base.separators.sep_1.gasCvOpening = 0.95;
    base.highFlareLoad = 1.48;
  } else if (scenario === 'pump_export_block') {
    // Export line manual valve is CLOSED (0%), blocking S3 pump discharge -> S3 Carry Over to Low Flare!
    base = setManualValveOpening(base, 'export_line_valve', 0.0);
    base.exportRateM3h = 0;
    base.separators.sep_3.oilOutFlow = 0;
    base.separators.sep_3.level = 53.2;
    base.separators.sep_3.carryOverActive = true;
    base.lowFlareLoad = 1.35;
  } else if (scenario === 'power_blackout') {
    // Main electrical switchgear / Generator A trips off -> electric compressors stop and air pressure fails!
    base.powerOk = false;
    base.generatorsRunning = { a: false, b: false };
    base.dieselRunning = false;
    base.airTankBar = 1.05;
  }

  return base;
}

export function stepSimulation(prev: SimulationState, rawDt: number): SimulationState {
  if (!prev.running || rawDt <= 0) return prev;
  const dt = Math.min(0.25, rawDt) * prev.speed;

  const next: SimulationState = {
    ...prev,
    simTimeSec: prev.simTimeSec + dt,
    manualValves: { ...prev.manualValves },
    cvControllers: {
      test_oil_train_cv: { ...prev.cvControllers.test_oil_train_cv },
      sep1_oil_train_cv: { ...prev.cvControllers.sep1_oil_train_cv },
      sep2_oil_train_cv: { ...prev.cvControllers.sep2_oil_train_cv },
      sep_test_gas_train_cv: { ...prev.cvControllers.sep_test_gas_train_cv },
      sep_1_gas_train_cv: { ...prev.cvControllers.sep_1_gas_train_cv },
      sep_2_gas_train_cv: { ...prev.cvControllers.sep_2_gas_train_cv },
      pumps_gas_cv: { ...prev.cvControllers.pumps_gas_cv },
    },
    cvMotion: createInitialCvMotion(),
    wells: prev.wells.map((w) => ({ ...w })),
    pumpsRunning: { ...prev.pumpsRunning },
    generatorsRunning: { ...prev.generatorsRunning },
    valveTrains: {
      test_oil: { ...prev.valveTrains.test_oil },
      sep1_oil: { ...prev.valveTrains.sep1_oil },
      sep2_oil: { ...prev.valveTrains.sep2_oil },
      test_gas: { ...prev.valveTrains.test_gas },
      sep1_gas: { ...prev.valveTrains.sep1_gas },
      sep2_gas: { ...prev.valveTrains.sep2_gas },
      pumps_gas: { ...prev.valveTrains.pumps_gas },
    },
    separators: {
      sep_test: { ...prev.separators.sep_test },
      sep_1: { ...prev.separators.sep_1 },
      sep_2: { ...prev.separators.sep_2 },
      sep_3: { ...prev.separators.sep_3 },
    },
  };

  const getValveOpen = (id: string, fallback = 1): number =>
    next.manualValves[id] !== undefined ? clamp(next.manualValves[id], 0, 1) : fallback;

  // 1. Electrical & Instrument Air System (Air Tank Drain bleeds tank independently!)
  const hasGridOrGen = prev.powerOk && (prev.generatorsRunning.a || prev.generatorsRunning.b);
  const compRunning = prev.instrumentAirOk && (hasGridOrGen || prev.dieselRunning);
  const airHeaderOpenAmt = getValveOpen('air_header_valve', prev.airHeaderValveOpen ? 1 : 0);
  const airDrainAmt = getValveOpen('air_tank_drain_valve', prev.airTankDrainOpen ? 1 : 0);
  next.airTankDrainOpen = airDrainAmt > 0.04;
  next.airHeaderValveOpen = airHeaderOpenAmt > 0.04;

  if (!compRunning) {
    // When compressors are stopped, open drain bleeds tank much faster all the way to 0 bar!
    const leakRate = airDrainAmt > 0.04 ? 0.45 + airDrainAmt * 1.35 : 0.18;
    next.airTankBar = clamp(prev.airTankBar - leakRate * dt, 0, 7.0);
  } else {
    const targetBar = clamp(6.2 - airDrainAmt * 4.4, 1.3, 6.4);
    next.airTankBar = approach(prev.airTankBar, targetBar, airDrainAmt > 0.2 ? 1.8 : 2.2, dt);
  }

  const airUsable = next.airTankBar > 1.4 && prev.instrumentAirOk && airHeaderOpenAmt > 0.15;
  const airRatio = airUsable
    ? clamp((next.airTankBar - 1.2) / 4.2, 0.2, 1.0) * clamp(0.4 + airHeaderOpenAmt * 0.6, 0, 1)
    : 0;

  // 2. Manifold 18 Wells Flow Calculation (each well has Test valve & S1 valve)
  let totalTestWellsEquiv = 0;
  let totalS1WellsEquiv = 0;
  for (const w of next.wells) {
    const tOpen = getValveOpen(`well_${w.wellNumber}_test_valve`, w.testValveOpen);
    const sOpen = getValveOpen(`well_${w.wellNumber}_s1_valve`, w.s1ValveOpen);
    w.testValveOpen = tOpen;
    w.s1ValveOpen = sOpen;
    w.isoValveOpen = tOpen > 0.04 || sOpen > 0.04;
    w.route = tOpen > 0.04 ? 'test' : sOpen > 0.04 ? 'prod' : 'closed';
    totalTestWellsEquiv += tOpen;
    totalS1WellsEquiv += sOpen;
  }

  const ripple = Math.sin(next.simTimeSec * 0.45) * 0.8;
  const manTestOpen = getValveOpen('manifold_to_test_valve', next.manifoldToTestOpen ? 1 : 0);
  const manSep1Open = getValveOpen('manifold_to_sep1_valve', next.manifoldToSep1Open ? 1 : 0);

  const testFeed =
    next.testActive && manTestOpen > 0.04 && totalTestWellsEquiv > 0.04
      ? (totalTestWellsEquiv * 14.0 + ripple * 0.2) * manTestOpen
      : 0;
  const directToSep1 =
    manSep1Open > 0.04 && totalS1WellsEquiv > 0.04
      ? Math.max(4, totalS1WellsEquiv * 3.0 + ripple * 0.5) * manSep1Open
      : 0;

  // Helper to compute PI pneumatic loop command from Setpoint, PB%, Reset & Calibration Trim
  const computeLoopOutput = (
    cvId: ControlValveId,
    measuredVal: number,
    baseBias: number,
    baseSpanScale: number,
    freezeIntegral = false,
  ): number => {
    const ctrl = next.cvControllers[cvId];
    const err = measuredVal - ctrl.setpoint;
    const calSpan = ctrl.calSpanScale ?? 1.0;
    const calOffsetFrac = ((ctrl.calZeroOffset ?? 0) + (ctrl.calResetTrim ?? 0)) / 12;
    const propGain = (100 / Math.max(8, ctrl.pbPct)) * baseSpanScale * calSpan;
    const pTerm = err * propGain;

    if (!freezeIntegral) {
      if (ctrl.resetRate > 0) {
        ctrl.integralAcc = clamp(
          ctrl.integralAcc + err * ctrl.resetRate * baseSpanScale * 0.18 * dt,
          -0.65,
          0.55,
        );
      } else {
        ctrl.integralAcc = approach(ctrl.integralAcc, 0, 0.5, dt);
      }
    }

    const hunting =
      ctrl.pbPct < 18
        ? Math.sin(next.simTimeSec * 5.2) * ((18 - ctrl.pbPct) / 18) * 0.28
        : 0;

    return clamp(baseBias + pTerm + ctrl.integralAcc + calOffsetFrac + hunting, 0.0, 1.0);
  };

  // Positioner 3582 mechanical stroke transform: affects the valve live even outside calibration
  const applyPositionerCurve = (sigFrac: number, ctrl: CvControllerSettings): number => {
    const posZero = ctrl.posZeroOffset ?? 0;
    const posSpan = ctrl.posSpanScale ?? 1.0;
    const posReset = ctrl.posResetTrim ?? 0;
    const sigPct = clamp(sigFrac * 100, 0, 100);
    return clamp(20 + (sigPct - 20) * posSpan + posZero * 10 + posReset * 8, 0, 100) / 100;
  };

  // Helper to update a separator
  const updateStage = (
    id: 'sep_test' | 'sep_1' | 'sep_2',
    oilTrainKey: 'test_oil' | 'sep1_oil' | 'sep2_oil',
    gasTrainKey: 'test_gas' | 'sep1_gas' | 'sep2_gas',
    oilCvId: ControlValveId,
    gasCvId: ControlValveId,
    oilIn: number,
    maxOutFlow: number,
    active: boolean,
  ) => {
    const s = next.separators[id];
    const prevOilCv = s.oilCvOpening;
    const prevGasCv = s.gasCvOpening;
    const oilTrain = next.valveTrains[oilTrainKey];
    const gasTrain = next.valveTrains[gasTrainKey];
    const oilPrefix = `${oilTrainKey}_train_`;
    const gasPrefix =
      id === 'sep_test'
        ? 'sep_test_gas_train_'
        : id === 'sep_1'
          ? 'sep_1_gas_train_'
          : 'sep_2_gas_train_';

    s.oilInFlow = oilIn;
    s.levelSetpoint = next.cvControllers[oilCvId].setpoint;
    s.pressureSetpoint = next.cvControllers[gasCvId].setpoint;

    const oilBv1 = getValveOpen(`${oilPrefix}bv1`, oilTrain.upBlockOpen ? 1 : 0);
    const oilBv2 = getValveOpen(`${oilPrefix}bv2`, oilTrain.downBlockOpen ? 1 : 0);
    const oilByp = getValveOpen(`${oilPrefix}bypass`, oilTrain.bypassOpen ? 1 : 0);
    const oilBlocksFactor = Math.min(oilBv1, oilBv2);

    const gasBv1 = getValveOpen(`${gasPrefix}bv1`, gasTrain.upBlockOpen ? 1 : 0);
    const gasBv2 = getValveOpen(`${gasPrefix}bv2`, gasTrain.downBlockOpen ? 1 : 0);
    const gasByp = getValveOpen(`${gasPrefix}bypass`, gasTrain.bypassOpen ? 1 : 0);
    const gasBlocksFactor = Math.min(gasBv1, gasBv2);

    const oilCtrl = next.cvControllers[oilCvId];
    const gasCtrl = next.cvControllers[gasCvId];

    // Float Chamber (طوافة) independent level physics!
    s.floatIsolated = !s.floatTopValveOpen && !s.floatBottomValveOpen;
    if (s.floatTopValveOpen && s.floatBottomValveOpen) {
      if (s.floatDrainOpen) {
        s.floatLevel = approach(s.floatLevel, Math.max(0, s.level * 0.55 - 4), 4.0, dt);
      } else {
        s.floatLevel = approach(s.floatLevel, s.level, 6.5, dt);
      }
    } else if (s.floatIsolated) {
      if (s.floatDrainOpen) {
        s.floatLevel = Math.max(0, s.floatLevel - 28.0 * dt);
      }
    } else {
      // One isolation valve closed: if drain open, slowly empties; otherwise drifts slowly
      if (s.floatDrainOpen) {
        s.floatLevel = Math.max(0, s.floatLevel - 16.0 * dt);
      } else if (s.floatBottomValveOpen) {
        s.floatLevel = approach(s.floatLevel, s.level, 1.8, dt);
      }
    }

    const floatInCalTest =
      s.floatIsolated || s.floatDrainOpen || !s.floatTopValveOpen || !s.floatBottomValveOpen;

    if (!airUsable) {
      s.levelSignalPsi = approach(s.levelSignalPsi, 0, 3.2, dt);
      s.gasSignalPsi = approach(s.gasSignalPsi, 0, 3.2, dt);
      s.oilCvOpening = approach(s.oilCvOpening, 0, 3.2, dt);
      s.gasCvOpening = approach(s.gasCvOpening, 1.0, 3.2, dt);
    } else if (!active) {
      s.levelSignalPsi = approach(s.levelSignalPsi, 3.0, 1.5, dt);
      s.gasSignalPsi = approach(s.gasSignalPsi, 9.0, 1.5, dt);
      s.oilCvOpening = approach(s.oilCvOpening, applyPositionerCurve(0, oilCtrl), 1.8, dt);
      s.gasCvOpening = approach(s.gasCvOpening, applyPositionerCurve(0.25, gasCtrl), 1.5, dt);
    } else {
      // Level controller reads s.floatLevel (NOT main separator level!) -> Positioner -> ATO Oil CV
      if (!oilCtrl.autoMode || oilTrain.manualCvOverride !== null) {
        const manualCmd = oilTrain.manualCvOverride ?? oilCtrl.manualOpening;
        s.levelSignalPsi = approach(s.levelSignalPsi, 3 + manualCmd * 12, 2.5, dt);
        s.oilCvOpening = approach(s.oilCvOpening, applyPositionerCurve(manualCmd, oilCtrl), 2.8, dt);
      } else {
        const desiredOilOpen =
          computeLoopOutput(oilCvId, s.floatLevel, 0.55, 0.036, floatInCalTest || oilByp > 0.1) *
          airRatio;
        const desiredLvlPsi = 3 + desiredOilOpen * 12;
        s.levelSignalPsi = approach(s.levelSignalPsi, desiredLvlPsi, 3.8, dt);
        s.oilCvOpening = approach(
          s.oilCvOpening,
          applyPositionerCurve(desiredOilOpen, oilCtrl),
          4.0,
          dt,
        );
      }

      // Pressure controller -> Positioner -> ATC Gas CV
      if (!gasCtrl.autoMode || gasTrain.manualCvOverride !== null) {
        const manualGasCmd = gasTrain.manualCvOverride ?? gasCtrl.manualOpening;
        s.gasSignalPsi = approach(
          s.gasSignalPsi,
          clamp(15 - manualGasCmd * 12, 3, 15),
          2.5,
          dt,
        );
        s.gasCvOpening = approach(
          s.gasCvOpening,
          applyPositionerCurve(manualGasCmd, gasCtrl),
          2.8,
          dt,
        );
      } else {
        const desiredGasOpen = computeLoopOutput(gasCvId, s.pressure, 0.48, 0.14, gasByp > 0.1);
        const desiredGasPsi = clamp(15 - desiredGasOpen * 12, 3, 15) * airRatio;
        s.gasSignalPsi = approach(s.gasSignalPsi, desiredGasPsi, 3.4, dt);
        s.gasCvOpening = approach(
          s.gasCvOpening,
          applyPositionerCurve(desiredGasOpen, gasCtrl),
          3.6,
          dt,
        );
      }
    }

    next.cvMotion[oilCvId] = (s.oilCvOpening - prevOilCv) / Math.max(0.001, dt);
    next.cvMotion[gasCvId] = (s.gasCvOpening - prevGasCv) / Math.max(0.001, dt);

    const effectiveOilOpening = s.oilCvOpening * oilBlocksFactor + oilByp * 1.15;
    const clampedOilOpening = clamp(effectiveOilOpening, 0, 1.65);
    const effectiveGasOpening = s.gasCvOpening * gasBlocksFactor + gasByp * 1.15;

    const drainValveOpen = getValveOpen(`${id}_drain_valve`, s.drainOpen ? 1 : 0);
    const floatTopDrainLoss =
      s.floatDrainOpen && (s.floatTopValveOpen || s.floatBottomValveOpen) ? 2.2 : 0;
    s.drainOpen = drainValveOpen > 0.04;
    const drainLoss = drainValveOpen * 4.5 + floatTopDrainLoss;

    const pdPathOpenFactor =
      id === 'sep_test'
        ? clamp(
            Math.min(
              getValveOpen('test_pd_up_bv', next.testPdUpOpen ? 1 : 0),
              getValveOpen('test_pd_down_bv', next.testPdDownOpen ? 1 : 0),
            ) + getValveOpen('test_pd_bypass', next.testPdBypassOpen ? 1 : 0),
            0,
            1,
          )
        : 1.0;

    const pressureDrive = clamp(0.35 + s.pressure / Math.max(1, s.pressureSetpoint), 0.25, 1.25);

    // Physical discharge from vessel + mass balance
    const rawOutletDemand = active ? maxOutFlow * clampedOilOpening * pdPathOpenFactor * pressureDrive : 0;
    const levelFillRate = id === 'sep_test' ? 0.068 : 0.052;
    const netOil = s.oilInFlow - rawOutletDemand - drainLoss;
    s.level = clamp(s.level + netOil * levelFillRate * dt, 0.0, 59.0);

    // If vessel empties (e.g. full oil bypass opened -> vessel drained!), liquid seal fails & clean downstream oil feed collapses!
    s.emptyAlarmActive = active && s.level <= 3.5;
    const liquidHeadFactor =
      oilByp > 0.75 && s.level <= 4.5
        ? clamp((s.level - 0.8) / 3.8, 0.04, 1.0)
        : clamp(s.level / 2.2, 0.0, 1.0);

    // Downstream oil delivery collapses when upstream is empty/blowing gas or oil outlet is shut
    s.oilOutFlow = active ? Math.min(rawOutletDemand, Math.max(s.oilInFlow * liquidHeadFactor, rawOutletDemand * liquidHeadFactor)) : 0;
    if (oilByp > 0.75 && s.level <= 4.0) {
      // Bypass remains open: gas blows by through bypass instead of building a liquid seal!
      s.level = approach(s.level, 1.2, 1.4, dt);
      s.oilOutFlow = s.oilInFlow * 0.06;
    }

    // Carry over & Gas blow-by physical flags
    s.carryOverActive = active && s.level >= 50.5;
    s.blowByActive = active && s.level <= 6.5 && clampedOilOpening > 0.35;

    // Pressure dynamics: Gas Bypass genuinely bleeds pressure below Setpoint so Gas PC closes ATC valve!
    const feedFactor = clamp(oilIn / (id === 'sep_test' ? 18.5 : 64.0), 0.08, 1.25);
    const gasIn = active ? (0.45 + feedFactor * 0.55) * (s.emptyAlarmActive ? 0.35 : 1.0) : 0.1;
    const gasVent = clamp(effectiveGasOpening, 0, 1.5) * (0.65 + s.pressure * 0.09);

    if (!airUsable && gasBlocksFactor > 0.1) {
      s.pressure = approach(s.pressure, active ? 1.2 : 0.6, 0.65, dt);
    } else if (active) {
      const carryBoost = s.carryOverActive ? 1.15 : 0;
      const blowByDrop = s.blowByActive ? -1.4 : 0;
      const bypassDrop = gasByp * s.pressureSetpoint * 0.42;
      const starvationDrop = feedFactor < 0.25 ? -s.pressureSetpoint * (0.25 - feedFactor) * 1.4 : 0;
      const gasBlocked = effectiveGasOpening < 0.08;
      const targetStageP = gasBlocked
        ? s.psvSetPressure + 0.45
        : Math.max(0.2, s.pressureSetpoint + carryBoost + blowByDrop - bypassDrop + starvationDrop);
      s.pressure = clamp(
        approach(s.pressure, targetStageP, gasBlocked ? 0.65 : 1.15, dt) +
          (gasIn - gasVent) * 0.26 * dt,
        0,
        s.psvSetPressure + 0.8,
      );
    } else {
      s.pressure = approach(s.pressure, s.pressureSetpoint * 0.92, 0.3, dt);
    }

    s.psvOpen = s.pressure >= s.psvSetPressure;
    if (s.psvOpen) {
      s.pressure = Math.max(s.psvSetPressure - 0.1, s.pressure - 0.65 * dt);
    }
    const gasEmptyFactor = s.emptyAlarmActive ? 0.15 : clamp(feedFactor, 0.05, 1.2);
    s.gasOutFlow = active
      ? clamp((effectiveGasOpening * (0.65 + s.pressure * 0.08)) * (0.35 + 0.65 * gasEmptyFactor) + (s.carryOverActive ? 0.45 : 0), 0.02, 2.0)
      : 0.02;
  };

  // Stage 0: Test Separator + Test PD Meter path
  updateStage(
    'sep_test',
    'test_oil',
    'test_gas',
    'test_oil_train_cv',
    'sep_test_gas_train_cv',
    testFeed,
    34.0,
    prev.testActive && testFeed > 0.5,
  );
  const pdUpAmt = getValveOpen('test_pd_up_bv', next.testPdUpOpen ? 1 : 0);
  const pdDownAmt = getValveOpen('test_pd_down_bv', next.testPdDownOpen ? 1 : 0);
  const pdBypAmt = getValveOpen('test_pd_bypass', next.testPdBypassOpen ? 1 : 0);
  const pdPathFactor = Math.min(pdUpAmt, pdDownAmt);
  next.testPdRateM3h = prev.testActive ? next.separators.sep_test.oilOutFlow * pdPathFactor : 0;
  next.testPdTotalM3 += (next.testPdRateM3h / 3600) * dt;
  const testOilToSep1 =
    next.separators.sep_test.oilOutFlow * clamp(pdPathFactor + pdBypAmt, 0, 1);

  // Stage 1: S1
  const sep1In = directToSep1 + testOilToSep1;
  updateStage(
    'sep_1',
    'sep1_oil',
    'sep1_gas',
    'sep1_oil_train_cv',
    'sep_1_gas_train_cv',
    sep1In,
    112.0,
    true,
  );

  // Stage 2: S2
  const s1BlowBySurge = next.separators.sep_1.blowByActive ? 1.9 : 0;
  updateStage(
    'sep_2',
    'sep2_oil',
    'sep2_gas',
    'sep2_oil_train_cv',
    'sep_2_gas_train_cv',
    next.separators.sep_1.oilOutFlow,
    110.0,
    true,
  );
  if (s1BlowBySurge > 0 && !next.separators.sep_1.emptyAlarmActive) {
    next.separators.sep_2.pressure = clamp(
      approach(next.separators.sep_2.pressure, 6.8, 1.5, dt),
      0,
      7.4,
    );
    next.separators.sep_2.gasOutFlow = clamp(next.separators.sep_2.gasOutFlow + 0.55, 0.1, 2.0);
  }

  // Stage 3: S3 (0 kg/cm2) + Masoneilan 12813 -> Pumps Gas CV (ATO)
  const sep3 = next.separators.sep_3;
  const prevPumpsGasCv = next.pumpsGasCvOpening;
  sep3.oilInFlow = next.separators.sep_2.oilOutFlow;
  sep3.levelSetpoint = next.cvControllers.pumps_gas_cv.setpoint;
  const pumpGasTrain = next.valveTrains.pumps_gas;
  const pgBv1 = getValveOpen('pumps_gas_train_bv1', pumpGasTrain.upBlockOpen ? 1 : 0);
  const pgBv2 = getValveOpen('pumps_gas_train_bv2', pumpGasTrain.downBlockOpen ? 1 : 0);
  const pgByp = getValveOpen('pumps_gas_train_bypass', pumpGasTrain.bypassOpen ? 1 : 0);
  const pumpGasBlocksFactor = Math.min(pgBv1, pgBv2);
  const pgCtrl = next.cvControllers.pumps_gas_cv;

  // S3 Float Chamber independent level physics
  sep3.floatIsolated = !sep3.floatTopValveOpen && !sep3.floatBottomValveOpen;
  if (sep3.floatTopValveOpen && sep3.floatBottomValveOpen) {
    if (sep3.floatDrainOpen) {
      sep3.floatLevel = approach(sep3.floatLevel, Math.max(0, sep3.level * 0.55 - 3), 4.0, dt);
    } else {
      sep3.floatLevel = approach(sep3.floatLevel, sep3.level, 6.5, dt);
    }
  } else if (sep3.floatIsolated) {
    if (sep3.floatDrainOpen) {
      sep3.floatLevel = Math.max(0, sep3.floatLevel - 28.0 * dt);
    }
  } else if (sep3.floatDrainOpen) {
    sep3.floatLevel = Math.max(0, sep3.floatLevel - 16.0 * dt);
  } else if (sep3.floatBottomValveOpen) {
    sep3.floatLevel = approach(sep3.floatLevel, sep3.level, 1.8, dt);
  }

  const sep3FloatInCalTest =
    sep3.floatIsolated ||
    sep3.floatDrainOpen ||
    !sep3.floatTopValveOpen ||
    !sep3.floatBottomValveOpen;

  if (!airUsable) {
    next.pumpsGasSignalPsi = approach(next.pumpsGasSignalPsi, 0, 3.2, dt);
    next.pumpsGasCvOpening = approach(next.pumpsGasCvOpening, 0, 3.2, dt);
  } else if (!pgCtrl.autoMode || pumpGasTrain.manualCvOverride !== null) {
    const manualPg = pumpGasTrain.manualCvOverride ?? pgCtrl.manualOpening;
    next.pumpsGasSignalPsi = approach(next.pumpsGasSignalPsi, 3 + manualPg * 12, 2.4, dt);
    next.pumpsGasCvOpening = approach(
      next.pumpsGasCvOpening,
      applyPositionerCurve(manualPg, pgCtrl),
      2.8,
      dt,
    );
  } else {
    const desiredPumpGasOpen =
      computeLoopOutput(
        'pumps_gas_cv',
        sep3.floatLevel,
        0.45,
        0.055,
        sep3FloatInCalTest || pgByp > 0.1,
      ) * airRatio;
    const desiredPsi3 = 3 + desiredPumpGasOpen * 12;
    next.pumpsGasSignalPsi = approach(next.pumpsGasSignalPsi, desiredPsi3, 3.8, dt);
    next.pumpsGasCvOpening = approach(
      next.pumpsGasCvOpening,
      applyPositionerCurve(desiredPumpGasOpen, pgCtrl),
      4.0,
      dt,
    );
  }
  next.cvMotion.pumps_gas_cv = (next.pumpsGasCvOpening - prevPumpsGasCv) / Math.max(0.001, dt);
  sep3.levelSignalPsi = next.pumpsGasSignalPsi;
  sep3.oilCvOpening = next.pumpsGasCvOpening;

  // Upstream gas available from Test / S1 / S2 -> Scrubber -> Pumps Gas Drive
  const totalTestS1S2Gas =
    next.separators.sep_test.gasOutFlow * 0.28 +
    next.separators.sep_1.gasOutFlow * 0.45 +
    next.separators.sep_2.gasOutFlow * 0.35;
  const scrubberGasSupply = clamp(totalTestS1S2Gas / 0.25, 0, 1);

  const rawPumpGasDrive = next.pumpsGasCvOpening * pumpGasBlocksFactor + pgByp * 0.9;
  const effectivePumpGasOpen = rawPumpGasDrive * scrubberGasSupply;
  const hasGasDrive = effectivePumpGasOpen > 0.03;

  // Pumps operate strictly automatically whenever gas arrives (speed & stroke scale with gas flow)
  next.pumpsRunning = { a: hasGasDrive, b: hasGasDrive, c: hasGasDrive };

  const pumpAFactor = hasGasDrive ? getValveOpen('pump_a_suction_valve', 1) : 0;
  const pumpBFactor = hasGasDrive ? getValveOpen('pump_b_suction_valve', 1) : 0;
  const pumpCFactor = hasGasDrive ? getValveOpen('pump_c_suction_valve', 1) : 0;
  const exportLineOpen = getValveOpen('export_line_valve', 1);
  const activePumpEquiv =
    exportLineOpen > 0.04
      ? (pumpAFactor + pumpBFactor + pumpCFactor) * clamp(0.2 + exportLineOpen * 0.8, 0, 1)
      : 0;

  const effectivePumpFlow = hasGasDrive ? activePumpEquiv * 48.0 * effectivePumpGasOpen : 0;
  sep3.oilOutFlow = sep3.level > 2.2 ? effectivePumpFlow : 0;

  const sep3DrainAmt = getValveOpen('sep_3_drain_valve', sep3.drainOpen ? 1 : 0);
  const sep3FloatLoss =
    sep3.floatDrainOpen && (sep3.floatTopValveOpen || sep3.floatBottomValveOpen) ? 1.8 : 0;
  sep3.drainOpen = sep3DrainAmt > 0.04;
  const sep3DrainLoss = sep3DrainAmt * 3.2 + sep3FloatLoss;
  sep3.level = clamp(
    sep3.level + (sep3.oilInFlow - sep3.oilOutFlow - sep3DrainLoss) * 0.048 * dt,
    0.0,
    59.0,
  );
  sep3.emptyAlarmActive = sep3.level <= 2.6;
  sep3.carryOverActive = sep3.level >= 50.0;
  sep3.blowByActive = sep3.level <= 3.0 && activePumpEquiv > 0.1;
  sep3.pressure = clamp(approach(sep3.pressure, 0.0, 1.2, dt), 0, 2.4);
  sep3.psvOpen = sep3.pressure >= spsvClamp(sep3.psvSetPressure);
  function spsvClamp(v: number) {
    return v;
  }
  const sep3InRatio = clamp(sep3.oilInFlow / 64.0, 0.0, 1.2);
  sep3.gasOutFlow = sep3.emptyAlarmActive ? 0.01 : clamp(0.04 + sep3InRatio * 0.55, 0.02, 1.4);

  // Low-level / no-gas automatic stop flag for alarms (clears automatically when gas resumes)
  next.pumpsTrippedByLowLevel = !hasGasDrive && (sep3.level <= 2.6 || scrubberGasSupply <= 0.12);

  // Export Metering
  next.exportRateM3h = sep3.oilOutFlow * exportLineOpen;
  next.exportTotalM3 += (next.exportRateM3h / 3600) * dt;

  // Flare loads (Test/S1/S2 gas splits between Scrubber and High Flare; Scrubber excess + S3 + Pumps exhaust -> Low Flare)
  const upstreamCascadeDry =
    next.separators.sep_1.emptyAlarmActive || next.separators.sep_2.emptyAlarmActive;
  const gasToHighFlareDirect = totalTestS1S2Gas * 0.46;
  const gasToScrubber = totalTestS1S2Gas * 0.54;
  const scrubberExcessToLowFlare = Math.max(0.0, gasToScrubber - effectivePumpGasOpen * 0.22);

  const psvHighBoost =
    (next.separators.sep_test.psvOpen ? 0.6 : 0) +
    (next.separators.sep_1.psvOpen ? 0.6 : 0) +
    (next.separators.sep_2.psvOpen ? 0.6 : 0);

  const anyHighCarryOver =
    next.separators.sep_test.carryOverActive ||
    next.separators.sep_1.carryOverActive ||
    next.separators.sep_2.carryOverActive;

  next.highFlareLoad = clamp(
    gasToHighFlareDirect + psvHighBoost + (anyHighCarryOver ? 0.65 : 0),
    0.0,
    2.1,
  );
  next.lowFlareLoad = clamp(
    scrubberExcessToLowFlare * 0.75 +
      sep3.gasOutFlow * 0.65 +
      (next.pumpsRunning.a || next.pumpsRunning.b || next.pumpsRunning.c ? effectivePumpGasOpen * 0.4 : 0) +
      (sep3.psvOpen ? 0.6 : 0) +
      (sep3.carryOverActive ? 0.5 : 0),
    0.0,
    2.0,
  );

  // Automatic Flare extinguishment when affected cascade starves gas flow to flare!
  if (upstreamCascadeDry && sep3.emptyAlarmActive && next.lowFlareLoad < 0.28) {
    next.lowFlareLoad = 0;
    next.lowFlareLit = false;
  } else if (next.lowFlareLoad < 0.04) {
    next.lowFlareLit = false;
  }
  if (next.highFlareLoad < 0.04) {
    next.highFlareLit = false;
  }

  // Sump pit level (المعدة)
  const scrubberDrainAmt = getValveOpen('scrubber_drain_valve', next.scrubberDrainOpen ? 1 : 0);
  next.scrubberDrainOpen = scrubberDrainAmt > 0.04;
  const anyDrainOpen =
    next.separators.sep_test.drainOpen ||
    next.separators.sep_1.drainOpen ||
    next.separators.sep_2.drainOpen ||
    next.separators.sep_3.drainOpen ||
    next.scrubberDrainOpen;
  const sumpRate = (anyDrainOpen ? 0.22 : 0.02) - (next.sumpPumpRunning ? 0.14 : 0);
  next.sumpLevel = clamp(next.sumpLevel + sumpRate * dt, 0.12, 0.94);

  // 3. Evaluate Active Fault Scenario Resolution!
  if (next.activeFault !== 'none' && !next.faultResolvedReport) {
    if (next.activeFault === 'carry_over') {
      const s1 = next.separators.sep_1;
      const bv1 = getValveOpen('sep1_oil_train_bv1', 1);
      const bv2 = getValveOpen('sep1_oil_train_bv2', 1);
      const byp = getValveOpen('sep1_oil_train_bypass', 0);
      const pathRestored = (bv1 > 0.45 && bv2 > 0.45) || byp > 0.45;
      if (pathRestored && s1.level < 46.5 && !s1.carryOverActive) {
        next.activeFault = 'none';
        next.faultResolvedReport = {
          scenario: 'carry_over',
          resolved: true,
          resultTitleAr: 'تمت معالجة حالة هروب النفط مع الغاز بنجاح وعاد مستوى العازلة الأولى للاستقرار!',
          causeAr:
            'السبب كان انغلاق الصمام اليدوي بعد صمام سيطرة نفط العازلة الأولى، مما منع تصريف النفط فارتفع المستوى فوق 50/60 وخرج النفط الأسود مع الغاز نحو الفلير العالي والسكربر.',
          fixSummaryAr:
            'بإعادة فتح الصمام اليدوي (أو المسار الجانبي)، انخفض مستوى النفط إلى المعدل الطبيعي وتوقف الغاز الأسود والدخان من الشعلة.',
        };
      }
    } else if (next.activeFault === 'gas_blow_by') {
      const s1 = next.separators.sep_1;
      const byp = getValveOpen('sep1_oil_train_bypass', 0);
      if (byp < 0.15 && s1.level > 14.0 && !s1.blowByActive) {
        next.activeFault = 'none';
        next.faultResolvedReport = {
          scenario: 'gas_blow_by',
          resolved: true,
          resultTitleAr: 'تمت معالجة حالة هروب الغاز بنجاح واستقر الضغط والمستوى!',
          causeAr:
            'السبب كان بقاء صمام المسار الجانبي مفتوحاً بالكامل، مما أدى لهبوط مستوى السائل في العازلة الأولى دون الحد الآمن وهروب الغاز نحو العازلة الثانية.',
          fixSummaryAr:
            'بإغلاق صمام المسار الجانبي، ارتفع مستوى السائل مانعاً عبور الغاز وعاد ضغط العازلة الثانية إلى وضعه الطبيعي.',
        };
      }
    } else if (next.activeFault === 'air_loss') {
      const airValve = getValveOpen('air_header_valve', 1);
      if (airValve > 0.45 && next.instrumentAirOk && next.airTankBar >= 4.2) {
        next.activeFault = 'none';
        next.faultResolvedReport = {
          scenario: 'air_loss',
          resolved: true,
          resultTitleAr: 'تمت استعادة هواء السيطرة وعادت المحطة للعمل الآمن!',
          causeAr:
            'انغلاق صمام تغذية هواء السيطرة أدى لهبوط ضغط الهواء عن الحد التشغيلي، فأغلقت صمامات النفط وغاز المضخات وانفتحت صمامات الغاز كوضع أمان.',
          fixSummaryAr:
            'بإعادة فتح صمام تغذية هواء السيطرة (وتأمين الضواغط)، ارتفع الضغط إلى المدى الآمن وعادت إشارات الصمامات والمضخات للعمل.',
        };
      }
    } else if (next.activeFault === 'overpressure_psv') {
      const s1 = next.separators.sep_1;
      const gBv1 = getValveOpen('sep_1_gas_train_bv1', 1);
      const gBv2 = getValveOpen('sep_1_gas_train_bv2', 1);
      const gByp = getValveOpen('sep_1_gas_train_bypass', 0);
      const gasPathOpen = (gBv1 > 0.45 && gBv2 > 0.45) || gByp > 0.45;
      if (gasPathOpen && s1.pressure < 11.4 && !s1.psvOpen) {
        next.activeFault = 'none';
        next.faultResolvedReport = {
          scenario: 'overpressure_psv',
          resolved: true,
          resultTitleAr: 'تم تصريف الضغط الزائد وإغلاق صمام الأمان PSV بنجاح!',
          causeAr:
            'انغلاق الصمام اليدوي على خط غاز العازلة الأولى S1 أدى لاحتباس الغاز وارتفاع الضغط فوق 12 kg/cm² مما أجبر صمام الأمان (PSV) على الفتح نحو الفلير العالي.',
          fixSummaryAr:
            'بفتح الصمام اليدوي لغاز S1، عاد الغاز إلى السكربر والفلير وانخفض ضغط العازلة وأُغلق صمام الأمان تلقائياً.',
        };
      }
    } else if (next.activeFault === 'pump_export_block') {
      const s3 = next.separators.sep_3;
      const expOpen = getValveOpen('export_line_valve', 1);
      const anyPump =
        (next.pumpsRunning.a && getValveOpen('pump_a_suction_valve', 1) > 0.4) ||
        (next.pumpsRunning.b && getValveOpen('pump_b_suction_valve', 1) > 0.4) ||
        (next.pumpsRunning.c && getValveOpen('pump_c_suction_valve', 1) > 0.4);
      if (expOpen > 0.45 && anyPump && s3.level < 44.0 && !s3.carryOverActive) {
        next.activeFault = 'none';
        next.faultResolvedReport = {
          scenario: 'pump_export_block',
          resolved: true,
          resultTitleAr: 'تم استئناف التصدير وانخفاض مستوى العازلة S3 للوضع الآمن!',
          causeAr:
            'انغلاق صمام خط التصدير الرئيسي أوقف ضخ النفط من المضخات الترددية، فارتفع مستوى العازلة S3 فوق 50/60 وخرج النفط نحو الفلير الواطئ.',
          fixSummaryAr:
            'بإعادة فتح صمام التصدير، استأنفت المضخات دفع النفط عبر منظومة القياس وانخفض مستوى S3 مع توقف الدخان الأسود.',
        };
      }
    } else if (next.activeFault === 'power_blackout') {
      const powerRestored = next.powerOk && (next.generatorsRunning.a || next.generatorsRunning.b);
      if ((powerRestored || next.dieselRunning) && next.airTankBar >= 4.2) {
        next.activeFault = 'none';
        next.faultResolvedReport = {
          scenario: 'power_blackout',
          resolved: true,
          resultTitleAr: 'تمت استعادة التغذية وضغط هواء السيطرة بنجاح!',
          causeAr:
            'توقف التغذية الكهربائية عن الضاغطتين الكهربائيتين A و B أدى لهبوط ضغط خزان الهواء العمودي وتوقف منظومة السيطرة الهوائية.',
          fixSummaryAr:
            'بتشغيل المولدة الاحتياطية (أو ضاغطة الديزل الطارئة)، أُعيد شحن خزان الهواء إلى مداه التشغيلي وعادت المحطة للاستقرار.',
        };
      }
    }
  }

  return next;
}

export function getPipeFlowRate(
  pipeId: string,
  fluidType: FluidType,
  sim: SimulationState,
): number {
  const sTest = sim.separators.sep_test;
  const s1 = sim.separators.sep_1;
  const s2 = sim.separators.sep_2;
  const s3 = sim.separators.sep_3;
  const getV = (id: string, fallback = 1) =>
    sim.manualValves[id] !== undefined ? clamp(sim.manualValves[id], 0, 1) : fallback;

  // Instrument air & 3-15 psi copper tubing
  if (fluidType === 'air') {
    if (pipeId.includes('comp_a')) {
      const powered = sim.powerOk && (sim.generatorsRunning.a || sim.generatorsRunning.b);
      return powered && sim.activeElecComp === 'a' ? 1.0 : 0;
    }
    if (pipeId.includes('comp_b')) {
      const powered = sim.powerOk && (sim.generatorsRunning.a || sim.generatorsRunning.b);
      return powered && sim.activeElecComp === 'b' ? 1.0 : 0;
    }
    if (pipeId.includes('comp_diesel')) return sim.dieselRunning ? 1.1 : 0;
    if (pipeId === 'pipe_comp_hdr_to_air_tank') {
      const powered = sim.powerOk && (sim.generatorsRunning.a || sim.generatorsRunning.b);
      return powered || sim.dieselRunning ? 1.0 : 0;
    }
    if (pipeId === 'pipe_air_tank_to_hdr_valve') {
      return sim.airTankBar > 1.2 && getV('air_header_valve', 1) > 0.04 ? getV('air_header_valve', 1) : 0;
    }
    const airVal = getV('air_header_valve', sim.airHeaderValveOpen ? 1 : 0);
    return sim.airTankBar > 1.2 && sim.instrumentAirOk && airVal > 0.04 ? airVal : 0;
  }
  if (fluidType === 'pneumatic_signal') {
    const airVal = getV('air_header_valve', sim.airHeaderValveOpen ? 1 : 0);
    return sim.airTankBar > 1.4 && sim.instrumentAirOk && airVal > 0.04 ? 0.85 : 0;
  }

  // Water drains -> المعدة
  if (fluidType === 'water') {
    if (pipeId === 'pipe_sump_to_texsteam') return sim.sumpPumpRunning ? 1.0 : 0;
    if (pipeId.includes('air_tank_drain')) return getV('air_tank_drain_valve', 0) * 1.1;
    if (pipeId.includes('scrubber_drain') || pipeId.includes('scrubber_val')) {
      return getV('scrubber_drain_valve', 0) * 1.1;
    }
    if (pipeId.includes('sep_test')) return getV('sep_test_drain_valve', 0) * 1.1;
    if (pipeId.includes('sep_1')) return getV('sep_1_drain_valve', 0) * 1.1;
    if (pipeId.includes('sep_2')) return getV('sep_2_drain_valve', 0) * 1.1;
    if (pipeId.includes('sep_3')) return getV('sep_3_drain_valve', 0) * 1.1;
    const anyDrain =
      sTest.drainOpen || s1.drainOpen || s2.drainOpen || s3.drainOpen || sim.scrubberDrainOpen;
    return anyDrain ? 1.15 : 0;
  }

  // PSV flare lines only pulse when that PSV lifts open
  if (pipeId.includes('_psv_')) {
    if (pipeId.includes('sep_test')) return sTest.psvOpen ? 1.7 : 0;
    if (pipeId.includes('sep_1')) return s1.psvOpen ? 1.7 : 0;
    if (pipeId.includes('sep_2')) return s2.psvOpen ? 1.7 : 0;
    if (pipeId.includes('sep_3')) return s3.psvOpen ? 1.7 : 0;
    return 0;
  }

  // Roher pump is Out of Service
  if (pipeId.includes('roher')) return 0;

  // Individual Manifold Wells 1..18 (dual-valve branches)
  if (pipeId.startsWith('pipe_well_')) {
    const m = pipeId.match(/^pipe_well_(\d+)_(in|to_test|test_hdr|to_s1|s1_hdr)$/);
    if (m) {
      const idx = Number(m[1]) - 1;
      const kind = m[2];
      const w = sim.wells[idx];
      if (!w) return 0;
      const tVal = getV(`well_${w.wellNumber}_test_valve`, w.testValveOpen);
      const sVal = getV(`well_${w.wellNumber}_s1_valve`, w.s1ValveOpen);
      if (kind === 'in') return Math.max(tVal, sVal) * 0.95;
      if (kind === 'to_test' || kind === 'test_hdr') {
        return sim.testActive && getV('manifold_to_test_valve', 1) > 0.04 ? tVal * 0.95 : 0;
      }
      if (kind === 'to_s1' || kind === 's1_hdr') {
        return getV('manifold_to_sep1_valve', 1) > 0.04 ? sVal * 0.95 : 0;
      }
    }
  }

  // Test separator branch (oil & gas)
  if (pipeId.includes('test_') || pipeId.includes('sep_test') || pipeId.includes('pms')) {
    if (pipeId === 'pipe_manifold_test_hdr_to_val' || pipeId === 'pipe_manifold_to_test_inlet') {
      const manT = getV('manifold_to_test_valve', 1);
      const anyTestWell = sim.wells.some((w) => w.testValveOpen > 0.04);
      return sim.testActive && anyTestWell && manT > 0.04 ? manT * 0.95 : 0;
    }
    if (!sim.testActive || getV('manifold_to_test_valve', 1) <= 0.04) return 0;
    if (fluidType === 'oil') {
      if (pipeId.includes('test_pd_byp')) return getV('test_pd_bypass', 0) * 0.95;
      if (pipeId.includes('test_pd_p')) {
        const pdOpen = Math.min(getV('test_pd_up_bv', 1), getV('test_pd_down_bv', 1));
        return sTest.oilOutFlow > 0.3 ? pdOpen * 0.95 : 0;
      }
      if (pipeId.includes('_byp')) return getV('test_oil_train_bypass', 0) * 0.95;
      if (pipeId.startsWith('test_oil_train_p')) {
        const blk = Math.min(getV('test_oil_train_bv1', 1), getV('test_oil_train_bv2', 1));
        return blk > 0.04 && sTest.oilCvOpening > 0.03 ? clamp(sTest.oilCvOpening * blk * 1.4, 0.15, 1.4) : 0;
      }
      return sTest.oilOutFlow > 0.5 ? clamp(sTest.oilOutFlow / 18.5, 0.25, 1.5) : 0;
    }
    if (fluidType === 'gas') {
      if (pipeId.includes('_byp')) return getV('sep_test_gas_train_bypass', 0) * 0.9;
      if (pipeId.startsWith('sep_test_gas_train_p')) {
        const blk = Math.min(getV('sep_test_gas_train_bv1', 1), getV('sep_test_gas_train_bv2', 1));
        return blk > 0.04 && sTest.gasCvOpening > 0.03 ? clamp(sTest.gasCvOpening * blk * 1.4, 0.15, 1.5) : 0;
      }
      return sTest.gasOutFlow > 0.03 ? clamp(sTest.gasOutFlow, 0.15, 1.6) : 0;
    }
  }

  // Oil lines
  if (fluidType === 'oil') {
    if (pipeId.includes('sep1_oil_train_p_byp')) return getV('sep1_oil_train_bypass', 0) * 1.1;
    if (pipeId.includes('sep2_oil_train_p_byp')) return getV('sep2_oil_train_bypass', 0) * 1.1;
    if (pipeId.includes('_byp')) return 0;
    if (pipeId.startsWith('sep1_oil_train_p')) {
      const blk = Math.min(getV('sep1_oil_train_bv1', 1), getV('sep1_oil_train_bv2', 1));
      return blk > 0.04 && s1.oilCvOpening > 0.03 ? clamp(s1.oilCvOpening * blk * 1.4, 0.15, 1.5) : 0;
    }
    if (pipeId.startsWith('sep2_oil_train_p')) {
      const blk = Math.min(getV('sep2_oil_train_bv1', 1), getV('sep2_oil_train_bv2', 1));
      return blk > 0.04 && s2.oilCvOpening > 0.03 ? clamp(s2.oilCvOpening * blk * 1.4, 0.15, 1.5) : 0;
    }
    if (pipeId.includes('manifold') || pipeId.includes('sep1_merge')) {
      return getV('manifold_to_sep1_valve', 1) * 1.05;
    }
    if (pipeId.includes('sep1')) {
      return s1.oilOutFlow > 0.5 ? clamp(s1.oilOutFlow / 64, 0.2, 1.5) : 0;
    }
    if (pipeId.includes('sep2')) {
      return s2.oilOutFlow > 0.5 ? clamp(s2.oilOutFlow / 64, 0.2, 1.5) : 0;
    }
    const expOpen = getV('export_line_valve', 1);
    if (pipeId.includes('pump_a')) {
      return sim.pumpsRunning.a && getV('pump_a_suction_valve', 1) > 0.04 && s3.oilOutFlow > 0.5
        ? getV('pump_a_suction_valve', 1) * 1.05
        : 0;
    }
    if (pipeId.includes('pump_b')) {
      return sim.pumpsRunning.b && getV('pump_b_suction_valve', 1) > 0.04 && s3.oilOutFlow > 0.5
        ? getV('pump_b_suction_valve', 1) * 1.05
        : 0;
    }
    if (pipeId.includes('pump_c')) {
      return sim.pumpsRunning.c && getV('pump_c_suction_valve', 1) > 0.04 && s3.oilOutFlow > 0.5
        ? getV('pump_c_suction_valve', 1) * 1.05
        : 0;
    }
    if (pipeId === 'pipe_export_valve_to_tiein') {
      return sim.exportRateM3h > 0.5 && expOpen > 0.04 ? clamp(sim.exportRateM3h / 64, 0.2, 1.5) : 0;
    }
    if (pipeId.includes('sep3') || pipeId.includes('export')) {
      return s3.oilOutFlow > 0.5 ? clamp(s3.oilOutFlow / 64, 0.2, 1.5) : 0;
    }
    return 0.9;
  }

  // Gas & Flare lines
  const pgBlk = Math.min(getV('pumps_gas_train_bv1', 1), getV('pumps_gas_train_bv2', 1));
  const pgByp = getV('pumps_gas_train_bypass', 0);
  const scrubberGasSupply = clamp(
    (sTest.gasOutFlow * 0.28 + s1.gasOutFlow * 0.45 + s2.gasOutFlow * 0.35) / 0.25,
    0,
    1,
  );
  const pumpsGasMainActive = scrubberGasSupply > 0.05 && pgBlk > 0.04 && sim.pumpsGasCvOpening > 0.05;
  const pumpsGasEffectiveOpen = (sim.pumpsGasCvOpening * pgBlk + pgByp * 0.9) * scrubberGasSupply;
  const pumpsGasAnyActive = scrubberGasSupply > 0.05 && (pumpsGasMainActive || pgByp > 0.04);

  if (fluidType === 'gas') {
    if (pipeId.includes('sep_1_gas_train_p_byp')) return getV('sep_1_gas_train_bypass', 0) * 0.95;
    if (pipeId.includes('sep_2_gas_train_p_byp')) return getV('sep_2_gas_train_bypass', 0) * 0.95;
    if (pipeId.includes('pumps_gas_train_p_byp')) return pgByp * scrubberGasSupply * 1.15;
    if (pipeId.includes('_byp')) return 0;
    if (pipeId.startsWith('sep_1_gas_train_p')) {
      const blk = Math.min(getV('sep_1_gas_train_bv1', 1), getV('sep_1_gas_train_bv2', 1));
      return blk > 0.04 && s1.gasCvOpening > 0.03 ? clamp(s1.gasCvOpening * blk * 1.4, 0.15, 1.5) : 0;
    }
    if (pipeId.startsWith('sep_2_gas_train_p')) {
      const blk = Math.min(getV('sep_2_gas_train_bv1', 1), getV('sep_2_gas_train_bv2', 1));
      return blk > 0.04 && s2.gasCvOpening > 0.03 ? clamp(s2.gasCvOpening * blk * 1.4, 0.15, 1.5) : 0;
    }
    if (
      pipeId === 'pumps_gas_train_p1' ||
      pipeId === 'pumps_gas_train_p2' ||
      pipeId === 'pumps_gas_train_p3' ||
      pipeId === 'pumps_gas_train_p4'
    ) {
      return pumpsGasMainActive ? clamp(sim.pumpsGasCvOpening * pgBlk * scrubberGasSupply * 1.5, 0.2, 1.5) : 0;
    }
    if (pipeId.includes('pump_a')) return pumpsGasAnyActive ? clamp(pumpsGasEffectiveOpen * 1.5, 0.2, 1.6) : 0;
    if (pipeId.includes('pump_b')) return pumpsGasAnyActive ? clamp(pumpsGasEffectiveOpen * 1.5, 0.2, 1.6) : 0;
    if (pipeId.includes('pump_c')) return pumpsGasAnyActive ? clamp(pumpsGasEffectiveOpen * 1.5, 0.2, 1.6) : 0;
    if (pipeId.includes('pumps_gas') || pipeId.includes('scrubber_to_pumps')) {
      return pumpsGasAnyActive ? clamp(pumpsGasEffectiveOpen * 1.45, 0.2, 1.6) : 0;
    }
    if (pipeId.includes('sep_1')) return s1.gasOutFlow > 0.03 ? clamp(s1.gasOutFlow, 0.2, 1.6) : 0;
    if (pipeId.includes('sep_2')) return s2.gasOutFlow > 0.03 ? clamp(s2.gasOutFlow, 0.2, 1.6) : 0;
    if (pipeId.includes('sep3')) return s3.gasOutFlow > 0.03 ? clamp(s3.gasOutFlow, 0.2, 1.5) : 0;
    if (pipeId === 'pipe_gas_hdr_to_scrubber' || pipeId === 'pipe_gas_hdr_to_high_flare') {
      const totalG = sTest.gasOutFlow + s1.gasOutFlow + s2.gasOutFlow;
      return totalG > 0.05 ? clamp(totalG * 0.45, 0.25, 1.6) : 0;
    }
    return 0.95;
  }

  if (fluidType === 'flare') {
    if (pipeId.includes('high_flare')) {
      return sim.highFlareLoad > 0.03 ? clamp(sim.highFlareLoad, 0.15, 1.9) : 0;
    }
    if (pipeId.includes('pump_a')) return pumpsGasAnyActive ? clamp(pumpsGasEffectiveOpen * 1.4, 0.15, 1.5) : 0;
    if (pipeId.includes('pump_b')) return pumpsGasAnyActive ? clamp(pumpsGasEffectiveOpen * 1.4, 0.15, 1.5) : 0;
    if (pipeId.includes('pump_c')) return pumpsGasAnyActive ? clamp(pumpsGasEffectiveOpen * 1.4, 0.15, 1.5) : 0;
    if (pipeId.includes('low_flare') || pipeId.includes('scrubber_top') || pipeId.includes('pumps_exhaust')) {
      return sim.lowFlareLoad > 0.03 ? clamp(sim.lowFlareLoad, 0.15, 1.8) : 0;
    }
    return 0.8;
  }

  return 0;
}

