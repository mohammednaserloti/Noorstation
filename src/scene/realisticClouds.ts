import * as THREE from 'three';
import { LiveAtmosphereState } from '../services/liveWeather';

export interface RealisticCloudsHandle {
  mesh: THREE.Mesh;
  update: (
    atmo: LiveAtmosphereState,
    cameraPos: THREE.Vector3,
    indoors: boolean,
    elapsedSec: number,
    deltaSec: number,
  ) => void;
  dispose: () => void;
}

const CLOUD_DOME_RADIUS = 560;

/**
 * Generates a soft procedural radial cloud/mist puff texture for ground fog banks
 * so fog never reads as hard geometric spheres.
 */
export function createSoftMistTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size * 0.5;
    const cy = size * 0.5;

    // Layer several softly offset radial wisps for an organic mist silhouette
    const wisps = [
      { x: 0.0, y: 0.0, r: 0.48, a: 0.55 },
      { x: -0.18, y: -0.06, r: 0.34, a: 0.36 },
      { x: 0.17, y: 0.05, r: 0.36, a: 0.38 },
      { x: -0.06, y: 0.13, r: 0.30, a: 0.28 },
      { x: 0.10, y: -0.12, r: 0.28, a: 0.26 },
    ];
    for (const w of wisps) {
      const gx = cx + w.x * size;
      const gy = cy + w.y * size;
      const gr = w.r * size;
      const grad = ctx.createRadialGradient(gx, gy, gr * 0.05, gx, gy, gr);
      grad.addColorStop(0, `rgba(255, 255, 255, ${w.a})`);
      grad.addColorStop(0.45, `rgba(248, 250, 252, ${w.a * 0.52})`);
      grad.addColorStop(1, 'rgba(248, 250, 252, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Single-draw-call procedural atmospheric cloud canopy with domain-warped FBM cumulus,
 * high-altitude cirrus wisps, directional sun self-shadowing, and forward-scattering
 * silver linings. Zero external textures, zero hard sphere silhouettes.
 */
export function createRealisticClouds(
  scene: THREE.Scene,
  isSoftwareGl = false,
): RealisticCloudsHandle {
  const octaves = isSoftwareGl ? 4 : 6;
  const geo = new THREE.SphereGeometry(
    CLOUD_DOME_RADIUS,
    isSoftwareGl ? 32 : 44,
    isSoftwareGl ? 16 : 22,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.5,
  );

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uWindOffset: { value: new THREE.Vector2(0, 0) },
      uCirrusOffset: { value: new THREE.Vector2(0, 0) },
      uCoverage: { value: 0.35 },
      uCirrusAmount: { value: 0.32 },
      uOpacity: { value: 0.85 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.52, -0.72).normalize() },
      uSunColor: { value: new THREE.Color(0xfff6e5) },
      uCloudLitColor: { value: new THREE.Color(0xffffff) },
      uCloudShadowColor: { value: new THREE.Color(0x8ea4be) },
      uHazeColor: { value: new THREE.Color(0xdbeafe) },
      uSilverStrength: { value: 0.55 },
      uDensityScale: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec2 uWindOffset;
      uniform vec2 uCirrusOffset;
      uniform float uCoverage;
      uniform float uCirrusAmount;
      uniform float uOpacity;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uCloudLitColor;
      uniform vec3 uCloudShadowColor;
      uniform vec3 uHazeColor;
      uniform float uSilverStrength;
      uniform float uDensityScale;

      varying vec3 vLocalDir;

      // Smooth hash-based 2D value noise (periodic-free organic billows)
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      // Rotated octave matrix prevents axis-aligned grid artifacts
      const mat2 OCT_ROT = mat2(0.80, -0.60, 0.60, 0.80);

      float fbm(vec2 p) {
        float sum = 0.0;
        float amp = 0.52;
        float freq = 1.0;
        for (int i = 0; i < ${octaves}; i++) {
          sum += amp * valueNoise(p * freq);
          p = OCT_ROT * p + vec2(1.7, 9.2);
          freq *= 2.04;
          amp *= 0.49;
        }
        return sum;
      }

      // Billowy cumulus shape using domain warping + soft ridge shaping
      float cumulusField(vec2 p, float threshold) {
        vec2 warp = vec2(
          fbm(p * 0.65 + vec2(3.1, 1.4)),
          fbm(p * 0.65 + vec2(7.8, 5.2))
        );
        float base = fbm(p + (warp - 0.5) * 0.85);
        float detail = fbm(p * 2.15 + warp * 0.45);
        float shaped = base * 0.78 + detail * 0.22;
        float d = smoothstep(threshold - 0.14, threshold + 0.24, shaped);
        // Slightly puffier core density with feathered outer wisps
        return pow(d, 0.85);
      }

      void main() {
        vec3 dir = normalize(vLocalDir);
        if (dir.y <= 0.015) discard;

        // Perspective projection onto a gently curved upper-atmosphere shell
        float invH = 1.0 / (dir.y + 0.165);
        vec2 skyUv = dir.xz * invH;

        // Horizon atmospheric fade so clouds melt seamlessly into sky haze
        float horizonFade = smoothstep(0.025, 0.23, dir.y);
        float distFade = exp(-length(skyUv) * 0.11);

        // --- 1) High-altitude wispy cirrus layer ---
        vec2 cirrusUv = skyUv * vec2(0.55, 1.35) + uCirrusOffset;
        vec2 cWarp = vec2(valueNoise(cirrusUv * 0.9), valueNoise(cirrusUv * 0.9 + 4.3));
        float cirrusRaw = fbm(cirrusUv * 1.15 + (cWarp - 0.5) * 0.7);
        float cirrus = smoothstep(0.56 - uCirrusAmount * 0.20, 0.86, cirrusRaw) * uCirrusAmount;

        // --- 2) Mid/low sunlit cumulus & stratocumulus layer ---
        float threshold = mix(0.76, 0.27, clamp(uCoverage, 0.0, 1.0));
        vec2 cloudP = skyUv * 0.72 + uWindOffset;
        float density = cumulusField(cloudP, threshold);

        // Directional self-shadowing: sample cloud density slightly toward the sun/moon
        vec2 sunStep = normalize(uSunDir.xz + vec2(0.0001, 0.0001)) * 0.19;
        float shadowSample = cumulusField(cloudP + sunStep, threshold);
        // Thicker interiors and sun-blocked undersides shift toward cool shadow tone
        float lightFactor = clamp(1.0 - (shadowSample - density * 0.35) * 1.15, 0.0, 1.0);
        float billowRim = clamp(1.0 - density * 0.65, 0.0, 1.0);
        lightFactor = mix(lightFactor, 1.0, billowRim * 0.32);

        // Smooth top-lit / bottom-shaded gradient based on view elevation & cloud thickness
        float verticalShade = mix(0.74, 1.05, smoothstep(0.08, 0.55, dir.y));
        vec3 cumulusColor = mix(uCloudShadowColor, uCloudLitColor, clamp(lightFactor * verticalShade, 0.0, 1.0));

        // Forward-scattering silver lining around sun or moon
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float silverLining = pow(sunDot, 7.0) * (1.0 - density * 0.65) * smoothstep(0.05, 0.45, density) * uSilverStrength;
        float broadGlow = pow(sunDot, 2.5) * 0.18 * uSilverStrength;
        cumulusColor += uSunColor * (silverLining + broadGlow * (1.0 - density * 0.4));

        // Blend distant clouds subtly into horizon haze for real aerial perspective
        float aerialMix = clamp((1.0 - distFade) * 0.72 + (1.0 - horizonFade) * 0.38, 0.0, 0.85);
        cumulusColor = mix(cumulusColor, uHazeColor, aerialMix);

        // Soft bright cirrus color
        vec3 cirrusColor = mix(uCloudLitColor, uSunColor, 0.25 + pow(sunDot, 3.0) * 0.35);
        cirrusColor = mix(cirrusColor, uHazeColor, aerialMix * 0.75);

        float cumAlpha = clamp(density * (0.48 + uCoverage * 0.52) * uDensityScale, 0.0, 0.94);
        float cirAlpha = clamp(cirrus * 0.46, 0.0, 0.46);

        // Composite cumulus over high cirrus
        float outAlpha = cumAlpha + cirAlpha * (1.0 - cumAlpha);
        vec3 outColor = mix(cirrusColor, cumulusColor, cumAlpha / max(outAlpha, 0.001));

        outAlpha *= horizonFade * distFade * uOpacity;
        if (outAlpha < 0.006) discard;

        gl_FragColor = vec4(outColor, outAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.BackSide,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'RealisticCloudDome';
  mesh.renderOrder = -13;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const windOffset = new THREE.Vector2(4.2, -1.7);
  const cirrusOffset = new THREE.Vector2(1.3, 2.8);
  const sunDir = new THREE.Vector3();

  const update = (
    atmo: LiveAtmosphereState,
    cameraPos: THREE.Vector3,
    indoors: boolean,
    _elapsedSec: number,
    deltaSec: number,
  ): void => {
    mesh.visible = !indoors;
    if (indoors) return;

    mesh.position.copy(cameraPos);

    const dt = Math.min(0.1, Math.max(0, deltaSec));
    const windRad = (atmo.windDeg * Math.PI) / 180;
    const speedFactor = 0.006 + atmo.windSpeedMs * 0.0028;
    windOffset.x += Math.sin(windRad) * speedFactor * dt;
    windOffset.y += Math.cos(windRad) * speedFactor * dt;
    cirrusOffset.x += Math.sin(windRad + 0.25) * speedFactor * 0.38 * dt;
    cirrusOffset.y += Math.cos(windRad + 0.25) * speedFactor * 0.38 * dt;

    mat.uniforms.uWindOffset.value.copy(windOffset);
    mat.uniforms.uCirrusOffset.value.copy(cirrusOffset);

    const w = atmo.weather;
    const hr = atmo.localHour;
    const covRaw = THREE.MathUtils.clamp(atmo.cloudCoverPct / 100, 0, 1);
    const isNight = !atmo.isDay && atmo.dayPhase === 'night';
    const isDawn = atmo.dayPhase === 'dawn';
    const isDusk = atmo.dayPhase === 'dusk';
    const isStorm = w === 'storm';
    const isRain = w === 'rain';
    const isDust = w === 'dust';
    const isFog = w === 'fog';

    // Match celestialSky sun/moon direction so self-shadowing & silver lining align
    if (isNight) {
      const nightHour = hr >= 17.6 ? hr - 17.6 : hr <= 6.8 ? hr + 6.4 : 6.0;
      const moonProg = THREE.MathUtils.clamp(nightHour / 13.2, 0.0, 1.0);
      const moonArc = Math.sin(moonProg * Math.PI);
      const moonElev = THREE.MathUtils.degToRad(14 + moonArc * 32);
      const moonAz = (0.48 - moonProg * 0.96) * Math.PI * 0.54;
      sunDir
        .set(
          Math.sin(moonAz) * Math.cos(moonElev),
          Math.sin(moonElev),
          -Math.cos(moonAz) * Math.cos(moonElev),
        )
        .normalize();
    } else {
      const sunProg = THREE.MathUtils.clamp((hr - 5.2) / 13.8, 0.0, 1.0);
      const sunArc = Math.sin(sunProg * Math.PI);
      const sunElev = THREE.MathUtils.degToRad(6 + sunArc * 40);
      const sunAz = (0.5 - sunProg) * Math.PI * 0.62;
      sunDir
        .set(
          Math.sin(sunAz) * Math.cos(sunElev),
          Math.sin(sunElev),
          -Math.cos(sunAz) * Math.cos(sunElev),
        )
        .normalize();
    }
    mat.uniforms.uSunDir.value.copy(sunDir);

    // Subtle real-world cirrus wisps remain visible even on "clear" days
    let coverage = covRaw;
    let cirrusAmt = 0.28;
    let densityScale = 1.0;
    let opacity = 0.9;

    if (isStorm) {
      coverage = Math.max(0.92, covRaw);
      cirrusAmt = 0.12;
      densityScale = 1.25;
      opacity = 0.96;
    } else if (isRain) {
      coverage = Math.max(0.84, covRaw);
      cirrusAmt = 0.15;
      densityScale = 1.15;
      opacity = 0.94;
    } else if (isFog) {
      coverage = Math.max(0.75, covRaw);
      cirrusAmt = 0.18;
      densityScale = 0.85;
      opacity = 0.72;
    } else if (isDust) {
      coverage = Math.max(0.45, covRaw);
      cirrusAmt = 0.22;
      densityScale = 0.72;
      opacity = 0.62;
    } else if (w === 'cloudy') {
      coverage = Math.max(0.76, covRaw);
      cirrusAmt = 0.35;
      densityScale = 1.08;
      opacity = 0.92;
    } else if (w === 'partly_cloudy') {
      coverage = THREE.MathUtils.clamp(Math.max(0.42, covRaw), 0.35, 0.72);
      cirrusAmt = 0.42;
      densityScale = 1.02;
      opacity = 0.9;
    } else {
      // Clear desert sky: sparse delicate fair-weather cumulus + high silky cirrus
      coverage = Math.max(0.20, Math.min(0.32, covRaw + 0.12));
      cirrusAmt = 0.36;
      densityScale = 0.76;
      opacity = isNight ? 0.48 : 0.72;
    }

    mat.uniforms.uCoverage.value = coverage;
    mat.uniforms.uCirrusAmount.value = cirrusAmt;
    mat.uniforms.uDensityScale.value = densityScale;
    mat.uniforms.uOpacity.value = opacity;

    // Color palette calibrated to Iraqi sky lighting across time of day & weather
    if (isNight) {
      mat.uniforms.uCloudLitColor.value.setHex(isStorm ? 0x253244 : 0x334155);
      mat.uniforms.uCloudShadowColor.value.setHex(isStorm ? 0x0b1120 : 0x111827);
      mat.uniforms.uSunColor.value.setHex(isStorm ? 0x64748b : 0x94a3b8);
      mat.uniforms.uHazeColor.value.setHex(isFog ? 0x1a2636 : 0x0f172a);
      mat.uniforms.uSilverStrength.value = isStorm ? 0.14 : 0.36;
    } else if (isStorm) {
      mat.uniforms.uCloudLitColor.value.setHex(0x64748b);
      mat.uniforms.uCloudShadowColor.value.setHex(0x1f2937);
      mat.uniforms.uSunColor.value.setHex(0x94a3b8);
      mat.uniforms.uHazeColor.value.setHex(0x475569);
      mat.uniforms.uSilverStrength.value = 0.22;
    } else if (isRain) {
      mat.uniforms.uCloudLitColor.value.setHex(0x94a3b8);
      mat.uniforms.uCloudShadowColor.value.setHex(0x3b495c);
      mat.uniforms.uSunColor.value.setHex(0xcbd5e1);
      mat.uniforms.uHazeColor.value.setHex(0x64748b);
      mat.uniforms.uSilverStrength.value = 0.26;
    } else if (isDust) {
      mat.uniforms.uCloudLitColor.value.setHex(0xe5cfa8);
      mat.uniforms.uCloudShadowColor.value.setHex(0x9d7c52);
      mat.uniforms.uSunColor.value.setHex(0xfde68a);
      mat.uniforms.uHazeColor.value.setHex(0xcba675);
      mat.uniforms.uSilverStrength.value = 0.34;
    } else if (isDawn) {
      mat.uniforms.uCloudLitColor.value.setHex(0xffdfc2);
      mat.uniforms.uCloudShadowColor.value.setHex(0x7c748c);
      mat.uniforms.uSunColor.value.setHex(0xffb480);
      mat.uniforms.uHazeColor.value.setHex(0xe2b6a4);
      mat.uniforms.uSilverStrength.value = 0.68;
    } else if (isDusk) {
      mat.uniforms.uCloudLitColor.value.setHex(0xffcaa0);
      mat.uniforms.uCloudShadowColor.value.setHex(0x63576d);
      mat.uniforms.uSunColor.value.setHex(0xff925c);
      mat.uniforms.uHazeColor.value.setHex(0xc88d7a);
      mat.uniforms.uSilverStrength.value = 0.72;
    } else {
      // Crisp bright desert daytime cumulus (pure sunlit crests, cool blue-gray undersides)
      mat.uniforms.uCloudLitColor.value.setHex(w === 'cloudy' ? 0xe6ecf3 : 0xfbfdff);
      mat.uniforms.uCloudShadowColor.value.setHex(w === 'cloudy' ? 0x7c8ea5 : 0x8ea6c2);
      mat.uniforms.uSunColor.value.setHex(0xfff5dc);
      mat.uniforms.uHazeColor.value.setHex(isFog ? 0xd8e1ea : 0xcae0f5);
      mat.uniforms.uSilverStrength.value = w === 'cloudy' ? 0.36 : 0.62;
    }
  };

  const dispose = (): void => {
    geo.dispose();
    mat.dispose();
    scene.remove(mesh);
  };

  return { mesh, update, dispose };
}
