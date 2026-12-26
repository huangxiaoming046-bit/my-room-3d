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
 * V3.4 Bed — 1.35m × 2.0m 实木大板悬浮高箱床（木兜·朴致风格）.
 * Reads all dimensions from cfg (minX=0.72, maxX=2.75, minZ=0.02, maxZ=1.37).
 * - 0.98m tall solid golden-teak slab headboard with gently rounded top corners
 * - 280mm tall cantilevered mitered solid-wood outer box apron + crisp mattress rim
 * - 13cm-recessed dark teak floating storage-box plinth (大容量悬浮高箱体)
 * - Rounded mattress (topY=0.48) + draped olive duvet + striped pillows + throw + accent pillows
 */
export function buildBed(ctx, cfg) {
  const group = new THREE.Group();
  group.name = 'soft_bed';

  const { minX, maxX, minZ, maxZ, mattress } = cfg;
  const boxTopY = 0.28;       // 280mm 悬浮大板箱体总高
  const apronBotY = 0.105;    // 悬浮外框底部离地 10.5cm
  const apronH = boxTopY - apronBotY;
  const apronMidY = (apronBotY + boxTopY) * 0.5;
  const rimH = 0.026;         // 床沿微起边，稳固嵌入床垫
  const railT = 0.032;

  const lenX = maxX - minX;
  const lenZ = maxZ - minZ;
  const midX = (minX + maxX) * 0.5;
  const midZ = (minZ + maxZ) * 0.5;

  // --- 1. Solid Wood Headboard + Cantilevered Floating Box Frame (wood_golden_teak) ---
  const woodParts = [];
  const addWoodPart = (w, h, d, x, y, z, grain, offset = [0, 0], radius = 0.005) => {
    const g = new RoundedBoxGeometry(w, h, d, 3, radius);
    ctx.uv(g, { grain, scale: 1, offset });
    g.translate(x, y, z);
    woodParts.push(g);
  };

  // 1a. Rounded-top solid-wood slab headboard (east end, height 0.98m, cleanly below y=1.05 corkboard)
  const hbT = 0.042;
  const hbH = 0.98;
  const hbW = lenZ + 0.016;
  const hbR = 0.055; // rounded upper corners matching 朴致 style
  const hbShape = new THREE.Shape();
  const hw = hbW * 0.5;
  hbShape.moveTo(-hw, 0);
  hbShape.lineTo(hw, 0);
  hbShape.lineTo(hw, hbH - hbR);
  hbShape.absarc(hw - hbR, hbH - hbR, hbR, 0, Math.PI * 0.5, false);
  hbShape.lineTo(-hw + hbR, hbH);
  hbShape.absarc(-hw + hbR, hbH - hbR, hbR, Math.PI * 0.5, Math.PI, false);
  hbShape.closePath();

  const hbGeo = new THREE.ExtrudeGeometry(hbShape, {
    depth: hbT - 0.010,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 3,
    curveSegments: 14,
  });
  // ExtrudeGeometry builds in XY plane (+Z depth); rotate so width spans Z and thickness spans X
  hbGeo.rotateY(Math.PI * 0.5);
  hbGeo.translate(maxX - hbT + 0.005, 0.005, midZ);
  ctx.uv(hbGeo, { grain: 'z', scale: 0.85, offset: [0.15, 0.05] });
  woodParts.push(hbGeo);

  // Headboard rear support cheeks (flush side legs under the head end, y=0..0.115)
  addWoodPart(0.14, 0.115, 0.036, maxX - 0.075, 0.0575, minZ + 0.022, 'x', [0.1, 0.2], 0.003);
  addWoodPart(0.14, 0.115, 0.036, maxX - 0.075, 0.0575, maxZ - 0.022, 'x', [0.2, 0.2], 0.003);

  // 1b. Chunky cantilevered floating outer apron (280mm top, 105mm bottom — crisp solid wood slab look)
  const deckLenX = lenX - hbT + 0.008;
  const deckMidX = minX + deckLenX * 0.5;
  // North & South thick outer rails
  addWoodPart(deckLenX, apronH, railT, deckMidX, apronMidY, minZ + railT * 0.5, 'x', [0, 0], 0.004);
  addWoodPart(deckLenX, apronH, railT, deckMidX, apronMidY, maxZ - railT * 0.5, 'x', [0.35, 0.18], 0.004);
  // Foot (West) thick outer rail
  addWoodPart(railT, apronH, lenZ - railT * 2, minX + railT * 0.5, apronMidY, midZ, 'z', [0.12, 0.04], 0.004);

  // Subtle recessed mattress cradle lip (+2.6cm around N/S/W edges)
  const lipY = boxTopY + rimH * 0.5 - 0.002;
  addWoodPart(deckLenX, rimH, 0.022, deckMidX, lipY, minZ + 0.011, 'x', [0.1, 0.3], 0.003);
  addWoodPart(deckLenX, rimH, 0.022, deckMidX, lipY, maxZ - 0.011, 'x', [0.4, 0.3], 0.003);
  addWoodPart(0.022, rimH, lenZ - 0.044, minX + 0.011, lipY, midZ, 'z', [0.2, 0.3], 0.003);

  // Solid wood top deck platform inside frame (sits cleanly beneath mattress bottomY=0.26)
  addWoodPart(deckLenX - railT, 0.026, lenZ - railT * 2, deckMidX + railT * 0.5, boxTopY - 0.022, midZ, 'x', [0.2, 0.1], 0.003);

  const frameGeo = safeMerge(woodParts);
  for (const g of woodParts) g.dispose();
  const frameMesh = new THREE.Mesh(frameGeo, ctx.mat('wood_golden_teak'));
  frameMesh.name = 'bed_frame';
  group.add(frameMesh);

  // --- 2. Recessed Dark-Teak Floating High-Box Storage Plinth (13cm inset on W/N/S) ---
  const plinthParts = [];
  const insetW = 0.13;
  const insetNS = 0.12;
  const pMinX = minX + insetW;
  const pMaxX = maxX - 0.06;
  const pMinZ = minZ + insetNS;
  const pMaxZ = maxZ - insetNS;
  const pLenX = pMaxX - pMinX;
  const pLenZ = pMaxZ - pMinZ;
  const pMidX = (pMinX + pMaxX) * 0.5;
  const pMidZ = (pMinZ + pMaxZ) * 0.5;
  const pH = apronBotY + 0.012; // tucks slightly inside outer apron for zero gap

  const plinthGeo = new RoundedBoxGeometry(pLenX, pH, pLenZ, 2, 0.004);
  ctx.uv(plinthGeo, { grain: 'x', scale: 1.0, offset: [0.1, 0.1] });
  plinthGeo.translate(pMidX, pH * 0.5 + 0.004, pMidZ);
  plinthParts.push(plinthGeo);

  // Subtle recessed underside shadow fascia bridging outer apron to plinth
  const chamferGeo = new RoundedBoxGeometry(pLenX + 0.05, 0.022, pLenZ + 0.05, 2, 0.004);
  ctx.uv(chamferGeo, { grain: 'x', scale: 1.0 });
  chamferGeo.translate(pMidX, apronBotY - 0.004, pMidZ);
  plinthParts.push(chamferGeo);

  const mergedPlinthGeo = safeMerge(plinthParts);
  for (const g of plinthParts) g.dispose();
  const plinthMesh = new THREE.Mesh(mergedPlinthGeo, ctx.mat('wood_teak_brown'));
  plinthMesh.name = 'bed_floating_plinth';
  group.add(plinthMesh);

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

  // --- 8. Enclosed Floating High-Box Storage (no loose under-bed boxes needed) ---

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
