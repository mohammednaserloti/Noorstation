import * as THREE from 'three';
import {
  evaluateRuhrPanel,
  isRuhrBaySupplied,
  RUHR_EMKO_CHANNELS,
  RUHR_LEFT_DOOR_LAMPS,
} from '../data/ruhrPanelModel';
import { FeederBreakerId, SimulationState, SwitchgearBayId } from '../scene/types';
import { createNameplateTexture } from './materials';

const HIT_PROXY_MAT = new THREE.MeshBasicMaterial({ visible: false });

export interface SwitchgearRoomHandles {
  interiorGroup: THREE.Group;
  extLightBulbs: THREE.PointLight[];
  setHighlightedControl: (controlId: string | null) => void;
  getControlWorldPosition: (controlId: string) => THREE.Vector3 | null;
  update: (sim: SimulationState, elapsed: number) => void;
}

interface LampHandle {
  mat: THREE.MeshStandardMaterial;
  colorOn: number;
  getState: (sim: SimulationState, busUp: boolean) => boolean;
}

interface AnalogNeedleHandle {
  pivot: THREE.Group;
  getRatio: (sim: SimulationState, busUp: boolean) => number;
}

interface RotaryHandle {
  pivot: THREE.Object3D;
  getAngle: (sim: SimulationState) => number;
}

function makeHitProxy(
  w: number,
  h: number,
  d: number,
  controlId: string,
  bayId: SwitchgearBayId,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_PROXY_MAT);
  mesh.userData.sgControlId = controlId;
  mesh.userData.sgBayId = bayId;
  mesh.userData.skipHighlight = true;
  return mesh;
}

function makePlateTex(
  line1: string,
  line2: string,
  bg: string,
  fg: string,
  maxAniso: number,
  w = 512,
  h = 128,
): THREE.CanvasTexture {
  const tex = createNameplateTexture(line1, line2, bg, fg, maxAniso);
  if (!tex.image || w !== 512 || h !== 128) {
    // Keep crisp default 512x128 nameplate aspect ratio
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAnalogMeterFace(
  label: string,
  maxLabel: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 240);

    // Arc scale
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(176, 176, 118, Math.PI, Math.PI * 1.5);
    ctx.stroke();

    for (let i = 0; i <= 5; i++) {
      const a = Math.PI + (i / 5) * (Math.PI * 0.5);
      const x1 = 176 + Math.cos(a) * 102;
      const y1 = 176 + Math.sin(a) * 102;
      const x2 = 176 + Math.cos(a) * 124;
      const y2 = 176 + Math.sin(a) * 124;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 42px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(label, 28, 72);
    ctx.font = 'bold 24px monospace';
    ctx.fillText('0', 26, 212);
    ctx.fillText(maxLabel, 172, 46);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function drawRoDigitalCanvas(
  ctx: CanvasRenderingContext2D,
  label: string,
  valueText: string,
  unit: string,
  color: string,
) {
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 256, 144);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 136);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, 16, 36);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(unit, 240, 36);

  ctx.fillStyle = color;
  ctx.font = 'bold 62px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(valueText, 128, 112);
}

function drawEmkoScreenCanvas(
  ctx: CanvasRenderingContext2D,
  tag: string,
  pvC: number,
  hhC: number,
  isHigh: boolean,
  isTrip: boolean,
  power24V: boolean,
) {
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 256, 176);
  ctx.strokeStyle = isTrip ? '#ef4444' : isHigh ? '#facc15' : '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 168);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`EMKO · ${tag}`, 14, 30);

  ctx.fillStyle = isTrip ? '#ef4444' : isHigh ? '#facc15' : '#22c55e';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(!power24V ? 'OFF' : isTrip ? 'HH TRIP' : isHigh ? 'H WARN' : 'OK', 240, 30);

  ctx.fillStyle = !power24V ? '#475569' : isTrip ? '#f87171' : isHigh ? '#fde047' : '#38bdf8';
  ctx.font = 'bold 64px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(power24V ? `${pvC.toFixed(1)}` : '----', 128, 108);

  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(`SP: ${hhC.toFixed(0)}°C`, 128, 152);
}

function drawRuhrPressureBarCanvas(
  ctx: CanvasRenderingContext2D,
  title: string,
  valueBar: number,
  power24V: boolean,
  tripped: boolean,
) {
  ctx.fillStyle = '#0b1322';
  ctx.fillRect(0, 0, 320, 112);
  ctx.strokeStyle = tripped ? '#ef4444' : '#334155';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 312, 104);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, 16, 30);

  ctx.fillStyle = tripped ? '#f87171' : power24V ? '#38bdf8' : '#475569';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(power24V ? `${valueBar.toFixed(2)} bar` : '--.--', 16, 82);

  // Horizontal mini bargraph on right
  const barX = 205;
  const barY = 50;
  const barW = 96;
  const barH = 26;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(barX, barY, barW, barH);
  if (power24V) {
    const ratio = Math.max(0, Math.min(1, valueBar / 20));
    ctx.fillStyle = tripped ? '#ef4444' : '#22d3ee';
    ctx.fillRect(barX + 2, barY + 2, (barW - 4) * ratio, barH - 4);
  }
}

export function buildElectricalRoomInterior(
  elecX: number,
  elecZ: number,
  maxAniso: number,
): SwitchgearRoomHandles {
  const interior = new THREE.Group();
  interior.name = 'elec_interior_room';
  // Hide completely when outdoors so exterior station never renders indoor meshes until entering
  interior.visible = false;

  const floorY = 0.21;
  const roomW = 11.4;
  const roomH = 4.3;
  const roomD = 16.8;
  const roomCenterZ = elecZ + 3.6; // Z = +1.6 -> back wall at -6.8, front opens at +10.0
  const controlPositions: Record<string, THREE.Vector3> = {};
  let highlightedControlId: string | null = null;

  // Materials matching real station electrical room
  const cabinetBeigeMat = new THREE.MeshStandardMaterial({
    color: 0xcfc8b4,
    roughness: 0.48,
    metalness: 0.28,
  });
  const cabinetTrimMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.65,
    metalness: 0.5,
  });
  const doorSeamMat = new THREE.MeshStandardMaterial({
    color: 0x3b3830,
    roughness: 0.7,
    metalness: 0.35,
  });
  const roomFloorMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.75,
    metalness: 0.15,
  });
  const rubberMatMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.9,
    metalness: 0.05,
  });
  const roomWallMat = new THREE.MeshStandardMaterial({
    color: 0xd6d3c9,
    roughness: 0.85,
    metalness: 0.05,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.8,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.25,
    metalness: 0.85,
  });

  // 1. Room Shell (Floor, Anti-slip dielectric mat, Back/Side Walls, Ceiling, Overhead LED Fixtures)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.04, roomD), roomFloorMat);
  floor.position.set(elecX, floorY, roomCenterZ);
  floor.receiveShadow = true;
  interior.add(floor);

  const safetyRubberMat = new THREE.Mesh(
    new THREE.BoxGeometry(8.15, 0.018, 1.45),
    rubberMatMat,
  );
  safetyRubberMat.position.set(elecX, floorY + 0.025, elecZ - 1.75);
  interior.add(safetyRubberMat);

  // Back wall (-Z) behind switchgear
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW, roomH, 0.12), roomWallMat);
  backWall.position.set(elecX, floorY + roomH * 0.5, roomCenterZ - roomD * 0.5 + 0.06);
  interior.add(backWall);

  // Left & Right side walls
  for (const sx of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, roomH, roomD), roomWallMat);
    sideWall.position.set(elecX + sx * (roomW * 0.5 - 0.06), floorY + roomH * 0.5, roomCenterZ);
    interior.add(sideWall);
  }

  // Ceiling + 3 overhead fluorescent LED light bars + PointLights across full 9-column lineup
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.08, roomD), ceilingMat);
  ceiling.position.set(elecX, floorY + roomH, roomCenterZ);
  interior.add(ceiling);

  const ledBarMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  for (const lx of [elecX - 2.4, elecX, elecX + 2.4]) {
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.07, 0.26), ledBarMat);
    fixture.position.set(lx, floorY + roomH - 0.06, elecZ - 1.4);
    interior.add(fixture);

    const pLight = new THREE.PointLight(0xf8fafc, 7.6, 18, 1.35);
    pLight.position.set(lx, floorY + roomH - 0.35, elecZ - 1.2);
    interior.add(pLight);
  }

  // 2. Unified Continuous Beige Metal Switchgear + 2-Door Ruhr Pump Panel Lineup
  // 9 equal columns of width 0.88m -> total width 7.92m, depth 0.56m, height 2.20m
  const bayW = 0.88;
  const colCount = 9;
  const totalW = bayW * colCount; // 7.92m
  const cabD = 0.56;
  const plinthH = 0.14;
  const bodyH = 2.02;
  const hoodH = 0.06;
  const cabCenterZ = elecZ - 2.85; // -4.85 -> front face at -4.57
  const frontZ = cabCenterZ + cabD * 0.5;
  const baseFloorY = floorY + 0.02;

  const lamps: LampHandle[] = [];
  const analogNeedles: AnalogNeedleHandle[] = [];
  const rotaries: RotaryHandle[] = [];

  // Guided tutorial halo ring placed over active target control
  const highlightHaloMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  const highlightHalo = new THREE.Mesh(new THREE.RingGeometry(0.052, 0.076, 24), highlightHaloMat);
  highlightHalo.visible = false;
  interior.add(highlightHalo);

  // Continuous dark plinth base + continuous beige body + top cable hood (unified structure!)
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(totalW + 0.02, plinthH, cabD + 0.02),
    cabinetTrimMat,
  );
  plinth.position.set(elecX, baseFloorY + plinthH * 0.5, cabCenterZ);
  interior.add(plinth);

  const mainCabinet = new THREE.Mesh(
    new THREE.BoxGeometry(totalW, bodyH, cabD),
    cabinetBeigeMat,
  );
  mainCabinet.position.set(elecX, baseFloorY + plinthH + bodyH * 0.5, cabCenterZ);
  interior.add(mainCabinet);

  const topHood = new THREE.Mesh(
    new THREE.BoxGeometry(totalW + 0.03, hoodH, cabD + 0.03),
    cabinetBeigeMat,
  );
  topHood.position.set(elecX, baseFloorY + plinthH + bodyH + hoodH * 0.5, cabCenterZ);
  interior.add(topHood);

  const cabBottomY = baseFloorY + plinthH; // 0.37

  // Column centers: indices 0..8 left-to-right
  const colX = (idx: number) => elecX - totalW * 0.5 + bayW * (idx + 0.5);

  // Vertical crisp dark door seams separating all 9 sections cleanly
  for (let i = 0; i <= colCount; i++) {
    const sx = elecX - totalW * 0.5 + i * bayW;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, bodyH, 0.014), doorSeamMat);
    seam.position.set(sx, cabBottomY + bodyH * 0.5, frontZ + 0.004);
    interior.add(seam);
  }

  // Helper: add a framed recessed/hinged door visual + optional bay click hit proxy
  const addDoorPanel = (
    xCenter: number,
    yBottom: number,
    w: number,
    h: number,
    bayId: SwitchgearBayId,
    withHitProxy = true,
  ) => {
    const yc = yBottom + h * 0.5;
    const doorFace = new THREE.Mesh(new THREE.BoxGeometry(w - 0.03, h - 0.024, 0.016), cabinetBeigeMat);
    doorFace.position.set(xCenter, yc, frontZ + 0.008);
    interior.add(doorFace);

    // Thin dark perimeter reveal frame
    const topStrip = new THREE.Mesh(new THREE.BoxGeometry(w - 0.012, 0.008, 0.018), doorSeamMat);
    topStrip.position.set(xCenter, yBottom + h - 0.008, frontZ + 0.009);
    interior.add(topStrip);
    const botStrip = new THREE.Mesh(new THREE.BoxGeometry(w - 0.012, 0.008, 0.018), doorSeamMat);
    botStrip.position.set(xCenter, yBottom + 0.008, frontZ + 0.009);
    interior.add(botStrip);

    // Chrome cam lock latch on right edge & 2 hinges on left edge
    const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 10), chromeMat);
    lock.rotation.x = Math.PI / 2;
    lock.position.set(xCenter + w * 0.5 - 0.055, yc, frontZ + 0.018);
    interior.add(lock);

    for (const hy of [yBottom + 0.14, yBottom + h - 0.14]) {
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.045, 0.02), cabinetTrimMat);
      hinge.position.set(xCenter - w * 0.5 + 0.022, hy, frontZ + 0.016);
      interior.add(hinge);
    }

    if (withHitProxy) {
      const proxy = makeHitProxy(w - 0.04, h - 0.04, 0.08, `bay_${bayId}`, bayId);
      proxy.position.set(xCenter, yc, frontZ + 0.03);
      interior.add(proxy);
    }
  };

  // Helper: add nameplate above/inside door
  const addLabelPlate = (
    x: number,
    y: number,
    w: number,
    h: number,
    line1: string,
    line2: string,
    bg = '#1e293b',
    fg = '#f8fafc',
  ) => {
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: makePlateTex(line1, line2, bg, fg, maxAniso) }),
    );
    plate.position.set(x, y, frontZ + 0.021);
    interior.add(plate);
  };

  // Helper: add pilot lamp (LED bezel + glowing lens)
  const addPilotLamp = (
    x: number,
    y: number,
    colorOn: number,
    controlId: string,
    bayId: SwitchgearBayId,
    getState: (sim: SimulationState, busUp: boolean) => boolean,
    radius = 0.018,
  ) => {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.35, radius * 1.35, 0.016, 12), cabinetTrimMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(x, y, frontZ + 0.02);
    interior.add(bezel);

    const mat = new THREE.MeshStandardMaterial({
      color: colorOn,
      emissive: colorOn,
      emissiveIntensity: 0.05,
      roughness: 0.25,
    });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), mat);
    lens.scale.set(1, 1, 0.65);
    lens.position.set(x, y, frontZ + 0.028);
    interior.add(lens);

    const hit = makeHitProxy(radius * 5.2, radius * 5.2, 0.09, controlId, bayId);
    hit.position.set(x, y, frontZ + 0.04);
    interior.add(hit);
    if (!controlPositions[controlId]) {
      controlPositions[controlId] = new THREE.Vector3(x, y, frontZ + 0.048);
    }

    lamps.push({ mat, colorOn, getState });
  };

  // Helper: add analog meter with rotating needle
  const addAnalogMeter = (
    x: number,
    y: number,
    size: number,
    label: string,
    maxLabel: string,
    controlId: string,
    bayId: SwitchgearBayId,
    getRatio: (sim: SimulationState, busUp: boolean) => number,
  ) => {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(size + 0.016, size + 0.016, 0.018), cabinetTrimMat);
    bezel.position.set(x, y, frontZ + 0.018);
    interior.add(bezel);

    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ map: makeAnalogMeterFace(label, maxLabel, maxAniso) }),
    );
    face.position.set(x, y, frontZ + 0.029);
    interior.add(face);

    const pivot = new THREE.Group();
    pivot.position.set(x + size * 0.18, y - size * 0.18, frontZ + 0.033);
    const needle = new THREE.Mesh(
      new THREE.BoxGeometry(size * 0.56, 0.006, 0.004),
      new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
    );
    needle.position.set(-size * 0.28, 0, 0);
    pivot.add(needle);
    interior.add(pivot);

    const hit = makeHitProxy(size * 1.25, size * 1.25, 0.09, controlId, bayId);
    hit.position.set(x, y, frontZ + 0.04);
    interior.add(hit);
    if (!controlPositions[controlId]) {
      controlPositions[controlId] = new THREE.Vector3(x, y, frontZ + 0.048);
    }

    analogNeedles.push({ pivot, getRatio });
  };

  // Helper: rotary selector switch or MCCB handle
  const addRotarySwitch = (
    x: number,
    y: number,
    controlId: string,
    bayId: SwitchgearBayId,
    getAngle: (sim: SimulationState) => number,
    scale = 1,
    colorHex = 0x111827,
  ) => {
    const escutcheon = new THREE.Mesh(
      new THREE.BoxGeometry(0.08 * scale, 0.08 * scale, 0.016),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 }),
    );
    escutcheon.position.set(x, y, frontZ + 0.02);
    interior.add(escutcheon);

    const knobPivot = new THREE.Group();
    knobPivot.position.set(x, y, frontZ + 0.036);
    const knob = new THREE.Mesh(
      new THREE.BoxGeometry(0.022 * scale, 0.068 * scale, 0.032 * scale),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4, metalness: 0.35 }),
    );
    knobPivot.add(knob);
    interior.add(knobPivot);

    const hit = makeHitProxy(0.14 * scale, 0.14 * scale, 0.12, controlId, bayId);
    hit.position.set(x, y, frontZ + 0.05);
    interior.add(hit);
    controlPositions[controlId] = new THREE.Vector3(x, y, frontZ + 0.052);

    rotaries.push({ pivot: knobPivot, getAngle });
  };

  // Helper: industrial pushbutton
  const addPushButton = (
    x: number,
    y: number,
    colorHex: number,
    controlId: string,
    bayId: SwitchgearBayId,
    w = 0.052,
    h = 0.048,
  ) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.014, h + 0.014, 0.018), cabinetTrimMat);
    frame.position.set(x, y, frontZ + 0.02);
    interior.add(frame);

    const btn = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, 0.024),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35 }),
    );
    btn.position.set(x, y, frontZ + 0.03);
    interior.add(btn);

    const hit = makeHitProxy(Math.max(0.12, w * 2.2), Math.max(0.12, h * 2.2), 0.12, controlId, bayId);
    hit.position.set(x, y, frontZ + 0.048);
    interior.add(hit);
    controlPositions[controlId] = new THREE.Vector3(x, y, frontZ + 0.05);
    return btn;
  };

  // =========================================================================
  // BAY 1 (Col 0): الوطنية — Utility Incomer + Ammeters/Voltmeter + Transfer Selector
  // =========================================================================
  const x0 = colX(0);
  addDoorPanel(x0, cabBottomY + 1.0, bayW, 1.0, 'bay_utility');
  addDoorPanel(x0, cabBottomY + 0.04, bayW, 0.92, 'bay_utility');
  addLabelPlate(x0, cabBottomY + 1.9, 0.62, 0.11, 'الوطنية · التغذية', 'UTILITY INCOMER 380V', '#0f172a', '#fde047');
  addPilotLamp(x0 - 0.16, cabBottomY + 1.72, 0xef4444, 'sg_utility_lamps', 'bay_utility', (s, bus) => !bus || !s.switchgear.utilityBreakerClosed || (s.switchgear.sourceSelector === 'utility' && Boolean(s.switchgear.faults?.utilityLoss)));
  addPilotLamp(x0 + 0.16, cabBottomY + 1.72, 0x22c55e, 'sg_utility_lamps', 'bay_utility', (_s, bus) => bus);
  addAnalogMeter(x0 - 0.25, cabBottomY + 1.5, 0.14, 'A1', '400A', 'sg_utility_ammeters', 'bay_utility', (s, bus) =>
    bus ? (s.switchgear.ro.running ? 0.58 : 0.38) : 0,
  );
  addAnalogMeter(x0, cabBottomY + 1.5, 0.14, 'A2', '400A', 'sg_utility_ammeters', 'bay_utility', (s, bus) =>
    bus ? (s.switchgear.ro.running ? 0.6 : 0.39) : 0,
  );
  addAnalogMeter(x0 + 0.25, cabBottomY + 1.5, 0.14, 'A3', '400A', 'sg_utility_ammeters', 'bay_utility', (s, bus) =>
    bus ? (s.switchgear.ro.running ? 0.56 : 0.36) : 0,
  );
  addAnalogMeter(x0 + 0.22, cabBottomY + 1.24, 0.15, 'V', '500V', 'sg_utility_voltmeter', 'bay_utility', (_s, bus) =>
    bus ? 0.76 : 0,
  );
  addLabelPlate(x0 - 0.12, cabBottomY + 1.28, 0.34, 0.08, 'الوطنية / المولدات', 'UTILITY / GEN', '#1e293b', '#e2e8f0');
  addRotarySwitch(x0 - 0.12, cabBottomY + 1.15, 'sg_source_selector', 'bay_utility', (s) =>
    s.switchgear.sourceSelector === 'utility' ? 0.65 : -0.65,
  );

  // Lower door: Utility Main Breaker
  addLabelPlate(x0, cabBottomY + 0.82, 0.58, 0.11, 'القاطع الرئيسي للوطنية', 'MAIN BREAKER · ON/OFF', '#1e293b', '#fde047');
  addPilotLamp(x0 - 0.12, cabBottomY + 0.64, 0x22c55e, 'sg_utility_breaker', 'bay_utility', (s) => s.switchgear.utilityBreakerClosed);
  addPilotLamp(x0 + 0.12, cabBottomY + 0.64, 0xef4444, 'sg_utility_breaker', 'bay_utility', (s) => !s.switchgear.utilityBreakerClosed);
  addRotarySwitch(x0, cabBottomY + 0.42, 'sg_utility_breaker', 'bay_utility', (s) =>
    s.switchgear.utilityBreakerClosed ? 0.0 : 1.15,
  1.45, 0xdc2626);

  // =========================================================================
  // BAY 2 (Col 1): الضاغطة A — Left of Selector A/B
  // =========================================================================
  const x1 = colX(1);
  addDoorPanel(x1, cabBottomY + 1.56, bayW, 0.44, 'bay_comp_a');
  addDoorPanel(x1, cabBottomY + 0.04, bayW, 1.48, 'bay_comp_a');
  addLabelPlate(x1, cabBottomY + 1.88, 0.56, 0.095, 'الضاغطة A', 'COMPRESSOR A · 380V', '#0f172a', '#67e8f9');
  addPilotLamp(x1 - 0.16, cabBottomY + 1.7, 0x22c55e, 'sg_comp_a_meters', 'bay_comp_a', (s, bus) =>
    bus && !s.switchgear.faults?.compAFault && s.switchgear.compARunCmd && (s.switchgear.compSelector === 'a' || !s.switchgear.compBRunCmd || Boolean(s.switchgear.faults?.compBFault)),
  );
  addPilotLamp(x1 + 0.16, cabBottomY + 1.7, 0xef4444, 'sg_comp_a_meters', 'bay_comp_a', (s, bus) =>
    Boolean(s.switchgear.faults?.compAFault) || !(bus && s.switchgear.compARunCmd && (s.switchgear.compSelector === 'a' || !s.switchgear.compBRunCmd || Boolean(s.switchgear.faults?.compBFault))),
  );
  addAnalogMeter(x1 - 0.2, cabBottomY + 1.32, 0.15, 'A', '100A', 'sg_comp_a_meters', 'bay_comp_a', (s, bus) =>
    bus && !s.switchgear.faults?.compAFault && s.switchgear.compARunCmd && (s.switchgear.compSelector === 'a' || !s.switchgear.compBRunCmd || Boolean(s.switchgear.faults?.compBFault)) ? 0.44 : 0,
  );
  addAnalogMeter(x1 + 0.2, cabBottomY + 1.32, 0.15, 'V', '500V', 'sg_comp_a_meters', 'bay_comp_a', (_s, bus) =>
    bus ? 0.76 : 0,
  );
  addLabelPlate(x1, cabBottomY + 1.06, 0.54, 0.085, 'تشغيل / إطفاء A', 'START / STOP', '#1e293b', '#f8fafc');
  addPushButton(x1 - 0.13, cabBottomY + 0.88, 0x16a34a, 'sg_comp_a_on', 'bay_comp_a', 0.09, 0.065);
  addPushButton(x1 + 0.13, cabBottomY + 0.88, 0xdc2626, 'sg_comp_a_off', 'bay_comp_a', 0.09, 0.065);
  addRotarySwitch(x1, cabBottomY + 0.54, 'sg_comp_a_on', 'bay_comp_a', (s) => (s.switchgear.compARunCmd ? 0.0 : 0.9), 1.25);

  // =========================================================================
  // BAY 3 (Col 2): الإنارة الخارجية + سلكتر A/B + قاطع الإنتاج والدقيقة
  // =========================================================================
  const x2 = colX(2);
  addDoorPanel(x2, cabBottomY + 1.38, bayW, 0.62, 'bay_lighting_ab');
  addDoorPanel(x2, cabBottomY + 0.68, bayW, 0.66, 'bay_lighting_ab');
  addDoorPanel(x2, cabBottomY + 0.04, bayW, 0.6, 'bay_lighting_ab');

  // Top: External Lighting
  addLabelPlate(x2, cabBottomY + 1.88, 0.64, 0.095, 'الإنارة الخارجية', 'EXTERNAL LIGHTING', '#0f172a', '#fde047');
  addPilotLamp(x2 - 0.16, cabBottomY + 1.68, 0x22c55e, 'sg_ext_lighting', 'bay_lighting_ab', (s, bus) => bus && s.switchgear.extLightingOn && !s.switchgear.faults?.extLightingTrip);
  addPilotLamp(x2 + 0.16, cabBottomY + 1.68, 0xeab308, 'sg_ext_lighting', 'bay_lighting_ab', (s) => !s.switchgear.extLightingOn || Boolean(s.switchgear.faults?.extLightingTrip));
  addRotarySwitch(x2, cabBottomY + 1.5, 'sg_ext_lighting', 'bay_lighting_ab', (s) => (s.switchgear.extLightingOn ? 0.6 : -0.6), 1.15);

  // Middle: Duty Selector A / B
  addLabelPlate(x2, cabBottomY + 1.2, 0.66, 0.095, 'سلكتر تحويل A / B', 'DUTY SELECTOR A / B', '#0f172a', '#7dd3fc');
  addPilotLamp(x2 - 0.18, cabBottomY + 1.0, 0x22c55e, 'sg_comp_ab_selector', 'bay_lighting_ab', (s) => s.switchgear.compSelector === 'a');
  addPilotLamp(x2 + 0.18, cabBottomY + 1.0, 0x22c55e, 'sg_comp_ab_selector', 'bay_lighting_ab', (s) => s.switchgear.compSelector === 'b');
  addRotarySwitch(x2, cabBottomY + 0.82, 'sg_comp_ab_selector', 'bay_lighting_ab', (s) =>
    s.switchgear.compSelector === 'a' ? 0.72 : -0.72,
  1.25);

  // Lower: Production & Instrumentation Building Feeder
  addLabelPlate(x2, cabBottomY + 0.52, 0.72, 0.1, 'الإنتاج والدقيقة', 'PROD & INST BLDG', '#1e293b', '#f8fafc');
  addPilotLamp(x2, cabBottomY + 0.36, 0x22c55e, 'sg_feeder_prod_inst', 'bay_lighting_ab', (s, bus) => bus && s.switchgear.feeders.prod_inst && !s.switchgear.faults?.feederFaults?.prod_inst);
  addRotarySwitch(x2, cabBottomY + 0.2, 'sg_feeder_prod_inst', 'bay_lighting_ab', (s) => (s.switchgear.feeders.prod_inst ? 0 : 1.0), 1.15);

  // =========================================================================
  // BAY 4 (Col 3): الضاغطة B — Right of Selector A/B
  // =========================================================================
  const x3 = colX(3);
  addDoorPanel(x3, cabBottomY + 1.56, bayW, 0.44, 'bay_comp_b');
  addDoorPanel(x3, cabBottomY + 0.04, bayW, 1.48, 'bay_comp_b');
  addLabelPlate(x3, cabBottomY + 1.88, 0.56, 0.095, 'الضاغطة B', 'COMPRESSOR B · 380V', '#0f172a', '#67e8f9');
  addPilotLamp(x3 - 0.16, cabBottomY + 1.7, 0x22c55e, 'sg_comp_b_meters', 'bay_comp_b', (s, bus) =>
    bus && !s.switchgear.faults?.compBFault && s.switchgear.compBRunCmd && (s.switchgear.compSelector === 'b' || !s.switchgear.compARunCmd || Boolean(s.switchgear.faults?.compAFault)),
  );
  addPilotLamp(x3 + 0.16, cabBottomY + 1.7, 0xef4444, 'sg_comp_b_meters', 'bay_comp_b', (s, bus) =>
    Boolean(s.switchgear.faults?.compBFault) || !(bus && s.switchgear.compBRunCmd && (s.switchgear.compSelector === 'b' || !s.switchgear.compARunCmd || Boolean(s.switchgear.faults?.compAFault))),
  );
  addAnalogMeter(x3 - 0.2, cabBottomY + 1.32, 0.15, 'A', '100A', 'sg_comp_b_meters', 'bay_comp_b', (s, bus) =>
    bus && !s.switchgear.faults?.compBFault && s.switchgear.compBRunCmd && (s.switchgear.compSelector === 'b' || !s.switchgear.compARunCmd || Boolean(s.switchgear.faults?.compAFault)) ? 0.44 : 0,
  );
  addAnalogMeter(x3 + 0.2, cabBottomY + 1.32, 0.15, 'V', '500V', 'sg_comp_b_meters', 'bay_comp_b', (_s, bus) =>
    bus ? 0.76 : 0,
  );
  addLabelPlate(x3, cabBottomY + 1.06, 0.54, 0.085, 'تشغيل / إطفاء B', 'START / STOP', '#1e293b', '#f8fafc');
  addPushButton(x3 - 0.13, cabBottomY + 0.88, 0x16a34a, 'sg_comp_b_on', 'bay_comp_b', 0.09, 0.065);
  addPushButton(x3 + 0.13, cabBottomY + 0.88, 0xdc2626, 'sg_comp_b_off', 'bay_comp_b', 0.09, 0.065);
  addRotarySwitch(x3, cabBottomY + 0.54, 'sg_comp_b_on', 'bay_comp_b', (s) => (s.switchgear.compBRunCmd ? 0.0 : 0.9), 1.25);

  // =========================================================================
  // BAYS 5 & 6 (Cols 4 & 5): Annunciator Lamps + 8 Remaining Feeder Breakers
  // =========================================================================
  const x4 = colX(4);
  const x5 = colX(5);
  // Top Annunciator Lamp Panels (Cols 4 & 5)
  addDoorPanel(x4, cabBottomY + 1.38, bayW, 0.62, 'bay_feeders_left');
  addDoorPanel(x5, cabBottomY + 1.38, bayW, 0.62, 'bay_feeders_right');
  // Middle Feeder Doors (2 feeders per column)
  addDoorPanel(x4, cabBottomY + 0.7, bayW, 0.64, 'bay_feeders_left');
  addDoorPanel(x5, cabBottomY + 0.7, bayW, 0.64, 'bay_feeders_right');
  // Lower Wide Feeder Door (4 feeders spanning Cols 4 & 5)
  addDoorPanel((x4 + x5) * 0.5, cabBottomY + 0.04, bayW * 2, 0.62, 'bay_feeders_left');

  // Annunciator 2x5 lamp grid across Cols 4 & 5
  for (const [cx, bay] of [
    [x4, 'bay_feeders_left'],
    [x5, 'bay_feeders_right'],
  ] as [number, SwitchgearBayId][]) {
    addLabelPlate(cx, cabBottomY + 1.9, 0.68, 0.09, 'لمبات إشارة المغذيات', 'FEEDER ANNUNCIATOR', '#0f172a', '#fde047');
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const lx = cx - 0.24 + c * 0.16;
        const ly = cabBottomY + 1.7 - r * 0.14;
        const isFaultSlot = r === 0 && c === 0;
        addPilotLamp(
          lx,
          ly,
          isFaultSlot ? 0xef4444 : c % 2 === 0 ? 0x22c55e : 0xeab308,
          'sg_annunciator_lamps',
          bay,
          (s, bus) => {
            if (!bus) return isFaultSlot;
            const anyTripped = Object.values(s.switchgear.feeders).some((v) => !v);
            const flts = s.switchgear.faults;
            const anySectionFault =
              Boolean(flts?.utilityLoss) ||
              Boolean(flts?.extLightingTrip) ||
              Boolean(flts?.compAFault) ||
              Boolean(flts?.compBFault) ||
              Object.values(flts?.feederFaults || {}).some(Boolean);
            if (isFaultSlot) return s.switchgear.ro.faultActive || anyTripped || anySectionFault;
            return c % 2 === 0;
          },
          0.014,
        );
      }
    }
  }

  // Helper to place a feeder breaker slot inside Bays 5/6
  const addFeederSlot = (
    x: number,
    y: number,
    feederId: FeederBreakerId,
    titleAr: string,
    titleEn: string,
    bayId: SwitchgearBayId,
  ) => {
    const ctrlId = `sg_feeder_${feederId}`;
    addLabelPlate(x, y + 0.15, 0.38, 0.09, titleAr, titleEn, '#1e293b', '#f8fafc');
    addPilotLamp(
      x - 0.08,
      y - 0.02,
      0x22c55e,
      ctrlId,
      bayId,
      (s, bus) => bus && s.switchgear.feeders[feederId] && !s.switchgear.faults?.feederFaults?.[feederId],
      0.013,
    );
    addRotarySwitch(x + 0.08, y - 0.04, ctrlId, bayId, (s) => (s.switchgear.feeders[feederId] ? 0.0 : 1.05), 0.95);
  };

  // Middle Row Left (Bay 5): Control Room & Cathodic Protection
  addFeederSlot(x4 - 0.2, cabBottomY + 1.04, 'elec_ctrl_room', 'غرفة السيطرة الكهربائية', 'ELEC CTRL ROOM', 'bay_feeders_left');
  addFeederSlot(x4 + 0.2, cabBottomY + 1.04, 'cathodic_prot', 'الحماية الكاثودية', 'CATHODIC PROT', 'bay_feeders_left');

  // Middle Row Right (Bay 6): Liquefaction + Telecom & Safety Caravans
  addFeederSlot(x5 - 0.2, cabBottomY + 1.04, 'liquefaction_telecom', 'الإسالة + الاتصالات', 'LIQ & TELECOM', 'bay_feeders_right');
  addFeederSlot(x5 + 0.2, cabBottomY + 1.04, 'safety_caravans', 'كرفانات السلامة', 'SAFETY CARAVANS', 'bay_feeders_right');

  // Bottom Row (Cols 4 & 5): 4 Feeders across wide panel
  addFeederSlot(x4 - 0.21, cabBottomY + 0.34, 'fire_bldg', 'بناية الإطفاء', 'FIRE STATION', 'bay_feeders_left');
  addFeederSlot(x4 + 0.21, cabBottomY + 0.34, 'metering_bldg', 'بناية العدادات', 'METERING BLDG', 'bay_feeders_left');
  addFeederSlot(x5 - 0.21, cabBottomY + 0.34, 'telecom_tower', 'برج الاتصالات', 'TELECOM TOWER', 'bay_feeders_right');
  addFeederSlot(x5 + 0.21, cabBottomY + 0.34, 'canteen_bldg', 'بناية المطعم', 'CANTEEN BLDG', 'bay_feeders_right');

  // =========================================================================
  // BAY 7 (Col 6): قسم تغذية الروهر — Flush Integrated Section
  // =========================================================================
  const x6 = colX(6);
  addDoorPanel(x6, cabBottomY + 0.66, bayW, 1.34, 'bay_ro');
  addDoorPanel(x6, cabBottomY + 0.04, bayW, 0.58, 'bay_ro');

  addLabelPlate(x6, cabBottomY + 1.9, 0.72, 0.1, 'منظومة الروهر', 'RUHR SUPPLY PANEL', '#0f172a', '#fde047');

  // Row 1 (Top): LD1 (Green), LD2 (Yellow), LD3 (Red) + yellow label tags
  const ldSpecs: [number, number, string, string, (s: SimulationState) => boolean][] = [
    [x6 - 0.22, 0x22c55e, 'ro_ld1', 'LD1', (s) => s.switchgear.ro.powerOn],
    [x6, 0xeab308, 'ro_ld2', 'LD2', (s) => s.switchgear.ro.running],
    [x6 + 0.22, 0xef4444, 'ro_ld3', 'LD3', (s) => s.switchgear.ro.faultActive || s.switchgear.ro.emergencyLatched],
  ];
  for (const [lx, colHex, cid, tag, fn] of ldSpecs) {
    addPilotLamp(lx, cabBottomY + 1.72, colHex, cid, 'bay_ro', fn, 0.02);
    addLabelPlate(lx, cabBottomY + 1.64, 0.12, 0.042, tag, '', '#fef08a', '#0f172a');
  }

  // Row 2: 1 Digital Voltmeter + 3 Digital Ammeters in a neat row
  const roMeters: {
    x: number;
    label: string;
    unit: string;
    controlId: string;
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D | null;
    tex: THREE.CanvasTexture;
    lastStr: string;
  }[] = [];

  const roMeterConfigs = [
    { x: x6 - 0.285, label: 'VOLT', unit: 'V', controlId: 'ro_digital_voltmeter' },
    { x: x6 - 0.095, label: 'L1', unit: 'A', controlId: 'ro_digital_ammeters' },
    { x: x6 + 0.095, label: 'L2', unit: 'A', controlId: 'ro_digital_ammeters' },
    { x: x6 + 0.285, label: 'L3', unit: 'A', controlId: 'ro_digital_ammeters' },
  ];
  for (const mc of roMeterConfigs) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 144;
    const ctx = canvas.getContext('2d');
    if (ctx) drawRoDigitalCanvas(ctx, mc.label, '000', mc.unit, '#f87171');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.115, 0.02), cabinetTrimMat);
    bezel.position.set(mc.x, cabBottomY + 1.48, frontZ + 0.018);
    interior.add(bezel);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.15, 0.094),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    screen.position.set(mc.x, cabBottomY + 1.48, frontZ + 0.03);
    interior.add(screen);

    const hit = makeHitProxy(0.175, 0.14, 0.1, mc.controlId, 'bay_ro');
    hit.position.set(mc.x, cabBottomY + 1.48, frontZ + 0.042);
    interior.add(hit);

    roMeters.push({ ...mc, canvas, ctx, tex, lastStr: '' });
  }

  // Row 3: POWER (green), RUN (yellow), FAULT (red)
  const prfSpecs: [number, number, string, string, (s: SimulationState) => boolean][] = [
    [x6 - 0.22, 0x22c55e, 'ro_lamp_power', 'POWER', (s) => s.switchgear.ro.powerOn],
    [x6, 0xeab308, 'ro_lamp_run', 'RUN', (s) => s.switchgear.ro.running],
    [x6 + 0.22, 0xef4444, 'ro_lamp_fault', 'FAULT', (s) => s.switchgear.ro.faultActive],
  ];
  for (const [lx, colHex, cid, tag, fn] of prfSpecs) {
    addPilotLamp(lx, cabBottomY + 1.26, colHex, cid, 'bay_ro', fn, 0.021);
    addLabelPlate(lx, cabBottomY + 1.18, 0.16, 0.044, tag, '', '#fef08a', '#0f172a');
  }

  // Row 4: Red Mushroom EMERGENCY Button with yellow collar
  const eStopY = cabBottomY + 0.99;
  const eCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.06, 0.014, 18),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
  );
  eCollar.rotation.x = Math.PI / 2;
  eCollar.position.set(x6, eStopY, frontZ + 0.02);
  interior.add(eCollar);

  const eStopHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.03, 0.036, 18),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.28 }),
  );
  eStopHead.rotation.x = Math.PI / 2;
  eStopHead.position.set(x6, eStopY, frontZ + 0.042);
  interior.add(eStopHead);

  addLabelPlate(x6, eStopY - 0.072, 0.24, 0.044, 'EMERGENCY', '', '#fef08a', '#b91c1c');
  const eHit = makeHitProxy(0.18, 0.16, 0.14, 'ro_btn_emergency', 'bay_ro');
  eHit.position.set(x6, eStopY, frontZ + 0.052);
  interior.add(eHit);

  // Row 5 (Directly below EMERGENCY): Dual ON (Green) / OFF (Red) Pushbuttons
  const dualY = cabBottomY + 0.79;
  const dualHousing = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.095, 0.02), cabinetTrimMat);
  dualHousing.position.set(x6, dualY, frontZ + 0.02);
  interior.add(dualHousing);
  addPushButton(x6 - 0.044, dualY, 0x16a34a, 'ro_btn_on', 'bay_ro', 0.072, 0.066);
  addPushButton(x6 + 0.044, dualY, 0xdc2626, 'ro_btn_off', 'bay_ro', 0.072, 0.066);
  addLabelPlate(x6 - 0.044, dualY - 0.064, 0.08, 0.038, 'ON', '', '#14532d', '#bbf7d0');
  addLabelPlate(x6 + 0.044, dualY - 0.064, 0.08, 0.038, 'OFF', '', '#7f1d1d', '#fecaca');

  // =========================================================================
  // BAY 8 (Col 7): بنل مضخة الروهر — الباب الأيسر (اللمبات والأزرار والسلكترات)
  // =========================================================================
  const x7 = colX(7);
  addDoorPanel(x7, cabBottomY + 0.04, bayW, 1.96, 'bay_ruhr_left');
  addLabelPlate(x7, cabBottomY + 1.91, 0.72, 0.082, 'بنل مضخة الروهر', 'RUHR PUMP CONTROL', '#0f172a', '#38bdf8');
  const ruhrHdrHitLeft = makeHitProxy(0.76, 0.14, 0.12, 'ruhr_panel_header', 'bay_ruhr_left');
  ruhrHdrHitLeft.position.set(x7, cabBottomY + 1.91, frontZ + 0.045);
  interior.add(ruhrHdrHitLeft);
  controlPositions['ruhr_panel_header'] = new THREE.Vector3(x7, cabBottomY + 1.91, frontZ + 0.05);

  const lampColorMap = {
    blue: 0x3b82f6,
    green: 0x22c55e,
    red: 0xef4444,
    yellow: 0xfacc15,
  } as const;

  const getRuhrDerived = (sim: SimulationState) =>
    evaluateRuhrPanel(sim.switchgear.ruhr, sim.simTimeSec, isRuhrBaySupplied(sim));

  // Top 2 pilot lamps: 220V (Blue) left, 24V (Green) right
  for (const spec of RUHR_LEFT_DOOR_LAMPS.filter((l) => l.row === 'top')) {
    const lx = spec.col === 0 ? x7 - 0.18 : x7 + 0.18;
    const ly = cabBottomY + 1.74;
    addPilotLamp(lx, ly, lampColorMap[spec.color], spec.id, 'bay_ruhr_left', (s) => Boolean(getRuhrDerived(s).lampStates[spec.id]), 0.02);
    addLabelPlate(lx, ly - 0.056, 0.18, 0.038, spec.label, '', '#e7dec8', '#1e293b');
  }

  // 4 Rows × 7 Lamps matching exact layout of the Ruhr Pump door photograph
  const rowYMap: Record<'r1' | 'r2' | 'r3' | 'r4', number> = {
    r1: cabBottomY + 1.5,
    r2: cabBottomY + 1.29,
    r3: cabBottomY + 1.09,
    r4: cabBottomY + 0.89,
  };
  for (const rowKey of ['r1', 'r2', 'r3', 'r4'] as const) {
    const rowY = rowYMap[rowKey];
    const rowLamps = RUHR_LEFT_DOOR_LAMPS.filter((l) => l.row === rowKey);
    for (const spec of rowLamps) {
      const lx = x7 - 0.315 + spec.col * 0.105;
      addPilotLamp(
        lx,
        rowY,
        lampColorMap[spec.color],
        spec.id,
        'bay_ruhr_left',
        (s) => Boolean(getRuhrDerived(s).lampStates[spec.id]),
        0.0145,
      );
      addLabelPlate(lx, rowY - 0.044, 0.095, 0.032, spec.label, '', '#e7dec8', '#0f172a');
    }
  }

  // Pushbutton Matrix (3 cols × 2 rows) matching real door
  const pbCols = [x7 - 0.24, x7, x7 + 0.24];
  const pbRowTopY = cabBottomY + 0.65;
  const pbRowBotY = cabBottomY + 0.45;

  // Row Top: Start (I), Spare Green, L.Test
  addPushButton(pbCols[0], pbRowTopY, 0x16a34a, 'ruhr_btn_start', 'bay_ruhr_left', 0.056, 0.056);
  addLabelPlate(pbCols[0], pbRowTopY - 0.054, 0.13, 0.034, 'I · START', '', '#e7dec8', '#0f172a');

  addPushButton(pbCols[1], pbRowTopY, 0x16a34a, 'ruhr_btn_spare_green', 'bay_ruhr_left', 0.052, 0.052);
  addLabelPlate(pbCols[1], pbRowTopY - 0.054, 0.13, 0.034, 'احتياط', '', '#e7dec8', '#0f172a');

  addPushButton(pbCols[2], pbRowTopY, 0x16a34a, 'ruhr_btn_ltest', 'bay_ruhr_left', 0.052, 0.052);
  addLabelPlate(pbCols[2], pbRowTopY - 0.054, 0.13, 0.034, 'L.Test', '', '#e7dec8', '#0f172a');

  // Row Bottom: Stop (O), Reset, Silent
  addPushButton(pbCols[0], pbRowBotY, 0xdc2626, 'ruhr_btn_stop', 'bay_ruhr_left', 0.056, 0.056);
  addLabelPlate(pbCols[0], pbRowBotY - 0.054, 0.13, 0.034, 'O · STOP', '', '#e7dec8', '#7f1d1d');

  addPushButton(pbCols[1], pbRowBotY, 0x16a34a, 'ruhr_btn_reset', 'bay_ruhr_left', 0.052, 0.052);
  addLabelPlate(pbCols[1], pbRowBotY - 0.054, 0.14, 0.034, 'Reset', '', '#e7dec8', '#0f172a');

  addPushButton(pbCols[2], pbRowBotY, 0x16a34a, 'ruhr_btn_silent', 'bay_ruhr_left', 0.052, 0.052);
  addLabelPlate(pbCols[2], pbRowBotY - 0.054, 0.14, 0.034, 'Silent', '', '#e7dec8', '#0f172a');

  // Bottom Rotary Selectors + Blank Plug
  const selY = cabBottomY + 0.21;
  addRotarySwitch(
    pbCols[0],
    selY,
    'ruhr_green_selector',
    'bay_ruhr_left',
    (s) => (s.switchgear.ruhr.greenSelectorOn ? 0.65 : -0.65),
    1.18,
    0x16a34a,
  );
  addLabelPlate(pbCols[0], selY - 0.078, 0.18, 0.036, '24V ON/OFF', '', '#e7dec8', '#0f172a');

  addRotarySwitch(
    pbCols[1],
    selY,
    'ruhr_mode_selector',
    'bay_ruhr_left',
    (s) =>
      s.switchgear.ruhr.modeSelector === '2'
        ? 0.72
        : s.switchgear.ruhr.modeSelector === '0'
          ? 0
          : -0.72,
    1.18,
    0x111827,
  );
  addLabelPlate(pbCols[1], selY - 0.078, 0.2, 0.036, '2-0-1 REM/LOC', '', '#e7dec8', '#0f172a');

  // Blank knockout plug on bottom right (just like the real photo)
  const blankPlug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.016, 14),
    cabinetTrimMat,
  );
  blankPlug.rotation.x = Math.PI / 2;
  blankPlug.position.set(pbCols[2], selY, frontZ + 0.02);
  interior.add(blankPlug);

  // =========================================================================
  // BAY 9 (Col 8): بنل مضخة الروهر — الباب الأيمن (7 متحكمات EMKO + ضغوط السحب والطرد)
  // =========================================================================
  const x8 = colX(8);
  addDoorPanel(x8, cabBottomY + 0.04, bayW, 1.96, 'bay_ruhr_right');
  addLabelPlate(x8, cabBottomY + 1.91, 0.74, 0.082, 'شاشات EMKO والضغوط', 'RUHR TEMP & PRESSURES', '#0f172a', '#38bdf8');
  const ruhrHdrHitRight = makeHitProxy(0.76, 0.14, 0.12, 'ruhr_panel_header', 'bay_ruhr_right');
  ruhrHdrHitRight.position.set(x8, cabBottomY + 1.91, frontZ + 0.045);
  interior.add(ruhrHdrHitRight);

  const emkoScreens: {
    chIdx: number;
    tag: string;
    hhC: number;
    ctx: CanvasRenderingContext2D | null;
    tex: THREE.CanvasTexture;
    lastKey: string;
  }[] = [];

  const emkoPositions: [number, number][] = [
    [x8 - 0.19, cabBottomY + 1.67], // TE1
    [x8 + 0.19, cabBottomY + 1.67], // TE2
    [x8 - 0.19, cabBottomY + 1.37], // TE3
    [x8 + 0.19, cabBottomY + 1.37], // TE4
    [x8 - 0.19, cabBottomY + 1.07], // TE5
    [x8 + 0.19, cabBottomY + 1.07], // TE6
    [x8, cabBottomY + 0.78],        // TE7 centered
  ];

  for (const ch of RUHR_EMKO_CHANNELS) {
    const [ex, ey] = emkoPositions[ch.index];
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 176;
    const ctx = canvas.getContext('2d');
    if (ctx) drawEmkoScreenCanvas(ctx, ch.tag, ch.ambientC, ch.highHighC, false, false, false);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;

    addLabelPlate(ex, ey + 0.102, 0.34, 0.048, ch.titleEn, `H:${ch.highC}°C  HH:${ch.highHighC}°C`, '#e7dec8', '#0f172a');

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.155, 0.022), cabinetTrimMat);
    bezel.position.set(ex, ey, frontZ + 0.018);
    interior.add(bezel);

    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.215, 0.132),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    scr.position.set(ex, ey, frontZ + 0.031);
    interior.add(scr);

    const ctrlId = `ruhr_emko_te${ch.index + 1}`;
    const hit = makeHitProxy(0.27, 0.19, 0.11, ctrlId, 'bay_ruhr_right');
    hit.position.set(ex, ey, frontZ + 0.042);
    interior.add(hit);
    controlPositions[ctrlId] = new THREE.Vector3(ex, ey, frontZ + 0.046);

    emkoScreens.push({ chIdx: ch.index, tag: ch.tag, hhC: ch.highHighC, ctx, tex, lastKey: '' });
  }

  // Bottom 2 Pressure Bar Indicators: Suc. Pressure & Dis. Pressure
  const pressSpecs = [
    { id: 'ruhr_suc_pressure', title: 'Suc. Pressure', y: cabBottomY + 0.48 },
    { id: 'ruhr_dis_pressure', title: 'Dis. Pressure', y: cabBottomY + 0.24 },
  ] as const;
  const pressScreens: {
    id: 'ruhr_suc_pressure' | 'ruhr_dis_pressure';
    title: string;
    ctx: CanvasRenderingContext2D | null;
    tex: THREE.CanvasTexture;
    lastKey: string;
  }[] = [];

  for (const ps of pressSpecs) {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');
    if (ctx) drawRuhrPressureBarCanvas(ctx, ps.title, 0, false, false);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.024), cabinetTrimMat);
    bezel.position.set(x8, ps.y, frontZ + 0.018);
    interior.add(bezel);

    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.115),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    scr.position.set(x8, ps.y, frontZ + 0.032);
    interior.add(scr);

    addLabelPlate(x8, ps.y - 0.095, 0.34, 0.042, ps.title, '', '#e7dec8', '#0f172a');

    const hit = makeHitProxy(0.48, 0.16, 0.11, ps.id, 'bay_ruhr_right');
    hit.position.set(x8, ps.y, frontZ + 0.042);
    interior.add(hit);
    controlPositions[ps.id] = new THREE.Vector3(x8, ps.y, frontZ + 0.046);

    pressScreens.push({ id: ps.id, title: ps.title, ctx, tex, lastKey: '' });
  }

  let lastDigitalDraw = -1;

  const bayFallbackPositions: Record<SwitchgearBayId, THREE.Vector3> = {
    overview: new THREE.Vector3(elecX, cabBottomY + 1.1, frontZ + 0.05),
    bay_utility: new THREE.Vector3(colX(0), cabBottomY + 1.1, frontZ + 0.05),
    bay_comp_a: new THREE.Vector3(colX(1), cabBottomY + 1.1, frontZ + 0.05),
    bay_lighting_ab: new THREE.Vector3(colX(2), cabBottomY + 1.1, frontZ + 0.05),
    bay_comp_b: new THREE.Vector3(colX(3), cabBottomY + 1.1, frontZ + 0.05),
    bay_feeders_left: new THREE.Vector3(colX(4), cabBottomY + 1.1, frontZ + 0.05),
    bay_feeders_right: new THREE.Vector3(colX(5), cabBottomY + 1.1, frontZ + 0.05),
    bay_ro: new THREE.Vector3(colX(6), cabBottomY + 1.1, frontZ + 0.05),
    bay_ruhr_left: new THREE.Vector3(colX(7), cabBottomY + 1.1, frontZ + 0.05),
    bay_ruhr_right: new THREE.Vector3(colX(8), cabBottomY + 1.1, frontZ + 0.05),
  };

  return {
    interiorGroup: interior,
    extLightBulbs: [],
    setHighlightedControl(controlId: string | null) {
      highlightedControlId = controlId;
      if (!controlId || !controlPositions[controlId]) {
        highlightHalo.visible = false;
      } else {
        highlightHalo.position.copy(controlPositions[controlId]);
        highlightHalo.visible = true;
      }
    },
    getControlWorldPosition(controlId: string): THREE.Vector3 | null {
      if (controlPositions[controlId]) {
        return controlPositions[controlId].clone();
      }
      const bayKey = (controlId.startsWith('bay_bay_') ? controlId.slice(4) : controlId) as SwitchgearBayId;
      if (bayKey in bayFallbackPositions) {
        return bayFallbackPositions[bayKey].clone();
      }
      return null;
    },
    update(sim: SimulationState, elapsed: number) {
      const sg = sim.switchgear;
      const busUp =
        sg.sourceSelector === 'utility'
          ? sim.powerOk && sg.utilityBreakerClosed && !sg.faults?.utilityLoss
          : sim.generatorsRunning.a || sim.generatorsRunning.b;

      for (const lamp of lamps) {
        const lit = lamp.getState(sim, busUp);
        lamp.mat.emissiveIntensity = lit ? 1.85 : 0.05;
      }

      for (const m of analogNeedles) {
        const ratio = Math.max(0, Math.min(1, m.getRatio(sim, busUp)));
        m.pivot.rotation.z = -ratio * (Math.PI * 0.48);
      }

      for (const r of rotaries) {
        r.pivot.rotation.z = r.getAngle(sim);
      }

      if (highlightedControlId && highlightHalo.visible) {
        const pulse = 1 + Math.sin(elapsed * 7) * 0.16;
        highlightHalo.scale.set(pulse, pulse, 1);
      }

      // E-stop physical plunger depression when latched
      eStopHead.position.z = frontZ + (sg.ro.emergencyLatched ? 0.028 : 0.044);

      // Throttle digital display canvas redraws (~4 Hz or whenever text changes)
      if (elapsed - lastDigitalDraw >= 0.25) {
        lastDigitalDraw = elapsed;
        const texts = [
          sg.ro.powerOn ? `${sg.ro.voltageV.toFixed(0)}` : '000',
          sg.ro.running ? sg.ro.currentA[0].toFixed(1) : '00.0',
          sg.ro.running ? sg.ro.currentA[1].toFixed(1) : '00.0',
          sg.ro.running ? sg.ro.currentA[2].toFixed(1) : '00.0',
        ];
        roMeters.forEach((rm, idx) => {
          const val = texts[idx];
          const color =
            idx === 0
              ? sg.ro.powerOn
                ? '#4ade80'
                : '#64748b'
              : sg.ro.running
                ? '#facc15'
                : '#64748b';
          const cacheKey = `${val}_${color}`;
          if (rm.lastStr !== cacheKey && rm.ctx) {
            rm.lastStr = cacheKey;
            drawRoDigitalCanvas(rm.ctx, rm.label, val, rm.unit, color);
            rm.tex.needsUpdate = true;
          }
        });

        const derived = getRuhrDerived(sim);
        for (const em of emkoScreens) {
          const tempVal = sg.ruhr.emkoTempOverrides[em.chIdx] ?? sg.ruhr.emkoTemps[em.chIdx] ?? 36;
          const isWarn = derived.teHighWarnings[em.chIdx];
          const isTrip = derived.teHighHighTrips[em.chIdx];
          const cacheKey = `${tempVal.toFixed(1)}_${isWarn ? 1 : 0}_${isTrip ? 1 : 0}_${derived.power24V ? 1 : 0}`;
          if (em.lastKey !== cacheKey && em.ctx) {
            em.lastKey = cacheKey;
            drawEmkoScreenCanvas(em.ctx, em.tag, tempVal, em.hhC, isWarn, isTrip, derived.power24V);
            em.tex.needsUpdate = true;
          }
        }

        for (const ps of pressScreens) {
          const isSuc = ps.id === 'ruhr_suc_pressure';
          const val = isSuc ? sg.ruhr.suctionPressureBar : sg.ruhr.dischargePressureBar;
          const tripped = isSuc ? derived.suctionPsTripped : derived.dischargePsTripped;
          const cacheKey = `${val.toFixed(2)}_${derived.power24V ? 1 : 0}_${tripped ? 1 : 0}`;
          if (ps.lastKey !== cacheKey && ps.ctx) {
            ps.lastKey = cacheKey;
            drawRuhrPressureBarCanvas(ps.ctx, ps.title, val, derived.power24V, tripped);
            ps.tex.needsUpdate = true;
          }
        }
      }
    },
  };
}
