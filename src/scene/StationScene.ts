import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createStationMaterials, StationMaterials } from './materials';
import { buildCompleteStation, FlareSystemHandle } from './stationLayout';
import { DynamicStationHandles, StationFlowVisualizer } from './flowVisualizer';
import { StationAudioEngine } from '../audio/stationAudio';
import {
  clearSavedSimulationState,
  createInitialSimulationState,
  loadSimulationState,
  saveSimulationState,
  stepSimulation,
} from '../simulation/stationSimulation';
import {
  ActiveFaultScenario,
  CameraMode,
  CameraPreset,
  CameraPresetId,
  EquipmentTag,
  PipeSelectionInfo,
  SeparatorId,
  SimulationState,
  VerificationResult,
} from './types';

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    labelAr: 'المحطة كاملة',
    position: [4, 30, 68],
    target: [-4, 2.0, -8],
  },
  {
    id: 'sep_test',
    labelAr: 'عازلة Test',
    position: [-24, 6.8, 12.5],
    target: [-24, 2.0, 0],
  },
  {
    id: 'sep_1',
    labelAr: 'العازلة S1',
    position: [-12, 6.8, 12.5],
    target: [-12, 2.1, 0],
  },
  {
    id: 'sep_2',
    labelAr: 'العازلة S2',
    position: [0, 6.8, 12.5],
    target: [0, 2.1, 0],
  },
  {
    id: 'sep_3',
    labelAr: 'العازلة S3',
    position: [18, 12, 13],
    target: [12, 6.2, 0],
  },
  {
    id: 'scrubber',
    labelAr: 'السكربر',
    position: [31, 9, 12],
    target: [24, 3.0, 0],
  },
  {
    id: 'manifold',
    labelAr: 'المني فولد',
    position: [-14, 10, -4],
    target: [-26, 1.0, -20],
  },
  {
    id: 'pumps_sump',
    labelAr: 'المضخات والمعدة',
    position: [38, 11, 28],
    target: [25, 1.2, 17],
  },
  {
    id: 'flare',
    labelAr: 'الفلير',
    position: [18, 20, -46],
    target: [39.5, 11, -74],
  },
  {
    id: 'electrical_air',
    labelAr: 'الكهرباء والهواء',
    position: [-30, 11, 24],
    target: [-48.5, 1.5, 11],
  },
];

export type CameraButtonAction =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'zoomIn'
  | 'zoomOut'
  | 'panLeft'
  | 'panRight'
  | 'panForward'
  | 'panBack';

export interface StationEngineCallbacks {
  onFocusTag?: (tag: EquipmentTag | null) => void;
  onSelectEquipment?: (equipmentId: string | null) => void;
  onSelectPipe?: (pipe: PipeSelectionInfo | null) => void;
  onSimulationTick?: (sim: SimulationState) => void;
  onContextLost?: (lost: boolean) => void;
}

const _offset = new THREE.Vector3();
const _spherical = new THREE.Spherical();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _highlightTint = new THREE.Color(0x22d3ee);
const _projVec = new THREE.Vector3();
const _anchorBox = new THREE.Box3();
const _anchorCenter = new THREE.Vector3();
const _anchorSize = new THREE.Vector3();

export class StationSceneEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private materials: StationMaterials;
  private flareHandle: FlareSystemHandle;
  private flowVisualizer: StationFlowVisualizer;
  private simState: SimulationState = loadSimulationState();
  private lastUiSyncTime = 0;
  private lastSaveTime = 0;
  private tags: EquipmentTag[] = [];
  private stationRoot: THREE.Group;
  private isSoftwareGl: boolean;
  private envRT: THREE.WebGLRenderTarget;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private nightLights: THREE.PointLight[] = [];
  private nightMode = false;

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  private transitionPos: THREE.Vector3 | null = null;
  private transitionTarget: THREE.Vector3 | null = null;

  private activeAction: CameraButtonAction | null = null;
  private cameraMode: CameraMode = 'orbit';

  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();
  private pickableMeshes: THREE.Object3D[] = [];
  private pointerDownInfo: { x: number; y: number; time: number } | null = null;
  private isControlsDragging = false;
  private touchDragActive = false;
  private lastTapTime = 0;
  private lastTapPos = { x: 0, y: 0 };
  private lastHoverCheck = 0;
  private selectionEnabled = true;
  private stationEntered = false;
  private welcomeOrbitAngle = 0.65;
  private appBackgrounded = false;
  private renderPaused = false;

  private audio = new StationAudioEngine();
  private faultBeaconGroup: THREE.Group;
  private faultBeaconRing: THREE.Mesh;
  private faultBeaconDiamond: THREE.Mesh;
  private faultSignSprite: THREE.Sprite;
  private faultSignTexture: THREE.CanvasTexture;
  private faultSignCanvas: HTMLCanvasElement;
  private lastRenderedFault = 'none';

  private highlightedMeshes: { mesh: THREE.Mesh; origMat: THREE.Material | THREE.Material[] }[] = [];
  private selectedEquipmentId: string | null = null;
  private selectedPipeId: string | null = null;
  private selectedAnchorWorld: THREE.Vector3 | null = null;
  private calibrationAnchorWorld: THREE.Vector3 | null = null;
  private mainOverlayEl: HTMLElement | null = null;
  private calOverlayEl: HTMLElement | null = null;
  private separatorHandles: DynamicStationHandles['separators'];
  private transparentSeparators: Record<SeparatorId, boolean> = {
    sep_test: false,
    sep_1: false,
    sep_2: false,
    sep_3: false,
  };

  public readonly verificationReport: VerificationResult;

  constructor(
    private container: HTMLElement,
    private callbacks: StationEngineCallbacks = {},
  ) {
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const isTouchDevice =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isTouchDevice ? 1.25 : 1.5),
    );
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xe6d4b5);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0xe6d4b5, 0.0032);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    const aspect = Math.max(0.5, container.clientWidth / Math.max(1, container.clientHeight));
    this.camera = new THREE.PerspectiveCamera(48, aspect, 0.25, 480);
    const initial = CAMERA_PRESETS[0];
    this.camera.position.set(...initial.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...initial.target);
    this.controls.enabled = false;
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.18;
    this.controls.rotateSpeed = 1.25;
    this.controls.panSpeed = 1.3;
    this.controls.zoomSpeed = 1.3;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.025;
    this.controls.minPolarAngle = 0.08;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 190;
    this.controls.screenSpacePanning = false;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    this.controls.addEventListener('start', () => {
      this.isControlsDragging = true;
      this.transitionPos = null;
      this.transitionTarget = null;
    });
    this.controls.addEventListener('end', () => {
      this.isControlsDragging = false;
    });

    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0xc29b68, 0.72);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.15);
    this.sunLight.position.set(42, 58, 34);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    const d = 84;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 210;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xbfdbfe, 0.55);
    this.rimLight.position.set(-45, 22, -38);
    this.scene.add(this.rimLight);

    const maxAniso = this.isSoftwareGl
      ? 1
      : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.materials = createStationMaterials(this.renderer, this.isSoftwareGl);

    const built = buildCompleteStation(
      this.scene,
      this.materials,
      this.isSoftwareGl,
      maxAniso,
    );
    this.stationRoot = built.root;
    this.tags = built.tags;
    this.flareHandle = built.flareHandle;
    this.nightLights = built.nightLights;
    this.separatorHandles = built.dynamicHandles.separators;
    this.verificationReport = built.verificationReport;

    this.pickableMeshes = [];
    this.stationRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        if (this.resolveEquipmentId(obj) || this.resolvePipeInfo(obj)) {
          this.pickableMeshes.push(obj);
        }
      }
    });

    this.flowVisualizer = new StationFlowVisualizer(
      this.stationRoot,
      built.dynamicHandles,
      this.isSoftwareGl,
    );
    this.flowVisualizer.update(this.simState, 0, 0);

    // 3D Fault Warning Beacon & Signboard
    this.faultSignCanvas = document.createElement('canvas');
    this.faultSignCanvas.width = 512;
    this.faultSignCanvas.height = 192;
    this.faultSignTexture = new THREE.CanvasTexture(this.faultSignCanvas);
    this.faultSignTexture.colorSpace = THREE.SRGBColorSpace;

    this.faultBeaconGroup = new THREE.Group();
    this.faultBeaconGroup.visible = false;

    const ringGeo = new THREE.TorusGeometry(0.95, 0.08, 12, 32);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.6,
      roughness: 0.25,
    });
    this.faultBeaconRing = new THREE.Mesh(ringGeo, ringMat);
    this.faultBeaconRing.rotation.x = Math.PI / 2;
    this.faultBeaconGroup.add(this.faultBeaconRing);

    const diamondGeo = new THREE.OctahedronGeometry(0.45, 0);
    const diamondMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    this.faultBeaconDiamond = new THREE.Mesh(diamondGeo, diamondMat);
    this.faultBeaconDiamond.position.y = 0.7;
    this.faultBeaconGroup.add(this.faultBeaconDiamond);

    const signMat = new THREE.SpriteMaterial({
      map: this.faultSignTexture,
      transparent: true,
      depthTest: false,
    });
    this.faultSignSprite = new THREE.Sprite(signMat);
    this.faultSignSprite.scale.set(5.4, 2.0, 1);
    this.faultSignSprite.position.y = 2.25;
    this.faultSignSprite.renderOrder = 20;
    this.faultBeaconGroup.add(this.faultSignSprite);
    this.scene.add(this.faultBeaconGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.renderer.shadowMap.needsUpdate = true;

    this.bindEvents();
    this.startLoop();
    this.callbacks.onSimulationTick?.(this.simState);
  }

  public setRenderPaused(paused: boolean): void {
    this.renderPaused = paused;
    if (!paused) {
      this.clock.getDelta();
    }
  }

  public setEntered(entered: boolean): void {
    this.stationEntered = entered;
    this.controls.enabled = entered;
    if (entered) {
      this.audio.unlock();
      this.goToPreset('overview');
    } else {
      this.transitionPos = null;
      this.transitionTarget = null;
      this.welcomeOrbitAngle = Math.atan2(
        this.camera.position.x - (-3),
        this.camera.position.z - (-5),
      );
    }
  }

  public setSelectionEnabled(enabled: boolean): void {
    this.selectionEnabled = enabled;
    this.audio.playToggleSound(enabled);
    if (!enabled) {
      this.renderer.domElement.style.cursor = 'grab';
    }
  }

  public setAudioMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public playUiClick(): void {
    this.audio.playUiClickSound();
  }

  public isAudioMuted(): boolean {
    return this.audio.isMuted();
  }

  public isSeparatorTransparent(sepId: SeparatorId): boolean {
    return this.transparentSeparators[sepId];
  }

  public setSeparatorTransparent(sepId: SeparatorId, transparent: boolean): void {
    this.transparentSeparators[sepId] = transparent;
    const handle = this.separatorHandles[sepId];
    if (!handle?.shellMat) return;

    const applyTransparency = (mat: THREE.MeshStandardMaterial) => {
      mat.transparent = transparent;
      mat.opacity = transparent ? 0.22 : 1.0;
      mat.depthWrite = !transparent;
      mat.needsUpdate = true;
    };

    applyTransparency(handle.shellMat);
    if (handle.internalsGroup) {
      handle.internalsGroup.visible = transparent;
    }
    for (const item of this.highlightedMeshes) {
      if (item.origMat === handle.shellMat && !Array.isArray(item.mesh.material)) {
        applyTransparency(item.mesh.material as THREE.MeshStandardMaterial);
      }
    }
  }

  public toggleSeparatorTransparency(sepId: SeparatorId): boolean {
    const next = !this.transparentSeparators[sepId];
    this.setSeparatorTransparent(sepId, next);
    return next;
  }

  private drawFaultSignTexture(alertKey: string): void {
    const ctx = this.faultSignCanvas.getContext('2d');
    if (!ctx) return;

    const w = this.faultSignCanvas.width;
    const h = this.faultSignCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Rounded dark warning card with bright hazard border
    ctx.fillStyle = 'rgba(28, 25, 23, 0.94)';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 16, 24);
    ctx.fill();
    ctx.stroke();

    // Inner amber accent border
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(18, 18, w - 36, h - 36, 18);
    ctx.stroke();

    // Warning triangle icon on right
    const cx = w - 78;
    const cy = h / 2 + 4;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 42);
    ctx.lineTo(cx + 40, cy + 30);
    ctx.lineTo(cx - 40, cy + 30);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', cx, cy + 8);

    const titles: Record<string, { ar: string; en: string }> = {
      carry_over: { ar: 'عطل: هروب النفط للغاز', en: 'CARRY OVER WARNING' },
      gas_blow_by: { ar: 'عطل: هروب الغاز للنفط', en: 'GAS BLOW-BY WARNING' },
      air_loss: { ar: 'عطل: فقدان هواء السيطرة', en: 'INSTRUMENT AIR LOSS' },
      overpressure_psv: { ar: 'عطل: ارتفاع ضغط وفتح PSV', en: 'HIGH PRESSURE · PSV OPEN' },
      pump_export_block: { ar: 'عطل: انسداد خط التصدير', en: 'EXPORT BLOCKED · S3 HIGH' },
      power_blackout: { ar: 'عطل: انقطاع الكهرباء العام', en: 'ELECTRICAL BLACKOUT' },
      manual_carry_sep_test: { ar: 'تنبيه: هروب نفط Test للغاز', en: 'TEST CARRY OVER ALERT' },
      manual_carry_sep_1: { ar: 'تنبيه: هروب نفط S1 للغاز', en: 'S1 CARRY OVER ALERT' },
      manual_carry_sep_2: { ar: 'تنبيه: هروب نفط S2 للغاز', en: 'S2 CARRY OVER ALERT' },
      manual_carry_sep_3: { ar: 'تنبيه: هروب نفط S3 للغاز', en: 'S3 CARRY OVER ALERT' },
      empty_sep_test: { ar: 'إنذار: فراغ عازلة Test', en: 'TEST SEPARATOR EMPTY' },
      empty_sep_1: { ar: 'إنذار: فراغ العازلة S1', en: 'S1 SEPARATOR EMPTY' },
      empty_sep_2: { ar: 'إنذار: فراغ العازلة S2', en: 'S2 SEPARATOR EMPTY' },
      empty_sep_3: { ar: 'إنذار: توقف المضخات وانخفاض S3', en: 'S3 LOW LEVEL · PUMPS TRIPPED' },
    };
    const meta = titles[alertKey] ?? titles.carry_over;

    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 29px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(meta.ar, w - 135, h / 2 - 18);

    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(meta.en, w - 135, h / 2 + 26);

    this.faultSignTexture.needsUpdate = true;
  }

  private updateFaultBeacon(elapsed: number): void {
    const active = this.simState.activeFault;
    const carrySep = (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).find(
      (sid) => this.simState.separators[sid].carryOverActive,
    );
    const emptySep = (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).find(
      (sid) => this.simState.separators[sid].emptyAlarmActive,
    );

    let alertKey = 'none';
    if (active !== 'none' && !this.simState.faultResolvedReport) {
      alertKey = active;
    } else if (carrySep) {
      alertKey = `manual_carry_${carrySep}`;
    } else if (emptySep) {
      alertKey = `empty_${emptySep}`;
    } else if (this.simState.pumpsTrippedByLowLevel) {
      alertKey = 'empty_sep_3';
    }

    if (alertKey === 'none') {
      this.faultBeaconGroup.visible = false;
      this.lastRenderedFault = 'none';
      return;
    }

    if (alertKey !== this.lastRenderedFault) {
      this.lastRenderedFault = alertKey;
      this.drawFaultSignTexture(alertKey);
    }

    this.faultBeaconGroup.visible = true;
    const bob = Math.sin(elapsed * 4.5) * 0.22;
    if (alertKey === 'carry_over' || alertKey === 'manual_carry_sep_1' || alertKey === 'empty_sep_1') {
      this.faultBeaconGroup.position.set(-12, 4.5 + bob, -0.4);
    } else if (alertKey === 'manual_carry_sep_test' || alertKey === 'empty_sep_test') {
      this.faultBeaconGroup.position.set(-24, 4.4 + bob, -0.4);
    } else if (alertKey === 'manual_carry_sep_2' || alertKey === 'empty_sep_2') {
      this.faultBeaconGroup.position.set(0, 4.5 + bob, -0.4);
    } else if (
      alertKey === 'manual_carry_sep_3' ||
      alertKey === 'empty_sep_3' ||
      alertKey === 'pump_export_block'
    ) {
      this.faultBeaconGroup.position.set(12, 8.9 + bob, -0.4);
    } else if (alertKey === 'gas_blow_by') {
      this.faultBeaconGroup.position.set(-6.2, 2.7 + bob, 2.2);
    } else if (alertKey === 'overpressure_psv') {
      this.faultBeaconGroup.position.set(-12, 4.6 + bob, -3.5);
    } else if (alertKey === 'power_blackout') {
      this.faultBeaconGroup.position.set(-45, 5.2 + bob, -2.0);
    } else {
      this.faultBeaconGroup.position.set(-51.0, 4.6 + bob, 4.0);
    }

    const pulse = 1 + Math.sin(elapsed * 7) * 0.22;
    this.faultBeaconRing.scale.set(pulse, pulse, 1);
    this.faultBeaconDiamond.rotation.y = elapsed * 2.4;
  }

  public setNightMode(night: boolean): void {
    this.nightMode = night;
    if (night) {
      this.scene.background = new THREE.Color(0x060b16);
      this.scene.fog = new THREE.FogExp2(0x060b16, 0.0036);
      this.hemiLight.color.setHex(0x334155);
      this.hemiLight.groundColor.setHex(0x0f172a);
      this.hemiLight.intensity = 0.35;
      this.sunLight.color.setHex(0x93c5fd);
      this.sunLight.intensity = 0.28;
      this.rimLight.intensity = 0.16;
      this.renderer.toneMappingExposure = 0.92;
      this.materials.buildingWindow.emissiveIntensity = 1.65;
      this.materials.lampBulb.emissiveIntensity = 2.4;
      this.nightLights.forEach((l) => {
        l.visible = true;
        l.intensity = 24;
      });
    } else {
      this.scene.background = new THREE.Color(0xe6d4b5);
      this.scene.fog = new THREE.FogExp2(0xe6d4b5, 0.0032);
      this.hemiLight.color.setHex(0xdbeafe);
      this.hemiLight.groundColor.setHex(0xc29b68);
      this.hemiLight.intensity = 0.72;
      this.sunLight.color.setHex(0xfff1d6);
      this.sunLight.intensity = 2.15;
      this.rimLight.intensity = 0.55;
      this.renderer.toneMappingExposure = 1.08;
      this.materials.buildingWindow.emissiveIntensity = 0.08;
      this.materials.lampBulb.emissiveIntensity = 0.05;
      this.nightLights.forEach((l) => {
        l.intensity = 0;
        l.visible = false;
      });
    }
  }

  public isNightMode(): boolean {
    return this.nightMode;
  }

  public focusFaultScenario(scenario: Exclude<ActiveFaultScenario, 'none'>): void {
    if (scenario === 'carry_over') {
      this.transitionTarget = new THREE.Vector3(-10, 2.2, 0);
      this.transitionPos = new THREE.Vector3(-12, 7.5, 13.5);
    } else if (scenario === 'gas_blow_by') {
      this.transitionTarget = new THREE.Vector3(-6, 1.6, 1.5);
      this.transitionPos = new THREE.Vector3(-6, 6.8, 14.5);
    } else if (scenario === 'air_loss' || scenario === 'power_blackout') {
      this.goToPreset('electrical_air');
    } else if (scenario === 'overpressure_psv') {
      this.transitionTarget = new THREE.Vector3(-12, 2.4, -4.5);
      this.transitionPos = new THREE.Vector3(-4, 7.2, -16);
    } else if (scenario === 'pump_export_block') {
      this.transitionTarget = new THREE.Vector3(24, 3.0, 8);
      this.transitionPos = new THREE.Vector3(44, 12, 26);
    }
  }

  public focusCarryOverSeparator(sepId: SeparatorId): void {
    if (sepId === 'sep_test') {
      this.transitionTarget = new THREE.Vector3(-22, 2.0, 1.2);
      this.transitionPos = new THREE.Vector3(-22, 7.5, 13.5);
    } else if (sepId === 'sep_1') {
      this.transitionTarget = new THREE.Vector3(-10, 2.2, 1.2);
      this.transitionPos = new THREE.Vector3(-10, 7.5, 13.5);
    } else if (sepId === 'sep_2') {
      this.transitionTarget = new THREE.Vector3(2, 2.2, 1.2);
      this.transitionPos = new THREE.Vector3(2, 7.5, 13.5);
    } else {
      this.transitionTarget = new THREE.Vector3(22, 3.0, 8);
      this.transitionPos = new THREE.Vector3(42, 12, 26);
    }
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private resolveEquipmentId(obj: THREE.Object3D | null): string | null {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      if (typeof curr.userData?.equipmentId === 'string') {
        return curr.userData.equipmentId;
      }
      curr = curr.parent;
    }
    return null;
  }

  private resolvePipeInfo(obj: THREE.Object3D | null): PipeSelectionInfo | null {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      if (curr.userData?.pipeInfo) {
        return curr.userData.pipeInfo as PipeSelectionInfo;
      }
      curr = curr.parent;
    }
    return null;
  }

  private isBackgroundVesselOrPad(eqId: string | null): boolean {
    return (
      eqId === 'manifold' ||
      eqId === 'sep_test' ||
      eqId === 'sep_1' ||
      eqId === 'sep_2' ||
      eqId === 'sep_3' ||
      eqId === 'scrubber' ||
      eqId === 'air_tank'
    );
  }

  private pickBestFromHits(hits: THREE.Intersection[]): {
    hit: THREE.Intersection | null;
    equipmentId: string | null;
    pipeInfo: PipeSelectionInfo | null;
  } {
    let manifoldFallback: THREE.Intersection | null = null;
    let firstPipeHit: { hit: THREE.Intersection; pipeInfo: PipeSelectionInfo } | null = null;

    for (const hit of hits) {
      const eqId = this.resolveEquipmentId(hit.object);
      if (eqId && eqId !== 'manifold') {
        if (firstPipeHit && hit.distance - firstPipeHit.hit.distance > 0.55) {
          return { hit: firstPipeHit.hit, equipmentId: null, pipeInfo: firstPipeHit.pipeInfo };
        }
        return { hit, equipmentId: eqId, pipeInfo: null };
      }
      const pipeInfo = this.resolvePipeInfo(hit.object);
      if (pipeInfo && !firstPipeHit) {
        firstPipeHit = { hit, pipeInfo };
      }
      if (eqId === 'manifold' && !manifoldFallback) {
        manifoldFallback = hit;
      }
    }

    if (firstPipeHit) {
      return { hit: firstPipeHit.hit, equipmentId: null, pipeInfo: firstPipeHit.pipeInfo };
    }
    if (manifoldFallback) {
      return { hit: manifoldFallback, equipmentId: 'manifold', pipeInfo: null };
    }
    return { hit: hits.length > 0 ? hits[0] : null, equipmentId: null, pipeInfo: null };
  }

  private castAtScreenPoint(clientX: number, clientY: number): {
    hit: THREE.Intersection | null;
    equipmentId: string | null;
    pipeInfo: PipeSelectionInfo | null;
  } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickableMeshes, false);
    return this.pickBestFromHits(hits);
  }

  private raycastAtClientPoint(
    clientX: number,
    clientY: number,
    haloPx = 0,
  ): {
    hit: THREE.Intersection | null;
    equipmentId: string | null;
    pipeInfo: PipeSelectionInfo | null;
  } {
    const center = this.castAtScreenPoint(clientX, clientY);
    if (haloPx <= 0) return center;

    const centerIsSpecificPart =
      (center.equipmentId && !this.isBackgroundVesselOrPad(center.equipmentId)) ||
      Boolean(center.pipeInfo);
    if (centerIsSpecificPart) return center;

    // Probe a tight cross-halo so narrow valves/gauges/pipes don't fail by a few pixels on touch
    const offsets: [number, number][] = [
      [haloPx, 0],
      [-haloPx, 0],
      [0, haloPx],
      [0, -haloPx],
    ];
    for (const [dx, dy] of offsets) {
      const probe = this.castAtScreenPoint(clientX + dx, clientY + dy);
      if (probe.equipmentId && !this.isBackgroundVesselOrPad(probe.equipmentId)) {
        return probe;
      }
      if (!center.equipmentId && !center.pipeInfo && (probe.equipmentId || probe.pipeInfo)) {
        return probe;
      }
    }

    return center;
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (!e.isPrimary) return;
    this.touchDragActive = false;
    this.pointerDownInfo = { x: e.clientX, y: e.clientY, time: performance.now() };
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.audio.unlock();
    if (!e.isPrimary || !this.pointerDownInfo) return;
    const dist = Math.hypot(
      e.clientX - this.pointerDownInfo.x,
      e.clientY - this.pointerDownInfo.y,
    );
    const dt = performance.now() - this.pointerDownInfo.time;
    this.pointerDownInfo = null;

    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (dist > (isTouch ? 24 : 12) || dt > (isTouch ? 700 : 480)) {
      this.touchDragActive = true;
      return;
    }
    if (!this.selectionEnabled) return;

    const picked = this.raycastAtClientPoint(e.clientX, e.clientY, isTouch ? 10 : 5);
    if (picked.equipmentId) {
      if (picked.equipmentId === this.selectedEquipmentId) {
        this.audio.playClickSound(picked.equipmentId);
        this.highlightEquipment(null);
        this.callbacks.onSelectPipe?.(null);
        this.callbacks.onSelectEquipment?.(null);
        return;
      }
      this.audio.playClickSound(picked.equipmentId);
      this.highlightEquipment(picked.equipmentId, picked.hit?.point);
      this.callbacks.onSelectPipe?.(null);
      this.callbacks.onSelectEquipment?.(picked.equipmentId);
    } else if (picked.pipeInfo) {
      if (picked.pipeInfo.id === this.selectedPipeId) {
        this.audio.playClickSound(picked.pipeInfo.id);
        this.highlightPipe(null);
        this.callbacks.onSelectEquipment?.(null);
        this.callbacks.onSelectPipe?.(null);
        return;
      }
      this.audio.playClickSound(picked.pipeInfo.id);
      this.highlightPipe(picked.pipeInfo.id, picked.hit?.point);
      this.callbacks.onSelectEquipment?.(null);
      this.callbacks.onSelectPipe?.(picked.pipeInfo);
    } else if (this.selectedEquipmentId || this.selectedPipeId) {
      this.highlightEquipment(null);
      this.callbacks.onSelectPipe?.(null);
      this.callbacks.onSelectEquipment?.(null);
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse' || e.buttons !== 0 || this.isControlsDragging) return;
    if (!this.selectionEnabled) {
      this.renderer.domElement.style.cursor = 'grab';
      return;
    }
    const now = performance.now();
    if (now - this.lastHoverCheck < 200) return;
    this.lastHoverCheck = now;

    const picked = this.raycastAtClientPoint(e.clientX, e.clientY);
    this.renderer.domElement.style.cursor =
      picked.equipmentId || picked.pipeInfo ? 'pointer' : 'grab';
  };

  private onDblClick = (e: MouseEvent): void => {
    this.zoomToScreenPoint(e.clientX, e.clientY);
  };

  private onTouchEnd = (e: TouchEvent): void => {
    if (e.touches.length > 0 || e.changedTouches.length !== 1 || this.touchDragActive || this.isControlsDragging) {
      this.lastTapTime = 0;
      return;
    }
    const t = e.changedTouches[0];
    const now = performance.now();
    const dt = now - this.lastTapTime;
    const dist = Math.hypot(t.clientX - this.lastTapPos.x, t.clientY - this.lastTapPos.y);
    if (dt < 320 && dist < 24) {
      this.zoomToScreenPoint(t.clientX, t.clientY);
      this.lastTapTime = 0;
    } else {
      this.lastTapTime = now;
      this.lastTapPos = { x: t.clientX, y: t.clientY };
    }
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private onContextRestored = (): void => {
    this.callbacks.onContextLost?.(false);
  };

  private onAppPause = (): void => {
    this.appBackgrounded = true;
    this.activeAction = null;
    this.isControlsDragging = false;
    this.audio.setAppPaused(true);
    saveSimulationState(this.simState);
  };

  private onAppResume = (): void => {
    if (document.hidden) return;
    this.appBackgrounded = false;
    this.audio.setAppPaused(false);
    this.clock.getDelta();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.onAppPause();
    } else {
      this.onAppResume();
    }
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('pagehide', this.onAppPause);
    window.addEventListener('blur', this.onAppPause);
    document.addEventListener('pause', this.onAppPause);
    window.addEventListener('pageshow', this.onAppResume);
    window.addEventListener('focus', this.onAppResume);
    document.addEventListener('resume', this.onAppResume);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('dblclick', this.onDblClick);
    canvas.addEventListener('touchend', this.onTouchEnd, { passive: true });
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private clearHighlights(): void {
    for (const item of this.highlightedMeshes) {
      if (Array.isArray(item.mesh.material)) {
        item.mesh.material.forEach((m) => m.dispose());
      } else {
        item.mesh.material.dispose();
      }
      item.mesh.material = item.origMat;
    }
    this.highlightedMeshes = [];
    this.selectedEquipmentId = null;
    this.selectedPipeId = null;
  }

  private applyMeshHighlight(
    predicate: (obj: THREE.Object3D) => boolean,
    emissiveHex: number,
    emissiveIntensity: number,
  ): void {
    this.stationRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && predicate(obj)) {
        const mesh = obj as THREE.Mesh;
        const origMat = mesh.material;
        if (
          !Array.isArray(origMat) &&
          (origMat as THREE.MeshStandardMaterial).isMeshStandardMaterial
        ) {
          const clone = (origMat as THREE.MeshStandardMaterial).clone();
          clone.color.lerp(_highlightTint, 0.68);
          clone.emissive.setHex(emissiveHex);
          clone.emissiveIntensity = emissiveIntensity;
          this.highlightedMeshes.push({ mesh, origMat });
          mesh.material = clone;
        }
      }
    });
  }

  public bindFloatingOverlayRefs(
    mainEl: HTMLElement | null,
    calEl: HTMLElement | null,
  ): void {
    this.mainOverlayEl = mainEl;
    this.calOverlayEl = calEl;
    this.updateFloatingOverlays();
  }

  public setCalibrationAnchorId(equipmentId: string | null): void {
    this.calibrationAnchorWorld = equipmentId
      ? this.computeEquipmentAnchorWorld(equipmentId)
      : null;
    this.updateFloatingOverlays();
  }

  private computeEquipmentAnchorWorld(
    equipmentId: string,
    hitPoint?: THREE.Vector3,
  ): THREE.Vector3 | null {
    _anchorBox.makeEmpty();
    this.stationRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj.userData?.equipmentId === equipmentId) {
        _anchorBox.expandByObject(obj);
      }
    });
    if (!_anchorBox.isEmpty()) {
      _anchorBox.getCenter(_anchorCenter);
      _anchorBox.getSize(_anchorSize);
      if (hitPoint && _anchorSize.length() > 7.0) {
        return new THREE.Vector3(hitPoint.x, hitPoint.y + 0.35, hitPoint.z);
      }
      const topY =
        _anchorSize.y > 6.5
          ? _anchorCenter.y + Math.min(3.5, _anchorSize.y * 0.25)
          : _anchorBox.max.y + Math.min(0.45, Math.max(0.16, _anchorSize.y * 0.14));
      return new THREE.Vector3(_anchorCenter.x, topY, _anchorCenter.z);
    }
    if (hitPoint) {
      return new THREE.Vector3(hitPoint.x, hitPoint.y + 0.3, hitPoint.z);
    }
    const matchedTag = this.tags.find((t) => t.id === equipmentId);
    return matchedTag ? matchedTag.focusTarget.clone() : null;
  }

  private computePipeAnchorWorld(
    pipeId: string,
    hitPoint?: THREE.Vector3,
  ): THREE.Vector3 | null {
    if (hitPoint) {
      return new THREE.Vector3(hitPoint.x, hitPoint.y + 0.25, hitPoint.z);
    }
    _anchorBox.makeEmpty();
    this.stationRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj.userData?.pipeId === pipeId) {
        _anchorBox.expandByObject(obj);
      }
    });
    if (!_anchorBox.isEmpty()) {
      _anchorBox.getCenter(_anchorCenter);
      return new THREE.Vector3(_anchorCenter.x, _anchorBox.max.y + 0.25, _anchorCenter.z);
    }
    return null;
  }

  private positionOverlayElement(
    el: HTMLElement | null,
    worldPos: THREE.Vector3 | null,
  ): void {
    if (!el) return;
    if (!worldPos || !this.stationEntered) {
      el.style.visibility = 'hidden';
      return;
    }

    const vw = this.container.clientWidth || window.innerWidth;
    const vh = this.container.clientHeight || window.innerHeight;
    _projVec.copy(worldPos).project(this.camera);

    const behind = _projVec.z > 1;
    const ndcX = behind ? -_projVec.x : _projVec.x;
    const ndcY = behind ? -_projVec.y : _projVec.y;
    const sxRaw = (ndcX * 0.5 + 0.5) * vw;
    const syRaw = (-ndcY * 0.5 + 0.5) * vh;

    const sx = Math.max(18, Math.min(vw - 18, sxRaw));
    const sy = Math.max(66, Math.min(vh - 70, syRaw));

    const w = el.offsetWidth || 250;
    const h = el.offsetHeight || 110;

    const left = Math.max(10, Math.min(vw - w - 10, sx - w * 0.5));
    let top = sy - h - 14;
    let placedBelow = false;
    if (top < 60) {
      top = sy + 16;
      placedBelow = true;
    }
    top = Math.max(60, Math.min(vh - h - 18, top));

    el.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
    el.style.visibility = 'visible';

    const arrow = el.querySelector<HTMLElement>('[data-anchor-arrow]');
    if (arrow) {
      const arrowLeft = Math.max(18, Math.min(w - 18, sx - left));
      arrow.style.left = `${Math.round(arrowLeft)}px`;
      if (placedBelow) {
        arrow.style.top = '-7px';
        arrow.style.bottom = 'auto';
        arrow.style.transform = 'translateX(-50%) rotate(225deg)';
      } else {
        arrow.style.bottom = '-7px';
        arrow.style.top = 'auto';
        arrow.style.transform = 'translateX(-50%) rotate(45deg)';
      }
    }
  }

  private updateFloatingOverlays(): void {
    this.positionOverlayElement(this.mainOverlayEl, this.selectedAnchorWorld);
    this.positionOverlayElement(this.calOverlayEl, this.calibrationAnchorWorld);
  }

  public highlightEquipment(equipmentId: string | null, hitPoint?: THREE.Vector3): void {
    this.clearHighlights();
    if (!equipmentId) {
      this.selectedAnchorWorld = null;
      this.updateFloatingOverlays();
      return;
    }
    this.selectedEquipmentId = equipmentId;
    this.applyMeshHighlight(
      (obj) => obj.userData?.equipmentId === equipmentId && !obj.userData?.skipHighlight,
      0x06b6d4,
      0.78,
    );
    this.selectedAnchorWorld = this.computeEquipmentAnchorWorld(equipmentId, hitPoint);
    this.updateFloatingOverlays();
  }

  public highlightPipe(pipeId: string | null, hitPoint?: THREE.Vector3): void {
    this.clearHighlights();
    if (!pipeId) {
      this.selectedAnchorWorld = null;
      this.updateFloatingOverlays();
      return;
    }
    this.selectedPipeId = pipeId;
    this.applyMeshHighlight(
      (obj) => obj.userData?.pipeId === pipeId && !obj.userData?.skipHighlight,
      0x0891b2,
      0.86,
    );
    this.selectedAnchorWorld = this.computePipeAnchorWorld(pipeId, hitPoint);
    this.updateFloatingOverlays();
  }

  public zoomToEquipment(equipmentId: string): void {
    const baseId = equipmentId
      .replace('_gauge_glass', '')
      .replace('_float', '')
      .replace('_psv', '');
    const matchedTag = this.tags.find((t) => t.id === baseId || t.id === equipmentId);
    let target: THREE.Vector3 | null = matchedTag ? matchedTag.focusTarget.clone() : null;
    let dist = matchedTag ? matchedTag.focusDistance : 6.0;

    if (!target) {
      const box = new THREE.Box3();
      let found = false;
      this.stationRoot.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && obj.userData?.equipmentId === equipmentId) {
          box.expandByObject(obj);
          found = true;
        }
      });
      if (found) {
        target = new THREE.Vector3();
        box.getCenter(target);
        const size = new THREE.Vector3();
        box.getSize(size);
        dist = Math.max(4.5, size.length() * 2.1);
      }
    }

    if (!target) return;

    const dir = new THREE.Vector3()
      .subVectors(this.camera.position, this.controls.target)
      .normalize();
    if (dir.lengthSq() < 0.01) dir.set(0.4, 0.35, 0.85).normalize();

    const newPos = target.clone().addScaledVector(dir, dist);
    newPos.y = Math.max(1.2, newPos.y);
    this.transitionTarget = target;
    this.transitionPos = newPos;
  }

  public focusCalibrationTarget(equipmentId: string): void {
    const box = new THREE.Box3();
    let found = false;
    this.stationRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj.userData?.equipmentId === equipmentId) {
        box.expandByObject(obj);
        found = true;
      }
    });

    let target: THREE.Vector3 | null = null;
    let dist = 3.8;
    if (found) {
      target = new THREE.Vector3();
      box.getCenter(target);
      const size = new THREE.Vector3();
      box.getSize(size);
      dist = THREE.MathUtils.clamp(size.length() * 2.35, 3.2, 5.8);
    } else {
      const matchedTag = this.tags.find((t) => t.id === equipmentId);
      if (matchedTag) {
        target = matchedTag.focusTarget.clone();
        dist = Math.min(5.2, matchedTag.focusDistance);
      }
    }

    if (!target) return;

    this.highlightEquipment(equipmentId);
    // Clean front-right inspection angle so float chamber valves & controller dials face camera clearly
    const frontDir = new THREE.Vector3(1.6, 0.7, 3.6).normalize();
    const newPos = target.clone().addScaledVector(frontDir, dist);
    newPos.y = Math.max(1.0, newPos.y);
    this.transitionTarget = target;
    this.transitionPos = newPos;
  }

  private zoomToScreenPoint(clientX: number, clientY: number): void {
    const picked = this.raycastAtClientPoint(clientX, clientY);
    if (!picked.hit) return;

    const hitPoint = picked.hit.point.clone();
    if (hitPoint.y < 0.03 && hitPoint.length() > 125) return;
    hitPoint.y = Math.max(0.4, hitPoint.y);

    if (this.selectionEnabled) {
      if (picked.equipmentId) {
        this.audio.playClickSound(picked.equipmentId);
        this.highlightEquipment(picked.equipmentId, picked.hit?.point);
        this.callbacks.onSelectPipe?.(null);
        this.callbacks.onSelectEquipment?.(picked.equipmentId);
      } else if (picked.pipeInfo) {
        this.audio.playClickSound(picked.pipeInfo.id);
        this.highlightPipe(picked.pipeInfo.id, picked.hit?.point);
        this.callbacks.onSelectEquipment?.(null);
        this.callbacks.onSelectPipe?.(picked.pipeInfo);
      }
    }

    let matchedTag: EquipmentTag | null = null;
    let bestDist = 5.5;
    for (const tag of this.tags) {
      const d = tag.focusTarget.distanceTo(hitPoint);
      if (d < bestDist) {
        bestDist = d;
        matchedTag = tag;
      }
    }

    const dir = new THREE.Vector3()
      .subVectors(this.camera.position, this.controls.target)
      .normalize();
    if (dir.lengthSq() < 0.01) dir.set(0.4, 0.35, 0.85).normalize();

    const target = matchedTag ? matchedTag.focusTarget.clone() : hitPoint;
    const zoomDist = matchedTag ? matchedTag.focusDistance : 7.0;
    const newPos = target.clone().addScaledVector(dir, zoomDist);
    newPos.y = Math.max(1.2, newPos.y);

    this.transitionTarget = target;
    this.transitionPos = newPos;
    this.callbacks.onFocusTag?.(matchedTag);
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    const enableTouch = mode === 'orbit';
    this.controls.enableRotate = enableTouch;
    this.controls.enableZoom = enableTouch;
    this.controls.enablePan = enableTouch;
  }

  public getCameraMode(): CameraMode {
    return this.cameraMode;
  }

  public goToPreset(presetId: CameraPresetId): void {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    this.transitionPos = new THREE.Vector3(...preset.position);
    this.transitionTarget = new THREE.Vector3(...preset.target);
    this.callbacks.onFocusTag?.(null);
  }

  public resetCamera(): void {
    this.goToPreset('overview');
  }

  public setButtonAction(action: CameraButtonAction | null): void {
    this.activeAction = action;
    if (action) {
      this.transitionPos = null;
      this.transitionTarget = null;
    }
  }

  public stepButtonAction(action: CameraButtonAction, dt = 0.06): void {
    this.applyCameraButtonStep(action, dt);
  }

  private applyCameraButtonStep(action: CameraButtonAction, dt: number): void {
    _offset.subVectors(this.camera.position, this.controls.target);
    _spherical.setFromVector3(_offset);

    const rotSpeed = 1.35 * dt;
    const zoomSpeed = Math.max(4, _spherical.radius * 0.65) * dt;
    const panSpeed = Math.max(5, _spherical.radius * 0.55) * dt;

    switch (action) {
      case 'left':
        _spherical.theta -= rotSpeed;
        break;
      case 'right':
        _spherical.theta += rotSpeed;
        break;
      case 'up':
        _spherical.phi = Math.max(0.12, _spherical.phi - rotSpeed);
        break;
      case 'down':
        _spherical.phi = Math.min(Math.PI / 2 - 0.04, _spherical.phi + rotSpeed);
        break;
      case 'zoomIn':
        _spherical.radius = Math.max(this.controls.minDistance, _spherical.radius - zoomSpeed);
        break;
      case 'zoomOut':
        _spherical.radius = Math.min(this.controls.maxDistance, _spherical.radius + zoomSpeed);
        break;
      case 'panLeft':
      case 'panRight':
      case 'panForward':
      case 'panBack': {
        this.camera.getWorldDirection(_forward);
        _forward.y = 0;
        if (_forward.lengthSq() > 0.0001) _forward.normalize();
        _right.crossVectors(_forward, this.camera.up).normalize();

        const move = new THREE.Vector3();
        if (action === 'panLeft') move.addScaledVector(_right, -panSpeed);
        if (action === 'panRight') move.addScaledVector(_right, panSpeed);
        if (action === 'panForward') move.addScaledVector(_forward, panSpeed);
        if (action === 'panBack') move.addScaledVector(_forward, -panSpeed);

        this.controls.target.add(move);
        this.camera.position.add(move);
        return;
      }
    }

    _offset.setFromSpherical(_spherical);
    this.camera.position.copy(this.controls.target).add(_offset);
  }

  public setFlareIgnited(high: boolean, low: boolean): void {
    this.flareHandle.setIgnited(high, low);
  }

  public updateSimulation(
    updater: (prev: SimulationState) => SimulationState,
  ): void {
    this.simState = updater(this.simState);
    this.flareHandle.setIgnited(this.simState.highFlareLit, this.simState.lowFlareLit);
    this.flowVisualizer.update(this.simState, this.clock.elapsedTime, 0);
    saveSimulationState(this.simState);
    this.callbacks.onSimulationTick?.(this.simState);
  }

  public resetSimulation(): void {
    clearSavedSimulationState();
    this.simState = createInitialSimulationState();
    (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).forEach((sid) => {
      this.setSeparatorTransparent(sid, false);
    });
    this.highlightEquipment(null);
    this.flareHandle.setIgnited(this.simState.highFlareLit, this.simState.lowFlareLit);
    this.flowVisualizer.update(this.simState, this.clock.elapsedTime, 0);
    this.callbacks.onSimulationTick?.(this.simState);
  }

  public getSimulationState(): SimulationState {
    return this.simState;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      if (this.renderPaused || this.appBackgrounded || document.hidden) {
        if (this.appBackgrounded || document.hidden) {
          this.audio.setAppPaused(true);
        }
        if (this.isSoftwareGl) {
          this.frameId = window.setTimeout(tick, 180);
        } else {
          this.frameId = requestAnimationFrame(tick);
        }
        return;
      }
      const delta = Math.min(0.1, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;

      if (!this.stationEntered) {
        this.welcomeOrbitAngle += delta * 0.16;
        const orbitCenterX = -3.0;
        const orbitCenterY = 2.6;
        const orbitCenterZ = -5.0;
        const radius = 64 + Math.sin(this.welcomeOrbitAngle * 0.5) * 4;
        const camY = 21 + Math.sin(this.welcomeOrbitAngle * 0.7) * 3.5;
        this.camera.position.set(
          orbitCenterX + Math.sin(this.welcomeOrbitAngle) * radius,
          camY,
          orbitCenterZ + Math.cos(this.welcomeOrbitAngle) * radius,
        );
        this.controls.target.set(orbitCenterX, orbitCenterY, orbitCenterZ);
        this.camera.lookAt(orbitCenterX, orbitCenterY, orbitCenterZ);
      } else {
        if (this.transitionPos && this.transitionTarget) {
          const lambda = 5.5;
          this.camera.position.x = THREE.MathUtils.damp(
            this.camera.position.x,
            this.transitionPos.x,
            lambda,
            delta,
          );
          this.camera.position.y = THREE.MathUtils.damp(
            this.camera.position.y,
            this.transitionPos.y,
            lambda,
            delta,
          );
          this.camera.position.z = THREE.MathUtils.damp(
            this.camera.position.z,
            this.transitionPos.z,
            lambda,
            delta,
          );
          this.controls.target.x = THREE.MathUtils.damp(
            this.controls.target.x,
            this.transitionTarget.x,
            lambda,
            delta,
          );
          this.controls.target.y = THREE.MathUtils.damp(
            this.controls.target.y,
            this.transitionTarget.y,
            lambda,
            delta,
          );
          this.controls.target.z = THREE.MathUtils.damp(
            this.controls.target.z,
            this.transitionTarget.z,
            lambda,
            delta,
          );

          if (
            this.camera.position.distanceTo(this.transitionPos) < 0.08 &&
            this.controls.target.distanceTo(this.transitionTarget) < 0.08
          ) {
            this.camera.position.copy(this.transitionPos);
            this.controls.target.copy(this.transitionTarget);
            this.transitionPos = null;
            this.transitionTarget = null;
          }
        }

        if (this.activeAction) {
          this.applyCameraButtonStep(this.activeAction, delta);
        }

        this.controls.update();

        if (this.controls.target.y < 0.25) this.controls.target.y = 0.25;
        if (this.camera.position.y < 0.65) this.camera.position.y = 0.65;
      }

      this.simState = stepSimulation(this.simState, delta);

      if (this.stationEntered && this.simState.running) {
        const atoCvs = ['test_oil_train_cv', 'sep1_oil_train_cv', 'sep2_oil_train_cv', 'pumps_gas_cv'] as const;
        const atcCvs = ['sep_test_gas_train_cv', 'sep_1_gas_train_cv', 'sep_2_gas_train_cv'] as const;
        let maxVentSpeed = 0;
        for (const id of atoCvs) {
          const m = this.simState.cvMotion[id] ?? 0;
          if (m < -0.015) maxVentSpeed = Math.max(maxVentSpeed, Math.abs(m));
        }
        for (const id of atcCvs) {
          const m = this.simState.cvMotion[id] ?? 0;
          if (m > 0.015) maxVentSpeed = Math.max(maxVentSpeed, m);
        }
        if (maxVentSpeed > 0.015 && this.camera.position.distanceTo(this.controls.target) < 85) {
          this.audio.playCvVentSound(Math.min(1, maxVentSpeed * 3.2));
        }
      }

      this.flareHandle.setIgnited(this.simState.highFlareLit, this.simState.lowFlareLit);
      this.flowVisualizer.update(this.simState, elapsed, delta, this.isControlsDragging);
      const highCarryOver =
        this.simState.separators.sep_test.carryOverActive ||
        this.simState.separators.sep_1.carryOverActive ||
        this.simState.separators.sep_2.carryOverActive;
      const lowCarryOver = this.simState.separators.sep_3.carryOverActive;
      this.flareHandle.update(
        elapsed,
        delta,
        this.simState.highFlareLoad,
        this.simState.lowFlareLoad,
        highCarryOver,
        lowCarryOver,
      );
      this.updateFaultBeacon(elapsed);
      this.audio.updateAmbientAndAlarm(
        this.camera.position,
        this.tags,
        this.simState,
        this.stationEntered,
        elapsed,
      );

      if (!this.isControlsDragging) {
        if (this.stationEntered && elapsed - this.lastUiSyncTime >= 0.45) {
          this.lastUiSyncTime = elapsed;
          this.callbacks.onSimulationTick?.(this.simState);
        }
        if (this.stationEntered && elapsed - this.lastSaveTime >= 6.0) {
          this.lastSaveTime = elapsed;
          saveSimulationState(this.simState);
        }
      }

      this.renderer.render(this.scene, this.camera);
      this.updateFloatingOverlays();

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    this.frameId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.highlightEquipment(null);

    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('pagehide', this.onAppPause);
    window.removeEventListener('blur', this.onAppPause);
    document.removeEventListener('pause', this.onAppPause);
    window.removeEventListener('pageshow', this.onAppResume);
    window.removeEventListener('focus', this.onAppResume);
    document.removeEventListener('resume', this.onAppResume);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('dblclick', this.onDblClick);
    canvas.removeEventListener('touchend', this.onTouchEnd);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.controls.dispose();
    this.envRT.dispose();
    this.materials.dispose();
    this.audio.dispose();
    this.faultSignTexture.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      } else if ((obj as THREE.Sprite).isSprite) {
        const s = obj as THREE.Sprite;
        s.material?.dispose();
      }
    });

    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
