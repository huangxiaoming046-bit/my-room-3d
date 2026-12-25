import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Deterministic 2D hash / value noise for organic cloth wrinkles & natural variation.
 */
function hash2(ix, iy) {
  let n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function noise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/**
 * Multi-octave fractal noise returning roughly [-1, 1].
 */
export function fbm2(x, y, octaves = 3) {
  let value = 0;
  let amp = 0.55;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += (noise2(x * freq, y * freq) * 2 - 1) * amp;
    norm += amp;
    freq *= 2.07;
    amp *= 0.48;
  }
  return value / norm;
}

/**
 * Soft crease/ridge noise for natural cloth fold lines.
 */
export function ridge2(x, y) {
  const n = noise2(x, y) * 2 - 1;
  return 1 - Math.abs(n);
}

/**
 * Safely merges an array of BufferGeometries by converting to non-indexed
 * and ensuring matching attribute sets (position, normal, uv, optional color).
 */
export function safeMerge(geometries, keepColor = false) {
  const list = [];
  for (const raw of geometries) {
    if (!raw || !raw.attributes || !raw.attributes.position) continue;
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    const count = g.attributes.position.count;
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra attributes like tangent/uv1 that break mergeGeometries
    for (const key of Object.keys(g.attributes)) {
      if (key === 'position' || key === 'normal' || key === 'uv') continue;
      if (keepColor && key === 'color') continue;
      g.deleteAttribute(key);
    }
    if (keepColor && !g.attributes.color) {
      const colors = new Float32Array(count * 3);
      colors.fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
    g.clearGroups();
    list.push(g);
  }
  if (list.length === 0) return new THREE.BufferGeometry();
  const merged = mergeGeometries(list, false);
  for (const g of list) g.dispose();
  return merged;
}

/**
 * Creates a plump, stuffed pillow / cushion geometry with pinched seams,
 * soft corner ears, subtle head-rest dimple, and organic cloth creases.
 * Local center = (0, 0, 0); bottom rests near y = -thickness * bottomRatio.
 */
export function createPillowGeometry(width, depth, thickness, opts = {}) {
  const segX = opts.segX ?? 24;
  const segZ = opts.segZ ?? 20;
  const indent = opts.indent ?? 0.012;
  const wrinkle = opts.wrinkle ?? 0.008;
  const seed = opts.seed ?? 1.7;
  const bottomRatio = opts.bottomRatio ?? 0.38;
  const uvScale = opts.uvScale ?? 1.4;
  const swapUV = opts.swapUV ?? false;
  const plush = Boolean(opts.plush); // rounded pinched-corner sofa/accent cushion style

  const cols = segX + 1;
  const rows = segZ + 1;
  const sideVerts = cols * rows;
  const totalVerts = sideVerts * 2;

  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = [];

  for (let iz = 0; iz <= segZ; iz++) {
    const v = (iz / segZ) * 2 - 1; // -1..1
    const v2 = v * v;
    for (let ix = 0; ix <= segX; ix++) {
      const u = (ix / segX) * 2 - 1; // -1..1
      const u2 = u * u;

      // Accent cushions pull corners softly inward & add a natural top "karate chop" slouch
      let x;
      let z;
      if (plush) {
        // Taper corners slightly inward so silhouette is plump & organic, not a rigid square block
        const cornerSoft = 1 - 0.10 * (u2 * v2);
        const waistPull = 1 - 0.035 * Math.sin(Math.abs(u) * Math.PI) * v2;
        x = u * (width * 0.5) * cornerSoft * waistPull;
        // Subtle casual top-edge karate-chop dip along v = -1 (top edge when propped upright)
        const topChop = v < -0.25 ? 0.065 * Math.exp(-u2 * 3.2) * Math.pow((-v - 0.25) / 0.75, 1.5) : 0;
        z = (v + topChop) * (depth * 0.5) * cornerSoft;
      } else {
        // Subtle corner "ears" like real sewn sleeping pillows
        const ear = 1 + 0.045 * u2 * v2;
        x = u * (width * 0.5) * ear;
        z = v * (depth * 0.5) * ear;
      }

      // Plump dome profile pinching smoothly to 0 at perimeter seam
      const edge = Math.max(0, (1 - u2) * (1 - v2));
      const dome = Math.pow(edge, plush ? 0.52 : 0.40);

      // Corner diagonal crease lines + mid-cushion gravity slouch fold for accent cushions
      const cornerFactor = (1 - dome) * dome * 3.6;
      const crease =
        Math.sin((Math.abs(u) - Math.abs(v)) * 8.0 + seed) * (plush ? 0.0085 : 0.005) * cornerFactor;
      const slouchFold = plush
        ? -0.011 * Math.exp(-Math.pow((v - 0.14) * 3.8, 2)) * (0.45 + 0.55 * (1 - u2))
        : 0;

      // Organic fabric puff & micro-wrinkles
      const clothNoise =
        fbm2(u * 2.6 + seed, v * 2.6 - seed * 0.7, 3) * wrinkle * (0.25 + 0.75 * dome);

      // Gentle head-rest / plump center depression
      const dimple = indent * Math.exp(-(u2 * 2.6 + v2 * 2.0));

      const seamLift = (plush ? 0.007 : 0.004) * fbm2(u * 3.5 + seed, v * 3.5 + seed, 2) * (1 - dome);

      const topY =
        thickness * (1 - bottomRatio) * dome - dimple + crease + slouchFold + clothNoise + seamLift;
      const botY =
        -thickness * bottomRatio * Math.pow(edge, plush ? 0.56 : 0.55) + clothNoise * 0.4 + seamLift;

      const idxTop = iz * cols + ix;
      const idxBot = sideVerts + idxTop;

      positions[idxTop * 3] = x;
      positions[idxTop * 3 + 1] = topY;
      positions[idxTop * 3 + 2] = z;

      positions[idxBot * 3] = x;
      positions[idxBot * 3 + 1] = botY;
      positions[idxBot * 3 + 2] = z;

      const su = (u * 0.5 + 0.5) * width * uvScale;
      const sv = (v * 0.5 + 0.5) * depth * uvScale;
      uvs[idxTop * 2] = swapUV ? sv : su;
      uvs[idxTop * 2 + 1] = swapUV ? su : sv;
      uvs[idxBot * 2] = swapUV ? sv : su;
      uvs[idxBot * 2 + 1] = swapUV ? su : sv;
    }
  }

  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      // Top surface (+Y)
      indices.push(a, c, b, b, c, d);
      // Bottom surface (-Y)
      const ab = sideVerts + a;
      const bb = sideVerts + b;
      const cb = sideVerts + c;
      const db = sideVerts + d;
      indices.push(ab, bb, cb, bb, db, cb);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: given a parametric mid-surface grid (cols x rows) of Vector3 points + UVs,
 * extrudes it into a thick, closed, rounded-edge plush cloth volume (duvet / blanket).
 */
export function buildThickClothVolume(grid, uvsGrid, cols, rows, halfThicknessFn) {
  const count = cols * rows;
  const normals = new Array(count);
  const t1 = new THREE.Vector3();
  const t2 = new THREE.Vector3();
  const n = new THREE.Vector3();

  // Compute smooth mid-surface normals
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const idx = j * cols + i;
      const i0 = Math.max(0, i - 1);
      const i1 = Math.min(cols - 1, i + 1);
      const j0 = Math.max(0, j - 1);
      const j1 = Math.min(rows - 1, j + 1);

      t1.subVectors(grid[j * cols + i1], grid[j * cols + i0]); // +s (roughly +X)
      t2.subVectors(grid[j1 * cols + i], grid[j0 * cols + i]); // +t (roughly +Z)
      // t2 x t1 gives +Y when t1=+X and t2=+Z
      n.crossVectors(t2, t1);
      if (n.lengthSq() < 1e-10) n.set(0, 1, 0);
      else n.normalize();
      normals[idx] = n.clone();
    }
  }

  // Top layer: 0..count-1, Bottom layer: count..2*count-1
  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);

  for (let j = 0; j < rows; j++) {
    const vNorm = j / (rows - 1);
    for (let i = 0; i < cols; i++) {
      const uNorm = i / (cols - 1);
      const idx = j * cols + i;
      const p = grid[idx];
      const norm = normals[idx];

      // Smoothly taper thickness toward the 4 borders for a rounded bullnose hem
      const edgeDist = Math.min(uNorm, 1 - uNorm, vNorm, 1 - vNorm);
      const edgeFactor = Math.min(1, edgeDist / 0.045);
      const taper = 0.22 + 0.78 * Math.sin(edgeFactor * Math.PI * 0.5);
      const ht = halfThicknessFn(uNorm, vNorm) * taper;

      // Top vertex
      positions[idx * 3] = p.x + norm.x * ht;
      positions[idx * 3 + 1] = p.y + norm.y * ht;
      positions[idx * 3 + 2] = p.z + norm.z * ht;

      // Bottom vertex
      const bIdx = count + idx;
      positions[bIdx * 3] = p.x - norm.x * ht;
      positions[bIdx * 3 + 1] = p.y - norm.y * ht;
      positions[bIdx * 3 + 2] = p.z - norm.z * ht;

      const uv = uvsGrid[idx];
      uvs[idx * 2] = uv[0];
      uvs[idx * 2 + 1] = uv[1];
      uvs[bIdx * 2] = uv[0];
      uvs[bIdx * 2 + 1] = uv[1];
    }
  }

  const indices = [];

  // Top & Bottom faces
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      // Top (+normal)
      indices.push(a, c, b, b, c, d);
      // Bottom (-normal)
      const ab = count + a;
      const bb = count + b;
      const cb = count + c;
      const db = count + d;
      indices.push(ab, bb, cb, bb, db, cb);
    }
  }

  // Stitch the 4 outer edges so the thick duvet has completely closed rounded hems
  const stitchEdge = (idxList) => {
    for (let k = 0; k < idxList.length - 1; k++) {
      const t0 = idxList[k];
      const t1Idx = idxList[k + 1];
      const b0 = count + t0;
      const b1 = count + t1Idx;
      indices.push(t0, t1Idx, b0, t1Idx, b1, b0);
    }
  };

  // j = 0 (north edge): outward normal -t
  const northEdge = [];
  for (let i = 0; i < cols; i++) northEdge.push(i);
  stitchEdge(northEdge);

  // i = cols - 1 (head edge): outward normal +s
  const headEdge = [];
  for (let j = 0; j < rows; j++) headEdge.push(j * cols + (cols - 1));
  stitchEdge(headEdge);

  // j = rows - 1 (south edge): outward normal +t
  const southEdge = [];
  for (let i = cols - 1; i >= 0; i--) southEdge.push((rows - 1) * cols + i);
  stitchEdge(southEdge);

  // i = 0 (foot edge): outward normal -s
  const footEdge = [];
  for (let j = rows - 1; j >= 0; j--) footEdge.push(j * cols);
  stitchEdge(footEdge);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Evaluates the bed mattress + olive duvet top height at world (x, z)
 * so the cream fringed throw blanket can drape cleanly over it without clipping.
 */
export function evaluateDuvetSurfacePoint(s, t, cfg) {
  const m = cfg.mattress;
  const northZ = m.minZ + 0.005;
  const southZ = m.maxZ;
  const footX = m.minX;
  const mattW = southZ - northZ; // ~1.495

  // Natural asymmetric drape drops (reference 1.png & 7.png)
  // South drape hangs deeper in a sweeping organic curve near the mid-foot
  const southLobe = Math.sin(Math.pow(s, 0.78) * Math.PI);
  const southDrop = 0.21 + 0.145 * southLobe + 0.028 * fbm2(s * 3.2, 2.1, 2);

  // Foot drape hangs smoothly over the foot rail
  const footDrop = 0.20 + 0.04 * Math.sin(t * Math.PI) + 0.02 * fbm2(1.4, t * 3.5, 2);

  // Slight organic angle along the bed-head line
  const headX =
    cfg.duvet.headX + 0.055 * Math.sin(t * Math.PI * 1.15 - 0.35) + 0.022 * fbm2(4.2, t * 2.5, 2);

  // Fold-back at head: last 15% of s curls gracefully back onto top of duvet!
  const foldStart = 0.85;
  let uX;
  let foldLift = 0;
  if (s <= foldStart) {
    const sf = s / foldStart;
    uX = -footDrop + sf * (footDrop + (headX - footX));
  } else {
    const uFold = (s - foldStart) / (1 - foldStart); // 0..1
    const foldArc = uFold * Math.PI;
    const foldRadius = 0.022;
    const foldBackLen = 0.145 + 0.03 * Math.sin(t * Math.PI * 1.3 + 0.4);
    if (uFold < 0.32) {
      // Smooth rolled crest at the fold
      const ang = (uFold / 0.32) * Math.PI;
      uX = headX - footX + Math.sin(ang) * foldRadius;
      foldLift = (1 - Math.cos(ang)) * foldRadius;
    } else {
      // Flat folded-back cuff resting softly on top of duvet
      const k = (uFold - 0.32) / 0.68;
      uX = headX - footX - k * foldBackLen;
      foldLift = foldRadius * 2.0 - k * 0.006 + 0.008 * Math.sin(k * Math.PI) * (0.7 + 0.3 * Math.sin(t * 7.0));
    }
  }

  // Unrolled Z distance from north edge
  const totalZ = mattW + southDrop;
  const uZ = t * totalZ;

  // Rounded corner bend over mattress edges
  const bendR = 0.058;
  const arcLen = bendR * (Math.PI * 0.5);

  const overSouth = Math.max(0, uZ - mattW);
  const overFoot = Math.max(0, -uX);

  let x = footX + Math.max(0, uX);
  let z = northZ + Math.min(uZ, mattW);
  let y = m.topY + 0.018;

  // Handle single-edge & corner smooth draping
  if (overSouth > 0 || overFoot > 0) {
    // Combine foot + south overhang smoothly at the SW corner
    const radialOver = Math.hypot(overSouth, overFoot);
    const dirS = radialOver > 1e-6 ? overSouth / radialOver : 0;
    const dirF = radialOver > 1e-6 ? overFoot / radialOver : 0;

    if (radialOver < arcLen) {
      const ang = radialOver / bendR;
      const horiz = bendR * Math.sin(ang);
      const drop = bendR * (1 - Math.cos(ang));
      z += dirS * horiz;
      x -= dirF * horiz;
      y -= drop;
    } else {
      const hang = radialOver - arcLen;
      // Gentle outward skirt pleats as fabric hangs freely under gravity
      const pleatPhase = s * 14.0 + t * 9.5;
      const pleatWave =
        Math.sin(pleatPhase) * 0.014 +
        Math.sin(pleatPhase * 1.85 + 1.2) * 0.006 +
        fbm2(s * 5.0, t * 5.0, 2) * 0.010;
      const flare = bendR + hang * 0.14 + pleatWave * Math.min(1, hang / 0.12);
      z += dirS * flare;
      x -= dirF * flare;
      y -= bendR + hang;
    }
  }

  // North edge: gently tuck down a touch against north edge without clipping z=0 wall
  if (t < 0.08) {
    const k = 1 - t / 0.08;
    y -= k * k * 0.025;
  }
  z = Math.max(0.032, z);

  // Add realistic down loft + low-frequency + high-frequency cloth wrinkles on top surface
  const onTopFactor = Math.max(0, 1 - Math.hypot(overSouth, overFoot) / 0.09);
  const domeLoft =
    0.024 * Math.sin(Math.min(1, s / foldStart) * Math.PI) * Math.sin(Math.min(1, uZ / mattW) * Math.PI);
  const lowWave = 0.016 * fbm2(x * 1.45 + 1.3, z * 1.45 - 0.8, 2);
  const diagCrease =
    0.009 * Math.sin(x * 6.8 + z * 4.4 + fbm2(x * 2.1, z * 2.1, 2) * 2.0) * (0.4 + 0.6 * ridge2(x * 2.6, z * 2.6));
  const highWrinkle = 0.0045 * fbm2(x * 8.5 + 3.1, z * 8.5 + 1.7, 3);

  y += (domeLoft + lowWave + diagCrease + highWrinkle) * (0.28 + 0.72 * onTopFactor) + foldLift;

  // Keep above floor with safe margin
  y = Math.max(0.08, y);

  return new THREE.Vector3(x, y, z);
}

/**
 * Creates the hero olive-green draped duvet BufferGeometry.
 */
export function createDrapeDuvetGeometry(cfg) {
  const segS = 64;
  const segT = 56;
  const cols = segS + 1;
  const rows = segT + 1;

  const grid = new Array(cols * rows);
  const uvsGrid = new Array(cols * rows);

  for (let j = 0; j < rows; j++) {
    const t = j / segT;
    for (let i = 0; i < cols; i++) {
      const s = i / segS;
      const idx = j * cols + i;
      grid[idx] = evaluateDuvetSurfacePoint(s, t, cfg);
      // Scale UVs in real meters (~1.8m x 1.9m) so linen/cotton weave texture reads naturally
      uvsGrid[idx] = [s * 1.85, t * 1.95];
    }
  }

  const baseHalfThick = (cfg.duvet.thickness ?? 0.032) * 0.5;
  return buildThickClothVolume(grid, uvsGrid, cols, rows, (uNorm, vNorm) => {
    // Slightly plumper down baffles in center, slightly flatter at hanging hems
    const baffle = 1 + 0.18 * Math.sin(uNorm * Math.PI * 5) * Math.sin(vNorm * Math.PI * 4);
    return baseHalfThick * baffle;
  });
}

/**
 * Evaluates the exact outward unit normal & local half-thickness of the duvet at (s, t)
 * so the throw blanket can ride strictly above the duvet surface with ZERO clipping anywhere.
 */
function evaluateDuvetFrame(s, t, cfg) {
  const eps = 0.004;
  const s0 = Math.max(0, s - eps);
  const s1 = Math.min(1, s + eps);
  const t0 = Math.max(0, t - eps);
  const t1 = Math.min(1, t + eps);

  const p = evaluateDuvetSurfacePoint(s, t, cfg);
  const ps0 = evaluateDuvetSurfacePoint(s0, t, cfg);
  const ps1 = evaluateDuvetSurfacePoint(s1, t, cfg);
  const pt0 = evaluateDuvetSurfacePoint(s, t0, cfg);
  const pt1 = evaluateDuvetSurfacePoint(s, t1, cfg);

  const ts = ps1.sub(ps0); // +s tangent
  const tt = pt1.sub(pt0); // +t tangent
  const normal = new THREE.Vector3().crossVectors(tt, ts);
  if (normal.lengthSq() < 1e-10) normal.set(0, 1, 0);
  else normal.normalize();

  const baseHalfThick = (cfg.duvet.thickness ?? 0.032) * 0.5;
  const baffle = 1 + 0.18 * Math.sin(s * Math.PI * 5) * Math.sin(t * Math.PI * 4);
  const edgeDist = Math.min(s, 1 - s, t, 1 - t);
  const edgeFactor = Math.min(1, edgeDist / 0.045);
  const taper = 0.22 + 0.78 * Math.sin(edgeFactor * Math.PI * 0.5);
  const duvetHalfThick = baseHalfThick * baffle * taper;

  return { p, normal, ts: ts.normalize(), tt: tt.normalize(), duvetHalfThick };
}

/**
 * Helper: builds a soft flattened woven cloth tassel ribbon along a 3D curve
 * (looks like real hand-knotted woven cotton fringe instead of stiff wire spikes).
 */
function createFlatTasselRibbon(points, halfWidth, halfThick) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 6;
  const positions = [];
  const uvs = [];
  const indices = [];

  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const ref = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const c = curve.getPoint(t);
    curve.getTangent(t, tangent).normalize();
    if (Math.abs(tangent.dot(ref)) > 0.92) ref.set(0, 0, 1);
    else ref.set(1, 0, 0);
    side.crossVectors(tangent, ref).normalize();
    up.crossVectors(side, tangent).normalize();

    // Slightly flare near tassel tips for soft frayed cotton feel
    const flare = 0.85 + 0.45 * t;
    const hw = halfWidth * flare;
    const ht = halfThick * (1 - 0.25 * t);

    // 4-point flattened diamond/ribbon cross-section
    const ring = [
      c.clone().addScaledVector(side, -hw),
      c.clone().addScaledVector(up, ht),
      c.clone().addScaledVector(side, hw),
      c.clone().addScaledVector(up, -ht),
    ];
    for (let k = 0; k < 4; k++) {
      positions.push(ring[k].x, ring[k].y, ring[k].z);
      uvs.push(k / 3, t);
    }
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * 4;
    const r1 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      indices.push(r0 + k, r1 + k, r0 + kn, r0 + kn, r1 + k, r1 + kn);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a casually rumpled, diagonally draped fringed cream striped throw blanket
 * resting cleanly ABOVE the olive duvet along its true outward surface normal (ZERO clipping!)
 * with soft flattened cotton tassels draping naturally under gravity.
 * Returns { blanketGeo, fringeGeo }.
 */
export function createThrowBlanketGeometry(cfg) {
  const segU = 44;
  const segV = 38;
  const cols = segU + 1;
  const rows = segV + 1;

  const grid = new Array(cols * rows);
  const uvsGrid = new Array(cols * rows);
  const stGrid = new Array(cols * rows);
  const blanketHalfThick = 0.0055;

  // Blanket spans casually across duvet: s in [0.17..0.67], t in [0.16..0.97]
  for (let j = 0; j < rows; j++) {
    const v = j / segV; // 0 = north end (on top of bed), 1 = south hanging end
    for (let i = 0; i < cols; i++) {
      const u = i / segU; // 0..1 across blanket width (~0.80m)

      // Slight diagonal casual toss + soft wavy edge gathering
      const gather = 0.042 * Math.sin(v * Math.PI * 2.1 + 0.5) * (u - 0.5);
      const s = Math.max(0.06, Math.min(0.82, 0.18 + u * 0.47 + (v - 0.5) * 0.075 + gather));
      const t = Math.max(0.08, Math.min(0.97, 0.16 + v * 0.80 + 0.022 * Math.sin(u * Math.PI * 3.0)));

      const { p, normal, duvetHalfThick } = evaluateDuvetFrame(s, t, cfg);

      // Guaranteed positive clearance strictly along duvet's true outward normal N(s,t):
      // Even over the curved south & SW corner drape, bottom of blanket stays >= 14mm outside duvet!
      const ridgeWave =
        Math.sin(u * Math.PI * 5.2 + v * 3.0) * 0.5 + 0.5; // [0..1]
      const bunching =
        ridgeWave * 0.014 * Math.sin(v * Math.PI) +
        (fbm2(u * 4.5 + 2.2, v * 4.5 - 1.1, 3) * 0.5 + 0.5) * 0.009 +
        ridge2(u * 4.8, v * 3.8) * 0.005;

      // Minimum outward normal offset: duvetHalfThick + blanketHalfThick + 14mm safety margin
      const normalOffset = duvetHalfThick + blanketHalfThick + 0.014 + bunching;
      const pos = p.clone().addScaledVector(normal, normalOffset);
      pos.y = Math.max(0.11, pos.y);

      const idx = j * cols + i;
      grid[idx] = pos;
      stGrid[idx] = [s, t];
      uvsGrid[idx] = [u * 1.1, v * 1.65];
    }
  }

  const blanketGeo = buildThickClothVolume(grid, uvsGrid, cols, rows, () => blanketHalfThick);

  // Soft woven cotton tassels along both ends:
  // - North end (row 0): rests softly ON TOP of the olive duvet following its surface normal
  // - South hanging end (row rows-1): drapes softly DOWNWARD under gravity along the duvet skirt
  const fringeGeos = [];
  const buildSoftFringes = (isSouthEnd, tasselCount) => {
    const edgeRow = isSouthEnd ? rows - 1 : 0;
    for (let k = 0; k < tasselCount; k++) {
      const fIdx = Math.round((k / (tasselCount - 1)) * (cols - 1));
      const p0 = grid[edgeRow * cols + fIdx];
      const [s0, t0] = stGrid[edgeRow * cols + fIdx];
      const len = 0.052 + 0.014 * hash2(k * 2.1, isSouthEnd ? 9.3 : 3.7);
      const sway = (hash2(k * 4.7, isSouthEnd ? 5.1 : 1.9) - 0.5) * 0.018;

      // Small knotted cotton header bead where tassel ties to hem
      const knot = new THREE.SphereGeometry(0.0038, 6, 5);
      knot.translate(p0.x, p0.y, p0.z);
      fringeGeos.push(knot);

      // Build 2 slightly parted soft flat strands per tassel cluster for natural cotton fringe look
      for (const strandIdx of [-1, 1]) {
        const subSway = sway + strandIdx * 0.007;
        let pts;
        if (!isSouthEnd) {
          // North end: lie softly along duvet surface (-t direction)
          const f1 = evaluateDuvetFrame(s0, Math.max(0.02, t0 - 0.022), cfg);
          const f2 = evaluateDuvetFrame(s0, Math.max(0.02, t0 - 0.044), cfg);
          const p1 = f1.p.clone().addScaledVector(f1.normal, f1.duvetHalfThick + 0.011);
          const p2 = f2.p.clone().addScaledVector(f2.normal, f2.duvetHalfThick + 0.009);
          p1.x += subSway * 0.5;
          p2.x += subSway;
          pts = [p0.clone(), p1, p2];
        } else {
          // South hanging end: drape softly downward under gravity with gentle S-curve
          const p1 = p0.clone().add(new THREE.Vector3(subSway * 0.45, -len * 0.48, 0.007));
          const p2 = p0.clone().add(new THREE.Vector3(subSway, -len, 0.003));
          p1.y = Math.max(0.04, p1.y);
          p2.y = Math.max(0.025, p2.y);
          pts = [p0.clone(), p1, p2];
        }
        fringeGeos.push(createFlatTasselRibbon(pts, 0.0032, 0.0012));
      }
    }
  };

  buildSoftFringes(false, 18);
  buildSoftFringes(true, 18);

  const fringeGeo = safeMerge(fringeGeos);
  for (const g of fringeGeos) g.dispose();
  return { blanketGeo, fringeGeo };
}

/**
 * Creates realistic botanical leaf BufferGeometries (NOT spheres or boxes!):
 * - 'pinnate': slender tapered lance leaflet with central midrib crease & droop
 * - 'heart': heart-shaped pothos leaf with slight cup & pointed tip
 * - 'broad': oval tropical indoor leaf for desk plant
 */
export function createLeafGeometry(type = 'pinnate') {
  const segLen = 6;
  const segWid = 4; // even number so center column is exact midrib
  const cols = segWid + 1;
  const rows = segLen + 1;

  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices = [];

  for (let j = 0; j < rows; j++) {
    const v = j / segLen; // 0 = petiole base, 1 = leaf tip
    let halfW;
    let length;
    let droop;
    let cup;

    if (type === 'pinnate') {
      length = 0.095;
      halfW = 0.017 * Math.sin(Math.pow(v, 0.72) * Math.PI);
      droop = -0.026 * v * v;
      cup = 0.0045 * Math.sin(v * Math.PI);
    } else if (type === 'heart') {
      length = 0.072;
      // Heart silhouette: broad near base, smooth taper to pointed tip
      const baseLobe = Math.pow(Math.sin(Math.pow(v, 0.52) * Math.PI), 0.85);
      halfW = 0.028 * baseLobe;
      droop = -0.020 * Math.pow(v, 1.8) + 0.005 * Math.sin(v * Math.PI);
      cup = 0.0065 * Math.sin(v * Math.PI);
    } else {
      // 'broad'
      length = 0.088;
      halfW = 0.027 * Math.sin(Math.pow(v, 0.65) * Math.PI);
      droop = -0.024 * v * v;
      cup = 0.006 * Math.sin(v * Math.PI);
    }

    for (let i = 0; i < cols; i++) {
      const u = (i / segWid) * 2 - 1; // -1..1
      const x = u * halfW;
      // Subtle heart notch at base for pothos
      const notch = type === 'heart' && v < 0.16 ? -0.007 * (1 - Math.abs(u)) * (1 - v / 0.16) : 0;
      const z = v * length + notch;
      // Midrib V-fold + gentle cross-curve
      const y = droop + Math.abs(u) * cup;

      const idx = j * cols + i;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = i / segWid;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let j = 0; j < segLen; j++) {
    for (let i = 0; i < segWid; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
