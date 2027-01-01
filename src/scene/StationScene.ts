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
  operatePlcControl,
  operateSwitchgearControl,
  PlcAction,
  saveSimulationState,
  setPowerStationBreaker,
  setRuhrModeSelector,
  stepSimulation,
} from '../simulation/stationSimulation';
import {
  SWITCHGEAR_BAYS,
  SWITCHGEAR_ITEMS,
  SwitchgearItemInfo,
} from '../data/switchgearCatalog';
import { SwitchgearRoomHandles } from './switchgearBuilder';
import {
  drawPlcMonitorTexture,
  drawPowerStationFeederPanelTexture,
  TankPumpsDynamicHandles,
} from './tankPumpsBuilder';
import {
  buildClockFallbackAtmosphere,
  LiveAtmosphereState,
} from '../services/liveWeather';
import { CelestialSkyHandle, createCelestialSky } from './celestialSky';
import {
  createRealisticClouds,
  createSoftMistTexture,
  RealisticCloudsHandle,
} from './realisticClouds';
import {
  ActiveFaultScenario,
  CameraMode,
  CameraPreset,
  CameraPresetId,
  EquipmentTag,
  FluidType,
  PipeSelectionInfo,
  SeparatorId,
  SimulationState,
  SwitchgearBayId,
  VerificationResult,
} from './types';

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    labelAr: 'المحطة كاملة',
    position: [18, 128, 325],
    target: [10, 4, 78],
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
    position: [-20, 11, -3],
    target: [-31.5, 1.0, -20],
  },
  {
    id: 'pumps_sump',
    labelAr: 'المضخات والمعدة',
    position: [42, 11, 18],
    target: [31.2, 1.2, 5.2],
  },
  {
    id: 'metering',
    labelAr: 'منظومة العدادات',
    position: [16, 8, -36],
    target: [6, 1.4, -48],
  },
  {
    id: 'tank_pumps',
    labelAr: 'مضخات الخزانات',
    position: [52, 16, 194],
    target: [77, 1.8, 194],
  },
  {
    id: 'flow_tanks',
    labelAr: 'الخزانات',
    position: [104, 24, 232],
    target: [104, 4.8, 194],
  },
  {
    id: 'power_station',
    labelAr: 'باور ستيشن',
    position: [2, 16, 184],
    target: [2, 3.0, 150],
  },
  {
    id: 'inst_building',
    labelAr: 'بناية الدقيقة',
    position: [40, 14, 176],
    target: [40, 4.0, 150],
  },
  {
    id: 'electrical_air',
    labelAr: 'الكهرباء والهواء',
    position: [-36, 15, 60],
    target: [-52, 1.6, 42],
  },
  {
    id: 'flare',
    labelAr: 'الفلير وعازل الماء',
    position: [18, 24, -64],
    target: [39.5, 10, -90],
  },
  {
    id: 'entrance_gate',
    labelAr: 'بوابة الدخول',
    position: [-168, 10, 174],
    target: [-145, 2.2, 166],
  },
  {
    id: 'muster_point',
    labelAr: 'نقطة التجمع',
    position: [-102, 10, 198],
    target: [-114, 1.8, 182],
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
  onEmptyClick?: () => void;
  onSimulationTick?: (sim: SimulationState) => void;
  onContextLost?: (lost: boolean) => void;
  onInsideElecChange?: (inside: boolean, bayId: SwitchgearBayId) => void;
  onInspectSwitchgearItem?: (info: SwitchgearItemInfo | null, warning?: string | null) => void;
  onRequestElecBuildingDialog?: () => void;
  onOpenRuhrModal?: () => void;
  onRequestInstBuildingDialog?: () => void;
  onInsidePlcChange?: (inside: boolean) => void;
  onOpenPlcModal?: () => void;
  onOpenUpsModal?: () => void;
  onInsidePowerStationChange?: (inside: boolean) => void;
  onOpenPowerStationPanel?: () => void;
}

const _offset = new THREE.Vector3();
const _spherical = new THREE.Spherical();
const _forward = new THREE.Vector3();
const _panMove = new THREE.Vector3();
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
  private activeTouchIds = new Set<number>();
  private multiTouchGesture = false;
  private lastTapTime = 0;
  private lastTapPos = { x: 0, y: 0 };
  private lastHoverCheck = 0;
  private selectionEnabled = true;
  private stationEntered = false;
  private welcomeOrbitAngle = 0.65;
  private appBackgrounded = false;
  private renderPaused = false;
  private reportPinEls = new Map<string, HTMLElement>();
  private reportPinAnchors = new Map<string, THREE.Vector3>();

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
  private sgAnchorWorld: THREE.Vector3 | null = null;
  private ruhrStepAnchorWorld: THREE.Vector3 | null = null;
  private mainOverlayEl: HTMLElement | null = null;
  private calOverlayEl: HTMLElement | null = null;
  private sgItemOverlayEl: HTMLElement | null = null;
  private ruhrStepOverlayEl: HTMLElement | null = null;
  private separatorHandles: DynamicStationHandles['separators'];
  private elecExteriorShell?: THREE.Group;
  private elecRoom?: SwitchgearRoomHandles;
  private elecPickableMeshes: THREE.Object3D[] = [];
  private insideElecBuilding = false;
  private activeElecBay: SwitchgearBayId = 'overview';
  private instExteriorShell?: THREE.Group;
  private tankPumpsDynamic?: TankPumpsDynamicHandles;
  private plcPickableMeshes: THREE.Object3D[] = [];
  private insidePlcBuilding = false;
  private psPickableMeshes: THREE.Object3D[] = [];
  private insidePowerStation = false;
  private lastPlcCanvasSync = -10;
  private lastPsCanvasSync = -10;
  private outdoorSavedPos = new THREE.Vector3(6, 44, 92);
  private outdoorSavedTarget = new THREE.Vector3(-2, 2.0, -4);
  private longPressTimer: number | null = null;
  private longPressFired = false;

  // Live weather & time-of-day atmosphere objects
  private atmosphereState: LiveAtmosphereState = buildClockFallbackAtmosphere();
  private exteriorEnvIntensity = 0.9;
  private realisticClouds: RealisticCloudsHandle | null = null;
  private fogBank?: THREE.InstancedMesh;
  private fogTex?: THREE.CanvasTexture;
  private fogSeeds: { x: number; y: number; z: number; sx: number; sy: number; sz: number; speed: number }[] = [];
  private rainLines?: THREE.LineSegments;
  private dustPoints?: THREE.Points;
  private celestialSky: CelestialSkyHandle | null = null;
  private nextLightningAt = 0;
  private lightningFlashUntil = 0;
  private readonly scratchDummy = new THREE.Object3D();
  private autosavePaused = false;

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
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isTouchDevice ? 1.0 : 1.5),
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
    this.scene.fog = new THREE.FogExp2(0xe6d4b5, 0.00068);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = this.exteriorEnvIntensity;
    pmrem.dispose();

    const aspect = Math.max(0.5, container.clientWidth / Math.max(1, container.clientHeight));
    this.camera = new THREE.PerspectiveCamera(48, aspect, 0.25, 2000);
    const initial = CAMERA_PRESETS[0];
    this.camera.position.set(...initial.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...initial.target);
    this.controls.enabled = false;
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.zoomToCursor = true;
    this.controls.keyPanSpeed = 18;
    this.applyOutdoorControlTuning();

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
    const d = 180;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 420;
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
    this.elecExteriorShell = built.dynamicHandles.elecExteriorShell;
    this.elecRoom = built.dynamicHandles.elecRoom;
    this.instExteriorShell = built.dynamicHandles.instExteriorShell;
    this.tankPumpsDynamic = built.dynamicHandles.tankPumpsDynamic;
    this.verificationReport = built.verificationReport;

    this.pickableMeshes = [];
    this.stationRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        if (this.resolveEquipmentId(obj) || this.resolvePipeInfo(obj)) {
          this.pickableMeshes.push(obj);
        }
      }
    });

    this.elecPickableMeshes = [];
    if (this.elecRoom) {
      this.elecRoom.interiorGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && typeof obj.userData?.sgControlId === 'string') {
          this.elecPickableMeshes.push(obj);
        }
      });
    }

    this.plcPickableMeshes = [];
    if (this.tankPumpsDynamic?.plcRoom) {
      this.tankPumpsDynamic.plcRoom.interiorGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && (obj.userData?.plcMonitor || obj.userData?.plcUps)) {
          this.plcPickableMeshes.push(obj);
        }
      });
    }

    this.psPickableMeshes = [];
    if (this.tankPumpsDynamic?.powerStationRoom) {
      drawPowerStationFeederPanelTexture(
        this.tankPumpsDynamic.powerStationRoom.feederPanelCtx,
        this.simState,
      );
      this.tankPumpsDynamic.powerStationRoom.feederPanelTex.needsUpdate = true;
      this.stationRoot.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && obj.userData?.psFeederPanel) {
          this.psPickableMeshes.push(obj);
        }
      });
    }

    this.initWeatherObjects();
    this.celestialSky = createCelestialSky(this.scene, this.isSoftwareGl);
    this.realisticClouds = createRealisticClouds(this.scene, this.isSoftwareGl);

    this.flowVisualizer = new StationFlowVisualizer(
      this.stationRoot,
      built.dynamicHandles,
      this.isSoftwareGl,
    );
    this.flowVisualizer.update(this.simState, 0, 0);
    this.applyAtmosphere(this.atmosphereState);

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
      if (this.insideElecBuilding) {
        this.insideElecBuilding = false;
        this.activeElecBay = 'overview';
        if (this.elecRoom) {
          this.elecRoom.setHighlightedControl(null);
          this.elecRoom.interiorGroup.visible = false;
        }
        if (this.elecExteriorShell) this.elecExteriorShell.visible = true;
        this.camera.fov = 48;
        this.camera.updateProjectionMatrix();
        this.applyOutdoorControlTuning();
        this.scene.environmentIntensity = this.exteriorEnvIntensity;
        this.clearLongPress();
        this.callbacks.onInspectSwitchgearItem?.(null, null);
        this.callbacks.onInsideElecChange?.(false, 'overview');
      }
      if (this.insidePlcBuilding) {
        this.insidePlcBuilding = false;
        if (this.tankPumpsDynamic?.plcRoom) {
          this.tankPumpsDynamic.plcRoom.interiorGroup.visible = false;
        }
        if (this.instExteriorShell) this.instExteriorShell.visible = true;
        this.camera.fov = 48;
        this.camera.updateProjectionMatrix();
        this.applyOutdoorControlTuning();
        this.scene.environmentIntensity = this.exteriorEnvIntensity;
        this.callbacks.onInsidePlcChange?.(false);
      }
      if (this.insidePowerStation) {
        this.insidePowerStation = false;
        if (this.tankPumpsDynamic?.powerStationRoom) {
          this.tankPumpsDynamic.powerStationRoom.interiorLight.intensity = 0;
        }
        this.camera.fov = 48;
        this.camera.updateProjectionMatrix();
        this.applyOutdoorControlTuning();
        this.scene.environmentIntensity = this.exteriorEnvIntensity;
        this.callbacks.onInsidePowerStationChange?.(false);
      }
      this.transitionPos = null;
      this.transitionTarget = null;
      this.welcomeOrbitAngle = Math.atan2(
        this.camera.position.x - (-3),
        this.camera.position.z - (-5),
      );
    }
  }

  public isInsideElectricalRoom(): boolean {
    return this.insideElecBuilding;
  }

  private getIndoorOverviewCamera(): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const fovRad = THREE.MathUtils.degToRad(62);
    const aspect = Math.max(0.42, this.camera.aspect);
    // 9 columns total width 7.92m -> half-width + margin 4.4m fits full cabinet in portrait & landscape
    const dist = THREE.MathUtils.clamp(4.4 / (Math.tan(fovRad * 0.5) * aspect), 6.0, 12.6);
    return {
      pos: new THREE.Vector3(-45.0, 1.52, -4.57 + dist),
      target: new THREE.Vector3(-45.0, 1.38, -4.57),
    };
  }

  public enterElectricalRoom(): void {
    if (!this.elecRoom || this.insideElecBuilding) return;
    if (this.insidePowerStation) this.exitPowerStation();
    if (this.insidePlcBuilding) this.exitPlcRoom();
    this.outdoorSavedPos.copy(this.camera.position);
    this.outdoorSavedTarget.copy(this.controls.target);

    this.insideElecBuilding = true;
    this.activeElecBay = 'overview';
    if (this.elecExteriorShell) this.elecExteriorShell.visible = false;
    this.elecRoom.interiorGroup.visible = true;
    this.elecRoom.update(this.simState, this.clock.elapsedTime);
    this.scene.environmentIntensity = 0.95;

    this.highlightEquipment(null);
    this.sgAnchorWorld = null;
    this.callbacks.onSelectPipe?.(null);
    this.callbacks.onSelectEquipment?.(null);
    this.callbacks.onInspectSwitchgearItem?.(null, null);

    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();

    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.135;
    this.controls.rotateSpeed = 1.0;
    this.controls.panSpeed = 1.35;
    this.controls.zoomSpeed = 1.4;
    this.controls.minDistance = 0.65;
    this.controls.maxDistance = 13.8;
    this.controls.minPolarAngle = 0.55;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
    this.controls.screenSpacePanning = true;
    this.controls.touches = {
      ONE: THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    this.zoomToSwitchgearBay('overview');
    this.callbacks.onInsideElecChange?.(true, 'overview');
    this.updateFloatingOverlays();
  }

  public exitElectricalRoom(): void {
    if (!this.insideElecBuilding) return;
    this.clearLongPress();
    this.insideElecBuilding = false;
    this.activeElecBay = 'overview';
    this.sgAnchorWorld = null;
    if (this.elecRoom) {
      this.elecRoom.setHighlightedControl(null);
      this.elecRoom.interiorGroup.visible = false;
    }
    if (this.elecExteriorShell) this.elecExteriorShell.visible = true;

    this.camera.fov = 48;
    this.camera.updateProjectionMatrix();

    this.applyOutdoorControlTuning();
    this.scene.environmentIntensity = this.exteriorEnvIntensity;

    this.callbacks.onInspectSwitchgearItem?.(null, null);
    this.transitionPos = this.outdoorSavedPos.clone();
    this.transitionTarget = this.outdoorSavedTarget.clone();
    this.callbacks.onInsideElecChange?.(false, 'overview');
    this.updateFloatingOverlays();
  }

  public zoomToSwitchgearBay(bayId: SwitchgearBayId): void {
    const meta = SWITCHGEAR_BAYS.find((b) => b.id === bayId) ?? SWITCHGEAR_BAYS[0];
    this.activeElecBay = meta.id;
    if (meta.id === 'overview') {
      const ov = this.getIndoorOverviewCamera();
      this.transitionPos = ov.pos;
      this.transitionTarget = ov.target;
    } else {
      this.transitionPos = new THREE.Vector3(...meta.cameraPos);
      this.transitionTarget = new THREE.Vector3(...meta.cameraTarget);
    }
    this.callbacks.onInsideElecChange?.(true, meta.id);
  }

  public zoomIndoorBy(factor: number): void {
    if (!this.insideElecBuilding) return;
    _offset.subVectors(this.camera.position, this.controls.target);
    const curLen = Math.max(0.65, _offset.length());
    const nextLen = THREE.MathUtils.clamp(curLen * factor, 0.65, 13.8);
    _offset.normalize().multiplyScalar(nextLen);
    const nextPos = this.controls.target.clone().add(_offset);
    nextPos.x = THREE.MathUtils.clamp(nextPos.x, -50.2, -39.8);
    nextPos.y = THREE.MathUtils.clamp(nextPos.y, 0.55, 3.85);
    nextPos.z = THREE.MathUtils.clamp(nextPos.z, -4.2, 9.2);
    this.transitionPos = nextPos;
    this.transitionTarget = this.controls.target.clone();
  }

  public setHighlightedSgControl(controlId: string | null): void {
    this.elecRoom?.setHighlightedControl(controlId);
  }

  public focusAndInspectSgControl(targetId: string): void {
    const item = SWITCHGEAR_ITEMS[targetId];
    if (item) {
      this.zoomToSwitchgearBay(item.bayId);
      this.elecRoom?.setHighlightedControl(item.id);
      this.sgAnchorWorld = this.elecRoom?.getControlWorldPosition(item.id) ?? null;
      this.callbacks.onInspectSwitchgearItem?.(item, null);
      this.updateFloatingOverlays();
      return;
    }
    this.zoomToSwitchgearBay(targetId as SwitchgearBayId);
    this.elecRoom?.setHighlightedControl(null);
    this.sgAnchorWorld = null;
    this.callbacks.onInspectSwitchgearItem?.(null, null);
    this.updateFloatingOverlays();
  }

  public isInsidePlcRoom(): boolean {
    return this.insidePlcBuilding;
  }

  public enterPlcRoom(): void {
    const plcRoom = this.tankPumpsDynamic?.plcRoom;
    if (!plcRoom || this.insidePlcBuilding) return;
    if (this.insideElecBuilding) this.exitElectricalRoom();
    if (this.insidePowerStation) this.exitPowerStation();

    this.outdoorSavedPos.copy(this.camera.position);
    this.outdoorSavedTarget.copy(this.controls.target);

    this.insidePlcBuilding = true;
    if (this.instExteriorShell) this.instExteriorShell.visible = false;
    plcRoom.interiorGroup.visible = true;
    drawPlcMonitorTexture(plcRoom.monitorCtx, this.simState);
    plcRoom.monitorTex.needsUpdate = true;
    this.scene.environmentIntensity = 0.95;

    this.highlightEquipment(null);
    this.callbacks.onSelectPipe?.(null);
    this.callbacks.onSelectEquipment?.(null);

    this.camera.fov = 60;
    this.camera.updateProjectionMatrix();
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.135;
    this.controls.rotateSpeed = 1.05;
    this.controls.panSpeed = 1.4;
    this.controls.zoomSpeed = 1.45;
    this.controls.minDistance = 0.9;
    this.controls.maxDistance = 6.6;
    this.controls.minPolarAngle = 0.58;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.screenSpacePanning = true;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    // Inst building centered at (40.0, 150.0): frame dual-monitor desk (right), grey PLC panel (left) & black APC UPS
    this.transitionPos = new THREE.Vector3(40.15, 5.45, 153.55);
    this.transitionTarget = new THREE.Vector3(40.0, 4.95, 149.45);
    this.callbacks.onInsidePlcChange?.(true);
    this.updateFloatingOverlays();
  }

  public exitPlcRoom(): void {
    if (!this.insidePlcBuilding) return;
    this.insidePlcBuilding = false;
    if (this.tankPumpsDynamic?.plcRoom) {
      this.tankPumpsDynamic.plcRoom.interiorGroup.visible = false;
    }
    if (this.instExteriorShell) this.instExteriorShell.visible = true;

    this.camera.fov = 48;
    this.camera.updateProjectionMatrix();
    this.applyOutdoorControlTuning();
    this.scene.environmentIntensity = this.exteriorEnvIntensity;

    this.transitionPos = this.outdoorSavedPos.clone();
    this.transitionTarget = this.outdoorSavedTarget.clone();
    this.callbacks.onInsidePlcChange?.(false);
    this.updateFloatingOverlays();
  }

  public isInsidePowerStation(): boolean {
    return this.insidePowerStation;
  }

  public enterPowerStation(): void {
    const psRoom = this.tankPumpsDynamic?.powerStationRoom;
    if (!psRoom || this.insidePowerStation) return;
    if (this.insideElecBuilding) this.exitElectricalRoom();
    if (this.insidePlcBuilding) this.exitPlcRoom();

    this.outdoorSavedPos.copy(this.camera.position);
    this.outdoorSavedTarget.copy(this.controls.target);

    this.insidePowerStation = true;
    psRoom.interiorLight.intensity = 28;
    drawPowerStationFeederPanelTexture(psRoom.feederPanelCtx, this.simState);
    psRoom.feederPanelTex.needsUpdate = true;
    this.scene.environmentIntensity = 0.9;

    this.highlightEquipment(null);
    this.callbacks.onSelectPipe?.(null);
    this.callbacks.onSelectEquipment?.(null);

    this.camera.fov = 58;
    this.camera.updateProjectionMatrix();
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.135;
    this.controls.rotateSpeed = 1.0;
    this.controls.panSpeed = 1.35;
    this.controls.zoomSpeed = 1.4;
    this.controls.minDistance = 1.1;
    this.controls.maxDistance = 7.5;
    this.controls.minPolarAngle = 0.6;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.screenSpacePanning = true;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    // Power Station centered at (2.0, 150.0); Feeder panel on switchgear bay #3 at (-0.475, 1.62, 148.66)
    this.transitionPos = new THREE.Vector3(-0.475, 2.0, 152.35);
    this.transitionTarget = new THREE.Vector3(-0.475, 1.68, 148.66);
    this.callbacks.onInsidePowerStationChange?.(true);
    this.updateFloatingOverlays();
  }

  public exitPowerStation(): void {
    if (!this.insidePowerStation) return;
    this.insidePowerStation = false;
    if (this.tankPumpsDynamic?.powerStationRoom) {
      this.tankPumpsDynamic.powerStationRoom.interiorLight.intensity = 0;
    }

    this.camera.fov = 48;
    this.camera.updateProjectionMatrix();
    this.applyOutdoorControlTuning();
    this.scene.environmentIntensity = this.exteriorEnvIntensity;

    this.transitionPos = this.outdoorSavedPos.clone();
    this.transitionTarget = this.outdoorSavedTarget.clone();
    this.callbacks.onInsidePowerStationChange?.(false);
    this.updateFloatingOverlays();
  }

  public operatePlc(action: PlcAction): string | null {
    const { next, blockedReason } = operatePlcControl(this.simState, action);
    this.simState = next;
    this.flowVisualizer.update(this.simState, this.clock.elapsedTime, 0);
    if (this.tankPumpsDynamic?.plcRoom) {
      drawPlcMonitorTexture(this.tankPumpsDynamic.plcRoom.monitorCtx, this.simState);
      this.tankPumpsDynamic.plcRoom.monitorTex.needsUpdate = true;
    }
    saveSimulationState(this.simState);
    this.callbacks.onSimulationTick?.(this.simState);
    this.audio.playUiClickSound();
    return blockedReason ?? null;
  }

  public togglePowerStationBreaker(): void {
    this.simState = setPowerStationBreaker(
      this.simState,
      !this.simState.powerStationBreakerClosed,
    );
    this.flowVisualizer.update(this.simState, this.clock.elapsedTime, 0);
    if (this.tankPumpsDynamic?.plcRoom) {
      drawPlcMonitorTexture(this.tankPumpsDynamic.plcRoom.monitorCtx, this.simState);
      this.tankPumpsDynamic.plcRoom.monitorTex.needsUpdate = true;
    }
    saveSimulationState(this.simState);
    this.callbacks.onSimulationTick?.(this.simState);
    this.audio.playClickSound('power_station');
  }

  public clearSgAnchor(): void {
    this.sgAnchorWorld = null;
    this.elecRoom?.setHighlightedControl(null);
    this.updateFloatingOverlays();
  }

  public clearMainAnchor(): void {
    this.selectedAnchorWorld = null;
    this.updateFloatingOverlays();
  }

  public operateSwitchgear(controlId: string): string | null {
    const { next, blockedReason } = operateSwitchgearControl(this.simState, controlId);
    this.simState = next;
    this.flowVisualizer.update(this.simState, this.clock.elapsedTime, 0);
    this.elecRoom?.update(this.simState, this.clock.elapsedTime);
    saveSimulationState(this.simState);
    this.callbacks.onSimulationTick?.(this.simState);
    this.audio.playClickSound(controlId);
    return blockedReason ?? null;
  }

  public setRuhrMode(mode: '2' | '0' | '1'): void {
    this.simState = setRuhrModeSelector(this.simState, mode);
    this.flowVisualizer.update(this.simState, this.clock.elapsedTime, 0);
    this.elecRoom?.update(this.simState, this.clock.elapsedTime);
    saveSimulationState(this.simState);
    this.callbacks.onSimulationTick?.(this.simState);
    this.audio.playClickSound('ruhr_mode_selector');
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
      h2s_pump_leak: { ar: 'خطر: تسرب غاز H₂S السام', en: 'H2S TOXIC LEAK · EVACUATE' },
      gauge_warn_sep_test: { ar: 'تحذير: أغلق صمامي المبين!', en: 'CLOSE GAUGE ISOLATION VALVES' },
      gauge_warn_sep_1: { ar: 'تحذير: أغلق صمامي المبين!', en: 'CLOSE GAUGE ISOLATION VALVES' },
      gauge_warn_sep_2: { ar: 'تحذير: أغلق صمامي المبين!', en: 'CLOSE GAUGE ISOLATION VALVES' },
      gauge_warn_sep_3: { ar: 'تحذير: أغلق صمامي المبين!', en: 'CLOSE GAUGE ISOLATION VALVES' },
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
    const gaugeWarnSep = (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).find(
      (sid) => this.simState.separators[sid].gaugeGlassDrainWarningActive,
    );
    const carrySep = (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).find(
      (sid) => this.simState.separators[sid].carryOverActive,
    );
    const emptySep = (['sep_test', 'sep_1', 'sep_2', 'sep_3'] as SeparatorId[]).find(
      (sid) => this.simState.separators[sid].emptyAlarmActive,
    );

    let alertKey = 'none';
    if (active !== 'none' && !this.simState.faultResolvedReport) {
      alertKey = active;
    } else if (gaugeWarnSep) {
      alertKey = `gauge_warn_${gaugeWarnSep}`;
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
    } else if (alertKey === 'gauge_warn_sep_test') {
      this.faultBeaconGroup.position.set(-22.1, 3.2 + bob, 1.9);
    } else if (alertKey === 'gauge_warn_sep_1') {
      this.faultBeaconGroup.position.set(-10.1, 3.2 + bob, 1.9);
    } else if (alertKey === 'gauge_warn_sep_2') {
      this.faultBeaconGroup.position.set(1.9, 3.2 + bob, 1.9);
    } else if (alertKey === 'gauge_warn_sep_3') {
      this.faultBeaconGroup.position.set(13.9, 7.6 + bob, 1.9);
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
      this.faultBeaconGroup.position.set(-48.5, 5.2 + bob, 29.5);
    } else if (alertKey === 'air_loss') {
      this.faultBeaconGroup.position.set(-56.5, 4.6 + bob, 29.5);
    } else if (alertKey === 'h2s_pump_leak') {
      this.faultBeaconGroup.position.set(31.2, 3.2 + bob, 2.6);
    } else {
      this.faultBeaconGroup.position.set(-34.2, 4.6 + bob, 5.0);
    }

    const pulse = 1 + Math.sin(elapsed * 7) * 0.22;
    this.faultBeaconRing.scale.set(pulse, pulse, 1);
    this.faultBeaconDiamond.rotation.y = elapsed * 2.4;
  }

  private initWeatherObjects(): void {
    // 1) Low-lying drifting ground fog mist sheets (soft radial texture, zero sphere silhouettes)
    const dummy = new THREE.Object3D();
    const fogPuffCount = this.isSoftwareGl ? 18 : 30;
    const fogGeo = new THREE.PlaneGeometry(1, 1);
    fogGeo.rotateX(-Math.PI / 2);
    this.fogTex = createSoftMistTexture();
    const fogMat = new THREE.MeshBasicMaterial({
      color: 0xd8e2ec,
      map: this.fogTex,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.fogBank = new THREE.InstancedMesh(fogGeo, fogMat, fogPuffCount);
    this.fogBank.frustumCulled = false;
    this.fogBank.visible = false;
    for (let i = 0; i < fogPuffCount; i++) {
      const seed = {
        x: -160 + ((i * 83) % 340),
        y: 1.2 + (i % 5) * 1.15,
        z: -120 + ((i * 97) % 340),
        sx: 52 + (i % 4) * 22,
        sy: 1,
        sz: 42 + (i % 5) * 18,
        speed: 1.1 + (i % 3) * 0.55,
      };
      this.fogSeeds.push(seed);
      dummy.position.set(seed.x, seed.y, seed.z);
      dummy.rotation.set(0, (i * 0.9) % (Math.PI * 2), 0);
      dummy.scale.set(seed.sx, seed.sy, seed.sz);
      dummy.updateMatrix();
      this.fogBank.setMatrixAt(i, dummy.matrix);
    }
    this.fogBank.instanceMatrix.needsUpdate = true;
    this.scene.add(this.fogBank);

    // 2) Rain streaks centered around active view
    const dropCount = this.isSoftwareGl ? 180 : 420;
    const rainPos = new Float32Array(dropCount * 6);
    for (let i = 0; i < dropCount; i++) {
      const rx = (Math.random() - 0.5) * 140;
      const ry = Math.random() * 48;
      const rz = (Math.random() - 0.5) * 140;
      rainPos[i * 6] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx - 0.12;
      rainPos[i * 6 + 4] = ry - 1.35;
      rainPos[i * 6 + 5] = rz + 0.08;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.55,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // 3) Desert dust storm haze particles
    const dustCount = this.isSoftwareGl ? 120 : 280;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = -160 + Math.random() * 340;
      dustPos[i * 3 + 1] = 0.5 + Math.random() * 14;
      dustPos[i * 3 + 2] = -120 + Math.random() * 340;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xd6b07a,
      size: 0.55,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.dustPoints.visible = false;
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);
  }

  public applyAtmosphere(atmo: LiveAtmosphereState): void {
    this.atmosphereState = atmo;
    const isNight = !atmo.isDay && atmo.dayPhase === 'night';
    const isTwilight = atmo.dayPhase === 'dawn' || atmo.dayPhase === 'dusk';
    this.nightMode = isNight || isTwilight;

    const w = atmo.weather;
    const isWet = w === 'rain' || w === 'storm';
    const isOvercast = w === 'cloudy' || w === 'rain' || w === 'storm' || w === 'fog';
    const isDust = w === 'dust';

    // Sky & fog color
    let skyHex = 0xe6d4b5;
    let fogDensity = 0.00068;
    if (isNight) {
      skyHex =
        w === 'storm'
          ? 0x010308
          : w === 'fog'
            ? 0x0b121e
            : isOvercast
              ? 0x03060d
              : 0x02040a;
      fogDensity =
        w === 'fog'
          ? 0.0115
          : w === 'storm'
            ? 0.0068
            : isWet
              ? 0.0052
              : 0.0032;
    } else if (isTwilight) {
      skyHex =
        w === 'fog'
          ? 0x9aa3ad
          : atmo.dayPhase === 'dawn'
            ? 0xd99b7e
            : 0xc06c5c;
      fogDensity = w === 'fog' ? 0.0105 : isWet ? 0.0044 : 0.0024;
    } else if (isDust) {
      skyHex = 0xd4a973;
      fogDensity = 0.0085;
    } else if (w === 'fog') {
      skyHex = 0xc5ced9;
      fogDensity = 0.0125;
    } else if (isWet) {
      skyHex = 0x7b8ea3;
      fogDensity = w === 'storm' ? 0.0052 : 0.0036;
    } else if (w === 'cloudy') {
      skyHex = 0xbac7d6;
      fogDensity = 0.0022;
    } else {
      skyHex = 0xe6d4b5;
      fogDensity = 0.00068;
    }

    this.scene.background = new THREE.Color(skyHex);
    this.scene.fog = new THREE.FogExp2(skyHex, fogDensity);

    // Sun / Moon arc from local hour (sunrise ~6, noon ~12, sunset ~18)
    const hr = atmo.localHour;
    if (atmo.isDay) {
      const dayProgress = THREE.MathUtils.clamp((hr - 6) / 12, 0.04, 0.96);
      const elev = Math.sin(dayProgress * Math.PI);
      const az = (dayProgress - 0.5) * Math.PI * 0.9;
      this.sunLight.position.set(
        Math.sin(az) * 78,
        14 + elev * 64,
        Math.cos(az) * 52,
      );
    } else {
      this.sunLight.position.set(-38, 48, 32);
    }

    // Lighting intensities, colors & IBL environment intensity
    if (isNight) {
      this.hemiLight.color.setHex(w === 'fog' ? 0x26354a : 0x162238);
      this.hemiLight.groundColor.setHex(0x04070e);
      this.hemiLight.intensity =
        w === 'storm' ? 0.05 : w === 'fog' ? 0.11 : isWet ? 0.06 : 0.09;
      this.sunLight.color.setHex(0x4b6fa8);
      this.sunLight.intensity =
        w === 'storm' ? 0.04 : w === 'fog' ? 0.08 : isOvercast ? 0.05 : 0.09;
      this.rimLight.intensity = w === 'storm' || isWet ? 0.02 : 0.04;
      this.exteriorEnvIntensity =
        w === 'storm' ? 0.03 : w === 'fog' ? 0.06 : isOvercast ? 0.04 : 0.07;
      this.renderer.toneMappingExposure =
        w === 'storm' ? 0.66 : w === 'fog' ? 0.74 : 0.72;
      this.materials.buildingWindow.emissiveIntensity = 2.6;
    } else if (isTwilight) {
      this.hemiLight.color.setHex(0xfda4af);
      this.hemiLight.groundColor.setHex(0x7c5840);
      this.hemiLight.intensity = 0.44;
      this.sunLight.color.setHex(0xff9e6d);
      this.sunLight.intensity = isOvercast ? 0.52 : 1.18;
      this.rimLight.intensity = 0.25;
      this.exteriorEnvIntensity = 0.30;
      this.renderer.toneMappingExposure = 0.94;
      this.materials.buildingWindow.emissiveIntensity = 1.15;
    } else if (isWet || w === 'cloudy' || w === 'fog') {
      this.hemiLight.color.setHex(0xcbd5e1);
      this.hemiLight.groundColor.setHex(0x6b6760);
      this.hemiLight.intensity = w === 'fog' ? 0.56 : 0.62;
      this.sunLight.color.setHex(0xe2e8f0);
      this.sunLight.intensity = w === 'storm' ? 0.62 : w === 'fog' ? 0.85 : 1.15;
      this.rimLight.intensity = 0.34;
      this.exteriorEnvIntensity = w === 'fog' ? 0.42 : 0.55;
      this.renderer.toneMappingExposure = 0.96;
      this.materials.buildingWindow.emissiveIntensity = w === 'storm' ? 0.75 : w === 'fog' ? 0.38 : 0.15;
    } else if (isDust) {
      this.hemiLight.color.setHex(0xfde68a);
      this.hemiLight.groundColor.setHex(0xa88255);
      this.hemiLight.intensity = 0.58;
      this.sunLight.color.setHex(0xfbbf24);
      this.sunLight.intensity = 1.25;
      this.rimLight.intensity = 0.32;
      this.exteriorEnvIntensity = 0.58;
      this.renderer.toneMappingExposure = 0.98;
      this.materials.buildingWindow.emissiveIntensity = 0.12;
    } else {
      this.hemiLight.color.setHex(0xdbeafe);
      this.hemiLight.groundColor.setHex(0xc29b68);
      this.hemiLight.intensity = 0.72;
      this.sunLight.color.setHex(0xfff1d6);
      this.sunLight.intensity = 2.15;
      this.rimLight.intensity = 0.55;
      this.exteriorEnvIntensity = 0.90;
      this.renderer.toneMappingExposure = 1.08;
      this.materials.buildingWindow.emissiveIntensity = 0.08;
    }

    if (!this.insideElecBuilding && !this.insidePlcBuilding) {
      this.scene.environmentIntensity = this.exteriorEnvIntensity;
    }

    // Wet surface specular sheen during rain/storm
    const asphaltRough = isWet ? 0.24 : 0.92;
    this.materials.asphaltPlain.roughness = asphaltRough;
    this.materials.asphaltRoadEW.roughness = asphaltRough;
    this.materials.asphaltRoadNS.roughness = asphaltRough;
    this.materials.concrete.roughness = isWet ? 0.38 : 0.92;
    this.materials.sand.roughness = isWet ? 0.68 : 0.96;

    if (this.fogBank) {
      const fMat = this.fogBank.material as THREE.MeshBasicMaterial;
      this.fogBank.visible = w === 'fog' && !this.insideElecBuilding && !this.insidePlcBuilding;
      fMat.color.setHex(isNight ? 0x1e2c40 : isTwilight ? 0xbec5cc : 0xe4ebf2);
      fMat.opacity = isNight ? 0.22 : 0.30;
    }

    if (this.rainLines) {
      this.rainLines.visible = isWet && !this.insideElecBuilding && !this.insidePlcBuilding;
    }
    if (this.dustPoints) {
      this.dustPoints.visible = isDust && !this.insideElecBuilding && !this.insidePlcBuilding;
    }

    const indoors =
      this.insideElecBuilding || this.insidePlcBuilding || this.insidePowerStation;
    this.celestialSky?.update(this.atmosphereState, this.camera.position, indoors, 0);
    this.realisticClouds?.update(this.atmosphereState, this.camera.position, indoors, 0, 0);

    // Wind vector controls windsock & H2S toxic plume drift
    this.flowVisualizer.setWind(atmo.windDeg, atmo.windSpeedMs);
  }

  public setNightMode(night: boolean): void {
    this.nightMode = night;
    this.applyAtmosphere({
      ...this.atmosphereState,
      source: 'manual',
      preset: night ? 'night' : 'day',
      dayPhase: night ? 'night' : 'day',
      isDay: !night,
      localHour: night ? 22 : 12,
      weather: 'clear',
      weatherLabelAr: night ? 'ليل صافٍ' : 'نهار مشمس',
    });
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
      this.transitionTarget = new THREE.Vector3(31.2, 2.2, 5.2);
      this.transitionPos = new THREE.Vector3(42, 11, 17);
    } else if (scenario === 'h2s_pump_leak') {
      this.transitionTarget = new THREE.Vector3(31.2, 1.4, 2.6);
      this.transitionPos = new THREE.Vector3(41, 8.5, 13);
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

  private lastResizeWidth = 0;
  private lastResizeHeight = 0;

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    const active = document.activeElement;
    const isTextInputFocused =
      active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement ||
      (active instanceof HTMLElement && active.isContentEditable);
    if (
      isTextInputFocused &&
      this.lastResizeWidth > 0 &&
      Math.abs(w - this.lastResizeWidth) <= 2
    ) {
      return;
    }
    if (
      this.lastResizeWidth > 0 &&
      this.lastResizeHeight > 0 &&
      Math.abs(w - this.lastResizeWidth) <= 2 &&
      h < this.lastResizeHeight * 0.8
    ) {
      // Guard against soft-keyboard shrink firing slightly before/after focus changes
      return;
    }
    this.lastResizeWidth = w;
    this.lastResizeHeight = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.insideElecBuilding && this.activeElecBay === 'overview') {
      const ov = this.getIndoorOverviewCamera();
      this.transitionPos = ov.pos;
      this.transitionTarget = ov.target;
    }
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

    // Probe a cross/diagonal halo so narrow valves/gauges/pipes are effortless to tap on touch
    const diag = haloPx * 0.72;
    const offsets: [number, number][] =
      haloPx >= 14
        ? [
            [haloPx, 0],
            [-haloPx, 0],
            [0, haloPx],
            [0, -haloPx],
            [diag, diag],
            [-diag, diag],
            [diag, -diag],
            [-diag, -diag],
          ]
        : [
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

  private clearLongPress(): void {
    if (this.longPressTimer !== null) {
      window.clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  private raycastIndoorAtClientPoint(clientX: number, clientY: number): THREE.Intersection | null {
    if (!this.elecRoom || this.elecPickableMeshes.length === 0) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.elecPickableMeshes, false);
    if (hits.length === 0) return null;

    // Prefer specific switch/lamp/meter proxies over background bay door proxy within 0.14m
    const firstDist = hits[0].distance;
    for (const hit of hits) {
      if (hit.distance - firstDist > 0.14) break;
      const cid = hit.object.userData?.sgControlId as string | undefined;
      if (cid && !cid.startsWith('bay_')) {
        return hit;
      }
    }
    return hits[0];
  }

  private buildBayOverviewInfo(bayId: SwitchgearBayId): SwitchgearItemInfo | null {
    const bay = SWITCHGEAR_BAYS.find((b) => b.id === bayId);
    if (!bay) return null;
    return {
      id: `bay_${bay.id}`,
      bayId: bay.id,
      nameAr: `قسم ${bay.labelAr} في لوحة التوزيع`,
      nameEn: `Switchgear Section: ${bay.labelEn}`,
      kind: 'bay',
      descriptionAr: 'جزء من خزانة التوزيع المعدنية الرئيسية (380V AC) داخل بناية الكهرباء. اضغط لمساً قصيراً للتقريب على هذا القسم.',
      effectAr: 'يمكنك تقريب القسم للتفاعل مع قواطعه وأجهزته الكهربائية.',
    };
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      this.activeTouchIds.add(e.pointerId);
      if (this.activeTouchIds.size >= 2) {
        this.multiTouchGesture = true;
        this.touchDragActive = true;
        this.pointerDownInfo = null;
        this.clearLongPress();
        return;
      }
    }
    if (!e.isPrimary) return;
    this.touchDragActive = false;
    this.pointerDownInfo = { x: e.clientX, y: e.clientY, time: performance.now() };
    this.clearLongPress();
    this.longPressFired = false;

    if (this.insideElecBuilding && this.selectionEnabled) {
      const hit = this.raycastIndoorAtClientPoint(e.clientX, e.clientY);
      if (hit) {
        const controlId = hit.object.userData?.sgControlId as string | undefined;
        const bayId = hit.object.userData?.sgBayId as SwitchgearBayId | undefined;
        if (controlId) {
          this.longPressTimer = window.setTimeout(() => {
            this.longPressTimer = null;
            if (this.disposed || !this.insideElecBuilding || !this.pointerDownInfo || this.multiTouchGesture) return;
            this.longPressFired = true;
            this.audio.playUiClickSound();
            const itemInfo =
              SWITCHGEAR_ITEMS[controlId] ??
              (bayId ? this.buildBayOverviewInfo(bayId) : null);
            this.elecRoom?.setHighlightedControl(controlId);
            this.sgAnchorWorld = this.elecRoom?.getControlWorldPosition(controlId) ?? null;
            this.callbacks.onInspectSwitchgearItem?.(itemInfo, null);
            this.updateFloatingOverlays();
          }, 420);
        }
      }
    }
  };

  private onPointerCancel = (e: PointerEvent): void => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      this.activeTouchIds.delete(e.pointerId);
      if (this.activeTouchIds.size === 0) {
        this.multiTouchGesture = false;
      }
    }
    this.clearLongPress();
    this.pointerDownInfo = null;
    this.touchDragActive = true;
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.audio.unlock();
    this.clearLongPress();
    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (isTouch) {
      this.activeTouchIds.delete(e.pointerId);
      const wasMulti = this.multiTouchGesture || this.activeTouchIds.size > 0;
      if (this.activeTouchIds.size === 0) {
        this.multiTouchGesture = false;
      }
      if (wasMulti) {
        this.pointerDownInfo = null;
        this.touchDragActive = true;
        return;
      }
    }
    if (!e.isPrimary || !this.pointerDownInfo) return;
    const dist = Math.hypot(
      e.clientX - this.pointerDownInfo.x,
      e.clientY - this.pointerDownInfo.y,
    );
    const dt = performance.now() - this.pointerDownInfo.time;
    this.pointerDownInfo = null;

    if (this.insideElecBuilding) {
      if (this.longPressFired) {
        this.longPressFired = false;
        this.touchDragActive = true;
        return;
      }
      if (dist > (isTouch ? 34 : 12) || dt > (isTouch ? 620 : 420)) {
        this.touchDragActive = true;
        return;
      }
      if (!this.selectionEnabled) return;

      const hit = this.raycastIndoorAtClientPoint(e.clientX, e.clientY);
      if (!hit) {
        this.sgAnchorWorld = null;
        this.elecRoom?.setHighlightedControl(null);
        this.callbacks.onInspectSwitchgearItem?.(null, null);
        this.updateFloatingOverlays();
        return;
      }
      const controlId = hit.object.userData?.sgControlId as string | undefined;
      const bayId = hit.object.userData?.sgBayId as SwitchgearBayId | undefined;
      if (!controlId) return;

      const distFromFront = Math.abs(this.camera.position.z - (-4.57));
      const isFarOverview = this.activeElecBay === 'overview' && distFromFront > 3.6;

      if (controlId.startsWith('bay_') || isFarOverview) {
        if (bayId) {
          this.audio.playUiClickSound();
          this.sgAnchorWorld = null;
          this.elecRoom?.setHighlightedControl(null);
          this.callbacks.onInspectSwitchgearItem?.(null, null);
          this.zoomToSwitchgearBay(bayId);
          this.updateFloatingOverlays();
        }
        return;
      }

      const item = SWITCHGEAR_ITEMS[controlId];
      if (!item) return;

      // Long-press-only rule: short tap operates controls directly without popping up details;
      // tapping the Ruhr panel header opens the Ruhr control & schematic modal directly.
      if (controlId === 'ruhr_panel_header') {
        this.audio.playUiClickSound();
        this.sgAnchorWorld = null;
        this.elecRoom?.setHighlightedControl(null);
        this.callbacks.onInspectSwitchgearItem?.(null, null);
        this.callbacks.onOpenRuhrModal?.();
        this.updateFloatingOverlays();
        return;
      }

      if (item.kind !== 'info') {
        const blockedReason = this.operateSwitchgear(controlId);
        if (blockedReason) {
          this.elecRoom?.setHighlightedControl(controlId);
          this.sgAnchorWorld =
            this.elecRoom?.getControlWorldPosition(controlId) ?? hit.point.clone();
          this.callbacks.onInspectSwitchgearItem?.(item, blockedReason);
        } else {
          this.sgAnchorWorld = null;
          this.elecRoom?.setHighlightedControl(null);
          this.callbacks.onInspectSwitchgearItem?.(null, null);
        }
      }
      this.updateFloatingOverlays();
      return;
    }

    if (this.insidePlcBuilding) {
      if (dist > (isTouch ? 18 : 10) || dt > (isTouch ? 520 : 420)) {
        this.touchDragActive = true;
        return;
      }
      if (!this.selectionEnabled || this.plcPickableMeshes.length === 0) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.plcPickableMeshes, false);
      if (hits.length > 0) {
        this.audio.playUiClickSound();
        if (hits[0].object.userData?.plcUps) {
          this.callbacks.onOpenUpsModal?.();
        } else {
          this.callbacks.onOpenPlcModal?.();
        }
      }
      return;
    }

    if (this.insidePowerStation) {
      if (dist > (isTouch ? 18 : 10) || dt > (isTouch ? 520 : 420)) {
        this.touchDragActive = true;
        return;
      }
      if (!this.selectionEnabled || this.psPickableMeshes.length === 0) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.psPickableMeshes, false);
      if (hits.length > 0) {
        this.audio.playUiClickSound();
        this.callbacks.onOpenPowerStationPanel?.();
      }
      return;
    }

    if (dist > (isTouch ? 18 : 10) || dt > (isTouch ? 540 : 440)) {
      this.touchDragActive = true;
      return;
    }
    if (!this.selectionEnabled) return;

    const picked = this.raycastAtClientPoint(e.clientX, e.clientY, isTouch ? 24 : 7);
    if (picked.equipmentId) {
      if (picked.equipmentId === 'elec_building') {
        this.audio.playClickSound('elec_building');
        this.highlightEquipment(null);
        this.selectedAnchorWorld = this.computeEquipmentAnchorWorld('elec_building');
        this.callbacks.onSelectPipe?.(null);
        this.callbacks.onSelectEquipment?.(null);
        this.updateFloatingOverlays();
        this.callbacks.onRequestElecBuildingDialog?.();
        return;
      }
      if (picked.equipmentId === 'inst_building') {
        this.audio.playClickSound('inst_building');
        this.highlightEquipment(null);
        this.selectedAnchorWorld = this.computeEquipmentAnchorWorld('inst_building');
        this.callbacks.onSelectPipe?.(null);
        this.callbacks.onSelectEquipment?.(null);
        this.updateFloatingOverlays();
        this.callbacks.onRequestInstBuildingDialog?.();
        return;
      }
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
    } else {
      this.highlightEquipment(null);
      this.selectedAnchorWorld = null;
      this.callbacks.onSelectPipe?.(null);
      this.callbacks.onSelectEquipment?.(null);
      this.callbacks.onEmptyClick?.();
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.pointerDownInfo && this.longPressTimer !== null) {
      if (Math.hypot(e.clientX - this.pointerDownInfo.x, e.clientY - this.pointerDownInfo.y) > 16) {
        this.clearLongPress();
      }
    }
    if (e.pointerType !== 'mouse' || e.buttons !== 0 || this.isControlsDragging) return;
    if (!this.selectionEnabled) {
      this.renderer.domElement.style.cursor = 'grab';
      return;
    }
    const now = performance.now();
    if (now - this.lastHoverCheck < 200) return;
    this.lastHoverCheck = now;

    if (this.insideElecBuilding) {
      const hit = this.raycastIndoorAtClientPoint(e.clientX, e.clientY);
      this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      return;
    }

    if (this.insidePlcBuilding) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.plcPickableMeshes, false);
      this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      return;
    }

    if (this.insidePowerStation) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.psPickableMeshes, false);
      this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      return;
    }

    const picked = this.raycastAtClientPoint(e.clientX, e.clientY);
    this.renderer.domElement.style.cursor =
      picked.equipmentId || picked.pipeInfo ? 'pointer' : 'grab';
  };

  private onDblClick = (e: MouseEvent): void => {
    if (this.insideElecBuilding) return;
    if (this.insidePlcBuilding) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.plcPickableMeshes, false);
      if (hits.length > 0) {
        this.audio.playUiClickSound();
        if (hits[0].object.userData?.plcUps) {
          this.callbacks.onOpenUpsModal?.();
        } else {
          this.callbacks.onOpenPlcModal?.();
        }
      }
      return;
    }
    if (this.insidePowerStation) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      if (this.raycaster.intersectObjects(this.psPickableMeshes, false).length > 0) {
        this.audio.playUiClickSound();
        this.callbacks.onOpenPowerStationPanel?.();
      }
      return;
    }
    this.zoomToScreenPoint(e.clientX, e.clientY);
  };

  private onTouchEnd = (e: TouchEvent): void => {
    if (this.insideElecBuilding) {
      this.lastTapTime = 0;
      return;
    }
    if (e.touches.length > 0 || e.changedTouches.length !== 1 || this.touchDragActive) {
      this.lastTapTime = 0;
      return;
    }
    const t = e.changedTouches[0];
    const now = performance.now();
    const dt = now - this.lastTapTime;
    const dist = Math.hypot(t.clientX - this.lastTapPos.x, t.clientY - this.lastTapPos.y);
    if (dt < 460 && dist < 56) {
      this.lastTapTime = 0;
      if (this.insidePlcBuilding) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.pointerNDC.x = ((t.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNDC.y = -((t.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointerNDC, this.camera);
        const hits = this.raycaster.intersectObjects(this.plcPickableMeshes, false);
        if (hits.length > 0) {
          this.audio.playUiClickSound();
          if (hits[0].object.userData?.plcUps) {
            this.callbacks.onOpenUpsModal?.();
          } else {
            this.callbacks.onOpenPlcModal?.();
          }
        }
      } else if (this.insidePowerStation) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.pointerNDC.x = ((t.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNDC.y = -((t.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointerNDC, this.camera);
        if (this.raycaster.intersectObjects(this.psPickableMeshes, false).length > 0) {
          this.audio.playUiClickSound();
          this.callbacks.onOpenPowerStationPanel?.();
        }
      } else {
        this.zoomToScreenPoint(t.clientX, t.clientY, 24);
      }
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
    canvas.addEventListener('pointercancel', this.onPointerCancel);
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

  public bindIndoorOverlayRefs(
    sgItemEl: HTMLElement | null,
    ruhrStepEl: HTMLElement | null,
  ): void {
    this.sgItemOverlayEl = sgItemEl;
    this.ruhrStepOverlayEl = ruhrStepEl;
    this.updateFloatingOverlays();
  }

  public setReportPinElements(
    entries: Array<{ targetId: string; el: HTMLElement | null }>,
  ): void {
    this.reportPinEls.clear();
    this.reportPinAnchors.clear();
    for (const entry of entries) {
      if (!entry.el || !entry.targetId) continue;
      const anchor = this.computeEquipmentAnchorWorld(entry.targetId);
      if (!anchor) {
        entry.el.style.visibility = 'hidden';
        continue;
      }
      anchor.y += 0.65;
      this.reportPinEls.set(entry.targetId, entry.el);
      this.reportPinAnchors.set(entry.targetId, anchor);
    }
    this.updateFloatingOverlays();
  }

  public setCalibrationAnchorId(equipmentId: string | null): void {
    this.calibrationAnchorWorld = equipmentId
      ? this.computeEquipmentAnchorWorld(equipmentId)
      : null;
    this.updateFloatingOverlays();
  }

  public setRuhrStepAnchor(targetId: string | null): void {
    if (!targetId) {
      this.ruhrStepAnchorWorld = null;
    } else if (this.insideElecBuilding) {
      this.ruhrStepAnchorWorld = this.elecRoom?.getControlWorldPosition(targetId) ?? null;
    } else {
      this.ruhrStepAnchorWorld = this.computeEquipmentAnchorWorld(targetId);
    }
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
    avoidTarget = false,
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

    if (!avoidTarget) {
      const left = Math.max(10, Math.min(vw - w - 10, sx - w * 0.5));
      let top = sy - h - 14;
      if (top < 60) {
        top = sy + 16;
      }
      top = Math.max(60, Math.min(vh - h - 18, top));

      el.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
      el.style.visibility = 'visible';
      return;
    }

    // Non-overlapping placement around the active target point (sx, sy)
    const minY = 62;
    const maxY = Math.max(minY, vh - h - 14);
    const minX = 8;
    const maxX = Math.max(minX, vw - w - 8);
    const centeredX = Math.max(minX, Math.min(maxX, sx - w * 0.5));
    const centeredY = Math.max(minY, Math.min(maxY, sy - h * 0.5));

    const clearGapY = 28;
    const clearGapX = 30;

    const aboveTop = sy - h - clearGapY;
    const belowTop = sy + clearGapY;
    const rightLeft = sx + clearGapX;
    const leftLeft = sx - w - clearGapX;

    let finalLeft = centeredX;
    let finalTop = Math.max(minY, Math.min(maxY, aboveTop));

    if (aboveTop >= minY) {
      finalLeft = centeredX;
      finalTop = aboveTop;
    } else if (belowTop <= maxY) {
      finalLeft = centeredX;
      finalTop = belowTop;
    } else if (rightLeft <= maxX) {
      finalLeft = rightLeft;
      finalTop = centeredY;
    } else if (leftLeft >= minX) {
      finalLeft = leftLeft;
      finalTop = centeredY;
    } else {
      // Fallback: whichever edge gives maximum distance from sy
      const distAbove = sy - minY;
      const distBelow = vh - sy;
      finalLeft = centeredX;
      finalTop = distBelow >= distAbove ? maxY : minY;
    }

    el.style.transform = `translate3d(${Math.round(finalLeft)}px, ${Math.round(finalTop)}px, 0)`;
    el.style.visibility = 'visible';
  }

  private updateFloatingOverlays(): void {
    this.positionOverlayElement(this.mainOverlayEl, this.selectedAnchorWorld, false);
    this.positionOverlayElement(this.calOverlayEl, this.calibrationAnchorWorld, false);
    this.positionOverlayElement(
      this.sgItemOverlayEl,
      this.insideElecBuilding ? this.sgAnchorWorld : null,
      true,
    );
    this.positionOverlayElement(this.ruhrStepOverlayEl, this.ruhrStepAnchorWorld, true);

    const showPins =
      this.stationEntered &&
      !this.insideElecBuilding &&
      !this.insidePlcBuilding &&
      !this.insidePowerStation;
    const vw = this.renderer.domElement.clientWidth || window.innerWidth;
    const vh = this.renderer.domElement.clientHeight || window.innerHeight;
    for (const [targetId, el] of this.reportPinEls) {
      const anchor = this.reportPinAnchors.get(targetId);
      if (!showPins || !anchor) {
        el.style.visibility = 'hidden';
        continue;
      }
      _projVec.copy(anchor).project(this.camera);
      if (_projVec.z < -1 || _projVec.z > 1) {
        el.style.visibility = 'hidden';
        continue;
      }
      const sx = (_projVec.x * 0.5 + 0.5) * vw;
      const sy = (-_projVec.y * 0.5 + 0.5) * vh;
      if (sx < -30 || sx > vw + 30 || sy < 48 || sy > vh + 20) {
        el.style.visibility = 'hidden';
        continue;
      }
      el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -100%)`;
      el.style.visibility = 'visible';
    }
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
    // Rear (-Z) inspection angle for Gauge Glass, Float Chamber & Level Controllers on rear maintenance platform
    const isRearInstrument =
      equipmentId.includes('_gauge_glass') ||
      equipmentId.includes('_float') ||
      equipmentId.startsWith('lc_');
    const inspectDir = isRearInstrument
      ? new THREE.Vector3(-0.9, 0.55, -3.6).normalize()
      : new THREE.Vector3(1.6, 0.7, 3.6).normalize();
    const newPos = target.clone().addScaledVector(inspectDir, dist);
    newPos.y = Math.max(1.0, newPos.y);
    this.transitionTarget = target;
    this.transitionPos = newPos;
  }

  private applyOutdoorControlTuning(): void {
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.135;
    this.controls.rotateSpeed = 0.95;
    this.controls.panSpeed = 1.3;
    this.controls.zoomSpeed = 1.35;
    this.controls.minDistance = 2.2;
    this.controls.maxDistance = 320;
    this.controls.minPolarAngle = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
    this.controls.screenSpacePanning = false;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
  }

  private zoomToScreenPoint(clientX: number, clientY: number, haloPx = 6): void {
    const picked = this.raycastAtClientPoint(clientX, clientY, haloPx);
    let hitPoint: THREE.Vector3 | null = null;

    if (picked.hit) {
      hitPoint = picked.hit.point.clone();
    } else {
      // Fallback: intersect the ground plane so double-tapping empty ground zooms smoothly too
      const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const planeHit = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(groundPlane, planeHit)) {
        hitPoint = planeHit;
      }
    }

    if (!hitPoint || hitPoint.length() > 780) return;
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
    const zoomDist = matchedTag ? matchedTag.focusDistance : 8.5;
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

  public setHighlightedFlow(fluid: FluidType | null): void {
    this.flowVisualizer.setHighlightedFlow(fluid);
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

        _panMove.set(0, 0, 0);
        if (action === 'panLeft') _panMove.addScaledVector(_right, -panSpeed);
        if (action === 'panRight') _panMove.addScaledVector(_right, panSpeed);
        if (action === 'panForward') _panMove.addScaledVector(_forward, panSpeed);
        if (action === 'panBack') _panMove.addScaledVector(_forward, -panSpeed);

        this.controls.target.add(_panMove);
        this.camera.position.add(_panMove);
        return;
      }
    }

    _offset.setFromSpherical(_spherical);
    this.camera.position.copy(this.controls.target).add(_offset);
  }

  public setFlareIgnited(high: boolean, low: boolean): void {
    this.flareHandle.setIgnited(high, low);
  }

  public setAutosavePaused(paused: boolean): void {
    this.autosavePaused = paused;
  }

  public replaceSimulationState(next: SimulationState, persist = false): void {
    this.simState = next;
    this.flareHandle.setIgnited(this.simState.highFlareLit, this.simState.lowFlareLit);
    this.flowVisualizer.update(this.simState, this.clock.elapsedTime, 0);
    if (persist && !this.autosavePaused) {
      saveSimulationState(this.simState);
    }
    this.callbacks.onSimulationTick?.(this.simState);
  }

  public updateSimulation(
    updater: (prev: SimulationState) => SimulationState,
  ): void {
    this.simState = updater(this.simState);
    this.flareHandle.setIgnited(this.simState.highFlareLit, this.simState.lowFlareLit);
    this.flowVisualizer.update(this.simState, this.clock.elapsedTime, 0);
    if (!this.autosavePaused) {
      saveSimulationState(this.simState);
    }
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
        this.frameId = window.setTimeout(tick, 200);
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

        if (this.insideElecBuilding) {
          this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, -50.2, -39.8);
          this.camera.position.y = THREE.MathUtils.clamp(this.camera.position.y, 0.55, 3.85);
          this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, -4.2, 9.2);
          this.controls.target.x = THREE.MathUtils.clamp(this.controls.target.x, -49.2, -40.8);
          this.controls.target.y = THREE.MathUtils.clamp(this.controls.target.y, 0.45, 2.35);
          this.controls.target.z = THREE.MathUtils.clamp(this.controls.target.z, -4.8, -1.5);
        } else if (this.insidePlcBuilding) {
          this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, 34.0, 46.0);
          this.camera.position.y = THREE.MathUtils.clamp(this.camera.position.y, 4.35, 6.2);
          this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, 146.2, 154.0);
          this.controls.target.x = THREE.MathUtils.clamp(this.controls.target.x, 36.0, 44.0);
          this.controls.target.y = THREE.MathUtils.clamp(this.controls.target.y, 4.4, 5.9);
          this.controls.target.z = THREE.MathUtils.clamp(this.controls.target.z, 148.5, 151.5);
        } else {
          if (this.controls.target.y < 0.25) this.controls.target.y = 0.25;
          if (this.camera.position.y < 0.65) this.camera.position.y = 0.65;
        }
      }

      this.simState = stepSimulation(this.simState, delta);

      const busUp =
        this.simState.switchgear.sourceSelector === 'utility'
          ? this.simState.powerOk &&
            this.simState.switchgear.utilityBreakerClosed &&
            !this.simState.switchgear.faults?.utilityLoss
          : this.simState.generatorsRunning.a || this.simState.generatorsRunning.b;
      const extLit = busUp && this.simState.switchgear.extLightingOn;
      const nightGlowOn = this.nightMode && extLit;
      this.materials.lampBulb.emissiveIntensity = extLit ? (this.nightMode ? 5.2 : 1.0) : 0.04;
      for (const l of this.nightLights) {
        l.visible = nightGlowOn;
        l.intensity = nightGlowOn ? 58 : 0;
      }
      const glowMeshes = this.stationRoot.userData.nightGlowMeshes as THREE.Object3D[] | undefined;
      if (glowMeshes) {
        for (const gm of glowMeshes) {
          gm.visible = nightGlowOn;
        }
      }

      // Live atmosphere animations (clouds, fog banks, rain, dust, storm lightning)
      const indoors =
        this.insideElecBuilding || this.insidePlcBuilding || this.insidePowerStation;
      this.celestialSky?.update(this.atmosphereState, this.camera.position, indoors, elapsed);
      this.realisticClouds?.update(this.atmosphereState, this.camera.position, indoors, elapsed, delta);
      const isWet = this.atmosphereState.weather === 'rain' || this.atmosphereState.weather === 'storm';
      if (this.fogBank) {
        this.fogBank.visible = !indoors && this.atmosphereState.weather === 'fog';
        if (this.fogBank.visible && delta > 0) {
          const dummy = this.scratchDummy;
          const windX = Math.sin((this.atmosphereState.windDeg * Math.PI) / 180) * (0.8 + this.atmosphereState.windSpeedMs * 0.25);
          for (let i = 0; i < this.fogSeeds.length; i++) {
            const s = this.fogSeeds[i];
            s.x += (s.speed + windX) * delta;
            if (s.x > 180) s.x = -160;
            if (s.x < -160) s.x = 180;
            dummy.position.set(s.x, s.y + Math.sin(elapsed * 0.35 + i) * 0.25, s.z);
            dummy.rotation.set(0, (i * 0.9) % (Math.PI * 2), 0);
            dummy.scale.set(s.sx, s.sy, s.sz);
            dummy.updateMatrix();
            this.fogBank.setMatrixAt(i, dummy.matrix);
          }
          this.fogBank.instanceMatrix.needsUpdate = true;
        }
      }
      if (this.rainLines) {
        this.rainLines.visible = !indoors && isWet;
        if (this.rainLines.visible && delta > 0) {
          const pos = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
          const dropCount = pos.count / 2;
          const fallSpeed = this.atmosphereState.weather === 'storm' ? 38 : 26;
          for (let i = 0; i < dropCount; i++) {
            let yTop = pos.getY(i * 2) - fallSpeed * delta;
            if (yTop < 0.2) yTop = 44 + Math.random() * 6;
            const xTop = pos.getX(i * 2);
            const zTop = pos.getZ(i * 2);
            pos.setY(i * 2, yTop);
            pos.setXYZ(i * 2 + 1, xTop - 0.18, yTop - 1.4, zTop + 0.12);
          }
          pos.needsUpdate = true;
          this.rainLines.position.set(this.controls.target.x, 0, this.controls.target.z);
        }
      }
      if (this.dustPoints) {
        this.dustPoints.visible = !indoors && this.atmosphereState.weather === 'dust';
        if (this.dustPoints.visible && delta > 0) {
          const pos = this.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < pos.count; i++) {
            let x = pos.getX(i) + (7 + this.atmosphereState.windSpeedMs * 0.6) * delta;
            if (x > 180) x = -160;
            pos.setX(i, x);
          }
          pos.needsUpdate = true;
        }
      }
      if (!indoors && this.atmosphereState.weather === 'storm') {
        if (elapsed >= this.nextLightningAt) {
          this.lightningFlashUntil = elapsed + 0.16;
          this.nextLightningAt = elapsed + 5.5 + Math.random() * 6.5;
        }
        if (elapsed < this.lightningFlashUntil) {
          this.sunLight.intensity = 3.8;
          this.hemiLight.intensity = 1.15;
        } else {
          this.sunLight.intensity = this.atmosphereState.isDay ? 0.62 : 0.04;
          this.hemiLight.intensity = this.atmosphereState.isDay ? 0.62 : 0.05;
        }
      }

      if (this.stationEntered && this.simState.running) {
        const atoCvs = ['test_oil_train_cv', 'sep1_oil_train_cv', 'sep2_oil_train_cv', 'pumps_gas_cv'] as const;
        const atcCvs = ['sep_test_gas_train_cv', 'sep_1_gas_train_cv', 'sep_2_gas_train_cv'] as const;
        let maxVentSpeed = 0;
        for (const id of atoCvs) {
          const m = this.simState.cvMotion[id] ?? 0;
          if (m < -0.01) maxVentSpeed = Math.max(maxVentSpeed, Math.abs(m));
        }
        for (const id of atcCvs) {
          const m = this.simState.cvMotion[id] ?? 0;
          if (m > 0.01) maxVentSpeed = Math.max(maxVentSpeed, m);
        }
        const roherProdM = this.simState.roherProdCvMotion ?? 0;
        if (roherProdM < -0.01) maxVentSpeed = Math.max(maxVentSpeed, Math.abs(roherProdM));
        const roherRecM = this.simState.roherRecycleCvMotion ?? 0;
        if (roherRecM > 0.01) maxVentSpeed = Math.max(maxVentSpeed, roherRecM);
        if (maxVentSpeed > 0.01 && this.camera.position.distanceTo(this.controls.target) < 85) {
          this.audio.setCvVentLevel(Math.min(1, maxVentSpeed * 3.2));
        } else {
          this.audio.setCvVentLevel(0);
        }
      } else {
        this.audio.setCvVentLevel(0);
      }

      this.flareHandle.setIgnited(this.simState.highFlareLit, this.simState.lowFlareLit);
      this.flowVisualizer.update(this.simState, elapsed, delta, this.isControlsDragging);
      if (this.insideElecBuilding && this.elecRoom) {
        this.elecRoom.update(this.simState, elapsed);
      }
      if (this.insidePlcBuilding && this.tankPumpsDynamic?.plcRoom && elapsed - this.lastPlcCanvasSync >= 1.0) {
        this.lastPlcCanvasSync = elapsed;
        drawPlcMonitorTexture(this.tankPumpsDynamic.plcRoom.monitorCtx, this.simState);
        this.tankPumpsDynamic.plcRoom.monitorTex.needsUpdate = true;
      }
      if (this.insidePowerStation && this.tankPumpsDynamic?.powerStationRoom && elapsed - this.lastPsCanvasSync >= 0.8) {
        this.lastPsCanvasSync = elapsed;
        drawPowerStationFeederPanelTexture(
          this.tankPumpsDynamic.powerStationRoom.feederPanelCtx,
          this.simState,
        );
        this.tankPumpsDynamic.powerStationRoom.feederPanelTex.needsUpdate = true;
      }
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
      if (!this.isControlsDragging) {
        this.audio.updateAmbientAndAlarm(
          this.camera.position,
          this.tags,
          this.simState,
          this.stationEntered,
          elapsed,
        );
      }

      if (!this.isControlsDragging) {
        if (this.stationEntered && elapsed - this.lastUiSyncTime >= 1.1) {
          this.lastUiSyncTime = elapsed;
          this.callbacks.onSimulationTick?.(this.simState);
        }
        if (this.stationEntered && !this.autosavePaused && elapsed - this.lastSaveTime >= 6.0) {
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
    this.clearLongPress();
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
    canvas.removeEventListener('pointercancel', this.onPointerCancel);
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
    this.celestialSky?.dispose();
    this.celestialSky = null;
    this.realisticClouds?.dispose();
    this.realisticClouds = null;
    this.fogTex?.dispose();
    this.fogTex = undefined;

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
