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
  | 'manifold'
  | 'separators'
  | 'sep3'
  | 'scrubber'
  | 'pumps_sump'
  | 'flare'
  | 'electrical_air';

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
  fromNozzleId: string;
  toNozzleId: string;
  radius: number;
  fluidType: FluidType;
  waypoints?: THREE.Vector3[];
  supportMode?: 'sleeper' | 'riser' | 'rack' | 'tubing';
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
  | 'gauge';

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
  | 'gauge_glass';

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

export type WellRoute = 'prod' | 'test' | 'closed';

export interface ManifoldWellState {
  wellNumber: number; // 1..18
  isoValveOpen: boolean; // V1
  route: WellRoute;      // V2 routing (S1 / Test / Closed)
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
  floatIsolated: boolean;
  drainOpen: boolean;
  psvSetPressure: number;
  psvOpen: boolean;
  carryOverActive: boolean;
  blowByActive: boolean;
}

export type ActiveFaultScenario = 'none' | 'carry_over' | 'gas_blow_by' | 'air_loss';

export interface FaultResolutionReport {
  scenario: Exclude<ActiveFaultScenario, 'none'>;
  resolved: boolean;
  resultTitleAr: string;
  causeAr: string;
  fixSummaryAr: string;
}

export interface SimulationState {
  running: boolean;
  speed: 1 | 2 | 4;
  simTimeSec: number;
  testActive: boolean;
  manifoldToTestOpen: boolean;
  manifoldToSep1Open: boolean;
  wells: ManifoldWellState[];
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
  pumpsGasCvOpening: number;
  pumpsGasSignalPsi: number;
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
  valveTrains: Record<
    'test_oil' | 'sep1_oil' | 'sep2_oil' | 'test_gas' | 'sep1_gas' | 'sep2_gas' | 'pumps_gas',
    ValveTrainManualState
  >;
  separators: Record<SeparatorId, SeparatorSimState>;
  activeFault: ActiveFaultScenario;
  faultResolvedReport: FaultResolutionReport | null;
}
