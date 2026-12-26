/**
 * Procedural Canvas PBR Texture Generator (100% offline, zero external assets).
 *
 * For every surface family, synthesizes calibrated:
 *   - `map`          (sRGB ColorSpace, mean-calibrated to target palette HEX; RGBA when alpha-cutout)
 *   - `roughnessMap` (Linear / NoColorSpace)
 *   - `normalMap`    (Linear / NoColorSpace, generated from heightmap via toroidal Sobel filter)
 *
 * Mobile / low-quality mode automatically renders at half resolution (1/4 pixel count).
 * All generated texture sets are cached by key + resolution scale.
 */

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function hexToRgb(hex) {
  const clean = String(hex || '#ffffff').replace('#', '').trim();
  const num = parseInt(
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean,
    16
  );
  if (!Number.isFinite(num)) return [220, 220, 220];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function makeCanvas(w, h) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h);
  }
  // Minimal headless stub for Node unit checks
  return {
    width: w,
    height: h,
    getContext() {
      return {
        createImageData: (iw, ih) => ({ width: iw, height: ih, data: new Uint8ClampedArray(iw * ih * 4) }),
        putImageData() {},
      };
    },
  };
}

// Fast deterministic integer hash -> [0, 1)
function hash2(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

// Seamless toroidal 2D value noise: wraps cleanly with period (px, py)
function pNoise2(u, v, px, py, seed) {
  const x = u * px;
  const y = v * py;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);

  const x0 = xi >= 0 ? xi % px : ((xi % px) + px) % px;
  const x1 = x0 + 1 === px ? 0 : x0 + 1;
  const y0 = yi >= 0 ? yi % py : ((yi % py) + py) % py;
  const y1 = y0 + 1 === py ? 0 : y0 + 1;

  const n00 = hash2(x0, y0, seed);
  const n10 = hash2(x1, y0, seed);
  const n01 = hash2(x0, y1, seed);
  const n11 = hash2(x1, y1, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy; // [0, 1)
}

// Seamless toroidal multi-octave fBm centered around 0 (approx [-0.5, +0.5])
function pFbm2(u, v, basePx, basePy, octaves, seed, lacunarity = 2) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = Math.max(1, Math.round(basePx));
  let py = Math.max(1, Math.round(basePy));
  for (let o = 0; o < octaves; o++) {
    sum += (pNoise2(u, v, px, py, seed + o * 97) - 0.5) * 2 * amp;
    norm += amp;
    amp *= 0.5;
    px = Math.max(1, Math.round(px * lacunarity));
    py = Math.max(1, Math.round(py * lacunarity));
  }
  return norm > 0 ? (sum / norm) * 0.5 : 0;
}

// Seamless toroidal cellular / Voronoi F1 & F2 distances + cell ID hash
function pVoronoi2(u, v, cellsX, cellsY, seed, jitter = 0.85) {
  const gx = u * cellsX;
  const gy = v * cellsY;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);

  let d1 = 1e9;
  let d2 = 1e9;
  let bestId = 0;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cxRaw = ix + dx;
      const cyRaw = iy + dy;
      const cx = ((cxRaw % cellsX) + cellsX) % cellsX;
      const cy = ((cyRaw % cellsY) + cellsY) % cellsY;

      const jx = 0.5 + (hash2(cx, cy, seed) - 0.5) * jitter;
      const jy = 0.5 + (hash2(cx, cy, seed + 313) - 0.5) * jitter;

      const px = cxRaw + jx - gx;
      const py = cyRaw + jy - gy;
      const distSq = px * px + py * py;

      if (distSq < d1) {
        d2 = d1;
        d1 = distSq;
        bestId = hash2(cx, cy, seed + 787);
      } else if (distSq < d2) {
        d2 = distSq;
      }
    }
  }
  return {
    f1: Math.sqrt(d1),
    f2: Math.sqrt(d2),
    edge: Math.sqrt(d2) - Math.sqrt(d1),
    id: bestId,
  };
}

/**
 * Shifts opaque pixels in `rgba` so their average sRGB color equals `targetRgb`
 * within < 1/255, preventing darkening, gray-wash, or hue drift while keeping detail.
 */
function calibrateRgbaMean(rgba, targetRgb, strength = 0.96) {
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;
  const len = rgba.length;
  for (let i = 0; i < len; i += 4) {
    if (rgba[i + 3] >= 180) {
      sumR += rgba[i];
      sumG += rgba[i + 1];
      sumB += rgba[i + 2];
      count++;
    }
  }
  if (count === 0) return;
  const dR = (targetRgb[0] - sumR / count) * strength;
  const dG = (targetRgb[1] - sumG / count) * strength;
  const dB = (targetRgb[2] - sumB / count) * strength;

  for (let i = 0; i < len; i += 4) {
    if (rgba[i + 3] > 0) {
      rgba[i] = clampByte(Math.round(rgba[i] + dR));
      rgba[i + 1] = clampByte(Math.round(rgba[i + 1] + dG));
      rgba[i + 2] = clampByte(Math.round(rgba[i + 2] + dB));
    }
  }
}

function rgbaToCanvas(rgba, w, h) {
  const canvas = makeCanvas(w, h);
  const ctx2d = canvas.getContext('2d');
  const img = ctx2d.createImageData(w, h);
  img.data.set(rgba);
  ctx2d.putImageData(img, 0, 0);
  return canvas;
}

function scalarToGrayCanvas(values, w, h) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0, n = w * h; i < n; i++) {
    const g = clampByte(Math.round(clamp01(values[i]) * 255));
    const p = i * 4;
    rgba[p] = g;
    rgba[p + 1] = g;
    rgba[p + 2] = g;
    rgba[p + 3] = 255;
  }
  return rgbaToCanvas(rgba, w, h);
}

/**
 * Generates an OpenGL TangentSpace normal map canvas (linear space) from a [0..1]
 * heightfield using a 3x3 Sobel operator (toroidal wrap by default).
 * Accounts for CanvasTexture flipY=true (+u = +x, +v = -y).
 */
export function heightToSobelNormalCanvas(height, w, h, strength = 2.0, wrap = true) {
  const rgba = new Uint8ClampedArray(w * h * 4);

  for (let y = 0; y < h; y++) {
    const ym1 = wrap ? (y === 0 ? h - 1 : y - 1) : Math.max(0, y - 1);
    const yp1 = wrap ? (y === h - 1 ? 0 : y + 1) : Math.min(h - 1, y + 1);
    const rowM1 = ym1 * w;
    const row0 = y * w;
    const rowP1 = yp1 * w;

    for (let x = 0; x < w; x++) {
      const xm1 = wrap ? (x === 0 ? w - 1 : x - 1) : Math.max(0, x - 1);
      const xp1 = wrap ? (x === w - 1 ? 0 : x + 1) : Math.min(w - 1, x + 1);

      const tl = height[rowM1 + xm1];
      const tc = height[rowM1 + x];
      const tr = height[rowM1 + xp1];
      const ml = height[row0 + xm1];
      const mr = height[row0 + xp1];
      const bl = height[rowP1 + xm1];
      const bc = height[rowP1 + x];
      const br = height[rowP1 + xp1];

      const dX = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const dY = (bl + 2 * bc + br) - (tl + 2 * tc + tr);

      let nx = -dX * strength;
      let ny = dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const p = (row0 + x) * 4;
      rgba[p] = clampByte(Math.round((nx * 0.5 + 0.5) * 255));
      rgba[p + 1] = clampByte(Math.round((ny * 0.5 + 0.5) * 255));
      rgba[p + 2] = clampByte(Math.round((nz * 0.5 + 0.5) * 255));
      rgba[p + 3] = 255;
    }
  }

  return rgbaToCanvas(rgba, w, h);
}

export function createTextureFactory({ THREE, renderer = null, quality = 'high', isMobile = false }) {
  const resScale = isMobile || quality === 'low' ? 0.5 : 1.0;
  const maxAniso =
    renderer && renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function'
      ? Math.min(isMobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy() || 1)
      : isMobile
      ? 2
      : 4;

  const setCache = new Map();
  const texCache = new Map();
  const disposableTextures = new Set();

  function scaledDim(base) {
    return Math.max(64, Math.round(base * resScale));
  }

  function wrapCanvasTexture(canvas, { isSRGB = false, repeat = [1, 1], clamp = false } = {}) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    disposableTextures.add(tex);
    return tex;
  }

  function buildPbrSet(cacheKey, repeat, clamp, generatorFn) {
    const fullKey = `${cacheKey}@${resScale}`;
    if (setCache.has(fullKey)) return setCache.get(fullKey);

    const { colorCanvas, roughCanvas, normalCanvas } = generatorFn();
    const set = {
      map: wrapCanvasTexture(colorCanvas, { isSRGB: true, repeat, clamp }),
      roughnessMap: wrapCanvasTexture(roughCanvas, { isSRGB: false, repeat, clamp }),
      normalMap: wrapCanvasTexture(normalCanvas, { isSRGB: false, repeat, clamp }),
    };
    setCache.set(fullKey, set);
    return set;
  }

  // =========================================================================
  // 1. TEAK WOOD (直纹 + 径切山纹 + 年轮色差 + 导管毛孔; u = grain axis)
  // =========================================================================
  function getTeakGrainBase(seed = 101, poreContrast = 1.0) {
    const key = `teakBase:${seed}:${poreContrast}@${resScale}`;
    if (texCache.has(key)) return texCache.get(key);

    const w = scaledDim(512);
    const h = scaledDim(512);
    const field = new Float32Array(w * h * 3); // [toneDelta, poreAmount, height]
    const rough = new Float32Array(w * h);
    const height = new Float32Array(w * h);

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = y * w + x;

        // Quarter-sawn straight bands + gentle cathedral arch modulation
        const wave = pFbm2(u, v, 2, 4, 3, seed) * 0.55 + pFbm2(u, v, 1, 2, 2, seed + 19) * 0.32;
        const cathedral = Math.sin(v * Math.PI * 2) * 0.14 * Math.sin(u * Math.PI * 2 + 0.7);
        const ringPhase = (v * 11.0 + wave * 2.4 + cathedral) * Math.PI * 2;
        // Sharp latewood lines + wide warm earlywood zones
        const latewood = Math.pow(0.5 + 0.5 * Math.sin(ringPhase), 2.8);

        // High-frequency straight wood fibers stretched along u (grain axis)
        const fineFiber = pFbm2(u, v, 5, 76, 3, seed + 43);
        const microFiber = (pNoise2(u, v, 10, 170, seed + 71) - 0.5) * 0.5;

        // Subtle annual-ring broad tone variation (年轮色差)
        const bandHue = pFbm2(u, v, 1, 7, 2, seed + 113) * 0.7;

        // Elongated teak vessel pores (毛孔: short along v, elongated along u)
        const poreNoise = pNoise2(u, v, 26, 210, seed + 157);
        const poreGate = pNoise2(u + 0.17, v + 0.31, 14, 96, seed + 191);
        const poreThreshold = 0.855 - latewood * 0.055;
        const pore =
          poreNoise > poreThreshold && poreGate > 0.42
            ? Math.min(1, ((poreNoise - poreThreshold) / (1 - poreThreshold)) * 1.35) * poreContrast
            : 0;

        // Subtle medullary ray silkiness
        const ray = Math.max(0, pNoise2(u, v, 44, 14, seed + 239) - 0.72) * 1.4;

        const tone = -latewood * 0.34 + fineFiber * 0.24 + microFiber * 0.10 + bandHue * 0.22 + ray * 0.08;
        const hVal = clamp01(0.62 - latewood * 0.12 + fineFiber * 0.10 + microFiber * 0.05 - pore * 0.36);
        const rVal = clamp01(0.50 + latewood * 0.06 - fineFiber * 0.06 - ray * 0.05 + pore * 0.34);

        field[idx * 3] = tone;
        field[idx * 3 + 1] = pore;
        field[idx * 3 + 2] = latewood;
        height[idx] = hVal;
        rough[idx] = rVal;
      }
    }

    const base = {
      w,
      h,
      field,
      roughCanvas: scalarToGrayCanvas(rough, w, h),
      normalCanvas: heightToSobelNormalCanvas(height, w, h, 1.85, true),
    };
    texCache.set(key, base);
    return base;
  }

  function getTeakWood(
    hex,
    { seed = 101, contrast = 1.0, poreContrast = 1.0, desaturate = 0.0, repeat = [1 / 0.64, 1 / 0.44] } = {}
  ) {
    const cacheKey = `teak:${hex}:${seed}:${contrast}:${poreContrast}:${desaturate}:${repeat[0].toFixed(3)}`;
    const fullKey = `${cacheKey}@${resScale}`;
    if (setCache.has(fullKey)) return setCache.get(fullKey);

    const base = getTeakGrainBase(seed, poreContrast);
    const { w, h, field } = base;
    const rawRgb = hexToRgb(hex);
    const lum = 0.299 * rawRgb[0] + 0.587 * rawRgb[1] + 0.114 * rawRgb[2];
    const rgb =
      desaturate > 0
        ? [
            Math.round(rawRgb[0] + (lum * 1.03 - rawRgb[0]) * desaturate),
            Math.round(rawRgb[1] + (lum * 0.99 - rawRgb[1]) * desaturate),
            Math.round(rawRgb[2] + (lum * 0.92 - rawRgb[2]) * desaturate),
          ]
        : rawRgb;
    const rgba = new Uint8ClampedArray(w * h * 4);

    const baseSharedKey = `teakSharedMaps:${seed}:${poreContrast}:${repeat[0].toFixed(3)}@${resScale}`;
    let shared = texCache.get(baseSharedKey);
    if (!shared) {
      shared = {
        roughnessMap: wrapCanvasTexture(base.roughCanvas, { isSRGB: false, repeat }),
        normalMap: wrapCanvasTexture(base.normalCanvas, { isSRGB: false, repeat }),
      };
      texCache.set(baseSharedKey, shared);
    }

    const poreScale = 0.55 + 0.45 * Math.min(1.2, contrast);
    for (let i = 0, n = w * h; i < n; i++) {
      const tone = field[i * 3] * contrast;
      const pore = field[i * 3 + 1] * poreScale;
      const late = field[i * 3 + 2] * contrast;

      // Multi-hue natural wood coloring: golden-warm earlywood, rich umber latewood & pores
      const r = rgb[0] + tone * 46 - pore * 50 - late * 6;
      const g = rgb[1] + tone * 33 - pore * 38 - late * 7;
      const b = rgb[2] + tone * 19 - pore * 25 - late * 4;

      const p = i * 4;
      rgba[p] = clampByte(Math.round(r));
      rgba[p + 1] = clampByte(Math.round(g));
      rgba[p + 2] = clampByte(Math.round(b));
      rgba[p + 3] = 255;
    }

    calibrateRgbaMean(rgba, rgb);
    const colorCanvas = rgbaToCanvas(rgba, w, h);

    const set = {
      map: wrapCanvasTexture(colorCanvas, { isSRGB: true, repeat }),
      roughnessMap: shared.roughnessMap,
      normalMap: shared.normalMap,
    };
    setCache.set(fullKey, set);
    return set;
  }

  // =========================================================================
  // 2. SCHEME C VERTICAL V-GROOVE WAINSCOT (100mm slats along u, 5 slats / 0.50m)
  // =========================================================================
  function getWainscotWood(hex) {
    const repeat = [1 / 0.64, 1 / 0.50]; // u = height (0.64m), v = 5 slats * 0.10m
    return buildPbrSet(`wainscot:${hex}`, repeat, false, () => {
      const w = scaledDim(512);
      const h = scaledDim(512);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      const slatCount = 5;
      for (let y = 0; y < h; y++) {
        const v = y / h;
        const slatPos = v * slatCount;
        const slatIdx = Math.floor(slatPos) % slatCount;
        const slatF = slatPos - Math.floor(slatPos); // 0..1 across 100mm board

        // Per-slat natural color & grain offset
        const slatShift = (hash2(slatIdx, 3, 509) - 0.5) * 18;
        const uOff = hash2(slatIdx, 7, 509);
        const vOff = hash2(slatIdx, 13, 509);

        // V-groove profile near slatF = 0 or 1 (~4mm bevel seam on each side)
        const edgeDist = Math.min(slatF, 1 - slatF);
        const grooveWidth = 0.042;
        const inGroove = edgeDist < grooveWidth ? 1 - edgeDist / grooveWidth : 0;
        const vProfile = inGroove * inGroove;

        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          const su = (u + uOff) % 1;
          const sv = (v + vOff) % 1;

          const wave = pFbm2(su, sv, 2, 5, 3, 601 + slatIdx * 17) * 0.45;
          const late = Math.pow(0.5 + 0.5 * Math.sin((sv * 14 + wave * 2.2) * Math.PI * 2), 2.6);
          const fiber = pFbm2(su, sv, 5, 80, 3, 641);
          const poreN = pNoise2(su, sv, 24, 190, 677);
          const pore = poreN > 0.84 ? ((poreN - 0.84) / 0.16) * 0.85 : 0;

          const tone = -late * 0.30 + fiber * 0.24;
          const grooveDark = vProfile * 76;

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(rgb[0] + slatShift + tone * 40 - pore * 42 - grooveDark));
          rgba[p + 1] = clampByte(Math.round(rgb[1] + slatShift * 0.72 + tone * 28 - pore * 30 - grooveDark * 0.82));
          rgba[p + 2] = clampByte(Math.round(rgb[2] + slatShift * 0.45 + tone * 16 - pore * 20 - grooveDark * 0.65));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.72 - late * 0.08 + fiber * 0.08 - pore * 0.22 - vProfile * 0.58);
          rough[idx] = clamp01(0.50 + late * 0.05 + pore * 0.26 + vProfile * 0.36);
        }
      }

      calibrateRgbaMean(rgba, rgb, 0.85);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 2.4, true),
      };
    });
  }

  // =========================================================================
  // 3. STAGGERED TEAK FLOOR (120mm x 900mm planks, 1.80m x 1.80m tile: 2 x 15)
  // =========================================================================
  function getFloorPlanks(hex) {
    const repeat = [1 / 1.8, 1 / 1.8];
    return buildPbrSet(`floorPlanks:${hex}`, repeat, false, () => {
      const w = scaledDim(1024);
      const h = scaledDim(1024);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      const rows = 15; // 15 * 0.12m = 1.80m
      const cols = 2;  // 2 * 0.90m = 1.80m
      const staggers = [0.0, 0.37, 0.71, 0.19, 0.54, 0.86, 0.28, 0.63, 0.09, 0.44, 0.79, 0.23, 0.58, 0.91, 0.33];

      for (let y = 0; y < h; y++) {
        const v = y / h;
        const rowPos = v * rows;
        const rowIdx = Math.floor(rowPos) % rows;
        const rowF = rowPos - Math.floor(rowPos); // 0..1 across 120mm plank width
        const stagger = staggers[rowIdx];

        // Long seam between 120mm rows (~2.2mm micro-bevel)
        const dRowEdge = Math.min(rowF, 1 - rowF);
        const rowSeam = dRowEdge < 0.022 ? 1 - dRowEdge / 0.022 : 0;

        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          const uShifted = (u + stagger) % 1;
          const colPos = uShifted * cols;
          const colIdx = Math.floor(colPos) % cols;
          const colF = colPos - Math.floor(colPos); // 0..1 along 900mm plank length

          // Short butt-joint seam between 900mm planks (~2.2mm -> 0.0025 of 900mm)
          const dColEdge = Math.min(colF, 1 - colF);
          const colSeam = dColEdge < 0.0045 ? 1 - dColEdge / 0.0045 : 0;
          const seam = Math.max(rowSeam, colSeam);
          const seamCurve = seam * seam;

          // Distinct per-plank ID (30 unique planks in tile)
          const plankId = rowIdx * cols + colIdx;
          const valShift = (hash2(plankId, 11, 907) - 0.5) * 24;   // ±12 sRGB lightness variation
          const warmShift = (hash2(plankId, 29, 907) - 0.5) * 10;  // subtle golden vs reddish warmth
          const puOff = hash2(plankId, 47, 907);
          const pvOff = hash2(plankId, 73, 907);
          const ringScale = 8 + Math.floor(hash2(plankId, 97, 907) * 6);

          const pu = (u + puOff) % 1;
          const pv = (rowF * 0.28 + pvOff) % 1;

          const wave = pFbm2(pu, pv, 3, 4, 3, 1009 + plankId * 7) * 0.5;
          const late = Math.pow(0.5 + 0.5 * Math.sin((pv * ringScale + wave * 2.1) * Math.PI * 2), 2.5);
          const fiber = pFbm2(pu, pv, 6, 90, 3, 1103);
          const poreN = pNoise2(pu, pv, 32, 220, 1201);
          const pore = poreN > 0.85 ? ((poreN - 0.85) / 0.15) * 0.9 : 0;

          const tone = -late * 0.30 + fiber * 0.22;
          const seamDark = seamCurve * 64;

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(rgb[0] + valShift + warmShift * 0.6 + tone * 38 - pore * 42 - seamDark));
          rgba[p + 1] = clampByte(Math.round(rgb[1] + valShift * 0.72 + warmShift * 0.15 + tone * 26 - pore * 31 - seamDark * 0.82));
          rgba[p + 2] = clampByte(Math.round(rgb[2] + valShift * 0.46 - warmShift * 0.35 + tone * 15 - pore * 20 - seamDark * 0.65));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.74 - late * 0.08 + fiber * 0.07 - pore * 0.22 - seamCurve * 0.56);
          // Slight plank-to-plank satin variation + matte seams & pores
          const plankRoughShift = (hash2(plankId, 131, 907) - 0.5) * 0.06;
          rough[idx] = clamp01(0.52 + plankRoughShift + late * 0.05 - fiber * 0.04 + pore * 0.26 + seamCurve * 0.36);
        }
      }

      calibrateRgbaMean(rgba, rgb, 0.92);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 2.2, true),
      };
    });
  }

  // =========================================================================
  // 4. SHIKKUI LIME PLASTER & MATTE WALL PAINT (低频漆喰斑驳 ±2% + 微滚涂肌理)
  // =========================================================================
  function getPaintStippleBase() {
    const key = `paintStippleBaseV2@${resScale}`;
    if (texCache.has(key)) return texCache.get(key);

    const w = scaledDim(512);
    const h = scaledDim(512);
    const stipple = new Float32Array(w * h);
    const patina = new Float32Array(w * h);
    const rough = new Float32Array(w * h);
    const height = new Float32Array(w * h);

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = y * w + x;

        // Multi-scale trowel plaster micro-grain + low-frequency shikkui mottling (漆喰斑驳)
        const micro = pFbm2(u, v, 56, 56, 3, 2003);
        const trowel = pFbm2(u, v, 14, 22, 2, 2027);
        const shikkuiCloud = pFbm2(u, v, 3, 3, 3, 2053) * 0.72 + pFbm2(u, v, 7, 5, 2, 2081) * 0.28;

        const s = micro * 0.58 + trowel * 0.42;
        stipple[idx] = s;
        patina[idx] = shikkuiCloud;
        height[idx] = clamp01(0.5 + s * 0.24 + shikkuiCloud * 0.16);
        // §4.3 roughness strictly in [0.88..0.95] so large white wall areas feel tactile, never plastic
        rough[idx] = clamp01(0.915 - s * 0.045 + shikkuiCloud * 0.045);
      }
    }

    const repeat = [1 / 1.25, 1 / 1.25];
    const base = {
      w,
      h,
      repeat,
      stipple,
      patina,
      roughnessMap: wrapCanvasTexture(scalarToGrayCanvas(rough, w, h), { isSRGB: false, repeat }),
      normalMap: wrapCanvasTexture(heightToSobelNormalCanvas(height, w, h, 0.92, true), { isSRGB: false, repeat }),
    };
    texCache.set(key, base);
    return base;
  }

  function getMattePaint(hex, { aged = false } = {}) {
    const fullKey = `mattePaintV2:${hex}:${aged ? 1 : 0}@${resScale}`;
    if (setCache.has(fullKey)) return setCache.get(fullKey);

    const base = getPaintStippleBase();
    const { w, h, stipple, patina, repeat } = base;
    const rgb = hexToRgb(hex);
    const rgba = new Uint8ClampedArray(w * h * 4);
    // Scheme A shikkui mottling: ±2% luminance (~±5.2 sRGB); Scheme B aged olive patina: ±14 sRGB
    const cloudAmp = aged ? 15.0 : 9.5;

    for (let i = 0, n = w * h; i < n; i++) {
      const delta = stipple[i] * 4.5 + patina[i] * cloudAmp;
      const p = i * 4;
      rgba[p] = clampByte(Math.round(rgb[0] + delta));
      rgba[p + 1] = clampByte(Math.round(rgb[1] + delta * 0.96));
      rgba[p + 2] = clampByte(Math.round(rgb[2] + delta * 0.89));
      rgba[p + 3] = 255;
    }

    calibrateRgbaMean(rgba, rgb);
    const set = {
      map: wrapCanvasTexture(rgbaToCanvas(rgba, w, h), { isSRGB: true, repeat }),
      roughnessMap: base.roughnessMap,
      normalMap: base.normalMap,
    };
    setCache.set(fullKey, set);
    return set;
  }

  // =========================================================================
  // 5. WASHI PAPER (暖和纸 #EDE4D1: 云龙楮皮细纤维 + 6% 七宝唐紙暗纹)
  // =========================================================================
  function getWashiPaper(hex) {
    const repeat = [1 / 0.36, 1 / 0.36];
    return buildPbrSet(`washiV2:${hex}`, repeat, false, () => {
      const w = scaledDim(512);
      const h = scaledDim(512);
      const rgb = hexToRgb(hex);
      const fiberBuf = new Float32Array(w * h);
      const barkBuf = new Float32Array(w * h);

      // Stamp 560 delicate curved kozo/mulberry fibers onto toroidal buffer
      const fiberCount = Math.round(520 * resScale + 160);
      for (let f = 0; f < fiberCount; f++) {
        let fx = hash2(f, 1, 3001) * w;
        let fy = hash2(f, 2, 3001) * h;
        let angle = hash2(f, 3, 3001) * Math.PI * 2;
        const curvature = (hash2(f, 4, 3001) - 0.5) * 0.08;
        const steps = Math.round((16 + hash2(f, 5, 3001) * 32) * resScale);
        const isBark = hash2(f, 6, 3001) > 0.94;
        const weight = 0.24 + hash2(f, 7, 3001) * 0.52;

        for (let s = 0; s < steps; s++) {
          const xi = ((Math.round(fx) % w) + w) % w;
          const yi = ((Math.round(fy) % h) + h) % h;
          const taper = Math.sin(((s + 0.5) / steps) * Math.PI);
          const idx = yi * w + xi;
          if (isBark) {
            barkBuf[idx] = Math.min(1, barkBuf[idx] + weight * taper * 0.8);
          } else {
            fiberBuf[idx] = Math.min(1, fiberBuf[idx] + weight * taper);
          }
          angle += curvature;
          fx += Math.cos(angle) * 0.9;
          fy += Math.sin(angle) * 0.9;
        }
      }

      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);
      const shippoCells = 6; // 6 interlocking Shippō circles per 0.36m = 6cm Taisho motif

      for (let y = 0; y < h; y++) {
        const v = y / h;
        const gvA = (v * shippoCells) % 1;
        const gvB = (v * shippoCells + 0.5) % 1;

        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          // Taisho Romantic Karakami Shippō-tsunagi (七宝唐紙云母暗纹, ~5.5% subtle mica sheen)
          const guA = (u * shippoCells) % 1;
          const guB = (u * shippoCells + 0.5) % 1;
          const rA = Math.abs(Math.hypot(guA - 0.5, gvA - 0.5) - 0.5);
          const rB = Math.abs(Math.hypot(guB - 0.5, gvB - 0.5) - 0.5);
          const ringDist = Math.min(rA, rB);
          const karakami = ringDist < 0.042 ? 1 - smoothstep(0.014, 0.042, ringDist) : 0;

          const laidLine = Math.sin(v * Math.PI * 2 * 64) * 0.5 + 0.5;
          const pulp = pFbm2(u, v, 7, 7, 3, 3049);
          const micro = pFbm2(u, v, 38, 38, 2, 3079);
          const fib = fiberBuf[idx];
          const bark = barkBuf[idx];

          const delta = pulp * 9 + micro * 5 + fib * 9.5 + laidLine * 2.0 + karakami * 10.5;
          const p = idx * 4;
          rgba[p] = clampByte(Math.round(rgb[0] + delta - bark * 26));
          rgba[p + 1] = clampByte(Math.round(rgb[1] + delta * 0.95 - bark * 32));
          rgba[p + 2] = clampByte(Math.round(rgb[2] + delta * 0.87 - bark * 38));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.45 + pulp * 0.13 + micro * 0.11 + fib * 0.28 + karakami * 0.06 + bark * 0.1);
          // Karakami mica print catches slightly softer sheen (lower roughness by 0.09)
          rough[idx] = clamp01(0.87 - fib * 0.09 - karakami * 0.09 + micro * 0.05);
        }
      }

      calibrateRgbaMean(rgba, rgb);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 1.35, true),
      };
    });
  }

  // =========================================================================
  // 6. LINEN / COTTON WEAVE (经纬交织 + 亚麻竹节纱; shared weave normal/roughness)
  // =========================================================================
  function getLinenWeaveBase() {
    const key = `linenWeaveBase@${resScale}`;
    if (texCache.has(key)) return texCache.get(key);

    const w = scaledDim(512);
    const h = scaledDim(512);
    const weaveTone = new Float32Array(w * h);
    const slubTone = new Float32Array(w * h);
    const rough = new Float32Array(w * h);
    const height = new Float32Array(w * h);

    const threads = isMobile ? 64 : 88; // threads across 0.18m tile (~2mm thread pitch)
    for (let y = 0; y < h; y++) {
      const v = y / h;
      const weftSlub = pFbm2(0.31, v, 2, 26, 2, 4007);
      const weftPhase = v * threads * Math.PI;

      for (let x = 0; x < w; x++) {
        const u = x / w;
        const idx = y * w + x;

        const warpSlub = pFbm2(u, 0.73, 26, 2, 2, 4027);
        const warpPhase = u * threads * Math.PI;

        // Plain-weave alternating over-under yarn lobes
        const sx = Math.abs(Math.sin(warpPhase));
        const sy = Math.abs(Math.sin(weftPhase));
        const parity = (Math.floor(u * threads) + Math.floor(v * threads)) & 1;
        const yarnCrown = parity === 0 ? sx * (0.65 + 0.35 * sy) : sy * (0.65 + 0.35 * sx);

        // Occasional organic linen slubs (thicker yarn segments)
        const slubH = Math.max(0, pNoise2(u, v, 5, 52, 4057) - 0.68) * 2.1;
        const slubV = Math.max(0, pNoise2(u, v, 52, 5, 4091) - 0.70) * 1.9;
        const slub = slubH + slubV + (warpSlub + weftSlub) * 0.35;

        const fuzz = pFbm2(u, v, 6, 6, 2, 4127);

        weaveTone[idx] = (yarnCrown - 0.52) * 0.9 + fuzz * 0.35;
        slubTone[idx] = slub;
        height[idx] = clamp01(0.32 + yarnCrown * 0.42 + slub * 0.18 + fuzz * 0.08);
        rough[idx] = clamp01(0.86 - yarnCrown * 0.10 + fuzz * 0.06);
      }
    }

    const repeat = [1 / 0.18, 1 / 0.18];
    const base = {
      w,
      h,
      repeat,
      weaveTone,
      slubTone,
      roughnessMap: wrapCanvasTexture(scalarToGrayCanvas(rough, w, h), { isSRGB: false, repeat }),
      normalMap: wrapCanvasTexture(heightToSobelNormalCanvas(height, w, h, 1.45, true), { isSRGB: false, repeat }),
    };
    texCache.set(key, base);
    return base;
  }

  function getLinenFabric(hex, { contrast = 1.0 } = {}) {
    const fullKey = `linen:${hex}:${contrast}@${resScale}`;
    if (setCache.has(fullKey)) return setCache.get(fullKey);

    const base = getLinenWeaveBase();
    const { w, h, weaveTone, slubTone, repeat } = base;
    const rgb = hexToRgb(hex);
    const rgba = new Uint8ClampedArray(w * h * 4);

    for (let i = 0, n = w * h; i < n; i++) {
      const wt = weaveTone[i] * 22 * contrast;
      const st = (slubTone[i] - 0.12) * 16 * contrast;
      const d = wt + st;
      const p = i * 4;
      rgba[p] = clampByte(Math.round(rgb[0] + d));
      rgba[p + 1] = clampByte(Math.round(rgb[1] + d * 0.97));
      rgba[p + 2] = clampByte(Math.round(rgb[2] + d * 0.91));
      rgba[p + 3] = 255;
    }

    calibrateRgbaMean(rgba, rgb);
    const set = {
      map: wrapCanvasTexture(rgbaToCanvas(rgba, w, h), { isSRGB: true, repeat }),
      roughnessMap: base.roughnessMap,
      normalMap: base.normalMap,
    };
    setCache.set(fullKey, set);
    return set;
  }

  // =========================================================================
  // 7. STRIPED FABRIC (条纹布: 经纬纱染细条纹 along u; even stripes or twin ticking)
  // =========================================================================
  function getStripedFabric(primaryHex, secondaryHex, { mode = 'even' } = {}) {
    const repeat = [1 / 0.24, 1 / 0.24];
    return buildPbrSet(`stripe:${mode}:${primaryHex}:${secondaryHex}`, repeat, false, () => {
      const w = scaledDim(512);
      const h = scaledDim(512);
      const cA = hexToRgb(primaryHex);
      const cB = hexToRgb(secondaryHex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      const threads = isMobile ? 72 : 96;
      const stripeCount = mode === 'ticking' ? 3 : 8; // 8 pairs / 0.24m = 15mm stripes!

      for (let y = 0; y < h; y++) {
        const v = y / h; // stripes run along u -> vary across v!
        const sp = (v * stripeCount) % 1;

        let stripeMix = 0; // 0 = secondary (cream), 1 = primary (olive/oat/navy)
        if (mode === 'ticking') {
          // Cream throw blanket with classic twin fine olive/charcoal ticking lines
          const d1 = Math.abs(sp - 0.44);
          const d2 = Math.abs(sp - 0.56);
          const line1 = d1 < 0.036 ? 1 - smoothstep(0.018, 0.036, d1) : 0;
          const line2 = d2 < 0.036 ? 1 - smoothstep(0.018, 0.036, d2) : 0;
          stripeMix = Math.max(line1, line2);
        } else {
          // Crisp yarn-dyed 15mm bedding stripes (ref 1.png & 5.png)
          const edgeA = smoothstep(0.0, 0.045, sp);
          const edgeB = 1 - smoothstep(0.475, 0.52, sp);
          stripeMix = Math.min(edgeA, edgeB);
        }

        const sy = Math.abs(Math.sin(v * threads * Math.PI));

        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          const sx = Math.abs(Math.sin(u * threads * Math.PI));
          const parity = (Math.floor(u * threads) + Math.floor(v * threads)) & 1;
          const yarnCrown = parity === 0 ? sx * (0.65 + 0.35 * sy) : sy * (0.65 + 0.35 * sx);

          // Yarn-dyed heathering: weft cream threads cross colored warp threads slightly
          const yarnMix = clamp01(stripeMix * (parity === 0 ? 1.0 : 0.84) + (parity === 1 ? 0.05 : 0));
          const slub = pFbm2(u, v, 8, 42, 2, 5009) * 14;
          const shade = (yarnCrown - 0.52) * 20 + slub;

          const r = cB[0] + (cA[0] - cB[0]) * yarnMix + shade;
          const g = cB[1] + (cA[1] - cB[1]) * yarnMix + shade * 0.97;
          const b = cB[2] + (cA[2] - cB[2]) * yarnMix + shade * 0.92;

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(r));
          rgba[p + 1] = clampByte(Math.round(g));
          rgba[p + 2] = clampByte(Math.round(b));
          rgba[p + 3] = 255;

          // Subtle waffle/rib relief
          const rib = mode === 'ticking' ? Math.sin(u * Math.PI * 2 * 32) * 0.06 : 0;
          height[idx] = clamp01(0.36 + yarnCrown * 0.42 + rib + stripeMix * 0.04);
          rough[idx] = clamp01(0.85 - yarnCrown * 0.09);
        }
      }

      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 1.4, true),
      };
    });
  }

  // =========================================================================
  // 8. HEXAGONAL RATTAN WEAVE WITH ALPHA (藤编六角眼镂空 + 穿插高低法线)
  // =========================================================================
  function getRattanWeave(hex) {
    // 6x4 hexagonal kagome lattice tile -> crisp on both pendant lathe & storage baskets
    const repeat = [1 / 0.14, 1 / 0.14];
    return buildPbrSet(`rattan:${hex}`, repeat, false, () => {
      const w = scaledDim(512);
      const h = scaledDim(512);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      // Periodic 3-axis kagome lattice:
      // Strip 0: horizontal (N0 * v)
      // Strip 1: diagonal + (N * u + M * v)
      // Strip 2: diagonal - (N * u - M * v)
      // Using integer periods Nu=6, Mv=3 -> 100% seamless toroidal tile!
      const Nu = 6;
      const Mv = 3;
      const stripHalfW = 0.184; // slimmer bamboo cane strips -> ~45% crisp hexagonal open holes (ref 9.jpg)

      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          // Phases in [0, 1) for the 3 intersecting bamboo/rattan cane families
          const pHoriz = (((2 * Mv * v + 0.5) % 1) + 1) % 1;
          const pDiagA = (((Nu * u + Mv * v) % 1) + 1) % 1;
          const pDiagB = (((Nu * u - Mv * v) % 1) + 1) % 1;

          const d0 = Math.abs(pHoriz - 0.5);
          const d1 = Math.abs(pDiagA - 0.5);
          const d2 = Math.abs(pDiagB - 0.5);

          // Along-strip coordinates for fiber striations & over-under arch phase
          const s0 = Nu * u;
          const s1 = (Nu * u - 3 * Mv * v) * 0.5;
          const s2 = (Nu * u + 3 * Mv * v) * 0.5;

          // Over/under elevation oscillation for authentic interlocking weave
          const e0 = d0 < stripHalfW ? 0.55 + 0.16 * Math.cos(s0 * Math.PI * 2) + (1 - (d0 / stripHalfW) ** 2) * 0.26 : -1;
          const e1 = d1 < stripHalfW ? 0.55 + 0.16 * Math.cos((s1 + 0.33) * Math.PI * 2) + (1 - (d1 / stripHalfW) ** 2) * 0.26 : -1;
          const e2 = d2 < stripHalfW ? 0.55 - 0.16 * Math.cos((s2 + 0.67) * Math.PI * 2) + (1 - (d2 / stripHalfW) ** 2) * 0.26 : -1;

          let topElev = -1;
          let topDist = 1;
          let stripId = -1;
          if (e0 > topElev) {
            topElev = e0;
            topDist = d0 / stripHalfW;
            stripId = 0;
          }
          if (e1 > topElev) {
            topElev = e1;
            topDist = d1 / stripHalfW;
            stripId = 1;
          }
          if (e2 > topElev) {
            topElev = e2;
            topDist = d2 / stripHalfW;
            stripId = 2;
          }

          const p = idx * 4;
          if (stripId < 0) {
            // Hexagonal openwork hole (alpha = 0 -> alphaTest discards & casts dappled shadow!)
            rgba[p] = rgb[0];
            rgba[p + 1] = rgb[1];
            rgba[p + 2] = rgb[2];
            rgba[p + 3] = 0;
            height[idx] = 0.0;
            rough[idx] = 0.9;
          } else {
            // Rounded cane profile + longitudinal cane fiber lines + contact AO shadow where strips cross
            const crown = Math.sqrt(Math.max(0, 1 - topDist * topDist));
            const overlapCount = (e0 > 0 ? 1 : 0) + (e1 > 0 ? 1 : 0) + (e2 > 0 ? 1 : 0);
            const contactAO = overlapCount > 1 ? 0.88 : 1.0;

            const fiber =
              stripId === 0
                ? pFbm2(u, v, 8, 96, 2, 6101)
                : stripId === 1
                ? pFbm2((u + v) % 1, (u - v + 1) % 1, 64, 10, 2, 6131)
                : pFbm2((u - v + 1) % 1, (u + v) % 1, 64, 10, 2, 6163);

            const stripTint = (stripId - 1) * 6;
            const shade = (crown - 0.62) * 34 + fiber * 18 + stripTint;

            rgba[p] = clampByte(Math.round((rgb[0] + shade) * contactAO));
            rgba[p + 1] = clampByte(Math.round((rgb[1] + shade * 0.84) * contactAO));
            rgba[p + 2] = clampByte(Math.round((rgb[2] + shade * 0.62) * contactAO));
            // Crisp anti-aliased edge around alphaTest=0.45
            const edgeAlpha = clamp01((1 - topDist) * 7.5);
            rgba[p + 3] = clampByte(Math.round(edgeAlpha * 255));

            height[idx] = clamp01(topElev * 0.85 + fiber * 0.06);
            rough[idx] = clamp01(0.62 - crown * 0.14 + fiber * 0.08);
          }
        }
      }

      calibrateRgbaMean(rgba, rgb, 0.88);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 2.5, true),
      };
    });
  }

  // =========================================================================
  // 9. NATURAL PRESSED CORK (软木颗粒)
  // =========================================================================
  function getCork(hex) {
    const repeat = [1 / 0.26, 1 / 0.26];
    return buildPbrSet(`cork:${hex}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          // Multi-scale pressed cork granules + dark inter-granule resin crevices
          const c1 = pVoronoi2(u, v, 38, 38, 7001, 0.9);
          const c2 = pVoronoi2(u, v, 82, 82, 7043, 0.9);
          const micro = pFbm2(u, v, 64, 64, 2, 7079);

          const chipTone = (c1.id - 0.5) * 34 + (c2.id - 0.5) * 20 + micro * 12;
          const crevice = c1.edge < 0.085 ? 1 - c1.edge / 0.085 : 0;
          const pit = c2.edge < 0.06 ? (1 - c2.edge / 0.06) * 0.65 : 0;
          const darkPit = Math.max(crevice, pit);

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(rgb[0] + chipTone - darkPit * 44));
          rgba[p + 1] = clampByte(Math.round(rgb[1] + chipTone * 0.78 - darkPit * 36));
          rgba[p + 2] = clampByte(Math.round(rgb[2] + chipTone * 0.56 - darkPit * 26));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.72 + (c1.id - 0.5) * 0.14 + micro * 0.08 - darkPit * 0.48);
          rough[idx] = clamp01(0.82 + darkPit * 0.14 - (c1.id - 0.5) * 0.06);
        }
      }

      calibrateRgbaMean(rgba, rgb);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 2.0, true),
      };
    });
  }

  // =========================================================================
  // 10. PEGBOARD WITH ALPHA SLOTS (SKÅDIS 竖胶囊孔洞洞板; u=horizontal, v=vertical)
  // =========================================================================
  function getPegboard(hex) {
    // 0.08m x 0.08m seamless tile containing 2x4 staggered vertical capsule holes
    // Horizontal col spacing = 40mm; vertical staggered row step = 20mm
    // Capsule slot = 5.4mm wide x 14.5mm tall (matches ref 2.png!)
    const repeat = [1 / 0.08, 1 / 0.08];
    return buildPbrSet(`pegboard:${hex}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      // 4 staggered slot centers in normalized [0..1] x [0..1] tile (0.08m x 0.08m)
      const slots = [
        [0.25, 0.125],
        [0.75, 0.375],
        [0.25, 0.625],
        [0.75, 0.875],
      ];
      const slotRadius = 0.034; // 0.034 * 80mm = 2.72mm radius -> 5.44mm slot width
      const slotHalfSeg = 0.056; // (0.056*2 + 0.068) * 80mm = 14.4mm total capsule height!
      const bevelW = 0.016;

      for (let y = 0; y < h; y++) {
        const v = (y + 0.5) / h;
        for (let x = 0; x < w; x++) {
          const u = (x + 0.5) / w;
          const idx = y * w + x;

          // Signed distance to nearest vertical capsule slot (with toroidal wrap)
          let minSdf = 1e9;
          for (let s = 0; s < slots.length; s++) {
            let du = Math.abs(u - slots[s][0]);
            if (du > 0.5) du = 1 - du;
            let dv = Math.abs(v - slots[s][1]);
            if (dv > 0.5) dv = 1 - dv;

            const qv = Math.max(0, dv - slotHalfSeg);
            const sdf = Math.hypot(du, qv) - slotRadius;
            if (sdf < minSdf) minSdf = sdf;
          }

          const micro = pFbm2(u, v, 14, 14, 2, 8011);
          const p = idx * 4;

          if (minSdf < 0) {
            // Inside through-hole
            const edgeAA = clamp01(1 + minSdf / 0.006);
            rgba[p] = clampByte(rgb[0] - 28);
            rgba[p + 1] = clampByte(rgb[1] - 28);
            rgba[p + 2] = clampByte(rgb[2] - 26);
            rgba[p + 3] = clampByte(Math.round(edgeAA * 110)); // < alphaTest (0.45 * 255 = 115)
            height[idx] = 0.0;
            rough[idx] = 0.6;
          } else {
            // Subtle CNC punched rim bevel around every slot
            const rim = minSdf < bevelW ? minSdf / bevelW : 1.0;
            const smoothRim = rim * rim * (3 - 2 * rim);
            const delta = micro * 4 - (1 - smoothRim) * 14;

            rgba[p] = clampByte(Math.round(rgb[0] + delta));
            rgba[p + 1] = clampByte(Math.round(rgb[1] + delta));
            rgba[p + 2] = clampByte(Math.round(rgb[2] + delta * 0.95));
            rgba[p + 3] = 255;

            height[idx] = clamp01(0.35 + smoothRim * 0.58 + micro * 0.03);
            rough[idx] = clamp01(0.42 + (1 - smoothRim) * 0.14 - micro * 0.03);
          }
        }
      }

      calibrateRgbaMean(rgba, rgb);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 2.2, true),
      };
    });
  }

  // =========================================================================
  // 11. FLUTED GLASS & CLEAR GLASS (长虹玻璃圆柱竖棱法线 along u; 清玻微起伏)
  // =========================================================================
  function getFlutedGlass(hex) {
    // 8 cylindrical flutes across v per 0.12m = 15mm architectural reed pitch; flutes run along u
    const repeat = [1 / 0.12, 1 / 0.12];
    return buildPbrSet(`flutedGlass:${hex}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      const flutes = 8;
      for (let y = 0; y < h; y++) {
        const v = y / h;
        const fPos = (v * flutes) % 1; // 0..1 across one 15mm reed
        const centered = (fPos - 0.5) * 2; // -1..+1
        // Smooth convex cylindrical reed profile + crisp valley crease
        const cyl = Math.sqrt(Math.max(0.02, 1 - centered * centered * 0.96));
        const valley = Math.pow(Math.abs(centered), 4.0);

        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          // Slight drawn-glass organic ripple along reed length u
          const glassWave = pFbm2(u, v, 3, 16, 2, 9007) * 0.035;
          const shade = (cyl - 0.65) * 12 - valley * 8;

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(rgb[0] + shade));
          rgba[p + 1] = clampByte(Math.round(rgb[1] + shade));
          rgba[p + 2] = clampByte(Math.round(rgb[2] + shade));
          // Clearer in reed centers (~0.70*opacity), denser refractive line at reed valleys (1.0*opacity)
          rgba[p + 3] = clampByte(Math.round((0.70 + valley * 0.30) * 255));

          height[idx] = clamp01(cyl * 0.92 + glassWave);
          // Crisp glossy reed crest (0.06), slightly frosted refractive valley (0.22)
          rough[idx] = clamp01(0.06 + valley * 0.16 + Math.abs(glassWave) * 0.25);
        }
      }

      calibrateRgbaMean(rgba, rgb, 0.8);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 3.6, true),
      };
    });
  }

  function getClearGlass(hex) {
    const repeat = [1 / 0.8, 1 / 0.8];
    return buildPbrSet(`clearGlass:${hex}`, repeat, false, () => {
      const w = scaledDim(128);
      const h = scaledDim(128);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;
          const wave = pFbm2(u, v, 3, 3, 2, 9109);
          const p = idx * 4;
          rgba[p] = rgb[0];
          rgba[p + 1] = rgb[1];
          rgba[p + 2] = rgb[2];
          rgba[p + 3] = 255;
          height[idx] = clamp01(0.5 + wave * 0.08);
          rough[idx] = clamp01(0.07 + Math.abs(wave) * 0.04);
        }
      }

      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 0.35, true),
      };
    });
  }

  // =========================================================================
  // 12. VINTAGE DISTRESSED PERSIAN RUG (复古褪色波斯地毯: 深海蓝 / 铁锈红 / 米白; 0..1 UV)
  // =========================================================================
  function getPersianRug() {
    return buildPbrSet('persianRug:v1', [1, 1], true, () => {
      const w = scaledDim(1024);
      const h = scaledDim(1024);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      // Authentic faded antique Persian palette (ref 9.jpg)
      const cNavy = [36, 48, 77];      // 褪色深海蓝 #24304D
      const cIndigo = [54, 67, 94];    // 灰靛蓝
      const cRust = [148, 72, 53];     // 复古铁锈红 #944835
      const cTerracotta = [171, 98, 73];
      const cCream = [223, 213, 193];  // 旧米白 #DFD5C1
      const cOchre = [173, 142, 92];   // 褪色芥末金
      const cOlive = [115, 118, 86];   // 旧橄榄灰绿

      const knotsU = isMobile ? 180 : 280;
      const knotsV = isMobile ? 230 : 360;

      for (let y = 0; y < h; y++) {
        const v = (y + 0.5) / h;
        // Symmetrical rug coordinates from center (0..0.5) and from edge (0..0.5)
        const sy = Math.abs(v - 0.5) * 2; // 0 at center, 1 at N/S edge
        const ey = 0.5 - Math.abs(v - 0.5); // 0 at edge, 0.5 at center

        for (let x = 0; x < w; x++) {
          const u = (x + 0.5) / w;
          const idx = y * w + x;

          const sx = Math.abs(u - 0.5) * 2; // 0 at center, 1 at E/W edge
          const ex = 0.5 - Math.abs(u - 0.5);
          // Aspect-corrected border distance (rug is 1.40m x 1.80m -> X borders slightly wider in UV)
          const borderDist = Math.min(ex * 0.82, ey * 1.05);

          let baseCol = cRust;

          // Quantize slightly to carpet knot grid so motifs look authentically hand-knotted!
          const ku = Math.floor(u * knotsU) / knotsU;
          const kv = Math.floor(v * knotsV) / knotsV;
          const ksx = Math.abs(ku - 0.5) * 2;
          const ksy = Math.abs(kv - 0.5) * 2;

          // --- A. Multi-band ornamental Persian border ---
          if (borderDist < 0.022) {
            // Outer selvedge binding (deep navy-charcoal)
            baseCol = cNavy;
          } else if (borderDist < 0.048) {
            // Outer guard stripe (cream ground with tiny alternating rust/navy rosettes)
            const cell = ((Math.floor(ku * 48) + Math.floor(kv * 62)) & 1) === 0;
            const dot = Math.sin(ku * Math.PI * 96) * Math.sin(kv * Math.PI * 124);
            baseCol = dot > 0.25 ? (cell ? cRust : cNavy) : cCream;
          } else if (borderDist < 0.056) {
            baseCol = cNavy;
          } else if (borderDist < 0.128) {
            // Main Herati / palmette wide border (deep sea blue ground + rust/cream/ochre floral motifs)
            baseCol = cNavy;
            const along = ex * 0.82 < ey * 1.05 ? kv * 18 : ku * 14;
            const across = (borderDist - 0.056) / 0.072; // 0..1 across main border
            const motifU = Math.abs(((along % 1) + 1) % 1 - 0.5) * 2; // 0..1 symmetrical repeat
            const motifV = Math.abs(across - 0.5) * 2;
            const diamond = motifU + motifV;
            const petal = Math.abs(Math.sin(along * Math.PI * 2)) * (1 - motifV);

            if (diamond < 0.58) {
              baseCol = diamond < 0.26 ? cCream : cRust;
            } else if (petal > 0.52 && motifV < 0.72) {
              baseCol = cOchre;
            } else if (Math.abs(diamond - 0.78) < 0.11) {
              baseCol = cCream;
            }
          } else if (borderDist < 0.136) {
            baseCol = cOchre;
          } else if (borderDist < 0.162) {
            // Inner minor floral vine guard band (cream ground + navy/rust vine)
            const vine = Math.sin((ku * 34 + kv * 44) * Math.PI);
            baseCol = Math.abs(vine) < 0.34 ? cNavy : vine > 0.68 ? cRust : cCream;
          } else if (borderDist < 0.170) {
            baseCol = cNavy;
          } else {
            // --- B. Central Field (faded rust-terracotta field + spandrels + stepped medallion) ---
            baseCol = cRust;

            // Normalize field interior coordinates
            const fx = ksx / 0.66;
            const fy = ksy / 0.68;
            // Stepped Persian diamond/lobed medallion metric
            const dL1 = fx * 0.95 + fy * 0.82;
            const dL2 = Math.hypot(fx * 1.02, fy * 0.88);
            const lobe = Math.cos(Math.atan2(fy, fx) * 4) * 0.055;
            const med = dL1 * 0.58 + dL2 * 0.42 + lobe;

            // Corner spandrels (四角隅纹 in deep sea blue & cream)
            const cornerDist = (1 - fx) * 0.85 + (1 - fy) * 0.85 + lobe * 0.6;

            // Intricate field lattice (Herati botanical trellis)
            const latX = Math.abs(((ku * 16) % 1) - 0.5) * 2;
            const latY = Math.abs(((kv * 20) % 1) - 0.5) * 2;
            const trellis = Math.abs(latX + latY - 1.0);
            const floret = Math.hypot(latX - 0.5, latY - 0.5);

            if (med < 0.14) {
              // Innermost star core
              baseCol = med < 0.06 ? cRust : cCream;
            } else if (med < 0.36) {
              // Navy central medallion with cream & ochre arabesque
              baseCol = cNavy;
              if (trellis < 0.16) baseCol = cCream;
              else if (floret < 0.18) baseCol = cOchre;
              else if (Math.abs(med - 0.25) < 0.025) baseCol = cTerracotta;
            } else if (med < 0.41) {
              // Cream scalloped medallion outline
              baseCol = cCream;
            } else if (med < 0.45) {
              baseCol = cNavy;
            } else if (cornerDist < 0.44) {
              // Corner spandrels
              baseCol = cornerDist > 0.39 ? cCream : cIndigo;
              if (cornerDist <= 0.39 && trellis < 0.18) baseCol = cCream;
              else if (cornerDist <= 0.39 && floret < 0.17) baseCol = cRust;
            } else {
              // Main rust-red field with subtle botanical lattice motifs
              if (trellis < 0.13) baseCol = cNavy;
              else if (floret < 0.15) baseCol = cCream;
              else if (floret < 0.23 && ((Math.floor(ku * 16) + Math.floor(kv * 20)) & 1) === 0) {
                baseCol = cOlive;
              }
            }
          }

          // --- C. Vintage Stone-Washed Abrash & Distress Wear (褪色做旧质感, ref 9.jpg) ---
          // Horizontal wool-dye abrash striations + organic worn patches fading toward warmoat/cream
          const abrash = pFbm2(u, v, 2, 28, 3, 10103) * 0.5 + 0.5; // 0..1 horizontal dye variation
          const wearCloud = pFbm2(u, v, 4, 4, 3, 10141) + pFbm2(u, v, 11, 11, 2, 10177) * 0.45;
          const wear = clamp01(0.24 + wearCloud * 0.72); // 0.05..0.68 vintage wear

          // Short-pile woven carpet knot bump
          const kx = Math.abs(Math.sin(u * knotsU * Math.PI));
          const ky = Math.abs(Math.sin(v * knotsV * Math.PI));
          const knot = kx * ky;
          const knotJitter = (hash2(Math.floor(u * knotsU), Math.floor(v * knotsV), 10211) - 0.5) * 16;

          const abrashShift = (abrash - 0.5) * 18;
          const knotShade = (knot - 0.45) * 20 + knotJitter * 0.6;

          let r = baseCol[0] + abrashShift + knotShade;
          let g = baseCol[1] + abrashShift * 0.92 + knotShade * 0.95;
          let b = baseCol[2] + abrashShift * 0.85 + knotShade * 0.9;

          // Blend worn areas softly toward faded antique cream-oat wool threads
          r = r + (cCream[0] - 6 - r) * wear * 0.56;
          g = g + (cCream[1] - 6 - g) * wear * 0.56;
          b = b + (cCream[2] - 8 - b) * wear * 0.56;

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(r));
          rgba[p + 1] = clampByte(Math.round(g));
          rgba[p + 2] = clampByte(Math.round(b));
          rgba[p + 3] = 255;

          // Worn areas have slightly lower pile height & higher matte wool roughness
          height[idx] = clamp01(0.35 + knot * 0.42 * (1 - wear * 0.38) - wear * 0.14);
          rough[idx] = clamp01(0.88 - knot * 0.06 + wear * 0.07);
        }
      }

      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 1.45, false),
      };
    });
  }

  // =========================================================================
  // 13. PEBBLE GRAIN LEATHER (棕褐鞍皮荔枝纹颗粒)
  // =========================================================================
  function getLeatherGrain(hex) {
    const repeat = [1 / 0.16, 1 / 0.16];
    return buildPbrSet(`leather:${hex}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          // Fine leather pebble Voronoi cells + subtle natural hide patina
          const cell = pVoronoi2(u, v, 56, 56, 11003, 0.85);
          const subCell = pVoronoi2(u, v, 112, 112, 11047, 0.8);
          const patina = pFbm2(u, v, 5, 5, 3, 11087);

          const crown = smoothstep(0.0, 0.24, cell.edge) * 0.75 + smoothstep(0.0, 0.22, subCell.edge) * 0.25;
          const crease = 1 - crown;
          const delta = patina * 14 + (crown - 0.62) * 18 - crease * 12;

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(rgb[0] + delta));
          rgba[p + 1] = clampByte(Math.round(rgb[1] + delta * 0.78));
          rgba[p + 2] = clampByte(Math.round(rgb[2] + delta * 0.58));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.32 + crown * 0.52 + patina * 0.08);
          // Supple satin on pebble tops (~0.42), matte inside micro-creases (~0.68)
          rough[idx] = clamp01(0.42 + crease * 0.28 - patina * 0.04);
        }
      }

      calibrateRgbaMean(rgba, rgb);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 1.55, true),
      };
    });
  }

  // =========================================================================
  // 14. BRUSHED METAL / CHROME / MATTE IRON (拉丝镀铬 & 哑光黑铁)
  // =========================================================================
  function getBrushedMetal(hex, { isChrome = false } = {}) {
    const repeat = [1 / 0.22, 1 / 0.22];
    return buildPbrSet(`metal:${hex}:${isChrome ? 'cr' : 'fe'}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          // Fine directional brushed streaks along u + isotropic micro-grain
          const brush = pFbm2(u, v, 6, 110, 2, 12007);
          const grain = pFbm2(u, v, 42, 42, 2, 12041);
          const delta = isChrome ? brush * 7 + grain * 2 : brush * 6 + grain * 7;

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(rgb[0] + delta));
          rgba[p + 1] = clampByte(Math.round(rgb[1] + delta));
          rgba[p + 2] = clampByte(Math.round(rgb[2] + delta));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.5 + (isChrome ? brush * 0.14 : grain * 0.18 + brush * 0.08));
          // Chrome roughnessMap normalized near 1.0 so material.roughness=0.15 yields ~0.13..0.15 in shader;
          // Black iron encodes [0.40..0.53] directly with material.roughness=1.0.
          rough[idx] = isChrome
            ? clamp01(0.94 - brush * 0.12 + Math.abs(grain) * 0.06)
            : clamp01(0.46 + grain * 0.09 - brush * 0.04);
        }
      }

      calibrateRgbaMean(rgba, rgb);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, isChrome ? 0.45 : 0.75, true),
      };
    });
  }

  // =========================================================================
  // 15. SATIN LACQUER / MOLDED PLASTIC / CERAMIC / BOTANICAL / SOIL
  // =========================================================================
  function getSatinSurface(hex, { baseRough = 0.38, grainAmp = 0.05, normalAmp = 0.4 } = {}) {
    const repeat = [1 / 0.35, 1 / 0.35];
    return buildPbrSet(`satin:${hex}:${baseRough}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;
          const micro = pFbm2(u, v, 36, 36, 2, 13003);
          const soft = pFbm2(u, v, 8, 8, 2, 13037);
          const delta = micro * 3.5 + soft * 2.5;

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(rgb[0] + delta));
          rgba[p + 1] = clampByte(Math.round(rgb[1] + delta));
          rgba[p + 2] = clampByte(Math.round(rgb[2] + delta));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.5 + micro * 0.14 + soft * 0.08);
          rough[idx] = clamp01(baseRough + micro * grainAmp + soft * (grainAmp * 0.6));
        }
      }

      calibrateRgbaMean(rgba, rgb);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, normalAmp, true),
      };
    });
  }

  function getCeramicStoneware(hex) {
    // Artisanal Japanese stoneware glaze: subtle wheel-thrown ripple + tiny iron speckles
    const repeat = [1 / 0.24, 1 / 0.24];
    return buildPbrSet(`ceramic:${hex}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        const throwRing = Math.sin(v * Math.PI * 2 * 14) * 0.04;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          const glaze = pFbm2(u, v, 10, 10, 2, 14009);
          const speckN = pNoise2(u, v, 72, 72, 14051);
          const speck = speckN > 0.945 ? ((speckN - 0.945) / 0.055) * 24 : 0;

          const delta = glaze * 5 + throwRing * 20 - speck;
          const p = idx * 4;
          rgba[p] = clampByte(Math.round(rgb[0] + delta));
          rgba[p + 1] = clampByte(Math.round(rgb[1] + delta - speck * 0.15));
          rgba[p + 2] = clampByte(Math.round(rgb[2] + delta - speck * 0.3));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.5 + glaze * 0.14 + throwRing - speck * 0.004);
          rough[idx] = clamp01(0.31 - glaze * 0.06 + (speck > 0 ? 0.22 : 0));
        }
      }

      calibrateRgbaMean(rgba, rgb);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 0.65, true),
      };
    });
  }

  function getPlantFoliage(hex) {
    // Opaque waxy botanical surface (works cleanly on both leaf meshes and deep-green calendar board)
    const repeat = [1 / 0.22, 1 / 0.22];
    return buildPbrSet(`plantLeaf:${hex}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          const veins = pFbm2(u, v, 14, 34, 3, 15013);
          const cell = pFbm2(u, v, 44, 44, 2, 15053);
          const tone = veins * 14 + cell * 6;

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(rgb[0] + tone * 0.72));
          rgba[p + 1] = clampByte(Math.round(rgb[1] + tone));
          rgba[p + 2] = clampByte(Math.round(rgb[2] + tone * 0.55));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.5 + veins * 0.2 + cell * 0.08);
          rough[idx] = clamp01(0.46 - veins * 0.07 + cell * 0.05);
        }
      }

      calibrateRgbaMean(rgba, rgb);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 0.9, true),
      };
    });
  }

  function getPottingSoil(hex) {
    const repeat = [1 / 0.16, 1 / 0.16];
    return buildPbrSet(`soil:${hex}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          const crumb = pVoronoi2(u, v, 42, 42, 16001, 0.92);
          const grit = pFbm2(u, v, 64, 64, 2, 16033);
          const perlite = crumb.id > 0.965 ? 36 : 0;
          const tone = (crumb.id - 0.5) * 22 + grit * 14 + perlite;

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(rgb[0] + tone));
          rgba[p + 1] = clampByte(Math.round(rgb[1] + tone * 0.85));
          rgba[p + 2] = clampByte(Math.round(rgb[2] + tone * 0.72));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.4 + smoothstep(0, 0.25, crumb.edge) * 0.42 + grit * 0.16);
          rough[idx] = clamp01(0.93 - (crumb.id - 0.5) * 0.06);
        }
      }

      calibrateRgbaMean(rgba, rgb, 0.85);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 2.2, true),
      };
    });
  }

  // =========================================================================
  // 16. V2 VINTAGE BRASS (复古温润黄铜 #B08D57 + ~20% 氧化暗斑 #6E5631, rough 0.32..0.55)
  // =========================================================================
  function getVintageBrass(baseHex = '#B08D57', patinaHex = '#6E5631') {
    const repeat = [1 / 0.18, 1 / 0.18];
    return buildPbrSet(`vintageBrass:${baseHex}:${patinaHex}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const cBase = hexToRgb(baseHex);
      const cPat = hexToRgb(patinaHex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          // ~20% low-frequency oxidation tarnish patches + fine hand-rubbed satin grain
          const oxField = pFbm2(u, v, 4, 4, 3, 17011) + pFbm2(u, v, 11, 11, 2, 17041) * 0.35 + 0.5;
          const patina = smoothstep(0.58, 0.78, oxField); // ~20-22% oxidized patches
          const brush = pFbm2(u, v, 7, 86, 2, 17077);
          const micro = pFbm2(u, v, 38, 38, 2, 17107);

          const polish = brush * 9 + micro * 5;
          const r = cBase[0] + (cPat[0] - cBase[0]) * patina + polish;
          const g = cBase[1] + (cPat[1] - cBase[1]) * patina + polish * 0.88;
          const b = cBase[2] + (cPat[2] - cBase[2]) * patina + polish * 0.68;

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(r));
          rgba[p + 1] = clampByte(Math.round(g));
          rgba[p + 2] = clampByte(Math.round(b));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.55 + brush * 0.12 + micro * 0.08 - patina * 0.18);
          // §4.2 roughness strictly 0.32..0.55: warm antique brass in daylight, soft glint under night lamps
          rough[idx] = clamp01(0.35 + patina * 0.17 + (micro + 0.3) * 0.05 - brush * 0.03);
        }
      }

      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 0.75, true),
      };
    });
  }

  // =========================================================================
  // 17. V2 NATURAL VINTAGE OAK (中古栎木 T3 #B07E4F: 中对比直纹 + 虎斑髓线射线纹, rough ~0.62)
  // =========================================================================
  function getNaturalOak(hex = '#B07E4F') {
    const repeat = [1 / 0.56, 1 / 0.36];
    return buildPbrSet(`naturalOak:${hex}`, repeat, false, () => {
      const w = scaledDim(384);
      const h = scaledDim(384);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          // Straight quarter-sawn oak rings + open oak vessel pores + silver-grain medullary rays
          const wave = pFbm2(u, v, 2, 5, 3, 18013) * 0.36;
          const late = Math.pow(0.5 + 0.5 * Math.sin((v * 15.0 + wave * 2.0) * Math.PI * 2), 2.4);
          const fiber = pFbm2(u, v, 6, 88, 3, 18049);

          // Characteristic oak medullary rays (少量射线纹/虎斑)
          const rayField = pNoise2(u, v + u * 0.12, 18, 28, 18089);
          const rayGate = pNoise2(u, v, 5, 9, 18121);
          const ray = rayField > 0.78 && rayGate > 0.48 ? ((rayField - 0.78) / 0.22) * 0.85 : 0;

          const poreN = pNoise2(u, v, 28, 190, 18163);
          const pore = poreN > 0.84 ? ((poreN - 0.84) / 0.16) * 0.75 : 0;

          const tone = -late * 0.24 + fiber * 0.20 + ray * 0.22;
          const p = idx * 4;
          rgba[p] = clampByte(Math.round(rgb[0] + tone * 34 - pore * 32));
          rgba[p + 1] = clampByte(Math.round(rgb[1] + tone * 26 - pore * 25));
          rgba[p + 2] = clampByte(Math.round(rgb[2] + tone * 17 - pore * 17));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.62 - late * 0.08 + fiber * 0.08 + ray * 0.05 - pore * 0.26);
          // §4.2 roughness centered around 0.62
          rough[idx] = clamp01(0.61 + late * 0.04 - ray * 0.06 + pore * 0.16 - fiber * 0.03);
        }
      }

      calibrateRgbaMean(rgba, rgb);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 1.55, true),
      };
    });
  }

  // =========================================================================
  // 18. V2 AGED CEDAR (旧杉木 T4 #B39472 / 晚材 #8A6A4A: 强直纹 + 偏灰 + 磕碰法线, rough ~0.82)
  // =========================================================================
  function getAgedCedar(baseHex = '#B39472', lateHex = '#8A6A4A') {
    const repeat = [1 / 0.52, 1 / 0.30];
    return buildPbrSet(`agedCedar:${baseHex}:${lateHex}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const cEarly = hexToRgb(baseHex);
      const cLate = hexToRgb(lateHex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          // Strong straight Japanese sugi annual bands along u
          const wave = pFbm2(u, v, 2, 4, 2, 19009) * 0.22;
          const band = Math.pow(0.5 + 0.5 * Math.sin((v * 18.0 + wave * 1.8) * Math.PI * 2), 2.1);
          const fiber = pFbm2(u, v, 8, 96, 3, 19051);
          const weather = pFbm2(u, v, 4, 8, 2, 19087);

          // Occasional vintage crate dings / dents (少量磕碰凹痕)
          const dentCell = pVoronoi2(u, v, 9, 14, 19139, 0.92);
          const dent = dentCell.id > 0.87 && dentCell.f1 < 0.19 ? (1 - dentCell.f1 / 0.19) * 0.45 : 0;

          let r = cEarly[0] + (cLate[0] - cEarly[0]) * band * 0.85 + fiber * 18 + weather * 10 - dent * 16;
          let g = cEarly[1] + (cLate[1] - cEarly[1]) * band * 0.85 + fiber * 15 + weather * 9 - dent * 14;
          let b = cEarly[2] + (cLate[2] - cEarly[2]) * band * 0.85 + fiber * 12 + weather * 8 - dent * 11;

          // §4.2 Desaturate ~10% slightly toward weathered silver-taupe
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          r = r + (lum - r) * 0.11;
          g = g + (lum - g) * 0.11;
          b = b + (lum - b) * 0.10;

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(r));
          rgba[p + 1] = clampByte(Math.round(g));
          rgba[p + 2] = clampByte(Math.round(b));
          rgba[p + 3] = 255;

          // Hard winter latewood ridges stand slightly proud on weathered brushed cedar; dents press inward
          height[idx] = clamp01(0.54 + band * 0.18 + fiber * 0.10 - dent * 0.42);
          // §4.2 dry raw crate cedar roughness centered around 0.82
          rough[idx] = clamp01(0.82 - band * 0.05 + Math.abs(fiber) * 0.06 + dent * 0.08);
        }
      }

      calibrateRgbaMean(rgba, cEarly, 0.72);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 1.95, true),
      };
    });
  }

  // =========================================================================
  // 19. V2 COGNAC VINTAGE LEATHER (干邑旧皮 #8A4E2A, 磨浅 #A86A3E, rough 0.45..0.60)
  // =========================================================================
  function getCognacLeather(baseHex = '#8A4E2A', wornHex = '#A86A3E') {
    const repeat = [1 / 0.22, 1 / 0.22];
    return buildPbrSet(`cognacLeather:${baseHex}:${wornHex}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const cBase = hexToRgb(baseHex);
      const cWorn = hexToRgb(wornHex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          // Fine suitcase calfskin grain + vintage travel scuff/burnish streaks toward #A86A3E
          const grainCell = pVoronoi2(u, v, 68, 68, 20011, 0.85);
          const crown = smoothstep(0.0, 0.22, grainCell.edge);
          const crease = 1 - crown;

          const wearPatch = clamp01(pFbm2(u, v, 4, 4, 3, 20047) * 1.15 + 0.28);
          const scuffLine = Math.max(0, pNoise2(u + v * 0.35, v - u * 0.2, 6, 48, 20089) - 0.82) * 2.2;
          const wornMix = clamp01(wearPatch * 0.48 + scuffLine * 0.45);

          const shade = (crown - 0.6) * 14 - crease * 10;
          const r = cBase[0] + (cWorn[0] - cBase[0]) * wornMix + shade;
          const g = cBase[1] + (cWorn[1] - cBase[1]) * wornMix + shade * 0.76;
          const b = cBase[2] + (cWorn[2] - cBase[2]) * wornMix + shade * 0.54;

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(r));
          rgba[p + 1] = clampByte(Math.round(g));
          rgba[p + 2] = clampByte(Math.round(b));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.42 + crown * 0.42 - scuffLine * 0.14);
          // §4.2 roughness strictly in [0.45..0.60]
          rough[idx] = clamp01(0.46 + crease * 0.11 + scuffLine * 0.06);
        }
      }

      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 1.35, true),
      };
    });
  }

  // =========================================================================
  // 20. V2 KRAFT PAPER (牛皮纸 #B08960: 细木浆纤维噪声, rough ~0.92, sheen 0)
  // =========================================================================
  function getKraftPaper(hex = '#B08960') {
    const repeat = [1 / 0.24, 1 / 0.24];
    return buildPbrSet(`kraftPaper:${hex}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const rgb = hexToRgb(hex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          const fiberH = pFbm2(u, v, 14, 72, 2, 21013);
          const fiberV = pFbm2(u, v, 72, 14, 2, 21031);
          const pulp = pFbm2(u, v, 12, 12, 3, 21067);
          const fleckN = pNoise2(u, v, 84, 84, 21101);
          const fleck = fleckN > 0.94 ? ((fleckN - 0.94) / 0.06) * 20 : 0;

          const delta = (fiberH + fiberV) * 8 + pulp * 9 - fleck;
          const p = idx * 4;
          rgba[p] = clampByte(Math.round(rgb[0] + delta));
          rgba[p + 1] = clampByte(Math.round(rgb[1] + delta * 0.88));
          rgba[p + 2] = clampByte(Math.round(rgb[2] + delta * 0.72));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.5 + (fiberH + fiberV) * 0.16 + pulp * 0.12);
          // §4.2 matte kraft cardboard roughness ~0.92
          rough[idx] = clamp01(0.92 - pulp * 0.03 + (fleck > 0 ? 0.03 : 0));
        }
      }

      calibrateRgbaMean(rgba, rgb);
      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 1.05, true),
      };
    });
  }

  // =========================================================================
  // 21. V2 AMBER GLAZE CERAMIC (飴釉陶 #7A4321 -> 流淌 #A86A34, 口沿露胎 #C9B59A, rough ~0.18)
  // =========================================================================
  function getAmberCeramic(baseHex = '#7A4321', flowHex = '#A86A34', clayHex = '#C9B59A') {
    const repeat = [3, 1]; // wraps seamlessly 3x around LatheGeometry circumference; v=0..1 base-to-rim
    return buildPbrSet(`amberCeramic:${baseHex}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const cBase = hexToRgb(baseHex);
      const cFlow = hexToRgb(flowHex);
      const cClay = hexToRgb(clayHex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      for (let y = 0; y < h; y++) {
        const v = y / h;
        // Wheel-thrown subtle horizontal ribs + unglazed stoneware rim/foot accent (口沿露胎)
        const throwRib = Math.sin(v * Math.PI * 2 * 16) * 0.5 + 0.5;
        const rimDist = Math.abs(v - 0.89); // LatheGeometry rim zone
        const rawClayMask = rimDist < 0.048 ? (1 - smoothstep(0.015, 0.048, rimDist)) * 0.82 : 0;

        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          // Vertical ame-yu caramel glaze drip curtains pooling darker in valleys & glowing on ribs
          const drip = pFbm2(u, v, 9, 3, 3, 22013) + pFbm2(u, v, 22, 6, 2, 22051) * 0.4;
          const flowMix = clamp01(0.38 + drip * 0.95 + (throwRib - 0.5) * 0.30);
          const kilnSpeck = pNoise2(u, v, 64, 64, 22091) > 0.95 ? -16 : 0;

          let r = cBase[0] + (cFlow[0] - cBase[0]) * flowMix + kilnSpeck;
          let g = cBase[1] + (cFlow[1] - cBase[1]) * flowMix + kilnSpeck * 0.8;
          let b = cBase[2] + (cFlow[2] - cBase[2]) * flowMix + kilnSpeck * 0.6;

          if (rawClayMask > 0) {
            r = r + (cClay[0] - r) * rawClayMask;
            g = g + (cClay[1] - g) * rawClayMask;
            b = b + (cClay[2] - b) * rawClayMask;
          }

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(r));
          rgba[p + 1] = clampByte(Math.round(g));
          rgba[p + 2] = clampByte(Math.round(b));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.5 + (throwRib - 0.5) * 0.14 + drip * 0.18 - rawClayMask * 0.10);
          // §4.2 glossy ame-yu glaze ~0.18, unglazed clay lip matte ~0.76
          rough[idx] = clamp01(0.18 - flowMix * 0.04 + rawClayMask * 0.58);
        }
      }

      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 0.85, true),
      };
    });
  }

  // =========================================================================
  // 22. V2 INDIGO SASHIKO FABRIC (藍染古布 #2E3F5C + 刺子绣米白短虚线 #D8D2C4, rough ~0.85)
  // =========================================================================
  function getIndigoSashiko(baseHex = '#2E3F5C', stitchHex = '#D8D2C4') {
    const repeat = [1 / 0.20, 1 / 0.20];
    return buildPbrSet(`indigoSashiko:${baseHex}:${stitchHex}`, repeat, false, () => {
      const w = scaledDim(256);
      const h = scaledDim(256);
      const cIndigo = hexToRgb(baseHex);
      const cStitch = hexToRgb(stitchHex);
      const rgba = new Uint8ClampedArray(w * h * 4);
      const rough = new Float32Array(w * h);
      const height = new Float32Array(w * h);

      const threads = isMobile ? 64 : 88;
      // Subtle traditional Japanese sashiko running-stitch columns (12 rows across 0.20m = ~16.6mm spacing)
      const stitchCols = 12;
      const stitchCycles = 24; // ~4mm dash + 4mm gap

      for (let y = 0; y < h; y++) {
        const v = y / h;
        const sy = Math.abs(Math.sin(v * threads * Math.PI));

        for (let x = 0; x < w; x++) {
          const u = x / w;
          const idx = y * w + x;

          const sx = Math.abs(Math.sin(u * threads * Math.PI));
          const parity = (Math.floor(u * threads) + Math.floor(v * threads)) & 1;
          const yarnCrown = parity === 0 ? sx * (0.65 + 0.35 * sy) : sy * (0.65 + 0.35 * sx);

          // Hand-dyed plant indigo unevenness (藍染ムラ) + slub yarn
          const dyeMura = pFbm2(u, v, 5, 5, 3, 23017) * 16 + pFbm2(u, v, 14, 40, 2, 23053) * 10;

          // Sashiko short white dashed running stitches along u (staggered between adjacent rows)
          const rowIdx = Math.floor(v * stitchCols);
          const rowF = (v * stitchCols) % 1;
          const rowDist = Math.abs(rowF - 0.5);
          const dashPhase = (u * stitchCycles + (rowIdx & 1) * 0.5) % 1;
          // Every 2nd row carries a delicate fine running-stitch thread
          const onRow = (rowIdx % 2 === 0) && rowDist < 0.055;
          const inDash = dashPhase > 0.14 && dashPhase < 0.54;
          let stitchMask = 0;
          if (onRow && inDash) {
            const cap = Math.min((dashPhase - 0.14) / 0.07, (0.54 - dashPhase) / 0.07, 1);
            const prof = 1 - rowDist / 0.055;
            stitchMask = clamp01(cap * prof * 0.88);
          }

          const weaveShade = (yarnCrown - 0.52) * 16 + dyeMura;
          let r = cIndigo[0] + weaveShade * 0.78;
          let g = cIndigo[1] + weaveShade * 0.88;
          let b = cIndigo[2] + weaveShade;

          if (stitchMask > 0) {
            r = r + (cStitch[0] - r) * stitchMask;
            g = g + (cStitch[1] - g) * stitchMask;
            b = b + (cStitch[2] - b) * stitchMask;
          }

          const p = idx * 4;
          rgba[p] = clampByte(Math.round(r));
          rgba[p + 1] = clampByte(Math.round(g));
          rgba[p + 2] = clampByte(Math.round(b));
          rgba[p + 3] = 255;

          height[idx] = clamp01(0.34 + yarnCrown * 0.38 + stitchMask * 0.24);
          // §4.2 matte vintage homespun cotton roughness ~0.85
          rough[idx] = clamp01(0.86 - yarnCrown * 0.06 + stitchMask * 0.04);
        }
      }

      return {
        colorCanvas: rgbaToCanvas(rgba, w, h),
        roughCanvas: scalarToGrayCanvas(rough, w, h),
        normalCanvas: heightToSobelNormalCanvas(height, w, h, 1.45, true),
      };
    });
  }

  function dispose() {
    for (const tex of disposableTextures) {
      if (tex && typeof tex.dispose === 'function') tex.dispose();
    }
    disposableTextures.clear();
    setCache.clear();
    texCache.clear();
  }

  return {
    resScale,
    getTeakWood,
    getWainscotWood,
    getFloorPlanks,
    getMattePaint,
    getWashiPaper,
    getLinenFabric,
    getStripedFabric,
    getRattanWeave,
    getCork,
    getPegboard,
    getFlutedGlass,
    getClearGlass,
    getPersianRug,
    getLeatherGrain,
    getBrushedMetal,
    getSatinSurface,
    getCeramicStoneware,
    getPlantFoliage,
    getPottingSoil,
    getVintageBrass,
    getNaturalOak,
    getAgedCedar,
    getCognacLeather,
    getKraftPaper,
    getAmberCeramic,
    getIndigoSashiko,
    dispose,
  };
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export default createTextureFactory;
