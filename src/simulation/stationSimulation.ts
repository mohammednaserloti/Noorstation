import {
  ActiveFaultScenario,
  FluidType,
  ManifoldWellState,
  SeparatorId,
  SimulationState,
} from '../scene/types';

function createInitialWells(): ManifoldWellState[] {
  return Array.from({ length: 18 }, (_, i) => ({
    wellNumber: i + 1,
    isoValveOpen: true,
    route: i === 0 ? 'test' : 'prod',
  }));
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
    pumpsRunning: { a: true, b: false, c: true },
    pumpsGasCvOpening: 0.56,
    pumpsGasSignalPsi: 9.7,
    testPdUpOpen: true,
    testPdDownOpen: true,
    testPdBypassOpen: false,
    testPdTotalM3: 42815,
    testPdRateM3h: 18.5,
    exportTotalM3: 184920,
    exportRateM3h: 64.0,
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
        oilInFlow: 18.5,
        oilOutFlow: 18.5,
        gasOutFlow: 0.7,
        oilCvOpening: 0.52,
        gasCvOpening: 0.48,
        levelSignalPsi: 9.2,
        gasSignalPsi: 9.2,
        levelSetpoint: 35.0,
        pressureSetpoint: 10.0,
        gaugeGlassOpen: true,
        floatIsolated: false,
        drainOpen: false,
        psvSetPressure: 12.0,
        psvOpen: false,
        carryOverActive: false,
        blowByActive: false,
      },
      sep_1: {
        id: 'sep_1',
        level: 35.0,
        pressure: 10.0,
        temp: 45.0,
        oilInFlow: 64.0,
        oilOutFlow: 64.0,
        gasOutFlow: 1.0,
        oilCvOpening: 0.58,
        gasCvOpening: 0.5,
        levelSignalPsi: 10.0,
        gasSignalPsi: 9.0,
        levelSetpoint: 35.0,
        pressureSetpoint: 10.0,
        gaugeGlassOpen: true,
        floatIsolated: false,
        drainOpen: false,
        psvSetPressure: 12.0,
        psvOpen: false,
        carryOverActive: false,
        blowByActive: false,
      },
      sep_2: {
        id: 'sep_2',
        level: 35.0,
        pressure: 5.0,
        temp: 41.0,
        oilInFlow: 64.0,
        oilOutFlow: 64.0,
        gasOutFlow: 0.85,
        oilCvOpening: 0.6,
        gasCvOpening: 0.52,
        levelSignalPsi: 10.2,
        gasSignalPsi: 8.8,
        levelSetpoint: 35.0,
        pressureSetpoint: 5.0,
        gaugeGlassOpen: true,
        floatIsolated: false,
        drainOpen: false,
        psvSetPressure: 7.0,
        psvOpen: false,
        carryOverActive: false,
        blowByActive: false,
      },
      sep_3: {
        id: 'sep_3',
        level: 15.0,
        pressure: 0.0,
        temp: 36.0,
        oilInFlow: 64.0,
        oilOutFlow: 64.0,
        gasOutFlow: 0.55,
        oilCvOpening: 0.56,
        gasCvOpening: 0,
        levelSignalPsi: 9.7,
        gasSignalPsi: 0,
        levelSetpoint: 15.0,
        pressureSetpoint: 0.0,
        gaugeGlassOpen: true,
        floatIsolated: false,
        drainOpen: false,
        psvSetPressure: 2.0,
        psvOpen: false,
        carryOverActive: false,
        blowByActive: false,
      },
    },
    activeFault: 'none',
    faultResolvedReport: null,
  };
}

export function injectFaultScenario(
  prev: SimulationState,
  scenario: Exclude<ActiveFaultScenario, 'none'>,
): SimulationState {
  const base = createInitialSimulationState();
  base.running = true;
  base.speed = prev.speed;
  base.activeFault = scenario;
  base.faultResolvedReport = null;

  if (scenario === 'carry_over') {
    // Sep 1 oil control valve block closed or level controller setpoint/valve stuck low -> level rises > 52 -> Carry Over into gas line to Scrubber!
    base.valveTrains.sep1_oil = {
      upBlockOpen: false,
      downBlockOpen: true,
      bypassOpen: false,
      manualCvOverride: 0.05,
    };
    base.separators.sep_1.level = 54.5;
    base.separators.sep_1.oilCvOpening = 0.05;
    base.separators.sep_1.oilOutFlow = 2.0;
    base.separators.sep_1.carryOverActive = true;
  } else if (scenario === 'gas_blow_by') {
    // Sep 1 bypass stuck wide open & oil valve forced open -> level drops < 6 -> Gas blows through oil line into Sep 2!
    base.valveTrains.sep1_oil = {
      upBlockOpen: true,
      downBlockOpen: true,
      bypassOpen: true,
      manualCvOverride: 1.0,
    };
    base.separators.sep_1.level = 4.2;
    base.separators.sep_1.oilCvOpening = 1.0;
    base.separators.sep_1.blowByActive = true;
    base.separators.sep_2.pressure = 6.7;
  } else if (scenario === 'air_loss') {
    // Power loss & diesel not started -> air tank drops -> ATO fail close, ATC fail open, pumps stop
    base.powerOk = false;
    base.generatorsRunning = { a: false, b: false };
    base.dieselRunning = false;
    base.instrumentAirOk = false;
    base.airTankBar = 0.4;
  }

  return base;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function approach(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * clamp(rate * dt, 0, 1);
}

export function stepSimulation(prev: SimulationState, rawDt: number): SimulationState {
  if (!prev.running || rawDt <= 0) return prev;
  const dt = Math.min(0.25, rawDt) * prev.speed;

  const next: SimulationState = {
    ...prev,
    simTimeSec: prev.simTimeSec + dt,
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

  // 1. Electrical & Instrument Air System
  const hasGridOrGen = prev.powerOk && (prev.generatorsRunning.a || prev.generatorsRunning.b);
  const compPowered = hasGridOrGen || prev.dieselRunning;
  const airGenerating = prev.instrumentAirOk && compPowered && prev.airHeaderValveOpen;
  const targetBar = airGenerating ? 6.2 : 0.0;
  next.airTankBar = approach(prev.airTankBar, targetBar, airGenerating ? 2.2 : 1.7, dt);
  const airUsable = next.airTankBar > 1.4 && prev.instrumentAirOk && prev.airHeaderValveOpen;
  const airRatio = airUsable ? clamp((next.airTankBar - 1.2) / 4.2, 0.2, 1.0) : 0;

  // 2. Manifold 18 Wells Flow Calculation
  const activeTestWells = next.wells.filter((w) => w.isoValveOpen && w.route === 'test').length;
  const activeProdWells = next.wells.filter((w) => w.isoValveOpen && w.route === 'prod').length;
  const ripple = Math.sin(next.simTimeSec * 0.45) * 0.8;

  const testFeed =
    next.testActive && next.manifoldToTestOpen && activeTestWells > 0
      ? activeTestWells * 18.5 + ripple * 0.25
      : 0;
  const directToSep1 =
    next.manifoldToSep1Open && activeProdWells > 0
      ? Math.max(8, activeProdWells * 3.8 + ripple)
      : 0;

  // Helper to update a separator
  const updateStage = (
    id: 'sep_test' | 'sep_1' | 'sep_2',
    oilTrainKey: 'test_oil' | 'sep1_oil' | 'sep2_oil',
    gasTrainKey: 'test_gas' | 'sep1_gas' | 'sep2_gas',
    oilIn: number,
    maxOutFlow: number,
    active: boolean,
  ) => {
    const s = next.separators[id];
    const oilTrain = next.valveTrains[oilTrainKey];
    const gasTrain = next.valveTrains[gasTrainKey];
    s.oilInFlow = oilIn;

    const oilBlocksOpen = oilTrain.upBlockOpen && oilTrain.downBlockOpen;
    const gasBlocksOpen = gasTrain.upBlockOpen && gasTrain.downBlockOpen;

    if (!airUsable) {
      s.levelSignalPsi = approach(s.levelSignalPsi, 0, 3.2, dt);
      s.gasSignalPsi = approach(s.gasSignalPsi, 0, 3.2, dt);
      s.oilCvOpening = approach(s.oilCvOpening, 0, 3.2, dt);
      s.gasCvOpening = approach(s.gasCvOpening, 1.0, 3.2, dt);
    } else if (!active) {
      s.levelSignalPsi = approach(s.levelSignalPsi, 3.0, 1.5, dt);
      s.gasSignalPsi = approach(s.gasSignalPsi, 9.0, 1.5, dt);
      s.oilCvOpening = approach(s.oilCvOpening, 0, 1.8, dt);
      s.gasCvOpening = approach(s.gasCvOpening, 0.25, 1.5, dt);
    } else {
      // Level controller (Fisher 2502 / 2503) -> ATO
      if (oilTrain.manualCvOverride !== null) {
        s.oilCvOpening = approach(s.oilCvOpening, oilTrain.manualCvOverride, 2.5, dt);
        s.levelSignalPsi = approach(s.levelSignalPsi, 3 + s.oilCvOpening * 12, 2.5, dt);
      } else if (s.floatIsolated) {
        // Frozen displacer holds last output
      } else {
        const lvlErr = s.level - s.levelSetpoint;
        const desiredOilOpen = clamp(0.55 + lvlErr * 0.055, 0.04, 1.0) * airRatio;
        const desiredLvlPsi = 3 + desiredOilOpen * 12;
        s.levelSignalPsi = approach(s.levelSignalPsi, desiredLvlPsi, 2.0, dt);
        s.oilCvOpening = approach(s.oilCvOpening, desiredOilOpen, 2.2, dt);
      }

      // Pressure controller (Fisher 4150K) -> ATC
      if (gasTrain.manualCvOverride !== null) {
        s.gasCvOpening = approach(s.gasCvOpening, gasTrain.manualCvOverride, 2.5, dt);
        s.gasSignalPsi = approach(s.gasSignalPsi, clamp(15 - s.gasCvOpening * 12, 3, 15), 2.5, dt);
      } else {
        const pErr = s.pressure - s.pressureSetpoint;
        const desiredGasOpen = clamp(0.48 + pErr * 0.16, 0.06, 1.0);
        const desiredGasPsi = clamp(15 - desiredGasOpen * 12, 3, 15) * airRatio;
        s.gasSignalPsi = approach(s.gasSignalPsi, desiredGasPsi, 2.0, dt);
        s.gasCvOpening = approach(s.gasCvOpening, desiredGasOpen, 2.2, dt);
      }
    }

    const effectiveOilOpening =
      (oilBlocksOpen ? s.oilCvOpening : 0) + (oilTrain.bypassOpen ? 0.65 : 0);
    const clampedOilOpening = clamp(effectiveOilOpening, 0, 1.25);

    const effectiveGasOpening =
      (gasBlocksOpen ? s.gasCvOpening : 0) + (gasTrain.bypassOpen ? 0.55 : 0);

    const drainLoss = s.drainOpen ? 2.4 : 0;
    const pressureDrive = clamp(0.35 + s.pressure / Math.max(1, s.pressureSetpoint), 0.25, 1.25);
    s.oilOutFlow = active ? maxOutFlow * clampedOilOpening * pressureDrive : 0;

    // Mass balance on 0-60 Gauge Glass
    const netOil = s.oilInFlow - s.oilOutFlow - drainLoss;
    s.level = clamp(s.level + netOil * 0.032 * dt, 2.0, 59.0);

    // Carry over & Gas blow-by physical flags
    s.carryOverActive = active && s.level >= 51.0;
    s.blowByActive = active && s.level <= 6.2 && clampedOilOpening > 0.35;

    // Pressure dynamics
    const gasIn = active ? 0.65 + (oilIn / 64.0) * 0.35 : 0.12;
    const gasVent = clamp(effectiveGasOpening, 0, 1.25) * (0.65 + s.pressure * 0.09);

    if (!airUsable && gasBlocksOpen) {
      s.pressure = approach(s.pressure, active ? 1.2 : 0.6, 0.65, dt);
    } else if (active) {
      const carryBoost = s.carryOverActive ? 1.15 : 0;
      const blowByDrop = s.blowByActive ? -1.4 : 0;
      const targetStageP = s.pressureSetpoint + carryBoost + blowByDrop;
      s.pressure = clamp(
        approach(s.pressure, Math.max(0.2, targetStageP), 0.9, dt) + (gasIn - gasVent) * 0.22 * dt,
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
    s.gasOutFlow = active ? clamp(gasVent * 0.72 + (s.carryOverActive ? 0.4 : 0), 0.08, 1.9) : 0.05;
  };

  // Stage 0: Test Separator + Test PD Meter path
  updateStage('sep_test', 'test_oil', 'test_gas', testFeed, 34.0, prev.testActive && testFeed > 0.5);
  const pdPathOpen = next.testPdUpOpen && next.testPdDownOpen;
  next.testPdRateM3h = prev.testActive && pdPathOpen ? next.separators.sep_test.oilOutFlow : 0;
  next.testPdTotalM3 += (next.testPdRateM3h / 3600) * dt;
  const testOilToSep1 = pdPathOpen || next.testPdBypassOpen ? next.separators.sep_test.oilOutFlow : 0;

  // Stage 1: S1
  const sep1In = directToSep1 + testOilToSep1;
  updateStage('sep_1', 'sep1_oil', 'sep1_gas', sep1In, 112.0, true);

  // Stage 2: S2 (receives S1 oil + blow-by gas pressure surge if S1 blows by!)
  const s1BlowBySurge = next.separators.sep_1.blowByActive ? 1.9 : 0;
  updateStage('sep_2', 'sep2_oil', 'sep2_gas', next.separators.sep_1.oilOutFlow, 110.0, true);
  if (s1BlowBySurge > 0) {
    next.separators.sep_2.pressure = clamp(
      approach(next.separators.sep_2.pressure, 6.8, 1.5, dt),
      0,
      7.4,
    );
    next.separators.sep_2.gasOutFlow = clamp(next.separators.sep_2.gasOutFlow + 0.55, 0.1, 2.0);
  }

  // Stage 3: Elevated S3 (0 kg/cm2) + Masoneilan 12813 Direct -> Pumps Gas CV (ATO)
  const sep3 = next.separators.sep_3;
  sep3.oilInFlow = next.separators.sep_2.oilOutFlow;
  const pumpGasTrain = next.valveTrains.pumps_gas;
  const pumpGasBlocksOpen = pumpGasTrain.upBlockOpen && pumpGasTrain.downBlockOpen;

  if (!airUsable) {
    next.pumpsGasSignalPsi = approach(next.pumpsGasSignalPsi, 0, 3.2, dt);
    next.pumpsGasCvOpening = approach(next.pumpsGasCvOpening, 0, 3.2, dt);
  } else if (pumpGasTrain.manualCvOverride !== null) {
    next.pumpsGasCvOpening = approach(next.pumpsGasCvOpening, pumpGasTrain.manualCvOverride, 2.4, dt);
    next.pumpsGasSignalPsi = approach(next.pumpsGasSignalPsi, 3 + next.pumpsGasCvOpening * 12, 2.4, dt);
  } else if (!sep3.floatIsolated) {
    const err3 = sep3.level - sep3.levelSetpoint;
    const desiredPumpGasOpen = clamp(0.56 + err3 * 0.055, 0.05, 1.0) * airRatio;
    const desiredPsi3 = 3 + desiredPumpGasOpen * 12;
    next.pumpsGasSignalPsi = approach(next.pumpsGasSignalPsi, desiredPsi3, 2.0, dt);
    next.pumpsGasCvOpening = approach(next.pumpsGasCvOpening, desiredPumpGasOpen, 2.0, dt);
  }
  sep3.levelSignalPsi = next.pumpsGasSignalPsi;
  sep3.oilCvOpening = next.pumpsGasCvOpening;

  const effectivePumpGasOpen =
    (pumpGasBlocksOpen ? next.pumpsGasCvOpening : 0) + (pumpGasTrain.bypassOpen ? 0.6 : 0);

  const activePumpCount =
    (prev.pumpsRunning.a ? 1 : 0) +
    (prev.pumpsRunning.b ? 1 : 0) +
    (prev.pumpsRunning.c ? 1 : 0);
  const effectivePumpFlow =
    effectivePumpGasOpen > 0.04 ? activePumpCount * 56.0 * effectivePumpGasOpen : 0;
  sep3.oilOutFlow = sep3.level > 2.2 ? effectivePumpFlow : 0;

  const sep3DrainLoss = sep3.drainOpen ? 1.6 : 0;
  sep3.level = clamp(
    sep3.level + (sep3.oilInFlow - sep3.oilOutFlow - sep3DrainLoss) * 0.03 * dt,
    2.0,
    59.0,
  );
  sep3.carryOverActive = sep3.level >= 50.0;
  sep3.blowByActive = sep3.level <= 3.0 && activePumpCount > 0;
  sep3.pressure = clamp(
    approach(sep3.pressure, 0.0, 1.2, dt),
    0,
    2.4,
  );
  sep3.psvOpen = sep3.pressure >= sep3.psvSetPressure;
  sep3.gasOutFlow = clamp(0.35 + (sep3.oilInFlow / 64.0) * 0.35, 0.1, 1.4);

  // Export Metering
  next.exportRateM3h = sep3.oilOutFlow;
  next.exportTotalM3 += (next.exportRateM3h / 3600) * dt;

  // Flare loads
  const psvHighBoost =
    (next.separators.sep_test.psvOpen ? 0.6 : 0) +
    (next.separators.sep_1.psvOpen ? 0.6 : 0) +
    (next.separators.sep_2.psvOpen ? 0.6 : 0);
  const gasToScrubber =
    next.separators.sep_test.gasOutFlow * 0.25 +
    next.separators.sep_1.gasOutFlow * 0.45 +
    next.separators.sep_2.gasOutFlow * 0.35;
  next.highFlareLoad = clamp(
    gasToScrubber - effectivePumpGasOpen * 0.25 + psvHighBoost + (next.separators.sep_1.carryOverActive ? 0.55 : 0),
    0.15,
    1.95,
  );
  next.lowFlareLoad = clamp(
    sep3.gasOutFlow * 0.7 + effectivePumpGasOpen * 0.4 + (sep3.psvOpen ? 0.6 : 0),
    0.15,
    1.8,
  );

  // Sump pit level (المعدة)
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
      const t1 = next.valveTrains.sep1_oil;
      const pathRestored = (t1.upBlockOpen && t1.downBlockOpen && t1.manualCvOverride === null) || t1.bypassOpen;
      if (pathRestored && s1.level < 46.0 && !s1.carryOverActive) {
        next.activeFault = 'none';
        next.faultResolvedReport = {
          scenario: 'carry_over',
          resolved: true,
          resultTitleAr: 'تمت معالجة حالة الـ Carry Over بنجاح وعاد مستوى العازلة S1 للاستقرار!',
          causeAr:
            'السبب كان انغلاق مسار تصريف النفط من أسفل العازلة S1 (عزل الصمام/هبوط فتحته)، مما أدى لارتفاع المستوى فوق 50/60 وهروب النفط مع الغاز من الأعلى نحو السكربر والفلير.',
          fixSummaryAr:
            'بإعادة فتح صمامات العزل وإرجاع السيطرة الآلية (أو فتح الـ Bypass مؤقتاً)، انخفض المستوى إلى المعدل الطبيعي (35/60) وتوقف ترحيل النفط للسكربر.',
        };
      }
    } else if (next.activeFault === 'gas_blow_by') {
      const s1 = next.separators.sep_1;
      const t1 = next.valveTrains.sep1_oil;
      if (!t1.bypassOpen && t1.manualCvOverride === null && s1.level > 14.0 && !s1.blowByActive) {
        next.activeFault = 'none';
        next.faultResolvedReport = {
          scenario: 'gas_blow_by',
          resolved: true,
          resultTitleAr: 'تمت معالجة حالة الـ Gas Blow-by بنجاح واستقر الضغط والمستوى!',
          causeAr:
            'السبب كان بقاء صمام الـ Bypass مفتوحاً مع فتح صمام السيطرة بالكامل، مما أدى لهبوط مستوى السائل في S1 دون الحد الآمن وهروب الغاز من أسفل العازلة (10 kg/cm²) نحو S2 (5 kg/cm²).',
          fixSummaryAr:
            'بإغلاق الـ Bypass وإرجاع صمام السيطرة للوضع التلقائي (Fisher 2502)، ارتفع مستوى السائل مانعاً عبور الغاز وعاد ضغط S2 إلى 5 kg/cm².',
        };
      }
    } else if (next.activeFault === 'air_loss') {
      if (next.instrumentAirOk && next.airTankBar >= 4.5 && next.airHeaderValveOpen) {
        next.activeFault = 'none';
        next.faultResolvedReport = {
          scenario: 'air_loss',
          resolved: true,
          resultTitleAr: 'تمت استعادة هواء السيطرة وعادت المحطة للعمل الآمن!',
          causeAr:
            'انقطاع الكهرباء أو توقف الضواغط أدى لهبوط ضغط خزان الهواء عن الحد التشغيلي، فأغلقت صمامات النفط وغاز المضخات (Air To Open) كوضع أمان وفتحت صمامات الغاز (Air To Close) لتفريغ الضغط.',
          fixSummaryAr:
            'بتشغيل ضاغطة الديزل الاحتياطية (أو إعادة التيار الكهربائي والمولدات وتأمين هواء السيطرة)، ارتفع ضغط خزان الهواء لـ 5–7 bar وعادت الإشارات 3–15 psi والمضخات الترددية للعمل.',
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
    return sim.airTankBar > 1.2 && sim.instrumentAirOk && sim.airHeaderValveOpen ? 1.0 : 0;
  }
  if (fluidType === 'pneumatic_signal') {
    return sim.airTankBar > 1.4 && sim.instrumentAirOk && sim.airHeaderValveOpen ? 0.85 : 0;
  }

  // Water drains -> المعدة
  if (fluidType === 'water') {
    if (pipeId === 'pipe_sump_to_texsteam') return sim.sumpPumpRunning ? 1.0 : 0;
    if (pipeId.includes('air_tank_drain')) return sim.airTankDrainOpen ? 1.1 : 0;
    if (pipeId.includes('scrubber_drain') || pipeId.includes('scrubber_val')) {
      return sim.scrubberDrainOpen ? 1.1 : 0;
    }
    if (pipeId.includes('sep_test')) return sTest.drainOpen ? 1.1 : 0;
    if (pipeId.includes('sep_1')) return s1.drainOpen ? 1.1 : 0;
    if (pipeId.includes('sep_2')) return s2.drainOpen ? 1.1 : 0;
    if (pipeId.includes('sep_3')) return s3.drainOpen ? 1.1 : 0;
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

  // Individual Manifold Wells 1..18
  if (pipeId.startsWith('pipe_well_')) {
    const m = pipeId.match(/pipe_well_(\d+)_/);
    if (m) {
      const idx = Number(m[1]) - 1;
      const w = sim.wells[idx];
      if (!w || !w.isoValveOpen || w.route === 'closed') return 0;
      return 0.95;
    }
  }

  // Test separator branch (oil & gas)
  if (pipeId.includes('test_') || pipeId.includes('sep_test') || pipeId.includes('pms')) {
    if (!sim.testActive || !sim.manifoldToTestOpen) return 0;
    if (fluidType === 'oil') {
      if (pipeId.includes('test_pd_byp')) return sim.testPdBypassOpen ? 0.9 : 0;
      if (pipeId.includes('_byp')) return sim.valveTrains.test_oil.bypassOpen ? 0.9 : 0;
      if (pipeId === 'pipe_manifold_to_test_inlet' || pipeId.includes('test_hdr')) return 0.95;
      return sTest.oilOutFlow > 0.5 ? clamp(sTest.oilOutFlow / 18.5, 0.25, 1.5) : 0;
    }
    if (fluidType === 'gas') {
      if (pipeId.includes('_byp')) return sim.valveTrains.test_gas.bypassOpen ? 0.85 : 0;
      return clamp(sTest.gasOutFlow, 0.15, 1.6);
    }
  }

  // Oil lines
  if (fluidType === 'oil') {
    if (pipeId.includes('sep1_oil_train_p_byp')) return sim.valveTrains.sep1_oil.bypassOpen ? 1.0 : 0;
    if (pipeId.includes('sep2_oil_train_p_byp')) return sim.valveTrains.sep2_oil.bypassOpen ? 1.0 : 0;
    if (pipeId.includes('_byp')) return 0;
    if (pipeId.includes('manifold') || pipeId.includes('sep1_merge')) {
      return sim.manifoldToSep1Open ? 1.05 : 0;
    }
    if (pipeId.includes('sep1')) {
      return s1.oilOutFlow > 0.5 ? clamp(s1.oilOutFlow / 64, 0.2, 1.5) : 0;
    }
    if (pipeId.includes('sep2')) {
      return s2.oilOutFlow > 0.5 ? clamp(s2.oilOutFlow / 64, 0.2, 1.5) : 0;
    }
    if (pipeId.includes('pump_a')) return sim.pumpsRunning.a && s3.oilOutFlow > 0.5 ? 1.05 : 0;
    if (pipeId.includes('pump_b')) return sim.pumpsRunning.b && s3.oilOutFlow > 0.5 ? 1.05 : 0;
    if (pipeId.includes('pump_c')) return sim.pumpsRunning.c && s3.oilOutFlow > 0.5 ? 1.05 : 0;
    if (pipeId.includes('sep3') || pipeId.includes('export')) {
      return s3.oilOutFlow > 0.5 ? clamp(s3.oilOutFlow / 64, 0.2, 1.5) : 0;
    }
    return 0.9;
  }

  // Gas & Flare lines
  const pumpsGasMainActive =
    sim.valveTrains.pumps_gas.upBlockOpen &&
    sim.valveTrains.pumps_gas.downBlockOpen &&
    sim.pumpsGasCvOpening > 0.05;
  const pumpsGasEffectiveOpen =
    (sim.valveTrains.pumps_gas.upBlockOpen && sim.valveTrains.pumps_gas.downBlockOpen
      ? sim.pumpsGasCvOpening
      : 0) + (sim.valveTrains.pumps_gas.bypassOpen ? 0.6 : 0);
  const pumpsGasAnyActive = pumpsGasMainActive || sim.valveTrains.pumps_gas.bypassOpen;

  if (fluidType === 'gas') {
    if (pipeId.includes('sep_1_gas_train_p_byp')) return sim.valveTrains.sep1_gas.bypassOpen ? 0.9 : 0;
    if (pipeId.includes('sep_2_gas_train_p_byp')) return sim.valveTrains.sep2_gas.bypassOpen ? 0.9 : 0;
    if (pipeId.includes('pumps_gas_train_p_byp')) return sim.valveTrains.pumps_gas.bypassOpen ? 0.95 : 0;
    if (pipeId.includes('_byp')) return 0;
    if (
      pipeId === 'pumps_gas_train_p1' ||
      pipeId === 'pumps_gas_train_p2' ||
      pipeId === 'pumps_gas_train_p3' ||
      pipeId === 'pumps_gas_train_p4'
    ) {
      return pumpsGasMainActive ? clamp(sim.pumpsGasCvOpening * 1.5, 0.2, 1.4) : 0;
    }
    if (pipeId.includes('pump_a')) return sim.pumpsRunning.a && pumpsGasAnyActive ? 1.0 : 0;
    if (pipeId.includes('pump_b')) return sim.pumpsRunning.b && pumpsGasAnyActive ? 1.0 : 0;
    if (pipeId.includes('pump_c')) return sim.pumpsRunning.c && pumpsGasAnyActive ? 1.0 : 0;
    if (pipeId.includes('pumps_gas') || pipeId.includes('scrubber_to_pumps')) {
      return pumpsGasAnyActive ? clamp(pumpsGasEffectiveOpen * 1.4, 0.2, 1.4) : 0;
    }
    if (pipeId.includes('sep_1')) return clamp(s1.gasOutFlow, 0.2, 1.6);
    if (pipeId.includes('sep_2')) return clamp(s2.gasOutFlow, 0.2, 1.6);
    if (pipeId.includes('sep3')) return clamp(s3.gasOutFlow, 0.2, 1.5);
    return 0.95;
  }

  if (fluidType === 'flare') {
    if (pipeId.includes('high_flare') || pipeId.includes('scrubber_top')) {
      return clamp(sim.highFlareLoad, 0.2, 1.9);
    }
    if (pipeId.includes('pump_a')) return sim.pumpsRunning.a && pumpsGasAnyActive ? 0.9 : 0;
    if (pipeId.includes('pump_b')) return sim.pumpsRunning.b && pumpsGasAnyActive ? 0.9 : 0;
    if (pipeId.includes('pump_c')) return sim.pumpsRunning.c && pumpsGasAnyActive ? 0.9 : 0;
    if (pipeId.includes('low_flare') || pipeId.includes('pumps_exhaust')) {
      return clamp(sim.lowFlareLoad, 0.2, 1.8);
    }
    return 0.8;
  }

  return 0;
}
