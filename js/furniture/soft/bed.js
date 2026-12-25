import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  createDrapeDuvetGeometry,
  createPillowGeometry,
  createThrowBlanketGeometry,
  fbm2,
  safeMerge,
} from './cloth.js';

/**
 * Builds the bed: teak-brown frame + chrome U-shaped tubular legs, rounded mattress
 * with striped fitted sheet, hero draped olive-green duvet with head fold-back,
 * two plump striped sleeping pillows, fringed cream throw blanket, and navy/honey
 * accent pillows along the bay window side.
 */
export function buildBed(ctx, cfg) {
  const group = new THREE.Group();
  group.name = 'soft_bed';

  const { minX, maxX, minZ, maxZ, frameBottomY, frameTopY, mattress } = cfg;
  const frameH = frameTopY - frameBottomY;
  const frameMidY = (frameBottomY + frameTopY) * 0.5;
  const railT = 0.032;

  // --- 1. Teak Brown Bed Frame (merged into 1 draw call) ---
  const woodParts = [];
  const addWoodPart = (w, h, d, x, y, z, grain, offset = [0, 0]) => {
    const g = new RoundedBoxGeometry(w, h, d, 3, 0.005);
    ctx.uv(g, { grain, scale: 1, offset });
    g.translate(x, y, z);
    woodParts.push(g);
  };

  const lenX = maxX - minX;
  const lenZ = maxZ - minZ;
  const midX = (minX + maxX) * 0.5;
  const midZ = (minZ + maxZ) * 0.5;

  // North & South long rails
  addWoodPart(lenX, frameH, railT, midX, frameMidY, minZ + railT * 0.5, 'x', [0, 0]);
  addWoodPart(lenX, frameH, railT, midX, frameMidY, maxZ - railT * 0.5, 'x', [0.35, 0.2]);

  // Foot (West) rail & Head (East) rail (head rail slightly taller as a clean low lip)
  addWoodPart(railT, frameH, lenZ - railT * 2, minX + railT * 0.5, frameMidY, midZ, 'z', [0.1, 0]);
  addWoodPart(0.038, frameH + 0.025, lenZ, maxX - 0.019, frameMidY + 0.0125, midZ, 'z', [0.4, 0.1]);

  // Recessed interior slats & center support rail
  addWoodPart(lenX - 0.08, 0.035, 0.055, midX, frameBottomY + 0.035, midZ, 'x');
  const slatCount = 7;
  for (let i = 0; i < slatCount; i++) {
    const sx = minX + 0.14 + (i / (slatCount - 1)) * (lenX - 0.28);
    addWoodPart(0.075, 0.018, lenZ - railT * 2 - 0.01, sx, frameBottomY + 0.052, midZ, 'z', [i * 0.13, 0]);
  }

  const frameGeo = safeMerge(woodParts);
  for (const g of woodParts) g.dispose();
  const frameMesh = new THREE.Mesh(frameGeo, ctx.mat('wood_teak_brown'));
  frameMesh.name = 'bed_frame';
  group.add(frameMesh);

  // --- 2. Chrome U-Shaped Tubular Legs (reference 1.png & 7.png) ---
  const chromeParts = [];
  const padParts = [];
  const tubeR = 0.0135;
  const legYTop = frameBottomY + 0.012;
  const legYBot = tubeR + 0.004; // rests cleanly on thin rubber pad touching y=0

  // Four corner U-shaped bent chrome tubes running inward along Z (matching 7.png)
  const cornerSpecs = [
    { x: minX + 0.055, outerZ: maxZ - 0.008, innerZ: maxZ - 0.125 }, // SW (foot-south)
    { x: minX + 0.055, outerZ: minZ + 0.008, innerZ: minZ + 0.125 }, // NW (foot-north)
    { x: maxX - 0.055, outerZ: maxZ - 0.008, innerZ: maxZ - 0.125 }, // SE (head-south)
    { x: maxX - 0.055, outerZ: minZ + 0.008, innerZ: minZ + 0.125 }, // NE (head-north)
  ];

  for (const c of cornerSpecs) {
    const dir = Math.sign(c.innerZ - c.outerZ);
    const zOut = c.outerZ;
    const zIn = c.innerZ;
    const curveR = 0.042;
    const pts = [
      // Outer vertical post wrapping slightly up the outside corner of wood rail (ref 7.png)
      new THREE.Vector3(c.x, frameTopY - 0.006, zOut + -dir * 0.008),
      new THREE.Vector3(c.x, frameBottomY + 0.01, zOut + -dir * 0.008),
      new THREE.Vector3(c.x, legYBot + curveR, zOut),
      new THREE.Vector3(c.x, legYBot + curveR * 0.24, zOut + dir * curveR * 0.28),
      new THREE.Vector3(c.x, legYBot, zOut + dir * curveR),
      new THREE.Vector3(c.x, legYBot, zIn - dir * curveR),
      new THREE.Vector3(c.x, legYBot + curveR * 0.24, zIn - dir * curveR * 0.28),
      new THREE.Vector3(c.x, legYBot + curveR, zIn),
      new THREE.Vector3(c.x, legYTop, zIn),
    ];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.25);
    const tubeGeo = new THREE.TubeGeometry(curve, 28, tubeR, 12, false);
    chromeParts.push(tubeGeo);

    // Subtle top cap where outer chrome post finishes at frame rail top
    const cap = new THREE.SphereGeometry(tubeR, 10, 8);
    cap.translate(c.x, frameTopY - 0.006, zOut + -dir * 0.008);
    chromeParts.push(cap);

    // Small matte-black rubber glides under each U-leg
    const pad = new THREE.CylinderGeometry(0.014, 0.015, 0.005, 10);
    pad.translate(c.x, 0.0025, (zOut + zIn) * 0.5);
    padParts.push(pad);
  }

  const chromeGeo = safeMerge(chromeParts);
  for (const g of chromeParts) g.dispose();
  const legsMesh = new THREE.Mesh(chromeGeo, ctx.mat('metal_chrome'));
  legsMesh.name = 'bed_chrome_legs';
  group.add(legsMesh);

  const padsGeo = safeMerge(padParts);
  for (const g of padParts) g.dispose();
  const padsMesh = new THREE.Mesh(padsGeo, ctx.mat('metal_black'));
  padsMesh.name = 'bed_leg_pads';
  group.add(padsMesh);

  // --- 3. Rounded Plush Mattress with Striped Fitted Sheet ---
  const mLen = mattress.length;
  const mWid = mattress.width;
  const mH = mattress.height;
  const mCx = (mattress.minX + mattress.maxX) * 0.5;
  const mCy = (mattress.bottomY + mattress.topY) * 0.5;
  const mCz = (mattress.minZ + mattress.maxZ) * 0.5;

  const mattGeo = new RoundedBoxGeometry(mLen, mH, mWid, 8, 0.042);
  // Add subtle natural fitted-sheet softness & slight side tension wrinkles
  const mPos = mattGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    let x = mPos.getX(i);
    let y = mPos.getY(i);
    let z = mPos.getZ(i);

    const nx = x / (mLen * 0.5);
    const nz = z / (mWid * 0.5);
    const ny = y / (mH * 0.5);

    // Gentle cushion crown on top surface
    if (ny > 0.3) {
      const crown = (1 - nx * nx * 0.65) * (1 - nz * nz * 0.65);
      const sheetRipple = fbm2(x * 3.2 + 0.5, z * 3.2 - 0.7, 3) * 0.005;
      y += crown * 0.008 + sheetRipple * Math.max(0, ny);
    }
    // Subtle fitted-sheet tension crease near corners & sides
    const edgeRipple = fbm2(x * 5.0 + y * 8.0, z * 5.0 - y * 6.0, 2) * 0.003;
    if (Math.abs(nz) > 0.88) z += Math.sign(nz) * edgeRipple;
    if (Math.abs(nx) > 0.88) x += Math.sign(nx) * edgeRipple;

    mPos.setXYZ(i, x, y, z);
  }
  mattGeo.computeVertexNormals();
  // Stripes run lengthwise along the bed (X axis), matching 1.png
  ctx.uv(mattGeo, { grain: 'x', scale: 1.0 });
  mattGeo.translate(mCx, mCy, mCz);

  const mattressMesh = new THREE.Mesh(mattGeo, ctx.mat('fabric_stripe_olive'));
  mattressMesh.name = 'bed_mattress';
  group.add(mattressMesh);

  // --- 4. Hero Draped Olive-Green Duvet ---
  const duvetGeo = createDrapeDuvetGeometry(cfg);
  const duvetMesh = new THREE.Mesh(duvetGeo, ctx.mat('fabric_olive'));
  duvetMesh.name = 'bed_duvet';
  group.add(duvetMesh);

  // --- 5. Two Striped Sleeping Pillows (merged into 1 draw call) ---
  const pillowGeos = [];
  cfg.pillows.forEach((p, idx) => {
    const pg = createPillowGeometry(p.w, p.d, p.h, {
      segX: 24,
      segZ: 22,
      indent: 0.015,
      wrinkle: 0.007,
      seed: 2.3 + idx * 4.1,
      bottomRatio: 0.36,
      uvScale: 1.05,
    });
    // Tilt slightly against the east wall (head) with slight natural asymmetry
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(0, p.rotY, p.tiltZ, 'YXZ')
    );
    const posY = mattress.topY + p.h * 0.42;
    m.compose(new THREE.Vector3(p.x, posY, p.z), q, new THREE.Vector3(1, 1, 1));
    pg.applyMatrix4(m);
    pillowGeos.push(pg);
  });

  const pillowsGeo = safeMerge(pillowGeos);
  for (const g of pillowGeos) g.dispose();
  const pillowsMesh = new THREE.Mesh(pillowsGeo, ctx.mat('fabric_stripe_olive'));
  pillowsMesh.name = 'bed_sleeping_pillows';
  group.add(pillowsMesh);

  // --- 6. Casually Draped Cream Striped Fringed Throw Blanket ---
  const { blanketGeo, fringeGeo } = createThrowBlanketGeometry(cfg);
  const throwMesh = new THREE.Mesh(blanketGeo, ctx.mat('fabric_stripe_cream'));
  throwMesh.name = 'bed_throw_blanket';
  group.add(throwMesh);

  const fringeMesh = new THREE.Mesh(fringeGeo, ctx.mat('fabric_linen_oat'));
  fringeMesh.name = 'bed_throw_fringes';
  group.add(fringeMesh);

  // --- 7. Deep Navy & Honey Plush Accent Pillows along Bay Window Edge ---
  cfg.accentPillows.forEach((ap, idx) => {
    const ag = createPillowGeometry(ap.w, ap.d, ap.h, {
      segX: 24,
      segZ: 24,
      indent: 0.016,
      wrinkle: 0.010,
      seed: 7.5 + idx * 3.7,
      bottomRatio: 0.48,
      uvScale: 1.2,
      plush: true,
    });
    const mesh = new THREE.Mesh(ag, ctx.mat(ap.mat));
    mesh.name = `bed_accent_pillow_${idx}`;
    // Prop casually one slightly behind the other, leaning softly back toward the bay window
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = ap.rotY;
    mesh.rotation.x = Math.PI * 0.5 + ap.tiltX;
    mesh.position.set(ap.x, mattress.topY + ap.d * 0.39 + 0.022, ap.z);
    group.add(mesh);
  });

  // Register collider & 3D label
  ctx.addCollider({
    minX: cfg.minX,
    maxX: cfg.maxX,
    minZ: cfg.minZ,
    maxZ: cfg.maxZ,
    name: 'bed',
  });
  ctx.addLabel({
    id: 'bed',
    text: cfg.label || '床 1.5×2.0',
    position: [midX, 0.96, midZ],
  });

  return group;
}
