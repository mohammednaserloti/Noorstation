import * as THREE from 'three';

export interface StationMaterials {
  sand: THREE.MeshStandardMaterial;
  gravel: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  concreteDark: THREE.MeshStandardMaterial;
  vesselSilver: THREE.MeshStandardMaterial;
  steelStruct: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  flangeSteel: THREE.MeshStandardMaterial;
  safetyYellow: THREE.MeshStandardMaterial;
  valveRed: THREE.MeshStandardMaterial;
  valveBlue: THREE.MeshStandardMaterial;
  actuatorGreen: THREE.MeshStandardMaterial;
  controllerGrey: THREE.MeshStandardMaterial;
  copperTube: THREE.MeshStandardMaterial;
  pipeOil: THREE.MeshStandardMaterial;
  pipeGas: THREE.MeshStandardMaterial;
  pipeWater: THREE.MeshStandardMaterial;
  pipeAir: THREE.MeshStandardMaterial;
  pipeFlare: THREE.MeshStandardMaterial;
  pipeChemical: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  dieselBody: THREE.MeshStandardMaterial;
  electricMotorBlue: THREE.MeshStandardMaterial;
  outOfServiceOrange: THREE.MeshStandardMaterial;
  buildingWall: THREE.MeshStandardMaterial;
  buildingWindow: THREE.MeshStandardMaterial;
  lampBulb: THREE.MeshStandardMaterial;
  sumpPitWall: THREE.MeshStandardMaterial;
  oilLiquid: THREE.MeshStandardMaterial;
  asphaltRoadNS: THREE.MeshStandardMaterial;
  asphaltRoadEW: THREE.MeshStandardMaterial;
  asphaltPlain: THREE.MeshStandardMaterial;
  sidewalkPaver: THREE.MeshStandardMaterial;
  curbStone: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function createDesertSandTexture(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#c8a97e';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.09) * 8 + Math.cos(y * 0.035) * 6;
    ctx.fillStyle = wave > 0 ? 'rgba(218, 188, 145, 0.22)' : 'rgba(155, 122, 82, 0.18)';
    ctx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 6500; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(130,98,64,0.25)' : 'rgba(235,212,175,0.25)';
    ctx.fillRect(px, py, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(36, 36);
  map.anisotropy = maxAniso;

  const [bc, bctx] = makeCanvas(256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = Math.floor(128 + Math.sin(y * 0.18) * 26);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(0, y, 256, 1);
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(36, 36);

  return { map, bump };
}

function createGravelTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#78726a';
  ctx.fillRect(0, 0, 512, 512);

  const shades = ['#635e57', '#898278', '#524e48', '#968f84', '#6d675f'];
  for (let i = 0; i < 4800; i++) {
    const rx = Math.abs((Math.sin(i * 19.31) * 43758.545) % 1) * 512;
    const ry = Math.abs((Math.cos(i * 47.17) * 28411.123) % 1) * 512;
    const r = 1.8 + (i % 4) * 1.1;
    ctx.fillStyle = shades[i % shades.length];
    ctx.beginPath();
    ctx.arc(rx, ry, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 8);
  tex.anisotropy = maxAniso;
  return tex;
}

function createConcreteTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#aba69e';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3200; i++) {
    const rx = Math.abs((Math.sin(i * 31.7) * 19283.1) % 1) * 512;
    const ry = Math.abs((Math.cos(i * 67.3) * 81923.7) % 1) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(50,48,45,0.08)';
    ctx.fillRect(rx, ry, 3, 3);
  }
  ctx.strokeStyle = 'rgba(70,66,60,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 510, 510);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAniso;
  return tex;
}

function createWeatheredSilverTexture(maxAniso: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#d7dce0');
  grad.addColorStop(0.5, '#c6ccd2');
  grad.addColorStop(0.85, '#b6bcc2');
  grad.addColorStop(1, '#9d9589');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(95,102,110,0.32)';
  ctx.lineWidth = 2;
  for (const x of [128, 256, 384]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  for (let i = 0; i < 700; i++) {
    const rx = Math.abs((Math.sin(i * 17.1) * 43758.5) % 1) * 512;
    const ry = Math.abs((Math.cos(i * 53.9) * 19384.2) % 1) * 512;
    ctx.fillStyle = i % 4 === 0 ? 'rgba(120,104,84,0.12)' : 'rgba(255,255,255,0.10)';
    ctx.fillRect(rx, ry, 2 + (i % 6), 1 + (i % 3));
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const [rc, rctx] = makeCanvas(256, 256);
  rctx.fillStyle = '#626262';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    const rx = Math.abs((Math.sin(i * 23.4) * 31982.1) % 1) * 256;
    const ry = Math.abs((Math.cos(i * 41.2) * 12983.4) % 1) * 256;
    const g = 75 + (i % 60);
    rctx.fillStyle = `rgb(${g},${g},${g})`;
    rctx.fillRect(rx, ry, 4, 4);
  }
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap };
}

export function createDialTexture(
  title: string,
  unit: string,
  minVal: number,
  maxVal: number,
  currentVal: number,
  maxAniso: number,
  accentHex = '#dc2626',
  drawNeedle = true,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 5;
  ctx.stroke();

  const startAngle = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;

  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const a = startAngle + t * sweep;
    const isMajor = i % 5 === 0;
    const rOut = 110;
    const rIn = isMajor ? 88 : 98;
    ctx.strokeStyle = i >= 24 ? accentHex : '#0f172a';
    ctx.lineWidth = isMajor ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * rIn, 128 + Math.sin(a) * rIn);
    ctx.lineTo(128 + Math.cos(a) * rOut, 128 + Math.sin(a) * rOut);
    ctx.stroke();

    if (isMajor) {
      const val = Math.round(minVal + t * (maxVal - minVal));
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 20px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(val), 128 + Math.cos(a) * 68, 128 + Math.sin(a) * 68);
    }
  }

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 16px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 90);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 17px "IBM Plex Mono", monospace';
  ctx.fillText(unit, 128, 184);

  if (drawNeedle) {
    const ratio = Math.max(0, Math.min(1, (currentVal - minVal) / Math.max(0.0001, maxVal - minVal)));
    const na = startAngle + ratio * sweep;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(128 - Math.cos(na) * 18, 128 - Math.sin(na) * 18);
    ctx.lineTo(128 + Math.cos(na) * 90, 128 + Math.sin(na) * 90);
    ctx.stroke();
  }

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(128, 128, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function updatePDMeterFaceReadout(
  ctx: CanvasRenderingContext2D,
  totalM3: number,
  rateM3: number,
): void {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(140, 166, 232, 46);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.strokeRect(140, 166, 232, 46);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.floor(totalM3)).padStart(7, '0'), 256, 190);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(164, 304, 184, 44);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.strokeRect(164, 304, 184, 44);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 24px "IBM Plex Mono", monospace';
  ctx.fillText(rateM3.toFixed(1).padStart(6, '0'), 256, 327);
}

export function createPDMeterFaceTexture(
  totalM3: number,
  rateM3: number,
  maxAniso: number,
  drawNeedle = false,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(256, 256, 246, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.stroke();

  for (let i = 0; i < 100; i++) {
    const a = -Math.PI / 2 + (i / 100) * Math.PI * 2;
    const major = i % 10 === 0;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = major ? 4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * (major ? 196 : 212), 256 + Math.sin(a) * (major ? 196 : 212));
    ctx.lineTo(256 + Math.cos(a) * 230, 256 + Math.sin(a) * 230);
    ctx.stroke();

    if (major) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i), 256 + Math.cos(a) * 165, 256 + Math.sin(a) * 165);
    }
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 21px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PD METER · m³/h', 256, 138);

  updatePDMeterFaceReadout(ctx, totalM3, rateM3);

  if (drawNeedle) {
    const needleAngle = -Math.PI / 2 + ((rateM3 % 100) / 100) * Math.PI * 2;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(256 - Math.cos(needleAngle) * 28, 256 - Math.sin(needleAngle) * 28);
    ctx.lineTo(256 + Math.cos(needleAngle) * 195, 256 + Math.sin(needleAngle) * 195);
    ctx.stroke();
  }

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(256, 256, 16, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.userData = { canvas: c, ctx };
  return tex;
}

export function createNameplateTexture(
  line1: string,
  line2: string,
  bg = '#0f172a',
  fg = '#f8fafc',
  maxAniso = 4,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 148);

  ctx.fillStyle = fg;
  ctx.font = 'bold 40px "IBM Plex Sans Arabic", "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line1, 256, 56);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px "IBM Plex Mono", monospace';
  ctx.fillText(line2, 256, 114);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createGaugeGlassScaleTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 512);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 128, 512);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 124, 508);

  for (let v = 0; v <= 60; v += 2) {
    const y = 480 - (v / 60) * 448;
    const isMajor = v % 10 === 0;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(isMajor ? 52 : 34, y);
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 24px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(v), 58, y);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createAsphaltTexture(
  maxAniso: number,
  striped: boolean,
  horizontal: boolean,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6000; i++) {
    const rx = Math.abs((Math.sin(i * 41.3) * 43758.545) % 1) * 512;
    const ry = Math.abs((Math.cos(i * 19.7) * 28411.123) % 1) * 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(12,14,18,0.16)';
    ctx.fillRect(rx, ry, 2.2, 2.2);
  }

  if (striped) {
    if (horizontal) {
      // Shoulder white lines (top & bottom)
      ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
      ctx.fillRect(0, 26, 512, 12);
      ctx.fillRect(0, 474, 512, 12);
      // Dashed yellow center line along X
      ctx.fillStyle = '#facc15';
      for (let x = 24; x < 512; x += 128) {
        ctx.fillRect(x, 250, 72, 12);
      }
    } else {
      // Shoulder white lines (left & right)
      ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
      ctx.fillRect(26, 0, 12, 512);
      ctx.fillRect(474, 0, 12, 512);
      // Dashed yellow center line along Z/Y
      ctx.fillStyle = '#facc15';
      for (let y = 24; y < 512; y += 128) {
        ctx.fillRect(250, y, 12, 72);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

function createSidewalkPaverTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#c4beb3';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2400; i++) {
    const rx = Math.abs((Math.sin(i * 17.9) * 19283.1) % 1) * 512;
    const ry = Math.abs((Math.cos(i * 59.1) * 81923.7) % 1) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(68,64,60,0.08)';
    ctx.fillRect(rx, ry, 2.5, 2.5);
  }

  // Interlocking paver tile seams
  ctx.strokeStyle = 'rgba(87, 83, 78, 0.35)';
  ctx.lineWidth = 3;
  const step = 128;
  for (let y = 0; y < 512; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    const rowShift = ((y / step) % 2) * (step * 0.5);
    for (let x = rowShift; x < 512; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + step);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

function createCurbHazardTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  const segW = 128;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#eab308' : '#334155';
    ctx.fillRect(i * segW, 0, segW, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createStationMaterials(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): StationMaterials {
  const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const sandTex = createDesertSandTexture(maxAniso);
  const gravelTex = createGravelTexture(maxAniso);
  const concreteTex = createConcreteTexture(maxAniso);
  const silverTex = createWeatheredSilverTexture(maxAniso);
  const asphaltNSTex = createAsphaltTexture(maxAniso, true, false, 1, 9);
  const asphaltEWTex = createAsphaltTexture(maxAniso, true, true, 12, 1);
  const asphaltPlainTex = createAsphaltTexture(maxAniso, false, true, 2, 2);
  const sidewalkTex = createSidewalkPaverTexture(maxAniso);
  const curbTex = createCurbHazardTexture(maxAniso);

  const disposableTextures: THREE.Texture[] = [
    sandTex.map,
    sandTex.bump,
    gravelTex,
    concreteTex,
    silverTex.map,
    silverTex.roughnessMap,
    asphaltNSTex,
    asphaltEWTex,
    asphaltPlainTex,
    sidewalkTex,
    curbTex,
  ];

  const materials: Omit<StationMaterials, 'dispose'> = {
    sand: new THREE.MeshStandardMaterial({
      map: sandTex.map,
      bumpMap: sandTex.bump,
      bumpScale: 0.08,
      roughness: 0.94,
      metalness: 0.02,
    }),
    gravel: new THREE.MeshStandardMaterial({
      map: gravelTex,
      roughness: 0.92,
      metalness: 0.04,
    }),
    concrete: new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.86,
      metalness: 0.04,
    }),
    concreteDark: new THREE.MeshStandardMaterial({
      color: 0x73706a,
      roughness: 0.88,
      metalness: 0.05,
    }),
    vesselSilver: new THREE.MeshStandardMaterial({
      map: silverTex.map,
      roughnessMap: silverTex.roughnessMap,
      roughness: 0.42,
      metalness: 0.65,
      envMapIntensity: 0.95,
    }),
    steelStruct: new THREE.MeshStandardMaterial({
      color: 0x5f6b78,
      roughness: 0.48,
      metalness: 0.75,
    }),
    steelDark: new THREE.MeshStandardMaterial({
      color: 0x2f3740,
      roughness: 0.52,
      metalness: 0.78,
    }),
    flangeSteel: new THREE.MeshStandardMaterial({
      color: 0x9aa4ae,
      roughness: 0.28,
      metalness: 0.88,
    }),
    safetyYellow: new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.36,
      metalness: 0.18,
    }),
    valveRed: new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.38,
      metalness: 0.25,
    }),
    valveBlue: new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.38,
      metalness: 0.28,
    }),
    actuatorGreen: new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.36,
      metalness: 0.35,
    }),
    controllerGrey: new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.44,
      metalness: 0.55,
    }),
    copperTube: new THREE.MeshStandardMaterial({
      color: 0xb87333,
      roughness: 0.24,
      metalness: 0.9,
    }),
    // STRICT COLOR RULE: Oil pipes = GREEN, Air pipes = GREY
    pipeOil: new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.38,
      metalness: 0.48,
    }),
    pipeGas: new THREE.MeshStandardMaterial({
      color: 0xca8a04,
      roughness: 0.4,
      metalness: 0.45,
    }),
    pipeWater: new THREE.MeshStandardMaterial({
      color: 0x0e7490,
      roughness: 0.4,
      metalness: 0.48,
    }),
    pipeAir: new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.35,
      metalness: 0.55,
    }),
    pipeFlare: new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.44,
      metalness: 0.52,
    }),
    pipeChemical: new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      roughness: 0.38,
      metalness: 0.35,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xd4a437,
      roughness: 0.22,
      metalness: 0.92,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.08,
      metalness: 0.0,
      transmission: isSoftwareGl ? 0 : 0.88,
      transparent: true,
      opacity: isSoftwareGl ? 0.38 : 1.0,
      ior: 1.5,
      thickness: 0.12,
      depthWrite: false,
    }),
    dieselBody: new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.4,
      metalness: 0.35,
    }),
    electricMotorBlue: new THREE.MeshStandardMaterial({
      color: 0x1e40af,
      roughness: 0.35,
      metalness: 0.45,
    }),
    outOfServiceOrange: new THREE.MeshStandardMaterial({
      color: 0x6b7280,
      roughness: 0.6,
      metalness: 0.55,
    }),
    buildingWall: new THREE.MeshStandardMaterial({
      color: 0xd6d3cd,
      roughness: 0.82,
      metalness: 0.05,
    }),
    buildingWindow: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.08,
      roughness: 0.2,
      metalness: 0.6,
    }),
    lampBulb: new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xfde68a),
      emissiveIntensity: 0.05,
      roughness: 0.2,
    }),
    sumpPitWall: new THREE.MeshStandardMaterial({
      color: 0x57534e,
      roughness: 0.9,
      metalness: 0.08,
    }),
    oilLiquid: new THREE.MeshStandardMaterial({
      color: 0x452810,
      roughness: 0.22,
      metalness: 0.05,
    }),
    asphaltRoadNS: new THREE.MeshStandardMaterial({
      map: asphaltNSTex,
      roughness: 0.88,
      metalness: 0.04,
    }),
    asphaltRoadEW: new THREE.MeshStandardMaterial({
      map: asphaltEWTex,
      roughness: 0.88,
      metalness: 0.04,
    }),
    asphaltPlain: new THREE.MeshStandardMaterial({
      map: asphaltPlainTex,
      roughness: 0.9,
      metalness: 0.04,
    }),
    sidewalkPaver: new THREE.MeshStandardMaterial({
      map: sidewalkTex,
      roughness: 0.85,
      metalness: 0.03,
    }),
    curbStone: new THREE.MeshStandardMaterial({
      map: curbTex,
      roughness: 0.72,
      metalness: 0.06,
    }),
  };

  return {
    ...materials,
    dispose: () => {
      disposableTextures.forEach((t) => t.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    },
  };
}
