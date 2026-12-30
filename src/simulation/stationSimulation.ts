import {
  ActiveFaultScenario,
  ControlValveId,
  CvControllerSettings,
  FeederBreakerId,
  FluidType,
  ManifoldWellState,
  PlcAlarmEntry,
  PlcFaultFlags,
  PlcMode,
  PlcMovId,
  PlcMovState,
  PlcPumpId,
  PlcPumpInstruments,
  PlcPumpState,
  PlcState,
  PlcUpsState,
  RuhrPanelFaults,
  RuhrPanelState,
  SeparatorId,
  SimulationState,
  SwitchgearFaults,
  SwitchgearState,
} from '../scene/types';
import {
  evaluateRuhrPanel,
  isRuhrBaySupplied,
  RUHR_EMKO_CHANNELS,
} from '../data/ruhrPanelModel';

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
    roher_suction_valve: 1.0,
    roher_prod_train_bv1: 1.0,
    roher_prod_train_bv2: 1.0,
    roher_prod_train_bypass: 0.0,
    roher_recycle_train_bv1: 1.0,
    roher_recycle_train_bv2: 1.0,
    roher_recycle_train_bypass: 0.0,
    ruhr_gas_air_valve: 0.0,
    s3_direct_to_tanks_valve: 0.0,
    pumps_to_meter_valve: 1.0,
    pumps_to_tanks_valve: 1.0,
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

function createInitialRuhrState(): RuhrPanelState {
  return {
    greenSelectorOn: false,
    modeSelector: '2',
    resetLatched: false,
    runCmd: false,
    motorRunning: false,
    buzzerLatched: false,
    buzzerSilenced: false,
    lampTestUntilSec: -1,
    sparePressCount: 0,
    suctionPressureBar: 2.1,
    dischargePressureBar: 2.1,
    emkoTemps: RUHR_EMKO_CHANNELS.map((c) => c.ambientC),
    emkoTempOverrides: RUHR_EMKO_CHANNELS.map(() => null),
    voltageV: 0,
    currentA: [0, 0, 0],
    faults: {
      suctionPs: false,
      dischargePs: false,
      mcc: false,
      esd: false,
      spareTrip: false,
    },
  };
}

function createInitialSwitchgearState(): SwitchgearState {
  return {
    sourceSelector: 'utility',
    utilityBreakerClosed: true,
    extLightingOn: true,
    compSelector: 'a',
    compARunCmd: true,
    compBRunCmd: false,
    feeders: {
      prod_inst: true,
      elec_ctrl_room: true,
      cathodic_prot: true,
      liquefaction_telecom: true,
      safety_caravans: true,
      fire_bldg: true,
      metering_bldg: true,
      telecom_tower: true,
      canteen_bldg: true,
    },
    ro: {
      powerOn: true,
      runCmd: false,
      running: false,
      faultActive: false,
      emergencyLatched: false,
      voltageV: 381,
      currentA: [0, 0, 0],
    },
    ruhr: createInitialRuhrState(),
    faults: {
      utilityLoss: false,
      extLightingTrip: false,
      compAFault: false,
      compBFault: false,
      feederFaults: {},
    },
  };
}

export const PROGETTI_PUMP_LIMITS = {
  booster: {
    model: 'CUP BB1 8x10x12 1D - 1st.',
    powerKw: 132,
    voltage: '400V (PMCC-01 / TR-01)',
    vibAlarmMmS: 4.5,
    vibTripMmS: 7.0,
    vibMaxMmS: 12.7,
    pumpBrgAlarmC: 80,
    pumpBrgTripC: 85,
    windingAlarmC: 145,
    windingTripC: 155,
    casingMaxC: 80,
    api65MaxMm: 270,
  },
  main: {
    model: 'DVMX 4.6.10 CT - 5 Et',
    powerKw: 615,
    voltage: '11/4.16 kV VSD (SWB-01)',
    vibAlarmMmS: 4.5,
    vibTripMmS: 7.0,
    vibMaxMmS: 12.7,
    pumpBrgAlarmC: 80,
    pumpBrgTripC: 85,
    motorBrgAlarmC: 105,
    motorBrgTripC: 115,
    windingAlarmC: 130,
    windingTripC: 145,
    casingMaxC: 80,
    api65MaxMm: 270,
  },
} as const;

function makeDefaultInstruments(pid: PlcPumpId, running: boolean): PlcPumpInstruments {
  const isMain = pid === 'p102a' || pid === 'p102b';
  if (isMain) {
    return {
      vibNdeMmS: running ? 1.85 : 0.12,
      vibDeMmS: running ? 1.92 : 0.11,
      pumpBrgTempNdeC: running ? 56.4 : 33.0,
      pumpBrgTempDeC: running ? 58.1 : 33.0,
      casingTempC: running ? 44.5 : 32.0,
      api65LevelAMm: 142,
      api65LevelBMm: 138,
      motorWindingC: running ? [74.2, 75.0, 74.8, 76.1, 75.4, 74.9] : [33, 33, 33, 33, 33, 33],
      motorBrgTempDeC: running ? 64.8 : 33.0,
      motorBrgTempNdeC: running ? 62.5 : 33.0,
      shaftPowerKw: running ? 418 : 0,
    };
  }
  return {
    vibNdeMmS: running ? 1.48 : 0.1,
    vibDeMmS: running ? 1.56 : 0.1,
    pumpBrgTempNdeC: running ? 52.3 : 33.0,
    pumpBrgTempDeC: running ? 53.6 : 33.0,
    casingTempC: running ? 40.2 : 32.0,
    api65LevelAMm: 140,
    api65LevelBMm: 136,
    motorWindingC: running ? [79.5, 81.2, 80.1] : [33, 33, 33],
  };
}

function createInitialPlcState(): PlcState {
  const mkMov = (open: boolean): PlcMovState => ({
    position: open ? 'open' : 'closed',
    opening: open ? 1 : 0,
    remote: true,
    fault: false,
    mismatch: false,
  });
  const mkPump = (pid: PlcPumpId, running: boolean, amp: number): PlcPumpState => ({
    running,
    remote: true,
    faultTrip: false,
    faultKind: 'none',
    currentA: running ? amp : 0,
    speedPct: running ? 96 : 0,
    instruments: makeDefaultInstruments(pid, running),
  });

  return {
    mode: 'auto',
    transferActive: true,
    recircActive: false,
    soundOn: true,
    movs: {
      mov_001: mkMov(true),
      mov_002: mkMov(true),
      mov_003: mkMov(false),
      mov_004: mkMov(false),
      mov_005: mkMov(false),
      mov_006: mkMov(true),
      mov_007: mkMov(true),
      mov_008: mkMov(false),
      mov_009: mkMov(false),
    },
    pumps: {
      p101a: mkPump('p101a', true, 18.4),
      p101b: mkPump('p101b', false, 0),
      p102a: mkPump('p102a', true, 64.2),
      p102b: mkPump('p102b', false, 0),
    },
    sic010a: 100,
    sic010b: 0,
    fic010a: 86,
    fic010b: 0,
    pdt001a: 0.14,
    pdt001b: 0.02,
    pt010: 0.21,
    pt012: 0.11,
    pt014: 2.8,
    pt016: 0.19,
    pt019a: 7.98,
    pt019b: 0.35,
    ft018a: 42.0,
    ft018b: 0.0,
    ft010a: 42.0,
    ft010b: 0.0,
    buzrganTotalM3: 96420,
    faults: {
      strainerAClog: false,
      strainerBClog: false,
      p101aWindingHH: false,
      p102bSealLeak: false,
      p101aVibHH: false,
      p102aWindingHH: false,
      mov005Mismatch: false,
    },
    alarms: [
      {
        id: 'alm_p102b_brn',
        tag: 'I_102B2_BRN_ALM',
        message: 'SWB-01 MAIN PUMP P-102B ACTUAL CURRENT BURN OUT',
        severity: 'ALM',
        active: false,
        acked: true,
        timestampSec: 0,
      },
    ],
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
    roherSignalPsi: 0,
    roherProdCvOpening: 0,
    roherRecycleCvOpening: 1,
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
    flowTankALevel: 62.0,
    flowTankBLevel: 58.0,
    powerStationBreakerClosed: true,
    plcUps: createInitialPlcUpsState(),
    waterSealLevelPct: 68.0,
    plc: createInitialPlcState(),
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
        gaugeGlassTopValveOpen: true,
        gaugeGlassBottomValveOpen: true,
        gaugeGlassDrainOpen: false,
        gaugeGlassLevel: 35.0,
        gaugeGlassDrainWarnSec: 0,
        gaugeGlassDrainWarningActive: false,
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
        gaugeGlassTopValveOpen: true,
        gaugeGlassBottomValveOpen: true,
        gaugeGlassDrainOpen: false,
        gaugeGlassLevel: 35.0,
        gaugeGlassDrainWarnSec: 0,
        gaugeGlassDrainWarningActive: false,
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
        gaugeGlassTopValveOpen: true,
        gaugeGlassBottomValveOpen: true,
        gaugeGlassDrainOpen: false,
        gaugeGlassLevel: 35.0,
        gaugeGlassDrainWarnSec: 0,
        gaugeGlassDrainWarningActive: false,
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
        gaugeGlassTopValveOpen: true,
        gaugeGlassBottomValveOpen: true,
        gaugeGlassDrainOpen: false,
        gaugeGlassLevel: 15.0,
        gaugeGlassDrainWarnSec: 0,
        gaugeGlassDrainWarningActive: false,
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
    switchgear: createInitialSwitchgearState(),
    activeFault: 'none',
    faultResolvedReport: null,
  };
}

export function buildSimulationSnapshot(sim: SimulationState): Record<string, unknown> {
  return {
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
    roherSignalPsi: sim.roherSignalPsi ?? 0,
    roherProdCvOpening: sim.roherProdCvOpening ?? 0,
    roherRecycleCvOpening: sim.roherRecycleCvOpening ?? 1,
    testPdUpOpen: sim.testPdUpOpen,
    testPdDownOpen: sim.testPdDownOpen,
    testPdBypassOpen: sim.testPdBypassOpen,
    testPdTotalM3: sim.testPdTotalM3,
    exportTotalM3: sim.exportTotalM3,
    sumpLevel: sim.sumpLevel,
    flowTankALevel: sim.flowTankALevel,
    flowTankBLevel: sim.flowTankBLevel,
    powerStationBreakerClosed: sim.powerStationBreakerClosed,
    plcUps: sim.plcUps,
    waterSealLevelPct: sim.waterSealLevelPct,
    plc: sim.plc,
    separators: sim.separators,
    switchgear: sim.switchgear,
    speed: sim.speed,
  };
}

export function applySimulationSnapshot(raw: unknown): SimulationState {
  const base = createInitialSimulationState();
  try {
    if (!raw || typeof raw !== 'object') return base;
    const parsed = raw as Partial<SimulationState>;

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
      roherSignalPsi:
        typeof parsed.roherSignalPsi === 'number' ? clamp(parsed.roherSignalPsi, 0, 15) : base.roherSignalPsi,
      roherProdCvOpening:
        typeof parsed.roherProdCvOpening === 'number' ? clamp(parsed.roherProdCvOpening, 0, 1) : base.roherProdCvOpening,
      roherRecycleCvOpening:
        typeof parsed.roherRecycleCvOpening === 'number' ? clamp(parsed.roherRecycleCvOpening, 0, 1) : base.roherRecycleCvOpening,
      testPdUpOpen: parsed.testPdUpOpen ?? base.testPdUpOpen,
      testPdDownOpen: parsed.testPdDownOpen ?? base.testPdDownOpen,
      testPdBypassOpen: parsed.testPdBypassOpen ?? base.testPdBypassOpen,
      testPdTotalM3: typeof parsed.testPdTotalM3 === 'number' ? parsed.testPdTotalM3 : base.testPdTotalM3,
      exportTotalM3: typeof parsed.exportTotalM3 === 'number' ? parsed.exportTotalM3 : base.exportTotalM3,
      sumpLevel: typeof parsed.sumpLevel === 'number' ? clamp(parsed.sumpLevel, 0.05, 0.95) : base.sumpLevel,
      flowTankALevel:
        typeof parsed.flowTankALevel === 'number' ? clamp(parsed.flowTankALevel, 4, 96) : base.flowTankALevel,
      flowTankBLevel:
        typeof parsed.flowTankBLevel === 'number' ? clamp(parsed.flowTankBLevel, 4, 96) : base.flowTankBLevel,
      powerStationBreakerClosed:
        parsed.powerStationBreakerClosed ?? base.powerStationBreakerClosed,
      plcUps: parsed.plcUps
        ? {
            ...createInitialPlcUpsState(),
            ...parsed.plcUps,
            feeders: {
              ...createInitialPlcUpsState().feeders,
              ...(parsed.plcUps.feeders || {}),
            },
          }
        : base.plcUps,
      waterSealLevelPct:
        typeof parsed.waterSealLevelPct === 'number'
          ? clamp(parsed.waterSealLevelPct, 15, 95)
          : base.waterSealLevelPct,
      plc: parsed.plc
        ? {
            ...base.plc,
            ...parsed.plc,
            movs: { ...base.plc.movs, ...(parsed.plc.movs || {}) },
            pumps: { ...base.plc.pumps, ...(parsed.plc.pumps || {}) },
            faults: { ...base.plc.faults, ...(parsed.plc.faults || {}) },
            alarms: Array.isArray(parsed.plc.alarms) ? parsed.plc.alarms : base.plc.alarms,
          }
        : base.plc,
      separators: mergedSeps,
      switchgear: parsed.switchgear
        ? {
            ...base.switchgear,
            ...parsed.switchgear,
            feeders: {
              ...base.switchgear.feeders,
              ...(parsed.switchgear.feeders || {}),
            },
            ro: {
              ...base.switchgear.ro,
              ...(parsed.switchgear.ro || {}),
              currentA: parsed.switchgear.ro?.currentA
                ? ([...parsed.switchgear.ro.currentA] as [number, number, number])
                : base.switchgear.ro.currentA,
            },
            ruhr: {
              ...base.switchgear.ruhr,
              ...(parsed.switchgear.ruhr || {}),
              emkoTemps:
                Array.isArray(parsed.switchgear.ruhr?.emkoTemps) &&
                parsed.switchgear.ruhr.emkoTemps.length === RUHR_EMKO_CHANNELS.length
                  ? parsed.switchgear.ruhr.emkoTemps.map((v, idx) =>
                      typeof v === 'number' && Number.isFinite(v)
                        ? v
                        : base.switchgear.ruhr.emkoTemps[idx],
                    )
                  : [...base.switchgear.ruhr.emkoTemps],
              emkoTempOverrides:
                Array.isArray(parsed.switchgear.ruhr?.emkoTempOverrides) &&
                parsed.switchgear.ruhr.emkoTempOverrides.length === RUHR_EMKO_CHANNELS.length
                  ? [...parsed.switchgear.ruhr.emkoTempOverrides]
                  : [...base.switchgear.ruhr.emkoTempOverrides],
              currentA: parsed.switchgear.ruhr?.currentA
                ? ([...parsed.switchgear.ruhr.currentA] as [number, number, number])
                : ([...base.switchgear.ruhr.currentA] as [number, number, number]),
              faults: {
                ...base.switchgear.ruhr.faults,
                ...(parsed.switchgear.ruhr?.faults || {}),
              },
            },
            faults: {
              ...base.switchgear.faults,
              ...(parsed.switchgear.faults || {}),
              feederFaults: {
                ...base.switchgear.faults.feederFaults,
                ...(parsed.switchgear.faults?.feederFaults || {}),
              },
            },
          }
        : base.switchgear,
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

export function saveSimulationState(sim: SimulationState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STATION_STORAGE_KEY, JSON.stringify(buildSimulationSnapshot(sim)));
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
    const parsed = JSON.parse(raw) as unknown;
    return applySimulationSnapshot(parsed);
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

/**
 * Independent Gauge Glass (مبين المستوى) valve control.
 * Never affects float chamber, level controller, or control valves.
 */
export function setSeparatorGaugeGlassValve(
  prev: SimulationState,
  sepId: SeparatorId,
  valve: 'top' | 'bottom' | 'drain',
  open: boolean,
): SimulationState {
  const s = prev.separators[sepId];
  const gaugeGlassTopValveOpen = valve === 'top' ? open : s.gaugeGlassTopValveOpen;
  const gaugeGlassBottomValveOpen = valve === 'bottom' ? open : s.gaugeGlassBottomValveOpen;
  const gaugeGlassDrainOpen = valve === 'drain' ? open : s.gaugeGlassDrainOpen;
  const gaugeGlassOpen = gaugeGlassTopValveOpen || gaugeGlassBottomValveOpen;
  const unisolatedDrain =
    gaugeGlassDrainOpen && (gaugeGlassTopValveOpen || gaugeGlassBottomValveOpen);

  return {
    ...prev,
    separators: {
      ...prev.separators,
      [sepId]: {
        ...s,
        gaugeGlassOpen,
        gaugeGlassTopValveOpen,
        gaugeGlassBottomValveOpen,
        gaugeGlassDrainOpen,
        gaugeGlassDrainWarnSec: unisolatedDrain ? s.gaugeGlassDrainWarnSec : 0,
        gaugeGlassDrainWarningActive: unisolatedDrain,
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
  if (valveId === 'ruhr_gas_air_valve' && !next.running) {
    const airOkNow = next.airTankBar > 1.4 && next.instrumentAirOk && next.airHeaderValveOpen;
    if (opening >= 0.5 && airOkNow) {
      const targetOut = clamp(
        0.45 + (next.separators.sep_3.floatLevel - next.cvControllers.pumps_gas_cv.setpoint) * 0.055,
        0,
        1,
      );
      next.roherSignalPsi = 3 + targetOut * 12;
      next.roherProdCvOpening = targetOut;
      next.roherRecycleCvOpening = clamp(1 - targetOut, 0, 1);
      next.pumpsGasSignalPsi = 0;
      next.pumpsGasCvOpening = 0;
    } else if (opening < 0.5) {
      next.roherSignalPsi = 0;
      next.roherProdCvOpening = 0;
      next.roherRecycleCvOpening = 1;
    }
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
    // Main electrical switchgear / Utility supply trips off -> electric compressors stop and air pressure fails!
    base.powerOk = false;
    base.generatorsRunning = { a: false, b: false };
    base.dieselRunning = false;
    base.airTankBar = 1.05;
    base.switchgear.utilityBreakerClosed = false;
    base.switchgear.ro.powerOn = false;
    base.switchgear.ro.running = false;
    base.switchgear.ro.runCmd = false;
    base.switchgear.ro.voltageV = 0;
    base.switchgear.ro.currentA = [0, 0, 0];
    base.switchgear.ruhr.motorRunning = false;
    base.switchgear.ruhr.runCmd = false;
    base.switchgear.ruhr.voltageV = 0;
    base.switchgear.ruhr.currentA = [0, 0, 0];
  } else if (scenario === 'h2s_pump_leak') {
    // Toxic H2S gas leak from Reciprocating Pump B packing/gland under operating pressure!
    base = setManualValveOpening(base, 'pump_b_suction_valve', 1.0);
    base = setManualValveOpening(base, 'pumps_gas_train_bv1', 1.0);
    base = setManualValveOpening(base, 'pumps_gas_train_bv2', 1.0);
  }

  return base;
}

export function operateSwitchgearControl(
  prev: SimulationState,
  controlId: string,
): { next: SimulationState; blockedReason?: string } {
  const sg: SwitchgearState = {
    ...prev.switchgear,
    feeders: { ...prev.switchgear.feeders },
    ro: {
      ...prev.switchgear.ro,
      currentA: [...prev.switchgear.ro.currentA] as [number, number, number],
    },
    ruhr: {
      ...prev.switchgear.ruhr,
      emkoTemps: [...prev.switchgear.ruhr.emkoTemps],
      emkoTempOverrides: [...prev.switchgear.ruhr.emkoTempOverrides],
      currentA: [...prev.switchgear.ruhr.currentA] as [number, number, number],
      faults: { ...prev.switchgear.ruhr.faults },
    },
    faults: {
      ...prev.switchgear.faults,
      feederFaults: { ...(prev.switchgear.faults?.feederFaults || {}) },
    },
  };
  let activeElecComp = prev.activeElecComp;
  let powerOk = prev.powerOk;
  let generatorsRunning = { ...prev.generatorsRunning };
  let blockedReason: string | undefined;

  if (controlId === 'sg_source_selector') {
    sg.sourceSelector = sg.sourceSelector === 'utility' ? 'generator' : 'utility';
  } else if (controlId === 'sg_utility_breaker') {
    if (!sg.utilityBreakerClosed && sg.faults.utilityLoss) {
      blockedReason = 'يوجد عطل/انقطاع في خط الوطنية — أزل العطل أو حوّل السلكتر للمولدات.';
    } else {
      sg.utilityBreakerClosed = !sg.utilityBreakerClosed;
      if (sg.utilityBreakerClosed && sg.sourceSelector === 'utility') {
        powerOk = true;
      }
    }
  } else if (controlId === 'sg_ext_lighting') {
    if (!sg.extLightingOn && sg.faults.extLightingTrip) {
      blockedReason = 'قاطع الإنارة الخارجية مفصول بسبب عطل (Trip) — أزل العطل أولاً.';
    } else {
      sg.extLightingOn = !sg.extLightingOn;
    }
  } else if (controlId === 'sg_comp_ab_selector') {
    sg.compSelector = sg.compSelector === 'a' ? 'b' : 'a';
    activeElecComp = sg.compSelector;
    if (sg.compSelector === 'a' && !sg.faults.compAFault) {
      sg.compARunCmd = true;
    } else if (sg.compSelector === 'b' && !sg.faults.compBFault) {
      sg.compBRunCmd = true;
    }
  } else if (controlId === 'sg_comp_a_on') {
    if (sg.faults.compAFault) {
      blockedReason = 'الضاغطة A متوقفة بسبب عطل حماية حراري (Fault) — أزل العطل أولاً.';
    } else {
      sg.compARunCmd = true;
      sg.compSelector = 'a';
      activeElecComp = 'a';
    }
  } else if (controlId === 'sg_comp_a_off') {
    sg.compARunCmd = false;
    if (sg.compSelector === 'a' && sg.compBRunCmd && !sg.faults.compBFault) {
      activeElecComp = 'b';
    }
  } else if (controlId === 'sg_comp_b_on') {
    if (sg.faults.compBFault) {
      blockedReason = 'الضاغطة B متوقفة بسبب عطل حماية حراري (Fault) — أزل العطل أولاً.';
    } else {
      sg.compBRunCmd = true;
      sg.compSelector = 'b';
      activeElecComp = 'b';
    }
  } else if (controlId === 'sg_comp_b_off') {
    sg.compBRunCmd = false;
    if (sg.compSelector === 'b' && sg.compARunCmd && !sg.faults.compAFault) {
      activeElecComp = 'a';
    }
  } else if (controlId.startsWith('sg_feeder_')) {
    const feederKey = controlId.replace('sg_feeder_', '') as FeederBreakerId;
    if (feederKey in sg.feeders) {
      if (!sg.feeders[feederKey] && sg.faults.feederFaults[feederKey]) {
        blockedReason = 'هذا المغذي مفصول بعطل قصر/حمل زائد — أزل العطل أولاً قبل إعادة التوصيل.';
      } else {
        sg.feeders[feederKey] = !sg.feeders[feederKey];
      }
    }
  } else if (controlId === 'ro_btn_emergency') {
    sg.ro.emergencyLatched = !sg.ro.emergencyLatched;
    if (sg.ro.emergencyLatched) {
      sg.ro.runCmd = false;
      sg.ro.running = false;
      sg.ro.currentA = [0, 0, 0];
    }
  } else if (controlId === 'ro_btn_on') {
    if (!sg.ro.powerOn) {
      blockedReason = 'لا توجد تغذية كهربائية (لمبة POWER مطفأة) — تأكد من القاطع الرئيسي أو المولدة.';
    } else if (sg.ro.emergencyLatched) {
      blockedReason = 'زر EMERGENCY مضغوط — حرّر زر الطوارئ أولاً ثم اضغط ON من جديد.';
    } else if (sg.ro.faultActive) {
      blockedReason = 'يوجد عطل نشط (FAULT) في منظومة الروهر — أزل العطل أولاً قبل إعادة التشغيل.';
    } else {
      sg.ro.runCmd = true;
      sg.ro.running = true;
      sg.ro.currentA = [14.2, 14.5, 14.1];
    }
  } else if (controlId === 'ro_btn_off') {
    sg.ro.runCmd = false;
    sg.ro.running = false;
    sg.ro.currentA = [0, 0, 0];
  }

  // Evaluate RO bus feed to Ruhr Pump Panel first
  const busUp =
    sg.sourceSelector === 'utility'
      ? powerOk && sg.utilityBreakerClosed && !sg.faults.utilityLoss
      : generatorsRunning.a || generatorsRunning.b;
  sg.ro.powerOn = busUp;
  sg.ro.voltageV = busUp ? 381 : 0;
  sg.ro.running = sg.ro.powerOn && sg.ro.runCmd && !sg.ro.emergencyLatched && !sg.ro.faultActive;
  if (!sg.ro.running) {
    sg.ro.currentA = [0, 0, 0];
  }

  const roSupplied = busUp && sg.ro.running && !sg.ro.emergencyLatched && !sg.ro.faultActive;
  const ruhr = sg.ruhr;

  if (controlId === 'ruhr_green_selector') {
    ruhr.greenSelectorOn = !ruhr.greenSelectorOn;
    if (ruhr.greenSelectorOn) {
      if (roSupplied) {
        ruhr.resetLatched = false;
        ruhr.buzzerLatched = true;
        ruhr.buzzerSilenced = false;
      } else {
        blockedReason =
          'لا توجد تغذية 220/380V لبنل الروهر — شغّل قسم الروهر في السويج گير (زر ON) أولاً.';
      }
    } else {
      ruhr.resetLatched = false;
      ruhr.runCmd = false;
      ruhr.motorRunning = false;
      ruhr.buzzerLatched = false;
      ruhr.buzzerSilenced = false;
      ruhr.currentA = [0, 0, 0];
    }
  } else if (controlId === 'ruhr_mode_selector') {
    const order: ('2' | '0' | '1')[] = ['2', '0', '1'];
    const idx = order.indexOf(ruhr.modeSelector);
    ruhr.modeSelector = order[(idx + 1) % order.length];
    if (ruhr.modeSelector === '0') {
      ruhr.runCmd = false;
      ruhr.motorRunning = false;
      ruhr.currentA = [0, 0, 0];
    }
  } else if (controlId === 'ruhr_btn_silent') {
    if (!roSupplied || !ruhr.greenSelectorOn) {
      blockedReason = 'لا يوجد جهد سيطرة 24V — فعّل قسم الروهر (ON) ثم السلكتر الأخضر أولاً.';
    } else {
      ruhr.buzzerSilenced = true;
    }
  } else if (controlId === 'ruhr_btn_reset') {
    if (!roSupplied || !ruhr.greenSelectorOn) {
      blockedReason = 'لا يوجد جهد سيطرة 24V — فعّل قسم الروهر (ON) ثم السلكتر الأخضر أولاً.';
    } else {
      const ev = evaluateRuhrPanel(ruhr, prev.simTimeSec, roSupplied);
      if (ev.anyTripCondition) {
        const tripReasons: string[] = [];
        if (ev.suctionPsTripped) tripReasons.push('ضغط السحب (-S5)');
        if (ev.dischargePsTripped) tripReasons.push('ضغط الطرد');
        if (ev.mccFault) tripReasons.push('قاطع MCC');
        if (ev.esdTripped) tripReasons.push('طوارئ ESD');
        if (ev.spareTrip) tripReasons.push('Spare Trip');
        if (ev.anyTempTrip) tripReasons.push('حرارة EMKO (HH)');
        blockedReason =
          `يوجد فصل حماية نشط (${tripReasons.join('، ')}) — عالج السبب أو أزل العطل ثم اضغط Reset.`;
      } else {
        ruhr.resetLatched = true;
        ruhr.buzzerLatched = false;
        ruhr.buzzerSilenced = false;
      }
    }
  } else if (controlId === 'ruhr_btn_ltest') {
    if (!roSupplied || !ruhr.greenSelectorOn) {
      blockedReason = 'لا يوجد جهد سيطرة 24V — شغّل السلكتر الأخضر لاختبار اللمبات.';
    } else {
      ruhr.lampTestUntilSec = prev.simTimeSec + 3.0;
    }
  } else if (controlId === 'ruhr_btn_spare_green') {
    ruhr.sparePressCount += 1;
  } else if (controlId === 'ruhr_btn_start') {
    const ev = evaluateRuhrPanel(ruhr, prev.simTimeSec, roSupplied);
    const roherSucOpen = (prev.manualValves.roher_suction_valve ?? 1) > 0.04;
    if (!roSupplied) {
      blockedReason = 'لا توجد تغذية كهربائية من قسم الروهر — اضغط ON في السويج گير أولاً.';
    } else if (!ruhr.greenSelectorOn) {
      blockedReason = 'شغّل السلكتر سويج الأخضر في بنل مضخة الروهر أولاً لتجهيز 24V.';
    } else if (ruhr.modeSelector === '0') {
      blockedReason = 'مفتاح الاختيار الأسود على الوضع 0 (إيقاف) — حوّله إلى الوضع 2 (Remote) للتشغيل.';
    } else if (ruhr.modeSelector !== '2') {
      blockedReason =
        'مفتاح الاختيار على الوضع 1 (Local) — التشغيل من زر I يعمل في وضع الريموت (2) فقط.';
    } else if (!ruhr.resetLatched) {
      blockedReason = 'البنل غير جاهز — اضغط Silent ثم Reset حتى تضيء لمبة Ready الخضراء.';
    } else if (ev.anyTripCondition) {
      blockedReason = 'يوجد فصل حماية نشط (Trip) يمنع إقلاع المضخة!';
    } else if (!roherSucOpen) {
      blockedReason = 'صمام سحب مضخة الروهر مغلق — افتحه أولاً لتجنب فصل حماية ضغط السحب (-S5).';
    } else if (prev.separators.sep_3.level <= 2.2) {
      blockedReason = 'مستوى العازلة الثالثة S3 منخفض جداً — لا يمكن تشغيل مضخة الروهر على الجفاف.';
    } else {
      ruhr.runCmd = true;
      ruhr.motorRunning = true;
      ruhr.currentA = [31.6, 32.1, 31.8];
    }
  } else if (controlId === 'ruhr_btn_stop') {
    ruhr.runCmd = false;
    ruhr.motorRunning = false;
    ruhr.currentA = [0, 0, 0];
  }

  // Final sync of Ruhr running & voltages
  if (!roSupplied || !ruhr.greenSelectorOn) {
    ruhr.motorRunning = false;
    ruhr.runCmd = false;
    if (!roSupplied) {
      ruhr.resetLatched = false;
      ruhr.buzzerLatched = false;
    }
  }
  const evAfter = evaluateRuhrPanel(ruhr, prev.simTimeSec, roSupplied);
  if (evAfter.anyTripCondition || !evAfter.ready) {
    ruhr.motorRunning = false;
    if (evAfter.anyTripCondition) {
      ruhr.runCmd = false;
      ruhr.resetLatched = false;
    }
  }
  ruhr.voltageV = roSupplied ? sg.ro.voltageV : 0;
  if (!ruhr.motorRunning) {
    ruhr.currentA = [0, 0, 0];
  }

  return {
    next: {
      ...prev,
      activeElecComp,
      powerOk,
      generatorsRunning,
      switchgear: sg,
    },
    blockedReason,
  };
}

export function setRuhrModeSelector(
  prev: SimulationState,
  mode: '2' | '0' | '1',
): SimulationState {
  const ruhr: RuhrPanelState = {
    ...prev.switchgear.ruhr,
    emkoTemps: [...prev.switchgear.ruhr.emkoTemps],
    emkoTempOverrides: [...prev.switchgear.ruhr.emkoTempOverrides],
    currentA: [...prev.switchgear.ruhr.currentA] as [number, number, number],
    faults: { ...prev.switchgear.ruhr.faults },
    modeSelector: mode,
  };
  if (mode === '0') {
    ruhr.runCmd = false;
    ruhr.motorRunning = false;
    ruhr.currentA = [0, 0, 0];
  }
  return {
    ...prev,
    switchgear: {
      ...prev.switchgear,
      ruhr,
    },
  };
}

export function setRuhrFaultFlag(
  prev: SimulationState,
  key: keyof RuhrPanelFaults,
  val: boolean,
): SimulationState {
  const ruhr: RuhrPanelState = {
    ...prev.switchgear.ruhr,
    emkoTemps: [...prev.switchgear.ruhr.emkoTemps],
    emkoTempOverrides: [...prev.switchgear.ruhr.emkoTempOverrides],
    currentA: [...prev.switchgear.ruhr.currentA] as [number, number, number],
    faults: {
      ...prev.switchgear.ruhr.faults,
      [key]: val,
    },
  };
  if (val) {
    ruhr.runCmd = false;
    ruhr.motorRunning = false;
    ruhr.resetLatched = false;
    ruhr.currentA = [0, 0, 0];
    if (ruhr.greenSelectorOn && isRuhrBaySupplied(prev)) {
      ruhr.buzzerLatched = true;
      ruhr.buzzerSilenced = false;
    }
  }
  return {
    ...prev,
    switchgear: {
      ...prev.switchgear,
      ruhr,
    },
  };
}

export function setRuhrEmkoTempOverride(
  prev: SimulationState,
  index: number,
  val: number | null,
): SimulationState {
  const nextOverrides = [...prev.switchgear.ruhr.emkoTempOverrides];
  if (index >= 0 && index < nextOverrides.length) {
    nextOverrides[index] = val;
  }
  const ruhr: RuhrPanelState = {
    ...prev.switchgear.ruhr,
    emkoTemps: [...prev.switchgear.ruhr.emkoTemps],
    emkoTempOverrides: nextOverrides,
    currentA: [...prev.switchgear.ruhr.currentA] as [number, number, number],
    faults: { ...prev.switchgear.ruhr.faults },
  };
  const ch = RUHR_EMKO_CHANNELS[index];
  if (ch && val !== null && val >= ch.highC && ruhr.greenSelectorOn && isRuhrBaySupplied(prev)) {
    ruhr.buzzerLatched = true;
    ruhr.buzzerSilenced = false;
    if (val >= ch.highHighC) {
      ruhr.runCmd = false;
      ruhr.motorRunning = false;
      ruhr.resetLatched = false;
      ruhr.currentA = [0, 0, 0];
    }
  }
  return {
    ...prev,
    switchgear: {
      ...prev.switchgear,
      ruhr,
    },
  };
}

export function triggerRoFault(prev: SimulationState): SimulationState {
  return {
    ...prev,
    switchgear: {
      ...prev.switchgear,
      ro: {
        ...prev.switchgear.ro,
        faultActive: true,
        runCmd: false,
        running: false,
        currentA: [0, 0, 0],
      },
      ruhr: {
        ...prev.switchgear.ruhr,
        runCmd: false,
        motorRunning: false,
        voltageV: 0,
        currentA: [0, 0, 0],
      },
    },
  };
}

export function clearRoFault(prev: SimulationState): SimulationState {
  const busUp =
    prev.switchgear.sourceSelector === 'utility'
      ? prev.powerOk && prev.switchgear.utilityBreakerClosed && !prev.switchgear.faults?.utilityLoss
      : prev.generatorsRunning.a || prev.generatorsRunning.b;
  const restoredRoV = busUp ? 381 : 0;
  return {
    ...prev,
    switchgear: {
      ...prev.switchgear,
      ro: {
        ...prev.switchgear.ro,
        faultActive: false,
        emergencyLatched: false,
        powerOn: busUp,
        voltageV: restoredRoV,
      },
      ruhr: {
        ...prev.switchgear.ruhr,
        emkoTemps: [...prev.switchgear.ruhr.emkoTemps],
        emkoTempOverrides: [null, null, null, null, null, null, null],
        currentA: [...prev.switchgear.ruhr.currentA] as [number, number, number],
        faults: {
          suctionPs: false,
          dischargePs: false,
          mcc: false,
          esd: false,
          spareTrip: false,
        },
        buzzerLatched: false,
        buzzerSilenced: false,
        voltageV: prev.switchgear.ro.running && busUp ? restoredRoV : 0,
      },
    },
  };
}

export function setSwitchgearSectionFault(
  prev: SimulationState,
  faultKey: keyof Omit<SwitchgearFaults, 'feederFaults'> | 'feeder',
  active: boolean,
  feederId?: FeederBreakerId,
): SimulationState {
  const sg = prev.switchgear;
  const nextFaults: SwitchgearFaults = {
    ...sg.faults,
    feederFaults: { ...(sg.faults?.feederFaults || {}) },
  };
  const nextFeeders = { ...sg.feeders };
  let utilityBreakerClosed = sg.utilityBreakerClosed;
  let extLightingOn = sg.extLightingOn;
  let compARunCmd = sg.compARunCmd;
  let compBRunCmd = sg.compBRunCmd;

  if (faultKey === 'utilityLoss') {
    nextFaults.utilityLoss = active;
    if (active) utilityBreakerClosed = false;
  } else if (faultKey === 'extLightingTrip') {
    nextFaults.extLightingTrip = active;
    if (active) extLightingOn = false;
  } else if (faultKey === 'compAFault') {
    nextFaults.compAFault = active;
    if (active) compARunCmd = false;
  } else if (faultKey === 'compBFault') {
    nextFaults.compBFault = active;
    if (active) compBRunCmd = false;
  } else if (faultKey === 'feeder' && feederId) {
    nextFaults.feederFaults[feederId] = active;
    if (active) nextFeeders[feederId] = false;
  }

  return {
    ...prev,
    switchgear: {
      ...sg,
      utilityBreakerClosed,
      extLightingOn,
      compARunCmd,
      compBRunCmd,
      feeders: nextFeeders,
      faults: nextFaults,
    },
  };
}

export function clearAllSwitchgearFaults(prev: SimulationState): SimulationState {
  return {
    ...prev,
    switchgear: {
      ...prev.switchgear,
      ro: {
        ...prev.switchgear.ro,
        faultActive: false,
      },
      ruhr: {
        ...prev.switchgear.ruhr,
        emkoTempOverrides: prev.switchgear.ruhr.emkoTempOverrides.map(() => null),
        faults: {
          suctionPs: false,
          dischargePs: false,
          mcc: false,
          esd: false,
          spareTrip: false,
        },
      },
      faults: {
        utilityLoss: false,
        extLightingTrip: false,
        compAFault: false,
        compBFault: false,
        feederFaults: {},
      },
    },
  };
}

export type PlcAction =
  | { type: 'set_mode'; mode: PlcMode }
  | { type: 'set_mov'; id: PlcMovId; open: boolean }
  | { type: 'toggle_mov_remote'; id: PlcMovId }
  | { type: 'set_pump'; id: PlcPumpId; run: boolean }
  | { type: 'toggle_pump_remote'; id: PlcPumpId }
  | { type: 'set_transfer'; active: boolean }
  | { type: 'set_recirc'; active: boolean }
  | { type: 'toggle_sound' }
  | { type: 'ack_all' }
  | { type: 'reset_all' }
  | { type: 'set_fault'; key: keyof PlcFaultFlags; active: boolean }
  | { type: 'set_sic'; which: 'a' | 'b'; value: number }
  | { type: 'set_fic'; which: 'a' | 'b'; value: number };

function isPowerStationLive(sim: SimulationState): boolean {
  const sg = sim.switchgear;
  const utilityLive = sim.powerOk && sg.utilityBreakerClosed && !sg.faults.utilityLoss;
  const generatorLive = sim.generatorsRunning.a || sim.generatorsRunning.b;
  const busEnergized = sg.sourceSelector === 'utility' ? utilityLive : generatorLive;
  return busEnergized && sim.powerStationBreakerClosed;
}

function clonePlc(plc: PlcState): PlcState {
  const movs = { ...plc.movs };
  (Object.keys(movs) as PlcMovId[]).forEach((k) => {
    movs[k] = { ...movs[k] };
  });
  const pumps = { ...plc.pumps };
  (Object.keys(pumps) as PlcPumpId[]).forEach((k) => {
    const src = pumps[k];
    const baseInst = src.instruments ?? makeDefaultInstruments(k, src.running);
    pumps[k] = {
      ...src,
      instruments: {
        ...baseInst,
        motorWindingC: [...baseInst.motorWindingC],
      },
    };
  });
  return {
    ...plc,
    ft018a: plc.ft018a ?? plc.ft010a,
    ft018b: plc.ft018b ?? plc.ft010b,
    movs,
    pumps,
    faults: {
      p101aVibHH: false,
      p102aWindingHH: false,
      mov005Mismatch: false,
      ...plc.faults,
    },
    alarms: plc.alarms.map((a) => ({ ...a })),
  };
}

function pushPlcAlarm(
  alarms: PlcAlarmEntry[],
  id: string,
  tag: string,
  message: string,
  severity: 'HH' | 'H' | 'ALM',
  active: boolean,
  timestampSec: number,
): PlcAlarmEntry[] {
  const idx = alarms.findIndex((a) => a.id === id);
  if (idx >= 0) {
    const existing = alarms[idx];
    const next = [...alarms];
    next[idx] = {
      ...existing,
      tag,
      message,
      severity,
      active,
      acked: active && !existing.active ? false : existing.acked,
      timestampSec: active && !existing.active ? timestampSec : existing.timestampSec,
      timeOffSec: !active && existing.active ? timestampSec : existing.timeOffSec,
    };
    return next;
  }
  if (!active) return alarms;
  return [
    {
      id,
      tag,
      message,
      severity,
      active,
      acked: false,
      timestampSec,
    },
    ...alarms,
  ].slice(0, 16);
}

export function createInitialPlcUpsState(): PlcUpsState {
  return {
    rearBreakerOn: true,
    mode: 'online',
    batteryPct: 92,
    charging: true,
    discharging: false,
    output220vOk: true,
    lastNotice: null,
    feeders: {
      controlMain160A: true,
      powerStationFeed: true,
      plc220v63A: true,
      coolingVfdB: true,
    },
  };
}

export function getPlcUps(sim: SimulationState): PlcUpsState {
  return sim.plcUps ?? createInitialPlcUpsState();
}

export function isPlcUpsBusLive(sim: SimulationState): boolean {
  const sg = sim.switchgear;
  const utilityLive = sim.powerOk && sg.utilityBreakerClosed && !sg.faults.utilityLoss;
  const generatorLive = sim.generatorsRunning.a || sim.generatorsRunning.b;
  return sg.sourceSelector === 'utility' ? utilityLive : generatorLive;
}

export function isPlcUpsSourceLive(sim: SimulationState): boolean {
  const ups = getPlcUps(sim);
  return (
    isPlcUpsBusLive(sim) &&
    ups.feeders.controlMain160A &&
    ups.feeders.powerStationFeed &&
    ups.feeders.plc220v63A
  );
}

export type PlcUpsAction =
  | { type: 'toggle_feeder'; key: keyof PlcUpsState['feeders'] }
  | { type: 'toggle_rear_breaker' }
  | { type: 'press_mode_button' }
  | { type: 'hold_power_off' }
  | { type: 'set_battery_pct'; value: number };

export function operatePlcUps(
  prev: SimulationState,
  action: PlcUpsAction,
): SimulationState {
  const baseUps = getPlcUps(prev);
  const ups: PlcUpsState = {
    ...baseUps,
    feeders: { ...baseUps.feeders },
    lastNotice: null,
  };
  let powerStationBreakerClosed = prev.powerStationBreakerClosed;
  const busUp = isPlcUpsBusLive(prev);

  if (action.type === 'toggle_feeder') {
    const nextVal = !ups.feeders[action.key];
    if (action.key === 'powerStationFeed' && nextVal && !ups.feeders.controlMain160A) {
      ups.lastNotice = 'التسلسل الصحيح: شغّل (أولاً: مغذي السيطرة الرئيسي 160A) قبل (ثانياً: POWER STATION).';
    } else if (action.key === 'plc220v63A' && nextVal && !ups.feeders.powerStationFeed) {
      ups.lastNotice = 'التسلسل الصحيح: شغّل (ثانياً: POWER STATION) قبل (ثالثاً: 220V الى PLC الدقيقة).';
    } else {
      ups.feeders[action.key] = nextVal;
      if (action.key === 'powerStationFeed') {
        powerStationBreakerClosed = nextVal;
      }
      if (!nextVal && action.key === 'plc220v63A') {
        ups.lastNotice = 'تم فصل مصدر 220V عن PLC الدقيقة — يتحول الـ UPS تلقائياً للبطاريات إذا كان على Online.';
      }
    }
  } else if (action.type === 'toggle_rear_breaker') {
    const nextRear = !ups.rearBreakerOn;
    ups.rearBreakerOn = nextRear;
    const srcLive =
      busUp &&
      ups.feeders.controlMain160A &&
      ups.feeders.powerStationFeed &&
      ups.feeders.plc220v63A;
    if (!nextRear) {
      ups.mode = 'off';
      ups.charging = false;
      ups.discharging = false;
      ups.output220vOk = false;
      ups.lastNotice = 'تم إطفاء القاطع الخلفي للـ UPS.';
    } else if (srcLive) {
      // Exact PDF rule: turning on rear breaker with source live starts UPS directly in BYPASS mode
      ups.mode = 'bypass';
      ups.charging = false;
      ups.discharging = false;
      ups.output220vOk = true;
      ups.lastNotice = 'اشتغل الـ UPS مباشرة على وضع ByPass — اضغط زر التحويل مرة ثانية للانتقال إلى Online.';
    } else {
      ups.mode = 'off';
      ups.charging = false;
      ups.discharging = false;
      ups.output220vOk = false;
      ups.lastNotice = 'لا يوجد مصدر 220V واصل — شغّل القواطع (أولاً ← ثانياً ← ثالثاً) من بنل Power Station أولاً.';
    }
  } else if (action.type === 'press_mode_button') {
    const srcLive =
      busUp &&
      ups.feeders.controlMain160A &&
      ups.feeders.powerStationFeed &&
      ups.feeders.plc220v63A;
    if (!ups.rearBreakerOn) {
      ups.lastNotice = 'شغّل مفتاح القاطع الموجود خلف الـ UPS أولاً.';
    } else if (!srcLive) {
      ups.lastNotice = 'المصدر مقطوع — لا يمكن التحويل إلى Online بدون تغذية 220V.';
    } else if (ups.mode === 'off') {
      ups.mode = 'bypass';
      ups.output220vOk = true;
      ups.lastNotice = 'بدأ الـ UPS على وضع ByPass (للصيانة فقط) — اضغط مرة ثانية للتحويل إلى Online.';
    } else if (ups.mode === 'bypass') {
      ups.mode = 'online';
      ups.output220vOk = true;
      ups.charging = ups.batteryPct < 100;
      ups.discharging = false;
      ups.lastNotice = 'تحوّل الـ UPS إلى وضع Online — يغذي اللوحة ويشحن البطاريات بآن واحد.';
    } else if (ups.mode === 'online') {
      ups.mode = 'bypass';
      ups.output220vOk = true;
      ups.charging = false;
      ups.discharging = false;
      ups.lastNotice = 'وضع ByPass مفعل (للصيانة فقط) — بدون حماية البطاريات عند انقطاع الكهرباء.';
    }
  } else if (action.type === 'hold_power_off') {
    const srcLive =
      busUp &&
      ups.feeders.controlMain160A &&
      ups.feeders.powerStationFeed &&
      ups.feeders.plc220v63A;
    if (srcLive) {
      ups.lastNotice = 'لإطفاء الـ UPS بالطريقة الصحيحة: اطفئ مصدر 220V أولاً من بنل Power Station، ثم اضغط مطولاً على زر Power.';
    } else {
      ups.mode = 'off';
      ups.charging = false;
      ups.discharging = false;
      ups.output220vOk = false;
      ups.lastNotice = 'تم إيقاف الـ UPS بأمان بعد فصل المصدر والضغط المطوّل على زر Power.';
    }
  } else if (action.type === 'set_battery_pct') {
    ups.batteryPct = clamp(action.value, 0, 100);
  }

  let nextPlc = prev.plc;
  if (!powerStationBreakerClosed) {
    nextPlc = clonePlc(prev.plc);
    (Object.keys(nextPlc.pumps) as PlcPumpId[]).forEach((pid) => {
      nextPlc.pumps[pid].running = false;
      nextPlc.pumps[pid].currentA = 0;
      nextPlc.pumps[pid].speedPct = 0;
    });
  }

  return {
    ...prev,
    powerStationBreakerClosed,
    plcUps: ups,
    plc: nextPlc,
  };
}

export function setPowerStationBreaker(
  prev: SimulationState,
  closed: boolean,
): SimulationState {
  const nextPlc = clonePlc(prev.plc);
  if (!closed) {
    (Object.keys(nextPlc.pumps) as PlcPumpId[]).forEach((pid) => {
      nextPlc.pumps[pid].running = false;
      nextPlc.pumps[pid].currentA = 0;
      nextPlc.pumps[pid].speedPct = 0;
    });
  }
  const baseUps = getPlcUps(prev);
  return {
    ...prev,
    powerStationBreakerClosed: closed,
    plcUps: {
      ...baseUps,
      feeders: {
        ...baseUps.feeders,
        powerStationFeed: closed,
      },
    },
    plc: nextPlc,
  };
}

export function operatePlcControl(
  prev: SimulationState,
  action: PlcAction,
): { next: SimulationState; blockedReason?: string } {
  const plc = clonePlc(prev.plc);
  const pwrOk = isPowerStationLive(prev);
  let blockedReason: string | undefined;

  if (action.type === 'set_mode') {
    plc.mode = action.mode;
    if (action.mode === 'off') {
      (Object.keys(plc.pumps) as PlcPumpId[]).forEach((pid) => {
        plc.pumps[pid].running = false;
        plc.pumps[pid].currentA = 0;
        plc.pumps[pid].speedPct = 0;
      });
      plc.transferActive = false;
      plc.recircActive = false;
    }
  } else if (action.type === 'toggle_sound') {
    plc.soundOn = !plc.soundOn;
  } else if (action.type === 'ack_all') {
    plc.alarms = plc.alarms.map((a) => ({
      ...a,
      acked: true,
      timeAckSec: a.active && a.timeAckSec === undefined ? prev.simTimeSec : a.timeAckSec,
    }));
  } else if (action.type === 'reset_all') {
    plc.faults = {
      strainerAClog: false,
      strainerBClog: false,
      p101aWindingHH: false,
      p102bSealLeak: false,
      p101aVibHH: false,
      p102aWindingHH: false,
      mov005Mismatch: false,
    };
    plc.movs.mov_005.fault = false;
    plc.movs.mov_005.mismatch = false;
    (Object.keys(plc.pumps) as PlcPumpId[]).forEach((pid) => {
      plc.pumps[pid].faultTrip = false;
      plc.pumps[pid].faultKind = 'none';
    });
    plc.alarms = plc.alarms.map((a) => ({
      ...a,
      active: false,
      acked: true,
      timeResetSec: prev.simTimeSec,
    }));
  } else if (action.type === 'set_fault') {
    plc.faults[action.key] = action.active;
    if (action.key === 'p101aWindingHH' && action.active) {
      plc.pumps.p101a.running = false;
      plc.pumps.p101a.faultTrip = true;
      plc.pumps.p101a.faultKind = 'winding_hh';
      plc.pumps.p101a.currentA = 0;
      plc.pumps.p101a.speedPct = 0;
    }
    if (action.key === 'p101aVibHH' && action.active) {
      plc.pumps.p101a.running = false;
      plc.pumps.p101a.faultTrip = true;
      plc.pumps.p101a.faultKind = 'vibration_hh';
      plc.pumps.p101a.currentA = 0;
      plc.pumps.p101a.speedPct = 0;
    }
    if (action.key === 'p102aWindingHH' && action.active) {
      plc.pumps.p102a.running = false;
      plc.pumps.p102a.faultTrip = true;
      plc.pumps.p102a.faultKind = 'winding_hh';
      plc.pumps.p102a.currentA = 0;
      plc.pumps.p102a.speedPct = 0;
    }
    if (action.key === 'p102bSealLeak' && action.active) {
      plc.pumps.p102b.running = false;
      plc.pumps.p102b.faultTrip = true;
      plc.pumps.p102b.faultKind = 'current_brn';
      plc.pumps.p102b.currentA = 0;
      plc.pumps.p102b.speedPct = 0;
    }
    if (action.key === 'mov005Mismatch') {
      plc.movs.mov_005.mismatch = action.active;
    }
  } else if (action.type === 'toggle_mov_remote') {
    plc.movs[action.id].remote = !plc.movs[action.id].remote;
  } else if (action.type === 'toggle_pump_remote') {
    plc.pumps[action.id].remote = !plc.pumps[action.id].remote;
  } else if (action.type === 'set_mov') {
    if (!pwrOk) {
      blockedReason = 'لا توجد تغذية من SWB-01 / PMCC-01 — أغلق قاطع Power Station لتشغيل مشغلات MOV.';
    } else if (plc.mode === 'off') {
      blockedReason = 'لوحة PLC على الوضع OFF — حوّلها إلى AUTO أو MANUAL أولاً.';
    } else {
      plc.movs[action.id].position = action.open ? 'open' : 'closed';
      // Snap halfway smoothly; stepSimulation finishes full stroke
      if (action.open && plc.movs[action.id].opening < 0.55) {
        plc.movs[action.id].opening = 0.6;
      } else if (!action.open && plc.movs[action.id].opening > 0.45) {
        plc.movs[action.id].opening = 0.4;
      }
      if (action.id === 'mov_005') {
        plc.recircActive = action.open;
      }
    }
  } else if (action.type === 'set_pump') {
    const pid = action.id;
    if (!action.run) {
      plc.pumps[pid].running = false;
      plc.pumps[pid].currentA = 0;
      plc.pumps[pid].speedPct = 0;
    } else if (!pwrOk) {
      blockedReason = 'لا توجد تغذية كهربائية من SWB-01 / PMCC-01 لمضخات الخزانات!';
    } else if (plc.mode === 'off') {
      blockedReason = 'مفتاح PLC على الوضع OFF — اختر AUTO أو MANUAL للتشغيل.';
    } else if (!plc.pumps[pid].remote) {
      blockedReason = `المضخة ${pid.toUpperCase()} على وضع LOCAL — حوّلها إلى REMOTE من نافذة PLC.`;
    } else if (pid === 'p101a' && plc.faults.p101aWindingHH) {
      blockedReason = 'عطل حرارة ملفات P-101A (>155°C) — أزل العطل ثم Reset All أولاً.';
    } else if (pid === 'p101a' && plc.faults.p101aVibHH) {
      blockedReason = 'عطل اهتزاز بيرنك P-101A (>7.0 mm/s RMS) — عالج العطل ثم Reset All أولاً.';
    } else if (pid === 'p102a' && plc.faults.p102aWindingHH) {
      blockedReason = 'عطل حرارة ملفات P-102A (>145°C) — أزل العطل ثم Reset All أولاً.';
    } else if (pid === 'p102b' && plc.faults.p102bSealLeak) {
      blockedReason = 'عطل I_102B2_BRN_ALM على P-102B — عالج العطل ثم Reset All أولاً.';
    } else {
      const tankSum = prev.flowTankALevel + prev.flowTankBLevel;
      if (pid === 'p101a') {
        if (tankSum <= 10) {
          blockedReason = 'مستوى خزانات الجريان منخفض جداً (<10%).';
        } else if (plc.movs.mov_001.opening < 0.5 || plc.movs.mov_002.opening < 0.5) {
          blockedReason = 'إنترلوك: افتح صمامي MOV-001 و MOV-002 بالكامل قبل تشغيل P-101A.';
        } else {
          plc.pumps.p101a.running = true;
          plc.pumps.p101a.faultTrip = false;
          plc.pumps.p101a.faultKind = 'none';
        }
      } else if (pid === 'p101b') {
        if (tankSum <= 10) {
          blockedReason = 'مستوى خزانات الجريان منخفض جداً (<10%).';
        } else if (plc.movs.mov_003.opening < 0.5 || plc.movs.mov_004.opening < 0.5) {
          blockedReason = 'إنترلوك: افتح صمامي MOV-003 و MOV-004 بالكامل قبل تشغيل P-101B.';
        } else {
          plc.pumps.p101b.running = true;
          plc.pumps.p101b.faultTrip = false;
          plc.pumps.p101b.faultKind = 'none';
        }
      } else if (pid === 'p102a') {
        if (!plc.pumps.p101a.running && !plc.pumps.p101b.running) {
          blockedReason = 'إنترلوك: شغّل إحدى مضخات البوستر (P-101A أو P-101B) قبل المضخة الرئيسية P-102A.';
        } else if (plc.movs.mov_006.opening < 0.5 || plc.movs.mov_007.opening < 0.5) {
          blockedReason = 'إنترلوك: افتح صمامي MOV-006 و MOV-007 بالكامل قبل تشغيل P-102A.';
        } else {
          plc.pumps.p102a.running = true;
          plc.pumps.p102a.faultTrip = false;
          plc.pumps.p102a.faultKind = 'none';
        }
      } else if (pid === 'p102b') {
        if (!plc.pumps.p101a.running && !plc.pumps.p101b.running) {
          blockedReason = 'إنترلوك: شغّل إحدى مضخات البوستر (P-101A أو P-101B) قبل المضخة الرئيسية P-102B.';
        } else if (plc.movs.mov_008.opening < 0.5 || plc.movs.mov_009.opening < 0.5) {
          blockedReason = 'إنترلوك: افتح صمامي MOV-008 و MOV-009 بالكامل قبل تشغيل P-102B.';
        } else {
          plc.pumps.p102b.running = true;
          plc.pumps.p102b.faultTrip = false;
          plc.pumps.p102b.faultKind = 'none';
        }
      }
    }
  } else if (action.type === 'set_transfer') {
    if (!pwrOk && action.active) {
      blockedReason = 'أغلق قاطع Power Station أولاً لبدء الضخ.';
    } else if (plc.mode === 'off' && action.active) {
      blockedReason = 'حوّل وضع PLC من OFF إلى AUTO أو MANUAL لبدء التصدير.';
    } else {
      plc.transferActive = action.active;
      if (action.active) {
        plc.movs.mov_001.position = 'open';
        plc.movs.mov_001.opening = 1;
        plc.movs.mov_002.position = 'open';
        plc.movs.mov_002.opening = 1;
        plc.movs.mov_006.position = 'open';
        plc.movs.mov_006.opening = 1;
        plc.movs.mov_007.position = 'open';
        plc.movs.mov_007.opening = 1;
        if (!plc.faults.p101aWindingHH) {
          plc.pumps.p101a.running = true;
        }
        plc.pumps.p102a.running = true;
      } else {
        plc.pumps.p102a.running = false;
        plc.pumps.p102b.running = false;
        plc.pumps.p101a.running = false;
        plc.pumps.p101b.running = false;
      }
    }
  } else if (action.type === 'set_recirc') {
    if (!pwrOk && action.active) {
      blockedReason = 'لا توجد تغذية من Power Station لتحريك صمام التدوير MOV-005.';
    } else {
      plc.recircActive = action.active;
      plc.movs.mov_005.position = action.active ? 'open' : 'closed';
      plc.movs.mov_005.opening = action.active ? 1 : 0;
    }
  } else if (action.type === 'set_sic') {
    if (action.which === 'a') plc.sic010a = clamp(action.value, 0, 100);
    else plc.sic010b = clamp(action.value, 0, 100);
  } else if (action.type === 'set_fic') {
    if (action.which === 'a') plc.fic010a = clamp(action.value, 0, 100);
    else plc.fic010b = clamp(action.value, 0, 100);
  }

  return {
    next: {
      ...prev,
      plc,
    },
    blockedReason,
  };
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
    switchgear: {
      ...prev.switchgear,
      feeders: { ...prev.switchgear.feeders },
      ro: {
        ...prev.switchgear.ro,
        currentA: [...prev.switchgear.ro.currentA] as [number, number, number],
      },
      ruhr: {
        ...prev.switchgear.ruhr,
        emkoTemps: [...prev.switchgear.ruhr.emkoTemps],
        emkoTempOverrides: [...prev.switchgear.ruhr.emkoTempOverrides],
        currentA: [...prev.switchgear.ruhr.currentA] as [number, number, number],
        faults: { ...prev.switchgear.ruhr.faults },
      },
      faults: {
        ...prev.switchgear.faults,
        feederFaults: { ...(prev.switchgear.faults?.feederFaults || {}) },
      },
    },
    plc: clonePlc(prev.plc),
  };

  const getValveOpen = (id: string, fallback = 1): number =>
    next.manualValves[id] !== undefined ? clamp(next.manualValves[id], 0, 1) : fallback;

  // 1. Electrical Switchgear, RO Unit & Instrument Air System
  const sg = next.switchgear;
  const utilityLive = prev.powerOk && sg.utilityBreakerClosed && !sg.faults.utilityLoss;
  const generatorLive = prev.generatorsRunning.a || prev.generatorsRunning.b;
  const busEnergized =
    sg.sourceSelector === 'utility' ? utilityLive : generatorLive;

  if (sg.faults.extLightingTrip) sg.extLightingOn = false;
  if (sg.faults.compAFault) sg.compARunCmd = false;
  if (sg.faults.compBFault) sg.compBRunCmd = false;
  (Object.keys(sg.faults.feederFaults) as FeederBreakerId[]).forEach((fk) => {
    if (sg.faults.feederFaults[fk]) sg.feeders[fk] = false;
  });

  const compARunning =
    busEnergized &&
    !sg.faults.compAFault &&
    sg.compARunCmd &&
    (sg.compSelector === 'a' || !sg.compBRunCmd || sg.faults.compBFault);
  const compBRunning =
    busEnergized &&
    !sg.faults.compBFault &&
    sg.compBRunCmd &&
    (sg.compSelector === 'b' || !sg.compARunCmd || sg.faults.compAFault);
  if (compARunning && !compBRunning) next.activeElecComp = 'a';
  else if (compBRunning && !compARunning) next.activeElecComp = 'b';

  // RO Section (Bay 7) live evaluation & trial readings
  sg.ro.powerOn = busEnergized;
  if (!sg.ro.powerOn || sg.ro.emergencyLatched || sg.ro.faultActive) {
    sg.ro.running = false;
    if (sg.ro.emergencyLatched || sg.ro.faultActive) {
      sg.ro.runCmd = false;
    }
  } else {
    sg.ro.running = sg.ro.runCmd;
  }
  const elecRipple = Math.sin(next.simTimeSec * 1.3);
  sg.ro.voltageV = sg.ro.powerOn
    ? Math.round((381 + elecRipple * 1.8) * 10) / 10
    : 0;
  sg.ro.currentA = sg.ro.running
    ? [
        Math.round((14.2 + Math.sin(next.simTimeSec * 1.7) * 0.25) * 10) / 10,
        Math.round((14.5 + Math.cos(next.simTimeSec * 1.4) * 0.25) * 10) / 10,
        Math.round((14.1 + Math.sin(next.simTimeSec * 1.1 + 1.2) * 0.22) * 10) / 10,
      ]
    : [0, 0, 0];

  // 1B. Ruhr Pump 2-Door Panel live EMKO thermal & pressure evaluation
  const prevRoSupplied = isRuhrBaySupplied(prev);
  const roSupplied = isRuhrBaySupplied(next);
  const evalPrevRuhr = evaluateRuhrPanel(prev.switchgear.ruhr, prev.simTimeSec, prevRoSupplied);
  const ruhr = sg.ruhr;

  if (!roSupplied) {
    ruhr.motorRunning = false;
    ruhr.runCmd = false;
    ruhr.resetLatched = false;
    ruhr.buzzerLatched = false;
    ruhr.buzzerSilenced = false;
  } else if (!ruhr.greenSelectorOn) {
    ruhr.motorRunning = false;
    ruhr.runCmd = false;
    ruhr.resetLatched = false;
    ruhr.buzzerLatched = false;
    ruhr.buzzerSilenced = false;
  }

  // EMKO thermal dynamics for TE1..TE7
  ruhr.emkoTemps = RUHR_EMKO_CHANNELS.map((ch, idx) => {
    const targetC = ruhr.motorRunning ? ch.runningNominalC : ch.ambientC;
    const rate = ruhr.motorRunning ? 0.14 : 0.09;
    return Math.round(approach(ruhr.emkoTemps[idx] ?? ch.ambientC, targetC, rate, dt) * 10) / 10;
  });

  // Live Suction & Discharge Pressures (bar) — coupled to S3 head, export path, AND recycle relief
  const roherSucOpen = getValveOpen('roher_suction_valve', 1);
  const expOpenNow = getValveOpen('export_line_valve', 1);
  const roherProdPathNow = Math.max(
    Math.min(getValveOpen('roher_prod_train_bv1', 1), getValveOpen('roher_prod_train_bv2', 1)) *
      (prev.roherProdCvOpening ?? 0),
    getValveOpen('roher_prod_train_bypass', 0),
  );
  const roherRecPathNow = Math.max(
    Math.min(getValveOpen('roher_recycle_train_bv1', 1), getValveOpen('roher_recycle_train_bv2', 1)) *
      (prev.roherRecycleCvOpening ?? 1),
    getValveOpen('roher_recycle_train_bypass', 0),
  );
  const sep3HeadRatio = clamp(prev.separators.sep_3.level / 32, 0.25, 1.35);
  const sep3HeadOk = prev.separators.sep_3.level > 2.2;
  const targetSucBar =
    roherSucOpen > 0.04 && sep3HeadOk
      ? ruhr.motorRunning
        ? 1.55 + sep3HeadRatio * 0.35 + roherRecPathNow * 0.22 + Math.sin(next.simTimeSec * 1.1) * 0.04
        : 1.75 + sep3HeadRatio * 0.42
      : 0.22;
  ruhr.suctionPressureBar =
    Math.round(approach(ruhr.suctionPressureBar, targetSucBar, 2.2, dt) * 100) / 100;

  const hasProdRelief = expOpenNow > 0.04 && roherProdPathNow > 0.05;
  const hasRecRelief = roherRecPathNow > 0.08;
  const targetDisBar =
    ruhr.motorRunning && roherSucOpen > 0.04 && sep3HeadOk
      ? hasProdRelief
        ? clamp(12.2 - roherRecPathNow * 2.1 - roherProdPathNow * 0.8 + Math.sin(next.simTimeSec * 1.8) * 0.14, 8.6, 13.5)
        : hasRecRelief
          ? clamp(9.4 + (1 - roherRecPathNow) * 3.8 + Math.sin(next.simTimeSec * 1.8) * 0.14, 8.2, 14.5)
          : 16.9
      : ruhr.suctionPressureBar;
  ruhr.dischargePressureBar =
    Math.round(approach(ruhr.dischargePressureBar, targetDisBar, 2.4, dt) * 100) / 100;

  // Automatic pressure switch trips if running dry or blocked discharge (without recycle relief)
  if (ruhr.motorRunning && (roherSucOpen <= 0.04 || !sep3HeadOk)) {
    ruhr.faults.suctionPs = true;
  }
  if (ruhr.motorRunning && !hasProdRelief && !hasRecRelief && ruhr.dischargePressureBar >= 15.2) {
    ruhr.faults.dischargePs = true;
  }

  const evalNowRuhr = evaluateRuhrPanel(ruhr, next.simTimeSec, roSupplied);
  if (evalNowRuhr.anyTripCondition || !evalNowRuhr.power24V) {
    ruhr.motorRunning = false;
    ruhr.runCmd = false;
    if (evalNowRuhr.anyTripCondition) {
      ruhr.resetLatched = false;
    }
  } else if (ruhr.runCmd && evalNowRuhr.ready && ruhr.modeSelector === '2') {
    ruhr.motorRunning = true;
  } else {
    ruhr.motorRunning = false;
  }

  const wasAlarming = evalPrevRuhr.anyTripCondition || evalPrevRuhr.anyTempWarning;
  const nowAlarming = evalNowRuhr.anyTripCondition || evalNowRuhr.anyTempWarning;
  if (!wasAlarming && nowAlarming && evalNowRuhr.power24V) {
    ruhr.buzzerLatched = true;
    ruhr.buzzerSilenced = false;
  } else if (!nowAlarming && evalNowRuhr.ready) {
    ruhr.buzzerLatched = false;
  }

  ruhr.voltageV = roSupplied ? sg.ro.voltageV : 0;
  ruhr.currentA = ruhr.motorRunning
    ? [
        Math.round((31.6 + Math.sin(next.simTimeSec * 1.9) * 0.45) * 10) / 10,
        Math.round((32.1 + Math.cos(next.simTimeSec * 1.6) * 0.45) * 10) / 10,
        Math.round((31.8 + Math.sin(next.simTimeSec * 1.3 + 0.9) * 0.4) * 10) / 10,
      ]
    : [0, 0, 0];

  const compRunning = prev.instrumentAirOk && (compARunning || compBRunning || prev.dieselRunning);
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

  // Independent Gauge Glass level & safety drain check (never touches controllers or float!)
  const updateGaugeGlass = (s: SimulationState['separators'][SeparatorId]): number => {
    const topOpen = s.gaugeGlassTopValveOpen;
    const botOpen = s.gaugeGlassBottomValveOpen;
    const drainOpen = s.gaugeGlassDrainOpen;
    s.gaugeGlassOpen = topOpen || botOpen;

    if (!topOpen && !botOpen) {
      // Properly isolated: warning clears and Drain lowers ONLY the glass tube safely!
      s.gaugeGlassDrainWarningActive = false;
      s.gaugeGlassDrainWarnSec = 0;
      if (drainOpen) {
        s.gaugeGlassLevel = Math.max(0, s.gaugeGlassLevel - 28.0 * dt);
      }
      return 0;
    }

    if (drainOpen) {
      // Un-isolated Drain! Immediate warning; after 6s grace period crude leaks out & empties separator!
      s.gaugeGlassDrainWarningActive = true;
      s.gaugeGlassDrainWarnSec += dt;
      s.gaugeGlassLevel = approach(s.gaugeGlassLevel, Math.max(0, s.level - 3.5), 3.0, dt);
      if (s.gaugeGlassDrainWarnSec >= 6.0) {
        return topOpen && botOpen ? 48.0 : 34.0;
      }
      return 0;
    }

    s.gaugeGlassDrainWarningActive = false;
    s.gaugeGlassDrainWarnSec = 0;
    if (topOpen && botOpen) {
      s.gaugeGlassLevel = approach(s.gaugeGlassLevel, s.level, 6.5, dt);
    } else if (botOpen) {
      s.gaugeGlassLevel = approach(s.gaugeGlassLevel, s.level, 2.0, dt);
    }
    return 0;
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
    const gaugeGlassDrainLoss = updateGaugeGlass(s);
    s.drainOpen = drainValveOpen > 0.04;
    const drainLoss = drainValveOpen * 4.5 + floatTopDrainLoss + gaugeGlassDrainLoss;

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
    if (gaugeGlassDrainLoss > 0) {
      s.level = Math.max(0.0, s.level - (gaugeGlassDrainLoss * 0.22) * dt);
    }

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

  // S3 Level Controller (Masoneilan 12813) computes a single 3-15 psi pneumatic signal.
  // The selector valve (ruhr_gas_air_valve) routes that signal either to:
  //   - Reciprocating pumps gas control valve (ATO / Fail Closed), OR
  //   - BOTH Ruhr pump pneumatic valves in OPPOSITE action:
  //       • roher_pneumatic_valve (Production): ATO (Fail Closed — normally closed, opens as signal rises)
  //       • roher_recycle_cv      (Recycle):    ATC (Fail Open   — normally open, closes as signal rises)
  const pumpsAirDivertedToRoher = (next.manualValves.ruhr_gas_air_valve ?? 0) >= 0.5;
  const s3DesiredOut = !airUsable
    ? 0
    : !pgCtrl.autoMode || pumpGasTrain.manualCvOverride !== null
      ? (pumpGasTrain.manualCvOverride ?? pgCtrl.manualOpening)
      : computeLoopOutput(
          'pumps_gas_cv',
          sep3.floatLevel,
          0.45,
          0.055,
          sep3FloatInCalTest || pgByp > 0.1,
        ) * airRatio;
  const s3DesiredPsi = airUsable ? 3 + s3DesiredOut * 12 : 0;
  const s3DesiredPos = airUsable ? applyPositionerCurve(s3DesiredOut, pgCtrl) : 0;
  const s3RatePsi = !airUsable ? 3.2 : !pgCtrl.autoMode || pumpGasTrain.manualCvOverride !== null ? 2.4 : 3.8;
  const s3RatePos = !airUsable ? 3.2 : !pgCtrl.autoMode || pumpGasTrain.manualCvOverride !== null ? 2.8 : 4.0;

  if (!airUsable || pumpsAirDivertedToRoher) {
    next.pumpsGasSignalPsi = approach(next.pumpsGasSignalPsi, 0, 3.2, dt);
    next.pumpsGasCvOpening = approach(next.pumpsGasCvOpening, 0, 3.2, dt);
  } else {
    next.pumpsGasSignalPsi = approach(next.pumpsGasSignalPsi, s3DesiredPsi, s3RatePsi, dt);
    next.pumpsGasCvOpening = approach(next.pumpsGasCvOpening, s3DesiredPos, s3RatePos, dt);
  }

  const prevRoherSig = next.roherSignalPsi ?? 0;
  const prevRoherProd = next.roherProdCvOpening ?? 0;
  const prevRoherRec = next.roherRecycleCvOpening ?? 1;
  const roherRatePsi = Math.max(s3RatePsi, 6.2);
  const roherRatePos = Math.max(s3RatePos, 5.5);
  if (!airUsable || !pumpsAirDivertedToRoher) {
    next.roherSignalPsi = approach(prevRoherSig, 0, roherRatePsi, dt);
    // Fail-safe positions when no pneumatic signal reaches Ruhr valves
    next.roherProdCvOpening = approach(prevRoherProd, 0, roherRatePos, dt); // ATO -> normally closed
    next.roherRecycleCvOpening = approach(prevRoherRec, 1, roherRatePos, dt); // ATC -> normally open
  } else {
    next.roherSignalPsi = approach(prevRoherSig, s3DesiredPsi, roherRatePsi, dt);
    next.roherProdCvOpening = approach(prevRoherProd, s3DesiredPos, roherRatePos, dt); // ATO -> opens with signal
    next.roherRecycleCvOpening = approach(prevRoherRec, clamp(1 - s3DesiredPos, 0, 1), roherRatePos, dt); // ATC -> closes oppositely
  }

  const invDt = 1 / Math.max(0.001, dt);
  next.cvMotion.pumps_gas_cv = (next.pumpsGasCvOpening - prevPumpsGasCv) * invDt;
  next.roherProdCvMotion = (next.roherProdCvOpening - prevRoherProd) * invDt;
  next.roherRecycleCvMotion = (next.roherRecycleCvOpening - prevRoherRec) * invDt;
  sep3.levelSignalPsi = pumpsAirDivertedToRoher ? next.roherSignalPsi : next.pumpsGasSignalPsi;
  sep3.oilCvOpening = pumpsAirDivertedToRoher ? next.roherProdCvOpening : next.pumpsGasCvOpening;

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

  // Reciprocating Pumps Dual Path:
  // Path 1 -> Metering Station (منظومة العدادات) -> Direct Export
  // Path 2 -> Flow Tanks A & B (الخزانات)
  const toMeterOpen = getValveOpen('pumps_to_meter_valve', 1);
  const toTanksOpen = getValveOpen('pumps_to_tanks_valve', 1);
  const pathSum = Math.max(0.001, toMeterOpen + toTanksOpen);
  const anyRecipPathOpen = toMeterOpen > 0.04 || toTanksOpen > 0.04;
  const recipOutFactor = anyRecipPathOpen ? clamp(Math.max(toMeterOpen, toTanksOpen), 0.25, 1.0) : 0;

  const effectivePumpFlow = hasGasDrive ? activePumpEquiv * 48.0 * effectivePumpGasOpen : 0;
  const roherSucAmt = getValveOpen('roher_suction_valve', 1);
  const roherProdBv1 = getValveOpen('roher_prod_train_bv1', 1);
  const roherProdBv2 = getValveOpen('roher_prod_train_bv2', 1);
  const roherProdBypass = getValveOpen('roher_prod_train_bypass', 0);
  const roherProdCvEff = clamp(next.roherProdCvOpening ?? 0, 0, 1);
  const roherProdCvOpen =
    roherProdBv1 > 0.04 && roherProdBv2 > 0.04
      ? Math.min(roherProdBv1, roherProdBv2) * roherProdCvEff
      : 0;
  const roherProdPathAmt = clamp(Math.max(roherProdCvOpen, roherProdBypass), 0, 1);
  const roherFlow =
    sg.ruhr.motorRunning && roherSucAmt > 0.04 && exportLineOpen > 0.04 && roherProdPathAmt > 0.04
      ? 28.0 * roherSucAmt * roherProdPathAmt * clamp(0.2 + exportLineOpen * 0.8, 0, 1)
      : 0;
  const tankAvgPre = (next.flowTankALevel + next.flowTankBLevel) * 0.5;
  // Hydrostatic backpressure from Flow Tanks resists incoming oil as tanks approach full
  const tankBackpressureFactor = clamp((95 - tankAvgPre) / 14, 0.12, 1.0);
  const sep3HeadFactor = clamp(sep3.level / 28, 0.2, 1.35);

  const s3DirectTanksOpen = getValveOpen('s3_direct_to_tanks_valve', 0);
  // Direct 8" gravity line from S3 straight to Flow Tanks A/B:
  // Opening it drops S3 level -> lc_sep3_12813 immediately closes pneumatic valves to compensate,
  // AND the drained flow actually fills Flow Tanks A & B!
  const s3DirectTanksFlow =
    sep3.level > 2.2 && s3DirectTanksOpen > 0.04
      ? 28.0 * s3DirectTanksOpen * sep3HeadFactor * tankBackpressureFactor
      : 0;
  const pumpedExportFlow = sep3.level > 2.2 ? (effectivePumpFlow + roherFlow) * recipOutFactor : 0;
  sep3.oilOutFlow = pumpedExportFlow + s3DirectTanksFlow;

  const recipToMeterFlow =
    anyRecipPathOpen && exportLineOpen > 0.04
      ? pumpedExportFlow * (toMeterOpen / pathSum) * exportLineOpen
      : 0;
  const recipToTanksFlow =
    anyRecipPathOpen && exportLineOpen > 0.04
      ? pumpedExportFlow * (toTanksOpen / pathSum) * exportLineOpen * tankBackpressureFactor
      : 0;

  const sep3DrainAmt = getValveOpen('sep_3_drain_valve', sep3.drainOpen ? 1 : 0);
  const sep3FloatLoss =
    sep3.floatDrainOpen && (sep3.floatTopValveOpen || sep3.floatBottomValveOpen) ? 1.8 : 0;
  const sep3GaugeLoss = updateGaugeGlass(sep3);
  sep3.drainOpen = sep3DrainAmt > 0.04;
  const sep3DrainLoss = sep3DrainAmt * 3.2 + sep3FloatLoss + sep3GaugeLoss;
  sep3.level = clamp(
    sep3.level + (sep3.oilInFlow - sep3.oilOutFlow - sep3DrainLoss) * 0.048 * dt,
    0.0,
    59.0,
  );
  if (sep3GaugeLoss > 0) {
    sep3.level = Math.max(0.0, sep3.level - (sep3GaugeLoss * 0.22) * dt);
  }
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

  // Direct Export Metering (Path 1 -> منظومة العدادات)
  next.exportRateM3h = recipToMeterFlow;
  next.exportTotalM3 += (next.exportRateM3h / 3600) * dt;

  // 2B. Flow Tanks + Tank Pumps (P-101A/B, P-102A/B, Strainers, MOV-001..009) & Water Seal Drum
  const plc = next.plc;
  const powerStationLive = isPowerStationLive(next);

  // Smoothly actuate MOV-001..009 when Power Station is live + update yellow mismatch state
  (Object.keys(plc.movs) as PlcMovId[]).forEach((mid) => {
    const mov = plc.movs[mid];
    const targetOpen = mov.position === 'open' ? 1.0 : 0.0;
    if (powerStationLive && plc.mode !== 'off') {
      mov.opening = clamp(approach(mov.opening, targetOpen, 2.4, dt), 0, 1);
      if (Math.abs(mov.opening - targetOpen) < 0.02) mov.opening = targetOpen;
    }
    const travelingMismatch = Math.abs(mov.opening - targetOpen) > 0.04;
    mov.mismatch = mid === 'mov_005' && plc.faults.mov005Mismatch ? true : travelingMismatch;
  });
  plc.recircActive = plc.movs.mov_005.opening > 0.4;

  const tankSumNow = next.flowTankALevel + next.flowTankBLevel;
  // Booster & Main Pump interlocks
  if (!powerStationLive || plc.mode === 'off' || tankSumNow <= 8) {
    plc.pumps.p101a.running = false;
    plc.pumps.p101b.running = false;
    plc.pumps.p102a.running = false;
    plc.pumps.p102b.running = false;
  }

  if (plc.faults.p101aWindingHH) {
    plc.pumps.p101a.running = false;
    plc.pumps.p101a.faultTrip = true;
    plc.pumps.p101a.faultKind = 'winding_hh';
  }
  if (plc.faults.p101aVibHH) {
    plc.pumps.p101a.running = false;
    plc.pumps.p101a.faultTrip = true;
    plc.pumps.p101a.faultKind = 'vibration_hh';
  }
  if (plc.faults.p102aWindingHH) {
    plc.pumps.p102a.running = false;
    plc.pumps.p102a.faultTrip = true;
    plc.pumps.p102a.faultKind = 'winding_hh';
  }
  if (plc.faults.p102bSealLeak) {
    plc.pumps.p102b.running = false;
    plc.pumps.p102b.faultTrip = true;
    plc.pumps.p102b.faultKind = 'current_brn';
  }

  if (plc.pumps.p101a.running && (plc.movs.mov_001.opening < 0.35 || plc.movs.mov_002.opening < 0.35)) {
    plc.pumps.p101a.running = false;
    plc.pumps.p101a.faultTrip = true;
    plc.pumps.p101a.faultKind = 'interlock';
  }
  if (plc.pumps.p101b.running && (plc.movs.mov_003.opening < 0.35 || plc.movs.mov_004.opening < 0.35)) {
    plc.pumps.p101b.running = false;
    plc.pumps.p101b.faultTrip = true;
    plc.pumps.p101b.faultKind = 'interlock';
  }

  let anyBoosterOn = plc.pumps.p101a.running || plc.pumps.p101b.running;
  if (plc.pumps.p102a.running && (!anyBoosterOn || plc.movs.mov_006.opening < 0.35 || plc.movs.mov_007.opening < 0.35)) {
    plc.pumps.p102a.running = false;
    plc.pumps.p102a.faultTrip = true;
    plc.pumps.p102a.faultKind = 'interlock';
  }
  if (plc.pumps.p102b.running && (!anyBoosterOn || plc.movs.mov_008.opening < 0.35 || plc.movs.mov_009.opening < 0.35)) {
    plc.pumps.p102b.running = false;
    plc.pumps.p102b.faultTrip = true;
    plc.pumps.p102b.faultKind = 'interlock';
  }

  // Full AUTO control for Booster (P-101A/B) & Main Export (P-102A/B) pumps when PLC is in AUTO
  const tankAvgForAuto = (next.flowTankALevel + next.flowTankBLevel) * 0.5;
  if (powerStationLive && plc.mode === 'auto' && tankSumNow > 8) {
    const p101aHealthy = !plc.faults.p101aWindingHH && !plc.faults.p101aVibHH && !plc.pumps.p101a.faultTrip;
    const p101bHealthy = !plc.pumps.p101b.faultTrip;
    const p102aHealthy = !plc.faults.p102aWindingHH && !plc.pumps.p102a.faultTrip;
    const p102bHealthy = !plc.faults.p102bSealLeak && !plc.pumps.p102b.faultTrip;

    // 1. Keep at least one Booster pump running when tank level recovers (>= 22%) or switch over if lead trips
    if (tankAvgForAuto >= 22) {
      if (!plc.pumps.p101a.running && !plc.pumps.p101b.running) {
        if (p101aHealthy) {
          plc.movs.mov_001.position = 'open';
          plc.movs.mov_002.position = 'open';
          if (plc.movs.mov_001.opening >= 0.4 && plc.movs.mov_002.opening >= 0.4) {
            plc.pumps.p101a.running = true;
          }
        } else if (p101bHealthy) {
          plc.movs.mov_003.position = 'open';
          plc.movs.mov_004.position = 'open';
          if (plc.movs.mov_003.opening >= 0.4 && plc.movs.mov_004.opening >= 0.4) {
            plc.pumps.p101b.running = true;
          }
        }
      }
      // 2. High tank level auto-assist: bring standby booster B online above 82%, stop below 62%
      if (tankAvgForAuto >= 82 && plc.pumps.p101a.running && !plc.pumps.p101b.running && p101bHealthy) {
        plc.movs.mov_003.position = 'open';
        plc.movs.mov_004.position = 'open';
        if (plc.movs.mov_003.opening >= 0.4 && plc.movs.mov_004.opening >= 0.4) {
          plc.pumps.p101b.running = true;
        }
      } else if (tankAvgForAuto <= 62 && plc.pumps.p101a.running && plc.pumps.p101b.running && p101aHealthy) {
        plc.pumps.p101b.running = false;
      }

      // 3. Keep at least one Main Export pump running whenever a Booster is active (auto standby switchover on trip)
      const boosterNowOn = plc.pumps.p101a.running || plc.pumps.p101b.running;
      if (boosterNowOn) {
        if (!plc.pumps.p102a.running && !plc.pumps.p102b.running) {
          if (p102aHealthy) {
            plc.movs.mov_006.position = 'open';
            plc.movs.mov_007.position = 'open';
            if (plc.movs.mov_006.opening >= 0.4 && plc.movs.mov_007.opening >= 0.4) {
              plc.pumps.p102a.running = true;
              if (plc.sic010a < 40) plc.sic010a = 100;
            }
          } else if (p102bHealthy) {
            plc.movs.mov_008.position = 'open';
            plc.movs.mov_009.position = 'open';
            if (plc.movs.mov_008.opening >= 0.4 && plc.movs.mov_009.opening >= 0.4) {
              plc.pumps.p102b.running = true;
              if (plc.sic010b < 40) plc.sic010b = 100;
            }
          }
        }
        // 4. High tank level auto-assist: bring standby main pump B online above 82%, stop below 62%
        if (tankAvgForAuto >= 82 && plc.pumps.p102a.running && !plc.pumps.p102b.running && p102bHealthy) {
          plc.movs.mov_008.position = 'open';
          plc.movs.mov_009.position = 'open';
          if (plc.movs.mov_008.opening >= 0.4 && plc.movs.mov_009.opening >= 0.4) {
            plc.pumps.p102b.running = true;
            if (plc.sic010b < 40) plc.sic010b = 90;
          }
        } else if (tankAvgForAuto <= 62 && plc.pumps.p102a.running && plc.pumps.p102b.running && p102aHealthy) {
          plc.pumps.p102b.running = false;
        }
      }
    }
  }

  anyBoosterOn = plc.pumps.p101a.running || plc.pumps.p101b.running;

  const trainAFlowFactor = plc.pumps.p101a.running
    ? plc.movs.mov_001.opening * plc.movs.mov_002.opening * (plc.faults.strainerAClog ? 0.42 : 1.0)
    : 0;
  const trainBFlowFactor = plc.pumps.p101b.running
    ? plc.movs.mov_003.opening * plc.movs.mov_004.opening * (plc.faults.strainerBClog ? 0.42 : 1.0)
    : 0;

  const targetPdtA = plc.faults.strainerAClog
    ? 1.92 + Math.sin(next.simTimeSec * 1.4) * 0.05
    : plc.pumps.p101a.running
      ? 0.14 + Math.sin(next.simTimeSec * 1.1) * 0.02
      : 0.02;
  const targetPdtB = plc.faults.strainerBClog
    ? 1.88 + Math.cos(next.simTimeSec * 1.4) * 0.05
    : plc.pumps.p101b.running
      ? 0.14 + Math.cos(next.simTimeSec * 1.1) * 0.02
      : 0.02;
  plc.pdt001a = Math.round(approach(plc.pdt001a, targetPdtA, 2.2, dt) * 100) / 100;
  plc.pdt001b = Math.round(approach(plc.pdt001b, targetPdtB, 2.2, dt) * 100) / 100;

  // Couple Booster suction head (PT-010 / PT-012) directly to live Flow Tank A & B hydrostatic level
  const tankAHeadFactor = clamp(next.flowTankALevel / 60, 0.3, 1.55);
  const tankBHeadFactor = clamp(next.flowTankBLevel / 60, 0.3, 1.55);
  const tankAvgHead = (tankAHeadFactor + tankBHeadFactor) * 0.5;
  const tankAvgNow = (next.flowTankALevel + next.flowTankBLevel) * 0.5;

  plc.pt010 = Math.round(
    approach(
      plc.pt010,
      plc.movs.mov_001.opening > 0.3
        ? (plc.faults.strainerAClog ? 0.06 : 0.08 + (next.flowTankALevel / 100) * 0.28)
        : 0.04,
      2.5,
      dt,
    ) * 100,
  ) / 100;
  plc.pt012 = Math.round(
    approach(
      plc.pt012,
      plc.movs.mov_003.opening > 0.3
        ? (plc.faults.strainerBClog ? 0.06 : 0.08 + (next.flowTankBLevel / 100) * 0.28)
        : 0.04,
      2.5,
      dt,
    ) * 100,
  ) / 100;

  // In PLC Auto mode, rising tank level automatically boosts export demand to protect tanks from overflow
  const autoTankTrim =
    plc.mode === 'auto'
      ? tankAvgNow >= 74
        ? clamp(1 + (tankAvgNow - 74) * 0.012, 1.0, 1.24)
        : tankAvgNow <= 28
          ? clamp(1 - (28 - tankAvgNow) * 0.015, 0.68, 1.0)
          : 1.0
      : 1.0;

  const boosterHdrBar = anyBoosterOn
    ? (2.5 + tankAvgHead * 0.45) *
      clamp(trainAFlowFactor + trainBFlowFactor, 0.35, 1.2) *
      (1 - plc.movs.mov_005.opening * 0.32)
    : 0.14 + tankAvgHead * 0.08;
  plc.pt014 = Math.round(
    approach(plc.pt014, plc.movs.mov_006.opening > 0.3 ? boosterHdrBar : 0.2, 2.6, dt) * 100,
  ) / 100;
  plc.pt016 = Math.round(
    approach(plc.pt016, plc.movs.mov_008.opening > 0.3 ? boosterHdrBar : 0.19, 2.6, dt) * 100,
  ) / 100;

  const mainAScale = plc.pumps.p102a.running
    ? clamp((plc.sic010a / 100) * autoTankTrim, 0.4, 1.2) * plc.movs.mov_007.opening
    : 0;
  const mainBScale = plc.pumps.p102b.running
    ? clamp((plc.sic010b / 100) * autoTankTrim, 0.4, 1.2) * plc.movs.mov_009.opening
    : 0;

  plc.pt019a = Math.round(
    approach(plc.pt019a, mainAScale > 0 ? (7.6 + tankAvgHead * 0.45) * clamp(mainAScale, 0.65, 1.12) : 0.35, 2.4, dt) * 100,
  ) / 100;
  plc.pt019b = Math.round(
    approach(plc.pt019b, mainBScale > 0 ? (7.5 + tankAvgHead * 0.45) * clamp(mainBScale, 0.65, 1.12) : 0.35, 2.4, dt) * 100,
  ) / 100;

  const nextFtA = Math.round(
    approach(plc.ft018a ?? plc.ft010a, mainAScale > 0 ? 42.0 * mainAScale * clamp(plc.fic010a / 86, 0.45, 1.2) * clamp(0.82 + tankAvgHead * 0.18, 0.75, 1.15) : 0, 2.4, dt) * 10,
  ) / 10;
  const nextFtB = Math.round(
    approach(plc.ft018b ?? plc.ft010b, mainBScale > 0 ? 42.0 * mainBScale * clamp(plc.fic010b / 86, 0.45, 1.2) * clamp(0.82 + tankAvgHead * 0.18, 0.75, 1.15) : 0, 2.4, dt) * 10,
  ) / 10;
  plc.ft018a = nextFtA;
  plc.ft018b = nextFtB;
  plc.ft010a = nextFtA;
  plc.ft010b = nextFtB;

  plc.pumps.p101a.speedPct = plc.pumps.p101a.running ? 96 : 0;
  plc.pumps.p101a.currentA = plc.pumps.p101a.running ? Math.round(((17.2 + tankAHeadFactor * 1.4) + Math.sin(next.simTimeSec * 1.6) * 0.3) * 10) / 10 : 0;
  plc.pumps.p101b.speedPct = plc.pumps.p101b.running ? 96 : 0;
  plc.pumps.p101b.currentA = plc.pumps.p101b.running ? Math.round(((17.0 + tankBHeadFactor * 1.4) + Math.cos(next.simTimeSec * 1.6) * 0.3) * 10) / 10 : 0;
  plc.pumps.p102a.speedPct = plc.pumps.p102a.running ? Math.round(clamp(plc.sic010a * autoTankTrim, 35, 100)) : 0;
  plc.pumps.p102a.currentA = plc.pumps.p102a.running ? Math.round((64.2 * clamp(mainAScale, 0.5, 1.18) + Math.sin(next.simTimeSec * 1.4) * 0.7) * 10) / 10 : 0;
  plc.pumps.p102b.speedPct = plc.pumps.p102b.running ? Math.round(clamp(plc.sic010b * autoTankTrim, 35, 100)) : 0;
  plc.pumps.p102b.currentA = plc.pumps.p102b.running ? Math.round((63.8 * clamp(mainBScale, 0.5, 1.18) + Math.cos(next.simTimeSec * 1.4) * 0.7) * 10) / 10 : 0;

  // Update Progetti datasheet instruments (VE/VT, TT-PO/PS, TT-W1..W6, TT-MF/MR, TI-03, LT API 65)
  const t = next.simTimeSec;
  (['p101a', 'p101b', 'p102a', 'p102b'] as PlcPumpId[]).forEach((pid, idx) => {
    const ps = plc.pumps[pid];
    const isMain = pid === 'p102a' || pid === 'p102b';
    const inst = ps.instruments ?? makeDefaultInstruments(pid, ps.running);
    const run = ps.running;
    const vibSpike = pid === 'p101a' && plc.faults.p101aVibHH;
    const windSpike =
      (pid === 'p101a' && plc.faults.p101aWindingHH) ||
      (pid === 'p102a' && plc.faults.p102aWindingHH);

    const tgtVibA = vibSpike ? 7.6 : run ? (isMain ? 1.85 : 1.48) + Math.sin(t * 2.1 + idx) * 0.14 : 0.1;
    const tgtVibB = vibSpike ? 7.2 : run ? (isMain ? 1.92 : 1.56) + Math.cos(t * 1.9 + idx) * 0.15 : 0.1;
    inst.vibNdeMmS = Math.round(approach(inst.vibNdeMmS, tgtVibA, 1.8, dt) * 100) / 100;
    inst.vibDeMmS = Math.round(approach(inst.vibDeMmS, tgtVibB, 1.8, dt) * 100) / 100;

    const tgtBrg = run ? (isMain ? 57.0 : 52.8) : 33.0;
    inst.pumpBrgTempNdeC = Math.round(approach(inst.pumpBrgTempNdeC, tgtBrg + Math.sin(t * 0.5 + idx) * 0.6, 3.2, dt) * 10) / 10;
    inst.pumpBrgTempDeC = Math.round(approach(inst.pumpBrgTempDeC, tgtBrg + 1.2 + Math.cos(t * 0.4 + idx) * 0.6, 3.2, dt) * 10) / 10;
    inst.casingTempC = Math.round(approach(inst.casingTempC, run ? (isMain ? 44.5 : 40.2) : 32.0, 2.0, dt) * 10) / 10;
    inst.api65LevelAMm = Math.round(140 + Math.sin(t * 0.25 + idx) * 4);
    inst.api65LevelBMm = Math.round(137 + Math.cos(t * 0.25 + idx) * 4);

    const baseWind = windSpike ? (isMain ? 151 : 162) : run ? (isMain ? 74.5 : 80.2) : 33.0;
    inst.motorWindingC = inst.motorWindingC.map((w, wi) =>
      Math.round(approach(w, baseWind + (wi % 3) * 0.9 + Math.sin(t * 0.35 + wi) * 0.4, 5.5, dt) * 10) / 10,
    );
    if (isMain) {
      inst.motorBrgTempDeC = Math.round(approach(inst.motorBrgTempDeC ?? 33, run ? 64.8 : 33.0, 2.8, dt) * 10) / 10;
      inst.motorBrgTempNdeC = Math.round(approach(inst.motorBrgTempNdeC ?? 33, run ? 62.5 : 33.0, 2.8, dt) * 10) / 10;
      inst.shaftPowerKw = run ? Math.round(418 * clamp(ps.speedPct / 100, 0.35, 1.08)) : 0;
    }
    ps.instruments = inst;
  });

  const buzrganFlowM3h = nextFtA + nextFtB;
  plc.buzrganTotalM3 += (buzrganFlowM3h / 3600) * dt;
  plc.transferActive = plc.pumps.p102a.running || plc.pumps.p102b.running;

  // Both Reciprocating Pumps export (Path 1) and Flow Tanks export return to the
  // single shared Metering Station & Export Pipeline.
  next.exportRateM3h = recipToMeterFlow + buzrganFlowM3h;
  next.exportTotalM3 += (buzrganFlowM3h / 3600) * dt;

  // Flow Tanks A & B Level Balance — now includes direct S3->Tanks 8" line (s3DirectTanksFlow)!
  const boosterDrawM3h =
    (plc.pumps.p101a.running ? 36 * trainAFlowFactor * tankAHeadFactor : 0) +
    (plc.pumps.p101b.running ? 36 * trainBFlowFactor * tankBHeadFactor : 0);
  const recircReturnM3h = anyBoosterOn ? plc.movs.mov_005.opening * 24 : 0;
  const tankNetM3h = recipToTanksFlow + s3DirectTanksFlow + recircReturnM3h - boosterDrawM3h;
  const tankLevelDelta = tankNetM3h * 0.012 * dt;
  next.flowTankALevel = clamp(next.flowTankALevel + tankLevelDelta * 0.52, 6, 94);
  next.flowTankBLevel = clamp(next.flowTankBLevel + tankLevelDelta * 0.48, 6, 94);

  // Sync Progetti PEG T1 HMI Alarms cleanly
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_pdt001a',
    'PDT-001A',
    'STRAINER_A_DIFF_PRESS_HIGH_HIGH',
    'HH',
    plc.faults.strainerAClog || plc.pdt001a >= 1.5,
    next.simTimeSec,
  );
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_pdt001b',
    'PDT-001B',
    'STRAINER_B_DIFF_PRESS_HIGH_HIGH',
    'HH',
    plc.faults.strainerBClog || plc.pdt001b >= 1.5,
    next.simTimeSec,
  );
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_p101a_hh',
    'TT_101A_W1_TRIP',
    'BOOSTER P-101A MOTOR WINDING TEMP TRIP (>155°C)',
    'HH',
    plc.faults.p101aWindingHH,
    next.simTimeSec,
  );
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_p101a_vib',
    'VT_101A_A_TRIP',
    'BOOSTER P-101A BEARING VIBRATION TRIP (>7.0 mm/s)',
    'HH',
    Boolean(plc.faults.p101aVibHH),
    next.simTimeSec,
  );
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_p102a_hh',
    'TT_102A_W1_TRIP',
    'MAIN P-102A MOTOR WINDING TEMP TRIP (>145°C)',
    'HH',
    Boolean(plc.faults.p102aWindingHH),
    next.simTimeSec,
  );
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_p102b_brn',
    'I_102B2_BRN_ALM',
    'SWB-01 MAIN PUMP P-102B ACTUAL CURRENT BURN OUT',
    'HH',
    plc.faults.p102bSealLeak || plc.pumps.p102b.faultTrip,
    next.simTimeSec,
  );
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_xa_005',
    'XA_005_ALM',
    'BOOSTER PUMP RECIRCULATION VALVE DISCREPANCY ALARM',
    'ALM',
    Boolean(plc.faults.mov005Mismatch),
    next.simTimeSec,
  );
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_xsl_005',
    'XSL_005_ALM',
    'BOOSTER PUMP RECIRCULATION VALVE IN LOCAL',
    'ALM',
    !plc.movs.mov_005.remote,
    next.simTimeSec,
  );
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_xsl_009',
    'XSL_009_ALM',
    'MAIN PUMP P-102B DISCHARGE VALVE IN LOCAL',
    'ALM',
    !plc.movs.mov_009.remote,
    next.simTimeSec,
  );
  // Real-time Flow Tank A & B level alarms (coupled to S3 direct line, pumps & export)
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_tank_a_h',
    'LT_TANK_A_H',
    'FLOW TANK A LEVEL HIGH (>=80%)',
    'H',
    next.flowTankALevel >= 80 && next.flowTankALevel < 90,
    next.simTimeSec,
  );
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_tank_a_hh',
    'LT_TANK_A_HH',
    'FLOW TANK A LEVEL HIGH-HIGH (>=90%)',
    'HH',
    next.flowTankALevel >= 90,
    next.simTimeSec,
  );
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_tank_b_h',
    'LT_TANK_B_H',
    'FLOW TANK B LEVEL HIGH (>=80%)',
    'H',
    next.flowTankBLevel >= 80 && next.flowTankBLevel < 90,
    next.simTimeSec,
  );
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_tank_b_hh',
    'LT_TANK_B_HH',
    'FLOW TANK B LEVEL HIGH-HIGH (>=90%)',
    'HH',
    next.flowTankBLevel >= 90,
    next.simTimeSec,
  );
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_tank_low',
    'LT_TANK_L',
    'FLOW TANKS LEVEL LOW (<=20%)',
    'H',
    Math.min(next.flowTankALevel, next.flowTankBLevel) <= 20,
    next.simTimeSec,
  );
  plc.alarms = pushPlcAlarm(
    plc.alarms,
    'alm_pwr_stn',
    'SWB_01_BUS',
    'SWB-01 / PMCC-01 FEEDER BREAKER TRIP OFF',
    'H',
    !next.powerStationBreakerClosed,
    next.simTimeSec,
  );

  // Realistic PLC UPS & Battery Bank simulation (PDF: ByPass / Online / Battery auto-transfer)
  const curUps = getPlcUps(next);
  const ups: PlcUpsState = {
    ...curUps,
    feeders: { ...curUps.feeders },
  };
  const upsSrcLive = isPlcUpsSourceLive({ ...next, plcUps: ups });
  if (upsSrcLive) {
    if (ups.mode === 'battery') {
      ups.mode = 'online';
    }
    if (ups.mode === 'online') {
      ups.output220vOk = true;
      ups.discharging = false;
      if (ups.batteryPct < 100) {
        ups.batteryPct = Math.min(100, ups.batteryPct + dt * 2.2);
        ups.charging = true;
      } else {
        ups.charging = false;
      }
    } else if (ups.mode === 'bypass') {
      ups.output220vOk = true;
      ups.charging = false;
      ups.discharging = false;
    } else {
      ups.output220vOk = false;
      ups.charging = false;
      ups.discharging = false;
    }
  } else {
    ups.charging = false;
    if (ups.mode === 'online' || ups.mode === 'battery') {
      if (ups.batteryPct > 0.2) {
        ups.mode = 'battery';
        ups.discharging = true;
        ups.output220vOk = true;
        ups.batteryPct = Math.max(0, ups.batteryPct - dt * 1.4);
      } else {
        ups.batteryPct = 0;
        ups.mode = 'off';
        ups.discharging = false;
        ups.output220vOk = false;
      }
    } else {
      // Bypass offers NO battery backup during outage
      ups.discharging = false;
      ups.output220vOk = false;
    }
  }
  next.plcUps = ups;

  // Ground Water Seal Drum level
  next.waterSealLevelPct = clamp(68 + Math.sin(next.simTimeSec * 0.35) * 1.4, 55, 80);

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
    } else if (next.activeFault === 'h2s_pump_leak') {
      const pumpBSuc = getValveOpen('pump_b_suction_valve', 1);
      const pgBv1Now = getValveOpen('pumps_gas_train_bv1', 1);
      const pgBv2Now = getValveOpen('pumps_gas_train_bv2', 1);
      if (pumpBSuc < 0.15 && (pgBv1Now < 0.15 || pgBv2Now < 0.15)) {
        next.activeFault = 'none';
        next.faultResolvedReport = {
          scenario: 'h2s_pump_leak',
          resolved: true,
          resultTitleAr: 'تم عزل تسرب غاز H₂S السام في منطقة المضخات وتأمين المحطة!',
          causeAr:
            'فشل حشوة (Gland / Packing) المضخة الترددية B أدى لتسرّب غاز كبريتيد الهيدروجين السام (H₂S) مع استمرار تغذية النفط والغاز.',
          fixSummaryAr:
            'بعد الإخلاء بإتجاه الهواء نحو نقطة التجمع، تم عزل صمام سحب المضخة المتسربة B وإغلاق صمام تغذية غاز المضخات فأُوقف مصدر التسرب بالكامل.',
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
    const sg = sim.switchgear;
    const busLive =
      sg.sourceSelector === 'utility'
        ? sim.powerOk && sg.utilityBreakerClosed
        : sim.generatorsRunning.a || sim.generatorsRunning.b;
    const compALive = busLive && sg.compARunCmd && (sg.compSelector === 'a' || !sg.compBRunCmd);
    const compBLive = busLive && sg.compBRunCmd && (sg.compSelector === 'b' || !sg.compARunCmd);
    if (pipeId.includes('comp_a')) {
      return compALive ? 1.0 : 0;
    }
    if (pipeId.includes('comp_b')) {
      return compBLive ? 1.0 : 0;
    }
    if (pipeId.includes('comp_diesel')) return sim.dieselRunning ? 1.1 : 0;
    if (pipeId === 'pipe_comp_hdr_to_air_tank') {
      return compALive || compBLive || sim.dieselRunning ? 1.0 : 0;
    }
    if (pipeId === 'pipe_air_tank_to_hdr_valve') {
      return sim.airTankBar > 1.2 && getV('air_header_valve', 1) > 0.04 ? getV('air_header_valve', 1) : 0;
    }
    const airVal = getV('air_header_valve', sim.airHeaderValveOpen ? 1 : 0);
    const airOk = sim.airTankBar > 1.2 && sim.instrumentAirOk && airVal > 0.04;
    if (
      pipeId === 'pipe_air_to_roher_pneumatic' ||
      pipeId === 'pipe_air_to_roher_prod_cv' ||
      pipeId === 'pipe_air_to_roher_recycle_cv'
    ) {
      return airOk && getV('ruhr_gas_air_valve', 0) >= 0.5 ? 1.1 : 0;
    }
    return airOk ? airVal : 0;
  }
  if (fluidType === 'pneumatic_signal') {
    const airVal = getV('air_header_valve', sim.airHeaderValveOpen ? 1 : 0);
    const sigOk = sim.airTankBar > 1.4 && sim.instrumentAirOk && airVal > 0.04;
    if (pipeId === 'pipe_sig_ruhr_air_v_to_cv') {
      return sigOk && getV('ruhr_gas_air_valve', 0) < 0.5 ? 0.85 : 0;
    }
    if (
      pipeId === 'pipe_air_to_roher_pneumatic' ||
      pipeId === 'pipe_air_to_roher_prod_cv' ||
      pipeId === 'pipe_air_to_roher_recycle_cv'
    ) {
      return sigOk && getV('ruhr_gas_air_valve', 0) >= 0.5
        ? clamp(0.35 + ((sim.roherSignalPsi ?? 0) / 15) * 0.85, 0.2, 1.2)
        : 0;
    }
    return sigOk ? 0.85 : 0;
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

  // Live electric Roher pump oil suction/discharge/recycle dual-branch flow
  if (pipeId.includes('roher') && pipeId !== 'pipe_export_val_to_roher_merge') {
    const roherSuc = getV('roher_suction_valve', 1);
    const expOpen = getV('export_line_valve', 1);
    const airVal = getV('air_header_valve', sim.airHeaderValveOpen ? 1 : 0);
    const roherAirOk =
      sim.airTankBar > 1.2 &&
      sim.instrumentAirOk &&
      airVal > 0.04 &&
      getV('ruhr_gas_air_valve', 0) >= 0.5;
    if (!sim.switchgear.ruhr.motorRunning || roherSuc <= 0.04 || s3.level <= 2.2) return 0;

    const prodCvOpening = clamp(sim.roherProdCvOpening ?? (roherAirOk ? 0.5 : 0), 0, 1);
    const recCvOpening = clamp(sim.roherRecycleCvOpening ?? (roherAirOk ? 0.5 : 1), 0, 1);

    // 4" Production branch (ATO CV: normally closed, opens with S3 signal + parallel manual bypass)
    const prodBlk = Math.min(getV('roher_prod_train_bv1', 1), getV('roher_prod_train_bv2', 1));
    const prodByp = getV('roher_prod_train_bypass', 0);
    const prodMainFlow = prodBlk > 0.04 && prodCvOpening > 0.03 ? prodBlk * prodCvOpening * 1.15 : 0;
    if (pipeId.startsWith('roher_prod_train_p_byp')) return prodByp > 0.04 ? prodByp * 1.1 : 0;
    if (pipeId.startsWith('roher_prod_train_p')) return expOpen > 0.04 ? prodMainFlow : 0;
    if (pipeId === 'pipe_roher_split_to_prod' || pipeId === 'pipe_roher_prod_to_main_dis') {
      return expOpen > 0.04 ? clamp(Math.max(prodMainFlow, prodByp) * 1.1, 0, 1.3) : 0;
    }

    // 4" Recycle branch (ATC CV: normally open, closes oppositely with S3 signal + parallel manual bypass)
    const recBlk = Math.min(getV('roher_recycle_train_bv1', 1), getV('roher_recycle_train_bv2', 1));
    const recByp = getV('roher_recycle_train_bypass', 0);
    const recMainFlow = recBlk > 0.04 && recCvOpening > 0.03 ? recBlk * recCvOpening * 1.15 : 0;
    if (pipeId.startsWith('roher_recycle_train_p_byp')) return recByp > 0.04 ? recByp * 1.1 : 0;
    if (pipeId.startsWith('roher_recycle_train_p')) return recMainFlow;
    if (pipeId === 'pipe_roher_split_to_recycle' || pipeId === 'pipe_roher_recycle_return') {
      return clamp(Math.max(recMainFlow, recByp) * 1.05, 0, 1.3);
    }

    if (pipeId === 'pipe_roher_dis') {
      return clamp(Math.max(prodMainFlow, prodByp, recMainFlow, recByp, 0.25) * roherSuc * 1.1, 0, 1.3);
    }
    return clamp(roherSuc * 1.1, 0.25, 1.3);
  }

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
    if (pipeId === 'pipe_s3_hdr_to_direct_tanks_val' || pipeId === 'pipe_s3_direct_to_tanks') {
      const s3Direct = getV('s3_direct_to_tanks_valve', 0);
      return s3.level > 2.2 && s3Direct > 0.04 ? clamp(s3Direct * 1.05, 0.2, 1.4) : 0;
    }
    if (
      pipeId === 'pipe_export_valve_to_tiein' ||
      pipeId === 'pipe_export_val_to_roher_merge' ||
      pipeId.includes('recip_to_meter') ||
      pipeId === 'pipe_pumps_to_export_meter'
    ) {
      return nextMeterFlow(sim, expOpen, getV('pumps_to_meter_valve', 1));
    }
    if (
      pipeId === 'pipe_merge_tee_to_meter' ||
      pipeId === 'pipe_metering_feed_to_pd' ||
      pipeId === 'pipe_export_meter_to_tiein'
    ) {
      return sim.exportRateM3h > 0.5 ? clamp(sim.exportRateM3h / 55, 0.25, 1.7) : 0;
    }
    if (pipeId.includes('pumps_to_tanks') || pipeId.includes('tank_feed')) {
      const toTanks = getV('pumps_to_tanks_valve', 1);
      return s3.oilOutFlow > 0.5 && expOpen > 0.04 && toTanks > 0.04
        ? clamp((s3.oilOutFlow * toTanks) / 64, 0.2, 1.5)
        : 0;
    }
    // Tank Pumps & PLC Manifold Pipes
    const plc = sim.plc;
    if (pipeId.includes('mov_001') || pipeId.includes('strainer_a') || pipeId.includes('tank_to_mov1')) {
      return plc.movs.mov_001.opening > 0.2 ? clamp(plc.movs.mov_001.opening * (plc.pumps.p101a.running ? 1.2 : 0.35), 0.15, 1.4) : 0;
    }
    if (pipeId.includes('mov_002') || pipeId.includes('p101a')) {
      return plc.pumps.p101a.running && plc.movs.mov_002.opening > 0.2 ? 1.25 : 0;
    }
    if (pipeId.includes('mov_003') || pipeId.includes('strainer_b') || pipeId.includes('tank_to_mov3')) {
      return plc.movs.mov_003.opening > 0.2 ? clamp(plc.movs.mov_003.opening * (plc.pumps.p101b.running ? 1.2 : 0.35), 0.15, 1.4) : 0;
    }
    if (pipeId.includes('mov_004') || pipeId.includes('p101b')) {
      return plc.pumps.p101b.running && plc.movs.mov_004.opening > 0.2 ? 1.25 : 0;
    }
    if (pipeId.includes('mov_005') || pipeId.includes('recirc')) {
      const anyBooster = plc.pumps.p101a.running || plc.pumps.p101b.running;
      return anyBooster && plc.movs.mov_005.opening > 0.2 ? clamp(plc.movs.mov_005.opening * 1.15, 0.2, 1.3) : 0;
    }
    if (pipeId.includes('mov_006')) {
      const anyBooster = plc.pumps.p101a.running || plc.pumps.p101b.running;
      return anyBooster && plc.movs.mov_006.opening > 0.2 ? 1.2 : 0;
    }
    if (pipeId.includes('mov_007') || pipeId.includes('p102a') || pipeId.includes('ft010a')) {
      return plc.pumps.p102a.running && plc.movs.mov_007.opening > 0.2 ? clamp(plc.ft010a / 36, 0.4, 1.6) : 0;
    }
    if (pipeId.includes('mov_008')) {
      const anyBooster = plc.pumps.p101a.running || plc.pumps.p101b.running;
      return anyBooster && plc.movs.mov_008.opening > 0.2 ? 1.2 : 0;
    }
    if (pipeId.includes('mov_009') || pipeId.includes('p102b') || pipeId.includes('ft010b')) {
      return plc.pumps.p102b.running && plc.movs.mov_009.opening > 0.2 ? clamp(plc.ft010b / 36, 0.4, 1.6) : 0;
    }
    if (pipeId.includes('buzrgan') || pipeId.includes('main_hdr') || pipeId === 'pipe_tanks_export_to_metering') {
      const totalBuz = plc.ft010a + plc.ft010b;
      return totalBuz > 0.5 ? clamp(totalBuz / 42, 0.35, 1.7) : 0;
    }
    if (pipeId.includes('booster_hdr')) {
      return plc.pumps.p101a.running || plc.pumps.p101b.running ? 1.15 : 0;
    }
    if (pipeId.includes('sep3') || pipeId.includes('export')) {
      return s3.oilOutFlow > 0.5 ? clamp(s3.oilOutFlow / 64, 0.2, 1.5) : 0;
    }
    return 0.9;
  }

  function nextMeterFlow(s: SimulationState, expOpenVal: number, toMeterVal: number): number {
    const recipFlow = s.separators.sep_3.oilOutFlow;
    return recipFlow > 0.5 && expOpenVal > 0.04 && toMeterVal > 0.04
      ? clamp(recipFlow / 55, 0.2, 1.5)
      : 0;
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
    if (pipeId.includes('high_flare') || pipeId.includes('water_seal_hi')) {
      return sim.highFlareLoad > 0.03 ? clamp(sim.highFlareLoad, 0.15, 1.9) : 0;
    }
    if (pipeId.includes('pump_a')) return pumpsGasAnyActive ? clamp(pumpsGasEffectiveOpen * 1.4, 0.15, 1.5) : 0;
    if (pipeId.includes('pump_b')) return pumpsGasAnyActive ? clamp(pumpsGasEffectiveOpen * 1.4, 0.15, 1.5) : 0;
    if (pipeId.includes('pump_c')) return pumpsGasAnyActive ? clamp(pumpsGasEffectiveOpen * 1.4, 0.15, 1.5) : 0;
    if (
      pipeId.includes('low_flare') ||
      pipeId.includes('water_seal_lo') ||
      pipeId.includes('scrubber_top') ||
      pipeId.includes('pumps_exhaust')
    ) {
      return sim.lowFlareLoad > 0.03 ? clamp(sim.lowFlareLoad, 0.15, 1.8) : 0;
    }
    return 0.8;
  }

  return 0;
}

