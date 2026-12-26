import * as THREE from 'three';
import { LiveAtmosphereState } from '../services/liveWeather';

export interface MoonPhaseInfo {
  /** Normalized lunar age in [0, 1): 0 = new, 0.25 = first quarter, 0.5 = full, 0.75 = last quarter. */
  phase: number;
  /** Fraction of lunar disc illuminated in [0, 1]. */
  illumination: number;
  /** Arabic display label for the current lunar phase. */
  labelAr: string;
}

export interface CelestialSkyHandle {
  group: THREE.Group;
  update: (
    atmo: LiveAtmosphereState,
    cameraPos: THREE.Vector3,
    indoors: boolean,
    elapsedSec: number,
  ) => void;
  getMoonPhase: () => MoonPhaseInfo;
  dispose: () => void;
}

const SYNODIC_MONTH_MS = 29.53058867 * 86400 * 1000;
const REFERENCE_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

const SKY_RADIUS_STARS = 660;
const SKY_RADIUS_SUN = 615;
const SKY_RADIUS_MOON = 605;

export function computeMoonPhase(date: Date = new Date()): MoonPhaseInfo {
  const diff = date.getTime() - REFERENCE_NEW_MOON_MS;
  let phase = (diff % SYNODIC_MONTH_MS) / SYNODIC_MONTH_MS;
  if (phase < 0) phase += 1;

  const illumination = (1 - Math.cos(phase * Math.PI * 2)) * 0.5;

  let labelAr = 'بدر';
  if (phase < 0.03 || phase >= 0.97) {
    labelAr = 'محاق';
  } else if (phase < 0.22) {
    labelAr = 'هلال أول الشهر';
  } else if (phase < 0.28) {
    labelAr = 'تربيع أول';
  } else if (phase < 0.47) {
    labelAr = 'أحدب متزايد';
  } else if (phase < 0.53) {
    labelAr = 'بدر';
  } else if (phase < 0.72) {
    labelAr = 'أحدب متناقص';
  } else if (phase < 0.78) {
    labelAr = 'تربيع أخير';
  } else {
    labelAr = 'هلال آخر الشهر';
  }

  return { phase, illumination, labelAr };
}

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createLunarTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const rng = createSeededRandom(20261226);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.49;

  // Base bright regolith disc
  const baseGrad = ctx.createRadialGradient(
    cx - r * 0.14,
    cy - r * 0.14,
    r * 0.08,
    cx,
    cy,
    r,
  );
  baseGrad.addColorStop(0, '#f4f1ea');
  baseGrad.addColorStop(0.65, '#dcd7cd');
  baseGrad.addColorStop(1, '#b6b1a8');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle dark maria regions
  const maria = [
    { x: 0.36, y: 0.38, rx: 0.18, ry: 0.14, a: 0.2 },
    { x: 0.56, y: 0.35, rx: 0.16, ry: 0.12, a: 0.17 },
    { x: 0.63, y: 0.5, rx: 0.13, ry: 0.11, a: 0.15 },
    { x: 0.42, y: 0.58, rx: 0.15, ry: 0.12, a: 0.13 },
    { x: 0.28, y: 0.52, rx: 0.11, ry: 0.1, a: 0.14 },
  ];
  for (const m of maria) {
    const g = ctx.createRadialGradient(
      m.x * size,
      m.y * size,
      2,
      m.x * size,
      m.y * size,
      Math.max(m.rx, m.ry) * size,
    );
    g.addColorStop(0, `rgba(92, 95, 102, ${m.a})`);
    g.addColorStop(1, 'rgba(92, 95, 102, 0)');
    ctx.save();
    ctx.translate(m.x * size, m.y * size);
    ctx.scale(m.rx / Math.max(m.rx, m.ry), m.ry / Math.max(m.rx, m.ry));
    ctx.translate(-m.x * size, -m.y * size);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
  }

  // Soft craters
  for (let i = 0; i < 65; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * r * 0.9;
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist;
    const cr = 1.5 + Math.pow(rng(), 2.2) * 14;
    const shade = rng() > 0.35 ? 'rgba(90, 92, 98, 0.16)' : 'rgba(255, 252, 245, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, cr, 0, Math.PI * 2);
    ctx.fillStyle = shade;
    ctx.fill();

    if (cr > 5) {
      ctx.beginPath();
      ctx.arc(x - cr * 0.12, y - cr * 0.12, cr * 0.85, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(248, 246, 240, 0.14)';
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createCelestialSky(
  scene: THREE.Scene,
  isSoftwareGl = false,
): CelestialSkyHandle {
  const group = new THREE.Group();
  group.name = 'CelestialSky';
  group.frustumCulled = false;

  // 1) Stars dome (single draw call)
  const starCount = isSoftwareGl ? 180 : 340;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);

  const rng = createSeededRandom(420771);
  for (let i = 0; i < starCount; i++) {
    const theta = rng() * Math.PI * 2;
    // Concentrate slightly away from zenith down toward upper sky band
    const elevRad = THREE.MathUtils.degToRad(5 + Math.pow(rng(), 0.78) * 80);
    const cosE = Math.cos(elevRad);
    starPositions[i * 3] = Math.cos(theta) * cosE * SKY_RADIUS_STARS;
    starPositions[i * 3 + 1] = Math.sin(elevRad) * SKY_RADIUS_STARS;
    starPositions[i * 3 + 2] = Math.sin(theta) * cosE * SKY_RADIUS_STARS;

    const mag = Math.pow(rng(), 2.3);
    starSizes[i] = 2.0 + mag * 4.4;
    starPhases[i] = rng() * Math.PI * 2;

    const tintRoll = rng();
    if (tintRoll < 0.22) {
      // Cool blue-white
      starColors[i * 3] = 0.78;
      starColors[i * 3 + 1] = 0.88;
      starColors[i * 3 + 2] = 1.0;
    } else if (tintRoll < 0.36) {
      // Warm pale gold
      starColors[i * 3] = 1.0;
      starColors[i * 3 + 1] = 0.91;
      starColors[i * 3 + 2] = 0.76;
    } else {
      // Crisp white
      starColors[i * 3] = 0.96;
      starColors[i * 3 + 1] = 0.97;
      starColors[i * 3 + 2] = 1.0;
    }
  }

  const starsGeo = new THREE.BufferGeometry();
  starsGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starsGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
  starsGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starsGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

  const starsMat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0.0 },
      uTime: { value: 0.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = aColor;
        vTwinkle = 0.74 + 0.26 * sin(uTime * 1.4 + aPhase * 6.2831);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float core = exp(-d * d * 28.0);
        float halo = smoothstep(0.5, 0.0, d) * 0.35;
        float alpha = clamp((core + halo) * vTwinkle * uOpacity, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
  });

  const starsPoints = new THREE.Points(starsGeo, starsMat);
  starsPoints.renderOrder = -20;
  starsPoints.frustumCulled = false;
  group.add(starsPoints);

  // 2) Sun billboard (soft disc + wide atmospheric corona)
  const sunGeo = new THREE.PlaneGeometry(156, 156);
  const sunMat = new THREE.ShaderMaterial({
    uniforms: {
      uCoreColor: { value: new THREE.Color(0xfffbeb) },
      uGlowColor: { value: new THREE.Color(0xffd27a) },
      uOpacity: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uCoreColor;
      uniform vec3 uGlowColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float disc = smoothstep(0.24, 0.175, r);
        float innerGlow = exp(-r * r * 14.0) * 0.85;
        float outerCorona = exp(-r * r * 4.2) * 0.38 * smoothstep(1.0, 0.25, r);
        vec3 col = mix(uGlowColor, uCoreColor, clamp(disc + innerGlow * 0.45, 0.0, 1.0));
        float alpha = clamp((disc + innerGlow + outerCorona) * uOpacity, 0.0, 1.0);
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
  });

  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.renderOrder = -16;
  sunMesh.frustumCulled = false;
  group.add(sunMesh);

  // 3) Horizon glow during dawn/dusk
  const horizonGlowGeo = new THREE.PlaneGeometry(340, 165);
  const horizonGlowMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xff9966) },
      uOpacity: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float d = p.x * p.x * 1.15 + p.y * p.y * 2.1;
        float glow = exp(-d * 3.1) * smoothstep(1.0, 0.2, length(p));
        float alpha = glow * uOpacity;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
  });
  const horizonGlowMesh = new THREE.Mesh(horizonGlowGeo, horizonGlowMat);
  horizonGlowMesh.renderOrder = -19;
  horizonGlowMesh.frustumCulled = false;
  group.add(horizonGlowMesh);

  // 4) Moon / Crescent (real phase shader + soft atmospheric halo)
  const lunarTex = createLunarTexture();

  const moonHaloGeo = new THREE.PlaneGeometry(132, 132);
  const moonHaloMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xbad4f8) },
      uOpacity: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float glow = exp(-r * r * 5.8) * smoothstep(1.0, 0.2, r);
        float alpha = glow * uOpacity;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
  });
  const moonHaloMesh = new THREE.Mesh(moonHaloGeo, moonHaloMat);
  moonHaloMesh.renderOrder = -18;
  moonHaloMesh.frustumCulled = false;
  group.add(moonHaloMesh);

  const moonGeo = new THREE.PlaneGeometry(38, 38);
  const moonMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: lunarTex },
      uPhase: { value: 0.25 },
      uOpacity: { value: 0.0 },
      uTint: { value: new THREE.Color(0xf2f5fa) },
      uEarthshine: { value: 0.14 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uPhase;
      uniform float uOpacity;
      uniform vec3 uTint;
      uniform float uEarthshine;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r2 = dot(p, p);
        if (r2 > 0.96) discard;
        float r = sqrt(r2);
        float edge = smoothstep(0.96, 0.89, r);

        vec3 n = vec3(p.x, p.y, sqrt(max(0.0, 1.0 - r2 * 1.02)));
        float angle = uPhase * 6.28318530718;
        vec3 sunDir = normalize(vec3(sin(angle), 0.02, -cos(angle)));
        float ndl = dot(n, sunDir);

        float lit = smoothstep(-0.08, 0.09, ndl);
        float limb = 0.78 + 0.22 * n.z;
        vec3 albedo = texture2D(uMap, vUv).rgb;

        vec3 darkSide = albedo * vec3(0.45, 0.58, 0.82) * uEarthshine;
        vec3 litSide = albedo * uTint * (0.85 + 0.25 * max(0.0, ndl)) * limb;
        vec3 col = mix(darkSide, litSide, lit);

        float alpha = edge * uOpacity * (0.28 + 0.72 * lit);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    toneMapped: false,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.renderOrder = -15;
  moonMesh.frustumCulled = false;
  group.add(moonMesh);

  scene.add(group);

  // Cached lunar phase (recomputed once per minute)
  let moonPhaseInfo = computeMoonPhase(new Date());
  let lastMoonCheckMs = Date.now();

  const update = (
    atmo: LiveAtmosphereState,
    cameraPos: THREE.Vector3,
    indoors: boolean,
    elapsedSec: number,
  ): void => {
    group.visible = !indoors;
    if (indoors) return;

    const nowMs = Date.now();
    if (nowMs - lastMoonCheckMs > 60_000) {
      moonPhaseInfo = computeMoonPhase(new Date(nowMs));
      lastMoonCheckMs = nowMs;
    }

    // Center the celestial sphere on the camera so objects stay infinitely distant
    group.position.copy(cameraPos);

    const w = atmo.weather;
    const cov = THREE.MathUtils.clamp(atmo.cloudCoverPct / 100, 0, 1);

    let weatherVisibility = 1.0;
    if (w === 'storm') weatherVisibility = 0.06;
    else if (w === 'fog') weatherVisibility = 0.08;
    else if (w === 'rain') weatherVisibility = 0.16;
    else if (w === 'dust') weatherVisibility = 0.34;
    else if (w === 'cloudy') weatherVisibility = Math.max(0.22, 1 - cov * 0.72);
    else if (w === 'partly_cloudy') weatherVisibility = Math.max(0.55, 1 - cov * 0.42);
    else weatherVisibility = Math.max(0.75, 1 - cov * 0.25);

    const hr = atmo.localHour;
    const isNight = !atmo.isDay && atmo.dayPhase === 'night';
    const isDawn = atmo.dayPhase === 'dawn';
    const isDusk = atmo.dayPhase === 'dusk';

    // --- SUN ---
    // Active from ~5.2h to ~19.1h, sweeping East (+X) to West (-X) across the scenic north (-Z) horizon
    const sunActive = hr >= 5.0 && hr <= 19.3;
    if (sunActive) {
      const sunProg = THREE.MathUtils.clamp((hr - 5.2) / 13.8, 0.0, 1.0);
      const sunArc = Math.sin(sunProg * Math.PI);
      const sunElev = THREE.MathUtils.degToRad(3 + sunArc * 40);
      const sunAz = (0.5 - sunProg) * Math.PI * 0.62; // East (+X) -> West (-X)
      const cosE = Math.cos(sunElev);
      sunMesh.position.set(
        Math.sin(sunAz) * cosE * SKY_RADIUS_SUN,
        Math.sin(sunElev) * SKY_RADIUS_SUN,
        -Math.cos(sunAz) * cosE * SKY_RADIUS_SUN,
      );
      sunMesh.lookAt(cameraPos);

      // Fade near horizon boundaries
      const edgeFade =
        THREE.MathUtils.smoothstep(hr, 5.0, 5.8) *
        (1 - THREE.MathUtils.smoothstep(hr, 18.4, 19.3));

      if (isDawn || isDusk) {
        sunMat.uniforms.uCoreColor.value.setHex(0xffeed6);
        sunMat.uniforms.uGlowColor.value.setHex(isDawn ? 0xff9b6a : 0xff784f);
        sunMat.uniforms.uOpacity.value = 0.9 * edgeFade * Math.max(0.25, weatherVisibility);
      } else {
        sunMat.uniforms.uCoreColor.value.setHex(w === 'dust' ? 0xffe4b5 : 0xfffdf4);
        sunMat.uniforms.uGlowColor.value.setHex(w === 'dust' ? 0xeab308 : 0xffd27a);
        sunMat.uniforms.uOpacity.value = 0.95 * edgeFade * weatherVisibility;
      }
      sunMesh.visible = sunMat.uniforms.uOpacity.value > 0.02;

      // Horizon twilight glow
      if (isDawn || isDusk) {
        horizonGlowMesh.position.set(
          sunMesh.position.x * 1.01,
          Math.max(12, sunMesh.position.y * 0.45),
          sunMesh.position.z * 1.01,
        );
        horizonGlowMesh.lookAt(cameraPos);
        horizonGlowMat.uniforms.uColor.value.setHex(isDawn ? 0xffa06b : 0xf4714b);
        horizonGlowMat.uniforms.uOpacity.value =
          0.38 * edgeFade * (w === 'fog' || w === 'storm' ? 0.25 : 1.0);
        horizonGlowMesh.visible = true;
      } else {
        horizonGlowMesh.visible = false;
      }
    } else {
      sunMesh.visible = false;
      horizonGlowMesh.visible = false;
    }

    // --- MOON / CRESCENT ---
    // Visible during night, late dusk, and early dawn (and very faint during clear late afternoon/morning?)
    const nightHour = hr >= 17.6 ? hr - 17.6 : hr <= 6.8 ? hr + 6.4 : -1;
    if (nightHour >= 0) {
      const moonProg = THREE.MathUtils.clamp(nightHour / 13.2, 0.0, 1.0);
      const moonArc = Math.sin(moonProg * Math.PI);
      const moonElev = THREE.MathUtils.degToRad(11 + moonArc * 34);
      const moonAz = (0.48 - moonProg * 0.96) * Math.PI * 0.54;
      const cosM = Math.cos(moonElev);

      moonMesh.position.set(
        Math.sin(moonAz) * cosM * SKY_RADIUS_MOON,
        Math.sin(moonElev) * SKY_RADIUS_MOON,
        -Math.cos(moonAz) * cosM * SKY_RADIUS_MOON,
      );
      moonMesh.lookAt(cameraPos);
      // Slight natural tilt so the crescent curves gracefully over the desert horizon
      moonMesh.rotateZ(0.28);

      moonHaloMesh.position.copy(moonMesh.position).multiplyScalar(1.01);
      moonHaloMesh.lookAt(cameraPos);

      const phaseFade = isNight ? 1.0 : 0.62;
      const horizonFade =
        THREE.MathUtils.smoothstep(moonProg, 0.0, 0.1) *
        (1 - THREE.MathUtils.smoothstep(moonProg, 0.9, 1.0));
      const moonVis = phaseFade * horizonFade * weatherVisibility;

      moonMat.uniforms.uPhase.value = moonPhaseInfo.phase;
      moonMat.uniforms.uOpacity.value = moonVis;
      moonMat.uniforms.uEarthshine.value = isNight ? 0.16 : 0.05;
      moonMat.uniforms.uTint.value.setHex(
        isDawn || isDusk ? 0xffe8c8 : w === 'fog' ? 0xdbe5f4 : 0xf2f6ff,
      );
      moonMesh.visible = moonVis > 0.03;

      const haloStrength = (0.14 + moonPhaseInfo.illumination * 0.36) * moonVis * (isNight ? 1.0 : 0.4);
      moonHaloMat.uniforms.uOpacity.value = haloStrength;
      moonHaloMesh.visible = haloStrength > 0.01;
    } else {
      moonMesh.visible = false;
      moonHaloMesh.visible = false;
    }

    // --- STARS ---
    let starBaseOpacity = 0.0;
    if (isNight) {
      starBaseOpacity = 0.92;
    } else if (isDusk) {
      starBaseOpacity = THREE.MathUtils.smoothstep(hr, 17.9, 19.1) * 0.55;
    } else if (isDawn) {
      starBaseOpacity = (1 - THREE.MathUtils.smoothstep(hr, 5.2, 6.2)) * 0.55;
    }
    const finalStarOpacity = starBaseOpacity * (w === 'cloudy' ? Math.max(0.08, 1 - cov * 0.9) : weatherVisibility);
    starsMat.uniforms.uOpacity.value = finalStarOpacity;
    starsMat.uniforms.uTime.value = elapsedSec;
    starsPoints.visible = finalStarOpacity > 0.02;
  };

  const dispose = (): void => {
    starsGeo.dispose();
    starsMat.dispose();
    sunGeo.dispose();
    sunMat.dispose();
    horizonGlowGeo.dispose();
    horizonGlowMat.dispose();
    moonHaloGeo.dispose();
    moonHaloMat.dispose();
    moonGeo.dispose();
    moonMat.dispose();
    lunarTex.dispose();
    scene.remove(group);
  };

  return {
    group,
    update,
    getMoonPhase: () => moonPhaseInfo,
    dispose,
  };
}
