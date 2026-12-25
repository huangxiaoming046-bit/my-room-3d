import * as THREE from 'three';
import { fbm2, safeMerge } from './cloth.js';

/**
 * Builds the vintage Persian rug (x 0.55->1.95, z 1.75->3.55) with realistic
 * short-pile thickness (~10mm), soft beveled edges, subtle natural floor ripple,
 * full [0..1] UV composition (never calling boxUV per materials #11), and hand-knotted
 * yarn fringes along both short ends.
 */
export function buildRug(ctx, cfg) {
  const group = new THREE.Group();
  group.name = 'soft_rug';

  const { minX, maxX, minZ, maxZ, thickness, fringeLength } = cfg;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const segX = 28;
  const segZ = 36;
  const cols = segX + 1;
  const rows = segZ + 1;

  // Build top + bottom + soft rounded skirt
  const topCount = cols * rows;
  const positions = new Float32Array(topCount * 2 * 3);
  const uvs = new Float32Array(topCount * 2 * 2);
  const indices = [];

  for (let j = 0; j < rows; j++) {
    const v = j / segZ; // 0..1 along Z
    const z = minZ + v * d;
    for (let i = 0; i < cols; i++) {
      const u = i / segX; // 0..1 along X
      const x = minX + u * w;
      const idx = j * cols + i;

      // Taper thickness softly at the outer 3% border so edges feel woven & soft
      const edge = Math.min(u, 1 - u, v, 1 - v);
      const bevel = Math.min(1, edge / 0.032);
      const smoothBevel = 0.25 + 0.75 * Math.sin(bevel * Math.PI * 0.5);

      // Subtle ±1.2mm natural woven rug undulation so sunlight & grazing angles catch texture
      const ripple = fbm2(x * 3.4 + 0.8, z * 3.4 - 1.2, 2) * 0.0014 * bevel;
      const yTop = 0.0012 + thickness * smoothBevel + ripple;
      const yBot = 0.0008;

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = yTop;
      positions[idx * 3 + 2] = z;

      const bIdx = topCount + idx;
      positions[bIdx * 3] = x;
      positions[bIdx * 3 + 1] = yBot;
      positions[bIdx * 3 + 2] = z;

      // Full [0..1] UVs so vintage Persian border & center medallion align cleanly
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
      uvs[bIdx * 2] = u;
      uvs[bIdx * 2 + 1] = v;
    }
  }

  // Top & bottom quads
  for (let j = 0; j < segZ; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const dIdx = c + 1;
      indices.push(a, c, b, b, c, dIdx);

      const ab = topCount + a;
      const bb = topCount + b;
      const cb = topCount + c;
      const db = topCount + dIdx;
      indices.push(ab, bb, cb, bb, db, cb);
    }
  }

  // Stitch perimeter bevel skirt
  const stitch = (list) => {
    for (let k = 0; k < list.length - 1; k++) {
      const t0 = list[k];
      const t1 = list[k + 1];
      const b0 = topCount + t0;
      const b1 = topCount + t1;
      indices.push(t0, t1, b0, t1, b1, b0);
    }
  };
  const north = [];
  for (let i = 0; i < cols; i++) north.push(i);
  stitch(north);
  const east = [];
  for (let j = 0; j < rows; j++) east.push(j * cols + (cols - 1));
  stitch(east);
  const south = [];
  for (let i = cols - 1; i >= 0; i--) south.push((rows - 1) * cols + i);
  stitch(south);
  const west = [];
  for (let j = rows - 1; j >= 0; j--) west.push(j * cols);
  stitch(west);

  const rugGeo = new THREE.BufferGeometry();
  rugGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  rugGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  rugGeo.setIndex(indices);
  rugGeo.computeVertexNormals();

  const rugMesh = new THREE.Mesh(rugGeo, ctx.mat('rug_vintage'));
  rugMesh.name = 'vintage_rug';
  rugMesh.castShadow = false; // sits flush on floor, avoids self-shadow banding
  rugMesh.receiveShadow = true;
  group.add(rugMesh);

  // --- Hand-knotted Fringes along North (minZ) and South (maxZ) ends ---
  const fringeParts = [];
  const strandCount = 46;
  for (const side of [-1, 1]) {
    const baseZ = side < 0 ? minZ : maxZ;
    for (let k = 0; k < strandCount; k++) {
      const u = (k + 0.5) / strandCount;
      const fx = minX + 0.015 + u * (w - 0.03);
      // Slight deterministic organic variation in fringe angle & length
      const jitter = Math.sin(k * 12.7 + side * 4.3);
      const len = fringeLength * (0.86 + 0.24 * Math.abs(Math.cos(k * 7.3 + side)));
      const endX = fx + jitter * 0.010;
      const midX = fx + jitter * 0.004;

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(fx, 0.0045, baseZ - side * 0.004),
        new THREE.Vector3(midX, 0.0032, baseZ + side * len * 0.52),
        new THREE.Vector3(endX, 0.0022, baseZ + side * len),
      ]);
      const strand = new THREE.TubeGeometry(curve, 3, 0.0022, 4, false);
      fringeParts.push(strand);
    }
  }

  const fringesGeo = safeMerge(fringeParts);
  for (const g of fringeParts) g.dispose();
  const fringesMesh = new THREE.Mesh(fringesGeo, ctx.mat('fabric_linen_oat'));
  fringesMesh.name = 'vintage_rug_fringes';
  fringesMesh.castShadow = false;
  fringesMesh.receiveShadow = true;
  group.add(fringesMesh);

  return group;
}
