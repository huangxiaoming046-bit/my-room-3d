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
 * V3 Bed — 1.35m × 2.0m high-leg slatted bed.
 * Reads all dimensions from cfg (minX=0.72, maxX=2.75, minZ=0.02, maxZ=1.37).
 * - Teak-brown rounded frame + chrome U-shaped tubular legs (20cm clearance)
 * - Recessed slats + center support rail
 * - Rounded mattress with striped fitted sheet
 * - Hero draped olive-green duvet with head fold-back
 * - Two striped sleeping pillows
 * - Zero-clip cream striped fringed throw blanket
 * - Navy / honey plush accent pillows (north edge strictly z >= 0.04)
 * - Two flat under-bed storage boxes (rattan / oat linen) in y 0.005..0.175 zone
 */
export function buildBed(ctx, cfg) {
  const group = new THREE.Group();
  group.name = 'soft_bed';

  const { minX, maxX, minZ, maxZ, frameBottomY, frameTopY, mattress } = cfg;
  const frameH = frameTopY - frameBottomY;
  const frameMidY = (frameBottomY + frameTopY) * 0.5;
  const railT = 0.032;

  const lenX = maxX - minX;
  const lenZ = maxZ - minZ;
  const midX = (minX + maxX) * 0.5;
  const midZ = (minZ + maxZ) * 0.5;

  // --- 1. Teak Brown Bed Frame (merged into 1 draw call) ---
  const woodParts = [];
  const addWoodPart = (w, h, d, x, y, z, grain, offset = [0, 0]) => {
    const g = new RoundedBoxGeometry(w, h, d, 3, 0.005);
    ctx.uv(g, { grain, scale: 1, offset });
    g.translate(x, y, z);
    woodParts.push(g);
  };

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

  // --- 2. Chrome U-Shaped Tubular Legs ---
  const chromeParts = [];
  const padParts = [];
  const tubeR = 0.0135;
  const legYTop = frameBottomY + 0.012;
  const legYBot = tubeR + 0.004; // rests cleanly on thin rubber pad touching y=0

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

    const cap = new THREE.SphereGeometry(tubeR, 10, 8);
    cap.translate(c.x, frameTopY - 0.006, zOut + -dir * 0.008);
    chromeParts.push(cap);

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
  const mPos = mattGeo.attributes.position;
  for (let i = 0; i < mPos.count; i++) {
    let x = mPos.getX(i);
    let y = mPos.getY(i);
    let z = mPos.getZ(i);

    const nx = x / (mLen * 0.5);
    const nz = z / (mWid * 0.5);
    const ny = y / (mH * 0.5);

    if (ny > 0.3) {
      const crown = (1 - nx * nx * 0.65) * (1 - nz * nz * 0.65);
      const sheetRipple = fbm2(x * 3.2 + 0.5, z * 3.2 - 0.7, 3) * 0.005;
      y += crown * 0.008 + sheetRipple * Math.max(0, ny);
    }
    const edgeRipple = fbm2(x * 5.0 + y * 8.0, z * 5.0 - y * 6.0, 2) * 0.003;
    if (Math.abs(nz) > 0.88) z += Math.sign(nz) * edgeRipple;
    if (Math.abs(nx) > 0.88) x += Math.sign(nx) * edgeRipple;

    mPos.setXYZ(i, x, y, z);
  }
  mattGeo.computeVertexNormals();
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
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = ap.rotY;
    mesh.rotation.x = Math.PI * 0.5 + ap.tiltX;
    // Clamp north edge strictly z >= 0.04 so cushions never clip flush blinds
    const halfD = ap.d * 0.5;
    const zClamped = Math.max(ap.z, 0.04 + halfD * 0.55);
    mesh.position.set(ap.x, mattress.topY + ap.d * 0.39 + 0.022, zClamped);
    group.add(mesh);
  });

  // --- 8. Under-Bed Flat Storage Boxes (y 0.005..0.175, inset 6cm from bed edge) ---
  const boxes = cfg.underBedBoxes || [];
  if (boxes.length) {
    const inset = 0.06;
    const boxBodyParts = [];
    const boxHandleParts = [];
    const boxLidParts = [];

    boxes.forEach((b, idx) => {
      const bx0 = Math.max(b.minX, minX + inset);
      const bx1 = Math.min(b.maxX, maxX - inset);
      const bz0 = Math.max(b.minZ, minZ + inset);
      const bz1 = Math.min(b.maxZ, maxZ - inset);
      const bw = bx1 - bx0;
      const bd = bz1 - bz0;
      const bh = b.height;
      const bcx = (bx0 + bx1) * 0.5;
      const bcz = (bz0 + bz1) * 0.5;
      const baseY = 0.005;
      const bodyH = bh - 0.018;

      // Body (rounded box, slightly tapered look via small radius)
      const body = new RoundedBoxGeometry(bw, bodyH, bd, 3, 0.012);
      ctx.uv(body, { grain: 'x', scale: 1.4, offset: [idx * 0.3, 0] });
      body.translate(bcx, baseY + bodyH * 0.5, bcz);
      boxBodyParts.push(body);

      // Lid (slightly overhanging, thin)
      const lid = new RoundedBoxGeometry(bw + 0.012, 0.018, bd + 0.012, 2, 0.006);
      ctx.uv(lid, { grain: 'x', scale: 1.4, offset: [idx * 0.3 + 0.1, 0.1] });
      lid.translate(bcx, baseY + bodyH + 0.009, bcz);
      boxLidParts.push(lid);

      // Two woven fabric pull handles on the south-facing long side
      const handleY = baseY + bodyH * 0.62;
      const handleZ = bz1 + 0.004;
      for (const sx of [-1, 1]) {
        const hx = bcx + sx * bw * 0.26;
        const strap = new RoundedBoxGeometry(0.055, 0.022, 0.010, 2, 0.004);
        strap.translate(hx, handleY, handleZ);
        boxHandleParts.push(strap);
      }
    });

    const bodyGeo = safeMerge(boxBodyParts);
    for (const g of boxBodyParts) g.dispose();
    const bodyMesh = new THREE.Mesh(bodyGeo, ctx.mat(boxes[0].mat || 'rattan_weave'));
    bodyMesh.name = 'bed_underbox_bodies';
    group.add(bodyMesh);

    const lidGeo = safeMerge(boxLidParts);
    for (const g of boxLidParts) g.dispose();
    const lidMesh = new THREE.Mesh(lidGeo, ctx.mat(boxes[0].mat || 'rattan_weave'));
    lidMesh.name = 'bed_underbox_lids';
    group.add(lidMesh);

    const handleGeo = safeMerge(boxHandleParts);
    for (const g of boxHandleParts) g.dispose();
    const handleMesh = new THREE.Mesh(handleGeo, ctx.mat('fabric_linen_oat'));
    handleMesh.name = 'bed_underbox_handles';
    group.add(handleMesh);
  }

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
    text: cfg.label || '床 1.35×2.0',
    position: [midX, 0.96, midZ],
  });

  return group;
}
