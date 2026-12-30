import * as THREE from 'three';

export type FluidType =
  | 'oil'
  | 'gas'
  | 'water'
  | 'air'
  | 'flare'
  | 'chemical'
  | 'pneumatic_signal';

export type CameraMode = 'orbit' | 'buttons';

export type CameraPresetId =
  | 'overview'
  | 'sep_test'
  | 'sep_1'
  | 'sep_2'
  | 'sep_3'
  | 'scrubber'
  | 'manifold'
  | 'pumps_sump'
  | 'metering'
  | 'tank_pumps'
  | 'flow_tanks'
  | 'flare'
  | 'electrical_air'
  | 'power_station'
  | 'inst_building'
  | 'entrance_gate'
  | 'muster_point';

export interface CameraPreset {
  id: CameraPresetId;
  labelAr: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface NozzlePort {
  id: string;
  ownerId: string;
  label: string;
  worldPos: THREE.Vector3;
  direction: THREE.Vector3;
  radius: number;
  requiredConnected?: boolean;
}

export interface PipeSegment {
  id: string;
  label: string;
  labelAr?: string;
  fromAr?: string;
  toAr?: string;
  fromNozzleId: string;
  toNozzleId: string;
  radius: number;
  fluidType: FluidType;
  waypoints?: THREE.Vector3[];
  supportMode?: 'sleeper' | 'riser' | 'rack' | 'tubing';
}

export interface PipeSelectionInfo {
  id: string;
  labelAr: string;
  fromAr: string;
  toAr: string;
  fluidType: FluidType;
  sizeAr?: string;
  purposeAr?: string;
}

export interface LooseEndInfo {
  pipeId: string;
  pipeLabel: string;
  end: 'start' | 'end';
  nozzleId: string;
  reason: string;
  distance?: number;
}

export interface VerificationResult {
  isValid: boolean;
  totalNozzles: number;
  totalPipes: number;
  verifiedPipes: number;
  looseEnds: LooseEndInfo[];
  unconnectedRequiredNozzles: string[];
  summaryLines: string[];
}

export type EquipmentCategory =
  | 'separator'
  | 'vessel'
  | 'manifold'
  | 'valve'
  | 'control_valve'
  | 'safety_valve'
  | 'controller'
  | 'pump'
  | 'compressor'
  | 'generator'
  | 'electrical'
  | 'flare'
  | 'meter'
  | 'sump'
  | 'float'
  | 'gauge'
  | 'safety'
  | 'tank_pump'
  | 'mov'
  | 'strainer'
  | 'flow_tank'
  | 'water_seal'
  | 'power_station'
  | 'building';

export interface EquipmentTag {
  id: string;
  nameAr: string;
  nameEn: string;
  category: EquipmentCategory;
  focusTarget: THREE.Vector3;
  focusDistance: number;
}

export type CutawayDiagramType =
  | 'separator'
  | 'scrubber'
  | 'manifold'
  | 'gate_valve'
  | 'control_valve'
  | 'safety_valve'
  | 'controller_level'
  | 'controller_pressure'
  | 'pd_meter'
  | 'reciprocating_pump'
  | 'roher_pump'
  | 'compressor'
  | 'generator'
  | 'electrical_building'
  | 'air_tank'
  | 'flare'
  | 'sump_texsteam'
  | 'float_chamber'
  | 'gauge_glass'
  | 'muster_point'
  | 'tank_pump'
  | 'mov'
  | 'strainer'
  | 'flow_tank'
  | 'water_seal'
  | 'power_station'
  | 'building';

export interface EquipmentInfo {
  id: string;
  nameAr: string;
  nameEn: string;
  tagCode: string;
  category: EquipmentCategory;
  cutawayType: CutawayDiagramType;
  statusLabel: string;
  statusTone: 'active' | 'standby' | 'off' | 'display';
  functionAr: string;
  howItWorksAr: string;
  specs: { label: string; value: string }[];
}

export interface PipePathRecord {
  id: string;
  fluidType: FluidType;
  points: THREE.Vector3[];
  totalLength: number;
  segmentLengths: number[];
}

export type SeparatorId = 'sep_test' | 'sep_1' | 'sep_2' | 'sep_3';

export type ControlValveId =
  | 'test_oil_train_cv'
  | 'sep1_oil_train_cv'
  | 'sep2_oil_train_cv'
  | 'sep_test_gas_train_cv'
  | 'sep_1_gas_train_cv'
  | 'sep_2_gas_train_cv'
  | 'pumps_gas_cv';

export interface CvControllerSettings {
  setpoint: number;      // Target level (0..60) or pressure (kg/cm2)
  pbPct: number;         // Proportional Band % (10..200)
  resetRate: number;     // Integral Reset rate (0..5 repeats/min)
  autoMode: boolean;     // true = AUTO loop, false = MANUAL opening
  manualOpening: number; // 0..1 when autoMode is false
  integralAcc: number;   // accumulated reset term
  calZeroOffset?: number; // psi residual offset from Zero calibration (0 = calibrated)
  calSpanScale?: number;  // calibrated span gain multiplier (1.0 = calibrated)
  calResetTrim?: number;  // manual Reset trim used to cancel residual offset
  posZeroOffset?: number; // Positioner 3582 Zero shift applied live to valve stroke
  posSpanScale?: number;  // Positioner 3582 Span multiplier applied live to valve stroke
  posResetTrim?: number;  // Positioner 3582 fine trim applied live to valve stroke
}

export type WellRoute = 'prod' | 'test' | 'closed';

export interface ManifoldWellState {
  wellNumber: number;    // 1..18
  isoValveOpen: boolean; // Kept for summary compatibility
  route: WellRoute;      // Derived from testValveOpen & s1ValveOpen
  testValveOpen: number; // 0..1 opening of well -> Test branch valve
  s1ValveOpen: number;   // 0..1 opening of well -> S1 branch valve
}

export interface ValveTrainManualState {
  upBlockOpen: boolean;
  downBlockOpen: boolean;
  bypassOpen: boolean;
  manualCvOverride: number | null; // 0..1 when controller isolated or forced
}

export interface SeparatorSimState {
  id: SeparatorId;
  level: number;        // 0 - 60 scale on Gauge Glass
  pressure: number;     // kg/cm2
  temp: number;         // deg C
  oilInFlow: number;    // m3/h
  oilOutFlow: number;   // m3/h
  gasOutFlow: number;   // relative unit
  oilCvOpening: number; // 0..1 (ATO)
  gasCvOpening: number; // 0..1 (ATC)
  levelSignalPsi: number; // 3..15 psi (0 on air fail)
  gasSignalPsi: number;   // 3..15 psi (0 on air fail)
  levelSetpoint: number;  // default 35 (15 for sep_3)
  pressureSetpoint: number; // default 10, 10, 5, 0
  gaugeGlassOpen: boolean;
  gaugeGlassTopValveOpen: boolean;
  gaugeGlassBottomValveOpen: boolean;
  gaugeGlassDrainOpen: boolean;
  gaugeGlassLevel: number;
  gaugeGlassDrainWarnSec: number;
  gaugeGlassDrainWarningActive: boolean;
  floatIsolated: boolean;
  floatTopValveOpen: boolean;
  floatBottomValveOpen: boolean;
  floatDrainOpen: boolean;
  floatLevel: number; // 0 - 60 independent float chamber level
  drainOpen: boolean;
  psvSetPressure: number;
  psvOpen: boolean;
  carryOverActive: boolean;
  blowByActive: boolean;
  emptyAlarmActive: boolean;
}

export type ActiveFaultScenario =
  | 'none'
  | 'carry_over'
  | 'gas_blow_by'
  | 'air_loss'
  | 'overpressure_psv'
  | 'pump_export_block'
  | 'power_blackout'
  | 'h2s_pump_leak';

export interface FaultResolutionReport {
  scenario: Exclude<ActiveFaultScenario, 'none'>;
  resolved: boolean;
  resultTitleAr: string;
  causeAr: string;
  fixSummaryAr: string;
}

export type SwitchgearBayId =
  | 'overview'
  | 'bay_utility'
  | 'bay_comp_a'
  | 'bay_lighting_ab'
  | 'bay_comp_b'
  | 'bay_feeders_left'
  | 'bay_feeders_right'
  | 'bay_ro'
  | 'bay_ruhr_left'
  | 'bay_ruhr_right';

export type FeederBreakerId =
  | 'prod_inst'
  | 'elec_ctrl_room'
  | 'cathodic_prot'
  | 'liquefaction_telecom'
  | 'safety_caravans'
  | 'fire_bldg'
  | 'metering_bldg'
  | 'telecom_tower'
  | 'canteen_bldg';

export interface RoUnitState {
  powerOn: boolean;
  runCmd: boolean;
  running: boolean;
  faultActive: boolean;
  emergencyLatched: boolean;
  voltageV: number;
  currentA: [number, number, number];
}

export interface RuhrPanelFaults {
  suctionPs: boolean;
  dischargePs: boolean;
  mcc: boolean;
  esd: boolean;
  spareTrip: boolean;
}

export interface RuhrPanelState {
  greenSelectorOn: boolean;
  modeSelector: '2' | '0' | '1';
  resetLatched: boolean;
  runCmd: boolean;
  motorRunning: boolean;
  buzzerLatched: boolean;
  buzzerSilenced: boolean;
  lampTestUntilSec: number;
  sparePressCount: number;
  suctionPressureBar: number;
  dischargePressureBar: number;
  emkoTemps: number[];
  emkoTempOverrides: (number | null)[];
  voltageV: number;
  currentA: [number, number, number];
  faults: RuhrPanelFaults;
}

export interface SwitchgearFaults {
  utilityLoss: boolean;
  extLightingTrip: boolean;
  compAFault: boolean;
  compBFault: boolean;
  feederFaults: Partial<Record<FeederBreakerId, boolean>>;
}

export interface SwitchgearState {
  sourceSelector: 'utility' | 'generator';
  utilityBreakerClosed: boolean;
  extLightingOn: boolean;
  compSelector: 'a' | 'b';
  compARunCmd: boolean;
  compBRunCmd: boolean;
  feeders: Record<FeederBreakerId, boolean>;
  ro: RoUnitState;
  ruhr: RuhrPanelState;
  faults: SwitchgearFaults;
}

export type PlcMovId =
  | 'mov_001'
  | 'mov_002'
  | 'mov_003'
  | 'mov_004'
  | 'mov_005'
  | 'mov_006'
  | 'mov_007'
  | 'mov_008'
  | 'mov_009';

export type PlcPumpId = 'p101a' | 'p101b' | 'p102a' | 'p102b';

export type PlcMode = 'auto' | 'manual' | 'off';

export interface PlcMovState {
  position: 'open' | 'closed';
  opening: number; // 0..1 continuous actuator travel
  remote: boolean;
  fault: boolean;
  mismatch?: boolean;
}

export interface PlcPumpInstruments {
  vibNdeMmS: number;         // VE/VT-xxx-A (0-12.7 mm/s RMS | ALM 4.5 | TRIP 7.0)
  vibDeMmS: number;          // VE/VT-xxx-B (0-12.7 mm/s RMS | ALM 4.5 | TRIP 7.0)
  pumpBrgTempNdeC: number;   // TT-xxx-PO (0-150°C | ALM 80 | TRIP 85)
  pumpBrgTempDeC: number;    // TT-xxx-PS (0-150°C | ALM 80 | TRIP 85)
  casingTempC: number;       // TI-03 (0-80°C)
  api65LevelAMm: number;     // LT-xxx-A (0-270mm | NA)
  api65LevelBMm: number;     // LT-xxx-B (0-270mm | NA)
  motorWindingC: number[];   // Booster W1..W3 (ALM 145 | TRIP 155) | Main W1..W6 (ALM 130 | TRIP 145)
  motorBrgTempDeC?: number;  // Main P-102 TT-MF/TE (-40..120°C | ALM 105 | TRIP 115)
  motorBrgTempNdeC?: number; // Main P-102 TT-MR/TE (-40..120°C | ALM 105 | TRIP 115)
  shaftPowerKw?: number;     // Main P-102 I_102A3/B3 (rated 615 kW)
}

export interface PlcPumpState {
  running: boolean;
  remote: boolean;
  faultTrip: boolean;
  faultKind:
    | 'none'
    | 'winding_hh'
    | 'seal_leak'
    | 'interlock'
    | 'vibration_hh'
    | 'bearing_hh'
    | 'current_brn';
  currentA: number;
  speedPct: number;
  instruments?: PlcPumpInstruments;
}

export interface PlcAlarmEntry {
  id: string;
  tag: string;
  message: string;
  severity: 'HH' | 'H' | 'ALM';
  active: boolean;
  acked: boolean;
  timestampSec: number;
  timeAckSec?: number;
  timeOffSec?: number;
  timeResetSec?: number;
}

export interface PlcFaultFlags {
  strainerAClog: boolean;
  strainerBClog: boolean;
  p101aWindingHH: boolean;
  p102bSealLeak: boolean; // Legacy key kept for save compatibility — triggers I_102B2_BRN_ALM
  p101aVibHH?: boolean;
  p102aWindingHH?: boolean;
  mov005Mismatch?: boolean;
}

export interface PlcState {
  mode: PlcMode;
  transferActive: boolean;
  recircActive: boolean;
  soundOn: boolean;
  movs: Record<PlcMovId, PlcMovState>;
  pumps: Record<PlcPumpId, PlcPumpState>;
  sic010a: number;
  sic010b: number;
  fic010a: number;
  fic010b: number;
  pdt001a: number;
  pdt001b: number;
  pt010: number;
  pt012: number;
  pt014: number;
  pt016: number;
  pt019a: number;
  pt019b: number;
  ft018a?: number;
  ft018b?: number;
  ft010a: number; // Legacy alias synced with ft018a
  ft010b: number; // Legacy alias synced with ft018b
  buzrganTotalM3: number;
  faults: PlcFaultFlags;
  alarms: PlcAlarmEntry[];
}

export type PlcUpsMode = 'off' | 'bypass' | 'online' | 'battery';

export interface PowerStationFeedersState {
  controlMain160A: boolean;   // أولاً: SPARE 160A — مغذي السيطرة الرئيسي حالياً
  powerStationFeed: boolean;  // ثانياً: CONTROL ROOM SWITCHBOARD — محطة القدرة POWER STATION
  plc220v63A: boolean;        // ثالثاً: SPARE 63A — 220V الى PLC الدقيقة
  coolingVfdB: boolean;       // COOLING VFD 2 — تبريد V.F.D B
}

export interface PlcUpsState {
  rearBreakerOn: boolean;
  mode: PlcUpsMode;
  batteryPct: number;
  charging: boolean;
  discharging: boolean;
  output220vOk: boolean;
  lastNotice?: string | null;
  feeders: PowerStationFeedersState;
}

export interface SimulationState {
  running: boolean;
  speed: 1 | 2 | 4;
  simTimeSec: number;
  testActive: boolean;
  manifoldToTestOpen: boolean;
  manifoldToSep1Open: boolean;
  wells: ManifoldWellState[];
  manualValves: Record<string, number>; // Continuous 0..1 opening for every manual gate valve
  cvControllers: Record<ControlValveId, CvControllerSettings>;
  cvMotion: Record<ControlValveId, number>; // Opening rate d(opening)/dt for pneumatic vent audio
  instrumentAirOk: boolean;
  airHeaderValveOpen: boolean;
  powerOk: boolean;
  activeElecComp: 'a' | 'b';
  dieselRunning: boolean;
  generatorsRunning: { a: boolean; b: boolean };
  airTankBar: number;
  airTankDrainOpen: boolean;
  scrubberDrainOpen: boolean;
  sumpPumpRunning: boolean;
  highFlareLit: boolean;
  lowFlareLit: boolean;
  pumpsRunning: { a: boolean; b: boolean; c: boolean };
  pumpsTrippedByLowLevel: boolean;
  pumpsGasCvOpening: number;
  pumpsGasSignalPsi: number;
  /** Shared 3-15 psi pneumatic signal from S3 controller (12813) routed to both Ruhr pneumatic valves when selector is on Ruhr */
  roherSignalPsi?: number;
  /** Roher 4" production pneumatic valve opening (ATO / Fail Closed: 0 without air, opens as S3 signal rises) */
  roherProdCvOpening?: number;
  /** Roher 4" recycle pneumatic valve opening (ATC / Fail Open: 1 without air, closes as S3 signal rises) */
  roherRecycleCvOpening?: number;
  /** Opening rates d(opening)/dt for Ruhr pneumatic valves air-vent sound */
  roherProdCvMotion?: number;
  roherRecycleCvMotion?: number;
  testPdUpOpen: boolean;
  testPdDownOpen: boolean;
  testPdBypassOpen: boolean;
  testPdTotalM3: number;
  testPdRateM3h: number;
  exportTotalM3: number;
  exportRateM3h: number;
  highFlareLoad: number;
  lowFlareLoad: number;
  sumpLevel: number;
  flowTankALevel: number;
  flowTankBLevel: number;
  powerStationBreakerClosed: boolean;
  plcUps?: PlcUpsState;
  waterSealLevelPct: number;
  plc: PlcState;
  valveTrains: Record<
    'test_oil' | 'sep1_oil' | 'sep2_oil' | 'test_gas' | 'sep1_gas' | 'sep2_gas' | 'pumps_gas',
    ValveTrainManualState
  >;
  separators: Record<SeparatorId, SeparatorSimState>;
  switchgear: SwitchgearState;
  activeFault: ActiveFaultScenario;
  faultResolvedReport: FaultResolutionReport | null;
}
