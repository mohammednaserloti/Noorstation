import * as THREE from 'three';
import { createFlangeMesh, tagInteractiveObject } from './equipmentBuilders';
import { StationMaterials, createNameplateTexture } from './materials';
import { PipingGraphBuilder } from './nozzleRegistry';
import { EquipmentTag, PlcMovId, PlcPumpId, SimulationState } from './types';
import {
  createScatteredLightBeamMaterial,
  createSoftFixtureHaloMaterial,
  createSoftGroundPoolMaterial,
} from './softLightEffects';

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
  upsLcdMat: THREE.MeshBasicMaterial;
}

export interface PowerStationRoomHandles {
  interiorLight: THREE.PointLight;
  feederPanelMesh: THREE.Mesh;
  feederPanelCtx: CanvasRenderingContext2D;
  feederPanelTex: THREE.CanvasTexture;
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
  powerStationRoom: PowerStationRoomHandles;
  plcRoom: PlcRoomHandles;
}

export function drawPowerStationFeederPanelTexture(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sg = sim.switchgear;
  const busUp =
    sg.sourceSelector === 'utility'
      ? sim.powerOk && sg.utilityBreakerClosed && !sg.faults.utilityLoss
      : sim.generatorsRunning.a || sim.generatorsRunning.b;
  const feeders = sim.plcUps?.feeders ?? {
    controlMain160A: true,
    powerStationFeed: true,
    plc220v63A: true,
    coolingVfdB: true,
  };

  // Beige industrial panel housing matching attached photo
  ctx.fillStyle = '#d3cec2';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#6b665c';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Header strip
  ctx.fillStyle = busUp ? '#14532d' : '#7f1d1d';
  ctx.fillRect(14, 14, w - 28, 44);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    busUp ? 'POWER STATION · FEEDER PANEL (LIVE)' : 'POWER STATION · NO BUS POWER',
    w / 2,
    36,
  );

  const rows: {
    seq?: string;
    en: string;
    ar: string;
    on: boolean;
    amps: string;
  }[] = [
    { seq: undefined, en: 'COOLING VFD 2', ar: 'تبريد V.F.D B', on: feeders.coolingVfdB, amps: '14A' },
    { seq: 'ثالثاً', en: 'SPARE 63A', ar: '220V الى PLC الدقيقة', on: feeders.plc220v63A, amps: '18A' },
    { seq: 'أولاً', en: 'SPARE 160A', ar: 'مغذي السيطرة الرئيسي', on: feeders.controlMain160A, amps: '62A' },
    { seq: 'ثانياً', en: 'CONTROL ROOM SWB', ar: 'محطة القدرة POWER STATION', on: feeders.powerStationFeed, amps: '88A' },
  ];

  const startY = 72;
  const rowH = 126;
  rows.forEach((r, idx) => {
    const y = startY + idx * rowH;
    // Compartment door
    ctx.fillStyle = '#e0dbd0';
    ctx.fillRect(16, y, w - 32, rowH - 10);
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = 3;
    ctx.strokeRect(16, y, w - 32, rowH - 10);

    // Engraved English plate
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(w / 2 - 90, y + 6, 180, 22);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(w / 2 - 90, y + 6, 180, 22);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(r.en, w / 2, y + 17);

    // Breaker housing (black MCCB box)
    ctx.fillStyle = '#27272a';
    ctx.fillRect(w / 2 - 78, y + 34, 156, 70);
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 2;
    ctx.strokeRect(w / 2 - 78, y + 34, 156, 70);

    // Breaker toggle status
    ctx.fillStyle = r.on ? '#16a34a' : '#dc2626';
    ctx.fillRect(w / 2 + 4, y + 48, 60, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(r.on ? 'ON' : 'OFF', w / 2 + 34, y + 69);

    // Trip indicator LED
    ctx.fillStyle = r.on && busUp ? '#4ade80' : '#475569';
    ctx.beginPath();
    ctx.arc(w / 2 - 40, y + 69, 8, 0, Math.PI * 2);
    ctx.fill();

    // Analog Ammeter on right
    const mx = w - 82;
    const my = y + 44;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx, my, 48, 48);
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 3;
    ctx.strokeRect(mx, my, 48, 48);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx + 24, my + 40, 26, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx + 24, my + 40);
    const needleAng = r.on && busUp ? Math.PI * 1.62 : Math.PI * 1.18;
    ctx.lineTo(mx + 24 + Math.cos(needleAng) * 22, my + 40 + Math.sin(needleAng) * 22);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(r.on && busUp ? r.amps : '0A', mx + 24, my + 12);

    // Red sequence label (أولاً / ثانياً / ثالثاً) on left side (matching photo)
    if (r.seq) {
      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(r.seq, 24, y + 68);
    }
    // White Arabic sticker beside MCCB
    ctx.fillStyle = '#fefce8';
    ctx.fillRect(86, y + 44, 108, 44);
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = 1;
    ctx.strokeRect(86, y + 44, 108, 44);
    ctx.fillStyle = '#18181b';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(r.ar.slice(0, 18), 140, y + 60);
    if (r.ar.length > 18) {
      ctx.fillText(r.ar.slice(18), 140, y + 76);
    }
  });

  // Bottom strip: مسقفة الإنارة
  ctx.fillStyle = '#c8c2b4';
  ctx.fillRect(16, startY + 4 * rowH, w - 32, 42);
  ctx.strokeStyle = '#78716c';
  ctx.strokeRect(16, startY + 4 * rowH, w - 32, 42);
  ctx.fillStyle = '#1c1917';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('مسقفة الإنارة  ·  INT. LGT S/S SCKT + HVAC', w / 2, startY + 4 * rowH + 22);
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
    const mismatch = Boolean(m.mismatch) || (m.opening > 0.08 && m.opening < 0.92);
    // Official PEG T1 p.1 Valve body color: FAULT=VIOLET, MISMATCH=YELLOW, OPEN=GREEN, CLOSED=RED
    ctx.fillStyle = m.fault ? '#9333ea' : mismatch ? '#eab308' : open ? '#16a34a' : '#dc2626';
    ctx.fillRect(x - 24, y - 13, 48, 26);
    // Command indicator cap: open cmd=green, close cmd=red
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

  // Official PEG T1 p.1 Pump colors: FAULT=VIOLET, NO INFO/LOCAL=YELLOW, RUN(OPEN)=GREEN, STOP(CLOSE)=RED
  const drawPump = (id: PlcPumpId, x: number, y: number, label: string) => {
    const p = plc.pumps[id];
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fillStyle = p.faultTrip ? '#9333ea' : !p.remote ? '#eab308' : p.running ? '#16a34a' : '#dc2626';
    ctx.fill();
    ctx.strokeStyle = p.faultTrip ? '#d8b4fe' : p.running ? '#4ade80' : '#111827';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = p.running || p.faultTrip ? '#ffffff' : '#ffffff';
    ctx.font = 'bold 12px "IBM Plex Mono", monospace';
    ctx.fillText(label, x, y + 4);
    ctx.fillStyle = p.faultTrip ? '#7e22ce' : !p.remote ? '#a16207' : p.running ? '#15803d' : '#b91c1c';
    ctx.font = 'bold 12px "IBM Plex Mono", monospace';
    ctx.fillText(p.faultTrip ? 'FAULT' : !p.remote ? 'LOCAL' : p.running ? 'RUN' : 'STOP', x, y + 38);
  };

  drawPump('p101a', 355, 220, 'P-101A');
  drawPump('p101b', 355, 370, 'P-101B');
  drawPump('p102a', 700, 220, 'P-102A');
  drawPump('p102b', 700, 370, 'P-102B');

  // Export header label + transmitter values (FT-018A/B per Progetti HMI & AI_4)
  const ftA = plc.ft018a ?? plc.ft010a;
  const ftB = plc.ft018b ?? plc.ft010b;
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 15px "IBM Plex Mono", monospace';
  ctx.fillText(`PT-019A: ${plc.pt019a.toFixed(2)} bar · FT-018A: ${ftA.toFixed(1)} m³/h`, 730, 120);
  ctx.fillText(`PT-019B: ${plc.pt019b.toFixed(2)} bar · FT-018B: ${ftB.toFixed(1)} m³/h`, 730, 445);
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
  // 1. EXPANDED PAVED ROAD GRID & LARGE PERIMETER (Non-overlapping segments — zero Z-fighting)
  // =========================================================================
  const roadTopY = 0.06;
  const addRoad = (w: number, d: number, x: number, z: number, mat: THREE.Material) => {
    if (w <= 0.01 || d <= 0.01) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, roadTopY, d), mat);
    m.position.set(x, roadTopY * 0.5, z);
    m.receiveShadow = true;
    g.add(m);
  };
  const addRoadSpanX = (x1: number, x2: number, z: number, d: number, mat: THREE.Material) => {
    const w = x2 - x1;
    if (w <= 0.01) return;
    addRoad(w, d, (x1 + x2) * 0.5, z, mat);
  };
  const addRoadSpanZ = (x: number, z1: number, z2: number, w: number, mat: THREE.Material) => {
    const d = z2 - z1;
    if (d <= 0.01) return;
    addRoad(w, d, x, (z1 + z2) * 0.5, mat);
  };
  const addWalk = (x1: number, x2: number, d: number, z: number) => {
    const w = x2 - x1;
    if (w <= 0.01) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), materials.sidewalkPaver);
    m.position.set((x1 + x2) * 0.5, 0.07, z);
    m.receiveShadow = true;
    g.add(m);
  };

  // Road centerlines & exact widths (used to compute 100% disjoint spans)
  const nsRoads: { x: number; w: number }[] = [
    { x: -128, w: 6.4 }, // West Perimeter  (-131.2 .. -124.8)
    { x: -40, w: 5.6 },  // Central Spine   (-42.8  .. -37.2)
    { x: 50, w: 5.6 },   // East Access     ( 47.2  ..  52.8)
    { x: 148, w: 6.4 },  // East Perimeter  (144.8  .. 151.2)
  ];
  const ewRoads: { z: number; d: number }[] = [
    { z: -60, d: 6.4 },  // North Perimeter (-63.2  .. -56.8)
    { z: -34, d: 5.6 },  // Upper Road      (-36.8  .. -31.2)
    { z: 166, d: 6.4 },  // Main Boulevard  (162.8  .. 169.2)
    { z: 220, d: 6.4 },  // South Perimeter (216.8  .. 223.2)
  ];
  const spurZ = 23.5;
  const spurD = 4.4; // West spur right beside بناية الكهرباء (21.3 .. 25.7)

  // E-W road spans between N-S intersections
  for (const ew of ewRoads) {
    for (let i = 0; i < nsRoads.length - 1; i++) {
      const x1 = nsRoads[i].x + nsRoads[i].w * 0.5;
      const x2 = nsRoads[i + 1].x - nsRoads[i + 1].w * 0.5;
      addRoadSpanX(x1, x2, ew.z, ew.d, materials.asphaltRoadEW);
    }
  }
  // West spur E-W span between West Perimeter (-128) and Central Spine (-40)
  addRoadSpanX(
    nsRoads[0].x + nsRoads[0].w * 0.5,
    nsRoads[1].x - nsRoads[1].w * 0.5,
    spurZ,
    spurD,
    materials.asphaltRoadEW,
  );

  // N-S road spans between E-W intersections (split West & Central roads around the West spur too)
  for (const ns of nsRoads) {
    const hasSpur = ns.x === -128 || ns.x === -40;
    const zCrossings: { z: number; d: number }[] = hasSpur
      ? [
          ewRoads[0],
          ewRoads[1],
          { z: spurZ, d: spurD },
          ewRoads[2],
          ewRoads[3],
        ]
      : ewRoads;

    for (let j = 0; j < zCrossings.length - 1; j++) {
      const z1 = zCrossings[j].z + zCrossings[j].d * 0.5;
      const z2 = zCrossings[j + 1].z - zCrossings[j + 1].d * 0.5;
      addRoadSpanZ(ns.x, z1, z2, ns.w, materials.asphaltRoadNS);
    }
  }

  // Exact-fit intersection squares (zero overlap with adjacent spans)
  for (const ns of nsRoads) {
    for (const ew of ewRoads) {
      addRoad(ns.w, ew.d, ns.x, ew.z, materials.asphaltPlain);
    }
  }
  addRoad(nsRoads[0].w, spurD, nsRoads[0].x, spurZ, materials.asphaltPlain);
  addRoad(nsRoads[1].w, spurD, nsRoads[1].x, spurZ, materials.asphaltPlain);

  // Entrance driveway apron out through West BRC Gate (flush with West Perimeter outer edge X = -131.2)
  addRoadSpanX(-152, nsRoads[0].x - nsRoads[0].w * 0.5, 166, 6.4, materials.asphaltPlain);

  // Sidewalks along Main Boulevard (Z = 166), broken cleanly across N-S road intersections
  for (const sz of [162.1, 169.9]) {
    for (let i = 0; i < nsRoads.length - 1; i++) {
      const x1 = nsRoads[i].x + nsRoads[i].w * 0.5;
      const x2 = nsRoads[i + 1].x - nsRoads[i + 1].w * 0.5;
      addWalk(x1, x2, 1.4, sz);
    }
  }

  // Street Lighting Poles along all roads, spaced every 50m (InstancedMesh — minimal draw calls)
  const poleSpecs: Array<{ x: number; z: number; rotY: number }> = [];
  const poleSpacing = 50;
  const endMargin = 10.0; // Clear of road intersections
  const poleShoulderOffset = 1.05;

  // Along E-W roads (arms point inward along +Z or -Z)
  for (const ew of ewRoads) {
    const northSide = ew.z === 220; // South perimeter lights face north into station
    const sideSign = northSide ? -1 : 1;
    const pz = ew.z + sideSign * (ew.d * 0.5 + poleShoulderOffset);
    // Avoid overlapping sidewalks right along Main Boulevard (Z=166)
    const adjPz = ew.z === 166 ? ew.z + (ew.d * 0.5 + 1.85) : pz;
    const rotY = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;

    for (let i = 0; i < nsRoads.length - 1; i++) {
      const x1 = nsRoads[i].x + nsRoads[i].w * 0.5 + endMargin;
      const x2 = nsRoads[i + 1].x - nsRoads[i + 1].w * 0.5 - endMargin;
      if (x2 <= x1) continue;
      for (let x = x1; x <= x2; x += poleSpacing) {
        poleSpecs.push({ x, z: adjPz, rotY });
      }
    }
  }
  // West spur E-W road (Z=23.5) — place centered pole(s) every 50m
  const spurMidX = (nsRoads[0].x + nsRoads[1].x) * 0.5;
  poleSpecs.push({ x: spurMidX, z: spurZ + spurD * 0.5 + poleShoulderOffset, rotY: Math.PI / 2 });

  // Along N-S roads (arms point inward along +X or -X)
  for (const ns of nsRoads) {
    const sideSign = ns.x === 148 ? -1 : 1; // Keep east perimeter poles inside the fence
    const px = ns.x + sideSign * (ns.w * 0.5 + poleShoulderOffset);
    const rotY = sideSign > 0 ? Math.PI : 0;
    const hasSpur = ns.x === -128 || ns.x === -40;
    const zCrossings: { z: number; d: number }[] = hasSpur
      ? [ewRoads[0], ewRoads[1], { z: spurZ, d: spurD }, ewRoads[2], ewRoads[3]]
      : ewRoads;

    for (let j = 0; j < zCrossings.length - 1; j++) {
      const z1 = zCrossings[j].z + zCrossings[j].d * 0.5 + endMargin;
      const z2 = zCrossings[j + 1].z - zCrossings[j + 1].d * 0.5 - endMargin;
      if (z2 <= z1) continue;
      for (let z = z1; z <= z2; z += poleSpacing) {
        // Keep clear of Fire Station bay doors & Production door
        if (ns.x === -40 && z >= 142 && z <= 158) continue;
        poleSpecs.push({ x: px, z, rotY });
      }
    }
  }

  if (poleSpecs.length > 0) {
    const poleSteelMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.38,
      metalness: 0.72,
    });
    const fixtureDarkMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.5,
      metalness: 0.55,
    });
    const coneGlowMat = createScatteredLightBeamMaterial({
      colorTop: 0xffeec4,
      colorBottom: 0xf4c46b,
      opacity: 0.24,
      edgePower: 2.9,
      falloffPower: 2.25,
      groundFadeEnd: 0.44,
    });
    const poolGlowMat = createSoftGroundPoolMaterial(0xffdfa0, 0.58);
    const haloGlowMat = createSoftFixtureHaloMaterial(0xffecc2, 0.72);

    const beamTopY = 7.84;
    const beamH = beamTopY - roadTopY; // Terminates cleanly at road asphalt surface
    const count = poleSpecs.length;
    const baseMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), materials.concrete, count);
    const shaftMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.085, 0.14, 7.6, 8), poleSteelMat, count);
    const armMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.85, 0.11, 0.11), poleSteelMat, count);
    const headMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.84, 0.16, 0.42), fixtureDarkMat, count);
    const lensMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.08, 0.32), materials.lampBulb, count);
    const coneMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 4.8, beamH, 24, 1, true), coneGlowMat, count);
    const poolMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(11.5, 28), poolGlowMat, count);
    const haloMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(2.1, 20), haloGlowMat, count);

    baseMesh.receiveShadow = true;
    baseMesh.name = 'street_light_bases';
    shaftMesh.name = 'street_light_poles';
    armMesh.name = 'street_light_arms';
    headMesh.name = 'street_light_heads';
    lensMesh.name = 'street_light_bulbs';
    coneMesh.name = 'street_light_cones';
    poolMesh.name = 'street_light_pools';
    haloMesh.name = 'street_light_halos';
    coneMesh.visible = false;
    poolMesh.visible = false;
    haloMesh.visible = false;
    coneMesh.renderOrder = 6;
    poolMesh.renderOrder = 5;
    haloMesh.renderOrder = 7;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const p = poleSpecs[i];
      const cosR = Math.cos(p.rotY);
      const sinR = Math.sin(p.rotY);
      const tipX = p.x + cosR * 1.82;
      const tipZ = p.z - sinR * 1.82;

      dummy.position.set(p.x, 0.28, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      baseMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, 0.56 + 3.8, p.z);
      dummy.updateMatrix();
      shaftMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x + cosR * 0.92, 8.05, p.z - sinR * 0.92);
      dummy.updateMatrix();
      armMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tipX, 7.96, tipZ);
      dummy.updateMatrix();
      headMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tipX, 7.86, tipZ);
      dummy.updateMatrix();
      lensMesh.setMatrixAt(i, dummy.matrix);

      // Soft Fresnel-faded air scatter from lens down to road surface (fades to 0 at ground)
      dummy.position.set(tipX, roadTopY + beamH * 0.5, tipZ);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      coneMesh.setMatrixAt(i, dummy.matrix);

      // Wide soft Gaussian light pool fading smoothly into asphalt
      dummy.position.set(tipX, roadTopY + 0.025, tipZ);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      poolMesh.setMatrixAt(i, dummy.matrix);

      // Soft fixture glare bloom directly underneath the luminaire lens
      dummy.position.set(tipX, 7.81, tipZ);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      haloMesh.setMatrixAt(i, dummy.matrix);
    }
    baseMesh.instanceMatrix.needsUpdate = true;
    shaftMesh.instanceMatrix.needsUpdate = true;
    armMesh.instanceMatrix.needsUpdate = true;
    headMesh.instanceMatrix.needsUpdate = true;
    lensMesh.instanceMatrix.needsUpdate = true;
    coneMesh.instanceMatrix.needsUpdate = true;
    poolMesh.instanceMatrix.needsUpdate = true;
    haloMesh.instanceMatrix.needsUpdate = true;

    baseMesh.computeBoundingSphere();
    shaftMesh.computeBoundingSphere();
    armMesh.computeBoundingSphere();
    headMesh.computeBoundingSphere();
    lensMesh.computeBoundingSphere();
    coneMesh.computeBoundingSphere();
    poolMesh.computeBoundingSphere();
    haloMesh.computeBoundingSphere();

    g.add(baseMesh, shaftMesh, armMesh, headMesh, lensMesh, coneMesh, poolMesh, haloMesh);

    const glowList = (parent.userData.nightGlowMeshes as THREE.Object3D[] | undefined) ?? [];
    glowList.push(coneMesh, poolMesh, haloMesh);
    parent.userData.nightGlowMeshes = glowList;
  }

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

  // =========================================================================
  // 5. DOUBLED FLOW TANKS A & B (الخزانات) — STACKED NORTH–SOUTH (Z = 169.2 .. 216.8)
  //    Original stacked alignment kept, height doubled (16.8m) & enlarged radius (10.4m)
  // =========================================================================
  const bundCenterX = 104.0;
  const bundCenterZ = 193.0;
  const tankRadius = 10.4;
  const tankHeight = 16.8;
  const bundW = 24.4;
  const bundD = 45.6;
  const bundFloor = new THREE.Mesh(new THREE.BoxGeometry(bundW, 0.18, bundD), materials.gravel);
  bundFloor.position.set(bundCenterX, 0.09, bundCenterZ);
  bundFloor.receiveShadow = true;
  g.add(bundFloor);

  const bundWalls: [number, number, number, number][] = [
    [bundW + 0.8, 1.0, bundCenterX, bundCenterZ - bundD * 0.5],
    [bundW + 0.8, 1.0, bundCenterX, bundCenterZ + bundD * 0.5],
    [1.0, bundD + 0.8, bundCenterX - bundW * 0.5, bundCenterZ],
    [1.0, bundD + 0.8, bundCenterX + bundW * 0.5, bundCenterZ],
  ];
  for (const [bw, bd, bx, bz] of bundWalls) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.85, bd), materials.concreteDark);
    wall.position.set(bx, 0.92, bz);
    wall.receiveShadow = true;
    g.add(wall);
  }

  const tankMat = new THREE.MeshStandardMaterial({
    color: 0x7b8189,
    roughness: 0.48,
    metalness: 0.35,
  });

  const buildSingleTank = (id: 'flow_tank_a' | 'flow_tank_b', label: string, tx: number, tz: number) => {
    const tg = new THREE.Group();
    tg.name = id;

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(tankRadius + 0.35, tankRadius + 0.55, 0.42, 40),
      materials.concrete,
    );
    base.position.set(tx, 0.29, tz);
    tg.add(base);

    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(tankRadius, tankRadius, tankHeight, 40),
      tankMat,
    );
    cyl.position.set(tx, tankHeight * 0.5 + 0.5, tz);
    if (!isSoftwareGl) cyl.castShadow = true;
    cyl.receiveShadow = true;
    tg.add(cyl);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(tankRadius + 0.28, 3.0, 40),
      tankMat,
    );
    roof.position.set(tx, tankHeight + 2.0, tz);
    tg.add(roof);

    const rail = new THREE.Mesh(
      new THREE.TorusGeometry(tankRadius - 0.25, 0.08, 6, 40),
      materials.safetyYellow,
    );
    rail.rotation.x = Math.PI / 2;
    rail.position.set(tx, tankHeight + 0.58, tz);
    tg.add(rail);

    // Top-center oil inlet nozzle neck & flange at the exact roof apex (y = 20.3)
    const apexY = tankHeight + 3.5;
    const topNozzleNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 0.55, 16),
      materials.steelDark,
    );
    topNozzleNeck.position.set(tx, apexY - 0.22, tz);
    tg.add(topNozzleNeck);
    const topNozzleFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16),
      materials.flangeSteel,
    );
    topNozzleFlange.position.set(tx, apexY + 0.06, tz);
    tg.add(topNozzleFlange);

    // West-facing gauge glass level bar visible from pump skid & overview
    const gaugeBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, tankHeight - 1.8, 0.46),
      materials.steelDark,
    );
    gaugeBack.position.set(tx - tankRadius - 0.08, tankHeight * 0.5 + 0.5, tz);
    tg.add(gaugeBack);

    const barMaxH = tankHeight - 2.3;
    const barBaseY = 1.25;
    const levelBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, barMaxH, 0.32),
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: new THREE.Color(0x16a34a),
        emissiveIntensity: 0.5,
      }),
    );
    levelBar.position.set(tx - tankRadius - 0.16, barBaseY + barMaxH * 0.5, tz);
    tg.add(levelBar);

    const tPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 2.2),
      new THREE.MeshBasicMaterial({
        map: createNameplateTexture(label, id === 'flow_tank_a' ? 'TK-101A · خزان A' : 'TK-101B · خزان B', '#0f172a', '#fde047', maxAniso),
        side: THREE.DoubleSide,
      }),
    );
    tPlate.position.set(tx - tankRadius - 0.22, tankHeight - 3.2, tz);
    tPlate.rotation.y = -Math.PI / 2;
    tg.add(tPlate);

    tagInteractiveObject(tg, id);
    g.add(tg);
    return { levelBar, barBaseY, barMaxH };
  };

  const tankAZ = 181.2;
  const tankBZ = 204.8;
  const tankA = buildSingleTank('flow_tank_a', 'FLOW TANK A', bundCenterX, tankAZ);
  const tankB = buildSingleTank('flow_tank_b', 'FLOW TANK B', bundCenterX, tankBZ);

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

  const tankWestX = bundCenterX - tankRadius; // 93.6
  const tankApexY = tankHeight + 3.56; // 20.36 (top-center flange apex)
  const topPipeY = tankApexY + 0.95; // 21.31 (overhead horizontal run)
  const riserX = 92.4; // clear outside tank wall & roof overhang (93.32)
  graph.registerNozzle({
    id: 'flow_tank_a_in',
    ownerId: 'flow_tank_a',
    label: 'Flow Tank A Top-Center Inlet',
    worldPos: new THREE.Vector3(bundCenterX, tankApexY, tankAZ),
    direction: new THREE.Vector3(0, 1, 0),
    radius: 0.11,
  });
  graph.registerNozzle({
    id: 'flow_tank_a_recirc',
    ownerId: 'flow_tank_a',
    label: 'Flow Tank A Recirculation Return',
    worldPos: new THREE.Vector3(tankWestX, 1.05, 184.2),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.095,
  });
  graph.registerNozzle({
    id: 'flow_tank_a_out',
    ownerId: 'flow_tank_a',
    label: 'Flow Tank A Suction Outlet',
    worldPos: new THREE.Vector3(tankWestX, 0.42, 181.2),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.12,
  });
  graph.registerNozzle({
    id: 'flow_tank_b_in',
    ownerId: 'flow_tank_b',
    label: 'Flow Tank B Top-Center Inlet',
    worldPos: new THREE.Vector3(bundCenterX, tankApexY, tankBZ),
    direction: new THREE.Vector3(0, 1, 0),
    radius: 0.11,
  });
  graph.registerNozzle({
    id: 'flow_tank_b_recirc',
    ownerId: 'flow_tank_b',
    label: 'Flow Tank B Recirculation Return',
    worldPos: new THREE.Vector3(tankWestX, 1.05, 207.4),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.095,
  });
  graph.registerNozzle({
    id: 'flow_tank_b_out',
    ownerId: 'flow_tank_b',
    label: 'Flow Tank B Suction Outlet',
    worldPos: new THREE.Vector3(tankWestX, 0.42, 204.8),
    direction: new THREE.Vector3(-1, 0, 0),
    radius: 0.12,
  });

  graph.addPipe({
    id: 'pipe_tank_feed_a',
    label: 'Supply Header to Flow Tank A (Top Center)',
    fromNozzleId: 'tanks_inlet_hdr_to_a',
    toNozzleId: 'flow_tank_a_in',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(riserX, 0.42, 179.5),
      new THREE.Vector3(riserX, topPipeY, 179.5),
      new THREE.Vector3(riserX, topPipeY, tankAZ),
      new THREE.Vector3(bundCenterX, topPipeY, tankAZ),
    ],
  });
  graph.addPipe({
    id: 'pipe_tank_feed_b',
    label: 'Supply Header to Flow Tank B (Top Center)',
    fromNozzleId: 'tanks_inlet_hdr_to_b',
    toNozzleId: 'flow_tank_b_in',
    radius: 0.11,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(90.0, 0.42, 202.0),
      new THREE.Vector3(riserX, 0.42, 202.0),
      new THREE.Vector3(riserX, topPipeY, 202.0),
      new THREE.Vector3(riserX, topPipeY, tankBZ),
      new THREE.Vector3(bundCenterX, topPipeY, tankBZ),
    ],
  });
  graph.addPipe({
    id: 'pipe_recirc_to_a',
    label: 'Recirculation Header to Flow Tank A',
    fromNozzleId: 'tanks_recirc_hdr_to_a',
    toNozzleId: 'flow_tank_a_recirc',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(90.0, 1.05, 184.2)],
  });
  graph.addPipe({
    id: 'pipe_recirc_to_b',
    label: 'Recirculation Header to Flow Tank B',
    fromNozzleId: 'tanks_recirc_hdr_to_b',
    toNozzleId: 'flow_tank_b_recirc',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(90.0, 1.05, 207.4)],
  });

  tags.push({
    id: 'flow_tank_a',
    nameAr: 'خزان الجريان A (مكبّر للضعف)',
    nameEn: 'Flow Tank A (Enlarged)',
    category: 'flow_tank',
    focusTarget: new THREE.Vector3(bundCenterX, 8.8, tankAZ),
    focusDistance: 38,
  });
  tags.push({
    id: 'flow_tank_b',
    nameAr: 'خزان الجريان B (مكبّر للضعف)',
    nameEn: 'Flow Tank B (Enlarged)',
    category: 'flow_tank',
    focusTarget: new THREE.Vector3(bundCenterX, 8.8, tankBZ),
    focusDistance: 38,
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
    waypoints: [new THREE.Vector3(89.0, 0.42, 181.2)],
  });
  graph.addPipe({
    id: 'pipe_tank_b_to_suc_hdr',
    label: 'Flow Tank B to Suction Header',
    fromNozzleId: 'flow_tank_b_out',
    toNozzleId: 'tank_suction_hdr_from_b',
    radius: 0.12,
    fluidType: 'oil',
    waypoints: [new THREE.Vector3(89.0, 0.42, 204.8)],
  });

  // 4 parallel rows rotated 90° (flow East -> West along -X), ordered RIGHT (+Z) -> LEFT (-Z):
  //   Booster A (P-101A) Z=201.5 | Booster B (P-101B) Z=196.5 | Main A (P-102A) Z=191.5 | Main B (P-102B) Z=186.5
  const movSpecs: { id: PlcMovId; label: string; x: number; y: number; z: number; dir: THREE.Vector3 }[] = [
    { id: 'mov_001', label: 'MOV-001 Strainer A Inlet', x: 83.2, y: 0.42, z: 201.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_002', label: 'MOV-002 P-101A Outlet', x: 74.2, y: 0.42, z: 201.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_003', label: 'MOV-003 Strainer B Inlet', x: 83.2, y: 0.42, z: 196.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_004', label: 'MOV-004 P-101B Outlet', x: 74.2, y: 0.42, z: 196.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_005', label: 'MOV-005 Recirculation to Tanks', x: 81.2, y: 1.05, z: 194.0, dir: new THREE.Vector3(1, 0, 0) },
    { id: 'mov_006', label: 'MOV-006 P-102A Inlet', x: 83.2, y: 0.42, z: 191.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_007', label: 'MOV-007 P-102A Outlet', x: 74.2, y: 0.42, z: 191.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_008', label: 'MOV-008 P-102B Inlet', x: 83.2, y: 0.42, z: 186.5, dir: new THREE.Vector3(-1, 0, 0) },
    { id: 'mov_009', label: 'MOV-009 P-102B Outlet', x: 74.2, y: 0.42, z: 186.5, dir: new THREE.Vector3(-1, 0, 0) },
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

  buildStrainer('strainer_a', 'STRAINER A', 80.7, 201.5);
  buildStrainer('strainer_b', 'STRAINER B', 80.7, 196.5);
  buildSkidPump('p101a', 'P-101A', 'BOOSTER A', redPumpMat, 77.5, 201.5, false);
  buildSkidPump('p101b', 'P-101B', 'BOOSTER B', redPumpMat, 77.5, 196.5, false);
  buildSkidPump('p102a', 'P-102A', 'MAIN A', yellowPumpMat, 77.5, 191.5, true);
  buildSkidPump('p102b', 'P-102B', 'MAIN B', yellowPumpMat, 77.5, 186.5, true);

  // Booster Common Discharge Header at West side of Boosters (X=71.8, Z=199.0)
  createTee(
    'booster_dis_hdr',
    'Booster Common Discharge Header',
    new THREE.Vector3(71.8, 0.42, 199.0),
    0.11,
    materials.pipeOil,
    graph,
    g,
    ['from_mov2', 'from_mov4', 'to_mov5', 'to_mov6', 'to_mov8'],
  );

  // Main Export Common Header at West side of Main Pumps (X=71.8, Z=189.0)
  createTee(
    'buzrgan_export_hdr',
    'Main Pumps Export Header',
    new THREE.Vector3(71.8, 0.42, 189.0),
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
  buzMonument.position.set(64.5, 0.42, 189.0);
  g.add(buzMonument);
  const buzFlange = createFlangeMesh(0.12, new THREE.Vector3(1, 0, 0), materials);
  buzFlange.position.set(64.5, 0.42, 189.0);
  g.add(buzFlange);

  graph.registerNozzle({
    id: 'buzrgan_fao_tiein',
    ownerId: 'buzrgan_line',
    label: 'Crude Oil to Buzrgan-Fao Pipeline',
    worldPos: new THREE.Vector3(64.5, 0.42, 189.0),
    direction: new THREE.Vector3(1, 0, 0),
    radius: 0.12,
  });

  // Booster A branch (Z = 201.5, Rightmost)
  graph.addPipe({
    id: 'pipe_tank_to_mov1',
    label: 'Suction Header to MOV-001',
    fromNozzleId: 'tank_suction_hdr_to_mov1',
    toNozzleId: 'mov_001_in',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(89.0, 0.42, 201.5),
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
    waypoints: [new THREE.Vector3(71.8, 0.42, 201.5)],
  });

  // Booster B branch (Z = 196.5)
  graph.addPipe({
    id: 'pipe_tank_to_mov3',
    label: 'Suction Header to MOV-003',
    fromNozzleId: 'tank_suction_hdr_to_mov3',
    toNozzleId: 'mov_003_in',
    radius: 0.095,
    fluidType: 'oil',
    waypoints: [
      new THREE.Vector3(89.0, 0.42, 196.5),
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
    waypoints: [new THREE.Vector3(71.8, 0.42, 196.5)],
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

  // Main Pump Branches A (Z = 191.5) & B (Z = 186.5, Leftmost) fed overhead from Booster Header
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
      new THREE.Vector3(85.6, 1.48, 191.5),
      new THREE.Vector3(85.6, 0.42, 191.5),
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
    waypoints: [new THREE.Vector3(71.8, 0.42, 191.5)],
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
      new THREE.Vector3(85.6, 1.48, 186.5),
      new THREE.Vector3(85.6, 0.42, 186.5),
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
    waypoints: [new THREE.Vector3(71.8, 0.42, 186.5)],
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

  // Steel H-columns along 30m span (bay from cx=5.0 -> 14.2 kept wide open for SE transformer mesh bay)
  for (const cx of [-14.2, -7.1, -0.5, 5.0, 14.2]) {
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

  // Industrial steel cladding & procedural corrugated zinko (جينكو) partition material
  const psCladMat = new THREE.MeshStandardMaterial({
    color: 0xd8d5ce,
    roughness: 0.72,
    metalness: 0.16,
  });

  const zinkoCanvas = document.createElement('canvas');
  zinkoCanvas.width = 256;
  zinkoCanvas.height = 256;
  const zCtx = zinkoCanvas.getContext('2d')!;
  zCtx.fillStyle = '#94a3b8';
  zCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 16) {
    const grad = zCtx.createLinearGradient(i, 0, i + 16, 0);
    grad.addColorStop(0.0, '#64748b');
    grad.addColorStop(0.28, '#cbd5e1');
    grad.addColorStop(0.5, '#e2e8f0');
    grad.addColorStop(0.75, '#94a3b8');
    grad.addColorStop(1.0, '#475569');
    zCtx.fillStyle = grad;
    zCtx.fillRect(i, 0, 16, 256);
  }
  const zinkoTex = new THREE.CanvasTexture(zinkoCanvas);
  zinkoTex.wrapS = THREE.RepeatWrapping;
  zinkoTex.wrapT = THREE.RepeatWrapping;
  zinkoTex.repeat.set(3, 1);
  zinkoTex.colorSpace = THREE.SRGBColorSpace;
  zinkoTex.anisotropy = maxAniso;
  const zinkoMat = new THREE.MeshStandardMaterial({
    map: zinkoTex,
    roughness: 0.42,
    metalness: 0.68,
    side: THREE.DoubleSide,
  });

  // Back (North) wall — solid full width
  const psBackWall = new THREE.Mesh(
    new THREE.BoxGeometry(psW, psEaveH, 0.28),
    psCladMat,
  );
  psBackWall.position.set(psX, psEaveH * 0.5 + 0.12, psZ - psD * 0.5 + 0.14);
  if (!isSoftwareGl) psBackWall.castShadow = true;
  psGroup.add(psBackWall);

  // Transformer bay boundaries: South-East corner inside the shed (facing road Z=166 & near بناية الدقيقة X=40)
  const bayWestX = psX + 5.0;              // 7.0
  const bayEastX = psX + psW * 0.5;        // 17.0
  const bayWidth = bayEastX - bayWestX;    // 10.0
  const bayCenterX = (bayWestX + bayEastX) * 0.5; // 12.0
  const bayNorthZ = psZ + 0.4;             // 150.4 (inside depth = 7.1m)
  const baySouthZ = psZ + psD * 0.5 - 0.14; // 157.36

  // Front (South) wall — SOLID on West 20m (-13..7), OPEN WIRE MESH BAY on East 10m (7..17) facing road
  const psSouthSolidW = bayWestX - (psX - psW * 0.5); // 20.0
  const psSouthSolid = new THREE.Mesh(
    new THREE.BoxGeometry(psSouthSolidW, psEaveH, 0.28),
    psCladMat,
  );
  psSouthSolid.position.set(psX - psW * 0.5 + psSouthSolidW * 0.5, psEaveH * 0.5 + 0.12, baySouthZ);
  if (!isSoftwareGl) psSouthSolid.castShadow = true;
  psGroup.add(psSouthSolid);

  // Upper fascia strip & lower concrete curb framing the South-East wire mesh bay
  const meshBottomY = 0.58;
  const meshTopY = 5.45;
  const meshH = meshTopY - meshBottomY;
  const meshCenterY = (meshBottomY + meshTopY) * 0.5;

  const bayFascia = new THREE.Mesh(
    new THREE.BoxGeometry(bayWidth, psEaveH + 0.12 - meshTopY, 0.28),
    psCladMat,
  );
  bayFascia.position.set(bayCenterX, (psEaveH + 0.12 + meshTopY) * 0.5, baySouthZ);
  psGroup.add(bayFascia);

  const bayCurb = new THREE.Mesh(
    new THREE.BoxGeometry(bayWidth, meshBottomY - 0.12, 0.3),
    materials.concreteDark,
  );
  bayCurb.position.set(bayCenterX, (meshBottomY + 0.12) * 0.5, baySouthZ);
  psGroup.add(bayCurb);

  const bayYellowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(bayWidth, 0.08, 0.34),
    materials.safetyYellow,
  );
  bayYellowStrip.position.set(bayCenterX, meshBottomY + 0.02, baySouthZ);
  psGroup.add(bayYellowStrip);

  // Steel wire mesh (مشبك) ONLY on the South road-facing side of the transformer bay
  const meshFrameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.72,
  });
  const meshBackingCanvas = document.createElement('canvas');
  meshBackingCanvas.width = 64;
  meshBackingCanvas.height = 64;
  const mCtx = meshBackingCanvas.getContext('2d')!;
  mCtx.clearRect(0, 0, 64, 64);
  mCtx.strokeStyle = 'rgba(51, 65, 85, 0.88)';
  mCtx.lineWidth = 4;
  mCtx.beginPath();
  // Diagonal diamond wire mesh pattern
  mCtx.moveTo(0, 0);
  mCtx.lineTo(64, 64);
  mCtx.moveTo(64, 0);
  mCtx.lineTo(0, 64);
  mCtx.moveTo(32, 0);
  mCtx.lineTo(64, 32);
  mCtx.moveTo(0, 32);
  mCtx.lineTo(32, 64);
  mCtx.moveTo(32, 0);
  mCtx.lineTo(0, 32);
  mCtx.moveTo(64, 32);
  mCtx.lineTo(32, 64);
  mCtx.stroke();
  const meshBackingTex = new THREE.CanvasTexture(meshBackingCanvas);
  meshBackingTex.wrapS = THREE.RepeatWrapping;
  meshBackingTex.wrapT = THREE.RepeatWrapping;
  meshBackingTex.repeat.set(22, 11);
  meshBackingTex.anisotropy = maxAniso;
  const meshScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(bayWidth - 0.3, meshH - 0.08),
    new THREE.MeshStandardMaterial({
      map: meshBackingTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.42,
      metalness: 0.65,
      side: THREE.DoubleSide,
    }),
  );
  meshScreen.position.set(bayCenterX, meshCenterY, baySouthZ + 0.02);
  psGroup.add(meshScreen);

  // Structural steel mesh frame mullions (vertical & horizontal bars)
  for (const fx of [bayWestX + 0.14, bayWestX + bayWidth * 0.25, bayCenterX, bayWestX + bayWidth * 0.75, bayEastX - 0.14]) {
    const mullion = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, meshH, 0.12),
      meshFrameMat,
    );
    mullion.position.set(fx, meshCenterY, baySouthZ + 0.03);
    psGroup.add(mullion);
  }
  for (const fy of [meshBottomY + 0.05, meshBottomY + meshH * 0.33, meshBottomY + meshH * 0.67, meshTopY - 0.05]) {
    const transom = new THREE.Mesh(
      new THREE.BoxGeometry(bayWidth - 0.2, 0.1, 0.12),
      meshFrameMat,
    );
    transom.position.set(bayCenterX, fy, baySouthZ + 0.03);
    psGroup.add(transom);
  }

  // East wall (facing بناية الدقيقة) — SOLID closed wall (mesh is on road side ONLY)
  const psEastWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, psEaveH, psD),
    psCladMat,
  );
  psEastWall.position.set(psX + psW * 0.5 - 0.14, psEaveH * 0.5 + 0.12, psZ);
  if (!isSoftwareGl) psEastWall.castShadow = true;
  psGroup.add(psEastWall);

  // West wall (facing بناية الإنتاج) — SOLID closed wall WITH main entrance doors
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

  // Interior L-shaped corrugated zinko (جينكو) partition isolating the SE transformer bay from inside
  const zinkoWestPart = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, psEaveH, baySouthZ - bayNorthZ),
    zinkoMat,
  );
  zinkoWestPart.position.set(bayWestX, psEaveH * 0.5 + 0.12, (bayNorthZ + baySouthZ) * 0.5);
  psGroup.add(zinkoWestPart);

  const zinkoNorthPart = new THREE.Mesh(
    new THREE.BoxGeometry(bayEastX - 0.28 - bayWestX, psEaveH, 0.14),
    zinkoMat,
  );
  zinkoNorthPart.position.set((bayWestX + bayEastX - 0.28) * 0.5, psEaveH * 0.5 + 0.12, bayNorthZ);
  psGroup.add(zinkoNorthPart);

  // Steel top & corner trim framing the zinko partition
  const zinkoCornerPost = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, psEaveH, 0.22),
    materials.steelDark,
  );
  zinkoCornerPost.position.set(bayWestX, psEaveH * 0.5 + 0.12, bayNorthZ);
  psGroup.add(zinkoCornerPost);

  // West wall doors facing بناية الإنتاج (moved from South wall per user request)
  const westWallOuterX = psX - psW * 0.5;
  const westApron = new THREE.Mesh(
    new THREE.BoxGeometry(3.0, 0.18, 9.2),
    materials.concreteDark,
  );
  westApron.position.set(westWallOuterX - 1.5, 0.09, psZ + 0.2);
  westApron.receiveShadow = true;
  psGroup.add(westApron);

  // Double maintenance door on West wall facing بناية الإنتاج
  const wDoorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 3.85, 3.8),
    materials.steelDark,
  );
  wDoorFrame.position.set(westWallOuterX - 0.02, 2.04, psZ - 1.4);
  psGroup.add(wDoorFrame);

  const wDoubleDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 3.6, 3.45),
    materials.steelStruct,
  );
  wDoubleDoor.position.set(westWallOuterX - 0.05, 1.92, psZ - 1.4);
  psGroup.add(wDoubleDoor);

  const wDoorSeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 3.6, 0.06),
    materials.steelDark,
  );
  wDoorSeam.position.set(westWallOuterX - 0.11, 1.92, psZ - 1.4);
  psGroup.add(wDoorSeam);

  // Small protective canopy above West main door
  const wCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.14, 4.4),
    materials.steelDark,
  );
  wCanopy.position.set(westWallOuterX - 0.55, 4.02, psZ - 1.4);
  psGroup.add(wCanopy);

  // Personnel door beside the double door on West wall
  const pDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 2.35, 1.2),
    materials.steelDark,
  );
  pDoor.position.set(westWallOuterX - 0.05, 1.3, psZ + 2.8);
  psGroup.add(pDoor);

  // Ventilation louvers on South solid section & North full wall
  for (const lx of [-9.5, -2.5, 2.5]) {
    const louverF = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.1, 0.12),
      materials.steelDark,
    );
    louverF.position.set(psX + lx, 4.85, psZ + psD * 0.5 + 0.04);
    psGroup.add(louverF);
  }
  for (const lx of [-10.5, -1.0, 9.2]) {
    const louverB = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 1.1, 0.12),
      materials.steelDark,
    );
    louverB.position.set(psX + lx, 4.85, psZ - psD * 0.5 - 0.04);
    psGroup.add(louverB);
  }

  // Two large electrical power transformers INSIDE the South-East bay (visible through South road mesh only)
  const insideXfmrPad = new THREE.Mesh(
    new THREE.BoxGeometry(bayWidth - 0.8, 0.18, baySouthZ - bayNorthZ - 0.8),
    materials.concreteDark,
  );
  insideXfmrPad.position.set(bayCenterX, 0.33, (bayNorthZ + baySouthZ) * 0.5);
  insideXfmrPad.receiveShadow = true;
  psGroup.add(insideXfmrPad);

  const bushingMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.35 });
  for (const tx of [bayWestX + 2.75, bayWestX + 7.1]) {
    const tz = (bayNorthZ + baySouthZ) * 0.5 + 0.2;
    const xBase = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.22, 3.0), materials.concreteDark);
    xBase.position.set(tx, 0.53, tz);
    psGroup.add(xBase);

    const xTank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.4, 2.5), materials.steelStruct);
    xTank.position.set(tx, 1.84, tz);
    if (!isSoftwareGl) xTank.castShadow = true;
    psGroup.add(xTank);

    for (const fx of [-1.15, 1.15]) {
      const fins = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.85, 2.0), materials.steelDark);
      fins.position.set(tx + fx, 1.74, tz);
      psGroup.add(fins);
    }

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.9, 12), materials.steelStruct);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(tx + 0.35, 3.44, tz - 0.1);
    psGroup.add(drum);

    for (const bzOff of [-0.65, 0, 0.65]) {
      const bushing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.12, 0.85, 8),
        bushingMat,
      );
      bushing.position.set(tx - 0.42, 3.44, tz + bzOff);
      psGroup.add(bushing);
    }

    // Enclosed busbar duct passing from transformer North through the corrugated zinko partition into switchgear room
    const busDuct = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.45, 3.8),
      materials.steelDark,
    );
    busDuct.position.set(tx, 2.75, tz - 2.9);
    psGroup.add(busDuct);
  }

  // Indoor Switchgear cabinets inside the closed West/North main hall (clear of West door & zinko partition)
  const cabMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.52, metalness: 0.32 });
  for (let i = 0; i < 6; i++) {
    const cx = psX - 8.625 + i * 2.05; // -6.625 .. +3.625 (well clear of West door at -13 and zinko at +7)
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.92, 2.65, 1.65), cabMat);
    cab.position.set(cx, 1.56, psZ - 2.2);
    psGroup.add(cab);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.24, 0.06), materials.steelDark);
    trim.position.set(cx, 2.62, psZ - 1.36);
    psGroup.add(trim);

    const meter = new THREE.Mesh(
      new THREE.PlaneGeometry(0.45, 0.28),
      new THREE.MeshBasicMaterial({ color: 0x0f172a }),
    );
    meter.position.set(cx, 2.1, psZ - 1.35);
    psGroup.add(meter);
  }

  const powerStationBreakerLever = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.18, 0.22),
    materials.valveRed,
  );
  powerStationBreakerLever.position.set(psX - 4.525, 1.55, psZ - 1.3);
  psGroup.add(powerStationBreakerLever);

  // Interactive Power Station Feeder Panel replica mounted on switchgear bay #3 (facing South into hall)
  const psFeederCanvas = document.createElement('canvas');
  psFeederCanvas.width = 512;
  psFeederCanvas.height = 640;
  const psFeederCtx = psFeederCanvas.getContext('2d')!;
  const psFeederTex = new THREE.CanvasTexture(psFeederCanvas);
  psFeederTex.colorSpace = THREE.SRGBColorSpace;
  psFeederTex.anisotropy = maxAniso;
  const psFeederMat = new THREE.MeshStandardMaterial({
    map: psFeederTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: psFeederTex,
    emissiveIntensity: 0.18,
    roughness: 0.42,
    metalness: 0.12,
  });
  const psFeederPanelMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.76, 2.2),
    psFeederMat,
  );
  psFeederPanelMesh.position.set(psX - 2.475, 1.62, psZ - 1.34);
  psFeederPanelMesh.userData.psFeederPanel = true;
  psGroup.add(psFeederPanelMesh);

  // Overhead sign above the feeder panel inside the truss shed
  const psFeederSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 0.36),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture(
        'FEEDER PANEL · 160A / 63A',
        'بنل مغذيات Power Station · اضغط للتحكم',
        '#0f172a',
        '#fde047',
        maxAniso,
      ),
    }),
  );
  psFeederSign.position.set(psX - 2.475, 3.05, psZ - 1.34);
  psFeederSign.userData.psFeederPanel = true;
  psGroup.add(psFeederSign);

  // Interior overhead PointLight (activated when entering truss shed)
  const psInteriorLight = new THREE.PointLight(0xfffbeb, 0, 22, 1.5);
  psInteriorLight.position.set(psX - 2.2, 4.7, psZ + 2.1);
  psGroup.add(psInteriorLight);

  const powerStationBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: new THREE.Color(0x22c55e),
    emissiveIntensity: 0.9,
  });
  // Exterior live-status beacon mounted right above the West double maintenance door (facing بناية الإنتاج)
  const psBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), powerStationBeaconMat);
  psBeacon.position.set(westWallOuterX - 0.18, 4.42, psZ - 1.4);
  psGroup.add(psBeacon);

  // Underground Power Cable Trench Marker from Power Station east & south across Main Blvd to Tank Pumps (77, 194)
  const cableDuctEW = new THREE.Mesh(new THREE.BoxGeometry(62, 0.08, 0.48), materials.safetyYellow);
  cableDuctEW.position.set(42, 0.04, 158.8);
  g.add(cableDuctEW);
  const cableDuctNS = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 26), materials.safetyYellow);
  cableDuctNS.position.set(73, 0.04, 171.8);
  g.add(cableDuctNS);

  tagInteractiveObject(psGroup, 'power_station');
  psFeederPanelMesh.userData.psFeederPanel = true;
  psFeederSign.userData.psFeederPanel = true;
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

  // Single main ground-floor entrance door + flanking ground-floor windows
  const gfDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.68, 2.46, 0.1), materials.steelDark);
  gfDoorFrame.position.set(instX, 1.47, instZ + instD * 0.5 + 0.03);
  instExteriorShell.add(gfDoorFrame);

  const gfDoor = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.3, 0.08), materials.steelStruct);
  gfDoor.position.set(instX, 1.39, instZ + instD * 0.5 + 0.06);
  instExteriorShell.add(gfDoor);

  for (const wx of [-4.6, -2.5, 2.5, 4.6]) {
    const gfWin = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.2), instWinMat);
    gfWin.position.set(instX + wx, 2.05, instZ + instD * 0.5 + 0.03);
    instExteriorShell.add(gfWin);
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

  tagInteractiveObject(instRoot, 'inst_building');
  g.add(instRoot);

  // 2nd-floor PLC Room Interior — modeled from real station photos:
  // Right: Wooden desk with 2 PLC PC monitors + green chair (+ corner desk & wall fire extinguisher)
  // Left (opposite desk): Tall double-door light grey PLC panel (PEG / T&T sistemi) with 2 louvered vents
  // Directly beside PLC panel on wooden pallet (next to brass stair railing): Black APC SRV10KI UPS (10kVA/10kW)
  const plcInteriorGroup = new THREE.Group();
  plcInteriorGroup.name = 'plc_room_interior';
  plcInteriorGroup.visible = false;

  const plcFloorY = 3.72;
  const floorBaseY = plcFloorY + 0.09;

  // Terrazzo speckled mosaic floor texture matching the real photo
  const tzCanvas = document.createElement('canvas');
  tzCanvas.width = 512;
  tzCanvas.height = 512;
  const tzCtx = tzCanvas.getContext('2d')!;
  tzCtx.fillStyle = '#ddd7ce';
  tzCtx.fillRect(0, 0, 512, 512);
  const tzColors = ['#a87d5b', '#6d625a', '#c9a67d', '#475569', '#d6c5b3', '#8c5a44', '#b8b2a8'];
  for (let i = 0; i < 420; i++) {
    const cx = ((i * 97) % 500) + 6;
    const cy = ((i * 193) % 500) + 6;
    const rx = 5 + (i % 11);
    const ry = 4 + ((i * 3) % 9);
    tzCtx.fillStyle = tzColors[i % tzColors.length];
    tzCtx.beginPath();
    tzCtx.ellipse(cx, cy, rx, ry, (i % 7) * 0.4, 0, Math.PI * 2);
    tzCtx.fill();
  }
  const tzTex = new THREE.CanvasTexture(tzCanvas);
  tzTex.colorSpace = THREE.SRGBColorSpace;
  tzTex.wrapS = THREE.RepeatWrapping;
  tzTex.wrapT = THREE.RepeatWrapping;
  tzTex.repeat.set(6, 4);
  tzTex.anisotropy = maxAniso;

  const plcFloor = new THREE.Mesh(
    new THREE.BoxGeometry(13.2, 0.18, 9.2),
    new THREE.MeshStandardMaterial({ map: tzTex, roughness: 0.55, metalness: 0.05 }),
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

  // Bright white walls + metal-framed panoramic windows on all 4 sides
  const wallMatIn = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.82 });
  const winFrameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.55 });
  const winPaneInMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: new THREE.Color(0x1e293b),
    emissiveIntensity: 0.25,
    roughness: 0.15,
    metalness: 0.4,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const lowW = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.05, 0.16), wallMatIn);
    lowW.position.set(instX, plcFloorY + 0.6, instZ + side * 4.55);
    plcInteriorGroup.add(lowW);
    const topW = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.55, 0.16), wallMatIn);
    topW.position.set(instX, plcFloorY + 2.95, instZ + side * 4.55);
    plcInteriorGroup.add(topW);
    const glassW = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 1.6), winPaneInMat);
    glassW.position.set(instX, plcFloorY + 1.9, instZ + side * 4.54);
    plcInteriorGroup.add(glassW);
    for (const mx of [-4.8, -2.4, 0, 2.4, 4.8]) {
      const mull = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.65, 0.1), winFrameMat);
      mull.position.set(instX + mx, plcFloorY + 1.9, instZ + side * 4.52);
      plcInteriorGroup.add(mull);
    }

    const sideLow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 9.2), wallMatIn);
    sideLow.position.set(instX + side * 6.55, plcFloorY + 0.6, instZ);
    plcInteriorGroup.add(sideLow);
    const sideTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 9.2), wallMatIn);
    sideTop.position.set(instX + side * 6.55, plcFloorY + 2.95, instZ);
    plcInteriorGroup.add(sideTop);
    const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 1.6), winPaneInMat);
    sideGlass.rotation.y = Math.PI / 2;
    sideGlass.position.set(instX + side * 6.54, plcFloorY + 1.9, instZ);
    plcInteriorGroup.add(sideGlass);
    for (const mz of [-2.8, -0.9, 0.9, 2.8]) {
      const smull = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.65, 0.08), winFrameMat);
      smull.position.set(instX + side * 6.52, plcFloorY + 1.9, instZ + mz);
      plcInteriorGroup.add(smull);
    }
  }
  const ceilIn = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.14, 9.2), wallMatIn);
  ceilIn.position.set(instX, plcFloorY + 3.2, instZ);
  plcInteriorGroup.add(ceilIn);

  const plcLight = new THREE.PointLight(0xf8fafc, isSoftwareGl ? 0 : 18, 20, 1.3);
  plcLight.position.set(instX, plcFloorY + 2.8, instZ + 0.4);
  plcInteriorGroup.add(plcLight);

  // Wall-mounted red fire extinguisher near back-right corner window (per photo 1)
  const extGroup = new THREE.Group();
  const extBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.56, 12),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.3 }),
  );
  extBody.position.set(instX + 4.35, floorBaseY + 1.65, instZ - 4.35);
  extGroup.add(extBody);
  const extNozzle = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.12, 0.08),
    materials.steelDark,
  );
  extNozzle.position.set(instX + 4.35, floorBaseY + 1.98, instZ - 4.35);
  extGroup.add(extNozzle);
  plcInteriorGroup.add(extGroup);

  // Live PLC SCADA texture shared by both PC monitors on the right wooden desk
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
    emissiveIntensity: 0.58,
    roughness: 0.22,
  });

  // === RIGHT SIDE: Wooden Operator Desk with TWO side-by-side PC Monitors (PLC SCADA screens) ===
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.65, metalness: 0.05 });
  const deskX = instX + 2.35;
  const deskZ = instZ + 0.15;
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 2.55), woodMat);
  deskTop.position.set(deskX, floorBaseY + 0.78, deskZ);
  plcInteriorGroup.add(deskTop);
  for (const lz of [-1.15, 1.15]) {
    const legPanel = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.76, 0.08), woodMat);
    legPanel.position.set(deskX, floorBaseY + 0.38, deskZ + lz);
    plcInteriorGroup.add(legPanel);
  }
  const drawerUnit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.55), woodMat);
  drawerUnit.position.set(deskX, floorBaseY + 0.54, deskZ + 0.85);
  plcInteriorGroup.add(drawerUnit);

  // Two side-by-side PLC monitors facing the operator & PLC panel (-X)
  let monitorMesh!: THREE.Mesh;
  for (const [idx, mz] of [-0.56, 0.52].entries()) {
    const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.28), materials.steelDark);
    standBase.position.set(deskX + 0.18, floorBaseY + 0.84, deskZ + mz);
    plcInteriorGroup.add(standBase);
    const standNeck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.08), materials.steelDark);
    standNeck.position.set(deskX + 0.22, floorBaseY + 0.96, deskZ + mz);
    plcInteriorGroup.add(standNeck);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.88), materials.steelDark);
    frame.position.set(deskX + 0.18, floorBaseY + 1.24, deskZ + mz);
    plcInteriorGroup.add(frame);

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.5), plcMonitorMat);
    screen.rotation.y = -Math.PI / 2;
    screen.position.set(deskX + 0.145, floorBaseY + 1.24, deskZ + mz);
    screen.userData.plcMonitor = true;
    tagInteractiveObject(screen, 'plc_monitor_screen');
    plcInteriorGroup.add(screen);
    if (idx === 0) monitorMesh = screen;

    const kbd = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.46), materials.steelDark);
    kbd.position.set(deskX - 0.18, floorBaseY + 0.835, deskZ + mz);
    plcInteriorGroup.add(kbd);
  }

  // Green plastic chair behind the desk (matching photo 1!)
  const chairGreenMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.45 });
  const chairX = deskX - 0.85;
  const chairZ = deskZ - 0.95;
  const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.52), chairGreenMat);
  cSeat.position.set(chairX, floorBaseY + 0.46, chairZ);
  plcInteriorGroup.add(cSeat);
  const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.48, 0.52), chairGreenMat);
  cBack.position.set(chairX - 0.24, floorBaseY + 0.72, chairZ);
  plcInteriorGroup.add(cBack);
  for (const lx of [-0.21, 0.21]) {
    for (const lz of [-0.21, 0.21]) {
      const cLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.46, 8), chairGreenMat);
      cLeg.position.set(chairX + lx, floorBaseY + 0.23, chairZ + lz);
      plcInteriorGroup.add(cLeg);
    }
  }

  // Secondary wooden corner desk (matching photo 1 background)
  const backDesk = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.07, 0.9), woodMat);
  backDesk.position.set(instX + 2.5, floorBaseY + 0.78, instZ - 3.15);
  plcInteriorGroup.add(backDesk);
  for (const bx of [-0.66, 0.66]) {
    const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.76, 0.82), woodMat);
    bLeg.position.set(instX + 2.5 + bx, floorBaseY + 0.38, instZ - 3.15);
    plcInteriorGroup.add(bLeg);
  }

  // === LEFT / OPPOSITE DESK: Tall Double-Door Light Grey PLC Control Panel (PEG / T&T sistemi) ===
  const plcCabX = instX - 2.35;
  const plcCabZ = instZ - 0.2;
  const plcCabMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.48, metalness: 0.25 });
  const ventBeigeMat = new THREE.MeshStandardMaterial({ color: 0xc2b9a7, roughness: 0.62 });

  const plcCabPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 0.14, 2.75),
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.55, metalness: 0.35 }),
  );
  plcCabPlinth.position.set(plcCabX, floorBaseY + 0.07, plcCabZ);
  plcInteriorGroup.add(plcCabPlinth);

  const plcCab = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.32, 2.7), plcCabMat);
  plcCab.position.set(plcCabX, floorBaseY + 1.3, plcCabZ);
  plcInteriorGroup.add(plcCab);

  // Double-door details on BOTH front (+X) and back (-X) faces (matching front & back)
  const plcCabSignTex = createNameplateTexture('PEG', 'T&T sistemi · PLC', '#e5e7eb', '#1f2937', maxAniso);
  const plcCabSignMat = new THREE.MeshBasicMaterial({ map: plcCabSignTex });
  const plcCabLedMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  for (const side of [1, -1] as const) {
    const faceX = plcCabX + side * 0.5;
    const handleX = plcCabX + side * 0.51;
    const ledX = plcCabX + side * 0.505;
    const rotY = side * (Math.PI / 2);

    const doorSeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 2.28, 0.02),
      materials.steelDark,
    );
    doorSeam.position.set(faceX, floorBaseY + 1.3, plcCabZ);
    plcInteriorGroup.add(doorSeam);

    // Two vertical black door handles + two square beige louvered ventilation grilles near bottom
    for (const dz of [-0.68, 0.68]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.045), materials.steelDark);
      handle.position.set(handleX, floorBaseY + 1.32, plcCabZ + side * (dz < 0 ? -0.1 : 1.18));
      plcInteriorGroup.add(handle);

      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.4, 0.4), ventBeigeMat);
      vent.position.set(faceX, floorBaseY + 0.62, plcCabZ + side * dz);
      plcInteriorGroup.add(vent);
    }

    const plcCabSign = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.22), plcCabSignMat);
    plcCabSign.rotation.y = rotY;
    plcCabSign.position.set(faceX, floorBaseY + 0.62, plcCabZ + side * -1.1);
    plcInteriorGroup.add(plcCabSign);

    const plcCabLed = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.1), plcCabLedMat);
    plcCabLed.rotation.y = rotY;
    plcCabLed.position.set(ledX, floorBaseY + 2.22, plcCabZ + side * -0.65);
    plcInteriorGroup.add(plcCabLed);
  }

  // === BESIDE PLC PANEL (ON WOODEN PALLET): Black APC Easy UPS SRV10KI (10 kVA / 10 kW) ===
  const upsGroup = new THREE.Group();
  upsGroup.name = 'plc_ups';
  const upsX = plcCabX;
  const upsZ = plcCabZ - 2.02;

  // Small wooden pallet under the black UPS (matching photos 1, 2, 4!)
  const palletMat = new THREE.MeshStandardMaterial({ color: 0xc2a173, roughness: 0.82 });
  const palletTop = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.72), palletMat);
  palletTop.position.set(upsX, floorBaseY + 0.13, upsZ);
  upsGroup.add(palletTop);
  for (const pbx of [-0.46, 0, 0.46]) {
    const pBlock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.68), palletMat);
    pBlock.position.set(upsX + pbx, floorBaseY + 0.05, upsZ);
    upsGroup.add(pBlock);
  }

  // Tall sleek matte-black APC SRV10KI UPS tower
  const upsBlackMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.42, metalness: 0.35 });
  const upsCab = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.48, 0.52), upsBlackMat);
  upsCab.position.set(upsX, floorBaseY + 0.9, upsZ);
  upsGroup.add(upsCab);

  // Upper & lower slotted dark ventilation grilles on the front face (+X)
  const upsGrilleMat = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.7 });
  for (const gy of [0.58, 1.12]) {
    const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.44), upsGrilleMat);
    grille.rotation.y = Math.PI / 2;
    grille.position.set(upsX + 0.485, floorBaseY + gy, upsZ);
    upsGroup.add(grille);
  }

  // Red APC logo badge between front grilles
  const apcBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.065),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('APC', 'SRV10KI', '#111827', '#ef4444', maxAniso),
    }),
  );
  apcBadge.rotation.y = Math.PI / 2;
  apcBadge.position.set(upsX + 0.487, floorBaseY + 0.85, upsZ);
  upsGroup.add(apcBadge);

  // Top dark LCD control screen bezel (live status color via upsLcdMat)
  const upsLcdMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const upsLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.16), upsLcdMat);
  upsLcd.rotation.y = Math.PI / 2;
  upsLcd.position.set(upsX + 0.488, floorBaseY + 1.48, upsZ);
  upsGroup.add(upsLcd);

  // Yellow top caution label + side white/orange APC SRV10KI nameplate (matching photos 2 & 3)
  const upsTopSticker = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, 0.36),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  );
  upsTopSticker.rotation.x = -Math.PI / 2;
  upsTopSticker.position.set(upsX + 0.36, floorBaseY + 1.645, upsZ);
  upsGroup.add(upsTopSticker);

  const upsSideLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.38),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('APC SRV10KI', '10kVA / 10kW · 230V', '#f8fafc', '#111827', maxAniso),
    }),
  );
  upsSideLabel.rotation.y = Math.PI;
  upsSideLabel.position.set(upsX - 0.1, floorBaseY + 1.32, upsZ - 0.265);
  upsGroup.add(upsSideLabel);

  tagInteractiveObject(upsGroup, 'plc_ups');
  upsGroup.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.userData.plcUps = true;
    }
  });
  plcInteriorGroup.add(upsGroup);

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
  // بناية الإنتاج (طابقين) at X = -27, Z = 150 (shifted east clear of Central N-S road at X=-40..-37.2)
  const prodX = -27.0;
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
  // Main entrance door on WEST (-X) wall facing Fire Station bay doors across Central N-S road
  const prodDoorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 2.75, 2.35),
    materials.steelDark,
  );
  prodDoorFrame.position.set(prodX - prodW * 0.5 - 0.03, 1.52, prodZ);
  prodGroup.add(prodDoorFrame);
  const prodDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 2.5, 2.1),
    materials.steelStruct,
  );
  prodDoor.position.set(prodX - prodW * 0.5 - 0.08, 1.45, prodZ);
  prodGroup.add(prodDoor);
  const prodDoorCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.14, 2.8),
    materials.steelDark,
  );
  prodDoorCanopy.position.set(prodX - prodW * 0.5 - 0.45, 2.92, prodZ);
  prodGroup.add(prodDoorCanopy);
  const prodDoorStep = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.18, 2.8),
    materials.concrete,
  );
  prodDoorStep.position.set(prodX - prodW * 0.5 - 0.55, 0.09, prodZ);
  prodDoorStep.receiveShadow = true;
  prodGroup.add(prodDoorStep);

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
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65, metalness: 0.04 }),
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
  // Sky-blue (سمائي) top perimeter trim band framing the white Fire Station roof
  const fSkyTrimMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.42, metalness: 0.12 });
  const fSkyTrim = new THREE.Mesh(new THREE.BoxGeometry(8.62, 0.42, 11.62), fSkyTrimMat);
  fSkyTrim.position.set(fireX, 4.86, fireZ);
  fireGroup.add(fSkyTrim);

  const fRoofCap = new THREE.Mesh(
    new THREE.BoxGeometry(8.0, 0.1, 11.0),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 }),
  );
  fRoofCap.position.set(fireX, 5.08, fireZ);
  fireGroup.add(fRoofCap);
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

  // Enlarged Fire Water Tank across South Perimeter Road, right near Muster Point (-114, 182)
  const fwX = -114.0;
  const fwZ = 200.0;
  const fwPad = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 7.0, 0.3, 28), materials.concrete);
  fwPad.position.set(fwX, 0.15, fwZ);
  fwPad.receiveShadow = true;
  g.add(fwPad);
  const fwBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.42,
    metalness: 0.35,
  });
  const fwTank = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, 7.2, 28), fwBlueMat);
  fwTank.position.set(fwX, 3.9, fwZ);
  if (!isSoftwareGl) fwTank.castShadow = true;
  fwTank.receiveShadow = true;
  g.add(fwTank);
  const fwBand = new THREE.Mesh(
    new THREE.CylinderGeometry(5.85, 5.85, 0.55, 28),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }),
  );
  fwBand.position.set(fwX, 5.6, fwZ);
  g.add(fwBand);
  const fwRoof = new THREE.Mesh(new THREE.ConeGeometry(6.05, 1.35, 28), fwBlueMat);
  fwRoof.position.set(fwX, 8.15, fwZ);
  if (!isSoftwareGl) fwRoof.castShadow = true;
  g.add(fwRoof);
  const fwPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 1.0),
    new THREE.MeshBasicMaterial({
      map: createNameplateTexture('FIRE WATER', 'خزان الإطفاء', '#1e3a8a', '#ffffff', maxAniso),
      side: THREE.DoubleSide,
    }),
  );
  fwPlate.rotation.y = Math.PI;
  fwPlate.position.set(fwX, 5.6, fwZ - 5.92);
  g.add(fwPlate);

  // برج الاتصالات العملاق (Much larger, relocated behind Fire Station bay doors on its west/-X side)
  const telX = -70.0;
  const telZ = 150.0;
  const telH = 54.0;
  const telBaseHalf = 4.2;
  const telTopHalf = 0.85;
  const telGroup = new THREE.Group();
  telGroup.name = 'telecom_tower';

  const telBase = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.45, 10.6), materials.concreteDark);
  telBase.position.set(telX, 0.22, telZ);
  telBase.receiveShadow = true;
  telGroup.add(telBase);

  const cornerSigns: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const legMat = materials.valveRed;
  const whiteSteel = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.35 });
  const addTowerMember = (a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.05) return;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    telGroup.add(m);
  };
  const getCorner = (t: number, sx: number, sz: number) => {
    const half = telBaseHalf + (telTopHalf - telBaseHalf) * t;
    return new THREE.Vector3(telX + sx * half, 0.45 + t * telH, telZ + sz * half);
  };

  const tiers = 9;
  for (let i = 0; i < tiers; i++) {
    const t0 = i / tiers;
    const t1 = (i + 1) / tiers;
    const bandMat = i % 2 === 0 ? legMat : whiteSteel;
    for (let c = 0; c < 4; c++) {
      const [sx0, sz0] = cornerSigns[c];
      const [sx1, sz1] = cornerSigns[(c + 1) % 4];
      const p00 = getCorner(t0, sx0, sz0);
      const p10 = getCorner(t1, sx0, sz0);
      const p01 = getCorner(t0, sx1, sz1);
      const p11 = getCorner(t1, sx1, sz1);
      addTowerMember(p00, p10, 0.14 - t0 * 0.05, bandMat);
      addTowerMember(p10, p11, 0.065, bandMat);
      addTowerMember(p00, p11, 0.045, bandMat);
      addTowerMember(p01, p10, 0.045, bandMat);
    }
  }

  // Maintenance platforms & microwave communication dishes
  for (const pt of [0.45, 0.78, 0.96]) {
    const half = telBaseHalf + (telTopHalf - telBaseHalf) * pt + 0.65;
    const plat = new THREE.Mesh(
      new THREE.BoxGeometry(half * 2, 0.18, half * 2),
      materials.steelDark,
    );
    plat.position.set(telX, 0.45 + pt * telH, telZ);
    telGroup.add(plat);
  }
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.25 });
  for (const [dt, side] of [[0.52, 1], [0.68, -1], [0.83, 1]] as [number, number][]) {
    const half = telBaseHalf + (telTopHalf - telBaseHalf) * dt;
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.85, 0.36, 18), dishMat);
    dish.rotation.z = Math.PI / 2;
    dish.position.set(telX + side * (half + 0.45), 0.45 + dt * telH, telZ);
    telGroup.add(dish);
  }

  // Top spire mast + glowing red aviation warning beacons
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 7.5, 8), whiteSteel);
  spire.position.set(telX, telH + 4.1, telZ);
  telGroup.add(spire);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 1.5,
  });
  const topBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), beaconMat);
  topBeacon.position.set(telX, telH + 8.0, telZ);
  telGroup.add(topBeacon);
  for (const [sx, sz] of cornerSigns) {
    const midBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), beaconMat);
    const mp = getCorner(0.78, sx, sz);
    midBeacon.position.set(mp.x, mp.y + 0.4, mp.z);
    telGroup.add(midBeacon);
  }

  tagInteractiveObject(telGroup, 'telecom_tower');
  g.add(telGroup);
  tags.push({
    id: 'telecom_tower',
    nameAr: 'برج الاتصالات (خلف بناية الإطفاء)',
    nameEn: 'Telecom Lattice Tower',
    category: 'building',
    focusTarget: new THREE.Vector3(telX, 22.0, telZ),
    focusDistance: 52,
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
      powerStationRoom: {
        interiorLight: psInteriorLight,
        feederPanelMesh: psFeederPanelMesh,
        feederPanelCtx: psFeederCtx,
        feederPanelTex: psFeederTex,
      },
      plcRoom: {
        interiorGroup: plcInteriorGroup,
        monitorMesh,
        monitorMat: plcMonitorMat,
        monitorCtx: plcCtx,
        monitorTex: plcTex,
        upsLcdMat,
      },
    },
    windsockArm,
    instExteriorShell,
    tankInletNozzleId: 'tanks_inlet_hdr_from_recip',
    meterFeedInletNozzleId: 'metering_station_feed_in',
  };
}
