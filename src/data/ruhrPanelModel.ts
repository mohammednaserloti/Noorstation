import { RuhrPanelState, SimulationState } from '../scene/types';

export interface EmkoChannelMeta {
  index: number; // 0..6 for TE1..TE7
  tag: 'TE1' | 'TE2' | 'TE3' | 'TE4' | 'TE5' | 'TE6' | 'TE7';
  titleEn: string;
  titleAr: string;
  highC: number;     // H (yellow warning + buzzer)
  highHighC: number; // HH (red trip + buzzer)
  ambientC: number;
  runningNominalC: number;
}

export const RUHR_EMKO_CHANNELS: EmkoChannelMeta[] = [
  {
    index: 0,
    tag: 'TE1',
    titleEn: 'Oil Sump Pump Bearing',
    titleAr: 'حرارة رولمان حوض زيت المضخة',
    highC: 85,
    highHighC: 95,
    ambientC: 36,
    runningNominalC: 62,
  },
  {
    index: 1,
    tag: 'TE2',
    titleEn: 'Pump Casing',
    titleAr: 'حرارة غلاف المضخة (Casing)',
    highC: 90,
    highHighC: 100,
    ambientC: 38,
    runningNominalC: 66,
  },
  {
    index: 2,
    tag: 'TE3',
    titleEn: 'DE Bearing (Main Motor)',
    titleAr: 'حرارة رولمان المحرك الأمامي (DE)',
    highC: 110,
    highHighC: 120,
    ambientC: 35,
    runningNominalC: 72,
  },
  {
    index: 3,
    tag: 'TE4',
    titleEn: 'NDE Bearing (Main Motor)',
    titleAr: 'حرارة رولمان المحرك الخلفي (NDE)',
    highC: 110,
    highHighC: 120,
    ambientC: 35,
    runningNominalC: 70,
  },
  {
    index: 4,
    tag: 'TE5',
    titleEn: 'Winding U',
    titleAr: 'حرارة ملفات المحرك الطور U',
    highC: 135,
    highHighC: 145,
    ambientC: 37,
    runningNominalC: 84,
  },
  {
    index: 5,
    tag: 'TE6',
    titleEn: 'Winding V',
    titleAr: 'حرارة ملفات المحرك الطور V',
    highC: 135,
    highHighC: 145,
    ambientC: 37,
    runningNominalC: 86,
  },
  {
    index: 6,
    tag: 'TE7',
    titleEn: 'Winding W',
    titleAr: 'حرارة ملفات المحرك الطور W',
    highC: 135,
    highHighC: 145,
    ambientC: 37,
    runningNominalC: 85,
  },
];

export interface RuhrLampSpec {
  id: string;
  label: string;
  labelAr: string;
  color: 'blue' | 'green' | 'red' | 'yellow';
  row: 'top' | 'r1' | 'r2' | 'r3' | 'r4';
  col: number;
  schematicRef?: string;
}

// Left-to-Right order strictly matching the real Ruhr Panel photograph
export const RUHR_LEFT_DOOR_LAMPS: RuhrLampSpec[] = [
  // Top power lamps
  { id: 'ruhr_lamp_220v', label: '220V', labelAr: 'تغذية 220 فولت', color: 'blue', row: 'top', col: 0, schematicRef: 'Source / V1' },
  { id: 'ruhr_lamp_24v', label: '24V', labelAr: 'جهد السيطرة 24VDC (-H1)', color: 'green', row: 'top', col: 1, schematicRef: '-H1' },

  // Row 1 (7 lamps L -> R): P2, MCC Fault, Dis. P.S., Spare, Suction Pressure Switch, E.S., P1
  { id: 'ruhr_lamp_p2', label: 'P2', labelAr: 'تأكيد الطرد / ضغط P2', color: 'green', row: 'r1', col: 0, schematicRef: 'P2' },
  { id: 'ruhr_lamp_mcc_fault', label: 'MCC Fault', labelAr: 'عطل قاطع MCC (-H13)', color: 'red', row: 'r1', col: 1, schematicRef: '-H13' },
  { id: 'ruhr_lamp_dis_ps', label: 'Dis. P.S.', labelAr: 'مفتاح ضغط الطرد (-H5)', color: 'red', row: 'r1', col: 2, schematicRef: '-H5' },
  { id: 'ruhr_lamp_spare_r1', label: 'Spare', labelAr: 'احتياط (إنذار)', color: 'red', row: 'r1', col: 3 },
  { id: 'ruhr_lamp_suc_ps', label: 'Suction P.S.', labelAr: 'مفتاح ضغط السحب (-H4)', color: 'red', row: 'r1', col: 4, schematicRef: '-H4' },
  { id: 'ruhr_lamp_es', label: 'E.S.', labelAr: 'إيقاف الطوارئ (ES / -H3)', color: 'red', row: 'r1', col: 5, schematicRef: '-H3 / -K2' },
  { id: 'ruhr_lamp_p1', label: 'P1', labelAr: 'تأكيد السحب / تغذية P1', color: 'green', row: 'r1', col: 6, schematicRef: 'P1' },

  // Row 2 (7 Red HH Trip lamps L -> R): TE7..TE1
  { id: 'ruhr_lamp_te7_hh', label: 'TE7', labelAr: 'فصل حرارة ملف W (HH)', color: 'red', row: 'r2', col: 0, schematicRef: '-H12' },
  { id: 'ruhr_lamp_te6_hh', label: 'TE6', labelAr: 'فصل حرارة ملف V (HH)', color: 'red', row: 'r2', col: 1, schematicRef: '-H11' },
  { id: 'ruhr_lamp_te5_hh', label: 'TE5', labelAr: 'فصل حرارة ملف U (HH)', color: 'red', row: 'r2', col: 2, schematicRef: '-H10' },
  { id: 'ruhr_lamp_te4_hh', label: 'TE4', labelAr: 'فصل حرارة رولمان NDE (HH)', color: 'red', row: 'r2', col: 3, schematicRef: '-H9' },
  { id: 'ruhr_lamp_te3_hh', label: 'TE3', labelAr: 'فصل حرارة رولمان DE (HH)', color: 'red', row: 'r2', col: 4, schematicRef: '-H7' },
  { id: 'ruhr_lamp_te2_hh', label: 'TE2', labelAr: 'فصل حرارة غلاف المضخة (HH)', color: 'red', row: 'r2', col: 5, schematicRef: '-H8' },
  { id: 'ruhr_lamp_te1_hh', label: 'TE1', labelAr: 'فصل حرارة حوض الزيت (HH)', color: 'red', row: 'r2', col: 6, schematicRef: '-H6' },

  // Row 3 (7 Yellow H Alarm lamps L -> R): H7..H1 (corresponding to TE7..TE1)
  { id: 'ruhr_lamp_te7_h', label: 'TE7 H', labelAr: 'تحذير حرارة ملف W (H)', color: 'yellow', row: 'r3', col: 0, schematicRef: '-H22' },
  { id: 'ruhr_lamp_te6_h', label: 'TE6 H', labelAr: 'تحذير حرارة ملف V (H)', color: 'yellow', row: 'r3', col: 1, schematicRef: '-H21' },
  { id: 'ruhr_lamp_te5_h', label: 'TE5 H', labelAr: 'تحذير حرارة ملف U (H)', color: 'yellow', row: 'r3', col: 2, schematicRef: '-H20' },
  { id: 'ruhr_lamp_te4_h', label: 'TE4 H', labelAr: 'تحذير حرارة رولمان NDE (H)', color: 'yellow', row: 'r3', col: 3, schematicRef: '-H18' },
  { id: 'ruhr_lamp_te3_h', label: 'TE3 H', labelAr: 'تحذير حرارة رولمان DE (H)', color: 'yellow', row: 'r3', col: 4, schematicRef: '-H17' },
  { id: 'ruhr_lamp_te2_h', label: 'TE2 H', labelAr: 'تحذير حرارة الغلاف (H)', color: 'yellow', row: 'r3', col: 5, schematicRef: '-H19' },
  { id: 'ruhr_lamp_te1_h', label: 'TE1 H', labelAr: 'تحذير حرارة الزيت (H)', color: 'yellow', row: 'r3', col: 6, schematicRef: '-H16' },

  // Row 4 (7 lamps L -> R): Start (G), Ready (G), 5x Spare (3 Red, 1 Yellow, 1 Green)
  { id: 'ruhr_lamp_start', label: 'Start', labelAr: 'المضخة في حالة تشغيل', color: 'green', row: 'r4', col: 0, schematicRef: '-KM1' },
  { id: 'ruhr_lamp_ready', label: 'Ready', labelAr: 'البنل جاهز للتشغيل (-H2)', color: 'green', row: 'r4', col: 1, schematicRef: '-H2' },
  { id: 'ruhr_lamp_sp_r1', label: 'Spare', labelAr: 'احتياط 1', color: 'red', row: 'r4', col: 2 },
  { id: 'ruhr_lamp_sp_r2', label: 'Spare', labelAr: 'احتياط 2', color: 'red', row: 'r4', col: 3 },
  { id: 'ruhr_lamp_sp_r3', label: 'Spare', labelAr: 'احتياط 3', color: 'red', row: 'r4', col: 4 },
  { id: 'ruhr_lamp_sp_y4', label: 'Spare', labelAr: 'احتياط 4', color: 'yellow', row: 'r4', col: 5 },
  { id: 'ruhr_lamp_sp_g5', label: 'Spare', labelAr: 'احتياط 5', color: 'green', row: 'r4', col: 6 },
];

export interface RuhrDerivedStatus {
  power220V: boolean;
  power24V: boolean;
  lampTestActive: boolean;
  teHighWarnings: boolean[];  // length 7 (index 0 = TE1 .. 6 = TE7)
  teHighHighTrips: boolean[]; // length 7
  anyTempWarning: boolean;
  anyTempTrip: boolean;
  suctionPsTripped: boolean;
  dischargePsTripped: boolean;
  mccFault: boolean;
  esdTripped: boolean;
  spareTrip: boolean;
  anyTripCondition: boolean;
  ready: boolean;
  running: boolean;
  p1Lit: boolean;
  p2Lit: boolean;
  buzzerSounding: boolean;
  lampStates: Record<string, boolean>;
}

export function evaluateRuhrPanel(
  ruhr: RuhrPanelState,
  simTimeSec: number,
  roSuppliedPower: boolean,
): RuhrDerivedStatus {
  const power220V = roSuppliedPower;
  const power24V = power220V && ruhr.greenSelectorOn;
  const lampTestActive = power24V && simTimeSec < ruhr.lampTestUntilSec;

  const teHighWarnings = RUHR_EMKO_CHANNELS.map((ch) => {
    const val = ruhr.emkoTempOverrides[ch.index] ?? ruhr.emkoTemps[ch.index];
    return val >= ch.highC;
  });
  const teHighHighTrips = RUHR_EMKO_CHANNELS.map((ch) => {
    const val = ruhr.emkoTempOverrides[ch.index] ?? ruhr.emkoTemps[ch.index];
    return val >= ch.highHighC;
  });

  const anyTempWarning = teHighWarnings.some(Boolean);
  const anyTempTrip = teHighHighTrips.some(Boolean);
  const suctionPsTripped = ruhr.faults.suctionPs;
  const dischargePsTripped = ruhr.faults.dischargePs;
  const mccFault = ruhr.faults.mcc;
  const esdTripped = ruhr.faults.esd;
  const spareTrip = ruhr.faults.spareTrip;

  const anyTripCondition =
    anyTempTrip || suctionPsTripped || dischargePsTripped || mccFault || esdTripped || spareTrip;

  const ready = power24V && ruhr.resetLatched && !anyTripCondition;
  const running = ready && ruhr.runCmd && ruhr.motorRunning;

  // P1 & P2 auxiliary pressure/supply readiness lamps
  const p1Lit = lampTestActive || (power24V && !suctionPsTripped);
  const p2Lit = lampTestActive || (power24V && !dischargePsTripped && (ruhr.resetLatched || running));

  const buzzerSounding = power24V && ruhr.buzzerLatched && !ruhr.buzzerSilenced;

  const lampStates: Record<string, boolean> = {
    ruhr_lamp_220v: power220V || lampTestActive,
    ruhr_lamp_24v: power24V || lampTestActive,
    ruhr_lamp_p2: p2Lit,
    ruhr_lamp_mcc_fault: lampTestActive || (power24V && mccFault),
    ruhr_lamp_dis_ps: lampTestActive || (power24V && dischargePsTripped),
    ruhr_lamp_spare_r1: lampTestActive || (power24V && spareTrip),
    ruhr_lamp_suc_ps: lampTestActive || (power24V && suctionPsTripped),
    ruhr_lamp_es: lampTestActive || (power24V && esdTripped),
    ruhr_lamp_p1: p1Lit,
    ruhr_lamp_te7_hh: lampTestActive || (power24V && teHighHighTrips[6]),
    ruhr_lamp_te6_hh: lampTestActive || (power24V && teHighHighTrips[5]),
    ruhr_lamp_te5_hh: lampTestActive || (power24V && teHighHighTrips[4]),
    ruhr_lamp_te4_hh: lampTestActive || (power24V && teHighHighTrips[3]),
    ruhr_lamp_te3_hh: lampTestActive || (power24V && teHighHighTrips[2]),
    ruhr_lamp_te2_hh: lampTestActive || (power24V && teHighHighTrips[1]),
    ruhr_lamp_te1_hh: lampTestActive || (power24V && teHighHighTrips[0]),
    ruhr_lamp_te7_h: lampTestActive || (power24V && teHighWarnings[6]),
    ruhr_lamp_te6_h: lampTestActive || (power24V && teHighWarnings[5]),
    ruhr_lamp_te5_h: lampTestActive || (power24V && teHighWarnings[4]),
    ruhr_lamp_te4_h: lampTestActive || (power24V && teHighWarnings[3]),
    ruhr_lamp_te3_h: lampTestActive || (power24V && teHighWarnings[2]),
    ruhr_lamp_te2_h: lampTestActive || (power24V && teHighWarnings[1]),
    ruhr_lamp_te1_h: lampTestActive || (power24V && teHighWarnings[0]),
    ruhr_lamp_start: lampTestActive || running,
    ruhr_lamp_ready: lampTestActive || ready,
    ruhr_lamp_sp_r1: lampTestActive,
    ruhr_lamp_sp_r2: lampTestActive,
    ruhr_lamp_sp_r3: lampTestActive,
    ruhr_lamp_sp_y4: lampTestActive,
    ruhr_lamp_sp_g5: lampTestActive,
  };

  return {
    power220V,
    power24V,
    lampTestActive,
    teHighWarnings,
    teHighHighTrips,
    anyTempWarning,
    anyTempTrip,
    suctionPsTripped,
    dischargePsTripped,
    mccFault,
    esdTripped,
    spareTrip,
    anyTripCondition,
    ready,
    running,
    p1Lit,
    p2Lit,
    buzzerSounding,
    lampStates,
  };
}

export function isRuhrBaySupplied(sim: SimulationState): boolean {
  const sg = sim.switchgear;
  const busUp =
    sg.sourceSelector === 'utility'
      ? sim.powerOk && sg.utilityBreakerClosed && !sg.faults?.utilityLoss
      : sim.generatorsRunning.a || sim.generatorsRunning.b;
  return busUp && sg.ro.running && !sg.ro.emergencyLatched && !sg.ro.faultActive;
}
