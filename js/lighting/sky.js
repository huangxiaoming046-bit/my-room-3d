// Procedural parallax exterior sky backdrop placed flush behind the bay window glass.
// Uses view-ray intersection in the fragment shader so:
// 1. Nothing protrudes past the miniature room shell in Orbit cutaway view.
// 2. Real 3D depth parallax appears for distant trees and neighborhood buildings.
// 3. HDR brightness > 1.0 drives realistic slight overexposure & soft Bloom in daylight/dusk.

const VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldPos;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
precision highp float;

varying vec3 vWorldPos;
varying vec2 vUv;

uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uSunGlowColor;
uniform vec3 uSunDir;
uniform vec3 uTreeTint;
uniform vec3 uBldgTint;
uniform float uBrightness;
uniform float uHaze;
uniform float uCityLights;
uniform float uCloudOpacity;
uniform float uTime;

// Smooth value noise helpers
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise2(p);
    p = rot * p * 2.05;
    a *= 0.5;
  }
  return v;
}

void main() {
  // True 3D viewing ray from camera through the bay window pane
  vec3 rd = normalize(vWorldPos - cameraPosition);

  // Ensure ray looks outward toward -z for stable projection even at grazing angles
  float invNegZ = 1.0 / max(0.18, -rd.z);
  vec2 skyProj = vec2(rd.x, rd.y) * invNegZ;

  // --- 1. Sky gradient ---
  float elev = clamp(rd.y * 1.45 + 0.12, 0.0, 1.0);
  float gradT = pow(elev, 0.62);
  vec3 skyCol = mix(uHorizonColor, uZenithColor, gradT);

  // Subtle horizon brightness lift
  float horizonBand = exp(-abs(rd.y - 0.02) * 7.5);
  skyCol += uHorizonColor * (0.28 * horizonBand);

  // --- 2. Sun glow & atmospheric scattering ---
  vec3 sunDir = normalize(uSunDir);
  float sunCos = max(dot(rd, sunDir), 0.0);
  float sunHaloWide = pow(sunCos, 6.0) * 0.42;
  float sunHaloTight = pow(sunCos, 42.0) * 0.75;
  float sunDisc = smoothstep(0.9965, 0.9992, sunCos) * 1.1;
  skyCol += uSunGlowColor * (sunHaloWide + sunHaloTight + sunDisc) * (1.0 - 0.85 * uCityLights);

  // --- 3. Soft drifting clouds ---
  vec2 cloudUv = skyProj * vec2(0.85, 1.8) + vec2(uTime * 0.004, 0.0);
  float c1 = fbm(cloudUv * 1.4 + vec2(3.1, 1.7));
  float cloudMask = smoothstep(0.46, 0.78, c1) * smoothstep(0.02, 0.35, rd.y) * uCloudOpacity;
  vec3 cloudColor = mix(uHorizonColor, uSunGlowColor, 0.35 + 0.4 * sunHaloWide);
  skyCol = mix(skyCol, cloudColor * 1.08, cloudMask);

  // --- 4. Distant soft-focus apartment skyline (virtual z ~ 35m) ---
  vec2 bldgCoord = vec2(skyProj.x * 2.6 + 1.4, skyProj.y);
  float colId = floor(bldgCoord.x);
  float colLocalX = fract(bldgCoord.x);
  float bldgRand = hash21(vec2(colId, 17.3));
  float bldgHeight = -0.02 + bldgRand * 0.26;
  // Soften silhouette edge to emulate lens bokeh outside the window
  float edgeFadeX = smoothstep(0.03, 0.11, colLocalX) * smoothstep(0.97, 0.89, colLocalX);
  float bldgMask = smoothstep(bldgHeight + 0.045, bldgHeight - 0.035, bldgCoord.y) * (0.55 + 0.45 * edgeFadeX);
  // Gaps between buildings
  float hasBldg = step(0.18, hash21(vec2(colId, 91.7)));
  bldgMask *= hasBldg;

  vec3 bldgCol = mix(uBldgTint, uHorizonColor, uHaze * 0.65);

  // Distant warm apartment lights at dusk / night
  if (uCityLights > 0.01 && bldgMask > 0.05) {
    vec2 winGrid = vec2(colLocalX * 5.0, (bldgHeight - bldgCoord.y) * 28.0);
    vec2 winCell = floor(winGrid);
    vec2 winLocal = fract(winGrid);
    float winOn = step(0.68, hash21(vec2(colId * 13.7 + winCell.x, winCell.y * 7.3)));
    // Soft bokeh dot per lit apartment window
    vec2 d = winLocal - 0.5;
    float dotGlow = exp(-dot(d, d) * 14.0) * winOn;
    float warmShift = hash21(vec2(colId + winCell.x, winCell.y + 3.1));
    vec3 winCol = mix(vec3(1.0, 0.72, 0.36), vec3(1.0, 0.88, 0.65), warmShift);
    bldgCol += winCol * dotGlow * uCityLights * 2.6;
  }

  skyCol = mix(skyCol, bldgCol, bldgMask * 0.78);

  // --- 5. Closer blurred tree foliage canopy (virtual z ~ 11m, gentle breeze) ---
  float sway = sin(uTime * 0.75 + skyProj.x * 2.2) * 0.012;
  vec2 treeCoord = vec2(skyProj.x * 1.9 + sway, skyProj.y * 1.4);
  float canopyBase = -0.14 + 0.24 * noise2(vec2(treeCoord.x * 1.6, 2.4))
                   + 0.14 * fbm(treeCoord * 2.4 + vec2(5.2, 1.3));
  // Soft depth-of-field bokeh falloff
  float treeMask = smoothstep(canopyBase + 0.08, canopyBase - 0.06, skyProj.y);
  // Dappled sky peeking through foliage gaps
  float leafGaps = smoothstep(0.42, 0.68, fbm(treeCoord * 5.2 + vec2(1.7, 4.9)));
  treeMask *= mix(0.45, 0.92, leafGaps);

  // Backlit foliage warmth in daytime/dusk
  vec3 treeCol = mix(uTreeTint, uSunGlowColor * 0.65, (0.28 * sunHaloWide) * (1.0 - uCityLights));
  treeCol = mix(treeCol, uHorizonColor, uHaze * 0.35);
  skyCol = mix(skyCol, treeCol, treeMask * 0.72);

  // Subtle warm-white glare near top-center to enhance luminous daylight window feel
  float paneSoft = 0.92 + 0.08 * smoothstep(0.0, 0.6, vUv.y);

  // Output linear HDR radiance (toneMapped: true handles AgX compression; >1.0 feeds Bloom)
  vec3 finalColor = skyCol * uBrightness * paneSoft;

  gl_FragColor = vec4(finalColor, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * Create the exterior parallax sky/tree/skyline portal flush behind the bay window.
 * @param {object} ctx
 * @param {object} cfg lightingConfig
 */
export function createExteriorSky(ctx, cfg) {
  const { THREE, scene } = ctx;
  const bay = ctx.config?.room?.bayWindow || cfg.roomDefaults.bayWindow;

  const xMin = bay.x0 ?? bay.xMin ?? 0.67;
  const xMax = bay.x1 ?? bay.xMax ?? 2.08;
  const yMin = bay.sillY ?? bay.yMin ?? 0.50;
  const yMax = bay.topY ?? bay.yMax ?? 2.35;
  const zOuter = bay.glassZ ?? bay.zOuter ?? -0.78;

  // Slightly oversized by 2cm around opening to prevent any hairline edge gaps
  const width = (xMax - xMin) + 0.04;
  const height = (yMax - yMin) + 0.04;
  const cx = (xMin + xMax) * 0.5;
  const cy = (yMin + yMax) * 0.5;
  const cz = zOuter - 0.045; // flush right behind outer frame (-0.825)

  const uniforms = {
    uZenithColor: { value: new THREE.Color('#6ea8dc') },
    uHorizonColor: { value: new THREE.Color('#f6f3eb') },
    uSunGlowColor: { value: new THREE.Color('#fff9ea') },
    uSunDir: { value: new THREE.Vector3(0.25, 0.57, -0.78).normalize() },
    uTreeTint: { value: new THREE.Color('#4f6948') },
    uBldgTint: { value: new THREE.Color('#bcb6aa') },
    uBrightness: { value: 2.35 },
    uHaze: { value: 0.36 },
    uCityLights: { value: 0.0 },
    uCloudOpacity: { value: 0.32 },
    uTime: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms,
    side: THREE.FrontSide, // Facing +z (into room); invisible from behind north wall in orbit view
    depthWrite: true,
    toneMapped: true,
  });

  const geometry = new THREE.PlaneGeometry(width, height, 1, 1);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'exterior_sky_backdrop';
  mesh.position.set(cx, cy, cz);
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  // Put in a dedicated group so shell/cutaway never confuses it with walls
  const group = new THREE.Group();
  group.name = 'lighting_exterior_sky';
  group.add(mesh);
  scene.add(group);

  return {
    mesh,
    group,
    uniforms,
    apply(skyState, sunDirVec) {
      uniforms.uZenithColor.value.copy(skyState.zenith);
      uniforms.uHorizonColor.value.copy(skyState.horizon);
      uniforms.uSunGlowColor.value.copy(skyState.sunGlow);
      uniforms.uTreeTint.value.copy(skyState.treeTint);
      uniforms.uBldgTint.value.copy(skyState.bldgTint);
      uniforms.uBrightness.value = skyState.brightness;
      uniforms.uHaze.value = skyState.haze;
      uniforms.uCityLights.value = skyState.cityLights;
      uniforms.uCloudOpacity.value = skyState.cloudOpacity;
      if (sunDirVec) {
        uniforms.uSunDir.value.copy(sunDirVec).normalize();
      }
    },
    update(dt) {
      uniforms.uTime.value += dt;
    },
    dispose() {
      scene.remove(group);
      geometry.dispose();
      material.dispose();
    },
  };
}
