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
import { EquipmentTag } from './types';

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

  const mx = -26;
  const mz = -20;

  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(9.0, 0.14, 19.5),
    materials.concrete,
  );
  pad.position.set(mx, 0.07, mz);
  pad.receiveShadow = true;
  tagInteractiveObject(pad, 'manifold');
  g.add(pad);

  const signTex = createNameplateTexture('MANIFOLD', '18 WELLS', '#0f172a', '#fbbf24', maxAniso);
  const signPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8),
    materials.steelStruct,
  );
  signPost.position.set(mx + 3.8, 1.1, mz + 8.6);
  tagInteractiveObject(signPost, 'manifold');
  g.add(signPost);

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 0.55),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  sign.position.set(mx + 3.8, 2.35, mz + 8.6);
  tagInteractiveObject(sign, 'manifold');
  g.add(sign);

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
  // - Test line at X = -24.0, Z = -9.8 heading South (+Z) directly toward Test Separator (crossing OVER S1 at Y = 1.24)
  const sep1OutValve = createGateValve(
    'manifold_to_sep1_valve',
    'Manifold to Sep 1 Valve',
    new THREE.Vector3(-21.2, 0.32, -11.5),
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
    new THREE.Vector3(-24.0, 0.32, -9.8),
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
      new THREE.Vector3(-24.0, testHeaderY, -10.3),
      new THREE.Vector3(-24.0, 0.32, -10.3),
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
): { pumpGasSupplyEntryNozzleId: string } {
  const g = new THREE.Group();
  g.name = 'PumpsAndExport';
  parent.add(g);

  const shedX = 24;
  const shedZ = 12.2;
  const shedW = 11.4;
  const shedD = 10.6;
  const roofH = 4.2;

  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(shedW, 0.18, shedD),
    materials.concrete,
  );
  slab.position.set(shedX, 0.09, shedZ);
  slab.receiveShadow = true;
  g.add(slab);

  for (const cx of [-shedW * 0.45, 0, shedW * 0.45]) {
    for (const cz of [-shedD * 0.45, shedD * 0.45]) {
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
  roof.rotation.z = -0.04;
  if (!isSoftwareGl) roof.castShadow = true;
  g.add(roof);

  const sucHeaderX = shedX - 4.4; // 19.6
  const disHeaderX = shedX + 4.4; // 28.4
  const gasHeaderX = shedX - 3.4; // 20.6

  createTeeNode(
    'pumps_oil_suction_hdr',
    'Pumps Oil Suction Header',
    new THREE.Vector3(sucHeaderX, 0.32, shedZ - 4.2),
    0.11,
    materials.pipeOil,
    graph,
    g,
    ['from_sep3', 'to_pumps'],
  );
  createTeeNode(
    'pumps_oil_discharge_hdr',
    'Pumps Oil Discharge Header',
    new THREE.Vector3(disHeaderX, 0.32, shedZ + 4.2),
    0.11,
    materials.pipeOil,
    graph,
    g,
    ['from_pumps', 'to_export'],
  );
  createTeeNode(
    'pumps_gas_supply_hdr',
    'Pumps Gas Drive Supply Header',
    new THREE.Vector3(gasHeaderX, 0.72, shedZ - 4.2),
    0.075,
    materials.pipeGas,
    graph,
    g,
    ['from_cv', 'to_pumps'],
  );
  createTeeNode(
    'pumps_gas_exhaust_hdr',
    'Pumps Gas Exhaust to Low Flare',
    new THREE.Vector3(shedX - 0.6, 2.45, shedZ - 4.4),
    0.075,
    materials.pipeFlare,
    graph,
    g,
    ['from_pumps', 'to_low_flare'],
  );

  const pumpDefs = [
    { id: 'pump_a', label: 'Reciprocating Pump A', z: shedZ - 3.6, active: true },
    { id: 'pump_b', label: 'Reciprocating Pump B (Standby)', z: shedZ - 1.4, active: false },
    { id: 'pump_c', label: 'Reciprocating Pump C', z: shedZ + 0.8, active: true },
  ];

  for (const pd of pumpDefs) {
    const pg = new THREE.Group();
    pg.name = pd.id;

    const skid = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.16, 1.15),
      materials.steelDark,
    );
    skid.position.set(shedX, 0.26, pd.z);
    pg.add(skid);

    const driveCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.95, 14),
      materials.actuatorGreen,
    );
    driveCyl.rotation.z = Math.PI / 2;
    driveCyl.position.set(shedX - 0.95, 0.72, pd.z);
    if (!isSoftwareGl) driveCyl.castShadow = true;
    pg.add(driveCyl);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.42, 0.46),
      materials.steelStruct,
    );
    frame.position.set(shedX - 0.05, 0.68, pd.z);
    pg.add(frame);

    const pistonRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.9, 8),
      materials.flangeSteel,
    );
    pistonRod.rotation.z = Math.PI / 2;
    pistonRod.position.set(shedX - 0.05, 0.72, pd.z);
    pg.add(pistonRod);

    const fluidEnd = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.62, 0.68),
      materials.valveBlue,
    );
    fluidEnd.position.set(shedX + 0.85, 0.7, pd.z);
    if (!isSoftwareGl) fluidEnd.castShadow = true;
    pg.add(fluidEnd);

    const pPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.22),
      new THREE.MeshBasicMaterial({
        map: createNameplateTexture(
          pd.id.toUpperCase().replace('_', ' '),
          pd.active ? 'GAS DRIVE' : 'STANDBY',
          '#0f172a',
          '#f8fafc',
          maxAniso,
        ),
      }),
    );
    pPlate.position.set(shedX, 0.98, pd.z + 0.36);
    pg.add(pPlate);

    tagInteractiveObject(pg, pd.id);
    const shortId = pd.id.replace('pump_', '') as 'a' | 'b' | 'c';
    pg.userData.pumpPistonRef = {
      id: shortId,
      pistonRod,
      baseX: shedX - 0.05,
    } as PumpPistonRef;
    g.add(pg);

    const sucPos = new THREE.Vector3(shedX + 0.55, 0.32, pd.z);
    const disPos = new THREE.Vector3(shedX + 1.35, 0.32, pd.z);
    const gasInPos = new THREE.Vector3(shedX - 1.2, 1.05, pd.z);
    const gasExPos = new THREE.Vector3(shedX - 0.85, 1.05, pd.z);

    graph.registerNozzle({
      id: `${pd.id}_oil_in`,
      ownerId: pd.id,
      label: `${pd.label} Suction`,
      worldPos: sucPos,
      direction: new THREE.Vector3(-1, 0, 0),
      radius: 0.08,
    });
    graph.registerNozzle({
      id: `${pd.id}_oil_out`,
      ownerId: pd.id,
      label: `${pd.label} Discharge`,
      worldPos: disPos,
      direction: new THREE.Vector3(1, 0, 0),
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
      new THREE.Vector3(sucHeaderX + 1.8, 0.32, pd.z),
      new THREE.Vector3(1, 0, 0),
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
      waypoints: [new THREE.Vector3(sucHeaderX, 0.32, pd.z)],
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
      waypoints: [new THREE.Vector3(disHeaderX, 0.32, pd.z)],
    });
    graph.addPipe({
      id: `pipe_${pd.id}_gas_in`,
      label: `${pd.label} Gas Supply`,
      fromNozzleId: 'pumps_gas_supply_hdr_to_pumps',
      toNozzleId: `${pd.id}_gas_in`,
      radius: 0.055,
      fluidType: 'gas',
      waypoints: [
        new THREE.Vector3(gasHeaderX, 0.72, pd.z),
        new THREE.Vector3(gasInPos.x, 0.72, pd.z),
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
        new THREE.Vector3(gasExPos.x, 2.45, pd.z),
        new THREE.Vector3(shedX - 0.6, 2.45, pd.z),
      ],
    });
  }

  // Roher Centrifugal Pump (Out of Service) inside shed front
  const roherZ = shedZ + 3.4;
  const roherGroup = new THREE.Group();
  roherGroup.name = 'roher_pump';
  const rSkid = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.16, 1.1),
    materials.outOfServiceOrange,
  );
  rSkid.position.set(shedX, 0.26, roherZ);
  roherGroup.add(rSkid);

  const rMotor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.85, 14),
    materials.electricMotorBlue,
  );
  rMotor.rotation.z = Math.PI / 2;
  rMotor.position.set(shedX - 0.6, 0.68, roherZ);
  roherGroup.add(rMotor);

  const rHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.45, 14),
    materials.outOfServiceOrange,
  );
  rHead.rotation.z = Math.PI / 2;
  rHead.position.set(shedX + 0.55, 0.68, roherZ);
  roherGroup.add(rHead);

  const rPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.26),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('ROHER PUMP', 'OUT OF SERVICE', '#7c2d12', '#fef08a', maxAniso),
    }),
  );
  rPlate.position.set(shedX, 1.12, roherZ + 0.4);
  roherGroup.add(rPlate);
  tagInteractiveObject(roherGroup, 'roher_pump');
  g.add(roherGroup);

  graph.registerNozzle({
    id: 'roher_pump_in',
    ownerId: 'roher_pump',
    label: 'Roher Pump Suction (Isolated)',
    worldPos: new THREE.Vector3(shedX + 0.35, 0.32, roherZ),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.08,
  });
  graph.registerNozzle({
    id: 'roher_pump_out',
    ownerId: 'roher_pump',
    label: 'Roher Pump Discharge (Isolated)',
    worldPos: new THREE.Vector3(shedX + 0.95, 0.32, roherZ),
    direction: new THREE.Vector3(1, 0, 0),
    radius: 0.08,
  });

  const roherValve = createGateValve(
    'roher_suction_valve',
    'Roher Pump Isolation Valve (Closed)',
    new THREE.Vector3(sucHeaderX + 1.8, 0.32, roherZ),
    new THREE.Vector3(1, 0, 0),
    0.08,
    materials,
    graph,
    isSoftwareGl,
    'red',
  );
  g.add(roherValve);

  graph.addPipe({
    id: 'pipe_roher_suc_a',
    label: 'Suction Header to Roher Valve',
    fromNozzleId: 'pumps_oil_suction_hdr_to_pumps',
    toNozzleId: 'roher_suction_valve_in',
    radius: 0.08,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(sucHeaderX, 0.32, roherZ)],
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
    label: 'Roher Discharge to Header',
    fromNozzleId: 'roher_pump_out',
    toNozzleId: 'pumps_oil_discharge_hdr_from_pumps',
    radius: 0.08,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(disHeaderX, 0.32, roherZ)],
  });

  // Scrubber Gas Outlet to Pumps Valve Train on ground sleepers (Y = 0.34, Z = 4.6)
  const pumpsGasTrain = buildValveTrainWithBypass(
    'pumps_gas_train',
    'Scrubber Gas to Pumps Train',
    new THREE.Vector3(gasHeaderX, 0.34, 4.6),
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(0.95, 0, 0),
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
      new THREE.Vector3(gasHeaderX, 0.34, 6.8),
      new THREE.Vector3(gasHeaderX, 0.72, 6.8),
    ],
  });

  // Export Metering System & Pipeline (+X right of Pumps Shed)
  const meterX = 35.0;
  const meterZ = shedZ + 4.2;
  const meterPad = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.16, 3.0),
    materials.concrete,
  );
  meterPad.position.set(meterX, 0.08, meterZ);
  meterPad.receiveShadow = true;
  g.add(meterPad);

  const exportMeter = createPDMeter(
    'export_metering_pd',
    'Export Metering System (PD Meter)',
    new THREE.Vector3(meterX, 0.32, meterZ),
    new THREE.Vector3(1, 0, 0),
    0.11,
    184920,
    64.0,
    materials,
    graph,
    isSoftwareGl,
    maxAniso,
  );
  g.add(exportMeter);

  const exportValve = createGateValve(
    'export_line_valve',
    'Export Isolation Valve',
    new THREE.Vector3(meterX + 2.8, 0.32, meterZ),
    new THREE.Vector3(1, 0, 0),
    0.11,
    materials,
    graph,
    isSoftwareGl,
    'blue',
  );
  g.add(exportValve);

  const exportMonument = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.7, 0.6),
    materials.concreteDark,
  );
  exportMonument.position.set(41.5, 0.35, meterZ);
  g.add(exportMonument);
  const expFlange = createFlangeMesh(0.11, new THREE.Vector3(1, 0, 0), materials);
  expFlange.position.set(41.5, 0.32, meterZ);
  g.add(expFlange);

  const expPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.42),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('EXPORT', 'TO PIPELINE', '#064e3b', '#ecfdf5', maxAniso),
    }),
  );
  expPlate.position.set(41.5, 1.35, meterZ);
  g.add(expPlate);

  graph.registerNozzle({
    id: 'export_pipeline_tiein',
    ownerId: 'export',
    label: 'Export Pipeline Tie-In',
    worldPos: new THREE.Vector3(41.5, 0.32, meterZ),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.11,
  });

  graph.addPipe({
    id: 'pipe_pumps_to_export_meter',
    label: 'Pumps Discharge to Metering System',
    fromNozzleId: 'pumps_oil_discharge_hdr_to_export',
    toNozzleId: 'export_metering_pd_in',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(disHeaderX, 0.32, meterZ)],
  });
  graph.addPipe({
    id: 'pipe_export_meter_to_valve',
    label: 'Metering System to Export Valve',
    fromNozzleId: 'export_metering_pd_out',
    toNozzleId: 'export_line_valve_in',
    radius: 0.11,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_export_valve_to_tiein',
    label: 'Export Valve to Pipeline',
    fromNozzleId: 'export_line_valve_out',
    toNozzleId: 'export_pipeline_tiein',
    radius: 0.11,
    fluidType: 'oil',
  });

  tags.push({
    id: 'pumps_shed',
    nameAr: 'سقيفة المضخات والتصدير',
    nameEn: 'Reciprocating Pumps & Metering',
    category: 'pump',
    focusTarget: new THREE.Vector3(shedX + 2, 1.2, shedZ),
    focusDistance: 15,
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
): string {
  const g = new THREE.Group();
  g.name = 'ElectricalAndCompressorsArea';
  parent.add(g);

  // 1. ELECTRICAL BUILDING (-45, 0, -2)
  const elecX = -45;
  const elecZ = -2;
  const bldgGroup = new THREE.Group();
  bldgGroup.name = 'elec_building';

  const bPad = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 0.2, 7.2),
    materials.concreteDark,
  );
  bPad.position.set(elecX, 0.1, elecZ);
  bPad.receiveShadow = true;
  bldgGroup.add(bPad);

  const bBody = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 3.6, 6.0),
    materials.buildingWall,
  );
  bBody.position.set(elecX, 2.0, elecZ);
  if (!isSoftwareGl) bBody.castShadow = true;
  bBody.receiveShadow = true;
  bldgGroup.add(bBody);

  const bRoof = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.24, 6.4),
    materials.steelDark,
  );
  bRoof.position.set(elecX, 3.92, elecZ);
  bldgGroup.add(bRoof);

  // Industrial double switchgear doors facing front (+Z)
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 2.4, 0.1),
    materials.steelStruct,
  );
  door.position.set(elecX - 1.5, 1.4, elecZ + 3.01);
  bldgGroup.add(door);

  // Glowing night windows on front & east facade
  for (const wx of [elecX + 0.6, elecX + 2.1]) {
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.9),
      materials.buildingWindow,
    );
    win.position.set(wx, 2.35, elecZ + 3.02);
    bldgGroup.add(win);
  }
  for (const wz of [elecZ - 1.2, elecZ + 1.2]) {
    const winE = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.9),
      materials.buildingWindow,
    );
    winE.rotation.y = Math.PI / 2;
    winE.position.set(elecX + 3.62, 2.35, wz);
    bldgGroup.add(winE);
  }

  // AC Chillers & Main MCC Step-down Transformer outside East wall
  for (const acZ of [elecZ - 1.5, elecZ + 1.5]) {
    const acUnit = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.1, 0.95),
      materials.controllerGrey,
    );
    acUnit.position.set(elecX + 3.92, 1.25, acZ);
    bldgGroup.add(acUnit);
  }
  const xfmr = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.6, 1.4),
    materials.steelDark,
  );
  xfmr.position.set(elecX - 2.4, 1.0, elecZ + 3.9);
  bldgGroup.add(xfmr);

  const elecPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.65),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('ELECTRICAL BLDG', 'MCC & SWITCHGEAR · 380V', '#0f172a', '#fde047', maxAniso),
    }),
  );
  elecPlate.position.set(elecX + 0.6, 3.35, elecZ + 3.04);
  bldgGroup.add(elecPlate);

  tagInteractiveObject(bldgGroup, 'elec_building');
  g.add(bldgGroup);

  tags.push({
    id: 'elec_building',
    nameAr: 'بناية الكهرباء ولوحات السيطرة',
    nameEn: 'Electrical Switchgear Building',
    category: 'electrical',
    focusTarget: new THREE.Vector3(elecX, 2.0, elecZ),
    focusDistance: 12,
  });

  // 2. VERTICAL AIR TANK TO THE LEFT (-X) OF ELECTRICAL BUILDING
  const airTankPos = new THREE.Vector3(-53.5, 0, -2);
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

  // 3. ROOFED SHED IN FRONT (+Z) ROTATED 90° ALONG Z: STARTING FROM BUILDING SIDE -> COMP A, COMP B, DIESEL, GEN A, GEN B
  const shedX = -48.5;
  const shedZ = 14.8;
  const shedW = 6.2;
  const shedD = 20.0;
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

  // Discharge header along -X side behind compressors -> straight north to Vertical Air Tank
  const compHdrX = shedX - 2.3;
  const compA_Z = 7.2;
  const compB_Z = 10.6;
  const dieselZ = 14.5;
  const genA_Z = 18.4;
  const genB_Z = 22.1;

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

  // 3A. Electric Compressors A & B (Yellow Cubes, rotated 90° facing +X) starting nearest Electrical Building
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

    // Yellow square cube body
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

  // 3B. Diesel Compressor next in row (rotated 90° facing +X): shorter yellow rectangle + 2 wheels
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

  // Shorter yellow rectangular body (height 1.10m < 1.75m electric compressor cube)
  const dieselCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 1.1, 1.32),
    materials.safetyYellow,
  );
  dieselCanopy.position.set(0, 0.97, 0);
  if (!isSoftwareGl) dieselCanopy.castShadow = true;
  dg.add(dieselCanopy);

  const dGrille = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.65, 0.04),
    materials.steelDark,
  );
  dGrille.position.set(-0.35, 0.95, 0.67);
  dg.add(dGrille);

  const muffler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.45, 10),
    materials.steelDark,
  );
  muffler.position.set(0.55, 1.7, 0);
  dg.add(muffler);
  const exhaustPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.65, 8),
    materials.steelDark,
  );
  exhaustPipe.position.set(0.55, 2.08, 0);
  dg.add(exhaustPipe);

  const dPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 0.25),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('DIESEL COMP', 'PORTABLE · 2-WHEEL', '#78350f', '#fef3c7', maxAniso),
    }),
  );
  dPlate.position.set(0.45, 1.12, 0.68);
  dg.add(dPlate);
  tagInteractiveObject(dg, 'comp_diesel');
  dg.userData.isDieselGroup = true;
  dg.userData.dieselExhaustPos = { x: shedX, y: 2.4, z: dieselZ - 0.55 };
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

  // 3C. Generators A & B (Yellow Rectangles, rotated 90° facing +X) at the south end of the sequential row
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
      new THREE.BoxGeometry(2.6, 0.16, 1.7),
      materials.steelDark,
    );
    gSkid.position.set(0, 0.24, 0);
    gg.add(gSkid);

    const enclosure = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 1.55, 1.45),
      materials.safetyYellow,
    );
    enclosure.position.set(0, 1.09, 0);
    if (!isSoftwareGl) enclosure.castShadow = true;
    gg.add(enclosure);

    const grille = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.04),
      materials.steelDark,
    );
    grille.position.set(0.45, 1.08, 0.74);
    gg.add(grille);

    const stack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 1.15, 8),
      materials.steelDark,
    );
    stack.position.set(-0.75, 2.35, -0.35);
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
    gPlate.position.set(-0.35, 1.25, 0.75);
    gg.add(gPlate);

    tagInteractiveObject(gg, gs.id);
    gg.updateMatrixWorld(true);
    const exhaustTip = new THREE.Vector3(-0.75, 2.94, -0.35).applyMatrix4(gg.matrixWorld);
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

  // Compressors Header -> Vertical Air Tank (+Z nozzle at (-53.5, 1.6, -0.81))
  graph.addPipe({
    id: 'pipe_comp_hdr_to_air_tank',
    label: 'Compressors Header to Air Tank',
    fromNozzleId: 'comp_discharge_hdr_to_tank',
    toNozzleId: 'air_tank_in',
    radius: 0.06,
    fluidType: 'air',
    waypoints: [
      new THREE.Vector3(-53.5, 0.34, compA_Z),
      new THREE.Vector3(-53.5, 0.34, 1.2),
      new THREE.Vector3(-53.5, 1.6, 1.2),
    ],
  });

  // Cable tray duct from Generators/Compressors Shed -> Electrical Building
  const cableTray = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.14, 4.2),
    materials.safetyYellow,
  );
  cableTray.position.set(elecX - 0.8, 0.22, 3.0);
  g.add(cableTray);

  // Instrument Air Header along Z = -6.8 at Y = 0.34 with clickable main isolation gate valve (air_header_valve)
  const airHdrValve = createGateValve(
    'air_header_valve',
    'Instrument Air Header Main Valve',
    new THREE.Vector3(-48.0, 0.34, -6.8),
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
    new THREE.Vector3(-42.0, 0.34, -6.8),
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
      new THREE.Vector3(-53.5, 2.3, -6.8),
      new THREE.Vector3(-53.5, 0.34, -6.8),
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
    nameAr: 'الضاغطات والمولدات',
    nameEn: 'Air Compressors & Generators',
    category: 'compressor',
    focusTarget: new THREE.Vector3(shedX, 1.4, shedZ),
    focusDistance: 17,
  });

  return 'inst_air_manifold_hdr_to_inst';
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
  const lfX = 45;
  const fz = -74;

  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(18, 0.22, 7.5),
    materials.concreteDark,
  );
  pad.position.set(39.5, 0.11, fz);
  pad.receiveShadow = true;
  g.add(pad);

  // Gravel safety apron around distant flare pad
  const flareApron = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.05, 13.5),
    materials.gravel,
  );
  flareApron.position.set(39.5, 0.025, fz);
  flareApron.receiveShadow = true;
  g.add(flareApron);

  // Underground flare road-crossing curb markers at both road edges (pipes run underground beneath perimeter road Z in [-43.6, -35.8])
  for (const bz of [-33.2, -46.0]) {
    const marker = new THREE.Mesh(
      new THREE.BoxGeometry(14.0, 0.24, 0.6),
      materials.curbStone,
    );
    marker.position.set(39.5, 0.12, bz);
    marker.receiveShadow = true;
    g.add(marker);
  }

  // Ground concrete sleepers along external flare corridor (Z = -49 to -70)
  for (let sz = -49; sz >= -70; sz -= 5.0) {
    const sleeper = new THREE.Mesh(
      new THREE.BoxGeometry(13.0, 0.22, 0.34),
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

  const hfPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 0.5),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('HIGH FLARE', 'TEST/S1/S2 / PSV', '#450a0a', '#fef2f2', maxAniso),
    }),
  );
  hfPlate.position.set(hfX, 2.4, fz + 1.4);
  hfGroup.add(hfPlate);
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

  const lfPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.5),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('LOW FLARE', 'SCRUBBER/S3/PUMPS', '#450a0a', '#fef2f2', maxAniso),
    }),
  );
  lfPlate.position.set(lfX, 2.4, fz + 1.4);
  lfGroup.add(lfPlate);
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

  const sx = 24;
  const sz = 24.5;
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

  const texPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.42),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('المُعدة · SUMP PUMP', 'DRAIN PIT & PUMP', '#1e293b', '#38bdf8', maxAniso),
    }),
  );
  texPlate.position.set(sx, 1.35, sz + 2.0);
  sumpGroup.add(texPlate);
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
    [24, 18.5],
    [-42.2, 6.2],
    [-26, -12.5],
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

    // Use 4 wide area lights (hidden during daytime) instead of 17 separate GPU point lights
    if (!isSoftwareGl && idx < 4) {
      const pt = new THREE.PointLight(0xfef08a, 0, 38, 1.3);
      pt.position.set(px, 6.2, pz);
      pt.visible = false;
      parent.add(pt);
      lights.push(pt);
    }
  }
  return lights;
}

function buildPerimeterRoadAndSidewalk(
  materials: StationMaterials,
  parent: THREE.Group,
  _isSoftwareGl: boolean,
): THREE.PointLight[] {
  const g = new THREE.Group();
  g.name = 'PerimeterRoadAndSidewalk';
  parent.add(g);

  // Inner yard bounds: X in [-59.5, 46.5], Z in [-33.5, 29.5]
  const centerX = -6.5;
  const centerZ = -2.0;

  // 1. Inner Raised Sidewalk (رصيف داخلي) around station yard (top Y = 0.18)
  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    g.add(m);
  };

  // Inner Sidewalk slabs
  addBox(110.8, 0.18, 2.4, centerX, 0.09, -34.7, materials.sidewalkPaver);
  addBox(110.8, 0.18, 2.4, centerX, 0.09, 30.7, materials.sidewalkPaver);
  addBox(2.4, 0.18, 63.0, -60.7, 0.09, centerZ, materials.sidewalkPaver);
  addBox(2.4, 0.18, 63.0, 47.7, 0.09, centerZ, materials.sidewalkPaver);

  // Inner curb trim facing the road
  addBox(111.2, 0.2, 0.24, centerX, 0.1, -35.8, materials.curbStone);
  addBox(111.2, 0.2, 0.24, centerX, 0.1, 31.8, materials.curbStone);
  addBox(0.24, 0.2, 67.6, -61.8, 0.1, centerZ, materials.curbStone);
  addBox(0.24, 0.2, 67.6, 48.8, 0.1, centerZ, materials.curbStone);

  // 2. Paved Two-Lane Asphalt Road (شارع مبلط) surrounding the station (top Y = 0.06)
  // Straight runs + clean plain corner junctions
  addBox(110.8, 0.06, 7.6, centerX, 0.03, -39.7, materials.asphaltRoadEW);
  addBox(110.8, 0.06, 7.6, centerX, 0.03, 35.7, materials.asphaltRoadEW);
  addBox(7.6, 0.06, 67.8, -65.7, 0.03, centerZ, materials.asphaltRoadNS);
  addBox(7.6, 0.06, 67.8, 52.7, 0.03, centerZ, materials.asphaltRoadNS);

  for (const cx of [-65.7, 52.7]) {
    for (const cz of [-39.7, 35.7]) {
      addBox(7.6, 0.06, 7.6, cx, 0.03, cz, materials.asphaltPlain);
    }
  }

  // 3. Outer Sidewalk & Curb Border (رصيف خارجي) around the outer road edge (top Y = 0.16)
  addBox(129.6, 0.16, 1.8, centerX, 0.08, -44.4, materials.sidewalkPaver);
  addBox(129.6, 0.16, 1.8, centerX, 0.08, 40.4, materials.sidewalkPaver);
  addBox(1.8, 0.16, 83.0, -70.4, 0.08, centerZ, materials.sidewalkPaver);
  addBox(1.8, 0.16, 83.0, 57.4, 0.08, centerZ, materials.sidewalkPaver);

  addBox(126.4, 0.18, 0.22, centerX, 0.09, -43.6, materials.curbStone);
  addBox(126.4, 0.18, 0.22, centerX, 0.09, 39.6, materials.curbStone);
  addBox(0.22, 0.18, 83.2, -69.6, 0.09, centerZ, materials.curbStone);
  addBox(0.22, 0.18, 83.2, 56.6, 0.09, centerZ, materials.curbStone);

  // Station South Gate Driveway Apron connecting inner walkway to South Road
  addBox(6.8, 0.08, 22.8, -8.0, 0.04, 19.2, materials.asphaltPlain);
  addBox(6.8, 0.19, 2.5, -8.0, 0.095, 30.7, materials.asphaltPlain);

  // Road streetlight poles along the inner sidewalk (emissive bulbs without extra PointLights for 60fps)
  const streetLampCoords: [number, number][] = [
    [-46, 30.7],
    [-20, 30.7],
    [8, 30.7],
    [36, 30.7],
    [-46, -34.7],
    [-16, -34.7],
    [14, -34.7],
    [-60.7, -14],
    [-60.7, 12],
    [47.7, -14],
    [47.7, 12],
  ];
  for (const [lx, lz] of streetLampCoords) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.09, 5.8, 8),
      materials.steelDark,
    );
    pole.position.set(lx, 2.9, lz);
    g.add(pole);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.14, 0.26),
      materials.steelStruct,
    );
    head.position.set(lx, 5.8, lz);
    g.add(head);

    const bulb = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.2),
      materials.lampBulb,
    );
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(lx, 5.72, lz);
    g.add(bulb);
  }

  return [];
}

export function buildCompleteStation(
  scene: THREE.Scene,
  materials: StationMaterials,
  isSoftwareGl: boolean,
  maxAniso: number,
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

  // === 1. DESERT TERRAIN, GRAVEL PAD, ROAD/SIDEWALK & CONCRETE WALKWAYS ===
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 420),
    materials.sand,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  root.add(ground);

  const duneGeo = new THREE.SphereGeometry(1, 14, 10);
  const duneTransforms: { x: number; z: number; sx: number; sy: number; sz: number; ry: number }[] = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const dist = 108 + (i % 4) * 16;
    const dx = Math.cos(a) * dist;
    const dz = Math.sin(a) * dist;
    // Keep road loop & distant flare corridor clear of sand dunes
    if (dx > -78 && dx < 66 && dz > -52 && dz < 48) continue;
    if (Math.hypot(dx - 39.5, dz + 74) < 24) continue;
    duneTransforms.push({
      x: dx,
      z: dz,
      sx: 16 + (i % 3) * 6,
      sy: 2.2 + (i % 4) * 0.7,
      sz: 12 + (i % 5) * 4,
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

  const roadNightLights = buildPerimeterRoadAndSidewalk(materials, root, isSoftwareGl);

  // Crushed gravel pad around all 4 separators + Scrubber
  const gravelPad = new THREE.Mesh(
    new THREE.BoxGeometry(62, 0.05, 16),
    materials.gravel,
  );
  gravelPad.position.set(0, 0.025, 0);
  gravelPad.receiveShadow = true;
  root.add(gravelPad);

  // Concrete walkways around process area & connecting zones
  const walkwayFront = new THREE.Mesh(
    new THREE.BoxGeometry(64, 0.08, 2.0),
    materials.concrete,
  );
  walkwayFront.position.set(0, 0.06, 8.2);
  walkwayFront.receiveShadow = true;
  root.add(walkwayFront);

  const walkwayBack = new THREE.Mesh(
    new THREE.BoxGeometry(64, 0.08, 1.6),
    materials.concrete,
  );
  walkwayBack.position.set(0, 0.06, -6.4);
  walkwayBack.receiveShadow = true;
  root.add(walkwayBack);

  const walkwayWest = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.08, 16.6),
    materials.concrete,
  );
  walkwayWest.position.set(-31, 0.06, 0.7);
  walkwayWest.receiveShadow = true;
  root.add(walkwayWest);

  const walkwayEast = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.08, 16.6),
    materials.concrete,
  );
  walkwayEast.position.set(31, 0.06, 0.7);
  walkwayEast.receiveShadow = true;
  root.add(walkwayEast);

  // Concrete connecting path to Electrical Area
  const pathToElec = new THREE.Mesh(
    new THREE.BoxGeometry(10, 0.07, 2.0),
    materials.concrete,
  );
  pathToElec.position.set(-36, 0.05, 8.2);
  pathToElec.receiveShadow = true;
  root.add(pathToElec);

  // === ELEVATED (~1.0m) MANWAY INSPECTION WALKWAY WITH DUAL GUARDRAILS + STAIRCASE TO SEP 3 ===
  const catwalkGroup = new THREE.Group();
  catwalkGroup.name = 'ManwayElevatedWalkway';
  const cwY = 1.0;
  const cwZ = 3.65;
  const cwW = 1.15;
  const cwStartX = -26.8;
  const cwEndX = 5.0;
  const cwLen = cwEndX - cwStartX;

  const cwDeck = new THREE.Mesh(
    new THREE.BoxGeometry(cwLen, 0.1, cwW),
    materials.steelDark,
  );
  cwDeck.position.set((cwStartX + cwEndX) * 0.5, cwY - 0.05, cwZ);
  cwDeck.receiveShadow = true;
  if (!isSoftwareGl) cwDeck.castShadow = true;
  catwalkGroup.add(cwDeck);

  // Support legs spaced cleanly clear of ground oil outlet pipes at X = -24, -12, 0
  for (const lx of [-26.5, -22.2, -18.0, -14.0, -10.0, -6.0, -2.0, 2.0, 4.9]) {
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

  // Iron guardrails on BOTH sides of elevated walkway
  addCatwalkRail(cwStartX, cwZ + 0.52, cwY, cwEndX + 0.58, cwZ + 0.52, cwY);
  addCatwalkRail(cwStartX, cwZ - 0.52, cwY, cwEndX - 0.45, cwZ - 0.52, cwY);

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

    const hRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, westStrLen, 6),
      materials.safetyYellow,
    );
    hRail.position.set(cwStartX - westRun * 0.5, cwY * 0.5 + 0.92, sz);
    hRail.rotation.z = Math.PI / 2 - westAng;
    catwalkGroup.add(hRail);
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

  // Staircase at the end of elevated walkway climbing up to Sep 3 (X = 5.6 -> 9.32, Y = 1.0 -> 5.0, Z = 2.15)
  const s3StairStartX = 5.6;
  const s3StairEndX = 9.32;
  const s3StairRun = s3StairEndX - s3StairStartX;
  const s3Rise = 4.0;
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

    const hRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, s3StrLen, 6),
      materials.safetyYellow,
    );
    hRail.position.set(s3StairStartX + s3StairRun * 0.5, cwY + s3Rise * 0.5 + 0.9, sz);
    hRail.rotation.z = Math.PI / 2 - s3Ang;
    catwalkGroup.add(hRail);
  }
  root.add(catwalkGroup);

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
  );
  const instAirHeaderOutId = buildElectricalAndCompressorsArea(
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
  const nightLights = [...buildLightPoles(materials, root, isSoftwareGl), ...roadNightLights];

  // === 4. MANIFOLD -> TEST & S1 TOP OIL INLET PIPING (OIL = GREEN, Y = 0.32 -> TOP) ===
  createTeeNode(
    'sep1_inlet_merge_tee',
    'S1 Inlet Merge Tee',
    new THREE.Vector3(-12, 0.32, -4.2),
    0.12,
    materials.pipeOil,
    graph,
    root,
    ['from_manifold', 'from_test', 'to_sep1'],
  );

  graph.addPipe({
    id: 'pipe_manifold_to_test_inlet',
    label: 'Manifold to Test Separator Top Oil Inlet',
    fromNozzleId: 'manifold_to_test_valve_out',
    toNozzleId: 'sep_test_inlet',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(-24.0, 0.32, -3.6),
      new THREE.Vector3(-24.0, 3.13, -3.6),
      new THREE.Vector3(-24.0, 3.13, -1.47),
    ],
  });

  graph.addPipe({
    id: 'pipe_manifold_to_sep1_tee',
    label: 'Manifold to S1 Inlet Merge Tee',
    fromNozzleId: 'manifold_to_sep1_valve_out',
    toNozzleId: 'sep1_inlet_merge_tee_from_manifold',
    radius: 0.12,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(-20.4, 0.32, -11.5),
      new THREE.Vector3(-20.4, 0.72, -11.5),
      new THREE.Vector3(-18.0, 0.72, -11.5),
      new THREE.Vector3(-18.0, 0.32, -11.5),
      new THREE.Vector3(-15.8, 0.32, -11.5),
      new THREE.Vector3(-15.8, 0.32, -4.2),
      new THREE.Vector3(-12.0, 0.32, -4.2),
    ],
  });

  graph.addPipe({
    id: 'pipe_sep1_merge_to_inlet',
    label: 'S1 Merge Tee to Top Oil Inlet',
    fromNozzleId: 'sep1_inlet_merge_tee_to_sep1',
    toNozzleId: 'sep_1_inlet',
    radius: 0.12,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(-12.0, 3.33, -4.2),
      new THREE.Vector3(-12.0, 3.33, -1.54),
    ],
  });

  // === 5. LOW OIL PIPES (Y = 0.32, GREEN) + TEST PD METER WITH BLOCK VALVES & BYPASS (Z = 5.4, clear of Manway catwalk) ===
  createTeeNode(
    'test_pd_entry_tee',
    'Test PD Meter Entry Tee',
    new THREE.Vector3(-23.6, 0.32, 5.4),
    0.095,
    materials.pipeOil,
    graph,
    root,
    ['in', 'main', 'byp'],
  );
  createTeeNode(
    'test_pd_exit_tee',
    'Test PD Meter Exit Tee',
    new THREE.Vector3(-18.8, 0.32, 5.4),
    0.095,
    materials.pipeOil,
    graph,
    root,
    ['main', 'byp', 'out'],
  );

  const testPdUpBv = createGateValve(
    'test_pd_up_bv',
    'Test PD Meter Upstream Manual Valve',
    new THREE.Vector3(-22.7, 0.32, 5.4),
    new THREE.Vector3(1, 0, 0),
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
    new THREE.Vector3(-21.2, 0.32, 5.4),
    new THREE.Vector3(1, 0, 0),
    0.095,
    42815,
    18.5,
    materials,
    graph,
    isSoftwareGl,
    maxAniso,
  );
  root.add(testPdMeter);

  const testPdDownBv = createGateValve(
    'test_pd_down_bv',
    'Test PD Meter Downstream Manual Valve',
    new THREE.Vector3(-19.7, 0.32, 5.4),
    new THREE.Vector3(1, 0, 0),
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
    new THREE.Vector3(-21.2, 0.32, 6.45),
    new THREE.Vector3(1, 0, 0),
    0.085,
    materials,
    graph,
    isSoftwareGl,
    'yellow',
  );
  root.add(testPdBypass);

  graph.addPipe({
    id: 'pipe_test_oil_to_pd_tee',
    label: 'Test Bottom Oil to PD Meter Entry',
    fromNozzleId: 'sep_test_oil_out',
    toNozzleId: 'test_pd_entry_tee_in',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(-24.0, 0.32, 1.176),
      new THREE.Vector3(-24.0, 0.32, 5.4),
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
    waypoints: [new THREE.Vector3(-23.6, 0.32, 6.45)],
  });
  graph.addPipe({
    id: 'pipe_test_pd_byp_out',
    label: 'Test PD Bypass Outlet',
    fromNozzleId: 'test_pd_bypass_out',
    toNozzleId: 'test_pd_exit_tee_byp',
    radius: 0.085,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(-18.8, 0.32, 6.45)],
  });

  // Test Oil Control Valve Train (centered at X = -16.2, Z = 5.4) -> S1 Top Oil Inlet
  const testOilTrain = buildValveTrainWithBypass(
    'test_oil_train',
    'Test Oil Control Train',
    new THREE.Vector3(-16.2, 0.32, 5.4),
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 0, 1.05),
    0.095,
    'oil',
    'ATO',
    materials,
    graph,
    root,
    isSoftwareGl,
    maxAniso,
  );
  graph.addPipe({
    id: 'pipe_pms_to_test_train',
    label: 'Test PD Exit to Test Oil Valve Train',
    fromNozzleId: 'test_pd_exit_tee_out',
    toNozzleId: testOilTrain.entryNozzleId,
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_test_train_to_sep1',
    label: 'Test Oil Train to S1 Top Oil Inlet',
    fromNozzleId: testOilTrain.exitNozzleId,
    toNozzleId: 'sep1_inlet_merge_tee_from_test',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(-14.4, 0.32, 5.4),
      new THREE.Vector3(-14.4, 0.32, -4.2),
      new THREE.Vector3(-12.0, 0.32, -4.2),
    ],
  });

  // S1 Bottom Oil -> S1 Oil Train (X = -6.0, Z = 5.4) -> S2 Top Oil Inlet
  const sep1OilTrain = buildValveTrainWithBypass(
    'sep1_oil_train',
    'S1 Oil Control Train',
    new THREE.Vector3(-6.0, 0.32, 5.4),
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 0, 1.05),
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
    label: 'S1 Bottom Oil Outlet to Train',
    fromNozzleId: 'sep_1_oil_out',
    toNozzleId: sep1OilTrain.entryNozzleId,
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(-12.0, 0.32, 1.232),
      new THREE.Vector3(-12.0, 0.32, 5.4),
    ],
  });
  graph.addPipe({
    id: 'pipe_sep1_train_to_sep2',
    label: 'S1 Oil Train to S2 Top Oil Inlet',
    fromNozzleId: sep1OilTrain.exitNozzleId,
    toNozzleId: 'sep_2_inlet',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(-3.2, 0.32, 5.4),
      new THREE.Vector3(-3.2, 0.32, -4.0),
      new THREE.Vector3(0.0, 0.32, -4.0),
      new THREE.Vector3(0.0, 3.33, -4.0),
      new THREE.Vector3(0.0, 3.33, -1.54),
    ],
  });

  // S2 Bottom Oil -> S2 Oil Train (X = 6.0, Z = 5.4) -> Riser to S3 (5m) Top Oil Inlet
  const sep2OilTrain = buildValveTrainWithBypass(
    'sep2_oil_train',
    'S2 Oil Control Train',
    new THREE.Vector3(6.0, 0.32, 5.4),
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 0, 1.05),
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
    label: 'S2 Bottom Oil Outlet to Train',
    fromNozzleId: 'sep_2_oil_out',
    toNozzleId: sep2OilTrain.entryNozzleId,
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(0.0, 0.32, 1.232),
      new THREE.Vector3(0.0, 0.32, 5.4),
    ],
  });
  graph.addPipe({
    id: 'pipe_sep2_train_to_sep3',
    label: 'S2 Oil Train Riser to S3 (5m) Top Oil Inlet',
    fromNozzleId: sep2OilTrain.exitNozzleId,
    toNozzleId: 'sep_3_inlet',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(8.5, 0.32, 5.4),
      new THREE.Vector3(8.5, 0.32, -4.1),
      new THREE.Vector3(12.0, 0.32, -4.1),
      new THREE.Vector3(12.0, 7.71, -4.1),
      new THREE.Vector3(12.0, 7.71, -1.505),
    ],
  });

  // S3 Gravity Drop -> Pumps Oil Suction Header (avoiding Manway catwalk & Scrubber footprint)
  graph.addPipe({
    id: 'pipe_sep3_oil_to_pumps',
    label: 'S3 Oil Gravity Drop to Pumps Suction Header',
    fromNozzleId: 'sep_3_oil_out',
    toNozzleId: 'pumps_oil_suction_hdr_from_sep3',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(12.0, 0.32, 1.204),
      new THREE.Vector3(12.0, 0.32, 7.4),
      new THREE.Vector3(19.6, 0.32, 7.4),
    ],
  });

  // === 6. GROUND-LEVEL GAS LINES (Y = 0.34): Test / S1 / S2 -> Scrubber & High Flare ===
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
    { sepId: 'sep_test', x: -24.0, exitX: -23.15, topY: 3.13, startZ: 1.344, dropZ: -4.8, trainX: -19.2, trainZ: -7.8 },
    { sepId: 'sep_1', x: -12.0, exitX: -11.15, topY: 3.33, startZ: 1.408, dropZ: -4.9, trainX: -12.0, trainZ: -8.8 },
    { sepId: 'sep_2', x: 0.0, exitX: 0.85, topY: 3.33, startZ: 1.408, dropZ: -4.9, trainX: 0.0, trainZ: -8.8 },
  ];

  const gasCvIds: Record<string, string> = {};
  for (const gs of gasSources) {
    const train = buildValveTrainWithBypass(
      `${gs.sepId}_gas_train`,
      `${gs.sepId.toUpperCase()} Gas Control Train`,
      new THREE.Vector3(gs.trainX, 0.34, gs.trainZ),
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(1.0, 0, 0),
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

    // Descend cleanly to ground (Y = 0.34) before crossing underneath Water Drain Header (Y = 0.62 at Z = -5.6)
    graph.addPipe({
      id: `pipe_${gs.sepId}_gas_to_train`,
      label: `${gs.sepId} Top Gas to Gas Control Train`,
      fromNozzleId: `${gs.sepId}_gas_out`,
      toNozzleId: train.entryNozzleId,
      radius: 0.095,
      fluidType: 'gas',
      waypoints: [
        new THREE.Vector3(gs.x, gs.topY, gs.startZ),
        new THREE.Vector3(gs.exitX, gs.topY, gs.startZ),
        new THREE.Vector3(gs.exitX, gs.topY, gs.dropZ),
        new THREE.Vector3(gs.exitX, 0.34, gs.dropZ),
        new THREE.Vector3(gs.trainX, 0.34, gs.dropZ),
      ],
    });
    graph.addPipe({
      id: `pipe_${gs.sepId}_gas_train_to_hdr`,
      label: `${gs.sepId} Gas Train to Scrubber Header`,
      fromNozzleId: train.exitNozzleId,
      toNozzleId: 'gas_to_scrubber_hdr_from_seps',
      radius: 0.095,
      fluidType: 'gas',
      waypoints: [new THREE.Vector3(gs.trainX, 0.34, -13.2)],
    });
  }

  // Scrubber (+Z nozzle at (24, 4.525, 1.39)) -> descends to ground -> Pumps Gas CV (ATO) at (20.6, 0.34, 4.6)
  graph.addPipe({
    id: 'pipe_scrubber_to_pumps_gas',
    label: 'Scrubber Gas to Pumps Fuel Control Valve',
    fromNozzleId: 'scrubber_gas_pump_out',
    toNozzleId: pumpGasSupplyEntryNozzleId,
    radius: 0.08,
    fluidType: 'gas',
    waypoints: [
      new THREE.Vector3(24.0, 4.525, 2.2),
      new THREE.Vector3(20.6, 4.525, 2.2),
      new THREE.Vector3(20.6, 0.34, 2.2),
    ],
  });

  // === 7. GROUND-LEVEL FLARE HEADERS DIPPING UNDERGROUND BENEATH ROAD TO DISTANT FLARES (Z = -74) ===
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
    label: 'High Flare Header to Distant High Flare Stack (Underground Under Road)',
    fromNozzleId: 'high_flare_hdr_to_flare',
    toNozzleId: 'high_flare_in',
    radius: 0.15,
    fluidType: 'flare',
    waypoints: [
      new THREE.Vector3(34.0, 0.34, -33.2),
      new THREE.Vector3(34.0, -0.35, -33.2),
      new THREE.Vector3(34.0, -0.35, -46.0),
      new THREE.Vector3(34.0, 0.34, -46.0),
      new THREE.Vector3(34.0, 0.34, -73.65),
      new THREE.Vector3(34.0, 0.55, -73.65),
    ],
  });

  // Scrubber Top Excess Gas -> Ground Low Flare Header (Y = 0.34, Z = -17.0)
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
      new THREE.Vector3(26.5, 0.34, 0.0),
      new THREE.Vector3(26.5, 0.34, -17.0),
    ],
  });

  // Sep Test / S1 / S2 PSV Discharges -> Ground High Flare Header (Y = 0.34, passing cleanly under Z = -5.6 water drain)
  for (const psvSpec of [
    { id: 'sep_test_psv', x: -25.55, y: 3.32, z: 0.0 },
    { id: 'sep_1_psv', x: -13.65, y: 3.52, z: 0.0 },
    { id: 'sep_2_psv', x: -1.65, y: 3.52, z: 0.0 },
  ]) {
    graph.addPipe({
      id: `pipe_${psvSpec.id}_to_high_flare`,
      label: `${psvSpec.id} Discharge to High Flare Header`,
      fromNozzleId: `${psvSpec.id}_out`,
      toNozzleId: 'high_flare_hdr_from_sources',
      radius: 0.07,
      fluidType: 'flare',
      waypoints: [
        new THREE.Vector3(psvSpec.x, psvSpec.y, psvSpec.z),
        new THREE.Vector3(psvSpec.x, 0.34, psvSpec.z),
        new THREE.Vector3(psvSpec.x, 0.34, -15.2),
      ],
    });
  }

  // Low Flare Header (Y = 0.34, Z = -17.0 -> underground under road -> X = 45, Z = -74)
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
    label: 'Low Flare Header to Distant Low Flare Stack (Underground Under Road)',
    fromNozzleId: 'low_flare_hdr_to_flare',
    toNozzleId: 'low_flare_in',
    radius: 0.13,
    fluidType: 'flare',
    waypoints: [
      new THREE.Vector3(43.0, 0.34, -33.2),
      new THREE.Vector3(43.0, -0.35, -33.2),
      new THREE.Vector3(43.0, -0.35, -46.0),
      new THREE.Vector3(45.0, -0.35, -46.0),
      new THREE.Vector3(45.0, 0.34, -46.0),
      new THREE.Vector3(45.0, 0.34, -73.65),
      new THREE.Vector3(45.0, 0.55, -73.65),
    ],
  });

  graph.addPipe({
    id: 'pipe_sep3_gas_to_low_flare',
    label: 'S3 Gas to Low Flare Header',
    fromNozzleId: 'sep_3_gas_out',
    toNozzleId: 'low_flare_hdr_from_sources',
    radius: 0.105,
    fluidType: 'gas',
    waypoints: [
      new THREE.Vector3(12.0, 7.71, 1.376),
      new THREE.Vector3(14.5, 7.71, 1.376),
      new THREE.Vector3(14.5, 0.34, 1.376),
      new THREE.Vector3(14.5, 0.34, -17.0),
    ],
  });

  graph.addPipe({
    id: 'pipe_sep3_psv_to_low_flare',
    label: 'S3 PSV Discharge to Low Flare Header',
    fromNozzleId: 'sep_3_psv_out',
    toNozzleId: 'low_flare_hdr_from_sources',
    radius: 0.07,
    fluidType: 'flare',
    waypoints: [
      new THREE.Vector3(10.35, 7.9, 0.0),
      new THREE.Vector3(10.35, 0.34, 0.0),
      new THREE.Vector3(10.35, 0.34, -17.0),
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
      new THREE.Vector3(27.0, 2.45, 7.8),
      new THREE.Vector3(27.0, 0.34, 7.8),
      new THREE.Vector3(27.0, 0.34, -17.0),
    ],
  });

  // === 8. WATER DRAIN HEADERS (Y = 0.62 -> east along Z = -5.6 -> south along X = 30.8 -> Sump Pit) ===
  createTeeNode(
    'water_drain_hdr',
    'Water Drain Header to المُعدة',
    new THREE.Vector3(29.8, 0.62, -5.6),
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
      new THREE.Vector3(30.8, 0.62, -5.6),
      new THREE.Vector3(30.8, 0.62, 22.6),
      new THREE.Vector3(24.0, 0.62, 22.6),
    ],
  });

  // Scrubber Bottom Drain -> Manual Valve -> Drain Header
  const scrubberDrainVal = createGateValve(
    'scrubber_drain_valve',
    'Scrubber Manual Drain Valve',
    new THREE.Vector3(26.2, 0.62, -1.6),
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
      new THREE.Vector3(24.0, 0.62, 0.0),
      new THREE.Vector3(24.0, 0.62, -1.6),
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
      new THREE.Vector3(29.8, 0.62, -1.6),
    ],
  });

  const drainSpecs = [
    { sepId: 'sep_test', x: -24.0, drainX: -25.0 },
    { sepId: 'sep_1', x: -12.0, drainX: -13.0 },
    { sepId: 'sep_2', x: 0.0, drainX: -1.0 },
    { sepId: 'sep_3', x: 12.0, drainX: 11.0 },
  ];
  for (const ds of drainSpecs) {
    const dv = createGateValve(
      `${ds.sepId}_drain_valve`,
      `${ds.sepId.toUpperCase()} Manual Water Drain Valve`,
      new THREE.Vector3(ds.drainX, 0.62, -2.5),
      new THREE.Vector3(0, 0, -1),
      0.07,
      materials,
      graph,
      isSoftwareGl,
      'blue',
    );
    root.add(dv);

    graph.addPipe({
      id: `pipe_${ds.sepId}_drain_to_val`,
      label: `${ds.sepId} Water Drain to Valve`,
      fromNozzleId: `${ds.sepId}_water_drain`,
      toNozzleId: `${ds.sepId}_drain_valve_in`,
      radius: 0.07,
      fluidType: 'water',
      waypoints: [
        new THREE.Vector3(ds.x, 0.62, -1.2),
        new THREE.Vector3(ds.drainX, 0.62, -1.2),
      ],
    });
    graph.addPipe({
      id: `pipe_${ds.sepId}_val_to_hdr`,
      label: `${ds.sepId} Drain Valve to المُعدة Header`,
      fromNozzleId: `${ds.sepId}_drain_valve_out`,
      toNozzleId: 'water_drain_hdr_from_vessels',
      radius: 0.07,
      fluidType: 'water',
      waypoints: [new THREE.Vector3(ds.drainX, 0.62, -5.6)],
    });
  }

  // === 9. CONTROLLERS (LEVEL CONTROLLERS MOUNTED ON FLOAT CHAMBERS + GROUND PC STANDS) ===
  const pcStandBindings = [
    {
      id: 'pc_test_4150k',
      model: 'FISHER 4150K',
      pos: new THREE.Vector3(-20.8, 0, -7.8),
      standH: 1.35,
      targetCvSig: `${gasCvIds['sep_test']}_sig`,
    },
    {
      id: 'pc_sep1_4150k',
      model: 'FISHER 4150K',
      pos: new THREE.Vector3(-13.8, 0, -8.8),
      standH: 1.35,
      targetCvSig: `${gasCvIds['sep_1']}_sig`,
    },
    {
      id: 'pc_sep2_4150k',
      model: 'FISHER 4150K',
      pos: new THREE.Vector3(-1.8, 0, -8.8),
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
    { id: 'lc_test_2503', model: 'FISHER 2503', targetCvSig: `${testOilTrain.controlValveId}_sig` },
    { id: 'lc_sep1_2502', model: 'FISHER 2502', targetCvSig: `${sep1OilTrain.controlValveId}_sig` },
    { id: 'lc_sep2_2503', model: 'FISHER 2503', targetCvSig: `${sep2OilTrain.controlValveId}_sig` },
    { id: 'lc_sep3_12813', model: 'MASONEILAN 12813', targetCvSig: 'pumps_gas_cv_sig' },
    ...pcStandBindings.map((p) => ({ id: p.id, model: p.model, targetCvSig: p.targetCvSig })),
  ];

  for (const cl of allControllerLinks) {
    const airNoz = graph.getNozzle(`${cl.id}_air_in`);
    const sigOutNoz = graph.getNozzle(`${cl.id}_sig_out`);
    const cvNozzle = graph.getNozzle(cl.targetCvSig);

    if (airNoz) {
      graph.addPipe({
        id: `pipe_air_to_${cl.id}`,
        label: `20 psi Air Supply to ${cl.model}`,
        fromNozzleId: instAirHeaderOutId,
        toNozzleId: `${cl.id}_air_in`,
        radius: 0.016,
        fluidType: 'air',
        waypoints: [
          new THREE.Vector3(-41.5, 0.49, -6.8),
          new THREE.Vector3(airNoz.worldPos.x, 0.49, -6.8),
          new THREE.Vector3(airNoz.worldPos.x, 0.49, airNoz.worldPos.z),
        ],
      });
    }

    if (sigOutNoz && cvNozzle) {
      const sigY = cl.id === 'lc_sep3_12813' ? 0.85 : 0.85;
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
