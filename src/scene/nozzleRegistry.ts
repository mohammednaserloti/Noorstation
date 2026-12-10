import * as THREE from 'three';
import { StationMaterials } from './materials';
import {
  FluidType,
  LooseEndInfo,
  NozzlePort,
  PipePathRecord,
  PipeSegment,
  VerificationResult,
} from './types';

interface BuiltPipeRecord {
  segment: PipeSegment;
  startPoint: THREE.Vector3;
  endPoint: THREE.Vector3;
}

export class PipingGraphBuilder {
  private nozzles = new Map<string, NozzlePort>();
  private segments: PipeSegment[] = [];
  private builtRecords: BuiltPipeRecord[] = [];
  private pipePaths: PipePathRecord[] = [];
  private pipeMaterialMap: Record<FluidType, THREE.MeshStandardMaterial>;
  private sleeperPositions: THREE.Vector3[] = [];
  private riserSupportTargets: { pos: THREE.Vector3; height: number }[] = [];

  constructor(private materials: StationMaterials) {
    this.pipeMaterialMap = {
      oil: materials.pipeOil,
      gas: materials.pipeGas,
      water: materials.pipeWater,
      air: materials.pipeAir,
      flare: materials.pipeFlare,
      chemical: materials.pipeChemical,
      pneumatic_signal: materials.copperTube,
    };
  }

  registerNozzle(port: NozzlePort): NozzlePort {
    if (this.nozzles.has(port.id)) {
      throw new Error(`Duplicate nozzle ID registered: ${port.id}`);
    }
    this.nozzles.set(port.id, {
      ...port,
      worldPos: port.worldPos.clone(),
      direction: port.direction.clone().normalize(),
      requiredConnected: port.requiredConnected ?? true,
    });
    return port;
  }

  getNozzle(id: string): NozzlePort | undefined {
    return this.nozzles.get(id);
  }

  addPipe(segment: PipeSegment): void {
    this.segments.push({
      ...segment,
      waypoints: segment.waypoints?.map((p) => p.clone()),
    });
  }

  /**
   * Generates orthogonal 90-degree path points starting strictly at fromPos and ending strictly at toPos.
   */
  private computeOrthogonalPoints(
    from: NozzlePort,
    to: NozzlePort,
    waypoints?: THREE.Vector3[],
  ): THREE.Vector3[] {
    const raw: THREE.Vector3[] = [from.worldPos.clone()];
    if (waypoints && waypoints.length > 0) {
      for (const wp of waypoints) {
        raw.push(wp.clone());
      }
    } else {
      // Automatic 90-degree orthogonal routing if no explicit waypoints given
      const a = from.worldPos;
      const b = to.worldPos;
      if (Math.abs(a.y - b.y) > 0.01) {
        raw.push(new THREE.Vector3(a.x, b.y, a.z));
      }
      if (Math.abs(a.x - b.x) > 0.01 && Math.abs(a.z - b.z) > 0.01) {
        raw.push(new THREE.Vector3(b.x, b.y, a.z));
      }
    }
    raw.push(to.worldPos.clone());

    // Deduplicate near-identical consecutive points
    const cleaned: THREE.Vector3[] = [];
    for (const pt of raw) {
      if (cleaned.length === 0 || cleaned[cleaned.length - 1].distanceTo(pt) > 0.005) {
        cleaned.push(pt);
      }
    }

    // Ensure every consecutive segment is strictly axis-aligned (insert orthogonal bridge if diagonal)
    const ortho: THREE.Vector3[] = [cleaned[0]];
    for (let i = 1; i < cleaned.length; i++) {
      const prev = ortho[ortho.length - 1];
      const curr = cleaned[i];
      const dx = Math.abs(curr.x - prev.x);
      const dy = Math.abs(curr.y - prev.y);
      const dz = Math.abs(curr.z - prev.z);

      const nonZeroAxes = (dx > 0.005 ? 1 : 0) + (dy > 0.005 ? 1 : 0) + (dz > 0.005 ? 1 : 0);
      if (nonZeroAxes <= 1) {
        ortho.push(curr);
      } else {
        let cursor = prev.clone();
        if (dx > 0.005) {
          cursor = new THREE.Vector3(curr.x, cursor.y, cursor.z);
          if (cursor.distanceTo(curr) > 0.005) ortho.push(cursor.clone());
        }
        if (dz > 0.005) {
          cursor = new THREE.Vector3(cursor.x, cursor.y, curr.z);
          if (cursor.distanceTo(curr) > 0.005) ortho.push(cursor.clone());
        }
        if (dy > 0.005) {
          cursor = new THREE.Vector3(cursor.x, curr.y, cursor.z);
          if (cursor.distanceTo(curr) > 0.005) ortho.push(cursor.clone());
        }
        ortho.push(curr);
      }
    }

    // Remove collinear middle points
    const finalPts: THREE.Vector3[] = [];
    for (let i = 0; i < ortho.length; i++) {
      if (i === 0 || i === ortho.length - 1) {
        finalPts.push(ortho[i]);
      } else {
        const prev = finalPts[finalPts.length - 1];
        const curr = ortho[i];
        const next = ortho[i + 1];
        const v1 = new THREE.Vector3().subVectors(curr, prev).normalize();
        const v2 = new THREE.Vector3().subVectors(next, curr).normalize();
        if (v1.dot(v2) < 0.999) {
          finalPts.push(curr);
        }
      }
    }
    return finalPts;
  }

  buildAllPipes(parent: THREE.Group, isSoftwareGl: boolean): VerificationResult {
    const pipesGroup = new THREE.Group();
    pipesGroup.name = 'PipingNetwork';
    parent.add(pipesGroup);

    const up = new THREE.Vector3(0, 1, 0);
    const collarGeoCache = new Map<string, THREE.CylinderGeometry>();

    const getCollarGeo = (r: number) => {
      const key = r.toFixed(3);
      if (!collarGeoCache.has(key)) {
        collarGeoCache.set(key, new THREE.CylinderGeometry(r * 1.48, r * 1.48, 0.06, 12));
      }
      return collarGeoCache.get(key)!;
    };

    for (const seg of this.segments) {
      const fromNozzle = this.nozzles.get(seg.fromNozzleId);
      const toNozzle = this.nozzles.get(seg.toNozzleId);

      if (!fromNozzle || !toNozzle) {
        // Record unbuilt broken segment so verifyPipingGraph catches and reports it
        this.builtRecords.push({
          segment: seg,
          startPoint: new THREE.Vector3(NaN, NaN, NaN),
          endPoint: new THREE.Vector3(NaN, NaN, NaN),
        });
        continue;
      }

      const pts = this.computeOrthogonalPoints(fromNozzle, toNozzle, seg.waypoints);
      const mat = this.pipeMaterialMap[seg.fluidType];
      const radialSegs = seg.fluidType === 'pneumatic_signal' ? 6 : 10;
      const pipeGroup = new THREE.Group();
      pipeGroup.name = seg.id;

      // Compute elbow trim distances for smooth 90-degree elbows
      const trimStart: number[] = new Array(pts.length - 1).fill(0);
      const trimEnd: number[] = new Array(pts.length - 1).fill(0);

      for (let i = 1; i < pts.length - 1; i++) {
        const lenIn = pts[i].distanceTo(pts[i - 1]);
        const lenOut = pts[i + 1].distanceTo(pts[i]);
        const bendR = Math.min(lenIn * 0.36, lenOut * 0.36, seg.radius * 2.8);
        if (bendR > 0.015) {
          trimEnd[i - 1] = bendR;
          trimStart[i] = bendR;

          const dirIn = new THREE.Vector3().subVectors(pts[i], pts[i - 1]).normalize();
          const dirOut = new THREE.Vector3().subVectors(pts[i + 1], pts[i]).normalize();
          const pA = pts[i].clone().addScaledVector(dirIn, -bendR);
          const pB = pts[i].clone().addScaledVector(dirOut, bendR);

          const curve = new THREE.QuadraticBezierCurve3(pA, pts[i].clone(), pB);
          const elbowGeo = new THREE.TubeGeometry(curve, 6, seg.radius, radialSegs, false);
          const elbowMesh = new THREE.Mesh(elbowGeo, mat);
          if (!isSoftwareGl && seg.radius >= 0.05) elbowMesh.castShadow = true;
          elbowMesh.receiveShadow = true;
          pipeGroup.add(elbowMesh);
        }
      }

      // Straight cylindrical runs between trimmed endpoints
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const fullLen = a.distanceTo(b);
        const dir = new THREE.Vector3().subVectors(b, a).normalize();
        const segLen = fullLen - trimStart[i] - trimEnd[i];
        if (segLen <= 0.002) continue;

        const mid = a
          .clone()
          .addScaledVector(dir, trimStart[i] + segLen * 0.5);
        const geo = new THREE.CylinderGeometry(seg.radius, seg.radius, segLen, radialSegs);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(mid);
        mesh.quaternion.setFromUnitVectors(up, dir);
        if (!isSoftwareGl && seg.radius >= 0.05) mesh.castShadow = true;
        mesh.receiveShadow = true;
        pipeGroup.add(mesh);

        // Register sleeper / riser supports for realistic ground/elevated anchoring
        const isHorizontal = Math.abs(dir.y) < 0.1;
        if (
          seg.fluidType !== 'pneumatic_signal' &&
          isHorizontal &&
          mid.y >= 0.18 &&
          mid.y <= 0.72 &&
          segLen > 1.8
        ) {
          const count = Math.max(1, Math.floor(segLen / 3.8));
          for (let s = 1; s <= count; s++) {
            const t = s / (count + 1);
            const sp = new THREE.Vector3().lerpVectors(a, b, t);
            this.sleeperPositions.push(sp);
          }
        }
        if (
          seg.fluidType !== 'pneumatic_signal' &&
          Math.abs(dir.y) > 0.9 &&
          fullLen > 2.2
        ) {
          this.riserSupportTargets.push({
            pos: new THREE.Vector3(a.x, 0, a.z),
            height: Math.max(a.y, b.y) - 0.2,
          });
        }
      }

      // Flanged connection collars at both nozzle interfaces (for process pipes)
      if (seg.fluidType !== 'pneumatic_signal' && seg.radius >= 0.03) {
        const dirStart = new THREE.Vector3().subVectors(pts[1], pts[0]).normalize();
        const collarStart = new THREE.Mesh(getCollarGeo(seg.radius), this.materials.flangeSteel);
        collarStart.position.copy(pts[0]).addScaledVector(dirStart, 0.03);
        collarStart.quaternion.setFromUnitVectors(up, dirStart);
        pipeGroup.add(collarStart);

        const dirEnd = new THREE.Vector3()
          .subVectors(pts[pts.length - 1], pts[pts.length - 2])
          .normalize();
        const collarEnd = new THREE.Mesh(getCollarGeo(seg.radius), this.materials.flangeSteel);
        collarEnd.position.copy(pts[pts.length - 1]).addScaledVector(dirEnd, -0.03);
        collarEnd.quaternion.setFromUnitVectors(up, dirEnd);
        pipeGroup.add(collarEnd);
      }

      pipesGroup.add(pipeGroup);
      this.builtRecords.push({
        segment: seg,
        startPoint: pts[0].clone(),
        endPoint: pts[pts.length - 1].clone(),
      });

      const segmentLengths: number[] = [];
      let totalLength = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const len = pts[i].distanceTo(pts[i + 1]);
        segmentLengths.push(len);
        totalLength += len;
      }
      if (totalLength > 0.05) {
        this.pipePaths.push({
          id: seg.id,
          fluidType: seg.fluidType,
          points: pts.map((p) => p.clone()),
          totalLength,
          segmentLengths,
        });
      }
    }

    // Build instanced pipe sleepers & riser stanchions so no pipe floats in mid-air
    this.buildPipeSupports(pipesGroup, isSoftwareGl);

    return this.verifyPipingGraph();
  }

  private buildPipeSupports(parent: THREE.Group, isSoftwareGl: boolean): void {
    // Deduplicate nearby sleeper locations along X/Z grid
    const uniqueSleepers: THREE.Vector3[] = [];
    for (const sp of this.sleeperPositions) {
      const exists = uniqueSleepers.some(
        (u) => Math.hypot(u.x - sp.x, u.z - sp.z) < 1.15 && Math.abs(u.y - sp.y) < 0.25,
      );
      if (!exists) uniqueSleepers.push(sp);
    }

    if (uniqueSleepers.length > 0) {
      const sleeperGeo = new THREE.BoxGeometry(0.9, 0.28, 0.26);
      const inst = new THREE.InstancedMesh(
        sleeperGeo,
        this.materials.concreteDark,
        uniqueSleepers.length,
      );
      const dummy = new THREE.Object3D();
      uniqueSleepers.forEach((sp, idx) => {
        const h = Math.max(0.18, sp.y - 0.14);
        dummy.position.set(sp.x, h * 0.5, sp.z);
        dummy.scale.set(1, h / 0.28, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.receiveShadow = true;
      if (!isSoftwareGl) inst.castShadow = true;
      parent.add(inst);
    }

    // Steel stanchions for vertical risers (e.g. Sep 3 oil & gas risers)
    for (const r of this.riserSupportTargets) {
      if (r.height <= 1.0) continue;
      const stanchion = new THREE.Group();
      const postGeo = new THREE.BoxGeometry(0.14, r.height, 0.14);
      const post = new THREE.Mesh(postGeo, this.materials.steelStruct);
      post.position.set(r.pos.x + 0.32, r.height * 0.5, r.pos.z);
      if (!isSoftwareGl) post.castShadow = true;
      stanchion.add(post);

      const foot = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.22, 0.45),
        this.materials.concreteDark,
      );
      foot.position.set(r.pos.x + 0.32, 0.11, r.pos.z);
      stanchion.add(foot);

      // Clamp brackets every 1.6m
      for (let y = 1.4; y < r.height; y += 1.6) {
        const arm = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.08, 0.16),
          this.materials.steelDark,
        );
        arm.position.set(r.pos.x + 0.16, y, r.pos.z);
        stanchion.add(arm);
      }
      parent.add(stanchion);
    }
  }

  verifyPipingGraph(): VerificationResult {
    const looseEnds: LooseEndInfo[] = [];
    const connectedNozzles = new Set<string>();
    const tolerance = 0.002;
    let verifiedPipes = 0;

    for (const rec of this.builtRecords) {
      const { segment, startPoint, endPoint } = rec;
      const fromNozzle = this.nozzles.get(segment.fromNozzleId);
      const toNozzle = this.nozzles.get(segment.toNozzleId);
      let pipeOk = true;

      if (!fromNozzle) {
        pipeOk = false;
        looseEnds.push({
          pipeId: segment.id,
          pipeLabel: segment.label,
          end: 'start',
          nozzleId: segment.fromNozzleId,
          reason: 'فوهة البداية غير معرفة في السجل',
        });
      } else {
        connectedNozzles.add(fromNozzle.id);
        const dist = startPoint.distanceTo(fromNozzle.worldPos);
        if (Number.isNaN(dist) || dist > tolerance) {
          pipeOk = false;
          looseEnds.push({
            pipeId: segment.id,
            pipeLabel: segment.label,
            end: 'start',
            nozzleId: fromNozzle.id,
            reason: 'نهاية البداية غير ملتصقة بالفوهة',
            distance: dist,
          });
        }
      }

      if (!toNozzle) {
        pipeOk = false;
        looseEnds.push({
          pipeId: segment.id,
          pipeLabel: segment.label,
          end: 'end',
          nozzleId: segment.toNozzleId,
          reason: 'فوهة النهاية غير معرفة في السجل',
        });
      } else {
        connectedNozzles.add(toNozzle.id);
        const dist = endPoint.distanceTo(toNozzle.worldPos);
        if (Number.isNaN(dist) || dist > tolerance) {
          pipeOk = false;
          looseEnds.push({
            pipeId: segment.id,
            pipeLabel: segment.label,
            end: 'end',
            nozzleId: toNozzle.id,
            reason: 'نهاية الأنبوب غير ملتصقة بالفوهة',
            distance: dist,
          });
        }
      }

      if (pipeOk) verifiedPipes++;
    }

    const unconnectedRequiredNozzles: string[] = [];
    for (const [id, nozzle] of this.nozzles.entries()) {
      if (nozzle.requiredConnected && !connectedNozzles.has(id)) {
        unconnectedRequiredNozzles.push(`${id} (${nozzle.label})`);
      }
    }

    const isValid = looseEnds.length === 0 && unconnectedRequiredNozzles.length === 0;

    const summaryLines = [
      `إجمالي الفوهات المسجلة (Nozzles): ${this.nozzles.size}`,
      `إجمالي مسارات الأنابيب (Pipes & Tubing): ${this.segments.length}`,
      `المسارات الموصولة بدقة (< 2mm): ${verifiedPipes} / ${this.segments.length}`,
      `النهايات السائبة (Loose Ends): ${looseEnds.length}`,
      `الفوهات المطلوبة غير الموصولة: ${unconnectedRequiredNozzles.length}`,
    ];

    console.group('=== [محطة النور] نتيجة دالة التحقق من توصيل الأنابيب ===');
    summaryLines.forEach((l) => console.log(l));
    if (looseEnds.length > 0) {
      console.warn('Loose Ends Detected:', looseEnds);
    }
    if (unconnectedRequiredNozzles.length > 0) {
      console.warn('Unconnected Required Nozzles:', unconnectedRequiredNozzles);
    }
    if (isValid) {
      console.log('✅ النتيجة: 100% جميع الأنابيب وإشارات الهواء ملتصقة بفوهات حقيقية بدون أي نهاية سائبة.');
    }
    console.groupEnd();

    return {
      isValid,
      totalNozzles: this.nozzles.size,
      totalPipes: this.segments.length,
      verifiedPipes,
      looseEnds,
      unconnectedRequiredNozzles,
      summaryLines,
    };
  }

  getPipePaths(): PipePathRecord[] {
    return this.pipePaths;
  }
}
