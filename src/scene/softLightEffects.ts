import * as THREE from 'three';

let cachedPoolTexture: THREE.CanvasTexture | null = null;
let cachedHaloTexture: THREE.CanvasTexture | null = null;

/**
 * Generates a smooth radial Gaussian light-pool texture that fades strictly to
 * pure black/transparent well before the edge so ground pools never show a
 * circular or rectangular border.
 */
export function getSoftLightPoolTexture(): THREE.CanvasTexture {
  if (cachedPoolTexture) return cachedPoolTexture;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    // Physically-inspired soft falloff: bright warm core -> dispersed mid -> 0 at edge
    grad.addColorStop(0.0, 'rgba(255, 240, 200, 1.0)');
    grad.addColorStop(0.14, 'rgba(255, 224, 155, 0.72)');
    grad.addColorStop(0.32, 'rgba(248, 202, 118, 0.36)');
    grad.addColorStop(0.55, 'rgba(222, 165, 86, 0.13)');
    grad.addColorStop(0.76, 'rgba(180, 120, 52, 0.035)');
    grad.addColorStop(0.92, 'rgba(0, 0, 0, 0.0)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  cachedPoolTexture = tex;
  return tex;
}

/**
 * Generates a tight soft glare/halo texture placed right beneath a luminaire
 * lens to convey realistic night bloom without expensive post-processing.
 */
export function getSoftFixtureHaloTexture(): THREE.CanvasTexture {
  if (cachedHaloTexture) return cachedHaloTexture;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, 'rgba(255, 248, 225, 0.95)');
    grad.addColorStop(0.2, 'rgba(255, 232, 175, 0.5)');
    grad.addColorStop(0.5, 'rgba(250, 205, 120, 0.12)');
    grad.addColorStop(0.85, 'rgba(0, 0, 0, 0.0)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  cachedHaloTexture = tex;
  return tex;
}

/**
 * Ground light pool material using soft additive radial falloff with
 * polygonOffset so it blends smoothly onto asphalt and concrete slabs.
 */
export function createSoftGroundPoolMaterial(
  colorHex: number,
  opacity: number,
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: colorHex,
    map: getSoftLightPoolTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });
}

/**
 * Subtle glare disc placed just beneath a lamp lens.
 */
export function createSoftFixtureHaloMaterial(
  colorHex: number,
  opacity: number,
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: colorHex,
    map: getSoftFixtureHaloTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

/**
 * Realistic atmospheric scattered light shader for outdoor street lamps and
 * shed battens. Eliminates hard "tent cone" edges via:
 *   1. Fresnel silhouette fade so side borders vanish from every camera angle
 *   2. Smooth top fade directly beneath the lens
 *   3. Smooth inverse-square vertical scatter + ground fade that reaches 0.0
 *      right where the light meets the ground surface
 * Supports both regular Mesh and InstancedMesh automatically via USE_INSTANCING.
 */
export function createScatteredLightBeamMaterial(options: {
  colorTop: number;
  colorBottom: number;
  opacity: number;
  edgePower?: number;
  falloffPower?: number;
  groundFadeEnd?: number;
}): THREE.ShaderMaterial {
  const {
    colorTop,
    colorBottom,
    opacity,
    edgePower = 2.8,
    falloffPower = 2.15,
    groundFadeEnd = 0.42,
  } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      uColorTop: { value: new THREE.Color(colorTop) },
      uColorBottom: { value: new THREE.Color(colorBottom) },
      uOpacity: { value: opacity },
      uEdgePower: { value: edgePower },
      uFalloffPower: { value: falloffPower },
      uGroundFadeEnd: { value: groundFadeEnd },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec4 localPos = vec4(position, 1.0);
        vec3 localNormal = normal;
        #ifdef USE_INSTANCING
          vec4 worldPos = modelMatrix * instanceMatrix * localPos;
          vec3 worldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * localNormal);
        #else
          vec4 worldPos = modelMatrix * localPos;
          vec3 worldNormal = normalize(mat3(modelMatrix) * localNormal);
        #endif
        vWorldPos = worldPos.xyz;
        vWorldNormal = worldNormal;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorTop;
      uniform vec3 uColorBottom;
      uniform float uOpacity;
      uniform float uEdgePower;
      uniform float uFalloffPower;
      uniform float uGroundFadeEnd;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Soften silhouette edges so the beam never reads as a solid cone/tent
        float facing = clamp(abs(dot(N, V)), 0.0, 1.0);
        float edgeFade = pow(smoothstep(0.08, 0.96, facing), uEdgePower);

        // vUv.y = 1.0 at luminaire lens, 0.0 at ground surface
        float topFade = smoothstep(1.0, 0.86, vUv.y);
        float groundFade = smoothstep(0.0, uGroundFadeEnd, vUv.y);
        float verticalScatter = pow(max(vUv.y, 0.0), uFalloffPower);

        // Very subtle organic diffusion break-up so the haze feels natural
        float hazeVar = 0.90 + 0.10 * sin(vWorldPos.x * 1.15 + vWorldPos.z * 1.15 + vUv.y * 4.5);

        float alpha = uOpacity * edgeFade * topFade * groundFade * verticalScatter * hazeVar;
        if (alpha < 0.002) discard;

        vec3 color = mix(uColorBottom, uColorTop, smoothstep(0.0, 0.85, vUv.y));
        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    toneMapped: false,
  });
}
