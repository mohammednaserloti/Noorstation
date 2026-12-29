import * as THREE from 'three';
import {
  createControlValve,
  createControllerStand,
  createFlangeMesh,
  createGateValve,
  createHorizontalSeparator,
  createPDMeter,
  createVerticalVessel,
  tagInteractiveObject,
} from './equipmentBuilders';
import { DynamicStationHandles, PumpPistonRef } from './flowVisualizer';
import { StationMaterials, createNameplateTexture } from './materials';
import { PipingGraphBuilder } from './nozzleRegistry';
import { buildElectricalRoomInterior, SwitchgearRoomHandles } from './switchgearBuilder';
import { buildTankPumpsAndSatelliteZones } from './tankPumpsBuilder';
import { createInitialSimulationState } from '../simulation/stationSimulation';
import { EquipmentTag, SimulationState } from './types';
import {
  createScatteredLightBeamMaterial,
  createSoftFixtureHaloMaterial,
  createSoftGroundPoolMaterial,
} from './softLightEffects';

export interface FlareSystemHandle {
  setIgnited: (high: boolean, low: boolean) => void;
  update: (
    elapsed: number,
    delta: number,
    highLoad?: number,
    lowLoad?: number,
    highCarryOver?: boolean,
    lowCarryOver?: boolean,
  ) => void;
  isHighIgnited: () => boolean;
  isLowIgnited: () => boolean;
}

function createTeeNode(
  id: string,
  label: string,
  worldPos: THREE.Vector3,
  radius: number,
  mat: THREE.MeshStandardMaterial,
  graph: PipingGraphBuilder,
  parent: THREE.Group,
  portSuffixes: string[],
): void {
  const tee = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.45, 10, 10),
    mat,
  );
  tee.position.copy(worldPos);
  parent.add(tee);

  for (const s of portSuffixes) {
    graph.registerNozzle({
      id: `${id}_${s}`,
      ownerId: id,
      label: `${label} (${s})`,
      worldPos: worldPos.clone(),
      direction: new THREE.Vector3(1, 0, 0),
      radius,
    });
  }
}

function buildValveTrainWithBypass(
  trainId: string,
  label: string,
  centerPos: THREE.Vector3,
  flowDir: THREE.Vector3,
  bypassOffset: THREE.Vector3,
  pipeRadius: number,
  fluidType: 'oil' | 'gas',
  actionType: 'ATO' | 'ATC',
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  parent: THREE.Group,
  isSoftwareGl: boolean,
  maxAniso: number,
  customCvId?: string,
): { entryNozzleId: string; exitNozzleId: string; controlValveId: string } {
  const dir = flowDir.clone().normalize();
  const pipeMat = fluidType === 'oil' ? materials.pipeOil : materials.pipeGas;

  const entryTeePos = centerPos.clone().addScaledVector(dir, -1.55);
  const exitTeePos = centerPos.clone().addScaledVector(dir, 1.55);

  createTeeNode(
    `${trainId}_entry_tee`,
    `${label} Entry Tee`,
    entryTeePos,
    pipeRadius,
    pipeMat,
    graph,
    parent,
    ['in', 'main', 'byp'],
  );
  createTeeNode(
    `${trainId}_exit_tee`,
    `${label} Exit Tee`,
    exitTeePos,
    pipeRadius,
    pipeMat,
    graph,
    parent,
    ['main', 'byp', 'out'],
  );

  const bv1 = createGateValve(
    `${trainId}_bv1`,
    `${label} Upstream Block Valve`,
    centerPos.clone().addScaledVector(dir, -0.88),
    dir,
    pipeRadius,
    materials,
    graph,
    isSoftwareGl,
    'blue',
  );
  parent.add(bv1);

  const cvId = customCvId ?? `${trainId}_cv`;
  const cv = createControlValve(
    cvId,
    `${label} Control Valve (${actionType})`,
    centerPos.clone(),
    dir,
    pipeRadius,
    actionType,
    materials,
    graph,
    isSoftwareGl,
    maxAniso,
  );
  parent.add(cv);

  const bv2 = createGateValve(
    `${trainId}_bv2`,
    `${label} Downstream Block Valve`,
    centerPos.clone().addScaledVector(dir, 0.88),
    dir,
    pipeRadius,
    materials,
    graph,
    isSoftwareGl,
    'blue',
  );
  parent.add(bv2);

  const bypValve = createGateValve(
    `${trainId}_bypass`,
    `${label} Manual Bypass Valve`,
    centerPos.clone().add(bypassOffset),
    dir,
    pipeRadius * 0.88,
    materials,
    graph,
    isSoftwareGl,
    'yellow',
  );
  parent.add(bypValve);

  graph.addPipe({
    id: `${trainId}_p1`,
    label: `${label} Tee to BV1`,
    fromNozzleId: `${trainId}_entry_tee_main`,
    toNozzleId: `${trainId}_bv1_in`,
    radius: pipeRadius,
    fluidType,
  });
  graph.addPipe({
    id: `${trainId}_p2`,
    label: `${label} BV1 to CV`,
    fromNozzleId: `${trainId}_bv1_out`,
    toNozzleId: `${cvId}_in`,
    radius: pipeRadius,
    fluidType,
  });
  graph.addPipe({
    id: `${trainId}_p3`,
    label: `${label} CV to BV2`,
    fromNozzleId: `${cvId}_out`,
    toNozzleId: `${trainId}_bv2_in`,
    radius: pipeRadius,
    fluidType,
  });
  graph.addPipe({
    id: `${trainId}_p4`,
    label: `${label} BV2 to Exit Tee`,
    fromNozzleId: `${trainId}_bv2_out`,
    toNozzleId: `${trainId}_exit_tee_main`,
    radius: pipeRadius,
    fluidType,
  });

  const bypInCorner = entryTeePos.clone().add(bypassOffset);
  const bypOutCorner = exitTeePos.clone().add(bypassOffset);
  graph.addPipe({
    id: `${trainId}_p_byp_in`,
    label: `${label} Bypass Inlet`,
    fromNozzleId: `${trainId}_entry_tee_byp`,
    toNozzleId: `${trainId}_bypass_in`,
    radius: pipeRadius * 0.88,
    fluidType,
    waypoints: [bypInCorner],
  });
  graph.addPipe({
    id: `${trainId}_p_byp_out`,
    label: `${label} Bypass Outlet`,
    fromNozzleId: `${trainId}_bypass_out`,
    toNozzleId: `${trainId}_exit_tee_byp`,
    radius: pipeRadius * 0.88,
    fluidType,
    waypoints: [bypOutCorner],
  });

  return {
    entryNozzleId: `${trainId}_entry_tee_in`,
    exitNozzleId: `${trainId}_exit_tee_out`,
    controlValveId: cvId,
  };
}

/**
 * Manifold behind separators on the left (-X, -Z): X = -26, Z = -20.
 */
function buildManifoldArea(
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  tags: EquipmentTag[],
  parent: THREE.Group,
  isSoftwareGl: boolean,
  maxAniso: number,
): void {
  const g = new THREE.Group();
  g.name = 'ManifoldArea';
  parent.add(g);

  const mx = -31.5;
  const mz = -20;

  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(9.0, 0.14, 19.5),
    materials.concrete,
  );
  pad.position.set(mx, 0.07, mz);
  pad.receiveShadow = true;
  tagInteractiveObject(pad, 'manifold');
  g.add(pad);

  const prodHeaderX = mx + 1.9;
  const testHeaderX = mx + 2.8;
  const testHeaderY = 1.24;
  const prodHeaderY = 0.66;
  const zStart = mz - 8.5;
  const zEnd = mz + 7.5;

  createTeeNode(
    'manifold_test_header_out_tee',
    'Manifold Test Header Junction',
    new THREE.Vector3(testHeaderX, testHeaderY, zEnd),
    0.11,
    materials.pipeOil,
    graph,
    g,
    ['from_wells', 'to_valve'],
  );
  createTeeNode(
    'manifold_prod_header_out_tee',
    'Manifold Production Header Junction',
    new THREE.Vector3(prodHeaderX, prodHeaderY, zEnd + 0.8),
    0.12,
    materials.pipeOil,
    graph,
    g,
    ['from_wells', 'to_valve'],
  );

  const riserGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.85, 8);
  const riserInst = new THREE.InstancedMesh(riserGeo, materials.pipeOil, 18);
  const dummy = new THREE.Object3D();

  for (let w = 0; w < 18; w++) {
    const wz = zStart + (w / 17) * (zEnd - zStart - 0.8);
    const wx = mx - 2.8;
    const wellNum = w + 1;

    dummy.position.set(wx, 0.42, wz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    riserInst.setMatrixAt(w, dummy.matrix);

    const wellPortId = `well_${wellNum}_src`;
    graph.registerNozzle({
      id: wellPortId,
      ownerId: 'manifold',
      label: `Well W-${String(wellNum).padStart(2, '0')} Riser`,
      worldPos: new THREE.Vector3(wx, 0.82, wz),
      direction: new THREE.Vector3(1, 0, 0),
      radius: 0.06,
    });

    createTeeNode(
      `well_${wellNum}_split_tee`,
      `Well ${wellNum} Dual Header Split`,
      new THREE.Vector3(wx + 0.65, 0.82, wz),
      0.06,
      materials.pipeOil,
      graph,
      g,
      ['in', 'to_test', 'to_s1'],
    );

    const testValve = createGateValve(
      `well_${wellNum}_test_valve`,
      `Well ${wellNum} Test Header Valve`,
      new THREE.Vector3(wx + 1.95, testHeaderY, wz),
      new THREE.Vector3(1, 0, 0),
      0.055,
      materials,
      graph,
      isSoftwareGl,
      'yellow',
    );
    g.add(testValve);

    const s1Valve = createGateValve(
      `well_${wellNum}_s1_valve`,
      `Well ${wellNum} S1 Production Header Valve`,
      new THREE.Vector3(wx + 3.25, prodHeaderY, wz),
      new THREE.Vector3(1, 0, 0),
      0.055,
      materials,
      graph,
      isSoftwareGl,
      'blue',
    );
    g.add(s1Valve);

    graph.addPipe({
      id: `pipe_well_${wellNum}_in`,
      label: `Well ${wellNum} Riser to Dual Split`,
      labelAr: `أنبوب تغذية البئر (${wellNum})`,
      fromAr: `بئر النفط رقم (${wellNum})`,
      toAr: `تفرع صمامي البئر (${wellNum})`,
      fromNozzleId: wellPortId,
      toNozzleId: `well_${wellNum}_split_tee_in`,
      radius: 0.06,
      fluidType: 'oil',
    });

    graph.addPipe({
      id: `pipe_well_${wellNum}_to_test`,
      label: `Well ${wellNum} Split to Test Valve`,
      labelAr: `فرع الاختبار للبئر (${wellNum})`,
      fromAr: `تفرع البئر رقم (${wellNum})`,
      toAr: `صمام فحص البئر (${wellNum})`,
      fromNozzleId: `well_${wellNum}_split_tee_to_test`,
      toNozzleId: `well_${wellNum}_test_valve_in`,
      radius: 0.055,
      fluidType: 'oil',
      waypoints: [new THREE.Vector3(wx + 0.65, testHeaderY, wz)],
    });

    graph.addPipe({
      id: `pipe_well_${wellNum}_test_hdr`,
      label: `Well ${wellNum} Test Valve to Test Header`,
      labelAr: `خط الفحص من البئر (${wellNum}) إلى مجمع Test`,
      fromAr: `صمام فحص البئر (${wellNum})`,
      toAr: 'مجمع خط الاختبار (Test Header)',
      fromNozzleId: `well_${wellNum}_test_valve_out`,
      toNozzleId: 'manifold_test_header_out_tee_from_wells',
      radius: 0.055,
      fluidType: 'oil',
      waypoints: [new THREE.Vector3(testHeaderX, testHeaderY, wz)],
    });

    graph.addPipe({
      id: `pipe_well_${wellNum}_to_s1`,
      label: `Well ${wellNum} Split to S1 Valve`,
      labelAr: `فرع الإنتاج للبئر (${wellNum})`,
      fromAr: `تفرع البئر رقم (${wellNum})`,
      toAr: `صمام إنتاج S1 للبئر (${wellNum})`,
      fromNozzleId: `well_${wellNum}_split_tee_to_s1`,
      toNozzleId: `well_${wellNum}_s1_valve_in`,
      radius: 0.055,
      fluidType: 'oil',
      waypoints: [new THREE.Vector3(wx + 0.65, prodHeaderY, wz)],
    });

    graph.addPipe({
      id: `pipe_well_${wellNum}_s1_hdr`,
      label: `Well ${wellNum} S1 Valve to S1 Production Header`,
      labelAr: `خط الإنتاج من البئر (${wellNum}) إلى مجمع S1`,
      fromAr: `صمام إنتاج S1 للبئر (${wellNum})`,
      toAr: 'مجمع الإنتاج الرئيسي (S1 Header)',
      fromNozzleId: `well_${wellNum}_s1_valve_out`,
      toNozzleId: 'manifold_prod_header_out_tee_from_wells',
      radius: 0.055,
      fluidType: 'oil',
      waypoints: [new THREE.Vector3(prodHeaderX, prodHeaderY, wz)],
    });
  }
  riserInst.instanceMatrix.needsUpdate = true;
  riserInst.computeBoundingSphere();
  if (!isSoftwareGl) riserInst.castShadow = true;
  tagInteractiveObject(riserInst, 'manifold');
  g.add(riserInst);

  // Manifold outlet main valves:
  // - S1 Production line at Z = -11.5 heading East (+X) directly toward S1
  // - Test line at X = -28.5, Z = -9.8 heading South (+Z) directly toward Test Separator
  const sep1OutValve = createGateValve(
    'manifold_to_sep1_valve',
    'Manifold to Sep 1 Valve',
    new THREE.Vector3(-26.7, 0.32, -11.5),
    new THREE.Vector3(1, 0, 0),
    0.12,
    materials,
    graph,
    isSoftwareGl,
    'blue',
  );
  g.add(sep1OutValve);

  graph.addPipe({
    id: 'pipe_manifold_prod_hdr_to_val',
    label: 'Manifold Production Header to Outlet Valve',
    fromNozzleId: 'manifold_prod_header_out_tee_to_valve',
    toNozzleId: 'manifold_to_sep1_valve_in',
    radius: 0.12,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(prodHeaderX, 0.32, zEnd + 0.8),
      new THREE.Vector3(prodHeaderX, 0.32, -11.5),
    ],
  });

  const testOutValve = createGateValve(
    'manifold_to_test_valve',
    'Manifold to Test Separator Valve',
    new THREE.Vector3(-28.5, 0.32, -9.8),
    new THREE.Vector3(0, 0, 1),
    0.11,
    materials,
    graph,
    isSoftwareGl,
    'yellow',
  );
  g.add(testOutValve);

  graph.addPipe({
    id: 'pipe_manifold_test_hdr_to_val',
    label: 'Manifold Test Header to Outlet Valve',
    fromNozzleId: 'manifold_test_header_out_tee_to_valve',
    toNozzleId: 'manifold_to_test_valve_in',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(testHeaderX, testHeaderY, -10.3),
      new THREE.Vector3(-28.5, testHeaderY, -10.3),
      new THREE.Vector3(-28.5, 0.32, -10.3),
    ],
  });

  tags.push({
    id: 'manifold',
    nameAr: 'المني فولد (18 بئراً)',
    nameEn: 'Well Manifold (18 Wells)',
    category: 'manifold',
    focusTarget: new THREE.Vector3(mx, 1.0, mz),
    focusDistance: 16,
  });
}

/**
 * Pumps Shed in FRONT of Scrubber (X = 24, Z = 12.2):
 * Pumps A, B, C, Roher (Out of Service), Pumps Gas CV (ATO), and Export Metering System -> Export.
 */
function buildPumpsAndExport(
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  tags: EquipmentTag[],
  parent: THREE.Group,
  isSoftwareGl: boolean,
  maxAniso: number,
  tankInletNozzleId: string,
  meterFeedInletNozzleId: string,
): { pumpGasSupplyEntryNozzleId: string } {
  const g = new THREE.Group();
  g.name = 'PumpsAndExport';
  parent.add(g);

  // === RECIPROCATING PUMPS BESIDE SCRUBBER (24,0,0), ROTATED 90°, NO ROOF/CANOPY ===
  const recCenterX = 31.2;
  const recCenterZ = 2.6;
  const recPad = new THREE.Mesh(
    new THREE.BoxGeometry(6.7, 0.18, 4.8),
    materials.concrete,
  );
  recPad.position.set(30.75, 0.09, recCenterZ);
  recPad.receiveShadow = true;
  g.add(recPad);

  const sucHeaderX = 27.4;
  const sucHeaderZ = 5.8;
  const disHeaderX = 35.2;
  const disHeaderZ = 6.8;
  const gasHeaderZ = 0.75;
  const gasExHeaderZ = 1.05;

  createTeeNode(
    'pumps_oil_suction_hdr',
    'Pumps Oil Suction Header',
    new THREE.Vector3(sucHeaderX, 0.32, sucHeaderZ),
    0.11,
    materials.pipeOil,
    graph,
    g,
    ['from_sep3', 'to_pumps'],
  );
  createTeeNode(
    'pumps_oil_discharge_hdr',
    'Pumps Oil Discharge Header',
    new THREE.Vector3(disHeaderX, 0.32, disHeaderZ),
    0.11,
    materials.pipeOil,
    graph,
    g,
    ['from_pumps', 'to_export'],
  );
  createTeeNode(
    'pumps_gas_supply_hdr',
    'Pumps Gas Drive Supply Header',
    new THREE.Vector3(27.4, 0.72, gasHeaderZ),
    0.075,
    materials.pipeGas,
    graph,
    g,
    ['from_cv', 'to_pumps'],
  );
  createTeeNode(
    'pumps_gas_exhaust_hdr',
    'Pumps Gas Exhaust to Low Flare',
    new THREE.Vector3(34.6, 2.45, gasExHeaderZ),
    0.075,
    materials.pipeFlare,
    graph,
    g,
    ['from_pumps', 'to_low_flare'],
  );

  const pumpDefs = [
    { id: 'pump_a', label: 'Reciprocating Pump A', x: 29.2, active: true },
    { id: 'pump_b', label: 'Reciprocating Pump B (Standby)', x: 31.2, active: false },
    { id: 'pump_c', label: 'Reciprocating Pump C', x: 33.2, active: true },
  ];

  const pumpGreyMat = new THREE.MeshStandardMaterial({
    color: 0x80878f,
    roughness: 0.45,
    metalness: 0.46,
  });

  for (const pd of pumpDefs) {
    const pg = new THREE.Group();
    pg.name = pd.id;
    const isGreyPumpB = pd.id === 'pump_b';

    // Skid rotated 90°: aligned along Z axis (slightly larger than previous size)
    const skid = new THREE.Mesh(
      new THREE.BoxGeometry(1.28, 0.18, 3.45),
      materials.steelDark,
    );
    skid.position.set(pd.x, 0.27, recCenterZ);
    pg.add(skid);

    // Square gas drive chamber (غرفة الغاز) matching user specification
    const driveCyl = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.76, 1.06),
      isGreyPumpB ? pumpGreyMat : materials.actuatorGreen,
    );
    driveCyl.position.set(pd.x, 0.74, recCenterZ - 0.96);
    if (!isSoftwareGl) driveCyl.castShadow = true;
    pg.add(driveCyl);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.5, 0.84),
      isGreyPumpB ? pumpGreyMat : materials.steelStruct,
    );
    frame.position.set(pd.x, 0.74, recCenterZ - 0.05);
    pg.add(frame);

    const pistonRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.96, 8),
      materials.flangeSteel,
    );
    pistonRod.rotation.x = Math.PI / 2;
    pistonRod.position.set(pd.x, 0.79, recCenterZ - 0.05);
    pg.add(pistonRod);

    const fluidEnd = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.72, 0.92),
      isGreyPumpB ? pumpGreyMat : materials.valveBlue,
    );
    fluidEnd.position.set(pd.x, 0.76, recCenterZ + 0.85);
    if (!isSoftwareGl) fluidEnd.castShadow = true;
    pg.add(fluidEnd);

    const pPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 0.23),
      new THREE.MeshBasicMaterial({
        map: createNameplateTexture(
          pd.id.toUpperCase().replace('_', ' '),
          pd.active ? 'GAS DRIVE' : 'STANDBY',
          '#0f172a',
          '#f8fafc',
          maxAniso,
        ),
        side: THREE.DoubleSide,
      }),
    );
    pPlate.position.set(pd.x, 1.19, recCenterZ + 0.95);
    pg.add(pPlate);

    tagInteractiveObject(pg, pd.id);
    const shortId = pd.id.replace('pump_', '') as 'a' | 'b' | 'c';
    pg.userData.pumpPistonRef = {
      id: shortId,
      pistonRod,
      baseX: pd.x,
      baseZ: recCenterZ - 0.05,
      axis: 'z',
    } as PumpPistonRef;
    g.add(pg);

    const sucPos = new THREE.Vector3(pd.x - 0.22, 0.32, recCenterZ + 1.26);
    const disPos = new THREE.Vector3(pd.x + 0.24, 0.32, recCenterZ + 1.26);
    const gasInPos = new THREE.Vector3(pd.x, 1.05, recCenterZ - 1.22);
    const gasExPos = new THREE.Vector3(pd.x, 1.05, recCenterZ - 0.82);

    graph.registerNozzle({
      id: `${pd.id}_oil_in`,
      ownerId: pd.id,
      label: `${pd.label} Suction`,
      worldPos: sucPos,
      direction: new THREE.Vector3(0, 0, 1),
      radius: 0.08,
    });
    graph.registerNozzle({
      id: `${pd.id}_oil_out`,
      ownerId: pd.id,
      label: `${pd.label} Discharge`,
      worldPos: disPos,
      direction: new THREE.Vector3(0, 0, 1),
      radius: 0.08,
    });
    graph.registerNozzle({
      id: `${pd.id}_gas_in`,
      ownerId: pd.id,
      label: `${pd.label} Gas Drive Inlet`,
      worldPos: gasInPos,
      direction: new THREE.Vector3(0, 1, 0),
      radius: 0.055,
    });
    graph.registerNozzle({
      id: `${pd.id}_gas_out`,
      ownerId: pd.id,
      label: `${pd.label} Gas Exhaust`,
      worldPos: gasExPos,
      direction: new THREE.Vector3(0, 1, 0),
      radius: 0.055,
    });

    const sucVal = createGateValve(
      `${pd.id}_suction_valve`,
      `${pd.label} Suction Gate Valve`,
      new THREE.Vector3(pd.x - 0.22, 0.32, 4.95),
      new THREE.Vector3(0, 0, -1),
      0.08,
      materials,
      graph,
      isSoftwareGl,
      'red',
    );
    g.add(sucVal);

    graph.addPipe({
      id: `pipe_${pd.id}_suc_a`,
      label: `${pd.label} Suction Header to Valve`,
      fromNozzleId: 'pumps_oil_suction_hdr_to_pumps',
      toNozzleId: `${pd.id}_suction_valve_in`,
      radius: 0.08,
      fluidType: 'oil',
      waypoints: [new THREE.Vector3(pd.x - 0.22, 0.32, sucHeaderZ)],
    });
    graph.addPipe({
      id: `pipe_${pd.id}_suc_b`,
      label: `${pd.label} Valve to Pump`,
      fromNozzleId: `${pd.id}_suction_valve_out`,
      toNozzleId: `${pd.id}_oil_in`,
      radius: 0.08,
      fluidType: 'oil',
    });
    graph.addPipe({
      id: `pipe_${pd.id}_dis`,
      label: `${pd.label} Discharge to Header`,
      fromNozzleId: `${pd.id}_oil_out`,
      toNozzleId: 'pumps_oil_discharge_hdr_from_pumps',
      radius: 0.08,
      fluidType: 'oil',
      waypoints: [
        new THREE.Vector3(pd.x + 0.24, 0.32, 5.15),
        new THREE.Vector3(pd.x + 0.24, 0.7, 5.15),
        new THREE.Vector3(pd.x + 0.24, 0.7, disHeaderZ),
        new THREE.Vector3(pd.x + 0.24, 0.32, disHeaderZ),
      ],
    });
    graph.addPipe({
      id: `pipe_${pd.id}_gas_in`,
      label: `${pd.label} Gas Supply`,
      fromNozzleId: 'pumps_gas_supply_hdr_to_pumps',
      toNozzleId: `${pd.id}_gas_in`,
      radius: 0.055,
      fluidType: 'gas',
      waypoints: [
        new THREE.Vector3(pd.x, 0.72, gasHeaderZ),
        new THREE.Vector3(pd.x, 0.72, gasInPos.z),
      ],
    });
    graph.addPipe({
      id: `pipe_${pd.id}_gas_out`,
      label: `${pd.label} Gas Exhaust to Low Flare`,
      fromNozzleId: `${pd.id}_gas_out`,
      toNozzleId: 'pumps_gas_exhaust_hdr_from_pumps',
      radius: 0.055,
      fluidType: 'flare',
      waypoints: [
        new THREE.Vector3(pd.x, 2.45, gasExPos.z),
        new THREE.Vector3(pd.x, 2.45, gasExHeaderZ),
      ],
    });
  }

  // === ROHER ELECTRIC PUMP (380V) FLUSH RIGHT OF RECIPROCATING PUMPS (SAME Z-AXIS ORIENTATION) ===
  const roherX = 35.2;
  const roherZ = recCenterZ;
  const roherShedW = 2.15;
  const roherShedD = 4.6;
  const roherRoofH = 3.3;

  const rSlab = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.18, 4.8),
    materials.concrete,
  );
  rSlab.position.set(roherX, 0.09, roherZ);
  rSlab.receiveShadow = true;
  g.add(rSlab);

  for (const cx of [-roherShedW * 0.44, roherShedW * 0.44]) {
    for (const cz of [-roherShedD * 0.44, roherShedD * 0.44]) {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, roherRoofH, 0.14),
        materials.steelStruct,
      );
      col.position.set(roherX + cx, roherRoofH * 0.5, roherZ + cz);
      if (!isSoftwareGl) col.castShadow = true;
      g.add(col);
    }
  }
  const rRoof = new THREE.Mesh(
    new THREE.BoxGeometry(roherShedW + 0.35, 0.12, roherShedD + 0.45),
    materials.steelDark,
  );
  rRoof.position.set(roherX, roherRoofH + 0.06, roherZ);
  rRoof.rotation.z = -0.04;
  if (!isSoftwareGl) rRoof.castShadow = true;
  g.add(rRoof);

  // Skid & pump (gray & visibly smaller than reciprocating pumps), nozzle stubs stay flush at roherZ + 1.26
  const roherGroup = new THREE.Group();
  roherGroup.name = 'roher_pump';
  const rSkid = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.14, 2.35),
    materials.steelDark,
  );
  rSkid.position.set(roherX, 0.25, roherZ + 0.08);
  roherGroup.add(rSkid);

  const rMotor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.23, 0.66, 14),
    pumpGreyMat,
  );
  rMotor.rotation.x = Math.PI / 2;
  rMotor.position.set(roherX, 0.54, roherZ - 0.55);
  if (!isSoftwareGl) rMotor.castShadow = true;
  roherGroup.add(rMotor);

  const rRotor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.34, 10),
    materials.brass,
  );
  rRotor.rotation.x = Math.PI / 2;
  rRotor.position.set(roherX, 0.54, roherZ - 0.03);
  rRotor.userData.roherRotor = true;
  roherGroup.add(rRotor);

  const rHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.26, 0.38, 14),
    pumpGreyMat,
  );
  rHead.rotation.x = Math.PI / 2;
  rHead.position.set(roherX, 0.54, roherZ + 0.48);
  if (!isSoftwareGl) rHead.castShadow = true;
  roherGroup.add(rHead);

  // Flush steel suction & discharge adapter stubs from compact head to nozzle positions
  for (const stubX of [roherX - 0.22, roherX + 0.24]) {
    const hStub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.62, 10),
      pumpGreyMat,
    );
    hStub.rotation.x = Math.PI / 2;
    hStub.position.set(stubX, 0.32, roherZ + 0.96);
    roherGroup.add(hStub);

    const vStub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.22, 10),
      pumpGreyMat,
    );
    vStub.position.set(stubX, 0.43, roherZ + 0.65);
    roherGroup.add(vStub);
  }

  const rPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.2),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('ROHER PUMP', 'ELECTRIC · 380V', '#1e293b', '#e2e8f0', maxAniso),
      side: THREE.DoubleSide,
    }),
  );
  rPlate.position.set(roherX, 0.9, roherZ + 0.62);
  roherGroup.add(rPlate);
  tagInteractiveObject(roherGroup, 'roher_pump');
  g.add(roherGroup);

  graph.registerNozzle({
    id: 'roher_pump_in',
    ownerId: 'roher_pump',
    label: 'Roher Pump Suction',
    worldPos: new THREE.Vector3(roherX - 0.22, 0.32, roherZ + 1.26),
    direction: new THREE.Vector3(0, 0, 1),
    radius: 0.08,
  });
  graph.registerNozzle({
    id: 'roher_pump_out',
    ownerId: 'roher_pump',
    label: 'Roher Pump Discharge',
    worldPos: new THREE.Vector3(roherX + 0.24, 0.32, roherZ + 1.26),
    direction: new THREE.Vector3(0, 0, 1),
    radius: 0.08,
  });

  const roherValve = createGateValve(
    'roher_suction_valve',
    'Roher Pump Isolation Valve (Closed)',
    new THREE.Vector3(roherX - 0.22, 0.32, 4.95),
    new THREE.Vector3(0, 0, -1),
    0.08,
    materials,
    graph,
    isSoftwareGl,
    'red',
  );
  g.add(roherValve);

  graph.addPipe({
    id: 'pipe_roher_suc_a',
    label: 'Suction Header to Roher Recycle Tee',
    fromNozzleId: 'pumps_oil_suction_hdr_to_pumps',
    toNozzleId: 'roher_recycle_suction_tee_from_s3',
    radius: 0.08,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_roher_suc_tee_to_val',
    label: 'Roher Recycle Tee to Roher Suction Valve',
    fromNozzleId: 'roher_recycle_suction_tee_to_roher',
    toNozzleId: 'roher_suction_valve_in',
    radius: 0.08,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_roher_suc_b',
    label: 'Roher Valve to Roher Pump',
    fromNozzleId: 'roher_suction_valve_out',
    toNozzleId: 'roher_pump_in',
    radius: 0.08,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_roher_dis',
    label: 'Roher 4" Discharge to Dual Control Manifold',
    fromNozzleId: 'roher_pump_out',
    toNozzleId: 'roher_dis_split_tee_from_pump',
    radius: 0.068,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(roherX + 0.24, 0.32, 5.05),
      new THREE.Vector3(roherX + 0.24, 0.78, 5.05),
      new THREE.Vector3(roherX + 0.24, 0.78, 7.6),
      new THREE.Vector3(roherX + 0.24, 0.32, 7.6),
      new THREE.Vector3(roherX + 0.24, 0.32, 9.2),
    ],
  });

  // === RUHR 4" DUAL-BRANCH PRODUCTION & RECYCLE MANIFOLD ===
  const ruhrManifoldPad = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.16, 6.2),
    materials.concrete,
  );
  ruhrManifoldPad.position.set(38.9, 0.08, 10.7);
  ruhrManifoldPad.receiveShadow = true;
  g.add(ruhrManifoldPad);

  createTeeNode(
    'roher_dis_split_tee',
    'Roher 4" Discharge Split (Production & Recycle)',
    new THREE.Vector3(roherX + 0.24, 0.32, 9.2),
    0.068,
    materials.pipeOil,
    graph,
    g,
    ['from_pump', 'to_prod', 'to_recycle'],
  );

  // Branch A: 4" Production Line -> Pneumatic Control Valve + Manual Bypass -> Main Export/Metering Header
  const roherProdTrain = buildValveTrainWithBypass(
    'roher_prod_train',
    'Roher 4" Production Line',
    new THREE.Vector3(39.0, 0.32, 9.2),
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 0, -1.05),
    0.068,
    'oil',
    'ATO',
    materials,
    graph,
    g,
    isSoftwareGl,
    maxAniso,
    'roher_pneumatic_valve',
  );

  // Branch B: 4" Recycle Line (parallel) -> Pneumatic Control Valve + Manual Bypass -> Suction BEFORE Roher Pump
  const roherRecycleTrain = buildValveTrainWithBypass(
    'roher_recycle_train',
    'Roher 4" Recycle Line',
    new THREE.Vector3(39.0, 0.32, 12.2),
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 0, 1.05),
    0.068,
    'oil',
    'ATC',
    materials,
    graph,
    g,
    isSoftwareGl,
    maxAniso,
    'roher_recycle_cv',
  );

  graph.addPipe({
    id: 'pipe_roher_split_to_prod',
    label: 'Roher 4" Split to Production Control Train',
    fromNozzleId: 'roher_dis_split_tee_to_prod',
    toNozzleId: roherProdTrain.entryNozzleId,
    radius: 0.068,
    fluidType: 'oil',
  });

  graph.addPipe({
    id: 'pipe_roher_split_to_recycle',
    label: 'Roher 4" Split to Recycle Control Train',
    fromNozzleId: 'roher_dis_split_tee_to_recycle',
    toNozzleId: roherRecycleTrain.entryNozzleId,
    radius: 0.068,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(roherX + 0.24, 0.32, 12.2),
    ],
  });

  // Recycle return tee on 8" S3 suction header strictly BEFORE Roher pump suction valve (34.98)
  createTeeNode(
    'roher_recycle_suction_tee',
    'Roher Recycle Return Tie-In (Before Pump Suction)',
    new THREE.Vector3(34.35, 0.32, sucHeaderZ),
    0.095,
    materials.pipeOil,
    graph,
    g,
    ['from_s3', 'from_recycle', 'to_roher'],
  );

  graph.addPipe({
    id: 'pipe_roher_recycle_return',
    label: 'Roher 4" Recycle Return -> Suction Before Pump',
    fromNozzleId: roherRecycleTrain.exitNozzleId,
    toNozzleId: 'roher_recycle_suction_tee_from_recycle',
    radius: 0.068,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(41.2, 0.32, 12.2),
      new THREE.Vector3(41.2, 0.32, 14.2),
      new THREE.Vector3(34.35, 0.32, 14.2),
      new THREE.Vector3(34.35, 0.32, 7.6),
      new THREE.Vector3(34.35, 0.78, 7.6),
      new THREE.Vector3(34.35, 0.78, sucHeaderZ + 0.45),
      new THREE.Vector3(34.35, 0.32, sucHeaderZ + 0.45),
    ],
  });

  // === DIRECT 8" S3 SUCTION LINE -> FLOW TANKS (مباشر إلى الخزانات) ===
  const s3DirectTanksValve = createGateValve(
    's3_direct_to_tanks_valve',
    'صمام الخط المباشر من العازلة S3 إلى الخزانات (8 إنج)',
    new THREE.Vector3(39.4, 0.32, sucHeaderZ),
    new THREE.Vector3(1, 0, 0),
    0.115,
    materials,
    graph,
    isSoftwareGl,
    'blue',
  );
  g.add(s3DirectTanksValve);

  graph.addPipe({
    id: 'pipe_s3_hdr_to_direct_tanks_val',
    label: 'S3 8" Suction Header -> Direct to Tanks Valve',
    fromNozzleId: 'pumps_oil_suction_hdr_to_pumps',
    toNozzleId: 's3_direct_to_tanks_valve_in',
    radius: 0.115,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(36.0, 0.32, sucHeaderZ),
    ],
  });
  graph.addPipe({
    id: 'pipe_s3_direct_to_tanks',
    label: '8" Direct Line: Separator S3 -> Flow Tanks (مباشر إلى الخزانات)',
    fromNozzleId: 's3_direct_to_tanks_valve_out',
    toNozzleId: tankInletNozzleId,
    radius: 0.115,
    fluidType: 'oil',
    waypoints: [
      // Clean pipe bridge UP over the north-south metering branch at X = 42.2 (zero crossing!)
      new THREE.Vector3(41.2, 0.32, sucHeaderZ),
      new THREE.Vector3(41.2, 0.88, sucHeaderZ),
      new THREE.Vector3(43.2, 0.88, sucHeaderZ),
      new THREE.Vector3(43.2, 0.32, sucHeaderZ),
      new THREE.Vector3(48.0, 0.32, sucHeaderZ),
      // Deeper underground trench (Y = -0.68) so it passes cleanly under pumps_to_flow_tanks (Y = -0.35)
      new THREE.Vector3(48.0, -0.68, sucHeaderZ),
      new THREE.Vector3(48.0, -0.68, 175.8),
      new THREE.Vector3(90.0, -0.68, 175.8),
      new THREE.Vector3(90.0, -0.68, 179.5),
      new THREE.Vector3(90.0, 0.42, 179.5),
    ],
  });

  // Scrubber Gas Outlet to Pumps Valve Train on ground sleepers beside Scrubber
  const pumpsGasTrain = buildValveTrainWithBypass(
    'pumps_gas_train',
    'Scrubber Gas to Pumps Train',
    new THREE.Vector3(26.2, 0.34, 2.8),
    new THREE.Vector3(0, 0, -1),
    new THREE.Vector3(-0.9, 0, 0),
    0.075,
    'gas',
    'ATO',
    materials,
    graph,
    g,
    isSoftwareGl,
    maxAniso,
    'pumps_gas_cv',
  );
  graph.addPipe({
    id: 'pipe_pumps_gas_cv_to_hdr',
    label: 'Pumps Gas Train to Header',
    fromNozzleId: pumpsGasTrain.exitNozzleId,
    toNozzleId: 'pumps_gas_supply_hdr_from_cv',
    radius: 0.075,
    fluidType: 'gas',
    waypoints: [
      new THREE.Vector3(26.2, 0.34, gasHeaderZ),
      new THREE.Vector3(26.2, 0.72, gasHeaderZ),
    ],
  });

  // === DUAL 8" DISCHARGE ROUTING FROM PUMPS (Reciprocating + Ruhr Production Branch) ===
  const exportValve = createGateValve(
    'export_line_valve',
    'Main Reciprocating Discharge Isolation Valve',
    new THREE.Vector3(36.6, 0.32, disHeaderZ),
    new THREE.Vector3(1, 0, 0),
    0.115,
    materials,
    graph,
    isSoftwareGl,
    'blue',
  );
  g.add(exportValve);

  createTeeNode(
    'roher_prod_merge_tee',
    'Roher 4" Production Merge into Main 8" Discharge',
    new THREE.Vector3(41.0, 0.32, disHeaderZ),
    0.115,
    materials.pipeOil,
    graph,
    g,
    ['from_recip', 'from_roher', 'to_split'],
  );

  createTeeNode(
    'pumps_dual_split_tee',
    'Pumps 8" Dual Discharge Tee (Metering / Flow Tanks)',
    new THREE.Vector3(42.2, 0.32, disHeaderZ),
    0.115,
    materials.pipeOil,
    graph,
    g,
    ['from_pumps', 'to_meter', 'to_tanks'],
  );

  const toMeterValve = createGateValve(
    'pumps_to_meter_valve',
    'مسار المضخات المباشر إلى منظومة العدادات',
    new THREE.Vector3(42.2, 0.32, 4.2),
    new THREE.Vector3(0, 0, -1),
    0.115,
    materials,
    graph,
    isSoftwareGl,
    'blue',
  );
  g.add(toMeterValve);

  const toTanksValve = createGateValve(
    'pumps_to_tanks_valve',
    'مسار تحويل النفط من المضخات إلى الخزانات (8 إنج)',
    new THREE.Vector3(43.9, 0.32, disHeaderZ),
    new THREE.Vector3(1, 0, 0),
    0.115,
    materials,
    graph,
    isSoftwareGl,
    'yellow',
  );
  g.add(toTanksValve);

  graph.addPipe({
    id: 'pipe_pumps_hdr_to_export_val',
    label: 'Pumps 8" Discharge Header to Main Isolation Valve',
    fromNozzleId: 'pumps_oil_discharge_hdr_to_export',
    toNozzleId: 'export_line_valve_in',
    radius: 0.115,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_export_val_to_roher_merge',
    label: 'Main Valve to Roher Production Merge Tee',
    fromNozzleId: 'export_line_valve_out',
    toNozzleId: 'roher_prod_merge_tee_from_recip',
    radius: 0.115,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_roher_prod_to_main_dis',
    label: 'Roher 4" Production Branch -> Main 8" Discharge Header',
    fromNozzleId: roherProdTrain.exitNozzleId,
    toNozzleId: 'roher_prod_merge_tee_from_roher',
    radius: 0.068,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(41.0, 0.32, 9.2),
    ],
  });
  graph.addPipe({
    id: 'pipe_export_val_to_dual_tee',
    label: 'Discharge Merge to Dual 8" Split Tee',
    fromNozzleId: 'roher_prod_merge_tee_to_split',
    toNozzleId: 'pumps_dual_split_tee_from_pumps',
    radius: 0.115,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_dual_tee_to_meter_val',
    label: 'Dual Split to Direct Metering Valve',
    fromNozzleId: 'pumps_dual_split_tee_to_meter',
    toNozzleId: 'pumps_to_meter_valve_in',
    radius: 0.115,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_dual_tee_to_tanks_val',
    label: 'Dual Split to Flow Tanks Valve (8")',
    fromNozzleId: 'pumps_dual_split_tee_to_tanks',
    toNozzleId: 'pumps_to_tanks_valve_in',
    radius: 0.115,
    fluidType: 'oil',
  });

  tags.push({
    id: 'roher_pneumatic_valve',
    nameAr: 'صمام خط إنتاج الروهر الهوائي (4 إنج)',
    nameEn: 'Roher 4" Production Control Valve',
    category: 'valve',
    focusTarget: new THREE.Vector3(39.0, 1.0, 9.2),
    focusDistance: 5.5,
  });
  tags.push({
    id: 'roher_recycle_cv',
    nameAr: 'صمام خط الريسايكل للروهر الهوائي (4 إنج)',
    nameEn: 'Roher 4" Recycle Control Valve',
    category: 'valve',
    focusTarget: new THREE.Vector3(39.0, 1.0, 12.2),
    focusDistance: 5.5,
  });
  tags.push({
    id: 's3_direct_to_tanks_valve',
    nameAr: 'صمام الخط المباشر من S3 إلى الخزانات (8 إنج)',
    nameEn: 'S3 Direct 8" to Flow Tanks Valve',
    category: 'valve',
    focusTarget: new THREE.Vector3(39.4, 0.8, sucHeaderZ),
    focusDistance: 5.5,
  });

  // Path 1: Reciprocating Pumps -> North Metering Station (منظومة العدادات at X=6, Z=-48)
  const meterX = 6.0;
  const meterZ = -48.0;
  const exportMeter = createPDMeter(
    'export_metering_pd',
    'Export Metering System (PD Meter)',
    new THREE.Vector3(meterX, 0.34, meterZ),
    new THREE.Vector3(0, 0, -1),
    0.11,
    184920,
    64.0,
    materials,
    graph,
    isSoftwareGl,
    maxAniso,
  );
  g.add(exportMeter);

  const exportMonument = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.72, 0.65),
    materials.concreteDark,
  );
  exportMonument.position.set(meterX, 0.36, meterZ - 3.0);
  g.add(exportMonument);
  const expFlange = createFlangeMesh(0.11, new THREE.Vector3(0, 0, -1), materials);
  expFlange.position.set(meterX, 0.34, meterZ - 3.0);
  g.add(expFlange);

  graph.registerNozzle({
    id: 'export_pipeline_tiein',
    ownerId: 'export',
    label: 'Direct Export Pipeline Tie-In',
    worldPos: new THREE.Vector3(meterX, 0.34, meterZ - 3.0),
    direction: new THREE.Vector3(0, 0, 1),
    radius: 0.11,
  });

  // Shared Export Merge Tee — relocated right at the pumps distribution hub (per sketch)
  // Combines 8" Pumps Discharge (Recip + Ruhr) with 8" Return Line FROM Tank Pumps (من مضخات الخزانات)
  const teeX = 42.2;
  const teeZ = 1.6;
  const mergeTeeGroup = new THREE.Group();
  mergeTeeGroup.name = 'export_metering_merge_tee';
  const teeBodyX = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, 0.84, 14),
    materials.pipeOil ?? materials.steelDark,
  );
  teeBodyX.rotation.z = Math.PI / 2;
  teeBodyX.position.set(teeX + 0.1, 0.32, teeZ);
  mergeTeeGroup.add(teeBodyX);
  const teeBodyZ = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, 0.84, 14),
    materials.pipeOil ?? materials.steelDark,
  );
  teeBodyZ.rotation.x = Math.PI / 2;
  teeBodyZ.position.set(teeX, 0.32, teeZ);
  mergeTeeGroup.add(teeBodyZ);
  const teeFlangeEast = createFlangeMesh(0.12, new THREE.Vector3(1, 0, 0), materials);
  teeFlangeEast.position.set(teeX + 0.44, 0.32, teeZ);
  mergeTeeGroup.add(teeFlangeEast);
  const teeFlangeSouth = createFlangeMesh(0.12, new THREE.Vector3(0, 0, 1), materials);
  teeFlangeSouth.position.set(teeX, 0.32, teeZ + 0.42);
  mergeTeeGroup.add(teeFlangeSouth);
  const teeFlangeNorth = createFlangeMesh(0.12, new THREE.Vector3(0, 0, -1), materials);
  teeFlangeNorth.position.set(teeX, 0.32, teeZ - 0.42);
  mergeTeeGroup.add(teeFlangeNorth);
  tagInteractiveObject(mergeTeeGroup, 'export_metering_merge_tee');
  g.add(mergeTeeGroup);

  tags.push({
    id: 'export_metering_merge_tee',
    nameAr: 'نقطة دمج خطوط التصدير (مشترك · 8 إنج)',
    nameEn: 'Shared Export Merge Tee (8")',
    category: 'manifold',
    focusTarget: new THREE.Vector3(teeX, 0.7, teeZ),
    focusDistance: 7.5,
  });

  graph.registerNozzle({
    id: 'export_metering_merge_tee_from_recip',
    ownerId: 'export_metering_merge_tee',
    label: 'Merge Tee Inlet (Pumps Discharge 8")',
    worldPos: new THREE.Vector3(teeX, 0.32, teeZ + 0.42),
    direction: new THREE.Vector3(0, 0, 1),
    radius: 0.115,
  });
  graph.registerNozzle({
    id: 'export_metering_merge_tee_from_tanks',
    ownerId: 'export_metering_merge_tee',
    label: 'Merge Tee Inlet (From Tank Pumps 8")',
    worldPos: new THREE.Vector3(teeX + 0.44, 0.32, teeZ),
    direction: new THREE.Vector3(1, 0, 0),
    radius: 0.115,
  });
  graph.registerNozzle({
    id: 'export_metering_merge_tee_to_meter',
    ownerId: 'export_metering_merge_tee',
    label: 'Merge Tee Outlet to Metering Station (8")',
    worldPos: new THREE.Vector3(teeX, 0.32, teeZ - 0.42),
    direction: new THREE.Vector3(0, 0, -1),
    radius: 0.115,
  });

  graph.addPipe({
    id: 'pipe_pumps_to_export_meter',
    label: 'Path 1: Pumps 8" Discharge -> Shared Export Tee',
    fromNozzleId: 'pumps_to_meter_valve_out',
    toNozzleId: 'export_metering_merge_tee_from_recip',
    radius: 0.115,
    fluidType: 'oil',
  });
  // Return 8" line FROM Tank Pumps (من مضخات الخزانات) meeting right at the pump distribution hub
  graph.addPipe({
    id: 'pipe_tanks_export_to_metering',
    label: '8" Return From Tank Pumps -> Pump Hub Merge Tee',
    fromNozzleId: 'buzrgan_fao_tiein',
    toNozzleId: 'export_metering_merge_tee_from_tanks',
    radius: 0.115,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(64.5, -0.35, 189.0),
      new THREE.Vector3(50.5, -0.35, 189.0),
      new THREE.Vector3(50.5, -0.35, teeZ),
      new THREE.Vector3(45.5, -0.35, teeZ),
      new THREE.Vector3(45.5, 0.32, teeZ),
    ],
  });
  graph.addPipe({
    id: 'pipe_merge_tee_to_meter',
    label: 'Combined 8" Line -> Metering Station Feed',
    fromNozzleId: 'export_metering_merge_tee_to_meter',
    toNozzleId: meterFeedInletNozzleId,
    radius: 0.115,
    fluidType: 'oil',
    waypoints: [
      // Drop underground before Z = -17.0 so it passes cleanly under the S3 gas line!
      new THREE.Vector3(teeX, 0.32, -14.5),
      new THREE.Vector3(teeX, -0.35, -14.5),
      new THREE.Vector3(teeX, -0.35, -39.5),
      new THREE.Vector3(meterX, -0.35, -39.5),
      new THREE.Vector3(meterX, 0.34, -39.5),
    ],
  });
  graph.addPipe({
    id: 'pipe_metering_feed_to_pd',
    label: 'Metering Station Feed to PD Meter',
    fromNozzleId: meterFeedInletNozzleId,
    toNozzleId: 'export_metering_pd_in',
    radius: 0.11,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_export_meter_to_tiein',
    label: 'Metering System to Direct Export Pipeline',
    fromNozzleId: 'export_metering_pd_out',
    toNozzleId: 'export_pipeline_tiein',
    radius: 0.11,
    fluidType: 'oil',
  });

  // Path 2: 8" Pumped Discharge -> Flow Tanks (إلى الخزانات)
  graph.addPipe({
    id: 'pipe_pumps_to_flow_tanks',
    label: 'Path 2: 8" Pumps Discharge to Flow Tanks (إلى الخزانات)',
    fromNozzleId: 'pumps_to_tanks_valve_out',
    toNozzleId: tankInletNozzleId,
    radius: 0.115,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(46.2, 0.32, disHeaderZ),
      new THREE.Vector3(46.2, -0.35, disHeaderZ),
      new THREE.Vector3(46.2, -0.35, 174.0),
      new THREE.Vector3(90.0, -0.35, 174.0),
      new THREE.Vector3(90.0, 0.42, 179.5),
    ],
  });

  tags.push({
    id: 'pumps_shed',
    nameAr: 'منطقة المضخات الترددية (بجانب السكربر)',
    nameEn: 'Reciprocating Pumps Area',
    category: 'pump',
    focusTarget: new THREE.Vector3(recCenterX, 1.0, recCenterZ),
    focusDistance: 12,
  });
  tags.push({
    id: 'roher_pump',
    nameAr: 'مضخة الروهر الكهربائية',
    nameEn: 'Electric Roher Pump',
    category: 'pump',
    focusTarget: new THREE.Vector3(roherX, 0.9, roherZ),
    focusDistance: 6.0,
  });
  tags.push({
    id: 'export_metering_pd',
    nameAr: 'منظومة العدادات (Metering Station)',
    nameEn: 'North Metering Station',
    category: 'meter',
    focusTarget: new THREE.Vector3(meterX, 1.2, meterZ),
    focusDistance: 13,
  });

  return { pumpGasSupplyEntryNozzleId: pumpsGasTrain.entryNozzleId };
}

/**
 * Far Left Area:
 * - Electrical Building at (-45, 0, -2)
 * - Vertical Air Tank to the LEFT (-X) of Electrical Building at (-53.5, 0, -2)
 * - Roofed Shed in FRONT (+Z) at (-49, 0, 12.5) containing:
 *   Compressors A, B, Diesel AND Generators A, B.
 */
function buildElectricalAndCompressorsArea(
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  tags: EquipmentTag[],
  parent: THREE.Group,
  isSoftwareGl: boolean,
  maxAniso: number,
): {
  instAirHeaderOutId: string;
  elecExteriorShell: THREE.Group;
  elecRoom: SwitchgearRoomHandles;
} {
  const g = new THREE.Group();
  g.name = 'ElectricalAndCompressorsArea';
  parent.add(g);

  // 1. ELECTRICAL BUILDING EXTERIOR MOVED +50m SOUTH TOWARD FIRE BUILDING (-48.5, 0, 29.5)
  // Interior Switchgear + Ruhr Room remains strictly untouched at (-45, 0, -2)
  const extX = -48.5;
  const extZ = 29.5;
  const elecX = -45;
  const elecZ = -2;
  const bldgGroup = new THREE.Group();
  bldgGroup.name = 'elec_building';

  const bPad = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 0.2, 7.2),
    materials.concreteDark,
  );
  bPad.position.set(extX, 0.1, extZ);
  bPad.receiveShadow = true;
  bldgGroup.add(bPad);

  const elecExteriorShell = new THREE.Group();
  elecExteriorShell.name = 'elec_exterior_shell';
  bldgGroup.add(elecExteriorShell);

  const bBody = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 3.6, 6.0),
    materials.buildingWall,
  );
  bBody.position.set(extX, 2.0, extZ);
  if (!isSoftwareGl) bBody.castShadow = true;
  bBody.receiveShadow = true;
  elecExteriorShell.add(bBody);

  const bRoof = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.24, 6.4),
    materials.steelDark,
  );
  bRoof.position.set(extX, 3.92, extZ);
  elecExteriorShell.add(bRoof);

  // Industrial double switchgear doors facing front (+Z)
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 2.4, 0.1),
    materials.steelStruct,
  );
  door.position.set(extX - 1.5, 1.4, extZ + 3.01);
  elecExteriorShell.add(door);

  // Small personnel door on EAST (+X) wall facing the second road (Central Spine N-S road at X = -40)
  const smallDoorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 2.22, 1.16),
    materials.steelDark,
  );
  smallDoorFrame.position.set(extX + 3.61, 1.31, extZ);
  elecExteriorShell.add(smallDoorFrame);
  const smallDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 2.08, 0.96),
    materials.steelStruct,
  );
  smallDoor.position.set(extX + 3.64, 1.24, extZ);
  elecExteriorShell.add(smallDoor);
  const smallDoorHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8),
    materials.safetyYellow,
  );
  smallDoorHandle.rotation.x = Math.PI / 2;
  smallDoorHandle.position.set(extX + 3.7, 1.18, extZ - 0.34);
  elecExteriorShell.add(smallDoorHandle);
  const smallDoorStep = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.16, 1.4),
    materials.concrete,
  );
  smallDoorStep.position.set(extX + 3.92, 0.08, extZ);
  smallDoorStep.receiveShadow = true;
  elecExteriorShell.add(smallDoorStep);

  // Glowing night windows on front & east facade
  for (const wx of [extX + 0.6, extX + 2.1]) {
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.9),
      materials.buildingWindow,
    );
    win.position.set(wx, 2.35, extZ + 3.02);
    elecExteriorShell.add(win);
  }
  for (const wz of [extZ - 1.2, extZ + 1.2]) {
    const winE = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.9),
      materials.buildingWindow,
    );
    winE.rotation.y = Math.PI / 2;
    winE.position.set(extX + 3.62, 2.35, wz);
    elecExteriorShell.add(winE);
  }

  // AC Chillers & Main MCC Step-down Transformer outside East wall
  for (const acZ of [extZ - 1.5, extZ + 1.5]) {
    const acUnit = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.1, 0.95),
      materials.controllerGrey,
    );
    acUnit.position.set(extX + 3.92, 1.25, acZ);
    elecExteriorShell.add(acUnit);
  }
  const xfmr = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.6, 1.4),
    materials.steelDark,
  );
  xfmr.position.set(extX - 2.4, 1.0, extZ + 3.9);
  elecExteriorShell.add(xfmr);

  const elecPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 0.7),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('بناية الكهرباء', 'MCC & SWITCHGEAR · 380V', '#0f172a', '#fde047', maxAniso),
      side: THREE.DoubleSide,
    }),
  );
  elecPlate.position.set(extX + 0.6, 3.35, extZ + 3.04);
  elecExteriorShell.add(elecPlate);

  tagInteractiveObject(bldgGroup, 'elec_building');
  g.add(bldgGroup);

  // Indoor Switchgear + RO Panel Room (strictly hidden when outdoors, untouched at -45, -2)
  const elecRoom = buildElectricalRoomInterior(elecX, elecZ, maxAniso);
  g.add(elecRoom.interiorGroup);

  tags.push({
    id: 'elec_building',
    nameAr: 'بناية الكهرباء ولوحات السيطرة',
    nameEn: 'Electrical Switchgear Building',
    category: 'electrical',
    focusTarget: new THREE.Vector3(extX, 2.0, extZ),
    focusDistance: 12,
  });

  // 2. VERTICAL AIR TANK TO THE LEFT (-X) OF ELECTRICAL BUILDING (shifted +50m toward fire_bldg)
  const airTankPos = new THREE.Vector3(-56.5, 0, 29.5);
  const { group: airTankGroup } = createVerticalVessel(
    'air_tank',
    'خزان الهواء (5–7 bar)',
    'AIR TANK',
    '5–7 BAR · VERTICAL RECEIVER',
    airTankPos,
    0.95,
    2.4,
    0.7,
    false,
    materials,
    graph,
    tags,
    isSoftwareGl,
    maxAniso,
  );
  g.add(airTankGroup);

  // 3. سقيفة الضاغطات والمولدات rotated 90° facing +X and shifted +50m toward بناية الإطفاء
  const shedX = -53.5;
  const shedZ = 48.5;
  const shedW = 5.2;
  const shedD = 14.0;
  const roofH = 4.0;

  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(shedW, 0.16, shedD),
    materials.concrete,
  );
  pad.position.set(shedX, 0.08, shedZ);
  pad.receiveShadow = true;
  g.add(pad);

  for (const cx of [-shedW * 0.44, shedW * 0.44]) {
    for (const cz of [-shedD * 0.46, -shedD * 0.15, shedD * 0.15, shedD * 0.46]) {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, roofH, 0.18),
        materials.steelStruct,
      );
      col.position.set(shedX + cx, roofH * 0.5, shedZ + cz);
      if (!isSoftwareGl) col.castShadow = true;
      g.add(col);
    }
  }
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(shedW + 0.8, 0.14, shedD + 0.8),
    materials.steelDark,
  );
  roof.position.set(shedX, roofH + 0.07, shedZ);
  roof.rotation.x = 0.02;
  if (!isSoftwareGl) roof.castShadow = true;
  g.add(roof);

  // Overhead industrial LED lighting under the Compressors & Generators shed roof
  const shedGlowGroup = new THREE.Group();
  shedGlowGroup.name = 'comp_shed_night_glow';
  shedGlowGroup.visible = false;

  const shedPadTopY = 0.16;
  const shedLightZs = [-4.8, -1.6, 1.6, 4.8];
  const shedBeamTopY = roofH - 0.17;
  const shedBeamH = shedBeamTopY - shedPadTopY;
  const shedConeMat = createScatteredLightBeamMaterial({
    colorTop: 0xfff5d6,
    colorBottom: 0xf7d07a,
    opacity: 0.16,
    edgePower: 2.8,
    falloffPower: 2.0,
    groundFadeEnd: 0.42,
  });
  const shedPoolMat = createSoftGroundPoolMaterial(0xffebb5, 0.36);
  const shedHaloMat = createSoftFixtureHaloMaterial(0xfff4d6, 0.52);

  for (const lz of shedLightZs) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 1.5), materials.steelDark);
    housing.position.set(shedX, roofH - 0.08, shedZ + lz);
    g.add(housing);

    const tube = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 1.38), materials.lampBulb);
    tube.position.set(shedX, roofH - 0.14, shedZ + lz);
    g.add(tube);

    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 2.85, shedBeamH, 20, 1, true), shedConeMat);
    cone.position.set(shedX, shedPadTopY + shedBeamH * 0.5, shedZ + lz);
    cone.renderOrder = 6;
    shedGlowGroup.add(cone);

    const floorPool = new THREE.Mesh(new THREE.CircleGeometry(4.8, 24), shedPoolMat);
    floorPool.rotation.x = -Math.PI / 2;
    floorPool.position.set(shedX, shedPadTopY + 0.015, shedZ + lz);
    floorPool.renderOrder = 5;
    shedGlowGroup.add(floorPool);

    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), shedHaloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(shedX, shedBeamTopY - 0.02, shedZ + lz);
    halo.renderOrder = 7;
    shedGlowGroup.add(halo);
  }
  g.add(shedGlowGroup);

  const existingGlowList = (parent.userData.nightGlowMeshes as THREE.Object3D[] | undefined) ?? [];
  existingGlowList.push(shedGlowGroup);
  parent.userData.nightGlowMeshes = existingGlowList;

  const compHdrX = shedX - 2.15;
  const compA_Z = shedZ - 5.1;
  const compB_Z = shedZ - 2.6;
  const dieselZ = shedZ;
  const genA_Z = shedZ + 2.6;
  const genB_Z = shedZ + 5.1;

  createTeeNode(
    'comp_discharge_hdr',
    'Compressors Discharge Header',
    new THREE.Vector3(compHdrX, 0.34, compA_Z),
    0.06,
    materials.pipeAir,
    graph,
    g,
    ['from_comps', 'to_tank'],
  );

  // 3A. Electric Compressors A & B (Yellow Cubes rotated 90° facing +X)
  const elecSpecs = [
    { id: 'comp_a', label: 'Electric Compressor A (Duty)', z: compA_Z, sub: 'ELECTRIC · DUTY' },
    { id: 'comp_b', label: 'Electric Compressor B (Standby)', z: compB_Z, sub: 'ELECTRIC · STANDBY' },
  ];
  for (const cs of elecSpecs) {
    const cg = new THREE.Group();
    cg.position.set(shedX, 0, cs.z);
    cg.rotation.y = Math.PI / 2;

    const skid = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.16, 2.05), materials.steelDark);
    skid.position.set(0, 0.24, 0);
    cg.add(skid);

    const cubeBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.75, 1.75),
      materials.safetyYellow,
    );
    cubeBody.position.set(0, 1.195, 0);
    if (!isSoftwareGl) cubeBody.castShadow = true;
    cg.add(cubeBody);

    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 1.2, 0.04),
      materials.steelDark,
    );
    doorFrame.position.set(0, 1.15, 0.89);
    cg.add(doorFrame);

    const ventCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.32, 0.18, 12),
      materials.steelStruct,
    );
    ventCap.position.set(0, 2.15, 0);
    cg.add(ventCap);

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 0.28),
      new THREE.MeshBasicMaterial({
        map: createNameplateTexture(
          cs.id.toUpperCase().replace('_', ' '),
          cs.sub,
          '#0f172a',
          '#93c5fd',
          maxAniso,
        ),
      }),
    );
    plate.position.set(0, 1.48, 0.92);
    cg.add(plate);
    tagInteractiveObject(cg, cs.id);
    g.add(cg);

    graph.registerNozzle({
      id: `${cs.id}_out`,
      ownerId: cs.id,
      label: `${cs.label} Discharge`,
      worldPos: new THREE.Vector3(shedX - 0.88, 1.05, cs.z),
      direction: new THREE.Vector3(-1, 0, 0),
      radius: 0.055,
    });

    graph.addPipe({
      id: `pipe_${cs.id}_to_tank`,
      label: `${cs.label} to Header`,
      fromNozzleId: `${cs.id}_out`,
      toNozzleId: 'comp_discharge_hdr_from_comps',
      radius: 0.055,
      fluidType: 'air',
      waypoints: [
        new THREE.Vector3(shedX - 0.88, 0.34, cs.z),
        new THREE.Vector3(compHdrX, 0.34, cs.z),
      ],
    });
  }

  // 3B. Diesel Compressor next in row (rotated 90° facing +X)
  const dg = new THREE.Group();
  dg.position.set(shedX, 0, dieselZ);
  dg.rotation.y = Math.PI / 2;

  const axle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 1.65, 10),
    materials.steelDark,
  );
  axle.rotation.x = Math.PI / 2;
  axle.position.set(0, 0.42, 0);
  dg.add(axle);

  for (const wz of [-0.78, 0.78]) {
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.22, 18),
      materials.steelDark,
    );
    tire.rotation.x = Math.PI / 2;
    tire.position.set(0, 0.42, wz);
    if (!isSoftwareGl) tire.castShadow = true;
    dg.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.24, 14),
      materials.safetyYellow,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.42, wz);
    dg.add(rim);
  }

  const towBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.08, 0.14),
    materials.steelStruct,
  );
  towBar.position.set(1.35, 0.36, 0);
  dg.add(towBar);
  const propLeg = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.05, 0.36, 8),
    materials.steelDark,
  );
  propLeg.position.set(1.65, 0.18, 0);
  dg.add(propLeg);

  const dieselCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 1.1, 1.32),
    materials.safetyYellow,
  );
  dieselCanopy.position.set(0, 0.97, 0);
  if (!isSoftwareGl) dieselCanopy.castShadow = true;
  dg.add(dieselCanopy);

  const dGrille = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.65, 0.04),
    materials.steelDark,
  );
  dGrille.position.set(-0.3, 0.95, 0.67);
  dg.add(dGrille);

  const muffler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.45, 10),
    materials.steelDark,
  );
  muffler.position.set(0.45, 1.7, 0);
  dg.add(muffler);
  const exhaustPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.65, 8),
    materials.steelDark,
  );
  exhaustPipe.position.set(0.45, 2.08, 0);
  dg.add(exhaustPipe);

  const dPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 0.25),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('DIESEL COMP', 'PORTABLE · 2-WHEEL', '#78350f', '#fef3c7', maxAniso),
    }),
  );
  dPlate.position.set(0.35, 1.12, 0.68);
  dg.add(dPlate);
  tagInteractiveObject(dg, 'comp_diesel');
  dg.userData.isDieselGroup = true;
  dg.userData.dieselExhaustPos = { x: shedX, y: 2.4, z: dieselZ - 0.45 };
  g.add(dg);

  graph.registerNozzle({
    id: 'comp_diesel_out',
    ownerId: 'comp_diesel',
    label: 'Diesel Compressor Discharge',
    worldPos: new THREE.Vector3(shedX - 0.66, 0.92, dieselZ),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.055,
  });
  graph.addPipe({
    id: 'pipe_comp_diesel_to_tank',
    label: 'Diesel Compressor to Header',
    fromNozzleId: 'comp_diesel_out',
    toNozzleId: 'comp_discharge_hdr_from_comps',
    radius: 0.055,
    fluidType: 'air',
    waypoints: [
      new THREE.Vector3(shedX - 0.66, 0.34, dieselZ),
      new THREE.Vector3(compHdrX, 0.34, dieselZ),
    ],
  });

  // 3C. Generators A & B (Yellow Enclosures rotated 90° facing +X)
  const genSpecs = [
    { id: 'gen_a', label: 'Power Generator A (Duty)', z: genA_Z, sub: '380V · DUTY' },
    { id: 'gen_b', label: 'Power Generator B (Standby)', z: genB_Z, sub: '380V · STANDBY' },
  ];
  for (const gs of genSpecs) {
    const gg = new THREE.Group();
    gg.name = gs.id;
    gg.position.set(shedX, 0, gs.z);
    gg.rotation.y = Math.PI / 2;

    const gSkid = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.16, 2.55),
      materials.steelDark,
    );
    gSkid.position.set(0, 0.24, 0);
    gg.add(gSkid);

    const enclosure = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 1.55, 2.2),
      materials.safetyYellow,
    );
    enclosure.position.set(0, 1.09, 0);
    if (!isSoftwareGl) enclosure.castShadow = true;
    gg.add(enclosure);

    const grille = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.04),
      materials.steelDark,
    );
    grille.position.set(0, 1.08, 1.11);
    gg.add(grille);

    const stack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 1.15, 8),
      materials.steelDark,
    );
    stack.position.set(-0.35, 2.35, -0.75);
    gg.add(stack);

    const gPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.28),
      new THREE.MeshBasicMaterial({
        map: createNameplateTexture(
          gs.id.toUpperCase().replace('_', ' '),
          gs.sub,
          '#0f172a',
          '#fde047',
          maxAniso,
        ),
      }),
    );
    gPlate.position.set(0, 1.48, 1.12);
    gg.add(gPlate);

    tagInteractiveObject(gg, gs.id);
    gg.updateMatrixWorld(true);
    const exhaustTip = new THREE.Vector3(-0.35, 2.94, -0.75).applyMatrix4(gg.matrixWorld);
    gg.userData.genExhaustInfo = {
      id: gs.id === 'gen_a' ? 'a' : 'b',
      pos: { x: exhaustTip.x, y: exhaustTip.y, z: exhaustTip.z },
    };
    g.add(gg);

    tags.push({
      id: gs.id,
      nameAr: gs.id === 'gen_a' ? 'المولدة الكهربائية A' : 'المولدة الكهربائية B',
      nameEn: gs.label,
      category: 'generator',
      focusTarget: new THREE.Vector3(shedX, 1.1, gs.z),
      focusDistance: 7.5,
    });
  }

  // Compressors Header -> Vertical Air Tank (+Z nozzle at (-56.5, 1.6, 30.69))
  graph.addPipe({
    id: 'pipe_comp_hdr_to_air_tank',
    label: 'Compressors Header to Air Tank',
    fromNozzleId: 'comp_discharge_hdr_to_tank',
    toNozzleId: 'air_tank_in',
    radius: 0.06,
    fluidType: 'air',
    waypoints: [
      new THREE.Vector3(-56.5, 0.34, compA_Z),
      new THREE.Vector3(-56.5, 0.34, 31.5),
      new THREE.Vector3(-56.5, 1.6, 31.5),
    ],
  });

  // Underground cable duct marker from Generators Shed -> Electrical Building
  const cableTray = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.08, 10.4),
    materials.safetyYellow,
  );
  cableTray.position.set(-50.5, 0.04, 37.8);
  g.add(cableTray);

  // Instrument Air Header Valve & Distribution Header (shifted +50m with electrical area)
  const airHdrValve = createGateValve(
    'air_header_valve',
    'Instrument Air Header Main Valve',
    new THREE.Vector3(-51.0, 0.34, 35.2),
    new THREE.Vector3(1, 0, 0),
    0.055,
    materials,
    graph,
    isSoftwareGl,
    'red',
  );
  g.add(airHdrValve);

  createTeeNode(
    'inst_air_manifold_hdr',
    'Instrument Air Header (20 psi)',
    new THREE.Vector3(-44.0, 0.34, 35.2),
    0.05,
    materials.pipeAir,
    graph,
    g,
    ['from_tank', 'to_inst'],
  );
  graph.addPipe({
    id: 'pipe_air_tank_to_hdr_valve',
    label: 'Air Tank to Main Instrument Air Valve',
    fromNozzleId: 'air_tank_out',
    toNozzleId: 'air_header_valve_in',
    radius: 0.05,
    fluidType: 'air',
    waypoints: [
      new THREE.Vector3(-56.5, 2.3, 27.0),
      new THREE.Vector3(-52.8, 2.3, 27.0),
      new THREE.Vector3(-52.8, 0.34, 35.2),
    ],
  });
  graph.addPipe({
    id: 'pipe_air_hdr_valve_to_inst',
    label: 'Main Air Valve to Instrument Air Header',
    fromNozzleId: 'air_header_valve_out',
    toNozzleId: 'inst_air_manifold_hdr_from_tank',
    radius: 0.05,
    fluidType: 'air',
  });

  tags.push({
    id: 'compressors',
    nameAr: 'سقيفة الضاغطات والمولدات',
    nameEn: 'Air Compressors & Generators',
    category: 'compressor',
    focusTarget: new THREE.Vector3(shedX, 1.4, shedZ),
    focusDistance: 15,
  });

  return {
    instAirHeaderOutId: 'inst_air_manifold_hdr_to_inst',
    elecExteriorShell,
    elecRoom,
  };
}

/**
 * Far Outside North-East (beyond the perimeter road):
 * High Flare (X = 34, Z = -74) and Low Flare to its RIGHT (X = 45, Z = -74).
 */
function buildFlareStation(
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  tags: EquipmentTag[],
  parent: THREE.Group,
  isSoftwareGl: boolean,
  maxAniso: number,
): FlareSystemHandle {
  const g = new THREE.Group();
  g.name = 'FlareStation';
  parent.add(g);

  const hfX = 34;
  const lfX = 46;
  const fz = -102;

  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.22, 8.5),
    materials.concreteDark,
  );
  pad.position.set(40.0, 0.11, fz);
  pad.receiveShadow = true;
  g.add(pad);

  // Gravel safety apron around distant flare pad
  const flareApron = new THREE.Mesh(
    new THREE.BoxGeometry(28, 0.05, 16.0),
    materials.gravel,
  );
  flareApron.position.set(40.0, 0.025, fz);
  flareApron.receiveShadow = true;
  g.add(flareApron);

  // Underground flare road-crossing curb markers at Upper Road (Z=-34) & North Perimeter Road (Z=-60)
  for (const bz of [-31.0, -37.0, -56.5, -63.5]) {
    const marker = new THREE.Mesh(
      new THREE.BoxGeometry(15.0, 0.24, 0.55),
      materials.curbStone,
    );
    marker.position.set(39.5, 0.12, bz);
    marker.receiveShadow = true;
    g.add(marker);
  }

  // Ground concrete sleepers along external flare corridor (Z = -65 to -98, pausing at Water Seal Drum Z = -78)
  for (let sz = -66; sz >= -98; sz -= 5.0) {
    if (Math.abs(sz + 78) < 3.6) continue;
    const sleeper = new THREE.Mesh(
      new THREE.BoxGeometry(14.5, 0.22, 0.34),
      materials.concreteDark,
    );
    sleeper.position.set(39.5, 0.11, sz);
    sleeper.receiveShadow = true;
    g.add(sleeper);
  }

  const createFlameUnit = (scaleW: number, scaleH: number) => {
    const flameMat = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        intensity: { value: 1.0 },
        sootLevel: { value: 0.0 },
      },
      vertexShader: `
        uniform float time;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float h = clamp(uv.y, 0.0, 1.0);
          pos.x += sin(time * 9.0 + pos.y * 2.5) * 0.24 * h;
          pos.z += cos(time * 7.5 + pos.y * 2.1) * 0.24 * h;
          pos.x *= (1.0 - h * 0.65);
          pos.z *= (1.0 - h * 0.65);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float time;
        uniform float intensity;
        uniform float sootLevel;
        varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0,0.0)), f.x),
                     mix(hash(i + vec2(0.0,1.0)), hash(i + vec2(1.0,1.0)), f.x), f.y);
        }
        void main() {
          float n = noise(vec2(vUv.x * 5.0, vUv.y * 6.0 - time * 5.5));
          float n2 = noise(vec2(vUv.x * 10.0 + 3.1, vUv.y * 9.0 - time * 8.0));
          float core = (1.0 - vUv.y) * 0.75 + n * 0.35 + n2 * 0.2 - abs(vUv.x - 0.5) * 1.1;
          float alpha = smoothstep(0.22, 0.72, core) * (1.0 - smoothstep(0.75, 1.0, vUv.y)) * intensity;
          vec3 normalCol = mix(vec3(0.95, 0.22, 0.02), vec3(1.0, 0.78, 0.15), smoothstep(0.35, 0.85, core));
          normalCol = mix(normalCol, vec3(1.0, 0.96, 0.82), smoothstep(0.78, 1.0, core));
          vec3 sootCol = mix(vec3(0.14, 0.04, 0.02), vec3(0.45, 0.14, 0.03), smoothstep(0.45, 0.9, core));
          vec3 col = mix(normalCol, sootCol, sootLevel);
          gl_FragColor = vec4(col * mix(1.4, 0.65, sootLevel), alpha * mix(1.0, 0.72, sootLevel));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const flameGroup = new THREE.Group();
    const coneGeo = new THREE.CylinderGeometry(0.18 * scaleW, 0.55 * scaleW, scaleH, 12, 8, true);
    coneGeo.translate(0, scaleH * 0.5, 0);
    const flameMesh = new THREE.Mesh(coneGeo, flameMat);
    flameGroup.add(flameMesh);

    const innerPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(scaleW * 1.3, scaleH * 0.95, 4, 8),
      flameMat,
    );
    innerPlane.position.y = scaleH * 0.45;
    flameGroup.add(innerPlane);

    const light = new THREE.PointLight(0xff7b1c, isSoftwareGl ? 0 : 14, 34, 1.6);
    light.position.y = scaleH * 0.4;
    flameGroup.add(light);

    return { flameGroup, flameMat, light };
  };

  // High Flare (X = 34, Z = -74)
  const hfGroup = new THREE.Group();
  const hfH = 21.0;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.1, hfH, 8),
      materials.steelStruct,
    );
    leg.position.set(hfX + Math.cos(a) * 0.75, hfH * 0.5, fz + Math.sin(a) * 0.75);
    if (!isSoftwareGl) leg.castShadow = true;
    hfGroup.add(leg);
  }
  for (let y = 2.0; y < hfH; y += 2.6) {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.76, 0.08, 3, 1, true),
      materials.steelDark,
    );
    ring.position.set(hfX, y, fz);
    hfGroup.add(ring);
  }
  const hfRiser = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, hfH + 0.8, 12),
    materials.pipeFlare,
  );
  hfRiser.position.set(hfX, (hfH + 0.8) * 0.5, fz);
  hfGroup.add(hfRiser);

  const hfTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.18, 0.9, 12),
    materials.steelDark,
  );
  hfTip.position.set(hfX, hfH + 1.0, fz);
  hfGroup.add(hfTip);
  tagInteractiveObject(hfGroup, 'high_flare');
  g.add(hfGroup);

  const highFlame = createFlameUnit(1.35, 3.8);
  highFlame.flameGroup.position.set(hfX, hfH + 1.35, fz);
  g.add(highFlame.flameGroup);

  // Low Flare to the RIGHT of High Flare (X = 45, Z = -74)
  const lfGroup = new THREE.Group();
  const lfH = 11.0;
  const lfRiser = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.17, lfH, 12),
    materials.pipeFlare,
  );
  lfRiser.position.set(lfX, lfH * 0.5, fz);
  if (!isSoftwareGl) lfRiser.castShadow = true;
  lfGroup.add(lfRiser);

  const lfTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.15, 0.7, 12),
    materials.steelDark,
  );
  lfTip.position.set(lfX, lfH + 0.35, fz);
  lfGroup.add(lfTip);
  tagInteractiveObject(lfGroup, 'low_flare');
  g.add(lfGroup);

  const lowFlame = createFlameUnit(0.95, 2.5);
  lowFlame.flameGroup.position.set(lfX, lfH + 0.65, fz);
  g.add(lowFlame.flameGroup);

  const emberCount = 48;
  const emberPos = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = hfX + (Math.random() - 0.5) * 1.2;
    emberPos[i * 3 + 1] = hfH + 1.4 + Math.random() * 4.5;
    emberPos[i * 3 + 2] = fz + (Math.random() - 0.5) * 1.2;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    color: 0xffaa33,
    size: 0.22,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  g.add(embers);

  // Heavy black smoke plumes (Carry Over soot) for High Flare & Low Flare
  const smokeCount = 56;
  const hfSmokePos = new Float32Array(smokeCount * 3);
  for (let i = 0; i < smokeCount; i++) {
    hfSmokePos[i * 3] = hfX + (Math.random() - 0.5) * 1.6;
    hfSmokePos[i * 3 + 1] = hfH + 1.8 + Math.random() * 9.0;
    hfSmokePos[i * 3 + 2] = fz + (Math.random() - 0.5) * 1.6;
  }
  const hfSmokeGeo = new THREE.BufferGeometry();
  hfSmokeGeo.setAttribute('position', new THREE.BufferAttribute(hfSmokePos, 3));
  const hfSmokeMat = new THREE.PointsMaterial({
    color: 0x09090b,
    size: 1.5,
    transparent: true,
    opacity: 0.86,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });
  const hfSmoke = new THREE.Points(hfSmokeGeo, hfSmokeMat);
  hfSmoke.visible = false;
  g.add(hfSmoke);

  const lfSmokePos = new Float32Array(smokeCount * 3);
  for (let i = 0; i < smokeCount; i++) {
    lfSmokePos[i * 3] = lfX + (Math.random() - 0.5) * 1.2;
    lfSmokePos[i * 3 + 1] = lfH + 1.1 + Math.random() * 6.5;
    lfSmokePos[i * 3 + 2] = fz + (Math.random() - 0.5) * 1.2;
  }
  const lfSmokeGeo = new THREE.BufferGeometry();
  lfSmokeGeo.setAttribute('position', new THREE.BufferAttribute(lfSmokePos, 3));
  const lfSmokeMat = new THREE.PointsMaterial({
    color: 0x09090b,
    size: 1.15,
    transparent: true,
    opacity: 0.84,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });
  const lfSmoke = new THREE.Points(lfSmokeGeo, lfSmokeMat);
  lfSmoke.visible = false;
  g.add(lfSmoke);

  graph.registerNozzle({
    id: 'high_flare_in',
    ownerId: 'flare',
    label: 'High Flare Base Inlet',
    worldPos: new THREE.Vector3(hfX, 0.55, fz + 0.35),
    direction: new THREE.Vector3(0, 0, 1),
    radius: 0.16,
  });
  graph.registerNozzle({
    id: 'low_flare_in',
    ownerId: 'flare',
    label: 'Low Flare Base Inlet',
    worldPos: new THREE.Vector3(lfX, 0.55, fz + 0.35),
    direction: new THREE.Vector3(0, 0, 1),
    radius: 0.14,
  });

  tags.push({
    id: 'flare',
    nameAr: 'منطقة الفلير (High & Low Flare)',
    nameEn: 'High & Low Flare Stacks',
    category: 'flare',
    focusTarget: new THREE.Vector3(39.5, 10, fz),
    focusDistance: 32,
  });

  let highLit = true;
  let lowLit = true;

  return {
    setIgnited: (h: boolean, l: boolean) => {
      highLit = h;
      lowLit = l;
      highFlame.flameGroup.visible = h;
      lowFlame.flameGroup.visible = l;
      embers.visible = h;
      if (!h) hfSmoke.visible = false;
      if (!l) lfSmoke.visible = false;
    },
    isHighIgnited: () => highLit,
    isLowIgnited: () => lowLit,
    update: (
      elapsed: number,
      delta: number,
      highLoad = 1.0,
      lowLoad = 1.0,
      highCarryOver = false,
      lowCarryOver = false,
    ) => {
      const sootTargetHigh = highCarryOver ? 1.0 : 0.0;
      const sootTargetLow = lowCarryOver ? 1.0 : 0.0;

      if (highLit) {
        highFlame.flameMat.uniforms.time.value = elapsed;
        highFlame.flameMat.uniforms.sootLevel.value = sootTargetHigh;
        const hScale = 0.25 + highLoad * 1.15;
        const wScale = 0.65 + highLoad * 0.45;
        highFlame.flameGroup.scale.set(wScale, hScale, wScale);
        highFlame.flameMat.uniforms.intensity.value = 0.45 + Math.min(1.15, highLoad * 0.72);
        highFlame.light.color.setHex(highCarryOver ? 0x7f1d1d : 0xff7b1c);
        highFlame.light.intensity = highCarryOver
          ? isSoftwareGl ? 0 : 4
          : (isSoftwareGl ? 0 : 11 * hScale) + Math.sin(elapsed * 14) * 3;
        embers.visible = !highCarryOver && highLoad > 0.08;

        const posAttr = emberGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < emberCount; i++) {
          let y = posAttr.getY(i) + delta * (2.6 + (i % 3) * 0.7) * (0.7 + highLoad * 0.55);
          if (y > hfH + 3.0 + highLoad * 5.0) {
            y = hfH + 1.4;
            posAttr.setX(i, hfX + (Math.random() - 0.5) * 0.9);
            posAttr.setZ(i, fz + (Math.random() - 0.5) * 0.9);
          }
          posAttr.setY(i, y);
        }
        posAttr.needsUpdate = true;

        hfSmoke.visible = highCarryOver;
        if (highCarryOver) {
          const sAttr = hfSmokeGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < smokeCount; i++) {
            let y = sAttr.getY(i) + delta * (3.2 + (i % 4) * 0.55);
            let x = sAttr.getX(i) + delta * (0.35 + Math.sin(elapsed + i) * 0.18);
            if (y > hfH + 11.2) {
              y = hfH + 1.8;
              x = hfX + (Math.random() - 0.5) * 0.85;
              sAttr.setZ(i, fz + (Math.random() - 0.5) * 0.85);
            }
            sAttr.setX(i, x);
            sAttr.setY(i, y);
          }
          sAttr.needsUpdate = true;
        }
      } else {
        highFlame.light.intensity = 0;
        hfSmoke.visible = false;
      }

      if (lowLit) {
        lowFlame.flameMat.uniforms.time.value = elapsed + 2.3;
        lowFlame.flameMat.uniforms.sootLevel.value = sootTargetLow;
        const lScale = 0.25 + lowLoad * 1.15;
        const lwScale = 0.65 + lowLoad * 0.45;
        lowFlame.flameGroup.scale.set(lwScale, lScale, lwScale);
        lowFlame.flameMat.uniforms.intensity.value = 0.45 + Math.min(1.15, lowLoad * 0.72);
        lowFlame.light.color.setHex(lowCarryOver ? 0x7f1d1d : 0xff7b1c);
        lowFlame.light.intensity = lowCarryOver
          ? isSoftwareGl ? 0 : 3
          : (isSoftwareGl ? 0 : 8 * lScale) + Math.cos(elapsed * 11) * 2;

        lfSmoke.visible = lowCarryOver;
        if (lowCarryOver) {
          const lAttr = lfSmokeGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < smokeCount; i++) {
            let y = lAttr.getY(i) + delta * (2.6 + (i % 3) * 0.5);
            let x = lAttr.getX(i) + delta * (0.28 + Math.cos(elapsed + i) * 0.14);
            if (y > lfH + 8.0) {
              y = lfH + 1.1;
              x = lfX + (Math.random() - 0.5) * 0.7;
              lAttr.setZ(i, fz + (Math.random() - 0.5) * 0.7);
            }
            lAttr.setX(i, x);
            lAttr.setY(i, y);
          }
          lAttr.needsUpdate = true;
        }
      } else {
        lowFlame.light.intensity = 0;
        lfSmoke.visible = false;
      }
    },
  };
}

/**
 * Sump Pit (المعدة) & its Pump in FRONT (+Z) of the Pumps Shed: X = 24, Z = 24.5.
 */
function buildSumpArea(
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  tags: EquipmentTag[],
  parent: THREE.Group,
  isSoftwareGl: boolean,
  maxAniso: number,
): void {
  const g = new THREE.Group();
  g.name = 'SumpArea';
  parent.add(g);

  const sx = 12.5;
  const sz = 11.8;
  const wallH = 0.7;
  const sumpGroup = new THREE.Group();
  const basin = new THREE.Mesh(
    new THREE.BoxGeometry(5.4, wallH, 3.8),
    materials.sumpPitWall,
  );
  basin.position.set(sx, wallH * 0.5, sz);
  basin.receiveShadow = true;
  sumpGroup.add(basin);

  const liquidSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(4.9, 3.3),
    materials.oilLiquid,
  );
  liquidSurface.rotation.x = -Math.PI / 2;
  liquidSurface.position.set(sx, wallH + 0.02, sz);
  sumpGroup.add(liquidSurface);

  // Sump Pump on +X edge of pit
  const texX = sx + 3.6;
  const texSkid = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.16, 1.2),
    materials.steelDark,
  );
  texSkid.position.set(texX, 0.08, sz);
  sumpGroup.add(texSkid);

  const texBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.85, 12),
    materials.actuatorGreen,
  );
  texBody.position.set(texX, 0.6, sz);
  if (!isSoftwareGl) texBody.castShadow = true;
  sumpGroup.add(texBody);
  tagInteractiveObject(sumpGroup, 'sump_pit');
  sumpGroup.userData.sumpDynamic = {
    sumpLiquid: liquidSurface,
    sumpBaseY: wallH + 0.02,
    texsteamBody: texBody,
  };
  g.add(sumpGroup);

  graph.registerNozzle({
    id: 'sump_pit_in',
    ownerId: 'sump_pit',
    label: 'المُعدة Drain Header Inlet',
    worldPos: new THREE.Vector3(sx, 0.62, sz - 1.9),
    direction: new THREE.Vector3(0, 0, -1),
    radius: 0.085,
  });

  graph.registerNozzle({
    id: 'sump_basin_to_tex',
    ownerId: 'sump_pit',
    label: 'Sump Basin Suction to Pump',
    worldPos: new THREE.Vector3(sx + 2.6, 0.45, sz),
    direction: new THREE.Vector3(1, 0, 0),
    radius: 0.06,
  });
  graph.registerNozzle({
    id: 'texsteam_in',
    ownerId: 'texsteam',
    label: 'Sump Pump Inlet',
    worldPos: new THREE.Vector3(texX - 0.24, 0.45, sz),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.06,
  });
  graph.addPipe({
    id: 'pipe_sump_to_texsteam',
    label: 'Sump Basin to Sump Pump',
    fromNozzleId: 'sump_basin_to_tex',
    toNozzleId: 'texsteam_in',
    radius: 0.06,
    fluidType: 'water',
  });

  tags.push({
    id: 'sump_pit',
    nameAr: 'المُعدة ومضخة التصريف',
    nameEn: 'Drain Sump Pit & Pump',
    category: 'sump',
    focusTarget: new THREE.Vector3(sx, 0.8, sz),
    focusDistance: 10,
  });
}

function buildLightPoles(
  materials: StationMaterials,
  parent: THREE.Group,
  isSoftwareGl: boolean,
): THREE.PointLight[] {
  const lights: THREE.PointLight[] = [];
  const poleLocations: [number, number][] = [
    [-26, 8.4],
    [-6, 8.4],
    [14, 8.4],
    [32, 13.5],
    [-42.2, 6.2],
    [-26, -12.5],
    [-32, 160],
    [2, 160],
    [40, 160],
    [66, 160],
    [82, 160],
    [-32, 174],
  ];

  for (let idx = 0; idx < poleLocations.length; idx++) {
    const [px, pz] = poleLocations[idx];
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.09, 6.2, 8),
      materials.steelDark,
    );
    pole.position.set(px, 3.1, pz);
    parent.add(pole);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.14, 0.26),
      materials.steelStruct,
    );
    head.position.set(px, 6.2, pz);
    parent.add(head);

    const bulb = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.2),
      materials.lampBulb,
    );
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(px, 6.12, pz);
    parent.add(bulb);

    // Keep wide area lights modest for GPU performance
    if (!isSoftwareGl && idx < 4) {
      const pt = new THREE.PointLight(0xfef08a, 0, 52, 1.2);
      pt.position.set(px, 6.2, pz);
      pt.visible = false;
      parent.add(pt);
      lights.push(pt);
    }
  }

  // Dedicated bright real night lights for Compressors & Generators shed and Main Boulevard
  if (!isSoftwareGl) {
    const extraSpots: Array<[number, number, number, number]> = [
      [-53.5, 3.6, 48.5, 32], // Inside سقيفة الضاغطات والمولدات
      [-40, 8.2, 166, 56],    // Main Boulevard West intersection
      [50, 8.2, 166, 56],     // Main Boulevard East intersection
    ];
    for (const [lx, ly, lz, dist] of extraSpots) {
      const pt = new THREE.PointLight(0xfef08a, 0, dist, 1.15);
      pt.position.set(lx, ly, lz);
      pt.visible = false;
      parent.add(pt);
      lights.push(pt);
    }
  }
  return lights;
}

export function buildCompleteStation(
  scene: THREE.Scene,
  materials: StationMaterials,
  isSoftwareGl: boolean,
  maxAniso: number,
  initialSim?: SimulationState,
): {
  root: THREE.Group;
  tags: EquipmentTag[];
  flareHandle: FlareSystemHandle;
  dynamicHandles: DynamicStationHandles;
  nightLights: THREE.PointLight[];
  verificationReport: ReturnType<PipingGraphBuilder['buildAllPipes']>;
} {
  const root = new THREE.Group();
  root.name = 'AlNoorStation';
  scene.add(root);

  const graph = new PipingGraphBuilder(materials);
  const tags: EquipmentTag[] = [];
  const simForInit = initialSim ?? createInitialSimulationState();

  // === 1. EXPANDED DESERT TERRAIN, GRAVEL PAD, ROAD GRID, BRC FENCE & GRAVEL SEAL ===
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 1800),
    materials.sand,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(10, 0, 50);
  ground.receiveShadow = true;
  root.add(ground);

  const duneGeo = new THREE.SphereGeometry(1, 14, 10);
  const duneTransforms: { x: number; z: number; sx: number; sy: number; sz: number; ry: number }[] = [];
  for (let i = 0; i < 52; i++) {
    const a = (i / 52) * Math.PI * 2;
    const dist = 285 + (i % 4) * 34;
    const dx = 10 + Math.cos(a) * dist;
    const dz = 50 + Math.sin(a) * dist;
    if (dx > -170 && dx < 190 && dz > -165 && dz < 265) continue;
    duneTransforms.push({
      x: dx,
      z: dz,
      sx: 24 + (i % 3) * 8,
      sy: 3.0 + (i % 4) * 0.9,
      sz: 18 + (i % 5) * 6,
      ry: a,
    });
  }
  const duneInst = new THREE.InstancedMesh(
    duneGeo,
    materials.sand,
    Math.max(1, duneTransforms.length),
  );
  const dDummy = new THREE.Object3D();
  duneTransforms.forEach((dt, i) => {
    dDummy.position.set(dt.x, -0.4, dt.z);
    dDummy.scale.set(dt.sx, dt.sy, dt.sz);
    dDummy.rotation.y = dt.ry;
    dDummy.updateMatrix();
    duneInst.setMatrixAt(i, dDummy.matrix);
  });
  duneInst.instanceMatrix.needsUpdate = true;
  duneInst.computeBoundingSphere();
  duneInst.receiveShadow = true;
  root.add(duneInst);

  const {
    tankPumpsDynamic,
    windsockArm,
    instExteriorShell,
    tankInletNozzleId,
    meterFeedInletNozzleId,
  } = buildTankPumpsAndSatelliteZones(
    materials,
    graph,
    tags,
    root,
    isSoftwareGl,
    maxAniso,
    simForInit,
  );

  // Crushed gravel pad around all 4 separators + Scrubber
  const gravelPad = new THREE.Mesh(
    new THREE.BoxGeometry(62, 0.05, 16),
    materials.gravel,
  );
  gravelPad.position.set(0, 0.025, 0);
  gravelPad.receiveShadow = true;
  root.add(gravelPad);

  // Concrete walkways around process area
  const walkwayFront = new THREE.Mesh(
    new THREE.BoxGeometry(62, 0.08, 2.0),
    materials.concrete,
  );
  walkwayFront.position.set(0, 0.06, 8.2);
  walkwayFront.receiveShadow = true;
  root.add(walkwayFront);

  const walkwayBack = new THREE.Mesh(
    new THREE.BoxGeometry(62, 0.08, 2.0),
    materials.concrete,
  );
  walkwayBack.position.set(0, 0.06, -7.2);
  walkwayBack.receiveShadow = true;
  root.add(walkwayBack);

  const walkwayWest = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.08, 16.6),
    materials.concrete,
  );
  walkwayWest.position.set(-30.5, 0.06, 0.7);
  walkwayWest.receiveShadow = true;
  root.add(walkwayWest);

  const walkwayEast = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.08, 16.6),
    materials.concrete,
  );
  walkwayEast.position.set(30.5, 0.06, 0.7);
  walkwayEast.receiveShadow = true;
  root.add(walkwayEast);

  // === ELEVATED (~1.05m) MANWAY INSPECTION WALKWAY WITH DUAL GUARDRAILS SPANNING ALL 4 SEPARATORS ===
  const catwalkGroup = new THREE.Group();
  catwalkGroup.name = 'ManwayElevatedWalkway';
  const cwY = 1.05;
  const cwZ = 3.85;
  const cwW = 1.15;
  const cwStartX = -27.2;
  const cwEndX = 16.4;
  const cwLen = cwEndX - cwStartX;

  const cwDeck = new THREE.Mesh(
    new THREE.BoxGeometry(cwLen, 0.1, cwW),
    materials.steelDark,
  );
  cwDeck.position.set((cwStartX + cwEndX) * 0.5, cwY - 0.05, cwZ);
  cwDeck.receiveShadow = true;
  if (!isSoftwareGl) cwDeck.castShadow = true;
  catwalkGroup.add(cwDeck);

  // Support legs spaced strictly clear of EVERY parallel separator pipe bundle passing underneath
  for (const lx of [-27.0, -25.3, -23.2, -20.9, -18.8, -15.6, -13.3, -11.1, -8.9, -6.5, -3.5, -1.3, 1.0, 3.1, 4.9, 7.6, 9.4, 12.8, 14.4, 16.25]) {
    for (const lz of [cwZ - 0.48, cwZ + 0.48]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, cwY, 0.12),
        materials.steelStruct,
      );
      leg.position.set(lx, cwY * 0.5, lz);
      if (!isSoftwareGl) leg.castShadow = true;
      catwalkGroup.add(leg);
    }
  }

  const addCatwalkRail = (x1: number, z1: number, y1: number, x2: number, z2: number, y2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const midX = (x1 + x2) * 0.5;
    const midZ = (z1 + z2) * 0.5;
    const ang = Math.atan2(z2 - z1, x2 - x1);
    for (const ry of [0.5, 1.0]) {
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, len, 6),
        materials.steelStruct,
      );
      bar.rotation.z = Math.PI / 2;
      bar.rotation.y = -ang;
      bar.position.set(midX, y1 + ry, midZ);
      catwalkGroup.add(bar);
    }
    const posts = Math.max(2, Math.ceil(len / 2.2));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 1.02, 6),
        materials.steelStruct,
      );
      post.position.set(x1 + (x2 - x1) * t, y1 + 0.51, z1 + (z2 - z1) * t);
      catwalkGroup.add(post);
    }
    void y2;
  };

  // Iron guardrails on BOTH sides of elevated walkway (leaving stair landing opening at X=4.55..5.6 on north rail)
  addCatwalkRail(cwStartX, cwZ + 0.52, cwY, cwEndX, cwZ + 0.52, cwY);
  addCatwalkRail(cwStartX, cwZ - 0.52, cwY, 4.55, cwZ - 0.52, cwY);
  addCatwalkRail(5.6, cwZ - 0.52, cwY, cwEndX, cwZ - 0.52, cwY);

  // West ground-access steps up to walkway (X = -28.4 -> -26.8)
  const westRun = 1.6;
  const westSteps = 5;
  for (let s = 0; s < westSteps; s++) {
    const t = (s + 0.5) / westSteps;
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.05, cwW - 0.1),
      materials.steelDark,
    );
    step.position.set(cwStartX - westRun * (1 - t), cwY * t, cwZ);
    catwalkGroup.add(step);
  }
  const westStrLen = Math.hypot(westRun, cwY);
  const westAng = Math.atan2(cwY, westRun);
  for (const sz of [cwZ - 0.52, cwZ + 0.52]) {
    const str = new THREE.Mesh(
      new THREE.BoxGeometry(westStrLen, 0.12, 0.06),
      materials.steelStruct,
    );
    str.position.set(cwStartX - westRun * 0.5, cwY * 0.5 - 0.04, sz);
    str.rotation.z = westAng;
    catwalkGroup.add(str);
  }

  // East landing turning north into Sep 3 climbing staircase (X = 4.55..5.65, Z = 1.55..4.22)
  const landingDeck = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.1, 2.7),
    materials.steelDark,
  );
  landingDeck.position.set(5.1, cwY - 0.05, 2.88);
  landingDeck.receiveShadow = true;
  catwalkGroup.add(landingDeck);
  for (const lx of [4.62, 5.58]) {
    const lLeg = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, cwY, 0.12),
      materials.steelStruct,
    );
    lLeg.position.set(lx, cwY * 0.5, 1.62);
    catwalkGroup.add(lLeg);
  }
  addCatwalkRail(4.55, 1.55, cwY, 4.55, cwZ - 0.52, cwY);
  addCatwalkRail(5.6, 2.72, cwY, 5.6, cwZ + 0.52, cwY);
  addCatwalkRail(4.55, 1.55, cwY, 5.6, 1.55, cwY);

  // Staircase at the end of elevated walkway climbing up to Sep 3 (X = 5.6 -> 9.32, Y = 1.05 -> 5.0, Z = 2.15)
  const s3StairStartX = 5.6;
  const s3StairEndX = 9.32;
  const s3StairRun = s3StairEndX - s3StairStartX;
  const s3Rise = 5.0 - cwY;
  const s3Steps = 14;
  const s3StairZ = 2.15;
  const s3TreadGeo = new THREE.BoxGeometry(0.28, 0.05, 0.92);
  for (let s = 0; s < s3Steps; s++) {
    const t = (s + 0.5) / s3Steps;
    const tread = new THREE.Mesh(s3TreadGeo, materials.steelDark);
    tread.position.set(s3StairStartX + t * s3StairRun, cwY + t * s3Rise, s3StairZ);
    catwalkGroup.add(tread);
  }
  const s3StrLen = Math.hypot(s3StairRun, s3Rise);
  const s3Ang = Math.atan2(s3Rise, s3StairRun);
  for (const sz of [s3StairZ - 0.48, s3StairZ + 0.48]) {
    const str = new THREE.Mesh(
      new THREE.BoxGeometry(s3StrLen, 0.15, 0.06),
      materials.steelStruct,
    );
    str.position.set(s3StairStartX + s3StairRun * 0.5, cwY + s3Rise * 0.5 - 0.05, sz);
    str.rotation.z = s3Ang;
    catwalkGroup.add(str);
  }
  root.add(catwalkGroup);

  // === REAR (-Z) MAINTENANCE PLATFORMS WITH GUARDRAILS & STAIRS FOR LEVEL GAUGE, FLOAT & OIL LEVEL CONTROLLERS ===
  // Spans Z = -3.35 .. -5.95 at Y = 0.95m (cleanly clearing water_drain_hdr at Z = -5.6, Y = 0.62m), stairs descend north onto walkwayBack
  const rearPlatGroup = new THREE.Group();
  rearPlatGroup.name = 'RearInstrumentPlatforms';
  const rpY = 0.95;
  const rpW = 2.7;
  const rpFrontZ = -3.35;
  const rpBackZ = -5.95;
  const rpD = rpFrontZ - rpBackZ;
  const rpMidZ = (rpFrontZ + rpBackZ) * 0.5;
  const addRearRail = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const midX = (x1 + x2) * 0.5;
    const midZ = (z1 + z2) * 0.5;
    const ang = Math.atan2(z2 - z1, x2 - x1);
    for (const ry of [0.5, 1.0]) {
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, len, 6),
        materials.safetyYellow,
      );
      bar.rotation.z = Math.PI / 2;
      bar.rotation.y = -ang;
      bar.position.set(midX, rpY + ry, midZ);
      rearPlatGroup.add(bar);
    }
    const posts = Math.max(2, Math.ceil(len / 1.4));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 1.02, 6),
        materials.safetyYellow,
      );
      post.position.set(x1 + (x2 - x1) * t, rpY + 0.51, z1 + (z2 - z1) * t);
      rearPlatGroup.add(post);
    }
  };

  for (const rpx of [-24.0, -12.0, 0.0]) {
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(rpW, 0.1, rpD),
      materials.steelDark,
    );
    deck.position.set(rpx, rpY - 0.05, rpMidZ);
    deck.receiveShadow = true;
    if (!isSoftwareGl) deck.castShadow = true;
    rearPlatGroup.add(deck);

    for (const lx of [rpx - rpW * 0.45, rpx + rpW * 0.45]) {
      for (const lz of [rpFrontZ - 0.14, rpBackZ + 0.14]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, rpY, 0.11),
          materials.steelStruct,
        );
        leg.position.set(lx, rpY * 0.5, lz);
        if (!isSoftwareGl) leg.castShadow = true;
        rearPlatGroup.add(leg);
      }
    }

    const xL = rpx - rpW * 0.48;
    const xR = rpx + rpW * 0.48;
    // West & east guardrails; north rail leaves 1.0m central opening for stairs descending to walkwayBack
    addRearRail(xL, rpFrontZ - 0.05, xL, rpBackZ + 0.05);
    addRearRail(xR, rpFrontZ - 0.05, xR, rpBackZ + 0.05);
    addRearRail(xL, rpBackZ + 0.05, rpx - 0.5, rpBackZ + 0.05);
    addRearRail(rpx + 0.5, rpBackZ + 0.05, xR, rpBackZ + 0.05);

    // 5-step steel staircase descending north (-Z) from Z=-5.95 to Z=-7.35 onto walkwayBack
    const stairRun = 1.4;
    const stairSteps = 5;
    for (let s = 0; s < stairSteps; s++) {
      const t = (s + 0.5) / stairSteps;
      const tread = new THREE.Mesh(
        new THREE.BoxGeometry(0.96, 0.05, 0.26),
        materials.steelDark,
      );
      tread.position.set(rpx, rpY * (1 - t), rpBackZ - stairRun * t);
      rearPlatGroup.add(tread);
    }
    const strLen = Math.hypot(stairRun, rpY);
    const strAng = Math.atan2(rpY, stairRun);
    for (const sxOff of [-0.5, 0.5]) {
      const str = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.12, strLen),
        materials.steelStruct,
      );
      str.position.set(rpx + sxOff, rpY * 0.5 - 0.04, rpBackZ - stairRun * 0.5);
      str.rotation.x = -strAng;
      rearPlatGroup.add(str);

      // Sloped yellow handrail down the stair edge
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, strLen, 6),
        materials.safetyYellow,
      );
      rail.rotation.x = Math.PI * 0.5 - strAng;
      rail.position.set(rpx + sxOff, rpY * 0.5 + 0.9, rpBackZ - stairRun * 0.5);
      rearPlatGroup.add(rail);
    }
  }
  root.add(rearPlatGroup);

  // === 2. PROCESS VESSELS ROW (LEFT TO RIGHT AT Z = 0: Test, S1, S2, S3 [5m], Scrubber) ===
  const sepTest = createHorizontalSeparator(
    {
      id: 'sep_test',
      nameAr: 'عازلة الاختبار (Test)',
      nameEn: 'TEST SEPARATOR',
      pressureLabel: '10 kg/cm² · PSV 12',
      centerPos: new THREE.Vector3(-24, 1.85, 0),
      radius: 1.0,
      shellLength: 4.2,
      normalLevel: 35,
      pressureVal: 10,
      tempVal: 46,
    },
    materials,
    graph,
    tags,
    isSoftwareGl,
    maxAniso,
  );
  root.add(sepTest);

  const sep1 = createHorizontalSeparator(
    {
      id: 'sep_1',
      nameAr: 'العازلة الأولى (S1)',
      nameEn: 'SEPARATOR S1',
      pressureLabel: '10 kg/cm² · PSV 12',
      centerPos: new THREE.Vector3(-12, 1.95, 0),
      radius: 1.1,
      shellLength: 4.4,
      normalLevel: 35,
      pressureVal: 10,
      tempVal: 45,
    },
    materials,
    graph,
    tags,
    isSoftwareGl,
    maxAniso,
  );
  root.add(sep1);

  const sep2 = createHorizontalSeparator(
    {
      id: 'sep_2',
      nameAr: 'العازلة الثانية (S2)',
      nameEn: 'SEPARATOR S2',
      pressureLabel: '5 kg/cm² · PSV 7',
      centerPos: new THREE.Vector3(0, 1.95, 0),
      radius: 1.1,
      shellLength: 4.4,
      normalLevel: 35,
      pressureVal: 5,
      tempVal: 41,
    },
    materials,
    graph,
    tags,
    isSoftwareGl,
    maxAniso,
  );
  root.add(sep2);

  const sep3 = createHorizontalSeparator(
    {
      id: 'sep_3',
      nameAr: 'العازلة الثالثة (S3)',
      nameEn: 'SEPARATOR S3',
      pressureLabel: '0 kg/cm² · ELEV 5m · PSV 2',
      centerPos: new THREE.Vector3(12, 6.35, 0),
      radius: 1.08,
      shellLength: 4.3,
      normalLevel: 15,
      pressureVal: 0,
      tempVal: 36,
      elevatedHeight: 5.0,
    },
    materials,
    graph,
    tags,
    isSoftwareGl,
    maxAniso,
  );
  root.add(sep3);

  const { group: scrubberGroup } = createVerticalVessel(
    'scrubber',
    'السكربر (Scrubber)',
    'GAS SCRUBBER',
    'LOW FLARE & PUMP GAS',
    new THREE.Vector3(24, 0, 0),
    1.15,
    3.5,
    0.85,
    true,
    materials,
    graph,
    tags,
    isSoftwareGl,
    maxAniso,
  );
  root.add(scrubberGroup);

  // === 3. ZONES ===
  buildManifoldArea(materials, graph, tags, root, isSoftwareGl, maxAniso);
  const { pumpGasSupplyEntryNozzleId } = buildPumpsAndExport(
    materials,
    graph,
    tags,
    root,
    isSoftwareGl,
    maxAniso,
    tankInletNozzleId,
    meterFeedInletNozzleId,
  );
  const {
    instAirHeaderOutId,
    elecExteriorShell,
    elecRoom,
  } = buildElectricalAndCompressorsArea(
    materials,
    graph,
    tags,
    root,
    isSoftwareGl,
    maxAniso,
  );
  const flareHandle = buildFlareStation(
    materials,
    graph,
    tags,
    root,
    isSoftwareGl,
    maxAniso,
  );
  buildSumpArea(materials, graph, tags, root, isSoftwareGl, maxAniso);
  const nightLights = buildLightPoles(materials, root, isSoftwareGl);

  // === 4. MANIFOLD -> MANWAY-END (+Z) OIL INLETS UNDER ELEVATED WALKWAY ===
  // Standing at the Manway (+Z) facing the separator (-Z):
  //   LEFT = -X (oil outlet runs from rear bottom -Z along -X back under walkway)
  //   RIGHT = +X (gas top outlet & PSV run along +X back under walkway)
  //   INLET = +Z head slightly above manway, entering from under walkway clear of manway door
  const getNozPos = (id: string) => graph.getNozzle(id)!.worldPos.clone();

  const sepLanes = {
    sep_test: { sx: -24.0, oilX: -26.25, inletX: -24.45, gasX: -21.75, psvX: -20.15 },
    sep_1: { sx: -12.0, oilX: -14.25, inletX: -12.45, gasX: -9.75, psvX: -8.15 },
    sep_2: { sx: 0.0, oilX: -2.25, inletX: -0.45, gasX: 2.25, psvX: 3.85 },
    sep_3: { sx: 12.0, oilX: 10.25, inletX: 11.55, gasX: 15.05, psvX: 15.65 },
  };

  const sepTestIn = getNozPos('sep_test_inlet');
  const sep1In = getNozPos('sep_1_inlet');
  const sep2In = getNozPos('sep_2_inlet');
  const sep3In = getNozPos('sep_3_inlet');
  const sepTestOil = getNozPos('sep_test_oil_out');
  const sep1Oil = getNozPos('sep_1_oil_out');
  const sep2Oil = getNozPos('sep_2_oil_out');
  const sep3Oil = getNozPos('sep_3_oil_out');

  const riserZ = 3.16;

  createTeeNode(
    'sep1_inlet_merge_tee',
    'S1 Manway-Side Inlet Merge Tee',
    new THREE.Vector3(sepLanes.sep_1.inletX, 0.28, 4.65),
    0.11,
    materials.pipeOil,
    graph,
    root,
    ['from_manifold', 'from_test', 'to_sep1'],
  );

  // Manifold -> Test separator oil inlet (west side clear of steps -> hops over Test oil lane -> under walkway -> +Z nozzle)
  graph.addPipe({
    id: 'pipe_manifold_to_test_inlet',
    label: 'Manifold to Test Separator Manway-End Oil Inlet',
    fromNozzleId: 'manifold_to_test_valve_out',
    toNozzleId: 'sep_test_inlet',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(-29.5, 0.28, -9.2),
      new THREE.Vector3(-29.5, 0.28, 4.65),
      new THREE.Vector3(-26.85, 0.28, 4.65),
      new THREE.Vector3(-26.85, 0.56, 4.65),
      new THREE.Vector3(-25.65, 0.56, 4.65),
      new THREE.Vector3(-25.65, 0.28, 4.65),
      new THREE.Vector3(sepLanes.sep_test.inletX, 0.28, 4.65),
      new THREE.Vector3(sepLanes.sep_test.inletX, 0.28, riserZ),
      new THREE.Vector3(sepLanes.sep_test.inletX, sepTestIn.y, riserZ),
      new THREE.Vector3(sepTestIn.x, sepTestIn.y, riserZ),
    ],
  });

  // Manifold -> S1 merge tee (passes cleanly down wide bay X=-17.6, under walkway, hops over S1 oil return lane)
  graph.addPipe({
    id: 'pipe_manifold_to_sep1_tee',
    label: 'Manifold to S1 Inlet Merge Tee',
    fromNozzleId: 'manifold_to_sep1_valve_out',
    toNozzleId: 'sep1_inlet_merge_tee_from_manifold',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(-25.9, 0.28, -11.5),
      new THREE.Vector3(-17.6, 0.28, -11.5),
      new THREE.Vector3(-17.6, 0.28, 4.65),
      new THREE.Vector3(-15.55, 0.28, 4.65),
      new THREE.Vector3(-15.55, 0.56, 4.65),
      new THREE.Vector3(-13.7, 0.56, 4.65),
      new THREE.Vector3(-13.7, 0.28, 4.65),
      new THREE.Vector3(sepLanes.sep_1.inletX, 0.28, 4.65),
    ],
  });

  // S1 merge tee -> under walkway -> rises beside manway -> into S1 +Z nozzle
  graph.addPipe({
    id: 'pipe_sep1_merge_to_inlet',
    label: 'S1 Merge Tee to Manway-End Oil Inlet',
    fromNozzleId: 'sep1_inlet_merge_tee_to_sep1',
    toNozzleId: 'sep_1_inlet',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(sepLanes.sep_1.inletX, 0.28, riserZ),
      new THREE.Vector3(sepLanes.sep_1.inletX, sep1In.y, riserZ),
      new THREE.Vector3(sep1In.x, sep1In.y, riserZ),
    ],
  });

  // === 5. INLINE TEST PD METER BEFORE TEST OIL VALVE TRAIN (SAME LINE X = -26.25, FLOW +Z) ===
  const testPdX = sepLanes.sep_test.oilX;
  const testPdZ = -2.85;
  createTeeNode(
    'test_pd_entry_tee',
    'Test PD Meter Entry Tee',
    new THREE.Vector3(testPdX, 0.28, testPdZ - 1.5),
    0.095,
    materials.pipeOil,
    graph,
    root,
    ['in', 'main', 'byp'],
  );
  createTeeNode(
    'test_pd_exit_tee',
    'Test PD Meter Exit Tee',
    new THREE.Vector3(testPdX, 0.28, testPdZ + 1.5),
    0.095,
    materials.pipeOil,
    graph,
    root,
    ['main', 'byp', 'out'],
  );

  const testPdUpBv = createGateValve(
    'test_pd_up_bv',
    'Test PD Meter Upstream Manual Valve',
    new THREE.Vector3(testPdX, 0.28, testPdZ - 0.85),
    new THREE.Vector3(0, 0, 1),
    0.095,
    materials,
    graph,
    isSoftwareGl,
    'blue',
  );
  root.add(testPdUpBv);

  const testPdMeter = createPDMeter(
    'test_pd_meter',
    'Test PD Meter (PMS)',
    new THREE.Vector3(testPdX, 0.28, testPdZ),
    new THREE.Vector3(0, 0, 1),
    0.095,
    42815,
    18.5,
    materials,
    graph,
    isSoftwareGl,
    maxAniso,
    Math.atan2(-48.5 - testPdX, 29.5 - testPdZ),
  );
  root.add(testPdMeter);

  const testPdDownBv = createGateValve(
    'test_pd_down_bv',
    'Test PD Meter Downstream Manual Valve',
    new THREE.Vector3(testPdX, 0.28, testPdZ + 0.85),
    new THREE.Vector3(0, 0, 1),
    0.095,
    materials,
    graph,
    isSoftwareGl,
    'blue',
  );
  root.add(testPdDownBv);

  const testPdBypass = createGateValve(
    'test_pd_bypass',
    'Test PD Meter Manual Bypass Valve',
    new THREE.Vector3(testPdX - 0.8, 0.28, testPdZ),
    new THREE.Vector3(0, 0, 1),
    0.085,
    materials,
    graph,
    isSoftwareGl,
    'yellow',
  );
  root.add(testPdBypass);

  // Test Oil Control Valve Train directly downstream on the EXACT SAME alignment (X = -26.25, +Z)
  const testOilTrain = buildValveTrainWithBypass(
    'test_oil_train',
    'Test Oil Control Train',
    new THREE.Vector3(testPdX, 0.28, 0.75),
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(-0.8, 0, 0),
    0.095,
    'oil',
    'ATO',
    materials,
    graph,
    root,
    isSoftwareGl,
    maxAniso,
  );

  // Feed rear bottom oil out cleanly around X=-25.68 (clear of rear platform edge -25.35) into north entry of inline PD Meter
  graph.addPipe({
    id: 'pipe_test_oil_to_pd_tee',
    label: 'Test Rear Bottom Oil -> Inline PD Meter Entry',
    fromNozzleId: 'sep_test_oil_out',
    toNozzleId: 'test_pd_entry_tee_in',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(sepTestOil.x, 0.28, sepTestOil.z),
      new THREE.Vector3(-25.68, 0.28, sepTestOil.z),
      new THREE.Vector3(-25.68, 0.28, testPdZ - 2.05),
      new THREE.Vector3(testPdX, 0.28, testPdZ - 2.05),
    ],
  });
  graph.addPipe({
    id: 'pipe_test_pd_p1',
    label: 'PD Entry Tee to Up Valve',
    fromNozzleId: 'test_pd_entry_tee_main',
    toNozzleId: 'test_pd_up_bv_in',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_test_pd_p2',
    label: 'PD Up Valve to Meter',
    fromNozzleId: 'test_pd_up_bv_out',
    toNozzleId: 'test_pd_meter_in',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_test_pd_p3',
    label: 'PD Meter to Down Valve',
    fromNozzleId: 'test_pd_meter_out',
    toNozzleId: 'test_pd_down_bv_in',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_test_pd_p4',
    label: 'PD Down Valve to Exit Tee',
    fromNozzleId: 'test_pd_down_bv_out',
    toNozzleId: 'test_pd_exit_tee_main',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_test_pd_byp_in',
    label: 'Test PD Bypass Inlet',
    fromNozzleId: 'test_pd_entry_tee_byp',
    toNozzleId: 'test_pd_bypass_in',
    radius: 0.085,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(testPdX - 0.8, 0.28, testPdZ - 1.5)],
  });
  graph.addPipe({
    id: 'pipe_test_pd_byp_out',
    label: 'Test PD Bypass Outlet',
    fromNozzleId: 'test_pd_bypass_out',
    toNozzleId: 'test_pd_exit_tee_byp',
    radius: 0.085,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(testPdX - 0.8, 0.28, testPdZ + 1.5)],
  });
  graph.addPipe({
    id: 'pipe_test_pd_to_train',
    label: 'Inline PD Meter Exit to Test Oil Valve Train',
    fromNozzleId: 'test_pd_exit_tee_out',
    toNozzleId: testOilTrain.entryNozzleId,
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_test_train_to_sep1',
    label: 'Test Oil Train -> Under Walkway -> S1 Merge Tee',
    fromNozzleId: testOilTrain.exitNozzleId,
    toNozzleId: 'sep1_inlet_merge_tee_from_test',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(testPdX, 0.28, 5.15),
      new THREE.Vector3(-25.05, 0.28, 5.15),
      new THREE.Vector3(-25.05, 0.56, 5.15),
      new THREE.Vector3(-24.05, 0.56, 5.15),
      new THREE.Vector3(-24.05, 0.28, 5.15),
      new THREE.Vector3(-15.55, 0.28, 5.15),
      new THREE.Vector3(-15.55, 0.56, 5.15),
      new THREE.Vector3(-13.7, 0.56, 5.15),
      new THREE.Vector3(-13.7, 0.28, 5.15),
      new THREE.Vector3(sepLanes.sep_1.inletX, 0.28, 5.15),
    ],
  });

  // S1 Oil Control Valve Train mounted on LEFT (-X) side of S1 -> under walkway -> S2 Manway-End Inlet
  const sep1OilTrain = buildValveTrainWithBypass(
    'sep1_oil_train',
    'S1 Oil Control Train',
    new THREE.Vector3(sepLanes.sep_1.oilX, 0.28, 0.35),
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(-0.8, 0, 0),
    0.11,
    'oil',
    'ATO',
    materials,
    graph,
    root,
    isSoftwareGl,
    maxAniso,
  );
  graph.addPipe({
    id: 'pipe_sep1_oil_to_train',
    label: 'S1 Rear Bottom Oil -> Left Side Oil Valve Train',
    fromNozzleId: 'sep_1_oil_out',
    toNozzleId: sep1OilTrain.entryNozzleId,
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(sep1Oil.x, 0.28, sep1Oil.z),
      new THREE.Vector3(sepLanes.sep_1.oilX, 0.28, sep1Oil.z),
    ],
  });
  graph.addPipe({
    id: 'pipe_sep1_train_to_sep2',
    label: 'S1 Oil Train -> Under Walkway -> S2 Manway-End Oil Inlet',
    fromNozzleId: sep1OilTrain.exitNozzleId,
    toNozzleId: 'sep_2_inlet',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(sepLanes.sep_1.oilX, 0.28, 5.15),
      new THREE.Vector3(-3.55, 0.28, 5.15),
      new THREE.Vector3(-3.55, 0.56, 5.15),
      new THREE.Vector3(-1.7, 0.56, 5.15),
      new THREE.Vector3(-1.7, 0.28, 5.15),
      new THREE.Vector3(sepLanes.sep_2.inletX, 0.28, 5.15),
      new THREE.Vector3(sepLanes.sep_2.inletX, 0.28, riserZ),
      new THREE.Vector3(sepLanes.sep_2.inletX, sep2In.y, riserZ),
      new THREE.Vector3(sep2In.x, sep2In.y, riserZ),
    ],
  });

  // S2 Oil Control Valve Train mounted on LEFT (-X) side of S2 -> under walkway -> Riser to S3 Manway-End Inlet
  const sep2OilTrain = buildValveTrainWithBypass(
    'sep2_oil_train',
    'S2 Oil Control Train',
    new THREE.Vector3(sepLanes.sep_2.oilX, 0.28, 0.35),
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(-0.8, 0, 0),
    0.11,
    'oil',
    'ATO',
    materials,
    graph,
    root,
    isSoftwareGl,
    maxAniso,
  );
  graph.addPipe({
    id: 'pipe_sep2_oil_to_train',
    label: 'S2 Rear Bottom Oil -> Left Side Oil Valve Train',
    fromNozzleId: 'sep_2_oil_out',
    toNozzleId: sep2OilTrain.entryNozzleId,
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(sep2Oil.x, 0.28, sep2Oil.z),
      new THREE.Vector3(sepLanes.sep_2.oilX, 0.28, sep2Oil.z),
    ],
  });
  graph.addPipe({
    id: 'pipe_sep2_train_to_sep3',
    label: 'S2 Oil Train -> Under Walkway -> S3 (5m) Manway-End Oil Inlet',
    fromNozzleId: sep2OilTrain.exitNozzleId,
    toNozzleId: 'sep_3_inlet',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(sepLanes.sep_2.oilX, 0.28, 5.15),
      new THREE.Vector3(9.65, 0.28, 5.15),
      new THREE.Vector3(9.65, 0.56, 5.15),
      new THREE.Vector3(10.85, 0.56, 5.15),
      new THREE.Vector3(10.85, 0.28, 5.15),
      new THREE.Vector3(sepLanes.sep_3.inletX, 0.28, 5.15),
      new THREE.Vector3(sepLanes.sep_3.inletX, 0.28, riserZ),
      new THREE.Vector3(sepLanes.sep_3.inletX, sep3In.y, riserZ),
      new THREE.Vector3(sep3In.x, sep3In.y, riserZ),
    ],
  });

  // S3 Rear Bottom Oil -> Left Side -> Under Walkway -> Pumps Oil Suction Header
  graph.addPipe({
    id: 'pipe_sep3_oil_to_pumps',
    label: 'S3 Rear Bottom Oil -> Left Side -> Under Walkway -> Pumps Suction Header',
    fromNozzleId: 'sep_3_oil_out',
    toNozzleId: 'pumps_oil_suction_hdr_from_sep3',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(sep3Oil.x, 0.28, sep3Oil.z),
      new THREE.Vector3(sepLanes.sep_3.oilX, 0.28, sep3Oil.z),
      new THREE.Vector3(sepLanes.sep_3.oilX, 0.28, 5.8),
    ],
  });

  // === 6. TOP GAS LINES -> RIGHT SIDE (+X) -> UNDER WALKWAY -> FRONT GAS TRAINS (Z = 10.2) -> SCRUBBER & HIGH FLARE ===
  createTeeNode(
    'gas_to_scrubber_hdr',
    'Gas Split Header (Scrubber & High Flare)',
    new THREE.Vector3(12, 0.34, -13.2),
    0.13,
    materials.pipeGas,
    graph,
    root,
    ['from_seps', 'to_scrubber', 'to_high_flare'],
  );
  graph.addPipe({
    id: 'pipe_gas_hdr_to_scrubber',
    label: 'Gas Header Branch to Scrubber Inlet',
    labelAr: 'أنبوب الغاز نحو السكربر',
    fromAr: 'مجمع غاز العازلات (Test / S1 / S2)',
    toAr: 'السكربر (Scrubber)',
    fromNozzleId: 'gas_to_scrubber_hdr_to_scrubber',
    toNozzleId: 'scrubber_gas_in',
    radius: 0.13,
    fluidType: 'gas',
    waypoints: [
      new THREE.Vector3(24.0, 0.34, -13.2),
      new THREE.Vector3(24.0, 0.34, -3.5),
      new THREE.Vector3(24.0, 2.875, -3.5),
    ],
  });
  graph.addPipe({
    id: 'pipe_gas_hdr_to_high_flare',
    label: 'Gas Header Branch to High Flare Header',
    labelAr: 'أنبوب الغاز نحو الفلير العالي (High Flare)',
    fromAr: 'مجمع غاز العازلات (Test / S1 / S2)',
    toAr: 'الناقل الرئيسي للفلير العالي (High Flare)',
    fromNozzleId: 'gas_to_scrubber_hdr_to_high_flare',
    toNozzleId: 'high_flare_hdr_from_sources',
    radius: 0.12,
    fluidType: 'gas',
    waypoints: [
      new THREE.Vector3(12.0, 0.34, -15.2),
    ],
  });

  const gasSources = [
    { sepId: 'sep_test' as const, gasX: sepLanes.sep_test.gasX },
    { sepId: 'sep_1' as const, gasX: sepLanes.sep_1.gasX },
    { sepId: 'sep_2' as const, gasX: sepLanes.sep_2.gasX },
  ];

  const gasCvIds: Record<string, string> = {};
  for (const gs of gasSources) {
    const gNoz = getNozPos(`${gs.sepId}_gas_out`);
    // Gas Control Valve Train mounted on RIGHT (+X) side of its separator running parallel toward manway/walkway
    const train = buildValveTrainWithBypass(
      `${gs.sepId}_gas_train`,
      `${gs.sepId.toUpperCase()} Gas Control Train`,
      new THREE.Vector3(gs.gasX, 0.34, 0.35),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0.8, 0, 0),
      0.095,
      'gas',
      'ATC',
      materials,
      graph,
      root,
      isSoftwareGl,
      maxAniso,
    );
    gasCvIds[gs.sepId] = train.controlValveId;

    // Exit top -> RIGHT (+X) -> drop to ground -> enter rear of right-side Gas Valve Train
    graph.addPipe({
      id: `pipe_${gs.sepId}_gas_to_train`,
      label: `${gs.sepId} Top Gas -> Right Side Gas Valve Train`,
      fromNozzleId: `${gs.sepId}_gas_out`,
      toNozzleId: train.entryNozzleId,
      radius: 0.095,
      fluidType: 'gas',
      waypoints: [
        new THREE.Vector3(gNoz.x, gNoz.y + 0.36, gNoz.z),
        new THREE.Vector3(gs.gasX, gNoz.y + 0.36, gNoz.z),
        new THREE.Vector3(gs.gasX, gNoz.y + 0.36, -1.65),
        new THREE.Vector3(gs.gasX, 0.34, -1.65),
      ],
    });
    // Exit right-side gas train -> straight south under walkway -> hop oil corridor (Y=0.62) -> elevated east collector (Z=9.55, Y=0.72) -> X=18.8 -> scrubber header
    graph.addPipe({
      id: `pipe_${gs.sepId}_gas_train_to_hdr`,
      label: `${gs.sepId} Gas Train -> Under Walkway -> Scrubber Header`,
      fromNozzleId: train.exitNozzleId,
      toNozzleId: 'gas_to_scrubber_hdr_from_seps',
      radius: 0.095,
      fluidType: 'gas',
      waypoints: [
        new THREE.Vector3(gs.gasX, 0.34, 4.7),
        new THREE.Vector3(gs.gasX, 0.62, 4.7),
        new THREE.Vector3(gs.gasX, 0.62, 6.8),
        new THREE.Vector3(gs.gasX, 0.34, 6.8),
        new THREE.Vector3(gs.gasX, 0.34, 9.55),
        new THREE.Vector3(gs.gasX, 0.72, 9.55),
        new THREE.Vector3(18.8, 0.72, 9.55),
        new THREE.Vector3(18.8, 0.34, 9.55),
        new THREE.Vector3(18.8, 0.34, -13.2),
      ],
    });
  }

  // Scrubber (+Z nozzle at (24, 4.525, 1.39)) -> descends to ground -> Pumps Gas CV (ATO) at (20.7, 0.34, 3.6)
  graph.addPipe({
    id: 'pipe_scrubber_to_pumps_gas',
    label: 'Scrubber Gas to Pumps Fuel Control Valve',
    fromNozzleId: 'scrubber_gas_pump_out',
    toNozzleId: pumpGasSupplyEntryNozzleId,
    radius: 0.08,
    fluidType: 'gas',
    waypoints: [
      new THREE.Vector3(24.0, 4.525, 4.2),
      new THREE.Vector3(26.2, 4.525, 4.2),
      new THREE.Vector3(26.2, 0.34, 4.2),
    ],
  });

  // === 7. GROUND-LEVEL FLARE HEADERS -> WATER SEAL DRUM (Z = -78) -> DISTANT FLARES (Z = -102) ===
  createTeeNode(
    'high_flare_hdr',
    'High Flare Header',
    new THREE.Vector3(34.0, 0.34, -15.2),
    0.15,
    materials.pipeFlare,
    graph,
    root,
    ['from_sources', 'to_flare'],
  );
  graph.addPipe({
    id: 'pipe_high_flare_hdr_to_stack',
    label: 'High Flare Header to Water Seal Drum (Underground Under Roads)',
    fromNozzleId: 'high_flare_hdr_to_flare',
    toNozzleId: 'water_seal_hi_in',
    radius: 0.15,
    fluidType: 'flare',
    waypoints: [
      new THREE.Vector3(34.0, 0.34, -30.5),
      new THREE.Vector3(34.0, -0.35, -30.5),
      new THREE.Vector3(34.0, -0.35, -37.2),
      new THREE.Vector3(34.0, 0.34, -37.2),
      new THREE.Vector3(34.0, 0.34, -56.5),
      new THREE.Vector3(34.0, -0.35, -56.5),
      new THREE.Vector3(34.0, -0.35, -63.5),
      new THREE.Vector3(34.0, 0.34, -63.5),
      new THREE.Vector3(34.0, 0.34, -76.2),
      new THREE.Vector3(34.0, 1.95, -76.2),
    ],
  });
  graph.addPipe({
    id: 'pipe_water_seal_hi_to_flare',
    label: 'Water Seal Drum to Distant High Flare Stack',
    fromNozzleId: 'water_seal_hi_out',
    toNozzleId: 'high_flare_in',
    radius: 0.15,
    fluidType: 'flare',
    waypoints: [
      new THREE.Vector3(34.0, 2.75, -79.2),
      new THREE.Vector3(34.0, 0.34, -79.2),
      new THREE.Vector3(34.0, 0.34, -101.65),
      new THREE.Vector3(34.0, 0.55, -101.65),
    ],
  });

  // Scrubber Top Excess Gas -> Overhead clearance (Y = 1.00m) to Low Flare Header (Y = 0.34, Z = -17.4)
  graph.addPipe({
    id: 'pipe_scrubber_top_to_low_flare',
    label: 'Scrubber Excess Gas to Low Flare',
    labelAr: 'أنبوب غاز الفائض من السكربر إلى الفلير المنخفض',
    fromAr: 'أعلى السكربر (Scrubber)',
    toAr: 'الناقل الرئيسي للفلير المنخفض (Low Flare)',
    fromNozzleId: 'scrubber_flare_top',
    toNozzleId: 'low_flare_hdr_from_sources',
    radius: 0.11,
    fluidType: 'flare',
    waypoints: [
      new THREE.Vector3(24.0, 6.2, 0.0),
      new THREE.Vector3(26.5, 6.2, 0.0),
      new THREE.Vector3(26.5, 1.0, 0.0),
      new THREE.Vector3(26.5, 1.0, -17.4),
      new THREE.Vector3(42.6, 1.0, -17.4),
      new THREE.Vector3(42.6, 0.34, -17.4),
      new THREE.Vector3(42.6, 0.34, -17.0),
    ],
  });

  // Sep Test / S1 / S2 PSV Discharges -> RIGHT side (+X) parallel with Gas -> under walkway -> hop cleanly at Y=0.90 -> High Flare Header
  const psvHighSpecs = [
    { sepId: 'sep_test' as const, psvX: sepLanes.sep_test.psvX },
    { sepId: 'sep_1' as const, psvX: sepLanes.sep_1.psvX },
    { sepId: 'sep_2' as const, psvX: sepLanes.sep_2.psvX },
  ];
  for (const ps of psvHighSpecs) {
    const pNoz = getNozPos(`${ps.sepId}_psv_out`);
    graph.addPipe({
      id: `pipe_${ps.sepId}_psv_to_high_flare`,
      label: `${ps.sepId}_psv Discharge -> Right Side -> Under Walkway -> High Flare Header`,
      fromNozzleId: `${ps.sepId}_psv_out`,
      toNozzleId: 'high_flare_hdr_from_sources',
      radius: 0.07,
      fluidType: 'flare',
      waypoints: [
        new THREE.Vector3(ps.psvX, pNoz.y, pNoz.z),
        new THREE.Vector3(ps.psvX, 0.3, pNoz.z),
        new THREE.Vector3(ps.psvX, 0.3, 4.7),
        new THREE.Vector3(ps.psvX, 0.9, 4.7),
        new THREE.Vector3(ps.psvX, 0.9, 6.95),
        new THREE.Vector3(19.6, 0.9, 6.95),
        new THREE.Vector3(19.6, 0.42, 6.95),
        new THREE.Vector3(19.6, 0.42, -15.2),
        new THREE.Vector3(34.0, 0.42, -15.2),
      ],
    });
  }

  // Low Flare Header (Y = 0.34, Z = -17.0 -> Water Seal Drum Z = -78 -> Distant Low Flare X = 46, Z = -102)
  createTeeNode(
    'low_flare_hdr',
    'Low Flare Header',
    new THREE.Vector3(43.0, 0.34, -17.0),
    0.13,
    materials.pipeFlare,
    graph,
    root,
    ['from_sources', 'to_flare'],
  );
  graph.addPipe({
    id: 'pipe_low_flare_hdr_to_stack',
    label: 'Low Flare Header to Water Seal Drum (Underground Under Roads)',
    fromNozzleId: 'low_flare_hdr_to_flare',
    toNozzleId: 'water_seal_lo_in',
    radius: 0.13,
    fluidType: 'flare',
    waypoints: [
      new THREE.Vector3(43.0, 0.34, -30.5),
      new THREE.Vector3(43.0, -0.35, -30.5),
      new THREE.Vector3(43.0, -0.35, -37.2),
      new THREE.Vector3(45.0, -0.35, -37.2),
      new THREE.Vector3(45.0, 0.34, -37.2),
      new THREE.Vector3(45.0, 0.34, -56.5),
      new THREE.Vector3(45.0, -0.35, -56.5),
      new THREE.Vector3(45.0, -0.35, -63.5),
      new THREE.Vector3(45.0, 0.34, -63.5),
      new THREE.Vector3(45.0, 0.34, -76.2),
      new THREE.Vector3(45.0, 1.95, -76.2),
    ],
  });
  graph.addPipe({
    id: 'pipe_water_seal_lo_to_flare',
    label: 'Water Seal Drum to Distant Low Flare Stack',
    fromNozzleId: 'water_seal_lo_out',
    toNozzleId: 'low_flare_in',
    radius: 0.13,
    fluidType: 'flare',
    waypoints: [
      new THREE.Vector3(45.0, 2.75, -79.2),
      new THREE.Vector3(46.0, 2.75, -79.2),
      new THREE.Vector3(46.0, 0.34, -79.2),
      new THREE.Vector3(46.0, 0.34, -101.65),
      new THREE.Vector3(46.0, 0.55, -101.65),
    ],
  });

  // S3 Gas -> RIGHT side (+X, clear of tower footing) -> under walkway -> hop cleanly at Y=0.62 -> Low Flare Header
  const sep3GasNoz = getNozPos('sep_3_gas_out');
  graph.addPipe({
    id: 'pipe_sep3_gas_to_low_flare',
    label: 'S3 Gas -> Right Side -> Under Walkway -> Low Flare Header',
    fromNozzleId: 'sep_3_gas_out',
    toNozzleId: 'low_flare_hdr_from_sources',
    radius: 0.105,
    fluidType: 'gas',
    waypoints: [
      new THREE.Vector3(sepLanes.sep_3.gasX, sep3GasNoz.y, sep3GasNoz.z),
      new THREE.Vector3(sepLanes.sep_3.gasX, 0.3, sep3GasNoz.z),
      new THREE.Vector3(sepLanes.sep_3.gasX, 0.3, 4.7),
      new THREE.Vector3(sepLanes.sep_3.gasX, 0.62, 4.7),
      new THREE.Vector3(sepLanes.sep_3.gasX, 0.62, 6.45),
      new THREE.Vector3(20.4, 0.62, 6.45),
      new THREE.Vector3(20.4, 0.34, 6.45),
      new THREE.Vector3(20.4, 0.34, -17.0),
      new THREE.Vector3(42.2, 0.34, -17.0),
    ],
  });

  // S3 PSV -> RIGHT side (+X, parallel beside S3 Gas) -> under walkway -> hop cleanly at Y=0.90 -> Low Flare Header
  const sep3PsvNoz = getNozPos('sep_3_psv_out');
  graph.addPipe({
    id: 'pipe_sep3_psv_to_low_flare',
    label: 'S3 PSV Discharge -> Right Side -> Under Walkway -> Low Flare Header',
    fromNozzleId: 'sep_3_psv_out',
    toNozzleId: 'low_flare_hdr_from_sources',
    radius: 0.07,
    fluidType: 'flare',
    waypoints: [
      new THREE.Vector3(sepLanes.sep_3.psvX, sep3PsvNoz.y, sep3PsvNoz.z),
      new THREE.Vector3(sepLanes.sep_3.psvX, 0.3, sep3PsvNoz.z),
      new THREE.Vector3(sepLanes.sep_3.psvX, 0.3, 4.7),
      new THREE.Vector3(sepLanes.sep_3.psvX, 0.9, 4.7),
      new THREE.Vector3(sepLanes.sep_3.psvX, 0.9, 7.0),
      new THREE.Vector3(21.1, 0.9, 7.0),
      new THREE.Vector3(21.1, 0.42, 7.0),
      new THREE.Vector3(21.1, 0.42, -16.8),
      new THREE.Vector3(42.5, 0.42, -16.8),
    ],
  });

  graph.addPipe({
    id: 'pipe_pumps_exhaust_to_low_flare',
    label: 'Pumps Exhaust to Low Flare Header',
    fromNozzleId: 'pumps_gas_exhaust_hdr_to_low_flare',
    toNozzleId: 'low_flare_hdr_from_sources',
    radius: 0.075,
    fluidType: 'flare',
    waypoints: [
      new THREE.Vector3(34.6, 2.45, -17.8),
      new THREE.Vector3(43.0, 2.45, -17.8),
      new THREE.Vector3(43.0, 0.34, -17.8),
      new THREE.Vector3(43.0, 0.34, -17.0),
    ],
  });

  // === 8. WATER DRAIN PIPES -> UNDER ELEVATED WALKWAY -> FRONT PARALLEL HEADER (Z = 6.35, Y = 0.28) -> SUMP PIT ===
  const waterHdrZ = 6.35;
  createTeeNode(
    'water_drain_hdr',
    'Water Drain Header to المُعدة',
    new THREE.Vector3(17.2, 0.28, waterHdrZ),
    0.085,
    materials.pipeWater,
    graph,
    root,
    ['from_vessels', 'to_sump'],
  );
  graph.addPipe({
    id: 'pipe_drain_hdr_to_sump',
    label: 'Drain Header to المُعدة',
    fromNozzleId: 'water_drain_hdr_to_sump',
    toNozzleId: 'sump_pit_in',
    radius: 0.085,
    fluidType: 'water',
    waypoints: [
      new THREE.Vector3(17.2, 0.28, 9.0),
      new THREE.Vector3(12.5, 0.28, 9.0),
    ],
  });

  // Scrubber Bottom Drain -> Manual Valve -> Drain Header at Z = 6.35 (clear east of pump gas line X = 26.2)
  const scrubberDrainVal = createGateValve(
    'scrubber_drain_valve',
    'Scrubber Manual Drain Valve',
    new THREE.Vector3(26.2, 0.28, -1.6),
    new THREE.Vector3(1, 0, 0),
    0.07,
    materials,
    graph,
    isSoftwareGl,
    'blue',
  );
  root.add(scrubberDrainVal);
  graph.addPipe({
    id: 'pipe_scrubber_drain_to_val',
    label: 'Scrubber Bottom to Drain Valve',
    fromNozzleId: 'scrubber_drain_bot',
    toNozzleId: 'scrubber_drain_valve_in',
    radius: 0.07,
    fluidType: 'water',
    waypoints: [
      new THREE.Vector3(24.0, 0.28, 0.0),
      new THREE.Vector3(24.0, 0.28, -1.6),
    ],
  });
  graph.addPipe({
    id: 'pipe_scrubber_val_to_hdr',
    label: 'Scrubber Drain Valve to Drain Header',
    fromNozzleId: 'scrubber_drain_valve_out',
    toNozzleId: 'water_drain_hdr_from_vessels',
    radius: 0.07,
    fluidType: 'water',
    waypoints: [
      new THREE.Vector3(27.2, 0.28, -1.6),
      new THREE.Vector3(27.2, 0.28, waterHdrZ),
      new THREE.Vector3(22.0, 0.28, waterHdrZ),
      new THREE.Vector3(22.0, 0.72, waterHdrZ),
      new THREE.Vector3(18.0, 0.72, waterHdrZ),
      new THREE.Vector3(18.0, 0.28, waterHdrZ),
    ],
  });

  // Horizontal separator water drains run straight south (+Z) UNDER ManwayElevatedWalkway, hop cleanly over oil corridor (Z=5.15), pass manual valve (Z=5.95), join Z=6.35 header
  const drainSpecs = [
    { sepId: 'sep_test', drainX: -23.75 },
    { sepId: 'sep_1', drainX: -11.75 },
    { sepId: 'sep_2', drainX: 0.25 },
    { sepId: 'sep_3', drainX: 12.15 },
  ];
  for (const ds of drainSpecs) {
    const wdNoz = getNozPos(`${ds.sepId}_water_drain`);
    const dv = createGateValve(
      `${ds.sepId}_drain_valve`,
      `${ds.sepId.toUpperCase()} Manual Water Drain Valve`,
      new THREE.Vector3(ds.drainX, 0.28, 5.95),
      new THREE.Vector3(0, 0, 1),
      0.07,
      materials,
      graph,
      isSoftwareGl,
      'blue',
    );
    root.add(dv);

    graph.addPipe({
      id: `pipe_${ds.sepId}_drain_to_val`,
      label: `${ds.sepId} Water Drain -> Under Walkway -> Drain Valve`,
      fromNozzleId: `${ds.sepId}_water_drain`,
      toNozzleId: `${ds.sepId}_drain_valve_in`,
      radius: 0.07,
      fluidType: 'water',
      waypoints: [
        new THREE.Vector3(wdNoz.x, 0.28, wdNoz.z),
        new THREE.Vector3(ds.drainX, 0.28, wdNoz.z),
        new THREE.Vector3(ds.drainX, 0.28, 4.75),
        new THREE.Vector3(ds.drainX, 0.62, 4.75),
        new THREE.Vector3(ds.drainX, 0.62, 5.55),
        new THREE.Vector3(ds.drainX, 0.28, 5.55),
      ],
    });
    graph.addPipe({
      id: `pipe_${ds.sepId}_val_to_hdr`,
      label: `${ds.sepId} Drain Valve to Front المُعدة Header`,
      fromNozzleId: `${ds.sepId}_drain_valve_out`,
      toNozzleId: 'water_drain_hdr_from_vessels',
      radius: 0.07,
      fluidType: 'water',
      waypoints: [
        new THREE.Vector3(ds.drainX, 0.28, waterHdrZ),
      ],
    });
  }

  // === 9. CONTROLLERS (OIL LEVEL CONTROLLERS ON REAR -Z HEAD + 4150K PRESSURE STANDS BESIDE RIGHT-SIDE GAS TRAINS) ===
  const pcStandBindings = [
    {
      id: 'pc_test_4150k',
      model: 'FISHER 4150K',
      pos: new THREE.Vector3(sepLanes.sep_test.psvX + 0.85, 0, 0.35),
      standH: 1.35,
      targetCvSig: `${gasCvIds['sep_test']}_sig`,
    },
    {
      id: 'pc_sep1_4150k',
      model: 'FISHER 4150K',
      pos: new THREE.Vector3(sepLanes.sep_1.psvX + 0.85, 0, 0.35),
      standH: 1.35,
      targetCvSig: `${gasCvIds['sep_1']}_sig`,
    },
    {
      id: 'pc_sep2_4150k',
      model: 'FISHER 4150K',
      pos: new THREE.Vector3(sepLanes.sep_2.psvX + 0.85, 0, 0.35),
      standH: 1.35,
      targetCvSig: `${gasCvIds['sep_2']}_sig`,
    },
  ];

  for (const pcb of pcStandBindings) {
    const stand = createControllerStand(
      pcb.id,
      pcb.model,
      pcb.pos,
      materials,
      graph,
      isSoftwareGl,
      maxAniso,
      pcb.standH,
    );
    root.add(stand);
  }

  const allControllerLinks = [
    { id: 'lc_test_2502', model: 'FISHER 2502', targetCvSig: `${testOilTrain.controlValveId}_sig` },
    { id: 'lc_sep1_2503', model: 'FISHER 2503', targetCvSig: `${sep1OilTrain.controlValveId}_sig` },
    { id: 'lc_sep2_2502', model: 'FISHER 2502', targetCvSig: `${sep2OilTrain.controlValveId}_sig` },
    { id: 'lc_sep3_12813', model: 'MASONEILAN 12813', targetCvSig: 'pumps_gas_cv_sig' },
    ...pcStandBindings.map((p) => ({ id: p.id, model: p.model, targetCvSig: p.targetCvSig })),
  ];

  for (const cl of allControllerLinks) {
    const airNoz = graph.getNozzle(`${cl.id}_air_in`);
    const sigOutNoz = graph.getNozzle(`${cl.id}_sig_out`);
    const cvNozzle = graph.getNozzle(cl.targetCvSig);

    if (airNoz) {
      const airHeaderZ = -6.8;
      graph.addPipe({
        id: `pipe_air_to_${cl.id}`,
        label: `20 psi Air Supply to ${cl.model}`,
        fromNozzleId: instAirHeaderOutId,
        toNozzleId: `${cl.id}_air_in`,
        radius: 0.016,
        fluidType: 'air',
        waypoints: [
          new THREE.Vector3(-43.0, 0.49, 35.2),
          new THREE.Vector3(-43.0, -0.35, 35.2),
          new THREE.Vector3(-36.5, -0.35, 35.2),
          new THREE.Vector3(-36.5, 0.49, airHeaderZ),
          new THREE.Vector3(airNoz.worldPos.x, 0.49, airHeaderZ),
          new THREE.Vector3(airNoz.worldPos.x, 0.49, airNoz.worldPos.z),
        ],
      });
    }

    if (sigOutNoz && cvNozzle) {
      const sigY = 0.85;
      if (cl.id === 'lc_sep3_12813') {
        const ruhrGasAirVal = createGateValve(
          'ruhr_gas_air_valve',
          'صمام تحويل هواء الغازيات نحو الروهر',
          new THREE.Vector3(23.0, sigY, 3.6),
          new THREE.Vector3(1, 0, 0),
          0.024,
          materials,
          graph,
          isSoftwareGl,
          'yellow',
        );
        root.add(ruhrGasAirVal);

        tags.push({
          id: 'ruhr_gas_air_valve',
          nameAr: 'صمام تحويل هواء الغازيات ع الروهر',
          nameEn: 'Ruhr / Gas Pumps Selector Air Valve',
          category: 'valve',
          focusTarget: new THREE.Vector3(23.0, 1.0, 3.6),
          focusDistance: 4.5,
        });

        // Branch Roher pneumatic air line directly at the exact junction of ruhr_gas_air_valve (23.0, sigY, 3.6)
        const airTeePos = new THREE.Vector3(23.0, sigY, 3.6);
        const airTeeCollar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12),
          materials.brass,
        );
        airTeeCollar.position.set(airTeePos.x, airTeePos.y + 0.08, airTeePos.z);
        root.add(airTeeCollar);

        graph.registerNozzle({
          id: 'ruhr_air_divert_tee_to_roher',
          ownerId: 'ruhr_gas_air_valve',
          label: 'Roher Pneumatic Air Branch at Selector Valve',
          worldPos: new THREE.Vector3(airTeePos.x, airTeePos.y, airTeePos.z),
          direction: new THREE.Vector3(0, 1, 0),
          radius: 0.028,
        });

        // Split brass tee between the two Ruhr pneumatic control valves (Production & Recycle)
        const rSplitPos = new THREE.Vector3(39.0, 1.42, 10.7);
        createTeeNode(
          'roher_air_split_tee',
          'Ruhr Pneumatic Air Split Tee (Production & Recycle)',
          rSplitPos,
          0.032,
          materials.brass,
          graph,
          root,
          ['in', 'to_prod', 'to_recycle'],
        );

        graph.addPipe({
          id: 'pipe_sig_lc_sep3_to_ruhr_air_v',
          label: 'S3 12813 Signal -> Ruhr Selector Valve',
          fromNozzleId: `${cl.id}_sig_out`,
          toNozzleId: 'ruhr_gas_air_valve_in',
          radius: 0.013,
          fluidType: 'pneumatic_signal',
          waypoints: [
            new THREE.Vector3(sigOutNoz.worldPos.x, 5.2, sigOutNoz.worldPos.z),
            new THREE.Vector3(16.1, 5.2, sigOutNoz.worldPos.z),
            new THREE.Vector3(16.1, sigY, sigOutNoz.worldPos.z),
            new THREE.Vector3(16.1, sigY, 3.6),
          ],
        });
        graph.addPipe({
          id: 'pipe_sig_ruhr_air_v_to_cv',
          label: 'Ruhr Selector Valve -> Pumps Gas CV Positioner',
          fromNozzleId: 'ruhr_gas_air_valve_out',
          toNozzleId: cl.targetCvSig,
          radius: 0.013,
          fluidType: 'pneumatic_signal',
          waypoints: [
            new THREE.Vector3(25.3, sigY, 3.6),
            new THREE.Vector3(25.3, sigY, cvNozzle.worldPos.z),
          ],
        });
        // Elevated S3 (12813) pneumatic control signal line feeding the Ruhr split tee -> BOTH opposing Ruhr pneumatic valves
        graph.addPipe({
          id: 'pipe_air_to_roher_pneumatic',
          label: 'S3 12813 Pneumatic Signal -> Ruhr Split Tee',
          fromNozzleId: 'ruhr_air_divert_tee_to_roher',
          toNozzleId: 'roher_air_split_tee_in',
          radius: 0.018,
          fluidType: 'pneumatic_signal',
          waypoints: [
            new THREE.Vector3(airTeePos.x, 1.42, airTeePos.z),
            new THREE.Vector3(airTeePos.x, 1.42, 10.7),
          ],
        });
        graph.addPipe({
          id: 'pipe_air_to_roher_prod_cv',
          label: 'S3 12813 Signal -> Roher 4" Production CV (ATO)',
          fromNozzleId: 'roher_air_split_tee_to_prod',
          toNozzleId: 'roher_pneumatic_valve_sig',
          radius: 0.015,
          fluidType: 'pneumatic_signal',
          waypoints: [
            new THREE.Vector3(39.0, 1.42, 9.2),
          ],
        });
        graph.addPipe({
          id: 'pipe_air_to_roher_recycle_cv',
          label: 'S3 12813 Signal -> Roher 4" Recycle CV (ATC)',
          fromNozzleId: 'roher_air_split_tee_to_recycle',
          toNozzleId: 'roher_recycle_cv_sig',
          radius: 0.015,
          fluidType: 'pneumatic_signal',
          waypoints: [
            new THREE.Vector3(39.0, 1.42, 12.2),
          ],
        });
      } else {
        graph.addPipe({
          id: `pipe_sig_${cl.id}`,
          label: `3-15 psi Signal: ${cl.model} -> Positioner`,
          fromNozzleId: `${cl.id}_sig_out`,
          toNozzleId: cl.targetCvSig,
          radius: 0.013,
          fluidType: 'pneumatic_signal',
          waypoints: [
            new THREE.Vector3(sigOutNoz.worldPos.x, sigY, sigOutNoz.worldPos.z),
            new THREE.Vector3(cvNozzle.worldPos.x, sigY, sigOutNoz.worldPos.z),
            new THREE.Vector3(cvNozzle.worldPos.x, sigY, cvNozzle.worldPos.z),
          ],
        });
      }
    }
  }

  const verificationReport = graph.buildAllPipes(root, isSoftwareGl);

  const dynamicHandles: DynamicStationHandles = {
    separators: {
      sep_test: sepTest.userData.sepDynamic,
      sep_1: sep1.userData.sepDynamic,
      sep_2: sep2.userData.sepDynamic,
      sep_3: sep3.userData.sepDynamic,
    },
    controlValves: {},
    gateValves: {},
    gauges: [],
    pdMeters: [],
    pumps: [],
    sumpBaseY: 0.72,
    genExhaustOrigins: {},
    windsockArm,
    elecExteriorShell,
    elecRoom,
    instExteriorShell,
    tankPumpsDynamic,
    pipePaths: graph.getPipePaths(),
  };

  root.traverse((obj) => {
    if (obj.userData?.cvDynamic && obj.name) {
      dynamicHandles.controlValves[obj.name] = obj.userData.cvDynamic;
    }
    if (obj.userData?.gateValveDynamic && obj.name) {
      dynamicHandles.gateValves[obj.name] = obj.userData.gateValveDynamic;
    }
    if (obj.userData?.liveGauge) {
      dynamicHandles.gauges.push(obj.userData.liveGauge);
    }
    if (obj.userData?.pdMeterDynamic) {
      dynamicHandles.pdMeters.push(obj.userData.pdMeterDynamic);
    }
    if (obj.userData?.pumpPistonRef) {
      dynamicHandles.pumps.push(obj.userData.pumpPistonRef);
    }
    if (obj.userData?.sumpDynamic) {
      dynamicHandles.sumpLiquid = obj.userData.sumpDynamic.sumpLiquid;
      dynamicHandles.sumpBaseY = obj.userData.sumpDynamic.sumpBaseY;
      dynamicHandles.texsteamBody = obj.userData.sumpDynamic.texsteamBody;
    }
    if (obj.userData?.isDieselGroup) {
      dynamicHandles.dieselGroup = obj as THREE.Group;
    }
    if (obj.userData?.genExhaustInfo && dynamicHandles.genExhaustOrigins) {
      const info = obj.userData.genExhaustInfo as {
        id: 'a' | 'b';
        pos: { x: number; y: number; z: number };
      };
      dynamicHandles.genExhaustOrigins[info.id] = info.pos;
    }
    if (obj.userData?.roherRotor) {
      dynamicHandles.roherRotor = obj as THREE.Mesh;
    }
  });

  return {
    root,
    tags,
    flareHandle,
    dynamicHandles,
    nightLights,
    verificationReport,
  };
}
