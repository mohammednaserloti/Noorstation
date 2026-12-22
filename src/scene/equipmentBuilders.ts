import * as THREE from 'three';
import {
  StationMaterials,
  createDialTexture,
  createGaugeGlassScaleTexture,
  createNameplateTexture,
  createPDMeterFaceTexture,
} from './materials';
import { PipingGraphBuilder } from './nozzleRegistry';
import { EquipmentTag } from './types';

const HIT_PROXY_MATERIAL = new THREE.MeshBasicMaterial({ visible: false });

function createHitProxyBox(
  w: number,
  h: number,
  d: number,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIT_PROXY_MATERIAL);
  m.position.set(x, y, z);
  m.userData.skipHighlight = true;
  return m;
}

export function tagInteractiveObject(root: THREE.Object3D, equipmentId: string): void {
  root.userData.equipmentId = equipmentId;
  root.traverse((child) => {
    child.userData.equipmentId = equipmentId;
  });
}

export function createEllipticalHeadGeometry(
  radius: number,
  segments = 24,
  rings = 10,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= rings; i++) {
    const theta = (i / rings) * (Math.PI * 0.5);
    const r = Math.cos(theta) * radius;
    const y = Math.sin(theta) * (radius * 0.5);
    pts.push(new THREE.Vector2(Math.max(0.0001, r), y));
  }
  return new THREE.LatheGeometry(pts, segments);
}

export function createFlangeMesh(
  radius: number,
  direction: THREE.Vector3,
  materials: StationMaterials,
): THREE.Group {
  const g = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(up, direction.clone().normalize());
  g.quaternion.copy(q);

  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.65, radius * 1.65, 0.045, 14),
    materials.flangeSteel,
  );
  g.add(plate);

  const boltGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.07, 6);
  const boltCount = 6;
  for (let i = 0; i < boltCount; i++) {
    const a = (i / boltCount) * Math.PI * 2;
    const b = new THREE.Mesh(boltGeo, materials.steelDark);
    b.position.set(Math.cos(a) * radius * 1.35, 0, Math.sin(a) * radius * 1.35);
    g.add(b);
  }
  return g;
}

export function createCircularGauge(
  title: string,
  unit: string,
  minVal: number,
  maxVal: number,
  val: number,
  materials: StationMaterials,
  maxAniso: number,
  scale = 1,
  liveGaugeKey?: string,
): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024 * scale, 0.024 * scale, 0.16 * scale, 8),
    materials.brass,
  );
  stem.position.y = 0.08 * scale;
  g.add(stem);

  const caseMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155 * scale, 0.155 * scale, 0.065 * scale, 20),
    materials.flangeSteel,
  );
  caseMesh.rotation.x = Math.PI / 2;
  caseMesh.position.y = 0.25 * scale;
  g.add(caseMesh);

  const tex = createDialTexture(title, unit, minVal, maxVal, val, maxAniso, '#dc2626', !liveGaugeKey);
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.35,
    metalness: 0.05,
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.14 * scale, 20), faceMat);
  face.position.set(0, 0.25 * scale, 0.035 * scale);
  g.add(face);

  if (liveGaugeKey) {
    const needlePivot = new THREE.Group();
    needlePivot.position.set(0, 0.25 * scale, 0.037 * scale);
    const ratio = Math.max(0, Math.min(1, (val - minVal) / Math.max(0.0001, maxVal - minVal)));
    needlePivot.rotation.z = -(0.75 * Math.PI + ratio * 1.5 * Math.PI);

    const needleMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
    const needle = new THREE.Mesh(
      new THREE.BoxGeometry(0.115 * scale, 0.014 * scale, 0.006 * scale),
      needleMat,
    );
    needle.position.x = 0.042 * scale;
    needle.userData.skipHighlight = true;
    needlePivot.add(needle);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014 * scale, 0.014 * scale, 0.01 * scale, 10),
      materials.steelDark,
    );
    cap.rotation.x = Math.PI / 2;
    cap.userData.skipHighlight = true;
    needlePivot.add(cap);
    g.add(needlePivot);

    g.userData.liveGauge = {
      key: liveGaugeKey,
      needlePivot,
      minVal,
      maxVal,
    };
  }

  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.142 * scale, 20), materials.glass);
  lens.position.set(0, 0.25 * scale, 0.041 * scale);
  g.add(lens);

  return g;
}

/**
 * Small manual mini-valve used on Gauge Glass, Float Chamber (طوافة) top/bottom isolation, and drain ports.
 */
function createSmallHandValve(
  materials: StationMaterials,
  wheelColor: 'red' | 'blue' | 'yellow' = 'red',
  axis: 'x' | 'y' | 'z' = 'z',
  scale = 1,
): THREE.Group {
  const vg = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.08 * scale, 0.07 * scale, 0.08 * scale),
    materials.steelDark,
  );
  vg.add(body);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014 * scale, 0.014 * scale, 0.1 * scale, 6),
    materials.brass,
  );
  stem.position.set(0, 0, 0.06 * scale);
  stem.rotation.x = Math.PI / 2;
  vg.add(stem);

  const wheelMat =
    wheelColor === 'yellow'
      ? materials.safetyYellow
      : wheelColor === 'blue'
        ? materials.valveBlue
        : materials.valveRed;
  const wheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.055 * scale, 0.012 * scale, 6, 12),
    wheelMat,
  );
  wheel.position.set(0, 0, 0.11 * scale);
  vg.add(wheel);

  if (axis === 'x') vg.rotation.y = Math.PI / 2;
  if (axis === 'y') vg.rotation.x = -Math.PI / 2;
  return vg;
}

export function createSafetyValve(
  id: string,
  baseWorldPos: THREE.Vector3,
  dischargeDir: THREE.Vector3,
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  isSoftwareGl: boolean,
): THREE.Group {
  const g = new THREE.Group();
  g.name = id;
  g.position.copy(baseWorldPos);

  const dir = dischargeDir.clone().normalize();
  const up = new THREE.Vector3(0, 1, 0);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.24, 12),
    materials.steelDark,
  );
  neck.position.y = 0.12;
  g.add(neck);
  const inFlange = createFlangeMesh(0.08, up, materials);
  inFlange.position.y = 0.02;
  g.add(inFlange);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.22, 0.22),
    materials.valveRed,
  );
  body.position.y = 0.31;
  if (!isSoftwareGl) body.castShadow = true;
  g.add(body);

  const bonnet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.095, 0.36, 12),
    materials.valveRed,
  );
  bonnet.position.y = 0.58;
  g.add(bonnet);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.075, 0.12, 12),
    materials.brass,
  );
  cap.position.y = 0.82;
  g.add(cap);

  const lever = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.025, 0.025),
    materials.safetyYellow,
  );
  lever.position.set(0.08, 0.84, 0);
  lever.rotation.z = -0.3;
  g.add(lever);

  const sideLen = 0.24;
  const sidePipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, sideLen, 12),
    materials.steelDark,
  );
  sidePipe.position.copy(dir).multiplyScalar(sideLen * 0.5).setY(0.31);
  sidePipe.quaternion.setFromUnitVectors(up, dir);
  g.add(sidePipe);

  const outFlange = createFlangeMesh(0.075, dir, materials);
  outFlange.position.copy(dir).multiplyScalar(sideLen).setY(0.31);
  g.add(outFlange);

  const outWorld = baseWorldPos
    .clone()
    .add(new THREE.Vector3(dir.x * sideLen, 0.31, dir.z * sideLen));
  graph.registerNozzle({
    id: `${id}_out`,
    ownerId: id,
    label: `${id} Flare Outlet`,
    worldPos: outWorld,
    direction: dir,
    radius: 0.07,
  });

  g.add(createHitProxyBox(0.56, 1.04, 0.56, 0, 0.48, 0));
  tagInteractiveObject(g, id);
  g.userData.psvDynamic = { cap, lever, baseCapY: 0.82, baseLeverY: 0.84 };
  return g;
}

export function createGateValve(
  id: string,
  label: string,
  worldPos: THREE.Vector3,
  flowDir: THREE.Vector3,
  pipeRadius: number,
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  isSoftwareGl: boolean,
  wheelColor: 'red' | 'blue' | 'yellow' = 'red',
  requiredConnected = true,
): THREE.Group {
  const g = new THREE.Group();
  g.name = id;
  g.position.copy(worldPos);

  const dir = flowDir.clone().normalize();
  const halfLen = Math.max(0.24, pipeRadius * 2.4);

  const localX = new THREE.Vector3(1, 0, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(localX, dir);
  const bodyGroup = new THREE.Group();
  bodyGroup.quaternion.copy(q);
  g.add(bodyGroup);

  const spool = new THREE.Mesh(
    new THREE.CylinderGeometry(pipeRadius * 1.18, pipeRadius * 1.18, halfLen * 2, 12),
    materials.steelDark,
  );
  spool.rotation.z = Math.PI / 2;
  if (!isSoftwareGl) spool.castShadow = true;
  bodyGroup.add(spool);

  const chest = new THREE.Mesh(
    new THREE.BoxGeometry(pipeRadius * 1.6, pipeRadius * 2.4, pipeRadius * 1.7),
    materials.valveBlue,
  );
  bodyGroup.add(chest);

  const bonnetH = Math.max(0.22, pipeRadius * 2.2);
  const bonnet = new THREE.Mesh(
    new THREE.CylinderGeometry(pipeRadius * 0.65, pipeRadius * 0.85, bonnetH, 10),
    materials.steelStruct,
  );
  bonnet.position.y = pipeRadius * 1.2 + bonnetH * 0.5;
  bodyGroup.add(bonnet);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, bonnetH * 0.9, 8),
    materials.brass,
  );
  stem.position.y = pipeRadius * 1.2 + bonnetH + 0.08;
  bodyGroup.add(stem);

  const wheelMat =
    wheelColor === 'yellow'
      ? materials.safetyYellow
      : wheelColor === 'blue'
        ? materials.valveBlue
        : materials.valveRed;
  const wheelR = Math.max(0.16, pipeRadius * 1.85);
  const wheelBaseY = pipeRadius * 1.2 + bonnetH + 0.14;
  const stemBaseY = pipeRadius * 1.2 + bonnetH + 0.08;

  const wheelGroup = new THREE.Group();
  wheelGroup.position.y = wheelBaseY;
  bodyGroup.add(wheelGroup);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(wheelR, 0.022, 8, 18),
    wheelMat,
  );
  rim.rotation.x = Math.PI / 2;
  wheelGroup.add(rim);

  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, wheelR * 2, 6),
      wheelMat,
    );
    spoke.rotation.z = Math.PI / 2;
    spoke.rotation.y = (i * Math.PI) / 4;
    wheelGroup.add(spoke);
  }

  const flIn = createFlangeMesh(pipeRadius, new THREE.Vector3(-1, 0, 0), materials);
  flIn.position.x = -halfLen;
  bodyGroup.add(flIn);

  const flOut = createFlangeMesh(pipeRadius, new THREE.Vector3(1, 0, 0), materials);
  flOut.position.x = halfLen;
  bodyGroup.add(flOut);

  graph.registerNozzle({
    id: `${id}_in`,
    ownerId: id,
    label: `${label} Inlet`,
    worldPos: worldPos.clone().addScaledVector(dir, -halfLen),
    direction: dir.clone().negate(),
    radius: pipeRadius,
    requiredConnected,
  });

  graph.registerNozzle({
    id: `${id}_out`,
    ownerId: id,
    label: `${label} Outlet`,
    worldPos: worldPos.clone().addScaledVector(dir, halfLen),
    direction: dir.clone(),
    radius: pipeRadius,
    requiredConnected,
  });

  bodyGroup.add(
    createHitProxyBox(
      Math.max(0.54, halfLen * 2.0),
      Math.max(0.74, wheelBaseY + 0.34),
      Math.max(0.48, wheelR * 2.7),
      0,
      wheelBaseY * 0.46,
      0,
    ),
  );

  tagInteractiveObject(g, id);
  g.userData.gateValveDynamic = {
    wheelGroup,
    stem,
    wheelBaseY,
    stemBaseY,
  };
  return g;
}

export function createControlValve(
  id: string,
  label: string,
  worldPos: THREE.Vector3,
  flowDir: THREE.Vector3,
  pipeRadius: number,
  actionType: 'ATO' | 'ATC',
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  isSoftwareGl: boolean,
  maxAniso: number,
): THREE.Group {
  const g = new THREE.Group();
  g.name = id;
  g.position.copy(worldPos);

  const dir = flowDir.clone().normalize();
  const halfLen = Math.max(0.28, pipeRadius * 2.7);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
  const root = new THREE.Group();
  root.quaternion.copy(q);
  g.add(root);

  const spool = new THREE.Mesh(
    new THREE.CylinderGeometry(pipeRadius * 1.12, pipeRadius * 1.12, halfLen * 2, 12),
    materials.steelDark,
  );
  spool.rotation.z = Math.PI / 2;
  root.add(spool);

  const globeBowl = new THREE.Mesh(
    new THREE.SphereGeometry(pipeRadius * 1.75, 14, 12),
    materials.steelStruct,
  );
  if (!isSoftwareGl) globeBowl.castShadow = true;
  root.add(globeBowl);

  const flIn = createFlangeMesh(pipeRadius, new THREE.Vector3(-1, 0, 0), materials);
  flIn.position.x = -halfLen;
  root.add(flIn);
  const flOut = createFlangeMesh(pipeRadius, new THREE.Vector3(1, 0, 0), materials);
  flOut.position.x = halfLen;
  root.add(flOut);

  const yokeBaseY = pipeRadius * 1.5;
  const yokeH = 0.44;
  for (const zOff of [-0.1, 0.1]) {
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, yokeH, 0.04),
      materials.actuatorGreen,
    );
    leg.position.set(0, yokeBaseY + yokeH * 0.5, zOff);
    root.add(leg);
  }
  const stemBaseY = yokeBaseY + yokeH * 0.5;
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, yokeH, 8),
    materials.flangeSteel,
  );
  stem.position.set(0, stemBaseY, 0);
  root.add(stem);

  const pointer = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.025, 0.06),
    materials.safetyYellow,
  );
  pointer.position.set(0, stemBaseY, 0);
  root.add(pointer);

  const domeY = yokeBaseY + yokeH + 0.12;
  const dome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.11, 20),
    materials.actuatorGreen,
  );
  dome.position.y = domeY;
  if (!isSoftwareGl) dome.castShadow = true;
  root.add(dome);

  const domeRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.02, 8, 20),
    materials.flangeSteel,
  );
  domeRim.rotation.x = Math.PI / 2;
  domeRim.position.y = domeY;
  root.add(domeRim);

  const posBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.22, 0.14),
    materials.controllerGrey,
  );
  posBox.position.set(0, yokeBaseY + yokeH * 0.55, 0.18);
  root.add(posBox);

  const g1 = createCircularGauge('3582', 'psi', 0, 30, 20, materials, maxAniso, 0.35);
  g1.position.set(-0.04, yokeBaseY + yokeH * 0.55 + 0.02, 0.255);
  root.add(g1);
  const g2 = createCircularGauge('OUT', 'psi', 0, 20, 9, materials, maxAniso, 0.35);
  g2.position.set(0.05, yokeBaseY + yokeH * 0.55 + 0.02, 0.255);
  root.add(g2);

  const tubeCurve =
    actionType === 'ATC'
      ? new THREE.CatmullRomCurve3([
          // Gas Control Valve (ATC): copper air tube enters the TOP center of the circular diaphragm dome
          new THREE.Vector3(0, yokeBaseY + yokeH * 0.65, 0.18),
          new THREE.Vector3(0.22, domeY + 0.04, 0.12),
          new THREE.Vector3(0.14, domeY + 0.14, 0),
          new THREE.Vector3(0, domeY + 0.055, 0),
        ])
      : new THREE.CatmullRomCurve3([
          // Oil Control Valve (ATO): copper air tube enters the BOTTOM of the circular diaphragm dome
          new THREE.Vector3(0, yokeBaseY + yokeH * 0.65, 0.18),
          new THREE.Vector3(0.17, domeY - 0.13, 0.11),
          new THREE.Vector3(0.15, domeY - 0.055, 0),
        ]);
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(tubeCurve, 12, 0.012, 6, false),
    materials.copperTube,
  );
  root.add(tube);

  graph.registerNozzle({
    id: `${id}_in`,
    ownerId: id,
    label: `${label} Inlet`,
    worldPos: worldPos.clone().addScaledVector(dir, -halfLen),
    direction: dir.clone().negate(),
    radius: pipeRadius,
  });
  graph.registerNozzle({
    id: `${id}_out`,
    ownerId: id,
    label: `${label} Outlet`,
    worldPos: worldPos.clone().addScaledVector(dir, halfLen),
    direction: dir.clone(),
    radius: pipeRadius,
  });

  const sigLocal = new THREE.Vector3(0, yokeBaseY + yokeH * 0.45, 0.24);
  const sigWorld = sigLocal.clone().applyQuaternion(q).add(worldPos);
  graph.registerNozzle({
    id: `${id}_sig`,
    ownerId: id,
    label: `${label} Positioner 3-15 psi Signal`,
    worldPos: sigWorld,
    direction: new THREE.Vector3(0, 0, 1).applyQuaternion(q),
    radius: 0.014,
  });

  root.add(
    createHitProxyBox(
      Math.max(0.74, halfLen * 2.0),
      domeY + 0.34,
      0.78,
      0,
      (domeY + 0.14) * 0.42,
      0.06,
    ),
  );

  tagInteractiveObject(g, id);
  g.userData.cvDynamic = {
    stem,
    pointer,
    stemBaseY,
    yokeH,
    actionType,
  };
  return g;
}

export function createControllerStand(
  id: string,
  modelName: string,
  worldBasePos: THREE.Vector3,
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  isSoftwareGl: boolean,
  maxAniso: number,
  standHeight = 1.45,
): THREE.Group {
  const g = new THREE.Group();
  g.name = id;
  g.position.copy(worldBasePos);

  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.12, 0.4),
    materials.concreteDark,
  );
  pad.position.y = 0.06;
  g.add(pad);

  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, standHeight, 10),
    materials.steelStruct,
  );
  post.position.y = standHeight * 0.5;
  if (!isSoftwareGl) post.castShadow = true;
  g.add(post);

  const caseH = 0.42;
  const caseW = 0.34;
  const caseD = 0.2;
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(caseW, caseH, caseD),
    materials.controllerGrey,
  );
  housing.position.y = standHeight + caseH * 0.35;
  if (!isSoftwareGl) housing.castShadow = true;
  g.add(housing);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(caseW * 0.92, caseH * 0.9, 0.025),
    materials.flangeSteel,
  );
  door.position.set(0, standHeight + caseH * 0.35, caseD * 0.5 + 0.01);
  g.add(door);

  const knob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.04, 10),
    materials.safetyYellow,
  );
  knob.rotation.x = Math.PI / 2;
  knob.position.set(caseW * 0.32, standHeight + caseH * 0.35, caseD * 0.5 + 0.03);
  g.add(knob);

  const gSup = createCircularGauge('SUP', 'psi', 0, 30, 20, materials, maxAniso, 0.48, `${id}_sup`);
  gSup.position.set(-0.08, standHeight - 0.02, 0.06);
  g.add(gSup);
  const gOut = createCircularGauge('OUT', 'psi', 0, 20, 9, materials, maxAniso, 0.48, `${id}_out`);
  gOut.position.set(0.08, standHeight - 0.02, 0.06);
  g.add(gOut);

  const plateTex = createNameplateTexture(modelName, '3–15 PSI', '#1e293b', '#f8fafc', maxAniso);
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.09),
    new THREE.MeshBasicMaterial({ map: plateTex }),
  );
  plate.position.set(0, standHeight + caseH * 0.56, caseD * 0.5 + 0.026);
  g.add(plate);

  graph.registerNozzle({
    id: `${id}_air_in`,
    ownerId: id,
    label: `${modelName} Air Supply (20 psi)`,
    worldPos: worldBasePos.clone().add(new THREE.Vector3(-0.08, standHeight - 0.08, 0)),
    direction: new THREE.Vector3(0, -1, 0),
    radius: 0.014,
  });
  graph.registerNozzle({
    id: `${id}_sig_out`,
    ownerId: id,
    label: `${modelName} Output Signal (3-15 psi)`,
    worldPos: worldBasePos.clone().add(new THREE.Vector3(0.08, standHeight - 0.08, 0)),
    direction: new THREE.Vector3(0, -1, 0),
    radius: 0.014,
  });

  g.add(createHitProxyBox(0.62, standHeight + 0.72, 0.52, 0, (standHeight + 0.52) * 0.5, 0));
  tagInteractiveObject(g, id);
  return g;
}

export function createPDMeter(
  id: string,
  label: string,
  worldPos: THREE.Vector3,
  flowDir: THREE.Vector3,
  pipeRadius: number,
  totalM3: number,
  rateM3: number,
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  isSoftwareGl: boolean,
  maxAniso: number,
  faceYaw = 0,
): THREE.Group {
  const g = new THREE.Group();
  g.name = id;
  g.position.copy(worldPos);

  const dir = flowDir.clone().normalize();
  const halfLen = Math.max(0.36, pipeRadius * 3.0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
  const root = new THREE.Group();
  root.quaternion.copy(q);
  g.add(root);

  const spool = new THREE.Mesh(
    new THREE.CylinderGeometry(pipeRadius * 1.25, pipeRadius * 1.25, halfLen * 2, 12),
    materials.steelDark,
  );
  spool.rotation.z = Math.PI / 2;
  root.add(spool);

  const chamber = new THREE.Mesh(
    new THREE.CylinderGeometry(pipeRadius * 2.2, pipeRadius * 2.2, 0.34, 16),
    materials.valveBlue,
  );
  chamber.rotation.x = Math.PI / 2;
  if (!isSoftwareGl) chamber.castShadow = true;
  root.add(chamber);

  const flIn = createFlangeMesh(pipeRadius, new THREE.Vector3(-1, 0, 0), materials);
  flIn.position.x = -halfLen;
  root.add(flIn);
  const flOut = createFlangeMesh(pipeRadius, new THREE.Vector3(1, 0, 0), materials);
  flOut.position.x = halfLen;
  root.add(flOut);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 0.36, 10),
    materials.flangeSteel,
  );
  neck.position.y = pipeRadius * 1.4 + 0.18;
  root.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = pipeRadius * 1.4 + 0.56;
  const faceQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), faceYaw);
  headGroup.quaternion.copy(q).invert().multiply(faceQ);
  root.add(headGroup);

  const headCase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.14, 24),
    materials.steelDark,
  );
  headCase.rotation.x = Math.PI / 2;
  headGroup.add(headCase);

  const dialTex = createPDMeterFaceTexture(totalM3, rateM3, maxAniso, false);
  const faceMat = new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.35, metalness: 0.05 });
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.255, 24),
    faceMat,
  );
  face.position.z = 0.072;
  headGroup.add(face);

  const needlePivot = new THREE.Group();
  needlePivot.position.set(0, 0, 0.075);
  const pdNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.21, 0.008),
    new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
  );
  pdNeedle.position.y = 0.08;
  pdNeedle.userData.skipHighlight = true;
  needlePivot.add(pdNeedle);
  const pdCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.012, 12),
    materials.steelDark,
  );
  pdCap.rotation.x = Math.PI / 2;
  pdCap.userData.skipHighlight = true;
  needlePivot.add(pdCap);
  headGroup.add(needlePivot);

  const glassCover = new THREE.Mesh(new THREE.CircleGeometry(0.258, 24), materials.glass);
  glassCover.position.z = 0.079;
  headGroup.add(glassCover);

  graph.registerNozzle({
    id: `${id}_in`,
    ownerId: id,
    label: `${label} Inlet`,
    worldPos: worldPos.clone().addScaledVector(dir, -halfLen),
    direction: dir.clone().negate(),
    radius: pipeRadius,
  });
  graph.registerNozzle({
    id: `${id}_out`,
    ownerId: id,
    label: `${label} Outlet`,
    worldPos: worldPos.clone().addScaledVector(dir, halfLen),
    direction: dir.clone(),
    radius: pipeRadius,
  });

  root.add(
    createHitProxyBox(
      Math.max(0.8, halfLen * 2.0),
      pipeRadius * 1.4 + 1.0,
      0.76,
      0,
      (pipeRadius * 1.4 + 0.8) * 0.45,
      0,
    ),
  );

  tagInteractiveObject(g, id);
  if (id === 'test_pd_meter' || id === 'export_metering_pd') {
    g.userData.pdMeterDynamic = {
      id,
      faceMat,
      needlePivot,
      maxAniso,
      lastTotal: totalM3,
      lastRate: rateM3,
      lastUpdateElapsed: -1,
    };
  }
  return g;
}

export interface SeparatorSpec {
  id: string;
  nameAr: string;
  nameEn: string;
  pressureLabel: string;
  centerPos: THREE.Vector3;
  radius: number;
  shellLength: number;
  normalLevel: number;
  pressureVal: number;
  tempVal: number;
  elevatedHeight?: number;
}

/**
 * Horizontal Separator along Z with 2:1 elliptical heads, Level Gauge Glass (0-60) with top/bottom isolation + drain valves,
 * Displacer/Float Chamber (طوافة) right beside it with top/bottom isolation + drain valves,
 * Pressure Gauge (PI), Temperature Gauge (TI), and Safety Valve (PSV).
 */
export function createHorizontalSeparator(
  spec: SeparatorSpec,
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  tags: EquipmentTag[],
  isSoftwareGl: boolean,
  maxAniso: number,
): THREE.Group {
  const g = new THREE.Group();
  g.name = spec.id;
  const { centerPos, radius: R, shellLength: L } = spec;
  const headLen = R * 0.5;
  const halfTotal = L * 0.5 + headLen;

  const shellMat = materials.vesselSilver.clone();

  const shellGeo = new THREE.CylinderGeometry(R, R, L, 28, 1, true);
  shellGeo.rotateX(Math.PI / 2);
  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.position.copy(centerPos);
  shell.renderOrder = 4;
  if (!isSoftwareGl) shell.castShadow = true;
  shell.receiveShadow = true;
  g.add(shell);

  const headGeo = createEllipticalHeadGeometry(R, 28, 10);
  const headFront = new THREE.Mesh(headGeo, shellMat);
  headFront.rotation.x = Math.PI / 2;
  headFront.position.set(centerPos.x, centerPos.y, centerPos.z + L * 0.5);
  headFront.renderOrder = 4;
  if (!isSoftwareGl) headFront.castShadow = true;
  g.add(headFront);

  const headRear = new THREE.Mesh(headGeo, shellMat);
  headRear.rotation.x = -Math.PI / 2;
  headRear.position.set(centerPos.x, centerPos.y, centerPos.z - L * 0.5);
  headRear.renderOrder = 4;
  if (!isSoftwareGl) headRear.castShadow = true;
  g.add(headRear);

  // Separator 3D internals (visible when transparency mode is enabled)
  const internalsGroup = new THREE.Group();
  internalsGroup.visible = false;

  const inletBaffle = new THREE.Mesh(
    new THREE.BoxGeometry(R * 0.95, 0.07, R * 0.85),
    materials.steelStruct,
  );
  inletBaffle.position.set(centerPos.x, centerPos.y + R * 0.34, centerPos.z + L * 0.36);
  inletBaffle.rotation.x = -0.22;
  inletBaffle.renderOrder = 1;
  internalsGroup.add(inletBaffle);

  const weirPlate = new THREE.Mesh(
    new THREE.BoxGeometry(R * 1.5, R * 0.86, 0.06),
    materials.steelDark,
  );
  weirPlate.position.set(centerPos.x, centerPos.y - R * 0.44, centerPos.z + L * 0.12);
  weirPlate.renderOrder = 1;
  internalsGroup.add(weirPlate);

  const demisterPad = new THREE.Mesh(
    new THREE.BoxGeometry(R * 0.92, 0.16, 0.65),
    materials.flangeSteel,
  );
  demisterPad.position.set(centerPos.x, centerPos.y + R * 0.68, centerPos.z + L * 0.32);
  demisterPad.renderOrder = 1;
  internalsGroup.add(demisterPad);

  const waterH = R * 0.34;
  const waterCenterY = centerPos.y - R * 0.78;
  const waterLayerMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x0369a1,
    emissiveIntensity: 0.28,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  });
  const internalWater = new THREE.Mesh(
    new THREE.BoxGeometry(R * 1.42, waterH, L * 0.82),
    waterLayerMat,
  );
  internalWater.position.set(centerPos.x, waterCenterY, centerPos.z - L * 0.04);
  internalWater.renderOrder = 1;
  internalsGroup.add(internalWater);

  const waterMeniscusMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const waterTopPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(R * 1.42, L * 0.82),
    waterMeniscusMat,
  );
  waterTopPlane.rotation.x = -Math.PI / 2;
  waterTopPlane.position.set(centerPos.x, waterCenterY + waterH * 0.5 + 0.005, centerPos.z - L * 0.04);
  waterTopPlane.renderOrder = 2;
  internalsGroup.add(waterTopPlane);

  const internalOilBaseY = waterCenterY + waterH * 0.5 + 0.01;
  const internalOilMaxH = R * 1.38;
  const initOilRatio = Math.max(0.05, Math.min(0.96, spec.normalLevel / 60));
  const internalOilMat = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    emissive: 0x451a03,
    emissiveIntensity: 0.22,
    roughness: 0.25,
    metalness: 0.06,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  });
  const internalOil = new THREE.Mesh(
    new THREE.BoxGeometry(R * 1.62, internalOilMaxH, L * 0.86),
    internalOilMat,
  );
  internalOil.scale.y = initOilRatio;
  internalOil.position.set(
    centerPos.x,
    internalOilBaseY + (internalOilMaxH * initOilRatio) * 0.5,
    centerPos.z,
  );
  internalOil.renderOrder = 2;
  internalsGroup.add(internalOil);

  const oilSurfaceMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0x92400e,
    emissiveIntensity: 0.35,
    roughness: 0.14,
    metalness: 0.2,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const internalOilSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(R * 1.62, L * 0.86),
    oilSurfaceMat,
  );
  internalOilSurface.rotation.x = -Math.PI / 2;
  internalOilSurface.position.set(
    centerPos.x,
    internalOilBaseY + internalOilMaxH * initOilRatio + 0.006,
    centerPos.z,
  );
  internalOilSurface.renderOrder = 3;
  internalsGroup.add(internalOilSurface);

  // Rising gas bubbles inside separator vapor & oil phases
  const bubbleCount = 44;
  const bubbleGeo = new THREE.SphereGeometry(0.042, 8, 6);
  const bubblesMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.72,
    roughness: 0.15,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const bubblesMesh = new THREE.InstancedMesh(bubbleGeo, bubblesMat, bubbleCount);
  bubblesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bubblesMesh.frustumCulled = false;
  bubblesMesh.renderOrder = 3;

  const bubbleSeeds = Array.from({ length: bubbleCount }, (_, i) => ({
    xOff: Math.sin(i * 17.3 + 0.7) * R * 0.54,
    zOff: Math.cos(i * 29.1 + 0.3) * L * 0.36,
    phase: i / bubbleCount,
    speed: 0.28 + (i % 5) * 0.06,
    scale: 0.68 + (i % 4) * 0.24,
  }));
  const bDummy = new THREE.Object3D();
  const minBubbleY = internalOilBaseY + 0.04;
  const maxBubbleY = centerPos.y + R * 0.86;
  bubbleSeeds.forEach((bs, idx) => {
    bDummy.position.set(
      centerPos.x + bs.xOff,
      minBubbleY + bs.phase * (maxBubbleY - minBubbleY),
      centerPos.z + bs.zOff,
    );
    bDummy.scale.setScalar(bs.scale);
    bDummy.updateMatrix();
    bubblesMesh.setMatrixAt(idx, bDummy.matrix);
  });
  bubblesMesh.instanceMatrix.needsUpdate = true;
  internalsGroup.add(bubblesMesh);
  g.add(internalsGroup);

  const deckY = spec.elevatedHeight ? spec.elevatedHeight : 0.14;
  const saddleH = Math.max(0.4, centerPos.y - R - deckY + 0.18);

  for (const zOff of [-L * 0.3, L * 0.3]) {
    const saddleWeb = new THREE.Mesh(
      new THREE.BoxGeometry(R * 1.55, saddleH + 0.25, 0.32),
      materials.steelStruct,
    );
    saddleWeb.position.set(centerPos.x, deckY + (saddleH + 0.25) * 0.5 - 0.05, centerPos.z + zOff);
    if (!isSoftwareGl) saddleWeb.castShadow = true;
    g.add(saddleWeb);

    if (!spec.elevatedHeight) {
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(R * 1.8, 0.26, 0.65),
        materials.concreteDark,
      );
      pier.position.set(centerPos.x, 0.13, centerPos.z + zOff);
      pier.receiveShadow = true;
      g.add(pier);
    }
  }

  // Elevated 5m tower & staircase for Sep 3 (+ platform extension on +X for Masoneilan 12813 next to Gauge Glass)
  if (spec.elevatedHeight) {
    const towerH = spec.elevatedHeight;
    const platW = R * 2 + 3.2;
    const platD = L + 2.8;

    for (const cx of [-platW * 0.44, platW * 0.44]) {
      for (const cz of [-platD * 0.44, platD * 0.44]) {
        const col = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, towerH, 0.24),
          materials.steelStruct,
        );
        col.position.set(centerPos.x + cx, towerH * 0.5, centerPos.z + cz);
        if (!isSoftwareGl) col.castShadow = true;
        g.add(col);

        const footing = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.24, 0.65),
          materials.concreteDark,
        );
        footing.position.set(centerPos.x + cx, 0.12, centerPos.z + cz);
        g.add(footing);
      }
    }

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(platW, 0.18, platD),
      materials.steelDark,
    );
    deck.position.set(centerPos.x, towerH - 0.09, centerPos.z);
    deck.receiveShadow = true;
    if (!isSoftwareGl) deck.castShadow = true;
    g.add(deck);

    for (const cz of [-platD * 0.44, platD * 0.44]) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(platW * 0.9, 0.14, 0.14),
        materials.steelStruct,
      );
      beam.position.set(centerPos.x, towerH * 0.5, centerPos.z + cz);
      g.add(beam);
    }
    for (const cx of [-platW * 0.44, platW * 0.44]) {
      const beamZ = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.14, platD * 0.9),
        materials.steelStruct,
      );
      beamZ.position.set(centerPos.x + cx, towerH * 0.5, centerPos.z);
      g.add(beamZ);
    }

    const railH = 1.05;
    const addRailSpan = (x1: number, z1: number, x2: number, z2: number) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const midX = (x1 + x2) * 0.5;
      const midZ = (z1 + z2) * 0.5;
      const ang = Math.atan2(z2 - z1, x2 - x1);
      for (const ry of [0.5, railH]) {
        const bar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.025, len, 6),
          materials.safetyYellow,
        );
        bar.rotation.z = Math.PI / 2;
        bar.rotation.y = -ang;
        bar.position.set(midX, towerH + ry, midZ);
        g.add(bar);
      }
      const posts = Math.max(2, Math.ceil(len / 1.8));
      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const p = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.028, railH, 6),
          materials.safetyYellow,
        );
        p.position.set(x1 + (x2 - x1) * t, towerH + railH * 0.5, z1 + (z2 - z1) * t);
        g.add(p);
      }
    };
    const xL = centerPos.x - platW * 0.48;
    const xR = centerPos.x + platW * 0.48;
    const zF = centerPos.z + platD * 0.48;
    const zB = centerPos.z - platD * 0.48;
    // Cantilevered rear (-Z) maintenance balcony for Gauge Glass, Float Chamber & MASONEILAN 12813
    const rearExt = 1.05;
    const zBRear = zB - rearExt;
    const rearBalcony = new THREE.Mesh(
      new THREE.BoxGeometry(platW, 0.18, rearExt + 0.12),
      materials.steelDark,
    );
    rearBalcony.position.set(centerPos.x, towerH - 0.09, zB - rearExt * 0.5 + 0.02);
    rearBalcony.receiveShadow = true;
    if (!isSoftwareGl) rearBalcony.castShadow = true;
    g.add(rearBalcony);
    for (const bx of [-platW * 0.44, platW * 0.44]) {
      const knee = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.14, rearExt + 0.3),
        materials.steelStruct,
      );
      knee.position.set(centerPos.x + bx, towerH - 0.25, zB - rearExt * 0.45);
      g.add(knee);
    }

    addRailSpan(xL, zF, xR, zF);
    addRailSpan(xL, zBRear, xR, zBRear);
    addRailSpan(xR, zBRear, xR, zF);
    // West handrail (-X) with a 1.1m stair arrival opening centered at Z = 2.15 connecting from the elevated walkway
    const stairZ = centerPos.z + 2.15;
    addRailSpan(xL, zBRear, xL, stairZ - 0.55);
    addRailSpan(xL, stairZ + 0.55, xL, zF);
  }

  // End-Head Manway (بوابة الفحص والصيانة) on +Z head (right side when viewed horizontally from the Electrical Building)
  const manwayY = centerPos.y;
  const manwayNeckZ = centerPos.z + halfTotal + 0.04;
  const manwayNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.26, 18),
    shellMat,
  );
  manwayNeck.rotation.x = Math.PI / 2;
  manwayNeck.position.set(centerPos.x, manwayY, manwayNeckZ);
  manwayNeck.renderOrder = 4;
  if (!isSoftwareGl) manwayNeck.castShadow = true;
  g.add(manwayNeck);

  const manwayCover = createFlangeMesh(0.22, new THREE.Vector3(0, 0, 1), materials);
  manwayCover.position.set(centerPos.x, manwayY, manwayNeckZ + 0.14);
  g.add(manwayCover);

  // Davit hinge bracket on the +X side of the end-head manway door
  const manwayHinge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.34, 8),
    materials.steelDark,
  );
  manwayHinge.position.set(centerPos.x + 0.35, manwayY, manwayNeckZ + 0.13);
  g.add(manwayHinge);

  // === LEVEL GAUGE GLASS (0-60) ON OPPOSITE END (-Z REAR HEAD), SWAPPED TO +0.52 ===
  const rearTipZ = centerPos.z - halfTotal;
  const lgGroup = new THREE.Group();
  const lgX = centerPos.x + 0.52;
  const lgZ = rearTipZ - 0.36;
  const lgH = 1.15;
  const lgBridleStartZ = centerPos.z - L * 0.5 - 0.04;
  const lgBridleLen = Math.max(0.28, lgBridleStartZ - lgZ);
  for (const dy of [-lgH * 0.5, lgH * 0.5]) {
    const bridle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, lgBridleLen, 8),
      materials.steelDark,
    );
    bridle.rotation.x = Math.PI / 2;
    bridle.position.set(lgX, centerPos.y + dy, lgZ + lgBridleLen * 0.5);
    lgGroup.add(bridle);

    // Manual Isolation Valve before/after Gauge Glass
    const isoVal = createSmallHandValve(materials, 'red', 'x', 1.1);
    isoVal.position.set(lgX, centerPos.y + dy, rearTipZ - 0.14);
    lgGroup.add(isoVal);
  }
  // Bottom Drain stub + valve on Gauge Glass
  const lgDrainPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6),
    materials.steelDark,
  );
  lgDrainPipe.position.set(lgX, centerPos.y - lgH * 0.5 - 0.12, lgZ);
  lgGroup.add(lgDrainPipe);
  const lgDrainVal = createSmallHandValve(materials, 'blue', 'x', 0.95);
  lgDrainVal.position.set(lgX, centerPos.y - lgH * 0.5 - 0.18, lgZ);
  lgGroup.add(lgDrainVal);

  const scaleTex = createGaugeGlassScaleTexture(maxAniso);
  const scalePlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.17, lgH, 0.032),
    new THREE.MeshStandardMaterial({ map: scaleTex, roughness: 0.45 }),
  );
  scalePlate.position.set(lgX, centerPos.y, lgZ + 0.06);
  lgGroup.add(scalePlate);

  const glassTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, lgH, 10),
    materials.glass,
  );
  glassTube.position.set(lgX, centerPos.y, lgZ - 0.02);
  glassTube.renderOrder = 5;
  lgGroup.add(glassTube);

  const levelRatio = Math.max(0.03, Math.min(0.98, spec.normalLevel / 60));
  const liqMat = new THREE.MeshStandardMaterial({
    color: 0xff1e1e,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 0.95,
    roughness: 0.18,
    metalness: 0.05,
  });
  const liqCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, lgH, 10),
    liqMat,
  );
  liqCol.scale.y = levelRatio;
  liqCol.position.set(lgX, centerPos.y - lgH * 0.5 + (lgH * levelRatio) * 0.5, lgZ - 0.02);
  liqCol.userData.skipHighlight = true;
  lgGroup.add(liqCol);
  lgGroup.add(createHitProxyBox(0.5, lgH + 0.52, 0.56, lgX, centerPos.y - 0.06, lgZ + 0.08));
  g.add(lgGroup);

  // === DISPLACER / FLOAT CHAMBER (طوافة) ON OPPOSITE END (-Z REAR HEAD), SWAPPED TO -0.36 ===
  const floatGroup = new THREE.Group();
  const flX = centerPos.x - 0.36;
  const flZ = rearTipZ - 0.4;
  const flH = 1.05;
  const flBridleStartZ = centerPos.z - L * 0.5 - 0.04;
  const flBridleLen = Math.max(0.32, flBridleStartZ - flZ);
  for (const dy of [-flH * 0.5, flH * 0.5]) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, flBridleLen, 8),
      materials.steelDark,
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(flX, centerPos.y + dy, flZ + flBridleLen * 0.5);
    floatGroup.add(pipe);

    const fIso = createSmallHandValve(materials, 'yellow', 'x', 1.25);
    fIso.position.set(flX, centerPos.y + dy, rearTipZ - 0.16);
    floatGroup.add(fIso);
  }
  const floatChamber = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, flH, 14),
    materials.steelStruct,
  );
  floatChamber.position.set(flX, centerPos.y, flZ);
  if (!isSoftwareGl) floatChamber.castShadow = true;
  floatGroup.add(floatChamber);

  // Live liquid indicator window on rear (-Z) face of Float Chamber facing maintenance platform
  const floatGlassH = flH * 0.84;
  const floatBaseY = centerPos.y - floatGlassH * 0.5;
  const floatWinGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, floatGlassH, 8),
    materials.glass,
  );
  floatWinGlass.position.set(flX, centerPos.y, flZ - 0.115);
  floatWinGlass.renderOrder = 5;
  floatGroup.add(floatWinGlass);

  const floatLiqCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, floatGlassH, 8),
    liqMat.clone(),
  );
  floatLiqCol.scale.y = levelRatio;
  floatLiqCol.position.set(flX, floatBaseY + (floatGlassH * levelRatio) * 0.5, flZ - 0.115);
  floatLiqCol.userData.skipHighlight = true;
  floatGroup.add(floatLiqCol);

  const floatFlangeTop = createFlangeMesh(0.11, new THREE.Vector3(0, 1, 0), materials);
  floatFlangeTop.position.set(flX, centerPos.y + flH * 0.5, flZ);
  floatGroup.add(floatFlangeTop);

  // Torque tube arm extending horizontally (+X) from Float (-0.36) to Level Controller (+0.16)
  const torqueArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.42, 8),
    materials.flangeSteel,
  );
  torqueArm.rotation.z = Math.PI / 2;
  torqueArm.position.set(flX + 0.21, centerPos.y + flH * 0.36, flZ);
  floatGroup.add(torqueArm);

  // Float Bottom Drain + Manual Valve
  const flDrain = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.25, 6),
    materials.steelDark,
  );
  flDrain.position.set(flX, centerPos.y - flH * 0.5 - 0.125, flZ);
  floatGroup.add(flDrain);
  const flDrainVal = createSmallHandValve(materials, 'blue', 'x', 1.05);
  flDrainVal.position.set(flX, centerPos.y - flH * 0.5 - 0.2, flZ);
  floatGroup.add(flDrainVal);
  floatGroup.add(createHitProxyBox(0.5, flH + 0.56, 0.6, flX, centerPos.y - 0.06, flZ + 0.08));
  g.add(floatGroup);

  // === OIL LEVEL CONTROLLER ON REAR (-Z) HEAD AT +0.16 BETWEEN FLOAT (-0.36) & GAUGE GLASS (+0.52) ===
  const lcSpecMap: Record<string, { id: string; model: string }> = {
    sep_test: { id: 'lc_test_2502', model: 'FISHER 2502' },
    sep_1: { id: 'lc_sep1_2503', model: 'FISHER 2503' },
    sep_2: { id: 'lc_sep2_2502', model: 'FISHER 2502' },
    sep_3: { id: 'lc_sep3_12813', model: 'MASONEILAN 12813' },
  };
  const lcMeta = lcSpecMap[spec.id];
  const lcGroup = new THREE.Group();
  if (lcMeta) {
    const lcX = centerPos.x + 0.16;
    const lcY = centerPos.y + flH * 0.36;
    const lcZ = flZ;
    lcGroup.name = lcMeta.id;
    lcGroup.position.set(lcX, lcY, lcZ);
    lcGroup.rotation.y = Math.PI;

    // Local +X maps to world -X under rotation.y = Math.PI, connecting straight into the Float torque arm
    const bracket = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.14, 0.12),
      materials.steelDark,
    );
    bracket.position.set(0.16, 0, 0);
    lcGroup.add(bracket);

    const caseH = 0.42;
    const caseW = 0.34;
    const caseD = 0.2;
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(caseW, caseH, caseD),
      materials.controllerGrey,
    );
    if (!isSoftwareGl) housing.castShadow = true;
    lcGroup.add(housing);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(caseW * 0.92, caseH * 0.9, 0.025),
      materials.flangeSteel,
    );
    door.position.set(0, 0, caseD * 0.5 + 0.01);
    lcGroup.add(door);

    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.04, 10),
      materials.safetyYellow,
    );
    knob.rotation.x = Math.PI / 2;
    knob.position.set(caseW * 0.32, 0, caseD * 0.5 + 0.03);
    lcGroup.add(knob);

    const gSup = createCircularGauge('SUP', 'psi', 0, 30, 20, materials, maxAniso, 0.48, `${lcMeta.id}_sup`);
    gSup.position.set(-0.08, -caseH * 0.5 - 0.12, 0.04);
    lcGroup.add(gSup);
    const gOut = createCircularGauge('OUT', 'psi', 0, 20, 9, materials, maxAniso, 0.48, `${lcMeta.id}_out`);
    gOut.position.set(0.08, -caseH * 0.5 - 0.12, 0.04);
    lcGroup.add(gOut);

    const lcPlateTex = createNameplateTexture(lcMeta.model, 'REAR · 3–15 PSI', '#1e293b', '#f8fafc', maxAniso);
    const lcPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.09),
      new THREE.MeshBasicMaterial({ map: lcPlateTex }),
    );
    lcPlate.position.set(0, caseH * 0.24, caseD * 0.5 + 0.026);
    lcGroup.add(lcPlate);

    // Because lcGroup is rotated Math.PI around Y, local -X (SUP) maps to world +X, and local +X (OUT) maps to world -X
    graph.registerNozzle({
      id: `${lcMeta.id}_air_in`,
      ownerId: lcMeta.id,
      label: `${lcMeta.model} Air Supply (20 psi)`,
      worldPos: new THREE.Vector3(lcX + 0.08, lcY - caseH * 0.5 - 0.1, lcZ),
      direction: new THREE.Vector3(0, -1, 0),
      radius: 0.014,
    });
    graph.registerNozzle({
      id: `${lcMeta.id}_sig_out`,
      ownerId: lcMeta.id,
      label: `${lcMeta.model} Output Signal (3-15 psi)`,
      worldPos: new THREE.Vector3(lcX - 0.08, lcY - caseH * 0.5 - 0.1, lcZ),
      direction: new THREE.Vector3(0, -1, 0),
      radius: 0.014,
    });

    lcGroup.add(createHitProxyBox(0.6, 0.78, 0.5, 0, -0.04, 0.04));
    g.add(lcGroup);
  }

  // Pressure Gauge (PI) & Temperature Gauge (TI) — live rotating needles & clear size
  const pGauge = createCircularGauge(
    'PI',
    'kg/cm²',
    0,
    16,
    spec.pressureVal,
    materials,
    maxAniso,
    1.32,
    `${spec.id}_pi`,
  );
  pGauge.position.set(centerPos.x + 0.36, centerPos.y + R + 0.08, centerPos.z + L * 0.16);
  g.add(pGauge);

  const tGauge = createCircularGauge(
    'TI',
    '°C',
    0,
    100,
    spec.tempVal,
    materials,
    maxAniso,
    1.15,
    `${spec.id}_ti`,
  );
  tGauge.rotation.y = Math.PI / 2;
  tGauge.position.set(centerPos.x + R + 0.04, centerPos.y + 0.28, centerPos.z - 0.55);
  g.add(tGauge);

  const plateTex = createNameplateTexture(
    spec.nameEn,
    spec.pressureLabel,
    '#0f172a',
    '#f8fafc',
    maxAniso,
  );
  const plaqueSide = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.42),
    new THREE.MeshBasicMaterial({ map: plateTex }),
  );
  plaqueSide.rotation.y = Math.PI / 2;
  plaqueSide.position.set(centerPos.x + R + 0.03, centerPos.y + 0.18, centerPos.z - 0.8);
  g.add(plaqueSide);

  const plaqueWest = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.38),
    new THREE.MeshBasicMaterial({ map: plateTex }),
  );
  plaqueWest.rotation.y = -Math.PI / 2;
  plaqueWest.position.set(centerPos.x - R - 0.03, centerPos.y + 0.18, centerPos.z + 0.78);
  g.add(plaqueWest);

  // Tag main separator hull first, then Gauge Glass, Float, and Float-mounted Level Controller
  // Keep internal fluid layers and gas bubbles un-tinted during vessel selection highlight
  tagInteractiveObject(g, spec.id);
  tagInteractiveObject(lgGroup, `${spec.id}_gauge_glass`);
  tagInteractiveObject(floatGroup, `${spec.id}_float`);
  if (lcMeta) {
    tagInteractiveObject(lcGroup, lcMeta.id);
  }
  internalsGroup.traverse((child) => {
    child.userData.skipHighlight = true;
  });

  const addNozzleMesh = (
    nozzleId: string,
    label: string,
    pos: THREE.Vector3,
    dir: THREE.Vector3,
    nr: number,
    neckLen: number,
    requiredConnected = true,
  ) => {
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(nr, nr, neckLen, 12),
      materials.vesselSilver,
    );
    const up = new THREE.Vector3(0, 1, 0);
    neck.position.copy(pos).addScaledVector(dir, neckLen * 0.5);
    neck.quaternion.setFromUnitVectors(up, dir);
    neck.userData.equipmentId = spec.id;
    g.add(neck);

    const flange = createFlangeMesh(nr, dir, materials);
    flange.position.copy(pos).addScaledVector(dir, neckLen);
    tagInteractiveObject(flange, spec.id);
    g.add(flange);

    graph.registerNozzle({
      id: nozzleId,
      ownerId: spec.id,
      label,
      worldPos: pos.clone().addScaledVector(dir, neckLen),
      direction: dir.clone(),
      radius: nr,
      requiredConnected,
    });
  };

  // 1. Oil/Mixture Inlet Nozzle: MANHOLE END (+Z head), slightly ABOVE the Manway door
  const inletOffsetY = Math.max(0.58, R * 0.56);
  const inletHeadDepth = headLen * Math.sqrt(Math.max(0.08, 1 - Math.pow(inletOffsetY / R, 2)));
  addNozzleMesh(
    `${spec.id}_inlet`,
    `${spec.nameEn} Manway-End Oil Inlet`,
    new THREE.Vector3(centerPos.x, centerPos.y + inletOffsetY, centerPos.z + L * 0.5 + inletHeadDepth),
    new THREE.Vector3(0, 0, 1),
    0.11,
    0.30,
  );

  // 2. Oil Outlet Nozzle: BOTTOM of separator at OPPOSITE END (-Z rear, clear behind rear saddle at -L*0.3)
  addNozzleMesh(
    `${spec.id}_oil_out`,
    `${spec.nameEn} Rear Bottom Oil Outlet`,
    new THREE.Vector3(centerPos.x, centerPos.y - R, centerPos.z - L * 0.42),
    new THREE.Vector3(0, -1, 0),
    0.11,
    0.26,
  );

  // 3. Water Drain Nozzle: BOTTOM of separator (-Z side, inside saddles, clear of oil outlet)
  addNozzleMesh(
    `${spec.id}_water_drain`,
    `${spec.nameEn} Bottom Water Drain`,
    new THREE.Vector3(centerPos.x, centerPos.y - R, centerPos.z - L * 0.16),
    new THREE.Vector3(0, -1, 0),
    0.075,
    0.24,
  );

  // 4. Gas Outlet Nozzle: TOP of separator (+Z side, clear of PSV & head)
  addNozzleMesh(
    `${spec.id}_gas_out`,
    `${spec.nameEn} Top Gas Outlet`,
    new THREE.Vector3(centerPos.x, centerPos.y + R, centerPos.z + L * 0.24),
    new THREE.Vector3(0, 1, 0),
    0.11,
    0.28,
  );

  // 5. Safety Valve (PSV) centered on top, discharging to RIGHT side (+X facing manway) alongside Gas
  const psvOffsetX = 0;
  const psvZ = centerPos.z;
  const shellTopAtPsvX = centerPos.y + Math.sqrt(Math.max(0.2, R * R - psvOffsetX * psvOffsetX));
  const psvBase = new THREE.Vector3(centerPos.x + psvOffsetX, centerPos.y + R + 0.16, psvZ);
  const psvNeckH = psvBase.y - (shellTopAtPsvX - 0.05);
  const psvNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, psvNeckH, 12),
    materials.vesselSilver,
  );
  psvNeck.position.set(psvBase.x, shellTopAtPsvX - 0.05 + psvNeckH * 0.5, psvBase.z);
  psvNeck.userData.equipmentId = `${spec.id}_psv`;
  g.add(psvNeck);
  const psv = createSafetyValve(
    `${spec.id}_psv`,
    psvBase,
    new THREE.Vector3(1, 0, 0),
    materials,
    graph,
    isSoftwareGl,
  );
  g.add(psv);

  tags.push({
    id: spec.id,
    nameAr: spec.nameAr,
    nameEn: spec.nameEn,
    category: 'separator',
    focusTarget: centerPos.clone(),
    focusDistance: spec.elevatedHeight ? 11.5 : 8.5,
  });

  g.userData.sepDynamic = {
    liqCol,
    liqMat,
    lgH,
    lgBaseY: centerPos.y - lgH * 0.5,
    floatLiqCol,
    floatH: floatGlassH,
    floatBaseY,
    shellMat,
    internalsGroup,
    internalOil,
    internalOilSurface,
    internalOilBaseY,
    internalOilMaxH,
    bubblesMesh,
    bubblesMat,
    bubbleSeeds,
    vesselCenterX: centerPos.x,
    vesselCenterY: centerPos.y,
    vesselCenterZ: centerPos.z,
    vesselRadius: R,
    psvDynamic: psv.userData.psvDynamic,
  };

  return g;
}

export function createVerticalVessel(
  id: string,
  nameAr: string,
  nameEn: string,
  subtitle: string,
  basePos: THREE.Vector3,
  radius: number,
  shellHeight: number,
  legHeight: number,
  withLadder: boolean,
  materials: StationMaterials,
  graph: PipingGraphBuilder,
  tags: EquipmentTag[],
  isSoftwareGl: boolean,
  maxAniso: number,
): { group: THREE.Group; centerY: number } {
  const g = new THREE.Group();
  g.name = id;

  const headH = radius * 0.5;
  const bottomHeadY = legHeight + headH;
  const centerY = bottomHeadY + shellHeight * 0.5;

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.45, radius * 1.55, 0.18, 20),
    materials.concreteDark,
  );
  pad.position.set(basePos.x, 0.09, basePos.z);
  pad.receiveShadow = true;
  g.add(pad);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, legHeight + headH * 0.7, 10),
      materials.steelStruct,
    );
    leg.position.set(
      basePos.x + Math.cos(a) * radius * 0.85,
      (legHeight + headH * 0.7) * 0.5,
      basePos.z + Math.sin(a) * radius * 0.85,
    );
    if (!isSoftwareGl) leg.castShadow = true;
    g.add(leg);
  }

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, shellHeight, 26, 1, true),
    materials.vesselSilver,
  );
  body.position.set(basePos.x, centerY, basePos.z);
  if (!isSoftwareGl) body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const headGeo = createEllipticalHeadGeometry(radius, 26, 10);
  const topHead = new THREE.Mesh(headGeo, materials.vesselSilver);
  topHead.position.set(basePos.x, bottomHeadY + shellHeight, basePos.z);
  if (!isSoftwareGl) topHead.castShadow = true;
  g.add(topHead);

  const botHead = new THREE.Mesh(headGeo, materials.vesselSilver);
  botHead.rotation.x = Math.PI;
  botHead.position.set(basePos.x, bottomHeadY, basePos.z);
  g.add(botHead);

  if (withLadder) {
    const ladderH = legHeight + shellHeight + headH;
    const lx = basePos.x + radius + 0.18;
    for (const lz of [-0.2, 0.2]) {
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, ladderH, 6),
        materials.safetyYellow,
      );
      rail.position.set(lx, ladderH * 0.5, basePos.z + lz);
      g.add(rail);
    }
    for (let y = 0.4; y < ladderH; y += 0.35) {
      const rung = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.4, 6),
        materials.safetyYellow,
      );
      rung.rotation.x = Math.PI / 2;
      rung.position.set(lx, y, basePos.z);
      g.add(rung);
    }
  }

  const plateTex = createNameplateTexture(nameEn, subtitle, '#0f172a', '#f8fafc', maxAniso);
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.35),
    new THREE.MeshBasicMaterial({ map: plateTex }),
  );
  plate.position.set(basePos.x, centerY + 0.25, basePos.z + radius + 0.03);
  g.add(plate);

  tags.push({
    id,
    nameAr,
    nameEn,
    category: 'vessel',
    focusTarget: new THREE.Vector3(basePos.x, centerY, basePos.z),
    focusDistance: 7.5,
  });

  const addVerticalNozzle = (
    nid: string,
    nLabel: string,
    localOffset: THREE.Vector3,
    dir: THREE.Vector3,
    nr: number,
    neckLen = 0.24,
  ) => {
    const worldStart = new THREE.Vector3(basePos.x, 0, basePos.z).add(localOffset);
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(nr, nr, neckLen, 10),
      materials.vesselSilver,
    );
    neck.position.copy(worldStart).addScaledVector(dir, neckLen * 0.5);
    neck.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    g.add(neck);
    const fl = createFlangeMesh(nr, dir, materials);
    fl.position.copy(worldStart).addScaledVector(dir, neckLen);
    g.add(fl);

    graph.registerNozzle({
      id: nid,
      ownerId: id,
      label: nLabel,
      worldPos: worldStart.clone().addScaledVector(dir, neckLen),
      direction: dir.clone(),
      radius: nr,
    });
  };

  if (id === 'scrubber') {
    addVerticalNozzle(
      'scrubber_gas_in',
      'Scrubber Gas Inlet (-Z)',
      new THREE.Vector3(0, centerY - 0.3, -radius),
      new THREE.Vector3(0, 0, -1),
      0.13,
    );
    addVerticalNozzle(
      'scrubber_gas_pump_out',
      'Scrubber Fuel Gas to Pumps (+Z)',
      new THREE.Vector3(0, bottomHeadY + shellHeight - 0.4, radius),
      new THREE.Vector3(0, 0, 1),
      0.085,
    );
    addVerticalNozzle(
      'scrubber_flare_top',
      'Scrubber Excess Gas to Low Flare',
      new THREE.Vector3(0, bottomHeadY + shellHeight + headH, 0),
      new THREE.Vector3(0, 1, 0),
      0.11,
    );
    addVerticalNozzle(
      'scrubber_drain_bot',
      'Scrubber Bottom Drain',
      new THREE.Vector3(0, legHeight, 0),
      new THREE.Vector3(0, -1, 0),
      0.07,
    );
  } else if (id === 'air_tank') {
    const pGauge = createCircularGauge('AIR', 'bar', 0, 10, 6.2, materials, maxAniso, 1.32, 'air_tank_pi');
    pGauge.position.set(basePos.x + 0.35, centerY - 0.15, basePos.z + radius + 0.08);
    g.add(pGauge);

    // Air Tank Inlet (+Z from Compressors shed in front)
    addVerticalNozzle(
      'air_tank_in',
      'Air Tank Inlet from Compressors',
      new THREE.Vector3(0, centerY - 0.3, radius),
      new THREE.Vector3(0, 0, 1),
      0.06,
    );
    // Air Tank Header Outlet (-Z toward instrument air header behind Electrical Building)
    addVerticalNozzle(
      'air_tank_out',
      'Air Tank Instrument Air Header Outlet',
      new THREE.Vector3(0, centerY + 0.4, -radius),
      new THREE.Vector3(0, 0, -1),
      0.055,
    );
    const drainNozzlePos = new THREE.Vector3(basePos.x, legHeight - 0.24, basePos.z);
    addVerticalNozzle(
      'air_tank_drain',
      'Air Tank Bottom Drain',
      new THREE.Vector3(0, legHeight, 0),
      new THREE.Vector3(0, -1, 0),
      0.04,
      0.24,
    );

    // Tag air_tank BEFORE adding standalone drain valve so air_tank_drain_valve remains independently clickable!
    tagInteractiveObject(g, id);

    const drainValvePos = drainNozzlePos.clone().add(new THREE.Vector3(0.85, -0.06, 0.35));
    const drainValve = createGateValve(
      'air_tank_drain_valve',
      'Air Tank Manual Drain Valve',
      drainValvePos,
      new THREE.Vector3(1, 0, 0),
      0.045,
      materials,
      graph,
      isSoftwareGl,
      'blue',
      false,
    );
    g.add(drainValve);
    graph.addPipe({
      id: 'pipe_air_tank_drain',
      label: 'Air Tank Manual Drain Line',
      fromNozzleId: 'air_tank_drain',
      toNozzleId: 'air_tank_drain_valve_in',
      radius: 0.04,
      fluidType: 'water',
      waypoints: [
        new THREE.Vector3(drainNozzlePos.x, drainValvePos.y, drainNozzlePos.z),
        new THREE.Vector3(drainNozzlePos.x, drainValvePos.y, drainValvePos.z),
      ],
    });
    return { group: g, centerY };
  }

  tagInteractiveObject(g, id);
  return { group: g, centerY };
}
