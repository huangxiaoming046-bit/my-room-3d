// Post-processing pipeline for high / medium / low quality tiers.
// - high:   RenderPass (HDR + DepthTexture) -> Custom Ground-Truth AO (GTAO + bilateral blur + multi-bounce)
//           -> UnrealBloomPass (subtle HDR glow) -> SMAAPass (linear AA) -> OutputPass (AgX + sRGB) -> VignetteGradePass
// - medium: RenderPass (HDR, MSAA) -> UnrealBloomPass -> OutputPass -> VignetteGradePass
// - low:    Direct renderer.render(scene, camera) with zero post-processing overhead.

import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// --- Custom Horizon-Based Ground-Truth Ambient Occlusion (GTAO) ---

const FULLSCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FULLSCREEN_VERT_GLSL3 = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const GTAO_RAW_FRAG_GLSL3 = /* glsl */ `
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform mat4 uProjInverse;
uniform float uRadius;
uniform float uFalloff;
uniform float uBias;

// Reconstruct view-space position using explicit lod=0.0 (eliminates D3D X3595 loop gradient warnings)
vec3 getViewPos(vec2 uv) {
  float d = textureLod(tDepth, uv, 0.0).r;
  vec4 ndc = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec4 vp = uProjInverse * ndc;
  return vp.xyz / vp.w;
}

// Edge-preserving view-space normal reconstruction using minimum-delta neighbors
vec3 getViewNormal(vec2 uv, vec3 pC, vec2 texel) {
  vec3 pL = getViewPos(uv - vec2(texel.x, 0.0));
  vec3 pR = getViewPos(uv + vec2(texel.x, 0.0));
  vec3 pD = getViewPos(uv - vec2(0.0, texel.y));
  vec3 pU = getViewPos(uv + vec2(0.0, texel.y));

  vec3 dX = (abs(pR.z - pC.z) < abs(pL.z - pC.z)) ? (pR - pC) : (pC - pL);
  vec3 dY = (abs(pU.z - pC.z) < abs(pD.z - pC.z)) ? (pU - pC) : (pC - pD);
  vec3 n = cross(dX, dY);
  float len = length(n);
  return len > 1e-6 ? n / len : vec3(0.0, 0.0, 1.0);
}

// Interleaved gradient noise (Jimenez 2014) for clean low-sample distribution
float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void main() {
  float depth = textureLod(tDepth, vUv, 0.0).r;
  if (depth >= 0.9998) {
    fragColor = vec4(1.0, 1.0, 1.0, 1.0);
    return;
  }

  vec2 texel = 1.0 / uResolution;
  vec3 pos = getViewPos(vUv);
  vec3 normal = getViewNormal(vUv, pos, texel);

  float dist = max(0.15, -pos.z);
  float screenRadius = clamp((uRadius / dist) * 0.55, 0.008, 0.075);

  float noiseAngle = ign(gl_FragCoord.xy) * 3.14159265;
  float noiseStep = ign(gl_FragCoord.xy + vec2(17.0, 31.0));

  const int SLICES = 4;
  const int STEPS = 3;
  float occ = 0.0;

  for (int s = 0; s < SLICES; s++) {
    float angle = noiseAngle + float(s) * (3.14159265 / float(SLICES));
    vec2 dir = vec2(cos(angle), sin(angle));
    dir.x *= uResolution.y / uResolution.x;

    float maxSinPos = 0.0;
    float maxSinNeg = 0.0;

    for (int i = 1; i <= STEPS; i++) {
      float frac = (float(i) - 0.5 + 0.5 * noiseStep) / float(STEPS);
      vec2 offset = dir * (screenRadius * frac * frac);

      vec2 uvPos = clamp(vUv + offset, vec2(0.001), vec2(0.999));
      vec3 sPos = getViewPos(uvPos);
      vec3 diff = sPos - pos;
      float dLen = length(diff);
      float validP = step(0.002, dLen) * step(dLen, uRadius * 2.2);
      float falloffP = clamp(1.0 - (dLen / (uRadius * 2.0)), 0.0, 1.0);
      float hP = dot(normal, diff / max(dLen, 1e-5)) - uBias;
      maxSinPos = max(maxSinPos, max(0.0, hP) * falloffP * falloffP * validP);

      vec2 uvNeg = clamp(vUv - offset, vec2(0.001), vec2(0.999));
      vec3 sNeg = getViewPos(uvNeg);
      vec3 diffN = sNeg - pos;
      float dLenN = length(diffN);
      float validN = step(0.002, dLenN) * step(dLenN, uRadius * 2.2);
      float falloffN = clamp(1.0 - (dLenN / (uRadius * 2.0)), 0.0, 1.0);
      float hN = dot(normal, diffN / max(dLenN, 1e-5)) - uBias;
      maxSinNeg = max(maxSinNeg, max(0.0, hN) * falloffN * falloffN * validN);
    }

    occ += 0.5 * (maxSinPos + maxSinNeg);
  }

  occ /= float(SLICES);
  float visibility = clamp(1.0 - occ * uFalloff, 0.15, 1.0);
  fragColor = vec4(visibility, clamp(dist / 12.0, 0.0, 1.0), 0.0, 1.0);
}
`;

const GTAO_RAW_FRAG_GLSL1 = /* glsl */ `
precision highp float;

varying vec2 vUv;

uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform mat4 uProjInverse;
uniform float uRadius;
uniform float uFalloff;
uniform float uBias;

vec3 getViewPos(vec2 uv) {
  float d = texture2D(tDepth, uv).r;
  vec4 ndc = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec4 vp = uProjInverse * ndc;
  return vp.xyz / vp.w;
}

vec3 getViewNormal(vec2 uv, vec3 pC, vec2 texel) {
  vec3 pL = getViewPos(uv - vec2(texel.x, 0.0));
  vec3 pR = getViewPos(uv + vec2(texel.x, 0.0));
  vec3 pD = getViewPos(uv - vec2(0.0, texel.y));
  vec3 pU = getViewPos(uv + vec2(0.0, texel.y));

  vec3 dX = (abs(pR.z - pC.z) < abs(pL.z - pC.z)) ? (pR - pC) : (pC - pL);
  vec3 dY = (abs(pU.z - pC.z) < abs(pD.z - pC.z)) ? (pU - pC) : (pC - pD);
  vec3 n = cross(dX, dY);
  float len = length(n);
  return len > 1e-6 ? n / len : vec3(0.0, 0.0, 1.0);
}

float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void main() {
  float depth = texture2D(tDepth, vUv).r;
  vec2 texel = 1.0 / uResolution;
  vec3 pos = getViewPos(vUv);
  vec3 normal = getViewNormal(vUv, pos, texel);

  float dist = max(0.15, -pos.z);
  float screenRadius = clamp((uRadius / dist) * 0.55, 0.008, 0.075);

  float noiseAngle = ign(gl_FragCoord.xy) * 3.14159265;
  float noiseStep = ign(gl_FragCoord.xy + vec2(17.0, 31.0));

  const int SLICES = 4;
  const int STEPS = 3;
  float occ = 0.0;

  for (int s = 0; s < SLICES; s++) {
    float angle = noiseAngle + float(s) * (3.14159265 / float(SLICES));
    vec2 dir = vec2(cos(angle), sin(angle));
    dir.x *= uResolution.y / uResolution.x;

    float maxSinPos = 0.0;
    float maxSinNeg = 0.0;

    for (int i = 1; i <= STEPS; i++) {
      float frac = (float(i) - 0.5 + 0.5 * noiseStep) / float(STEPS);
      vec2 offset = dir * (screenRadius * frac * frac);

      vec2 uvPos = clamp(vUv + offset, vec2(0.001), vec2(0.999));
      vec3 sPos = getViewPos(uvPos);
      vec3 diff = sPos - pos;
      float dLen = length(diff);
      float validP = step(0.002, dLen) * step(dLen, uRadius * 2.2);
      float falloffP = clamp(1.0 - (dLen / (uRadius * 2.0)), 0.0, 1.0);
      float hP = dot(normal, diff / max(dLen, 1e-5)) - uBias;
      maxSinPos = max(maxSinPos, max(0.0, hP) * falloffP * falloffP * validP);

      vec2 uvNeg = clamp(vUv - offset, vec2(0.001), vec2(0.999));
      vec3 sNeg = getViewPos(uvNeg);
      vec3 diffN = sNeg - pos;
      float dLenN = length(diffN);
      float validN = step(0.002, dLenN) * step(dLenN, uRadius * 2.2);
      float falloffN = clamp(1.0 - (dLenN / (uRadius * 2.0)), 0.0, 1.0);
      float hN = dot(normal, diffN / max(dLenN, 1e-5)) - uBias;
      maxSinNeg = max(maxSinNeg, max(0.0, hN) * falloffN * falloffN * validN);
    }

    occ += 0.5 * (maxSinPos + maxSinNeg);
  }

  occ /= float(SLICES);
  float visibility = mix(clamp(1.0 - occ * uFalloff, 0.15, 1.0), 1.0, step(0.9998, depth));
  gl_FragColor = vec4(visibility, clamp(dist / 12.0, 0.0, 1.0), 0.0, 1.0);
}
`;

const GTAO_COMPOSITE_FRAG = /* glsl */ `
precision highp float;

varying vec2 vUv;

uniform sampler2D tDiffuse;
uniform sampler2D tAO;
uniform vec2 uAoTexel;
uniform float uIntensity;

// Jimenez multi-bounce AO approximation: keeps warm wood & cream walls rich instead of gray
vec3 multiBounceAO(float ao, vec3 color) {
  vec3 albedo = clamp(color / (color + vec3(0.45)), 0.04, 0.95);
  vec3 a = 2.0404 * albedo - 0.3324;
  vec3 b = -4.7951 * albedo + 0.6417;
  vec3 c = 2.7552 * albedo + 0.6903;
  return max(vec3(ao), ((ao * a + b) * ao + c) * ao);
}

void main() {
  vec4 base = texture2D(tDiffuse, vUv);
  vec2 centerData = texture2D(tAO, vUv).rg;
  float centerDepth = centerData.g;

  // 3x3 depth-aware bilateral blur of half-res AO buffer
  float sumAO = 0.0;
  float sumW = 0.0;

  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      vec2 sampleUv = vUv + vec2(float(x), float(y)) * uAoTexel * 1.25;
      vec2 s = texture2D(tAO, sampleUv).rg;
      float spatialW = (x == 0 && y == 0) ? 1.5 : ((x == 0 || y == 0) ? 1.0 : 0.65);
      float depthDiff = abs(s.g - centerDepth);
      float depthW = exp(-depthDiff * 110.0);
      float w = spatialW * depthW;
      sumAO += s.r * w;
      sumW += w;
    }
  }

  float ao = sumW > 1e-4 ? sumAO / sumW : centerData.r;
  ao = mix(1.0, ao, uIntensity);

  // Protect bright emissive light sources & overexposed sky window from AO darkening
  float luma = dot(base.rgb, vec3(0.2126, 0.7152, 0.0722));
  float emissiveProtect = smoothstep(0.9, 1.8, luma);
  ao = mix(ao, 1.0, emissiveProtect);

  vec3 aoTint = multiBounceAO(ao, base.rgb);
  gl_FragColor = vec4(base.rgb * aoTint, base.a);
}
`;

class CustomGTAOPass extends Pass {
  constructor(THREE, renderer, camera, width, height, intensity = 0.42) {
    super();
    this.THREE = THREE;
    this.camera = camera;
    this.intensity = intensity;
    this.needsSwap = true;

    const halfW = Math.max(1, Math.floor(width * 0.5));
    const halfH = Math.max(1, Math.floor(height * 0.5));
    const useGLSL3 = Boolean(renderer?.capabilities?.isWebGL2 && THREE.GLSL3);

    this.aoRT = new THREE.WebGLRenderTarget(halfW, halfH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    });
    this.aoRT.texture.name = 'CustomGTAO.ao';

    this.aoMaterial = new THREE.ShaderMaterial({
      glslVersion: useGLSL3 ? THREE.GLSL3 : undefined,
      vertexShader: useGLSL3 ? FULLSCREEN_VERT_GLSL3 : FULLSCREEN_VERT,
      fragmentShader: useGLSL3 ? GTAO_RAW_FRAG_GLSL3 : GTAO_RAW_FRAG_GLSL1,
      uniforms: {
        tDepth: { value: null },
        uResolution: { value: new THREE.Vector2(halfW, halfH) },
        uProjInverse: { value: new THREE.Matrix4() },
        uRadius: { value: 0.34 },
        uFalloff: { value: 1.55 },
        uBias: { value: 0.08 },
      },
      depthTest: false,
      depthWrite: false,
    });

    this.compositeMaterial = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: GTAO_COMPOSITE_FRAG,
      uniforms: {
        tDiffuse: { value: null },
        tAO: { value: this.aoRT.texture },
        uAoTexel: { value: new THREE.Vector2(1 / halfW, 1 / halfH) },
        uIntensity: { value: intensity },
      },
      depthTest: false,
      depthWrite: false,
    });

    this._fsQuadAO = new FullScreenQuad(this.aoMaterial);
    this._fsQuadComposite = new FullScreenQuad(this.compositeMaterial);
  }

  setSize(width, height) {
    const halfW = Math.max(1, Math.floor(width * 0.5));
    const halfH = Math.max(1, Math.floor(height * 0.5));
    this.aoRT.setSize(halfW, halfH);
    this.aoMaterial.uniforms.uResolution.value.set(halfW, halfH);
    this.compositeMaterial.uniforms.uAoTexel.value.set(1 / halfW, 1 / halfH);
  }

  render(renderer, writeBuffer, readBuffer) {
    if (!readBuffer.depthTexture) {
      // Fallback passthrough if depth texture unavailable
      this.compositeMaterial.uniforms.tDiffuse.value = readBuffer.texture;
      this.compositeMaterial.uniforms.uIntensity.value = 0.0;
      renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
      this._fsQuadComposite.render(renderer);
      return;
    }

    // Step 1: Compute half-res horizon AO from scene depth
    this.aoMaterial.uniforms.tDepth.value = readBuffer.depthTexture;
    this.aoMaterial.uniforms.uProjInverse.value.copy(this.camera.projectionMatrixInverse);

    renderer.setRenderTarget(this.aoRT);
    this._fsQuadAO.render(renderer);

    // Step 2: Bilateral blur + multi-bounce composite onto HDR buffer
    this.compositeMaterial.uniforms.uIntensity.value = this.intensity;
    this.compositeMaterial.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this._fsQuadComposite.render(renderer);
  }

  dispose() {
    this.aoRT.dispose();
    this.aoMaterial.dispose();
    this.compositeMaterial.dispose();
    this._fsQuadAO.dispose();
    this._fsQuadComposite.dispose();
  }
}

// --- Subtle Filmic Vignette & Gentle Color Polish Shader (post-AgX sRGB) ---

const VignetteGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.10 },
    uSaturation: { value: 1.04 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uSaturation;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;

      // Subtle saturation preservation so AgX highlights stay lively and never look gray
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Gentle optical vignette toward screen corners
      vec2 centered = (vUv - 0.5) * vec2(1.15, 1.0);
      float dist2 = dot(centered, centered);
      float vig = 1.0 - smoothstep(0.18, 0.92, dist2) * uVignette;
      col *= vig;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), texel.a);
    }
  `,
};

/**
 * Create the quality-adaptive post-processing pipeline.
 * @param {object} ctx
 * @param {object} cfg lightingConfig
 */
export function createPostPipeline(ctx, cfg) {
  const { THREE, renderer, scene, camera } = ctx;

  let composer = null;
  let gtaoPass = null;
  let bloomPass = null;
  let smaaPass = null;
  let vignettePass = null;
  let outputPass = null;
  let renderPass = null;

  let currentQuality = ctx.quality || 'high';
  let viewWidth = Math.max(1, renderer.domElement.clientWidth || window.innerWidth || 1280);
  let viewHeight = Math.max(1, renderer.domElement.clientHeight || window.innerHeight || 720);

  const postParams = {
    bloomStrength: 0.14,
    bloomRadius: 0.55,
    bloomThreshold: 1.15,
    vignette: 0.09,
    saturation: 1.04,
  };

  function disposeComposer() {
    if (gtaoPass) {
      gtaoPass.dispose();
      gtaoPass = null;
    }
    if (bloomPass) {
      bloomPass.dispose();
      bloomPass = null;
    }
    if (smaaPass) {
      if (typeof smaaPass.dispose === 'function') smaaPass.dispose();
      smaaPass = null;
    }
    if (vignettePass) {
      if (typeof vignettePass.dispose === 'function') vignettePass.dispose();
      vignettePass = null;
    }
    if (outputPass) {
      outputPass.dispose();
      outputPass = null;
    }
    if (composer) {
      if (composer.renderTarget1) {
        if (composer.renderTarget1.depthTexture) composer.renderTarget1.depthTexture.dispose();
        composer.renderTarget1.dispose();
      }
      if (composer.renderTarget2) {
        if (composer.renderTarget2.depthTexture) composer.renderTarget2.depthTexture.dispose();
        composer.renderTarget2.dispose();
      }
      if (typeof composer.dispose === 'function') composer.dispose();
      composer = null;
    }
    renderPass = null;
  }

  function buildPipeline() {
    disposeComposer();

    const qCfg = cfg.quality[currentQuality] || cfg.quality.high;
    const pCfg = qCfg.post;
    if (!pCfg || !pCfg.enabled) {
      return; // Low quality renders directly with renderer.render()
    }

    const pr = renderer.getPixelRatio();
    const bufW = Math.max(1, Math.floor(viewWidth * pr));
    const bufH = Math.max(1, Math.floor(viewHeight * pr));

    try {
      const rtOpts = {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      };

      // High tier uses DepthTexture for zero-extra-draw-call GTAO + SMAA for AA.
      // Medium tier skips GTAO and uses WebGL2 MSAA directly if supported.
      if (!pCfg.gtao && renderer.capabilities.isWebGL2 && pCfg.msaaSamples > 0) {
        rtOpts.samples = pCfg.msaaSamples;
      }

      const rt = new THREE.WebGLRenderTarget(bufW, bufH, rtOpts);

      if (pCfg.gtao) {
        const dt1 = new THREE.DepthTexture(bufW, bufH);
        dt1.type = THREE.UnsignedIntType;
        dt1.format = THREE.DepthFormat;
        rt.depthTexture = dt1;
      }

      composer = new EffectComposer(renderer, rt);
      composer.setPixelRatio(pr);
      composer.setSize(viewWidth, viewHeight);

      // Ensure rt2 has its own independent DepthTexture so ping-pong never triggers feedback
      if (pCfg.gtao && composer.renderTarget2) {
        if (!composer.renderTarget2.depthTexture || composer.renderTarget2.depthTexture === rt.depthTexture) {
          const dt2 = new THREE.DepthTexture(bufW, bufH);
          dt2.type = THREE.UnsignedIntType;
          dt2.format = THREE.DepthFormat;
          composer.renderTarget2.depthTexture = dt2;
        }
      }

      // 1. Scene beauty + depth pass
      renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);

      // 2. Ground-Truth Ambient Occlusion (high quality only)
      if (pCfg.gtao) {
        gtaoPass = new CustomGTAOPass(THREE, renderer, camera, bufW, bufH, pCfg.gtaoBlendIntensity ?? 0.42);
        composer.addPass(gtaoPass);
      }

      // 3. Subtle HDR Bloom (triggers primarily on overexposed window sky & lit lamps)
      if (pCfg.bloom) {
        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(viewWidth, viewHeight),
          postParams.bloomStrength,
          postParams.bloomRadius,
          postParams.bloomThreshold
        );
        composer.addPass(bloomPass);
      }

      // 4. SMAA in linear space before OutputPass (for high tier where MSAA is off due to DepthTexture)
      if (pCfg.gtao) {
        smaaPass = new SMAAPass();
        composer.addPass(smaaPass);
      }

      // 5. Tone mapping (AgX) + Linear->sRGB conversion
      outputPass = new OutputPass();
      composer.addPass(outputPass);

      // 6. Subtle optical vignette + saturation preservation
      if (pCfg.vignette) {
        vignettePass = new ShaderPass(VignetteGradeShader);
        vignettePass.uniforms.uVignette.value = postParams.vignette;
        vignettePass.uniforms.uSaturation.value = postParams.saturation;
        composer.addPass(vignettePass);
      }
    } catch (err) {
      console.warn('[render/post] Failed to build EffectComposer, falling back to direct render:', err);
      disposeComposer();
    }
  }

  function setSize(w, h) {
    viewWidth = Math.max(1, w || 1);
    viewHeight = Math.max(1, h || 1);
    if (composer) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(viewWidth, viewHeight);
    }
  }

  function setQuality(q) {
    currentQuality = q || 'high';
    buildPipeline();
  }

  function setMoodParams(params) {
    if (!params) return;
    if (params.bloomStrength !== undefined) postParams.bloomStrength = params.bloomStrength;
    if (params.bloomRadius !== undefined) postParams.bloomRadius = params.bloomRadius;
    if (params.bloomThreshold !== undefined) postParams.bloomThreshold = params.bloomThreshold;
    if (params.vignette !== undefined) postParams.vignette = params.vignette;
    if (params.saturation !== undefined) postParams.saturation = params.saturation;

    if (bloomPass) {
      bloomPass.strength = postParams.bloomStrength;
      bloomPass.radius = postParams.bloomRadius;
      bloomPass.threshold = postParams.bloomThreshold;
    }
    if (vignettePass) {
      vignettePass.uniforms.uVignette.value = postParams.vignette;
      vignettePass.uniforms.uSaturation.value = postParams.saturation;
    }
  }

  function render(dt) {
    if (composer) {
      composer.render(dt);
    } else {
      renderer.render(scene, camera);
    }
  }

  function dispose() {
    disposeComposer();
  }

  buildPipeline();

  return {
    setSize,
    setQuality,
    setMoodParams,
    render,
    dispose,
  };
}
