import * as THREE from 'three';
import { getPipeFlowRate } from '../simulation/stationSimulation';
import { updatePDMeterFaceReadout } from './materials';
import { FluidType, PipePathRecord, SeparatorId, SimulationState } from './types';

export interface PumpPistonRef {
  id: 'a' | 'b' | 'c';
  pistonRod: THREE.Mesh;
  baseX: number;
}

export interface LiveGaugeRef {
  key: string;
  needlePivot: THREE.Group;
  minVal: number;
  maxVal: number;
}

export interface LivePdMeterRef {
  id: 'test_pd_meter' | 'export_metering_pd';
  faceMat: THREE.MeshStandardMaterial;
  needlePivot: THREE.Group;
  maxAniso: number;
  lastTotal: number;
  lastRate: number;
  lastUpdateElapsed: number;
}

export interface BubbleSeed {
  xOff: number;
  zOff: number;
  phase: number;
  speed: number;
  scale: number;
}

export interface DynamicStationHandles {
  separators: Record<
    SeparatorId,
    {
      liqCol: THREE.Mesh;
      liqMat: THREE.MeshStandardMaterial;
      lgH: number;
      lgBaseY: number;
      floatLiqCol?: THREE.Mesh;
      floatH?: number;
      floatBaseY?: number;
      shellMat: THREE.MeshStandardMaterial;
      internalsGroup: THREE.Group;
      internalOil: THREE.Mesh;
      internalOilSurface: THREE.Mesh;
      internalOilBaseY: number;
      internalOilMaxH: number;
      bubblesMesh: THREE.InstancedMesh;
      bubblesMat: THREE.MeshStandardMaterial;
      bubbleSeeds: BubbleSeed[];
      vesselCenterX: number;
      vesselCenterY: number;
      vesselCenterZ: number;
      vesselRadius: number;
      psvDynamic?: {
        cap: THREE.Mesh;
        lever: THREE.Mesh;
        baseCapY: number;
        baseLeverY: number;
      };
    }
  >;
  controlValves: Record<
    string,
    {
      stem: THREE.Mesh;
      pointer: THREE.Mesh;
      stemBaseY: number;
      yokeH: number;
      actionType: 'ATO' | 'ATC';
    }
  >;
  gateValves: Record<
    string,
    {
      wheelGroup: THREE.Group;
      stem: THREE.Mesh;
      wheelBaseY: number;
      stemBaseY: number;
    }
  >;
  gauges: LiveGaugeRef[];
  pdMeters: LivePdMeterRef[];
  pumps: PumpPistonRef[];
  sumpLiquid?: THREE.Mesh;
  sumpBaseY: number;
  texsteamBody?: THREE.Mesh;
  dieselGroup?: THREE.Group;
  genExhaustOrigins?: Partial<Record<'a' | 'b', { x: number; y: number; z: number }>>;
  pipePaths: PipePathRecord[];
}

interface FlowParticle {
  pathIdx: number;
  dist: number;
  color: THREE.Color;
  baseScale: number;
}

const FLUID_COLORS: Record<FluidType, number> = {
  oil: 0x4ade80,              // Bright green crude flow marker on green oil pipes
  gas: 0xfacc15,              // Warm gold gas flow marker
  water: 0x38bdf8,            // Clear sky-blue produced water flow marker
  air: 0xe2e8f0,              // Silver-grey instrument air pulse
  flare: 0xfb7185,            // Flare orange-coral
  chemical: 0xa78bfa,
  pneumatic_signal: 0xfde047, // 3-15 psi copper signal pulse
};

const _dummy = new THREE.Object3D();
const _pos = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _blackColor = new THREE.Color(0x0a0a0a);

export class StationFlowVisualizer {
  private instMesh: THREE.InstancedMesh;
  private particles: FlowParticle[] = [];
  private pipeRates: number[] = [];
  private pumpPhases = { a: 0, b: 1.5, c: 3.1 };
  private dieselPuffs: THREE.Points | null = null;
  private dieselPuffPos: Float32Array | null = null;
  private dieselExhaustOrigin = { x: -48.5, y: 2.4, z: 13.95 };
  private genSmokeSystems: {
    id: 'a' | 'b';
    points: THREE.Points;
    origin: { x: number; y: number; z: number };
  }[] = [];
  private lastCarrySignature = '';

  // Fault visual pools (Carry Over black oil slugs in gas/flare pipes & Gas Blow-by bubbles in oil pipe)
  private carryOverMesh: THREE.InstancedMesh | null = null;
  private carryOverPaths: {
    pathIdx: number;
    dist: number;
    owner: 'sep_test' | 'sep_1' | 'sep_2' | 'high_any' | 'sep_3';
  }[] = [];
  private blowByMesh: THREE.InstancedMesh | null = null;
  private blowByPaths: { pathIdx: number; dist: number }[] = [];

  constructor(
    parent: THREE.Group,
    private handles: DynamicStationHandles,
    isSoftwareGl: boolean,
  ) {
    const paths = handles.pipePaths;
    this.pipeRates = new Array(paths.length).fill(1);

    paths.forEach((p, pathIdx) => {
      if (p.totalLength < 0.25) return;
      const isTubing = p.fluidType === 'pneumatic_signal' || p.fluidType === 'air';
      const spacing = isTubing ? 3.2 : 2.35;
      const count = Math.max(1, Math.min(7, Math.floor(p.totalLength / spacing)));
      const col = new THREE.Color(FLUID_COLORS[p.fluidType]);
      const baseScale = isTubing ? 0.036 : p.fluidType === 'flare' ? 0.13 : 0.105;

      for (let i = 0; i < count; i++) {
        this.particles.push({
          pathIdx,
          dist: (i / count) * p.totalLength,
          color: col,
          baseScale,
        });
      }

      let carryOwner: 'sep_test' | 'sep_1' | 'sep_2' | 'high_any' | 'sep_3' | null = null;
      if (p.id === 'pipe_sep_test_gas_to_train' || p.id === 'pipe_sep_test_gas_train_to_hdr') {
        carryOwner = 'sep_test';
      } else if (p.id === 'pipe_sep_1_gas_to_train' || p.id === 'pipe_sep_1_gas_train_to_hdr') {
        carryOwner = 'sep_1';
      } else if (p.id === 'pipe_sep_2_gas_to_train' || p.id === 'pipe_sep_2_gas_train_to_hdr') {
        carryOwner = 'sep_2';
      } else if (
        p.id === 'pipe_gas_hdr_to_scrubber' ||
        p.id === 'pipe_gas_hdr_to_high_flare' ||
        p.id === 'pipe_high_flare_hdr_to_stack'
      ) {
        carryOwner = 'high_any';
      } else if (p.id === 'pipe_sep3_gas_to_low_flare' || p.id === 'pipe_low_flare_hdr_to_stack') {
        carryOwner = 'sep_3';
      }

      if (carryOwner) {
        for (let i = 0; i < 6; i++) {
          this.carryOverPaths.push({
            pathIdx,
            dist: (i / 6) * p.totalLength,
            owner: carryOwner,
          });
        }
      }
      if (
        p.id === 'pipe_sep1_oil_to_train' ||
        p.id === 'pipe_sep1_train_to_sep2'
      ) {
        for (let i = 0; i < 6; i++) {
          this.blowByPaths.push({ pathIdx, dist: (i / 6) * p.totalLength });
        }
      }
    });

    const geo = new THREE.CylinderGeometry(0.45, 0.72, 2.2, isSoftwareGl ? 6 : 8);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
    });

    const totalCount = Math.max(1, this.particles.length);
    this.instMesh = new THREE.InstancedMesh(geo, mat, totalCount);
    this.instMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instMesh.frustumCulled = false;

    this.particles.forEach((pt, idx) => {
      this.instMesh.setColorAt(idx, pt.color);
    });
    if (this.instMesh.instanceColor) {
      this.instMesh.instanceColor.needsUpdate = true;
    }
    parent.add(this.instMesh);

    if (this.carryOverPaths.length > 0) {
      const slugGeo = new THREE.SphereGeometry(0.21, 8, 8);
      const slugMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
      this.carryOverMesh = new THREE.InstancedMesh(slugGeo, slugMat, this.carryOverPaths.length);
      this.carryOverMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.carryOverMesh.visible = false;
      parent.add(this.carryOverMesh);
    }

    if (this.blowByPaths.length > 0) {
      const bubGeo = new THREE.SphereGeometry(0.18, 8, 8);
      const bubMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.9,
      });
      this.blowByMesh = new THREE.InstancedMesh(bubGeo, bubMat, this.blowByPaths.length);
      this.blowByMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.blowByMesh.visible = false;
      parent.add(this.blowByMesh);
    }

    if (handles.dieselGroup) {
      const origin = handles.dieselGroup.userData?.dieselExhaustPos as
        | { x: number; y: number; z: number }
        | undefined;
      if (origin) {
        this.dieselExhaustOrigin = origin;
      }
      const puffCount = 18;
      this.dieselPuffPos = new Float32Array(puffCount * 3);
      for (let i = 0; i < puffCount; i++) {
        this.dieselPuffPos[i * 3] = this.dieselExhaustOrigin.x + (Math.random() - 0.5) * 0.25;
        this.dieselPuffPos[i * 3 + 1] = this.dieselExhaustOrigin.y + Math.random() * 2.4;
        this.dieselPuffPos[i * 3 + 2] = this.dieselExhaustOrigin.z + (Math.random() - 0.5) * 0.25;
      }
      const puffGeo = new THREE.BufferGeometry();
      puffGeo.setAttribute('position', new THREE.BufferAttribute(this.dieselPuffPos, 3));
      const puffMat = new THREE.PointsMaterial({
        color: 0x57534e,
        size: 0.28,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      this.dieselPuffs = new THREE.Points(puffGeo, puffMat);
      this.dieselPuffs.visible = false;
      parent.add(this.dieselPuffs);
    }

    if (handles.genExhaustOrigins) {
      (['a', 'b'] as const).forEach((genId) => {
        const origin = handles.genExhaustOrigins?.[genId];
        if (!origin) return;
        const puffCount = 22;
        const posArr = new Float32Array(puffCount * 3);
        for (let i = 0; i < puffCount; i++) {
          posArr[i * 3] = origin.x + (Math.random() - 0.5) * 0.22;
          posArr[i * 3 + 1] = origin.y + Math.random() * 2.8;
          posArr[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.22;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        const mat = new THREE.PointsMaterial({
          color: 0x6b7280,
          size: 0.34,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
        });
        const points = new THREE.Points(geo, mat);
        points.visible = false;
        parent.add(points);
        this.genSmokeSystems.push({ id: genId, points, origin });
      });
    }
  }

  private samplePath(
    path: PipePathRecord,
    dist: number,
    outPos: THREE.Vector3,
    outDir: THREE.Vector3,
  ): void {
    let rem = dist % path.totalLength;
    if (rem < 0) rem += path.totalLength;

    for (let i = 0; i < path.segmentLengths.length; i++) {
      const len = path.segmentLengths[i];
      if (rem <= len || i === path.segmentLengths.length - 1) {
        const a = path.points[i];
        const b = path.points[i + 1];
        const t = len > 0.0001 ? rem / len : 0;
        outPos.lerpVectors(a, b, t);
        outDir.subVectors(b, a);
        if (outDir.lengthSq() > 0.00001) {
          outDir.normalize();
        } else {
          outDir.set(1, 0, 0);
        }
        return;
      }
      rem -= len;
    }
  }

  public update(
    sim: SimulationState,
    elapsed: number,
    delta: number,
    skipCanvasUpdates = false,
  ): void {
    const dt = sim.running ? delta * sim.speed : 0;

    const paths = this.handles.pipePaths;
    for (let i = 0; i < paths.length; i++) {
      this.pipeRates[i] = getPipeFlowRate(paths[i].id, paths[i].fluidType, sim);
    }

    for (let idx = 0; idx < this.particles.length; idx++) {
      const p = this.particles[idx];
      const rate = this.pipeRates[p.pathIdx];
      const path = paths[p.pathIdx];

      if (rate <= 0.02) {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.set(0.0001, 0.0001, 0.0001);
        _dummy.updateMatrix();
        this.instMesh.setMatrixAt(idx, _dummy.matrix);
        continue;
      }

      if (dt > 0) {
        const speedMul =
          path.fluidType === 'gas' || path.fluidType === 'flare'
            ? 3.8
            : path.fluidType === 'air' || path.fluidType === 'pneumatic_signal'
              ? 3.2
              : 2.2;
        p.dist = (p.dist + dt * rate * speedMul) % path.totalLength;
      }

      this.samplePath(path, p.dist, _pos, _dir);
      _dummy.position.copy(_pos);
      _dummy.quaternion.setFromUnitVectors(_up, _dir);
      const s = p.baseScale * (0.9 + 0.25 * Math.min(1.5, rate));
      _dummy.scale.set(s * 1.45, s * 2.1, s * 1.45);
      _dummy.updateMatrix();
      this.instMesh.setMatrixAt(idx, _dummy.matrix);
    }
    this.instMesh.instanceMatrix.needsUpdate = true;

    const tCarry = sim.separators.sep_test.carryOverActive;
    const s1Carry = sim.separators.sep_1.carryOverActive;
    const s2Carry = sim.separators.sep_2.carryOverActive;
    const s3Carry = sim.separators.sep_3.carryOverActive;
    const anyHighCarry = tCarry || s1Carry || s2Carry;
    const carrySig = `${tCarry ? 1 : 0}${s1Carry ? 1 : 0}${s2Carry ? 1 : 0}${s3Carry ? 1 : 0}`;
    if (carrySig !== this.lastCarrySignature) {
      this.lastCarrySignature = carrySig;
      for (let idx = 0; idx < this.particles.length; idx++) {
        const pt = this.particles[idx];
        const pid = paths[pt.pathIdx].id;
        const isBlack =
          (tCarry && pid.startsWith('pipe_sep_test_gas')) ||
          (tCarry && pid.startsWith('sep_test_gas_train_p')) ||
          (s1Carry && pid.startsWith('pipe_sep_1_gas')) ||
          (s1Carry && pid.startsWith('sep_1_gas_train_p')) ||
          (s2Carry && pid.startsWith('pipe_sep_2_gas')) ||
          (s2Carry && pid.startsWith('sep_2_gas_train_p')) ||
          (anyHighCarry &&
            (pid === 'pipe_gas_hdr_to_scrubber' ||
              pid === 'pipe_gas_hdr_to_high_flare' ||
              pid === 'pipe_high_flare_hdr_to_stack')) ||
          (s3Carry && (pid === 'pipe_sep3_gas_to_low_flare' || pid === 'pipe_low_flare_hdr_to_stack'));
        this.instMesh.setColorAt(idx, isBlack ? _blackColor : pt.color);
      }
      if (this.instMesh.instanceColor) {
        this.instMesh.instanceColor.needsUpdate = true;
      }
    }

    // Physical Carry Over black droplets in separator gas line -> Scrubber & High/Low Flare
    if (this.carryOverMesh) {
      const showCarryOver = anyHighCarry || s3Carry;
      this.carryOverMesh.visible = showCarryOver;
      if (showCarryOver) {
        for (let i = 0; i < this.carryOverPaths.length; i++) {
          const item = this.carryOverPaths[i];
          const activeOwner =
            (item.owner === 'sep_test' && tCarry) ||
            (item.owner === 'sep_1' && s1Carry) ||
            (item.owner === 'sep_2' && s2Carry) ||
            (item.owner === 'high_any' && anyHighCarry) ||
            (item.owner === 'sep_3' && s3Carry);
          if (!activeOwner) {
            _dummy.position.set(0, -50, 0);
            _dummy.scale.set(0.0001, 0.0001, 0.0001);
            _dummy.updateMatrix();
            this.carryOverMesh.setMatrixAt(i, _dummy.matrix);
            continue;
          }
          const path = paths[item.pathIdx];
          if (dt > 0) item.dist = (item.dist + dt * 4.2) % path.totalLength;
          this.samplePath(path, item.dist, _pos, _dir);
          _dummy.position.copy(_pos);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1, 1.35, 1);
          _dummy.updateMatrix();
          this.carryOverMesh.setMatrixAt(i, _dummy.matrix);
        }
        this.carryOverMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Physical Gas Blow-by bubbles in S1 oil outlet -> S2
    if (this.blowByMesh) {
      const showBlowBy = sim.separators.sep_1.blowByActive;
      this.blowByMesh.visible = showBlowBy;
      if (showBlowBy) {
        for (let i = 0; i < this.blowByPaths.length; i++) {
          const item = this.blowByPaths[i];
          const path = paths[item.pathIdx];
          if (dt > 0) item.dist = (item.dist + dt * 4.8) % path.totalLength;
          this.samplePath(path, item.dist, _pos, _dir);
          _dummy.position.copy(_pos);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1.1, 1.1, 1.1);
          _dummy.updateMatrix();
          this.blowByMesh.setMatrixAt(i, _dummy.matrix);
        }
        this.blowByMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Update Separator Gauge Glass Levels (0-60) & PSV lift (NO alarm coloring!)
    (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).forEach((sepId) => {
      const dyn = this.handles.separators[sepId];
      const st = sim.separators[sepId];
      if (!dyn || !st) return;

      const ratio = Math.max(0.03, Math.min(0.98, st.level / 60));
      dyn.liqCol.scale.y = ratio;
      dyn.liqCol.position.y = dyn.lgBaseY + (dyn.lgH * ratio) * 0.5;
      dyn.liqMat.color.setHex(0xff1e1e);
      dyn.liqMat.emissive.setHex(0xef4444);
      dyn.liqMat.emissiveIntensity = 0.95;

      if (dyn.floatLiqCol && dyn.floatH !== undefined && dyn.floatBaseY !== undefined) {
        const fRatio = Math.max(0.015, Math.min(0.98, st.floatLevel / 60));
        dyn.floatLiqCol.scale.y = fRatio;
        dyn.floatLiqCol.position.y = dyn.floatBaseY + (dyn.floatH * fRatio) * 0.5;
        dyn.floatLiqCol.visible = st.floatLevel > 0.3;
      }

      if (dyn.internalOil) {
        const oilRatio = Math.max(0.05, Math.min(0.96, st.level / 60));
        const oilH = dyn.internalOilMaxH * oilRatio;
        dyn.internalOil.scale.y = oilRatio;
        dyn.internalOil.position.y = dyn.internalOilBaseY + oilH * 0.5;
        if (dyn.internalOilSurface) {
          dyn.internalOilSurface.position.y = dyn.internalOilBaseY + oilH + 0.006;
        }
      }

      if (dyn.internalsGroup?.visible && dyn.bubblesMesh && dyn.bubbleSeeds.length > 0) {
        const minY = dyn.internalOilBaseY + 0.04;
        const maxY = dyn.vesselCenterY + dyn.vesselRadius * 0.86;
        const spanY = Math.max(0.4, maxY - minY);
        const speedMul = st.carryOverActive ? 1.65 : 1.0;

        dyn.bubblesMat.color.setHex(st.carryOverActive ? 0x57534e : 0xfef08a);
        dyn.bubblesMat.emissive.setHex(st.carryOverActive ? 0x1c1917 : 0xfacc15);

        for (let i = 0; i < dyn.bubbleSeeds.length; i++) {
          const bs = dyn.bubbleSeeds[i];
          const prog = (bs.phase + elapsed * bs.speed * speedMul) % 1;
          const by = minY + prog * spanY;
          const wobbleX = Math.sin(elapsed * 2.4 + i * 1.3) * 0.045;
          const wobbleZ = Math.cos(elapsed * 2.0 + i * 0.9) * 0.045;
          _dummy.position.set(
            dyn.vesselCenterX + bs.xOff + wobbleX,
            by,
            dyn.vesselCenterZ + bs.zOff + wobbleZ,
          );
          _dummy.rotation.set(0, 0, 0);
          const s = bs.scale * (0.75 + prog * 0.45);
          _dummy.scale.set(s, s, s);
          _dummy.updateMatrix();
          dyn.bubblesMesh.setMatrixAt(i, _dummy.matrix);
        }
        dyn.bubblesMesh.instanceMatrix.needsUpdate = true;
      }

      if (dyn.psvDynamic) {
        const lift = st.psvOpen ? 0.08 + Math.abs(Math.sin(elapsed * 22)) * 0.04 : 0;
        dyn.psvDynamic.cap.position.y = dyn.psvDynamic.baseCapY + lift;
        dyn.psvDynamic.lever.position.y = dyn.psvDynamic.baseLeverY + lift;
        dyn.psvDynamic.lever.rotation.z = st.psvOpen ? 0.15 : -0.3;
      }
    });

    // Animate Manual Gate Valve handwheels & stems from continuous 0..1 openings
    for (const [gvId, gvRef] of Object.entries(this.handles.gateValves)) {
      const opening = sim.manualValves[gvId] ?? 1;
      gvRef.wheelGroup.rotation.y = opening * Math.PI * 3;
      gvRef.wheelGroup.position.y = gvRef.wheelBaseY + opening * 0.06;
      gvRef.stem.position.y = gvRef.stemBaseY + opening * 0.06;
    }

    // Update Control Valve Stems & Positioner travel pointers
    const cvOpenings: Record<string, number> = {
      test_oil_train_cv: sim.separators.sep_test.oilCvOpening,
      sep1_oil_train_cv: sim.separators.sep_1.oilCvOpening,
      sep2_oil_train_cv: sim.separators.sep_2.oilCvOpening,
      sep_test_gas_train_cv: sim.separators.sep_test.gasCvOpening,
      sep_1_gas_train_cv: sim.separators.sep_1.gasCvOpening,
      sep_2_gas_train_cv: sim.separators.sep_2.gasCvOpening,
      pumps_gas_cv: sim.pumpsGasCvOpening,
    };

    for (const [cvId, cvRef] of Object.entries(this.handles.controlValves)) {
      const opening = cvOpenings[cvId] ?? 0.5;
      const travel = (opening - 0.5) * 0.16;
      cvRef.stem.position.y = cvRef.stemBaseY + travel;
      cvRef.pointer.position.y = cvRef.stemBaseY + travel;
    }

    // Reciprocating Pumps A/B/C piston rods — speed & activity strictly driven by gas flow
    const pgBlk = Math.min(
      sim.manualValves.pumps_gas_train_bv1 ?? (sim.valveTrains.pumps_gas.upBlockOpen ? 1 : 0),
      sim.manualValves.pumps_gas_train_bv2 ?? (sim.valveTrains.pumps_gas.downBlockOpen ? 1 : 0),
    );
    const pgByp =
      sim.manualValves.pumps_gas_train_bypass ?? (sim.valveTrains.pumps_gas.bypassOpen ? 1 : 0);
    const totalGasSrc =
      sim.separators.sep_test.gasOutFlow * 0.28 +
      sim.separators.sep_1.gasOutFlow * 0.45 +
      sim.separators.sep_2.gasOutFlow * 0.35;
    const gasAvail = Math.min(1, totalGasSrc / 0.25);
    const rawGasDrive = sim.pumpsGasCvOpening * pgBlk + pgByp * 0.9;
    const effectiveGasDrive = rawGasDrive * gasAvail;

    for (const p of this.handles.pumps) {
      const suctionOpen = (sim.manualValves[`pump_${p.id}_suction_valve`] ?? 1) > 0.04;
      const active = effectiveGasDrive > 0.03 && suctionOpen;
      if (active && dt > 0) {
        this.pumpPhases[p.id] += dt * (1.8 + Math.min(1.6, effectiveGasDrive) * 11.5);
      }
      const stroke = active ? Math.sin(this.pumpPhases[p.id]) * 0.14 : 0;
      p.pistonRod.position.x = p.baseX + stroke;
    }

    // Sump Pit (المُعدة) level & sump pump pulse
    if (this.handles.sumpLiquid) {
      this.handles.sumpLiquid.position.y =
        this.handles.sumpBaseY - 0.12 + sim.sumpLevel * 0.24;
    }
    if (this.handles.texsteamBody && sim.sumpPumpRunning) {
      this.handles.texsteamBody.position.y = 0.6 + Math.abs(Math.sin(elapsed * 8)) * 0.04;
    } else if (this.handles.texsteamBody) {
      this.handles.texsteamBody.position.y = 0.6;
    }

    // Live Pressure/Temperature/Controller Gauges (rotating 3D needles)
    const airSupplyBarPsi = sim.instrumentAirOk && sim.airHeaderValveOpen ? Math.min(22, sim.airTankBar * 3.4) : 0;
    const gaugeValues: Record<string, number> = {
      sep_test_pi: sim.separators.sep_test.pressure,
      sep_1_pi: sim.separators.sep_1.pressure,
      sep_2_pi: sim.separators.sep_2.pressure,
      sep_3_pi: sim.separators.sep_3.pressure,
      sep_test_ti: sim.separators.sep_test.temp,
      sep_1_ti: sim.separators.sep_1.temp,
      sep_2_ti: sim.separators.sep_2.temp,
      sep_3_ti: sim.separators.sep_3.temp,
      air_tank_pi: sim.airTankBar,
      lc_test_2503_sup: airSupplyBarPsi,
      lc_test_2503_out: sim.separators.sep_test.levelSignalPsi,
      lc_sep1_2502_sup: airSupplyBarPsi,
      lc_sep1_2502_out: sim.separators.sep_1.levelSignalPsi,
      lc_sep2_2503_sup: airSupplyBarPsi,
      lc_sep2_2503_out: sim.separators.sep_2.levelSignalPsi,
      lc_sep3_12813_sup: airSupplyBarPsi,
      lc_sep3_12813_out: sim.pumpsGasSignalPsi,
      pc_test_4150k_sup: airSupplyBarPsi,
      pc_test_4150k_out: sim.separators.sep_test.gasSignalPsi,
      pc_sep1_4150k_sup: airSupplyBarPsi,
      pc_sep1_4150k_out: sim.separators.sep_1.gasSignalPsi,
      pc_sep2_4150k_sup: airSupplyBarPsi,
      pc_sep2_4150k_out: sim.separators.sep_2.gasSignalPsi,
    };
    for (const gRef of this.handles.gauges) {
      const val = gaugeValues[gRef.key];
      if (val === undefined) continue;
      const ratio = Math.max(0, Math.min(1, (val - gRef.minVal) / Math.max(0.0001, gRef.maxVal - gRef.minVal)));
      // Canvas startAngle = 0.75*PI (bottom-left), sweep = 1.5*PI clockwise -> 3D Z rotation (CCW positive)
      gRef.needlePivot.rotation.z = -(0.75 * Math.PI + ratio * 1.5 * Math.PI);
    }

    // Live PD Meters (rotating sweep needle + live digital total/rate readout)
    for (const pdRef of this.handles.pdMeters) {
      const total = pdRef.id === 'test_pd_meter' ? sim.testPdTotalM3 : sim.exportTotalM3;
      const rate = pdRef.id === 'test_pd_meter' ? sim.testPdRateM3h : sim.exportRateM3h;
      const sweepRatio = ((total % 100) / 100);
      pdRef.needlePivot.rotation.z = -sweepRatio * Math.PI * 2;
      if (
        !skipCanvasUpdates &&
        elapsed - pdRef.lastUpdateElapsed >= 1.25 &&
        (Math.abs(total - pdRef.lastTotal) >= 0.05 || Math.abs(rate - pdRef.lastRate) >= 0.1)
      ) {
        pdRef.lastTotal = total;
        pdRef.lastRate = rate;
        pdRef.lastUpdateElapsed = elapsed;
        const tex = pdRef.faceMat.map;
        const ctx = tex?.userData?.ctx as CanvasRenderingContext2D | undefined;
        if (tex && ctx) {
          updatePDMeterFaceReadout(ctx, total, rate);
          tex.needsUpdate = true;
        }
      }
    }

    // Diesel compressor exhaust puffs when running
    if (this.dieselPuffs && this.dieselPuffPos) {
      this.dieselPuffs.visible = sim.dieselRunning;
      if (sim.dieselRunning && dt > 0) {
        const attr = this.dieselPuffs.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i++) {
          let y = attr.getY(i) + dt * 1.4;
          if (y > this.dieselExhaustOrigin.y + 2.5) {
            y = this.dieselExhaustOrigin.y;
            attr.setX(i, this.dieselExhaustOrigin.x + (Math.random() - 0.5) * 0.25);
            attr.setZ(i, this.dieselExhaustOrigin.z + (Math.random() - 0.5) * 0.25);
          }
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
      }
    }

    // Running electrical generator exhaust smoke (gen_a / gen_b)
    for (const genSmoke of this.genSmokeSystems) {
      const running = sim.generatorsRunning[genSmoke.id];
      genSmoke.points.visible = running;
      if (running && dt > 0) {
        const attr = genSmoke.points.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i++) {
          let y = attr.getY(i) + dt * 1.55;
          const hNorm = (y - genSmoke.origin.y) / 2.9;
          if (y > genSmoke.origin.y + 2.9) {
            y = genSmoke.origin.y;
            attr.setX(i, genSmoke.origin.x + (Math.random() - 0.5) * 0.22);
            attr.setZ(i, genSmoke.origin.z + (Math.random() - 0.5) * 0.22);
          } else {
            attr.setX(i, attr.getX(i) + dt * (0.14 + hNorm * 0.12));
          }
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
      }
    }
  }
}
