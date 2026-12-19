import * as THREE from 'three';
import { createFlangeMesh, tagInteractiveObject } from './equipmentBuilders';
import { StationMaterials, createNameplateTexture } from './materials';
import { PipingGraphBuilder } from './nozzleRegistry';
import { EquipmentTag, PlcMovId, PlcPumpId, SimulationState } from './types';

export interface MovVisualRef {
  id: PlcMovId;
  actuatorBody: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  stem: THREE.Mesh;
  baseStemY: number;
}

export interface TankPumpRotorRef {
  id: PlcPumpId;
  rotor: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
}

export interface PlcRoomHandles {
  interiorGroup: THREE.Group;
  monitorMesh: THREE.Mesh;
  monitorMat: THREE.MeshStandardMaterial;
  monitorCtx: CanvasRenderingContext2D;
  monitorTex: THREE.CanvasTexture;
}

export interface TankPumpsDynamicHandles {
  tankALevelBar: THREE.Mesh;
  tankABaseY: number;
  tankAMaxH: number;
  tankBLevelBar: THREE.Mesh;
  tankBBaseY: number;
  tankBMaxH: number;
  movRefs: Partial<Record<PlcMovId, MovVisualRef>>;
  pumpRotors: Partial<Record<PlcPumpId, TankPumpRotorRef>>;
  powerStationBeaconMat: THREE.MeshStandardMaterial;
  powerStationBreakerLever: THREE.Mesh;
  plcRoom: PlcRoomHandles;
}

function createPlcMovMesh(
  id: PlcMovId,
  label: string,
  pos: THREE.Vector3,
  dir: THREE.Vector3,
  radius: number,
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  isSoftwareGl: boolean,
  maxAniso: number,
): { group: THREE.Group; ref: MovVisualRef } {
  const g = new THREE.Group();
  g.name = id;

  const d = dir.clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d);

  const body = new THREE.Group();
  body.position.copy(pos);
  body.quaternion.copy(q);

  // Yellow MOV body
  const pipeSpan = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.15, radius * 1.15, 0.56, 12),
    materials.safetyYellow,
  );
  pipeSpan.rotation.z = Math.PI / 2;
  if (!isSoftwareGl) pipeSpan.castShadow = true;
  body.add(pipeSpan);

  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.85, 12, 10),
    materials.safetyYellow,
  );
  body.add(globe);

  for (const s of [-0.28, 0.28]) {
    const fl = createFlangeMesh(radius, new THREE.Vector3(1, 0, 0), materials);
    fl.position.set(s, 0, 0);
    body.add(fl);
  }

  // Bonnet & stem
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.34, 8),
    materials.flangeSteel,
  );
  stem.position.set(0, 0.28, 0);
  body.add(stem);

  // Red electric actuator head (matches PLC schematic: yellow body + red actuator)
  const actBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.26, 0.26),
    materials.valveRed,
  );
  actBody.position.set(0, 0.52, 0);
  if (!isSoftwareGl) actBody.castShadow = true;
  body.add(actBody);

  const handwheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.02, 6, 12),
    materials.valveRed,
  );
  handwheel.rotation.y = Math.PI / 2;
  handwheel.position.set(0.22, 0.52, 0);
  body.add(handwheel);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: new THREE.Color(0x22c55e),
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), beaconMat);
  beacon.position.set(0, 0.7, 0);
  body.add(beacon);

  const tagTex = createNameplateTexture(
    id.toUpperCase().replace('_', '-'),
    'MOV',
    '#0f172a',
    '#fde047',
    maxAniso,
  );
  const tagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.16),
    new THREE.MeshBasicMaterial({ map: tagTex, side: THREE.DoubleSide }),
  );
  tagMesh.position.set(0, 0.86, 0);
  body.add(tagMesh);

  g.add(body);
  tagInteractiveObject(g, id);

  const inPos = pos.clone().addScaledVector(d, -0.29);
  const outPos = pos.clone().addScaledVector(d, 0.29);
  graph.registerNozzle({
    id: `${id}_in`,
    ownerId: id,
    label: `${label} Inlet`,
    worldPos: inPos,
    direction: d.clone().negate(),
    radius,
  });
  graph.registerNozzle({
    id: `${id}_out`,
    ownerId: id,
    label: `${label} Outlet`,
    worldPos: outPos,
    direction: d.clone(),
    radius,
  });

  return {
    group: g,
    ref: {
      id,
      actuatorBody: actBody,
      beaconMat,
      stem,
      baseStemY: 0.28,
    },
  };
}

function createTee(
  id: string,
  label: string,
  pos: THREE.Vector3,
  r: number,
  mat: THREE.MeshStandardMaterial,
  graph: PipingGraphBuilder,
  parent: THREE.Group,
  ports: string[],
): void {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r * 1.4, 10, 10), mat);
  m.position.copy(pos);
  parent.add(m);
  for (const p of ports) {
    graph.registerNozzle({
      id: `${id}_${p}`,
      ownerId: id,
      label: `${label} (${p})`,
      worldPos: pos.clone(),
      direction: new THREE.Vector3(1, 0, 0),
      radius: r,
    });
  }
}

export function drawPlcMonitorTexture(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
): void {
  const w = 1024;
  const h = 640;
  ctx.fillStyle = '#d1d5db';
  ctx.fillRect(0, 0, w, h);

  // Header bar (MISSAN OIL COMPANY (MOC))
  ctx.fillStyle = '#f3f4f6';
  ctx.fillRect(0, 0, w, 58);
  ctx.strokeStyle = '#6b7280';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, 56);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 26px "IBM Plex Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MISSAN OIL COMPANY (MOC)', w * 0.5, 28);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 17px "IBM Plex Sans", sans-serif';
  ctx.fillText('Process Diagram · Tank Pumps & Buzrgan-Fao Export', w * 0.5, 48);

  const plc = sim.plc;
  // Mode badge
  ctx.fillStyle = plc.mode === 'off' ? '#991b1b' : '#15803d';
  ctx.fillRect(24, 14, 128, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px "IBM Plex Mono", monospace';
  ctx.fillText(`MODE: ${plc.mode.toUpperCase()}`, 88, 35);

  // Flow Tanks box on left
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 2;
  ctx.fillRect(34, 150, 120, 290);
  ctx.strokeRect(34, 150, 120, 290);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 18px "IBM Plex Sans", sans-serif';
  ctx.fillText('FROM FLOW', 94, 255);
  ctx.fillText('TANKS', 94, 282);
  ctx.fillStyle = '#0369a1';
  ctx.font = 'bold 15px "IBM Plex Mono", monospace';
  ctx.fillText(`A:${sim.flowTankALevel.toFixed(0)}% B:${sim.flowTankBLevel.toFixed(0)}%`, 94, 325);

  // Helper to draw pipes
  ctx.strokeStyle = '#065f46';
  ctx.lineWidth = 5;
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  // Train A & Train B lines
  line(154, 220, 480, 220);
  line(154, 370, 480, 370);
  line(480, 220, 480, 370);
  // Recirculation MOV-005
  line(480, 295, 480, 505);
  line(480, 505, 94, 505);
  line(94, 505, 94, 440);
  // Main Pumps Feed
  line(480, 295, 550, 295);
  line(550, 220, 550, 370);
  line(550, 220, 860, 220);
  line(550, 370, 860, 370);
  line(860, 220, 860, 370);
  line(860, 295, 985, 295);

  const drawMovChip = (id: PlcMovId, x: number, y: number, label: string) => {
    const m = plc.movs[id];
    const open = m.position === 'open';
    ctx.fillStyle = open ? '#eab308' : '#78350f';
    ctx.fillRect(x - 24, y - 13, 48, 26);
    ctx.fillStyle = open ? '#22c55e' : '#dc2626';
    ctx.fillRect(x - 14, y - 28, 28, 13);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 12px "IBM Plex Mono", monospace';
    ctx.fillText(label, x, y + 26);
  };

  drawMovChip('mov_001', 210, 220, 'MOV-001');
  drawMovChip('mov_002', 425, 220, 'MOV-002');
  drawMovChip('mov_003', 210, 370, 'MOV-003');
  drawMovChip('mov_004', 425, 370, 'MOV-004');
  drawMovChip('mov_005', 310, 505, 'MOV-005 RECIRC');
  drawMovChip('mov_006', 605, 220, 'MOV-006');
  drawMovChip('mov_007', 795, 220, 'MOV-007');
  drawMovChip('mov_008', 605, 370, 'MOV-008');
  drawMovChip('mov_009', 795, 370, 'MOV-009');

  // Strainers
  for (const st of [
    { x: 280, y: 220, tag: 'STR-A', pdt: plc.pdt001a, clog: plc.faults.strainerAClog },
    { x: 280, y: 370, tag: 'STR-B', pdt: plc.pdt001b, clog: plc.faults.strainerBClog },
  ]) {
    ctx.fillStyle = st.clog ? '#dc2626' : '#64748b';
    ctx.fillRect(st.x - 18, st.y - 22, 36, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px "IBM Plex Mono", monospace';
    ctx.fillText(st.tag, st.x, st.y + 4);
    ctx.fillStyle = st.clog ? '#b91c1c' : '#1e293b';
    ctx.fillText(`dP:${st.pdt.toFixed(2)}`, st.x, st.y - 30);
  }

  // Booster Pumps (Red) & Main Pumps (Yellow)
  const drawPump = (id: PlcPumpId, x: number, y: number, label: string, colorHex: string) => {
    const p = plc.pumps[id];
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fillStyle = p.faultTrip ? '#7f1d1d' : p.running ? colorHex : '#4b5563';
    ctx.fill();
    ctx.strokeStyle = p.running ? '#22c55e' : '#111827';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px "IBM Plex Mono", monospace';
    ctx.fillText(label, x, y + 4);
    ctx.fillStyle = p.running ? '#15803d' : p.faultTrip ? '#dc2626' : '#374151';
    ctx.font = 'bold 12px "IBM Plex Mono", monospace';
    ctx.fillText(p.faultTrip ? 'TRIP' : p.running ? 'RUN' : 'STOP', x, y + 38);
  };

  drawPump('p101a', 355, 220, 'P-101A', '#dc2626');
  drawPump('p101b', 355, 370, 'P-101B', '#dc2626');
  drawPump('p102a', 700, 220, 'P-102A', '#eab308');
  drawPump('p102b', 700, 370, 'P-102B', '#eab308');

  // Export header label + transmitter values
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 15px "IBM Plex Mono", monospace';
  ctx.fillText(`PT-019A: ${plc.pt019a.toFixed(2)} bar · FT-010A: ${plc.ft010a.toFixed(1)} m³/h`, 730, 120);
  ctx.fillText(`PT-019B: ${plc.pt019b.toFixed(2)} bar · FT-010B: ${plc.ft010b.toFixed(1)} m³/h`, 730, 445);
  ctx.fillStyle = '#15803d';
  ctx.font = 'bold 16px "IBM Plex Sans", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('CRUDE OIL TO BUZRGAN FAO LINE →', 990, 270);

  // Bottom Alarm Banner
  const activeAlms = plc.alarms.filter((a) => a.active);
  ctx.fillStyle = activeAlms.length > 0 ? '#7f1d1d' : '#1e293b';
  ctx.fillRect(0, h - 72, w, 72);
  ctx.fillStyle = activeAlms.length > 0 ? '#fecaca' : '#a7f3d0';
  ctx.textAlign = 'left';
  ctx.font = 'bold 18px "IBM Plex Mono", monospace';
  ctx.fillText(
    activeAlms.length > 0
      ? `ALARM (${activeAlms.length}): ${activeAlms[0].tag} — ${activeAlms[0].message}`
      : 'ALARM SUMMARY: SYSTEM NORMAL · ALL INTERLOCKS HEALTHY',
    26,
    h - 30,
  );
}

/**
 * Builds:
 * - Water Seal Drum inline before distant flares
 * - Green BRC Welded-Mesh Perimeter Fence with entrance gate gap
 * - Flow Tanks A & B (الخزانات) in SE bunded area
 * - Tank Pumps Skid (مضخات الخزانات): Strainers, P-101A/B, P-102A/B, MOV-001..009 -> Buzrgan-Fao Line
 * - Power Station 15×30m steel truss shed (2 transformers at end + indoor switchgear) feeding Tank Pumps
 * - 2-story Instrumentation Building (بناية الدقيقة) with gable truss roof, 2nd-floor windows on all 4 sides,
 *   exterior stairs, ground-floor rooms, and central PC-sized PLC monitor + PLC panel + UPS
 * - 2-story Production Building (بناية الإنتاج) opposite Fire Station (بناية الإطفاء)
 * - Huge expanded BRC fence & roads, Gate, Telecom Tower, Muster Point
 * - Buried bottle-shaped Gravel & Water Seal Chamber (غرفة الحصى) + inline flare Check Valves
 */
export function buildTankPumpsAndSatelliteZones(
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  tags: EquipmentTag[],
  parent: THREE.Group,
  isSoftwareGl: boolean,
  maxAniso: number,
  initialSim: SimulationState,
): {
  tankPumpsDynamic: TankPumpsDynamicHandles;
  windsockArm: THREE.Group;
  instExteriorShell: THREE.Group;
  tankInletNozzleId: string;
  meterFeedInletNozzleId: string;
} {
  const g = new THREE.Group();
  g.name = 'SatelliteZonesAndTankPumps';
  parent.add(g);

  // =========================================================================
  // 1. EXPANDED PAVED ROAD GRID & LARGE PERIMETER
  // =========================================================================
  const addRoad = (w: number, d: number, x: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), mat);
    m.position.set(x, 0.03, z);
    m.receiveShadow = true;
    g.add(m);
  };
  const addWalk = (w: number, d: number, x: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), materials.sidewalkPaver);
    m.position.set(x, 0.07, z);
    m.receiveShadow = true;
    g.add(m);
  };

  // Outer perimeter ring roads inside the expanded BRC fence
  // Keeps Z = -60 and Z = -34 aligned with underground flare & metering crossings
  addRoad(276, 6.4, 10, -60, materials.asphaltRoadEW);
  addRoad(276, 6.4, 10, 220, materials.asphaltRoadEW);
  addRoad(6.4, 280, -128, 80, materials.asphaltRoadNS);
  addRoad(6.4, 280, 148, 80, materials.asphaltRoadNS);

  // Upper E-W road (Z = -34, below منظومة العدادات)
  addRoad(276, 5.6, 10, -34, materials.asphaltRoadEW);
  // NW spur road above بناية الكهرباء (Z = -26, West side)
  addRoad(88, 4.4, -84, -26, materials.asphaltRoadEW);

  // Main E-W Boulevard (Z = 166): between بناية الإنتاج/Power/الدقيقة (Z=150) & بناية الإطفاء (Z=182)
  addRoad(276, 6.4, 10, 166, materials.asphaltRoadEW);
  // Entrance driveway apron out through West BRC Gate (X = -145, Z = 166)
  addRoad(24, 8.4, -140, 166, materials.asphaltPlain);

  // Central N-S Spine Road (X = -40) and East Access Road (X = 50, between Inst Bldg & Tank Pumps)
  addRoad(5.6, 254, -40, 93, materials.asphaltRoadNS);
  addRoad(5.6, 254, 50, 93, materials.asphaltRoadNS);

  // Clean intersections
  for (const ix of [-128, -40, 50, 148]) {
    for (const iz of [-60, -34, 166, 220]) {
      addRoad(6.8, 6.8, ix, iz, materials.asphaltPlain);
    }
  }
  addWalk(270, 1.4, 10, 162.1);
  addWalk(270, 1.4, 10, 169.9);

  // =========================================================================
  // 2. LARGE GREEN BRC WELDED-MESH PERIMETER FENCE (InstancedMesh)
  // =========================================================================
  const brcMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.45,
    metalness: 0.35,
  });
  const brcWireMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.42,
    metalness: 0.4,
  });

  const fenceMinX = -145;
  const fenceMaxX = 165;
  // North fence at Z = -68 keeps North Road (Z=-60) & Metering Station inside,
  // while placing Gravel/Water Seal Chambers (Z=-78), Check Valves (-71.8), and Flares (-102) OUTSIDE!
  const fenceMinZ = -68;
  const fenceMaxZ = 245;
  const gateMinZ = 161.2;
  const gateMaxZ = 170.8;

  interface FenceSeg {
    x1: number;
    z1: number;
    x2: number;
    z2: number;
  }
  const fenceSegs: FenceSeg[] = [
    { x1: fenceMinX, z1: fenceMinZ, x2: fenceMaxX, z2: fenceMinZ }, // North
    { x1: fenceMaxX, z1: fenceMinZ, x2: fenceMaxX, z2: fenceMaxZ }, // East
    { x1: fenceMaxX, z1: fenceMaxZ, x2: fenceMinX, z2: fenceMaxZ }, // South
    { x1: fenceMinX, z1: fenceMaxZ, x2: fenceMinX, z2: gateMaxZ },  // West-South
    { x1: fenceMinX, z1: gateMinZ, x2: fenceMinX, z2: fenceMinZ },  // West-North
  ];

  const postPositions: [number, number][] = [];
  const panelList: { x: number; z: number; len: number; rotY: number }[] = [];
  for (const s of fenceSegs) {
    const dx = s.x2 - s.x1;
    const dz = s.z2 - s.z1;
    const totalLen = Math.hypot(dx, dz);
    const panels = Math.max(1, Math.round(totalLen / 4.5));
    const stepLen = totalLen / panels;
    const rotY = -Math.atan2(dz, dx);
    for (let i = 0; i <= panels; i++) {
      const t = i / panels;
      postPositions.push([s.x1 + dx * t, s.z1 + dz * t]);
    }
    for (let i = 0; i < panels; i++) {
      const t = (i + 0.5) / panels;
      panelList.push({ x: s.x1 + dx * t, z: s.z1 + dz * t, len: stepLen, rotY });
    }
  }

  const postInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.055, 0.055, 2.6, 8),
    brcMat,
    postPositions.length,
  );
  const fDummy = new THREE.Object3D();
  postPositions.forEach(([px, pz], idx) => {
    fDummy.position.set(px, 1.3, pz);
    fDummy.rotation.set(0, 0, 0);
    fDummy.scale.set(1, 1, 1);
    fDummy.updateMatrix();
    postInst.setMatrixAt(idx, fDummy.matrix);
  });
  postInst.instanceMatrix.needsUpdate = true;
  g.add(postInst);

  const railInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 0.065, 0.065),
    brcWireMat,
    panelList.length * 3,
  );
  let rIdx = 0;
  for (const p of panelList) {
    for (const ry of [0.4, 1.35, 2.25]) {
      fDummy.position.set(p.x, ry, p.z);
      fDummy.rotation.set(0, p.rotY, 0);
      fDummy.scale.set(p.len, 1, 1);
      fDummy.updateMatrix();
      railInst.setMatrixAt(rIdx++, fDummy.matrix);
    }
  }
  railInst.instanceMatrix.needsUpdate = true;
  g.add(railInst);

  const picketInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.018, 0.018, 2.1, 5),
    brcWireMat,
    panelList.length * 4,
  );
  let pIdx = 0;
  for (const p of panelList) {
    const ux = Math.cos(-p.rotY);
    const uz = Math.sin(-p.rotY);
    for (let k = -1.5; k <= 1.5; k += 1) {
      const off = k * (p.len / 4.5);
      fDummy.position.set(p.x + ux * off, 1.25, p.z + uz * off);
      fDummy.rotation.set(0, 0, 0);
      fDummy.scale.set(1, 1, 1);
      fDummy.updateMatrix();
      picketInst.setMatrixAt(pIdx++, fDummy.matrix);
    }
  }
  picketInst.instanceMatrix.needsUpdate = true;
  g.add(picketInst);

  // =========================================================================
  // 3. BURIED BOTTLE-SHAPED GRAVEL & WATER SEAL CHAMBER (غرفة الحصى) + CHECK VALVES
  // Centered at (39.5, 0, -78.0), inline before High & Low Flares (Z = -102)
  // =========================================================================
  const wsX = 39.5;
  const wsZ = -78.0;
  const wsGroup = new THREE.Group();
  wsGroup.name = 'water_seal_drum';

  // Concrete surface curb around buried inspection chamber
  const pitW = 15.6;
  const pitD = 6.2;
  const pitWalls: [number, number, number, number][] = [
    [pitW, 0.45, wsX, wsZ - pitD * 0.5],
    [pitW, 0.45, wsX, wsZ + pitD * 0.5],
    [0.45, pitD, wsX - pitW * 0.5, wsZ],
    [0.45, pitD, wsX + pitW * 0.5, wsZ],
  ];
  for (const [w, d, x, z] of pitWalls) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), materials.concreteDark);
    curb.position.set(x, 0.25, z);
    curb.receiveShadow = true;
    wsGroup.add(curb);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), materials.safetyYellow);
    stripe.position.set(x, 0.52, z);
    wsGroup.add(stripe);
  }
  // Dark cutaway earth/gravel bed covering the recessed pit floor
  const pitFloor = new THREE.Mesh(new THREE.BoxGeometry(pitW - 0.8, 0.08, pitD - 0.8), materials.gravel);
  pitFloor.position.set(wsX, 0.04, wsZ);
  pitFloor.receiveShadow = true;
  wsGroup.add(pitFloor);

  // Two buried bottle-shaped chambers (one for High Flare line at X=34, one for Low Flare line at X=45)
  const bottlePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.45, 0.05),
    new THREE.Vector2(1.68, 0.55),
    new THREE.Vector2(1.65, 1.55),
    new THREE.Vector2(1.15, 2.25),
    new THREE.Vector2(0.55, 2.75),
    new THREE.Vector2(0.55, 3.35),
    new THREE.Vector2(0.68, 3.45),
    new THREE.Vector2(0.0, 3.45),
  ];
  const bottleGeo = new THREE.LatheGeometry(bottlePts, 24);
  const bottleGlassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.22,
    metalness: 0.12,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const waterSealMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.15,
    metalness: 0.08,
    transparent: true,
    opacity: 0.62,
  });
  const gravelBedMat = new THREE.MeshStandardMaterial({
    color: 0x78716c,
    roughness: 0.94,
    metalness: 0.04,
  });
  const pebbleGeo = new THREE.DodecahedronGeometry(0.16, 0);

  for (const bx of [34.0, 45.0]) {
    // Semi-buried bottle body: bottom sits below ground level (-1.15m), neck rises to +2.3m
    const bottleBaseY = -1.15;
    const bottle = new THREE.Mesh(bottleGeo, bottleGlassMat);
    bottle.position.set(bx, bottleBaseY, wsZ + 0.2);
    wsGroup.add(bottle);

    // Concrete collar ring at ground grade around the bottle shoulder
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(1.62, 0.16, 10, 24),
      materials.concreteDark,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(bx, 0.12, wsZ + 0.2);
    wsGroup.add(collar);

    // Top bolted inspection manhole cap on bottle neck
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.72, 0.14, 18),
      materials.flangeSteel,
    );
    cap.position.set(bx, bottleBaseY + 3.45, wsZ + 0.2);
    wsGroup.add(cap);

    // Inner Gravel Layer (حصى) visible inside bottom of bottle
    const gravelLayer = new THREE.Mesh(
      new THREE.CylinderGeometry(1.52, 1.48, 1.05, 18),
      gravelBedMat,
    );
    gravelLayer.position.set(bx, bottleBaseY + 0.62, wsZ + 0.2);
    wsGroup.add(gravelLayer);

    // Rounded gravel stones on top of the gravel layer
    const pebbles = new THREE.InstancedMesh(pebbleGeo, gravelBedMat, 22);
    const pDummy = new THREE.Object3D();
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2 + (i % 3) * 0.4;
      const rad = 0.25 + ((i * 37) % 100) / 100 * 1.1;
      pDummy.position.set(
        bx + Math.cos(ang) * rad,
        bottleBaseY + 1.14 + ((i % 3) * 0.06),
        wsZ + 0.2 + Math.sin(ang) * rad,
      );
      pDummy.rotation.set(i * 0.7, i * 1.2, 0);
      pDummy.scale.set(0.9 + (i % 3) * 0.25, 0.65, 0.9 + (i % 2) * 0.3);
      pDummy.updateMatrix();
      pebbles.setMatrixAt(i, pDummy.matrix);
    }
    pebbles.instanceMatrix.needsUpdate = true;
    wsGroup.add(pebbles);

    // Water Seal Layer (ماء) floating above gravel layer to block flare flashback
    const waterLayer = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.55, 0.95, 18),
      waterSealMat,
    );
    waterLayer.position.set(bx, bottleBaseY + 1.62, wsZ + 0.2);
    wsGroup.add(waterLayer);

    // Submerged dip pipe inside bottle
    const dipPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 2.2, 12),
      materials.pipeFlare,
    );
    dipPipe.position.set(bx, bottleBaseY + 2.1, wsZ + 0.62);
    wsGroup.add(dipPipe);
  }

  // Connecting subterranean cross-manifold visual between the two bottle necks
  const wsPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 0.9),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture(
        'غرفة الحصى وعازل الماء',
        'BURIED BOTTLE GRAVEL & WATER SEAL',
        '#0c4a6e',
        '#e0f2fe',
        maxAniso,
      ),
      side: THREE.DoubleSide,
    }),
  );
  wsPlate.position.set(wsX, 2.95, wsZ + 0.5);
  wsGroup.add(wsPlate);

  tagInteractiveObject(wsGroup, 'water_seal_drum');
  g.add(wsGroup);

  // Two inline Check Valves (صمام مانع رجوع) on High & Low Flare lines right before entering the chamber
  for (const [cx, label] of [
    [34.0, 'CHECK VALVE · HIGH'],
    [45.0, 'CHECK VALVE · LOW'],
  ] as const) {
    const cvGroup = new THREE.Group();
    cvGroup.name = 'flare_check_valve';
    const cz = -71.8;
    const cy = 0.34;

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.72, 14),
      materials.valveRed,
    );
    body.rotation.x = Math.PI / 2;
    body.position.set(cx, cy, cz);
    cvGroup.add(body);

    const bonnet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.25, 0.38, 12),
      materials.safetyYellow,
    );
    bonnet.position.set(cx, cy + 0.32, cz);
    cvGroup.add(bonnet);

    for (const fz of [cz - 0.38, cz + 0.38]) {
      const fl = createFlangeMesh(0.18, new THREE.Vector3(0, 0, 1), materials);
      fl.position.set(cx, cy, fz);
      cvGroup.add(fl);
    }

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.48),
      new THREE.MeshBasicMaterial({
        map: createNameplateTexture('صمام مانع رجوع', label, '#7f1d1d', '#fef08a', maxAniso),
        side: THREE.DoubleSide,
      }),
    );
    plate.position.set(cx, cy + 1.05, cz);
    cvGroup.add(plate);

    tagInteractiveObject(cvGroup, 'flare_check_valve');
    g.add(cvGroup);
  }

  graph.registerNozzle({
    id: 'water_seal_hi_in',
    ownerId: 'water_seal_drum',
    label: 'Gravel/Water Seal High Flare Inlet',
    worldPos: new THREE.Vector3(34.0, 1.95, wsZ + 1.05),
    direction: new THREE.Vector3(0, 0, 1),
    radius: 0.15,
  });
  graph.registerNozzle({
    id: 'water_seal_hi_out',
    ownerId: 'water_seal_drum',
    label: 'Gravel/Water Seal High Flare Outlet',
    worldPos: new THREE.Vector3(34.0, 2.75, wsZ - 0.35),
    direction: new THREE.Vector3(0, 0, -1),
    radius: 0.15,
  });
  graph.registerNozzle({
    id: 'water_seal_lo_in',
    ownerId: 'water_seal_drum',
    label: 'Gravel/Water Seal Low Flare Inlet',
    worldPos: new THREE.Vector3(45.0, 1.95, wsZ + 1.05),
    direction: new THREE.Vector3(0, 0, 1),
    radius: 0.13,
  });
  graph.registerNozzle({
    id: 'water_seal_lo_out',
    ownerId: 'water_seal_drum',
    label: 'Gravel/Water Seal Low Flare Outlet',
    worldPos: new THREE.Vector3(45.0, 2.75, wsZ - 0.35),
    direction: new THREE.Vector3(0, 0, -1),
    radius: 0.13,
  });

  tags.push({
    id: 'water_seal_drum',
    nameAr: 'غرفة الحصى وعازل الماء للفلير (على شكل بطل)',
    nameEn: 'Buried Bottle Gravel & Water Seal Chamber',
    category: 'water_seal',
    focusTarget: new THREE.Vector3(wsX, 0.8, wsZ),
    focusDistance: 14,
  });
  tags.push({
    id: 'flare_check_valve',
    nameAr: 'صمام مانع رجوع للفلير',
    nameEn: 'Flare Check Valve',
    category: 'valve',
    focusTarget: new THREE.Vector3(34.0, 0.6, -71.8),
    focusDistance: 7,
  });

  // =========================================================================
  // 4. NORTH METERING STATION (منظومة العدادات - Z = -48)
  // =========================================================================
  const meterX = 6.0;
  const meterZ = -48.0;
  const mPad = new THREE.Mesh(new THREE.BoxGeometry(16, 0.18, 9.5), materials.concrete);
  mPad.position.set(meterX, 0.09, meterZ);
  mPad.receiveShadow = true;
  g.add(mPad);

  const mShedRoof = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.14, 6.2), materials.steelDark);
  mShedRoof.position.set(meterX, 3.8, meterZ);
  g.add(mShedRoof);
  for (const cx of [-5.2, 0, 5.2]) {
    for (const cz of [-2.8, 2.8]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.8, 0.16), materials.steelStruct);
      col.position.set(meterX + cx, 1.9, meterZ + cz);
      g.add(col);
    }
  }
  const mSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 0.8),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('منظومة العدادات', 'METERING STATION · EXPORT', '#064e3b', '#ecfdf5', maxAniso),
      side: THREE.DoubleSide,
    }),
  );
  mSign.position.set(meterX, 4.45, meterZ + 3.0);
  g.add(mSign);

  // =========================================================================
  // 5. ENLARGED FLOW TANKS A & B (الخزانات) — ACROSS MAIN BLVD (Z > 166)
  //    Centered at (104, 0, 194), medium distance east of بناية الدقيقة (X=40)
  // =========================================================================
  const bundCenterX = 104.0;
  const bundCenterZ = 194.0;
  const tankRadius = 6.8;
  const tankHeight = 8.4;
  const bundW = 26.0;
  const bundD = 38.0;
  const bundFloor = new THREE.Mesh(new THREE.BoxGeometry(bundW, 0.18, bundD), materials.gravel);
  bundFloor.position.set(bundCenterX, 0.09, bundCenterZ);
  bundFloor.receiveShadow = true;
  g.add(bundFloor);

  const bundWalls: [number, number, number, number][] = [
    [bundW + 0.6, 1.0, bundCenterX, bundCenterZ - bundD * 0.5],
    [bundW + 0.6, 1.0, bundCenterX, bundCenterZ + bundD * 0.5],
    [1.0, bundD + 0.8, bundCenterX - bundW * 0.5, bundCenterZ],
    [1.0, bundD + 0.8, bundCenterX + bundW * 0.5, bundCenterZ],
  ];
  for (const [bw, bd, bx, bz] of bundWalls) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.25, bd), materials.concreteDark);
    wall.position.set(bx, 0.62, bz);
    wall.receiveShadow = true;
    g.add(wall);
  }

  const tankMat = new THREE.MeshStandardMaterial({
    color: 0xe7e5e4,
    roughness: 0.42,
    metalness: 0.25,
  });

  const buildSingleTank = (id: 'flow_tank_a' | 'flow_tank_b', label: string, tx: number, tz: number) => {
    const tg = new THREE.Group();
    tg.name = id;

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(tankRadius + 0.25, tankRadius + 0.45, 0.32, 32),
      materials.concrete,
    );
    base.position.set(tx, 0.24, tz);
    tg.add(base);

    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(tankRadius, tankRadius, tankHeight, 32),
      tankMat,
    );
    cyl.position.set(tx, tankHeight * 0.5 + 0.4, tz);
    if (!isSoftwareGl) cyl.castShadow = true;
    cyl.receiveShadow = true;
    tg.add(cyl);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(tankRadius + 0.2, 1.6, 32),
      tankMat,
    );
    roof.position.set(tx, tankHeight + 1.2, tz);
    tg.add(roof);

    const rail = new THREE.Mesh(
      new THREE.TorusGeometry(tankRadius - 0.2, 0.05, 6, 32),
      materials.safetyYellow,
    );
    rail.rotation.x = Math.PI / 2;
    rail.position.set(tx, tankHeight + 0.45, tz);
    tg.add(rail);

    const gaugeBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, tankHeight - 1.0, 0.36),
      materials.steelDark,
    );
    gaugeBack.position.set(tx - tankRadius - 0.08, tankHeight * 0.5 + 0.4, tz);
    tg.add(gaugeBack);

    const barMaxH = tankHeight - 1.3;
    const barBaseY = 1.0;
    const levelBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, barMaxH, 0.26),
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: new THREE.Color(0x16a34a),
        emissiveIntensity: 0.45,
      }),
    );
    levelBar.position.set(tx - tankRadius - 0.14, barBaseY + barMaxH * 0.5, tz);
    tg.add(levelBar);

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 0.92),
      new THREE.MeshBasicMaterial({
        map: createNameplateTexture(label, 'FLOW TANK · خزانات الجريان', '#0f172a', '#fde047', maxAniso),
        side: THREE.DoubleSide,
      }),
    );
    plate.rotation.y = -Math.PI / 2;
    plate.position.set(tx - tankRadius - 0.2, 6.2, tz + 2.4);
    tg.add(plate);

    tagInteractiveObject(tg, id);
    g.add(tg);
    return { levelBar, barBaseY, barMaxH };
  };

  const tankAZ = 185.0;
  const tankBZ = 203.0;
  const tankA = buildSingleTank('flow_tank_a', 'FLOW TANK A', bundCenterX, tankAZ);
  const tankB = buildSingleTank('flow_tank_b', 'FLOW TANK B', bundCenterX, tankBZ);

  const tanksBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 1.15),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('الخزانات', 'CRUDE FLOW TANKS A & B', '#0f172a', '#fef08a', maxAniso),
      side: THREE.DoubleSide,
    }),
  );
  tanksBanner.position.set(bundCenterX, 11.4, bundCenterZ);
  g.add(tanksBanner);

  // Tank supply & recirculation headers on West side of bund
  createTee(
    'tanks_inlet_hdr',
    'Flow Tanks Supply Header',
    new THREE.Vector3(90.0, 0.42, 179.5),
    0.11,
    materials.pipeOil,
    graph,
    g,
    ['from_recip', 'to_a', 'to_b'],
  );
  createTee(
    'tanks_recirc_hdr',
    'Flow Tanks Recirculation Return Header',
    new THREE.Vector3(90.0, 1.05, 194.0),
    0.095,
    materials.pipeOil,
    graph,
    g,
    ['from_mov5', 'to_a', 'to_b'],
  );

  const tankWestX = bundCenterX - tankRadius; // 97.2
  graph.registerNozzle({
    id: 'flow_tank_a_in',
    ownerId: 'flow_tank_a',
    label: 'Flow Tank A Inlet',
    worldPos: new THREE.Vector3(tankWestX, 0.42, 182.2),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.11,
  });
  graph.registerNozzle({
    id: 'flow_tank_a_recirc',
    ownerId: 'flow_tank_a',
    label: 'Flow Tank A Recirculation Return',
    worldPos: new THREE.Vector3(tankWestX, 1.05, 187.4),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.095,
  });
  graph.registerNozzle({
    id: 'flow_tank_a_out',
    ownerId: 'flow_tank_a',
    label: 'Flow Tank A Suction Outlet',
    worldPos: new THREE.Vector3(tankWestX, 0.42, 185.0),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.12,
  });
  graph.registerNozzle({
    id: 'flow_tank_b_in',
    ownerId: 'flow_tank_b',
    label: 'Flow Tank B Inlet',
    worldPos: new THREE.Vector3(tankWestX, 0.42, 200.2),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.11,
  });
  graph.registerNozzle({
    id: 'flow_tank_b_recirc',
    ownerId: 'flow_tank_b',
    label: 'Flow Tank B Recirculation Return',
    worldPos: new THREE.Vector3(tankWestX, 1.05, 205.4),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.095,
  });
  graph.registerNozzle({
    id: 'flow_tank_b_out',
    ownerId: 'flow_tank_b',
    label: 'Flow Tank B Suction Outlet',
    worldPos: new THREE.Vector3(tankWestX, 0.42, 203.0),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.12,
  });

  graph.addPipe({
    id: 'pipe_tank_feed_a',
    label: 'Supply Header to Flow Tank A',
    fromNozzleId: 'tanks_inlet_hdr_to_a',
    toNozzleId: 'flow_tank_a_in',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(90.0, 0.42, 182.2)],
  });
  graph.addPipe({
    id: 'pipe_tank_feed_b',
    label: 'Supply Header to Flow Tank B',
    fromNozzleId: 'tanks_inlet_hdr_to_b',
    toNozzleId: 'flow_tank_b_in',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(90.0, 0.42, 200.2)],
  });
  graph.addPipe({
    id: 'pipe_recirc_to_a',
    label: 'Recirculation Header to Flow Tank A',
    fromNozzleId: 'tanks_recirc_hdr_to_a',
    toNozzleId: 'flow_tank_a_recirc',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(90.0, 1.05, 187.4)],
  });
  graph.addPipe({
    id: 'pipe_recirc_to_b',
    label: 'Recirculation Header to Flow Tank B',
    fromNozzleId: 'tanks_recirc_hdr_to_b',
    toNozzleId: 'flow_tank_b_recirc',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(90.0, 1.05, 205.4)],
  });

  tags.push({
    id: 'flow_tank_a',
    nameAr: 'خزان الجريان A (الخزانات)',
    nameEn: 'Flow Tank A',
    category: 'flow_tank',
    focusTarget: new THREE.Vector3(bundCenterX, 4.5, tankAZ),
    focusDistance: 26,
  });
  tags.push({
    id: 'flow_tank_b',
    nameAr: 'خزان الجريان B (الخزانات)',
    nameEn: 'Flow Tank B',
    category: 'flow_tank',
    focusTarget: new THREE.Vector3(bundCenterX, 4.5, tankBZ),
    focusDistance: 26,
  });

  // =========================================================================
  // 6. TANK PUMPS SKID WITH ROOFED CANOPY — ACROSS MAIN BLVD, ROTATED 90°
  //    Centered at (77.0, 0, 194.0); horizontal flow East (+X) -> West (-X)
  //    Rows (North -> South): P-101A | P-101B | P-102A | P-102B
  // =========================================================================
  const tpCenterX = 77.0;
  const tpCenterZ = 194.0;
  const tpW = 19.6;
  const tpD = 20.6;
  const tpRoofH = 5.4;

  const tpPad = new THREE.Mesh(new THREE.BoxGeometry(tpW, 0.18, tpD), materials.concrete);
  tpPad.position.set(tpCenterX, 0.09, tpCenterZ);
  tpPad.receiveShadow = true;
  g.add(tpPad);

  for (const cx of [-tpW * 0.46, 0, tpW * 0.46]) {
    for (const cz of [-tpD * 0.44, tpD * 0.44]) {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, tpRoofH, 0.24),
        materials.steelStruct,
      );
      col.position.set(tpCenterX + cx, tpRoofH * 0.5, tpCenterZ + cz);
      if (!isSoftwareGl) col.castShadow = true;
      g.add(col);
    }
  }
  const tpRoof = new THREE.Mesh(
    new THREE.BoxGeometry(tpW + 1.2, 0.18, tpD + 1.2),
    materials.steelDark,
  );
  tpRoof.position.set(tpCenterX, tpRoofH + 0.09, tpCenterZ);
  tpRoof.rotation.x = 0.025;
  if (!isSoftwareGl) tpRoof.castShadow = true;
  g.add(tpRoof);

  const tpPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, 1.05),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture(
        'سقيفة مضخات الخزانات',
        'BOOSTER A/B & MAIN A/B · ROTATED 90°',
        '#0f172a',
        '#38bdf8',
        maxAniso,
      ),
      side: THREE.DoubleSide,
    }),
  );
  tpPlate.position.set(tpCenterX, tpRoofH + 0.72, tpCenterZ - tpD * 0.46);
  g.add(tpPlate);

  const movRefs: Partial<Record<PlcMovId, MovVisualRef>> = {};
  const pumpRotors: Partial<Record<PlcPumpId, TankPumpRotorRef>> = {};

  const redPumpMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.3 });
  const yellowPumpMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.25 });
  const greyStrainerMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.55 });

  // Horizontal inline flow East (+X) -> West (-X)
  const buildStrainer = (id: 'strainer_a' | 'strainer_b', label: string, x: number, z: number) => {
    const sg = new THREE.Group();
    sg.name = id;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.85, 14), greyStrainerMat);
    pot.position.set(x, 0.56, z);
    if (!isSoftwareGl) pot.castShadow = true;
    sg.add(pot);

    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 14), materials.flangeSteel);
    lid.position.set(x, 1.0, z);
    sg.add(lid);

    const pdt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.16), materials.valveBlue);
    pdt.position.set(x, 1.24, z);
    sg.add(pdt);

    const pl = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.22),
      new THREE.MeshBasicMaterial({
        map: createNameplateTexture(label, 'PDT-001', '#1e293b', '#e2e8f0', maxAniso),
        side: THREE.DoubleSide,
      }),
    );
    pl.position.set(x, 1.54, z);
    sg.add(pl);

    tagInteractiveObject(sg, id);
    g.add(sg);

    graph.registerNozzle({
      id: `${id}_in`,
      ownerId: id,
      label: `${label} Inlet`,
      worldPos: new THREE.Vector3(x + 0.32, 0.42, z),
      direction: new THREE.Vector3(1, 0, 0),
      radius: 0.095,
    });
    graph.registerNozzle({
      id: `${id}_out`,
      ownerId: id,
      label: `${label} Outlet`,
      worldPos: new THREE.Vector3(x - 0.32, 0.42, z),
      direction: new THREE.Vector3(-1, 0, 0),
      radius: 0.095,
    });

    tags.push({
      id,
      nameAr: label === 'STRAINER A' ? 'المصفاة A (PDT-001A)' : 'المصفاة B (PDT-001B)',
      nameEn: label,
      category: 'strainer',
      focusTarget: new THREE.Vector3(x, 0.75, z),
      focusDistance: 5.5,
    });
  };

  // Skid pump rotated 90°: motor on East (+X), volute on West (-X), suction +X -> discharge -X
  const buildSkidPump = (
    id: PlcPumpId,
    label: string,
    sub: string,
    mat: THREE.MeshStandardMaterial,
    x: number,
    z: number,
    big: boolean,
  ) => {
    const pg = new THREE.Group();
    pg.name = id;
    const scale = big ? 1.18 : 0.96;

    const skid = new THREE.Mesh(new THREE.BoxGeometry(1.4 * scale, 0.14, 0.92 * scale), materials.steelDark);
    skid.position.set(x, 0.25, z);
    pg.add(skid);

    const volute = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.32 * scale, 0.38 * scale, 14), mat);
    volute.rotation.z = Math.PI / 2;
    volute.position.set(x - 0.28 * scale, 0.56, z);
    if (!isSoftwareGl) volute.castShadow = true;
    pg.add(volute);

    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.32, 10), materials.brass);
    rotor.rotation.z = Math.PI / 2;
    rotor.position.set(x, 0.56, z);
    pg.add(rotor);

    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.28 * scale, 0.58 * scale, 14), mat);
    motor.rotation.z = Math.PI / 2;
    motor.position.set(x + 0.34 * scale, 0.56, z);
    if (!isSoftwareGl) motor.castShadow = true;
    pg.add(motor);

    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 0.85,
    });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), beaconMat);
    beacon.position.set(x, 0.98, z);
    pg.add(beacon);

    const pl = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.28),
      new THREE.MeshBasicMaterial({
        map: createNameplateTexture(label, sub, '#0f172a', big ? '#fde047' : '#fca5a5', maxAniso),
        side: THREE.DoubleSide,
      }),
    );
    pl.position.set(x, 1.32, z - 0.35);
    pg.add(pl);

    tagInteractiveObject(pg, id);
    g.add(pg);

    pumpRotors[id] = { id, rotor, beaconMat };

    graph.registerNozzle({
      id: `${id}_in`,
      ownerId: id,
      label: `${label} Suction`,
      worldPos: new THREE.Vector3(x + 0.54 * scale, 0.42, z),
      direction: new THREE.Vector3(1, 0, 0),
      radius: 0.095,
    });
    graph.registerNozzle({
      id: `${id}_out`,
      ownerId: id,
      label: `${label} Discharge`,
      worldPos: new THREE.Vector3(x - 0.54 * scale, 0.42, z),
      direction: new THREE.Vector3(-1, 0, 0),
      radius: 0.095,
    });

    tags.push({
      id,
      nameAr: big ? `المضخة الرئيسية ${label}` : `مضخة البوستر ${label}`,
      nameEn: `${label} (${sub})`,
      category: 'tank_pump',
      focusTarget: new THREE.Vector3(x, 0.7, z),
      focusDistance: 6.5,
    });
  };

  // Suction tee from Enlarged Flow Tanks A & B -> East suction header (X=89.0, Z=194.0)
  createTee(
    'tank_suction_hdr',
    'Flow Tanks Common Suction Header',
    new THREE.Vector3(89.0, 0.42, 194.0),
    0.12,
    materials.pipeOil,
    graph,
    g,
    ['from_a', 'from_b', 'to_mov1', 'to_mov3'],
  );
  graph.addPipe({
    id: 'pipe_tank_a_to_suc_hdr',
    label: 'Flow Tank A to Suction Header',
    fromNozzleId: 'flow_tank_a_out',
    toNozzleId: 'tank_suction_hdr_from_a',
    radius: 0.12,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(89.0, 0.42, tankAZ)],
  });
  graph.addPipe({
    id: 'pipe_tank_b_to_suc_hdr',
    label: 'Flow Tank B to Suction Header',
    fromNozzleId: 'flow_tank_b_out',
    toNozzleId: 'tank_suction_hdr_from_b',
    radius: 0.12,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(89.0, 0.42, tankBZ)],
  });

  // 4 parallel rows rotated 90° (flow East -> West along -X):
  //   Booster A (P-101A) Z=186.5 | Booster B (P-101B) Z=191.5 | Main A (P-102A) Z=196.5 | Main B (P-102B) Z=201.5
  const movSpecs: { id: PlcMovId; label: string; x: number; y: number; z: number; dir: THREE.Vector3 }[] = [
    { id: 'mov_001', label: 'MOV-001 Strainer A Inlet', x: 83.2, y: 0.42, z: 186.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_002', label: 'MOV-002 P-101A Outlet', x: 74.2, y: 0.42, z: 186.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_003', label: 'MOV-003 Strainer B Inlet', x: 83.2, y: 0.42, z: 191.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_004', label: 'MOV-004 P-101B Outlet', x: 74.2, y: 0.42, z: 191.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_005', label: 'MOV-005 Recirculation to Tanks', x: 81.2, y: 1.05, z: 194.0, dir: new THREE.Vector3(1, 0, 0) },
    { id: 'mov_006', label: 'MOV-006 P-102A Inlet', x: 83.2, y: 0.42, z: 196.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_007', label: 'MOV-007 P-102A Outlet', x: 74.2, y: 0.42, z: 196.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_008', label: 'MOV-008 P-102B Inlet', x: 83.2, y: 0.42, z: 201.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_009', label: 'MOV-009 P-102B Outlet', x: 74.2, y: 0.42, z: 201.5, dir: new THREE.Vector3(-1, 0, 0) },
  ];

  for (const ms of movSpecs) {
    const { group: mg, ref } = createPlcMovMesh(
      ms.id,
      ms.label,
      new THREE.Vector3(ms.x, ms.y, ms.z),
      ms.dir,
      0.095,
      materials,
      graph,
      isSoftwareGl,
      maxAniso,
    );
    g.add(mg);
    movRefs[ms.id] = ref;
    tags.push({
      id: ms.id,
      nameAr: `الصمام الآلي ${ms.id.toUpperCase().replace('_', '-')}`,
      nameEn: ms.label,
      category: 'mov',
      focusTarget: new THREE.Vector3(ms.x, ms.y + 0.4, ms.z),
      focusDistance: 5.0,
    });
  }

  buildStrainer('strainer_a', 'STRAINER A', 80.7, 186.5);
  buildStrainer('strainer_b', 'STRAINER B', 80.7, 191.5);
  buildSkidPump('p101a', 'P-101A', 'BOOSTER A', redPumpMat, 77.5, 186.5, false);
  buildSkidPump('p101b', 'P-101B', 'BOOSTER B', redPumpMat, 77.5, 191.5, false);
  buildSkidPump('p102a', 'P-102A', 'MAIN A', yellowPumpMat, 77.5, 196.5, true);
  buildSkidPump('p102b', 'P-102B', 'MAIN B', yellowPumpMat, 77.5, 201.5, true);

  // Booster Common Discharge Header at West side of Boosters (X=71.8, Z=189.0)
  createTee(
    'booster_dis_hdr',
    'Booster Common Discharge Header',
    new THREE.Vector3(71.8, 0.42, 189.0),
    0.11,
    materials.pipeOil,
    graph,
    g,
    ['from_mov2', 'from_mov4', 'to_mov5', 'to_mov6', 'to_mov8'],
  );

  // Main Export Common Header at West side of Main Pumps (X=71.8, Z=199.0)
  createTee(
    'buzrgan_export_hdr',
    'Main Pumps Export Header',
    new THREE.Vector3(71.8, 0.42, 199.0),
    0.12,
    materials.pipeOil,
    graph,
    g,
    ['from_mov7', 'from_mov9', 'to_buzrgan'],
  );

  const buzMonument = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.85, 0.75),
    materials.concreteDark,
  );
  buzMonument.position.set(64.5, 0.42, 199.0);
  g.add(buzMonument);
  const buzFlange = createFlangeMesh(0.12, new THREE.Vector3(1, 0, 0), materials);
  buzFlange.position.set(64.5, 0.42, 199.0);
  g.add(buzFlange);
  const buzPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 0.6),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture(
        'BUZRGAN - FAO LINE',
        'CRUDE OIL EXPORT HEADER',
        '#064e3b',
        '#ecfdf5',
        maxAniso,
      ),
      side: THREE.DoubleSide,
    }),
  );
  buzPlate.position.set(64.5, 1.48, 199.0);
  g.add(buzPlate);

  graph.registerNozzle({
    id: 'buzrgan_fao_tiein',
    ownerId: 'buzrgan_line',
    label: 'Crude Oil to Buzrgan-Fao Pipeline',
    worldPos: new THREE.Vector3(64.5, 0.42, 199.0),
    direction: new THREE.Vector3(1, 0, 0),
    radius: 0.12,
  });

  // Booster A branch (Z = 186.5)
  graph.addPipe({
    id: 'pipe_tank_to_mov1',
    label: 'Suction Header to MOV-001',
    fromNozzleId: 'tank_suction_hdr_to_mov1',
    toNozzleId: 'mov_001_in',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(89.0, 0.42, 186.5),
    ],
  });
  graph.addPipe({
    id: 'pipe_mov1_to_str_a',
    label: 'MOV-001 to Strainer A',
    fromNozzleId: 'mov_001_out',
    toNozzleId: 'strainer_a_in',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_str_a_to_p101a',
    label: 'Strainer A to Booster P-101A',
    fromNozzleId: 'strainer_a_out',
    toNozzleId: 'p101a_in',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_p101a_to_mov2',
    label: 'Booster P-101A to MOV-002',
    fromNozzleId: 'p101a_out',
    toNozzleId: 'mov_002_in',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_mov2_to_booster_hdr',
    label: 'MOV-002 to Booster Header',
    fromNozzleId: 'mov_002_out',
    toNozzleId: 'booster_dis_hdr_from_mov2',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(71.8, 0.42, 186.5)],
  });

  // Booster B branch (Z = 191.5)
  graph.addPipe({
    id: 'pipe_tank_to_mov3',
    label: 'Suction Header to MOV-003',
    fromNozzleId: 'tank_suction_hdr_to_mov3',
    toNozzleId: 'mov_003_in',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(89.0, 0.42, 191.5),
    ],
  });
  graph.addPipe({
    id: 'pipe_mov3_to_str_b',
    label: 'MOV-003 to Strainer B',
    fromNozzleId: 'mov_003_out',
    toNozzleId: 'strainer_b_in',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_str_b_to_p101b',
    label: 'Strainer B to Booster P-101B',
    fromNozzleId: 'strainer_b_out',
    toNozzleId: 'p101b_in',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_p101b_to_mov4',
    label: 'Booster P-101B to MOV-004',
    fromNozzleId: 'p101b_out',
    toNozzleId: 'mov_004_in',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_mov4_to_booster_hdr',
    label: 'MOV-004 to Booster Header',
    fromNozzleId: 'mov_004_out',
    toNozzleId: 'booster_dis_hdr_from_mov4',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(71.8, 0.42, 191.5)],
  });

  // MOV-005 Recirculation branch returning overhead East to Flow Tanks
  graph.addPipe({
    id: 'pipe_booster_hdr_to_mov5',
    label: 'Booster Header to MOV-005 Recirculation',
    fromNozzleId: 'booster_dis_hdr_to_mov5',
    toNozzleId: 'mov_005_in',
    radius: 0.09,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(71.8, 1.05, 194.0),
      new THREE.Vector3(80.6, 1.05, 194.0),
    ],
  });
  graph.addPipe({
    id: 'pipe_mov5_to_tanks_recirc',
    label: 'MOV-005 Recirculation Return to Flow Tanks',
    fromNozzleId: 'mov_005_out',
    toNozzleId: 'tanks_recirc_hdr_from_mov5',
    radius: 0.09,
    fluidType: 'oil',
  });

  // Main Pump Branches A (Z = 196.5) & B (Z = 201.5) fed overhead from Booster Header
  graph.addPipe({
    id: 'pipe_booster_hdr_to_mov6',
    label: 'Booster Header to MOV-006',
    fromNozzleId: 'booster_dis_hdr_to_mov6',
    toNozzleId: 'mov_006_in',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(71.8, 1.48, 194.0),
      new THREE.Vector3(85.6, 1.48, 194.0),
      new THREE.Vector3(85.6, 1.48, 196.5),
      new THREE.Vector3(85.6, 0.42, 196.5),
    ],
  });
  graph.addPipe({
    id: 'pipe_mov6_to_p102a',
    label: 'MOV-006 to Main Pump P-102A',
    fromNozzleId: 'mov_006_out',
    toNozzleId: 'p102a_in',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_p102a_to_mov7',
    label: 'Main Pump P-102A to MOV-007',
    fromNozzleId: 'p102a_out',
    toNozzleId: 'mov_007_in',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_mov7_to_buzrgan',
    label: 'MOV-007 to Main Export Header',
    fromNozzleId: 'mov_007_out',
    toNozzleId: 'buzrgan_export_hdr_from_mov7',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(71.8, 0.42, 196.5)],
  });

  graph.addPipe({
    id: 'pipe_booster_hdr_to_mov8',
    label: 'Booster Header to MOV-008',
    fromNozzleId: 'booster_dis_hdr_to_mov8',
    toNozzleId: 'mov_008_in',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(71.8, 1.48, 194.0),
      new THREE.Vector3(85.6, 1.48, 194.0),
      new THREE.Vector3(85.6, 1.48, 201.5),
      new THREE.Vector3(85.6, 0.42, 201.5),
    ],
  });
  graph.addPipe({
    id: 'pipe_mov8_to_p102b',
    label: 'MOV-008 to Main Pump P-102B',
    fromNozzleId: 'mov_008_out',
    toNozzleId: 'p102b_in',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_p102b_to_mov9',
    label: 'Main Pump P-102B to MOV-009',
    fromNozzleId: 'p102b_out',
    toNozzleId: 'mov_009_in',
    radius: 0.095,
    fluidType: 'oil',
  });
  graph.addPipe({
    id: 'pipe_mov9_to_buzrgan',
    label: 'MOV-009 to Main Export Header',
    fromNozzleId: 'mov_009_out',
    toNozzleId: 'buzrgan_export_hdr_from_mov9',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(71.8, 0.42, 201.5)],
  });

  graph.addPipe({
    id: 'pipe_buzrgan_main_export',
    label: 'Crude Oil to Buzrgan-Fao Pipeline',
    fromNozzleId: 'buzrgan_export_hdr_to_buzrgan',
    toNozzleId: 'buzrgan_fao_tiein',
    radius: 0.12,
    fluidType: 'oil',
  });

  // =========================================================================
  // 7. POWER STATION — 15m × 30m STEEL TRUSS SHED (150m FROM SEPARATORS: Z = 150)
  // Two electrical transformers at the West end + indoor switchgear cabinets inside
  // =========================================================================
  const psX = 2.0;
  const psZ = 150.0;
  const psW = 30.0;
  const psD = 15.0;
  const psEaveH = 6.2;
  const psPeakH = 8.4;
  const psGroup = new THREE.Group();
  psGroup.name = 'power_station';

  const psPad = new THREE.Mesh(new THREE.BoxGeometry(psW, 0.24, psD), materials.concrete);
  psPad.position.set(psX, 0.12, psZ);
  psPad.receiveShadow = true;
  psGroup.add(psPad);

  // Steel H-columns along 30m span (every 7.5m)
  for (const cx of [-14.2, -7.1, 0, 7.1, 14.2]) {
    for (const cz of [-7.0, 7.0]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, psEaveH, 0.32), materials.steelStruct);
      col.position.set(psX + cx, psEaveH * 0.5 + 0.12, psZ + cz);
      if (!isSoftwareGl) col.castShadow = true;
      psGroup.add(col);
    }
    // Roof steel truss cross-tie + pitched rafters
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, psD), materials.steelStruct);
    tie.position.set(psX + cx, psEaveH + 0.08, psZ);
    psGroup.add(tie);
  }

  // Pitched steel gable roof (30m x 15m)
  const slopeLen = Math.hypot(psD * 0.5 + 0.6, psPeakH - psEaveH);
  const slopeAng = Math.atan2(psPeakH - psEaveH, psD * 0.5);
  for (const side of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(psW + 1.0, 0.18, slopeLen), materials.steelDark);
    slab.position.set(psX, (psEaveH + psPeakH) * 0.5, psZ + side * (psD * 0.25 + 0.15));
    slab.rotation.x = side * slopeAng;
    if (!isSoftwareGl) slab.castShadow = true;
    psGroup.add(slab);
  }

  // Fully ENCLOSED industrial steel building (all 4 walls + gable end triangles + double doors + louvers)
  const psCladMat = new THREE.MeshStandardMaterial({
    color: 0xd8d5ce,
    roughness: 0.72,
    metalness: 0.16,
  });
  const psBackWall = new THREE.Mesh(
    new THREE.BoxGeometry(psW, psEaveH, 0.28),
    psCladMat,
  );
  psBackWall.position.set(psX, psEaveH * 0.5 + 0.12, psZ - psD * 0.5 + 0.14);
  if (!isSoftwareGl) psBackWall.castShadow = true;
  psGroup.add(psBackWall);

  const psFrontWall = new THREE.Mesh(
    new THREE.BoxGeometry(psW, psEaveH, 0.28),
    psCladMat,
  );
  psFrontWall.position.set(psX, psEaveH * 0.5 + 0.12, psZ + psD * 0.5 - 0.14);
  if (!isSoftwareGl) psFrontWall.castShadow = true;
  psGroup.add(psFrontWall);

  const psEastWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, psEaveH, psD),
    psCladMat,
  );
  psEastWall.position.set(psX + psW * 0.5 - 0.14, psEaveH * 0.5 + 0.12, psZ);
  if (!isSoftwareGl) psEastWall.castShadow = true;
  psGroup.add(psEastWall);

  const psWestWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, psEaveH, psD),
    psCladMat,
  );
  psWestWall.position.set(psX - psW * 0.5 + 0.14, psEaveH * 0.5 + 0.12, psZ);
  if (!isSoftwareGl) psWestWall.castShadow = true;
  psGroup.add(psWestWall);

  // Gable end triangles closing the roof peaks on West & East ends
  const psGableShape = new THREE.Shape();
  psGableShape.moveTo(-psD * 0.5, 0);
  psGableShape.lineTo(psD * 0.5, 0);
  psGableShape.lineTo(0, psPeakH - psEaveH);
  psGableShape.closePath();
  const psGableGeo = new THREE.ExtrudeGeometry(psGableShape, {
    depth: 0.28,
    bevelEnabled: false,
  });
  psGableGeo.rotateY(Math.PI / 2);
  for (const gx of [psX - psW * 0.5, psX + psW * 0.5 - 0.28]) {
    const gWall = new THREE.Mesh(psGableGeo, psCladMat);
    gWall.position.set(gx, psEaveH + 0.12, psZ);
    psGroup.add(gWall);
  }

  // Front double maintenance doors, personnel doors, and ventilation louvers
  for (const dx of [-6.0, 4.5]) {
    const dDoor = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.6, 0.12),
      materials.steelStruct,
    );
    dDoor.position.set(psX + dx, 1.92, psZ + psD * 0.5 + 0.04);
    psGroup.add(dDoor);
  }
  const pDoor = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 2.35, 0.12),
    materials.steelDark,
  );
  pDoor.position.set(psX + 10.6, 1.3, psZ + psD * 0.5 + 0.04);
  psGroup.add(pDoor);

  for (const lx of [-10.5, -1.0, 9.2]) {
    const louverF = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 1.1, 0.12),
      materials.steelDark,
    );
    louverF.position.set(psX + lx, 4.85, psZ + psD * 0.5 + 0.04);
    psGroup.add(louverF);

    const louverB = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 1.1, 0.12),
      materials.steelDark,
    );
    louverB.position.set(psX + lx, 4.85, psZ - psD * 0.5 - 0.04);
    psGroup.add(louverB);
  }

  // Two large electrical power transformers mounted at the West end pad outside the closed wall
  const xfmrPad = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.2, psD - 2.0),
    materials.concreteDark,
  );
  xfmrPad.position.set(psX - psW * 0.5 - 2.4, 0.1, psZ);
  xfmrPad.receiveShadow = true;
  psGroup.add(xfmrPad);

  for (const tz of [psZ - 3.6, psZ + 3.4]) {
    const tx = psX - psW * 0.5 - 2.4;
    const xBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 2.8), materials.concreteDark);
    xBase.position.set(tx, 0.31, tz);
    psGroup.add(xBase);

    const xTank = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 2.0), materials.steelStruct);
    xTank.position.set(tx, 1.62, tz);
    if (!isSoftwareGl) xTank.castShadow = true;
    psGroup.add(xTank);

    for (const fz of [-1.1, 1.1]) {
      const fins = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.85, 0.22), materials.steelDark);
      fins.position.set(tx, 1.52, tz + fz);
      psGroup.add(fins);
    }

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.0, 12), materials.steelStruct);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(tx, 3.22, tz - 0.45);
    psGroup.add(drum);

    for (const bxOff of [-0.65, 0, 0.65]) {
      const bushing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.12, 0.85, 8),
        new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.35 }),
      );
      bushing.position.set(tx + bxOff, 3.22, tz + 0.4);
      psGroup.add(bushing);
    }

    // Enclosed busbar duct feeding from transformer into closed Power Station West wall
    const busDuct = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.45, 0.65),
      materials.steelDark,
    );
    busDuct.position.set(tx + 1.8, 2.55, tz);
    psGroup.add(busDuct);
  }

  // Indoor Switchgear cabinets inside the closed East half (preserved handles)
  const cabMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.52, metalness: 0.32 });
  for (let i = 0; i < 6; i++) {
    const cx = psX + 1.5 + i * 2.05;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.92, 2.65, 1.65), cabMat);
    cab.position.set(cx, 1.56, psZ - 1.8);
    psGroup.add(cab);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.24, 0.06), materials.steelDark);
    trim.position.set(cx, 2.62, psZ - 0.96);
    psGroup.add(trim);

    const meter = new THREE.Mesh(
      new THREE.PlaneGeometry(0.45, 0.28),
      new THREE.MeshBasicMaterial({ color: 0x0f172a }),
    );
    meter.position.set(cx, 2.1, psZ - 0.95);
    psGroup.add(meter);
  }

  const powerStationBreakerLever = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.18, 0.22),
    materials.valveRed,
  );
  powerStationBreakerLever.position.set(psX + 5.6, 1.55, psZ - 0.9);
  psGroup.add(powerStationBreakerLever);

  const powerStationBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: new THREE.Color(0x22c55e),
    emissiveIntensity: 0.9,
  });
  // Exterior live-status beacon mounted right above front maintenance door
  const psBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), powerStationBeaconMat);
  psBeacon.position.set(psX + 4.5, 4.15, psZ + psD * 0.5 + 0.16);
  psGroup.add(psBeacon);

  const psSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 1.15),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture(
        'POWER STATION · 15×30m',
        'بناية مغلقة · محولتان + سويج گير داخلي',
        '#0f172a',
        '#fde047',
        maxAniso,
      ),
      side: THREE.DoubleSide,
    }),
  );
  psSign.position.set(psX, psEaveH + 0.9, psZ + psD * 0.5 + 0.25);
  psGroup.add(psSign);

  // Underground Power Cable Trench Marker from Power Station east & south across Main Blvd to Tank Pumps (77, 194)
  const cableDuctEW = new THREE.Mesh(new THREE.BoxGeometry(62, 0.08, 0.48), materials.safetyYellow);
  cableDuctEW.position.set(42, 0.04, 158.8);
  g.add(cableDuctEW);
  const cableDuctNS = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 26), materials.safetyYellow);
  cableDuctNS.position.set(73, 0.04, 171.8);
  g.add(cableDuctNS);

  tagInteractiveObject(psGroup, 'power_station');
  g.add(psGroup);

  tags.push({
    id: 'power_station',
    nameAr: 'محطة الطاقة (power station · جملون 15×30م)',
    nameEn: 'Tank Pumps Power Station (15x30m Truss)',
    category: 'power_station',
    focusTarget: new THREE.Vector3(psX, 3.0, psZ),
    focusDistance: 32,
  });

  // =========================================================================
  // 8. INSTRUMENTATION BUILDING (بناية الدقيقة) — 150m FROM SEPARATORS (X = 40, Z = 150)
  // Gable truss roof, 2nd floor surrounded by windows on all 4 sides,
  // exterior stairs, ground-floor rooms, central PC-sized PLC monitor + PLC panel + UPS
  // =========================================================================
  const instX = 40.0;
  const instZ = 150.0;
  const instW = 14.0;
  const instD = 10.0;
  const instRoot = new THREE.Group();
  instRoot.name = 'inst_building';

  const instPad = new THREE.Mesh(new THREE.BoxGeometry(instW + 1.8, 0.24, instD + 1.8), materials.concreteDark);
  instPad.position.set(instX, 0.12, instZ);
  instPad.receiveShadow = true;
  instRoot.add(instPad);

  const instExteriorShell = new THREE.Group();
  instExteriorShell.name = 'inst_exterior_shell';
  instRoot.add(instExteriorShell);

  const instWallMat = new THREE.MeshStandardMaterial({
    color: 0xe5e0d8,
    roughness: 0.78,
    metalness: 0.06,
  });
  const instWinMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 0.28,
    roughness: 0.18,
    metalness: 0.65,
  });

  // Ground floor body (Y = 0.24 .. 3.64) + interior room dividers visible through windows/doors
  const gfBody = new THREE.Mesh(new THREE.BoxGeometry(instW, 3.4, instD), instWallMat);
  gfBody.position.set(instX, 1.94, instZ);
  if (!isSoftwareGl) gfBody.castShadow = true;
  gfBody.receiveShadow = true;
  instExteriorShell.add(gfBody);

  // Ground-floor room doors & windows representing multiple ground rooms
  for (const dx of [-4.6, -1.6, 1.6, 4.6]) {
    const gfDoor = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.25, 0.08), materials.steelStruct);
    gfDoor.position.set(instX + dx, 1.36, instZ + instD * 0.5 + 0.04);
    instExteriorShell.add(gfDoor);

    const gfLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.28),
      new THREE.MeshBasicMaterial({
        map: createNameplateTexture(
          dx < -3 ? 'مخزن' : dx < 0 ? 'مختبر' : dx < 3 ? 'مكاتب' : 'بطاريات',
          'ROOM',
          '#1e293b',
          '#f8fafc',
          maxAniso,
        ),
        side: THREE.DoubleSide,
      }),
    );
    gfLabel.position.set(instX + dx, 2.72, instZ + instD * 0.5 + 0.06);
    instExteriorShell.add(gfLabel);
  }

  // Story slab trim band (Y = 3.64)
  const storyBand = new THREE.Mesh(new THREE.BoxGeometry(instW + 0.5, 0.28, instD + 0.5), materials.steelDark);
  storyBand.position.set(instX, 3.64, instZ);
  instExteriorShell.add(storyBand);

  // 2nd floor body (Y = 3.78 .. 7.18) with panoramic windows on ALL 4 SIDES
  const sfBody = new THREE.Mesh(new THREE.BoxGeometry(instW, 3.4, instD), instWallMat);
  sfBody.position.set(instX, 5.48, instZ);
  if (!isSoftwareGl) sfBody.castShadow = true;
  instExteriorShell.add(sfBody);

  // Windows on South (+Z) and North (-Z) facades
  for (const side of [-1, 1]) {
    for (const wx of [-4.8, -1.6, 1.6, 4.8]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 1.55), instWinMat);
      win.position.set(instX + wx, 5.55, instZ + side * (instD * 0.5 + 0.03));
      if (side < 0) win.rotation.y = Math.PI;
      instExteriorShell.add(win);
    }
  }
  // Windows on East (+X) and West (-X) facades
  for (const side of [-1, 1]) {
    for (const wz of [-2.8, 0, 2.8]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.55), instWinMat);
      win.position.set(instX + side * (instW * 0.5 + 0.03), 5.55, instZ + wz);
      win.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      instExteriorShell.add(win);
    }
  }

  // Triangular Gable Truss Roof (جملون مثلث)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-instD * 0.5 - 0.3, 0);
  gableShape.lineTo(instD * 0.5 + 0.3, 0);
  gableShape.lineTo(0, 2.75);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: instW + 0.6,
    bevelEnabled: false,
  });
  gableGeo.rotateY(Math.PI / 2);
  const gableMesh = new THREE.Mesh(gableGeo, materials.steelDark);
  gableMesh.position.set(instX - instW * 0.5 - 0.3, 7.18, instZ);
  if (!isSoftwareGl) gableMesh.castShadow = true;
  instExteriorShell.add(gableMesh);

  // (Exterior staircase removed per user request)

  const instPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.05),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('بناية الدقيقة', 'GABLE ROOF · 2ND FLOOR PLC ROOM', '#0f172a', '#38bdf8', maxAniso),
      side: THREE.DoubleSide,
    }),
  );
  instPlate.position.set(instX, 8.2, instZ + instD * 0.5 + 0.35);
  instExteriorShell.add(instPlate);

  tagInteractiveObject(instRoot, 'inst_building');
  g.add(instRoot);

  // 2nd-floor PLC Room Interior (windows on all 4 sides + central PC-sized PLC monitor + PLC panel + UPS)
  const plcInteriorGroup = new THREE.Group();
  plcInteriorGroup.name = 'plc_room_interior';
  plcInteriorGroup.visible = false;

  const plcFloorY = 3.72;
  const plcFloor = new THREE.Mesh(
    new THREE.BoxGeometry(13.2, 0.18, 9.2),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 }),
  );
  plcFloor.position.set(instX, plcFloorY, instZ);
  plcInteriorGroup.add(plcFloor);

  // Ground-floor partition walls shown when inspecting building interior
  for (const px of [instX - 3.2, instX, instX + 3.2]) {
    const partWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 3.2, 8.8),
      new THREE.MeshStandardMaterial({ color: 0xd6d3cd, roughness: 0.85 }),
    );
    partWall.position.set(px, 1.84, instZ);
    plcInteriorGroup.add(partWall);
  }

  // Low knee walls + panoramic window strips on all 4 sides of the 2nd floor
  const wallMatIn = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.82 });
  const winPaneInMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const lowW = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.05, 0.16), wallMatIn);
    lowW.position.set(instX, plcFloorY + 0.6, instZ + side * 4.55);
    plcInteriorGroup.add(lowW);

    const glassW = new THREE.Mesh(new THREE.PlaneGeometry(13.0, 1.65), winPaneInMat);
    glassW.position.set(instX, plcFloorY + 1.95, instZ + side * 4.55);
    plcInteriorGroup.add(glassW);

    const sideLow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 9.2), wallMatIn);
    sideLow.position.set(instX + side * 6.55, plcFloorY + 0.6, instZ);
    plcInteriorGroup.add(sideLow);

    const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 1.65), winPaneInMat);
    sideGlass.rotation.y = Math.PI / 2;
    sideGlass.position.set(instX + side * 6.55, plcFloorY + 1.95, instZ);
    plcInteriorGroup.add(sideGlass);
  }
  const ceilIn = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.14, 9.2), materials.buildingWall);
  ceilIn.position.set(instX, plcFloorY + 3.2, instZ);
  plcInteriorGroup.add(ceilIn);

  const plcLight = new THREE.PointLight(0xf8fafc, isSoftwareGl ? 0 : 14, 18, 1.4);
  plcLight.position.set(instX, plcFloorY + 2.7, instZ);
  plcInteriorGroup.add(plcLight);

  // Small PC-sized PLC Monitor Screen RIGHT IN THE CENTER of the 2nd floor
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.78, 0.95), materials.concreteDark);
  desk.position.set(instX, plcFloorY + 0.48, instZ);
  plcInteriorGroup.add(desk);

  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.12), materials.steelDark);
  stand.position.set(instX, plcFloorY + 0.98, instZ - 0.1);
  plcInteriorGroup.add(stand);

  const plcCanvas = document.createElement('canvas');
  plcCanvas.width = 1024;
  plcCanvas.height = 640;
  const plcCtx = plcCanvas.getContext('2d')!;
  drawPlcMonitorTexture(plcCtx, initialSim);
  const plcTex = new THREE.CanvasTexture(plcCanvas);
  plcTex.colorSpace = THREE.SRGBColorSpace;
  plcTex.anisotropy = maxAniso;

  const plcMonitorMat = new THREE.MeshStandardMaterial({
    map: plcTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: plcTex,
    emissiveIntensity: 0.52,
    roughness: 0.22,
  });

  const monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.72, 0.06), materials.steelDark);
  monitorFrame.position.set(instX, plcFloorY + 1.38, instZ - 0.1);
  plcInteriorGroup.add(monitorFrame);

  const monitorMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.64), plcMonitorMat);
  monitorMesh.position.set(instX, plcFloorY + 1.38, instZ - 0.06);
  monitorMesh.userData.plcMonitor = true;
  tagInteractiveObject(monitorMesh, 'plc_monitor_screen');
  plcInteriorGroup.add(monitorMesh);

  // PLC Control Cabinet / Panel right beside the desk (West side)
  const plcCab = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 2.15, 0.75),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5, metalness: 0.35 }),
  );
  plcCab.position.set(instX - 2.1, plcFloorY + 1.15, instZ - 0.35);
  plcInteriorGroup.add(plcCab);
  const plcCabLed = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.18),
    new THREE.MeshBasicMaterial({ color: 0x22c55e }),
  );
  plcCabLed.position.set(instX - 2.1, plcFloorY + 1.85, instZ + 0.04);
  plcInteriorGroup.add(plcCabLed);
  const plcCabSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.26),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('PLC PANEL', 'خزانة الكونترول', '#0f172a', '#38bdf8', maxAniso),
    }),
  );
  plcCabSign.position.set(instX - 2.1, plcFloorY + 1.5, instZ + 0.04);
  plcInteriorGroup.add(plcCabSign);

  // UPS Unit beside the desk (East side)
  const upsCab = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 1.85, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.4 }),
  );
  upsCab.position.set(instX + 2.05, plcFloorY + 1.0, instZ - 0.35);
  plcInteriorGroup.add(upsCab);
  const upsLcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.45, 0.22),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  upsLcd.position.set(instX + 2.05, plcFloorY + 1.55, instZ + 0.06);
  plcInteriorGroup.add(upsLcd);
  const upsSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.24),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('UPS UNIT', 'طاقة احتياطية', '#0f172a', '#fde047', maxAniso),
    }),
  );
  upsSign.position.set(instX + 2.05, plcFloorY + 1.2, instZ + 0.06);
  plcInteriorGroup.add(upsSign);

  g.add(plcInteriorGroup);

  tags.push({
    id: 'inst_building',
    nameAr: 'بناية الدقيقة (جملون مثلث · PLC · UPS)',
    nameEn: 'Instrumentation & PLC Building',
    category: 'building',
    focusTarget: new THREE.Vector3(instX, 4.0, instZ),
    focusDistance: 24,
  });

  // =========================================================================
  // 9. PRODUCTION BUILDING (2-STORY), OPPOSITE FIRE STATION, GATE, TELECOM, MUSTER
  // (safety_caravans & work_caravans removed per user request)
  // =========================================================================
  // بناية الإنتاج (طابقين) at X = -32, Z = 150 (150m from separators!)
  const prodX = -32.0;
  const prodZ = 150.0;
  const prodW = 14.0;
  const prodH = 7.0;
  const prodD = 9.0;
  const prodGroup = new THREE.Group();
  prodGroup.name = 'admin_building';

  const prodPad = new THREE.Mesh(new THREE.BoxGeometry(prodW + 1.6, 0.2, prodD + 1.6), materials.concrete);
  prodPad.position.set(prodX, 0.1, prodZ);
  prodPad.receiveShadow = true;
  prodGroup.add(prodPad);

  const prodBody = new THREE.Mesh(
    new THREE.BoxGeometry(prodW, prodH, prodD),
    new THREE.MeshStandardMaterial({ color: 0xd9d4cc, roughness: 0.78 }),
  );
  prodBody.position.set(prodX, prodH * 0.5 + 0.2, prodZ);
  if (!isSoftwareGl) prodBody.castShadow = true;
  prodBody.receiveShadow = true;
  prodGroup.add(prodBody);

  const prodBand = new THREE.Mesh(new THREE.BoxGeometry(prodW + 0.4, 0.26, prodD + 0.4), materials.steelDark);
  prodBand.position.set(prodX, 3.7, prodZ);
  prodGroup.add(prodBand);

  const prodRoof = new THREE.Mesh(new THREE.BoxGeometry(prodW + 0.6, 0.28, prodD + 0.6), materials.steelDark);
  prodRoof.position.set(prodX, prodH + 0.34, prodZ);
  prodGroup.add(prodRoof);

  for (const fy of [2.0, 5.3]) {
    for (const wx of [-4.6, -1.6, 1.6, 4.6]) {
      const winF = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.2), materials.buildingWindow);
      winF.position.set(prodX + wx, fy, prodZ + prodD * 0.5 + 0.03);
      prodGroup.add(winF);

      const winB = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.2), materials.buildingWindow);
      winB.rotation.y = Math.PI;
      winB.position.set(prodX + wx, fy, prodZ - prodD * 0.5 - 0.03);
      prodGroup.add(winB);
    }
  }
  const prodDoor = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.5, 0.14), materials.steelStruct);
  prodDoor.position.set(prodX, 1.45, prodZ + prodD * 0.5 + 0.04);
  prodGroup.add(prodDoor);

  const prodPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 0.95),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('بناية الإنتاج', '2-STORY PRODUCTION BUILDING', '#0f172a', '#fde047', maxAniso),
      side: THREE.DoubleSide,
    }),
  );
  prodPlate.position.set(prodX, prodH + 0.98, prodZ + prodD * 0.5 + 0.1);
  prodGroup.add(prodPlate);

  tagInteractiveObject(prodGroup, 'admin_building');
  g.add(prodGroup);
  tags.push({
    id: 'admin_building',
    nameAr: 'بناية الإنتاج (طابقين)',
    nameEn: '2-Story Production Building',
    category: 'building',
    focusTarget: new THREE.Vector3(prodX, 3.6, prodZ),
    focusDistance: 24,
  });

  // بناية الإطفاء across the N-S road, to the LEFT (-X) of بناية الإنتاج (X = -56, Z = 150)
  const fireX = -56.0;
  const fireZ = 150.0;
  const fireGroup = new THREE.Group();
  fireGroup.name = 'fire_bldg';
  const fPad = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.2, 12.6), materials.concrete);
  fPad.position.set(fireX, 0.1, fireZ);
  fPad.receiveShadow = true;
  fireGroup.add(fPad);

  const fBody = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 4.6, 11.2),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.72 }),
  );
  fBody.position.set(fireX, 2.5, fireZ);
  if (!isSoftwareGl) fBody.castShadow = true;
  fireGroup.add(fBody);

  // Two wide fire-truck bay doors facing East (+X) across N-S road toward بناية الإنتاج
  for (const bz of [-2.8, 2.8]) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.2, 3.6), materials.steelDark);
    bay.position.set(fireX + 4.12, 1.8, fireZ + bz);
    fireGroup.add(bay);
  }
  const fRoof = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.24, 11.8), materials.steelDark);
  fRoof.position.set(fireX, 4.92, fireZ);
  fireGroup.add(fRoof);

  const fPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 0.88),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('بناية الإطفاء', 'FIRE STATION · يسار بناية الإنتاج', '#7f1d1d', '#fef08a', maxAniso),
      side: THREE.DoubleSide,
    }),
  );
  fPlate.rotation.y = Math.PI / 2;
  fPlate.position.set(fireX + 4.18, 5.55, fireZ);
  fireGroup.add(fPlate);
  tagInteractiveObject(fireGroup, 'fire_bldg');
  g.add(fireGroup);
  tags.push({
    id: 'fire_bldg',
    nameAr: 'بناية الإطفاء (يسار بناية الإنتاج)',
    nameEn: 'Fire Station',
    category: 'building',
    focusTarget: new THREE.Vector3(fireX, 2.4, fireZ),
    focusDistance: 20,
  });

  // Fire water tank near Muster Point (-114, 182), placed safely ~20m away at (-94, 182)
  const fwX = -94.0;
  const fwZ = 182.0;
  const fwPad = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.7, 0.24, 24), materials.concrete);
  fwPad.position.set(fwX, 0.12, fwZ);
  g.add(fwPad);
  const fwTank = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 4.8, 22), materials.valveRed);
  fwTank.position.set(fwX, 2.6, fwZ);
  if (!isSoftwareGl) fwTank.castShadow = true;
  g.add(fwTank);
  const fwRoof = new THREE.Mesh(new THREE.ConeGeometry(3.25, 0.8, 22), materials.valveRed);
  fwRoof.position.set(fwX, 5.4, fwZ);
  g.add(fwRoof);
  const fwPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 0.72),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('خزان مياه الإطفاء', 'FIRE WATER TANK', '#7f1d1d', '#fef08a', maxAniso),
      side: THREE.DoubleSide,
    }),
  );
  fwPlate.position.set(fwX, 6.2, fwZ);
  g.add(fwPlate);

  // برج الاتصالات (West yard)
  const telX = -82.0;
  const telZ = 62.0;
  const telGroup = new THREE.Group();
  telGroup.name = 'telecom_tower';
  const telBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 4.2), materials.concreteDark);
  telBase.position.set(telX, 0.12, telZ);
  telGroup.add(telBase);
  for (const [lx, lz] of [
    [-1.2, -1.2],
    [1.2, -1.2],
    [-1.2, 1.2],
    [1.2, 1.2],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 22, 6), materials.valveRed);
    leg.position.set(telX + lx * 0.55, 11.0, telZ + lz * 0.55);
    leg.rotation.z = lx > 0 ? 0.045 : -0.045;
    leg.rotation.x = lz > 0 ? -0.045 : 0.045;
    telGroup.add(leg);
  }
  const telBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: new THREE.Color(0xef4444), emissiveIntensity: 1.3 }),
  );
  telBeacon.position.set(telX, 22.3, telZ);
  telGroup.add(telBeacon);
  const telPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 0.68),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('برج الاتصالات', 'TELECOM TOWER', '#0f172a', '#fde047', maxAniso),
      side: THREE.DoubleSide,
    }),
  );
  telPlate.position.set(telX, 3.2, telZ + 2.2);
  telGroup.add(telPlate);
  tagInteractiveObject(telGroup, 'telecom_tower');
  g.add(telGroup);
  tags.push({
    id: 'telecom_tower',
    nameAr: 'برج الاتصالات',
    nameEn: 'Telecom Lattice Tower',
    category: 'building',
    focusTarget: new THREE.Vector3(telX, 8.0, telZ),
    focusDistance: 20,
  });

  // بوابة الدخول (Entrance Gate on West BRC fence at X = -145, Z = 166)
  const gateX = -145.0;
  const gateZ = 166.0;
  const gateGroup = new THREE.Group();
  gateGroup.name = 'entrance_gate';
  const guardHouse = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.9, 3.4), materials.buildingWall);
  guardHouse.position.set(gateX + 2.4, 1.45, gateZ - 5.8);
  gateGroup.add(guardHouse);
  for (const pz of [gateZ - 4.8, gateZ + 4.8]) {
    const gPost = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.8, 0.55), materials.steelStruct);
    gPost.position.set(gateX, 2.4, pz);
    gateGroup.add(gPost);
  }
  const archSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 1.15),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('بوابة الدخول · محطة النور', 'AL-NOOR OIL STATION', '#064e3b', '#fef08a', maxAniso),
      side: THREE.DoubleSide,
    }),
  );
  archSign.rotation.y = Math.PI / 2;
  archSign.position.set(gateX, 4.9, gateZ);
  gateGroup.add(archSign);
  tagInteractiveObject(gateGroup, 'entrance_gate');
  g.add(gateGroup);
  tags.push({
    id: 'entrance_gate',
    nameAr: 'بوابة الدخول',
    nameEn: 'Station Main Entrance Gate',
    category: 'building',
    focusTarget: new THREE.Vector3(gateX, 2.2, gateZ),
    focusDistance: 18,
  });

  // نقطة التجمع (Muster Point inside West Gate)
  const mpX = -114.0;
  const mpZ = 182.0;
  const musterGroup = new THREE.Group();
  musterGroup.name = 'muster_point';
  const mpPad = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.16, 7.6), materials.concrete);
  mpPad.position.set(mpX, 0.08, mpZ);
  mpPad.receiveShadow = true;
  musterGroup.add(mpPad);
  const mpGreen = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 0.03, 6.9),
    new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.75 }),
  );
  mpGreen.position.set(mpX, 0.17, mpZ);
  musterGroup.add(mpGreen);

  for (const cx of [-2.4, 2.4]) {
    for (const cz of [-1.5, 1.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 8), materials.steelStruct);
      col.position.set(mpX + cx, 1.65, mpZ + cz);
      musterGroup.add(col);
    }
  }
  const mpCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.14, 3.8),
    new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.5 }),
  );
  mpCanopy.position.set(mpX, 3.18, mpZ);
  musterGroup.add(mpCanopy);

  const mpBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 0.95),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('نقطة التجمع', 'MUSTER POINT · SAFE ZONE', '#064e3b', '#ecfdf5', maxAniso),
      side: THREE.DoubleSide,
    }),
  );
  mpBoard.position.set(mpX, 3.85, mpZ - 2.6);
  musterGroup.add(mpBoard);

  const mastX = mpX + 4.0;
  const mastZ = mpZ - 2.8;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 6.0, 10), materials.flangeSteel);
  mast.position.set(mastX, 3.0, mastZ);
  musterGroup.add(mast);

  const windsockArm = new THREE.Group();
  windsockArm.position.set(mastX, 5.9, mastZ);
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  for (let i = 0; i < 4; i++) {
    const r0 = 0.26 - i * 0.04;
    const r1 = 0.22 - i * 0.04;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(r1, r0, 0.4, 10, 1, true),
      i % 2 === 0 ? orangeMat : whiteMat,
    );
    seg.rotation.z = -Math.PI / 2;
    seg.position.set(0.3 + i * 0.4, -i * 0.03, 0);
    windsockArm.add(seg);
  }
  musterGroup.add(windsockArm);
  tagInteractiveObject(musterGroup, 'muster_point');
  g.add(musterGroup);

  tags.push({
    id: 'muster_point',
    nameAr: 'نقطة التجمع الآمنة',
    nameEn: 'Emergency Muster Point',
    category: 'safety',
    focusTarget: new THREE.Vector3(mpX, 1.8, mpZ),
    focusDistance: 16,
  });

  // Nozzles connecting Metering Station & Flow Tanks back to Reciprocating Pumps Dual Path
  graph.registerNozzle({
    id: 'metering_station_feed_in',
    ownerId: 'export_metering_pd',
    label: 'North Metering Station Feed',
    worldPos: new THREE.Vector3(meterX, 0.34, meterZ + 2.6),
    direction: new THREE.Vector3(0, 0, 1),
    radius: 0.11,
  });

  return {
    tankPumpsDynamic: {
      tankALevelBar: tankA.levelBar,
      tankABaseY: tankA.barBaseY,
      tankAMaxH: tankA.barMaxH,
      tankBLevelBar: tankB.levelBar,
      tankBBaseY: tankB.barBaseY,
      tankBMaxH: tankB.barMaxH,
      movRefs,
      pumpRotors,
      powerStationBeaconMat,
      powerStationBreakerLever,
      plcRoom: {
        interiorGroup: plcInteriorGroup,
        monitorMesh,
        monitorMat: plcMonitorMat,
        monitorCtx: plcCtx,
        monitorTex: plcTex,
      },
    },
    windsockArm,
    instExteriorShell,
    tankInletNozzleId: 'tanks_inlet_hdr_from_recip',
    meterFeedInletNozzleId: 'metering_station_feed_in',
  };
}
