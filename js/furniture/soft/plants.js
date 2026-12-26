import * as THREE from 'three';
import { createLeafGeometry, safeMerge } from './cloth.js';

/**
 * Helper: builds an artisanal tapered pot + matching saucer (LatheGeometry).
 */
function createPotAndSaucerGeometry(rTop, rBot, height, x, y, z) {
  const parts = [];
  const saucerH = Math.min(0.018, height * 0.1);
  const saucerPts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(rBot * 1.06, 0.0),
    new THREE.Vector2(rBot * 1.18, saucerH),
    new THREE.Vector2(rBot * 1.12, saucerH),
    new THREE.Vector2(rBot * 0.98, 0.004),
  ];
  const saucer = new THREE.LatheGeometry(saucerPts, 24);
  saucer.translate(x, y, z);
  parts.push(saucer);

  const rimH = Math.min(0.024, height * 0.14);
  const potPts = [
    new THREE.Vector2(0.001, 0.004),
    new THREE.Vector2(rBot, 0.004),
    new THREE.Vector2(rTop * 0.96, height - rimH),
    new THREE.Vector2(rTop * 1.04, height - rimH),
    new THREE.Vector2(rTop * 1.04, height),
    new THREE.Vector2(rTop * 0.88, height),
    new THREE.Vector2(rTop * 0.85, height - 0.032),
  ];
  const pot = new THREE.LatheGeometry(potPts, 24);
  pot.translate(x, y, z);
  parts.push(pot);

  const merged = safeMerge(parts);
  for (const g of parts) g.dispose();
  return merged;
}

/**
 * Helper: creates mounded potting soil disk inside a pot.
 */
function createSoilGeometry(rTop, height, x, y, z) {
  const geo = new THREE.SphereGeometry(rTop * 0.86, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.45);
  geo.scale(1, 0.18, 1);
  geo.translate(x, y + height - 0.026, z);
  return geo;
}

/**
 * Builds all three plants with authentic botanical leaf geometry (NO spheres!):
 * 1. Tall feather-leaf indoor tree (ref 9.jpg) between desk and wardrobe (x=2.01, z=4.04)
 * 2. Bay window trailing pothos with cascading vines & heart-shaped leaves (x=0.81, z=-0.37)
 * 3. Small desk potted broadleaf plant (x=0.18, z=4.16, y=0.74)
 */
export function buildPlants(ctx, cfg) {
  const group = new THREE.Group();
  group.name = 'soft_plants';

  // Terracotta pot material: clone ceramic_white to inherit procedural roughness/normal maps
  const terracottaMat = ctx.mat('ceramic_white').clone();
  terracottaMat.color = new THREE.Color(0xb66a4b);
  terracottaMat.roughness = 0.86;
  if ('clearcoat' in terracottaMat) terracottaMat.clearcoat = 0.0;

  // Ensure leaf material is double-sided so underside & sunlit upper leaves both read cleanly
  const leafMat = ctx.mat('plant_leaf').clone();
  leafMat.side = THREE.DoubleSide;

  const terracottaParts = [];
  const soilParts = [];
  const stemParts = [];

  // ===========================================================================
  // 1. TALL FEATHER-LEAF PLANT (书桌与衣柜间大绿植, ref 9.jpg)
  // ===========================================================================
  const lg = cfg.large;
  terracottaParts.push(createPotAndSaucerGeometry(lg.potRadius, lg.potRadius * 0.76, lg.potHeight, lg.x, lg.y, lg.z));
  soilParts.push(createSoilGeometry(lg.potRadius, lg.potHeight, lg.x, lg.y, lg.z));

  const trunkSpecs = [
    // Main central-west trunk arching slightly toward room interior (-z, -x)
    {
      pts: [
        [0.0, 0.22, 0.0],
        [-0.02, 0.52, -0.02],
        [-0.06, 0.86, -0.07],
        [-0.11, 1.18, -0.10],
        [-0.15, 1.34, -0.12],
      ],
      rBase: 0.013,
      rTip: 0.004,
    },
    // Tall north-east trunk staying strictly clear of wardrobe (x < 2.15)
    {
      pts: [
        [0.015, 0.22, -0.01],
        [0.04, 0.56, -0.04],
        [0.05, 0.92, -0.08],
        [0.04, 1.24, -0.05],
      ],
      rBase: 0.011,
      rTip: 0.0035,
    },
    // Mid-height graceful arching branch toward center-south-west
    {
      pts: [
        [-0.015, 0.22, 0.015],
        [-0.05, 0.48, 0.04],
        [-0.12, 0.76, 0.06],
        [-0.18, 0.98, 0.03],
      ],
      rBase: 0.009,
      rTip: 0.003,
    },
    // Lower lush frond stem fanning toward the open room (-z)
    {
      pts: [
        [0.0, 0.22, -0.02],
        [-0.01, 0.44, -0.08],
        [-0.05, 0.66, -0.16],
        [-0.08, 0.82, -0.22],
      ],
      rBase: 0.008,
      rTip: 0.0028,
    },
  ];

  // Collect pinnate leaflet transforms
  const pinnateTransforms = [];
  const dummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const sideVec = new THREE.Vector3();

  // Helper to spawn a pinnate feather frond (arching rachis + pairs of opposing leaflets)
  const addPinnateFrond = (origin, yaw, pitch, frondLen, pairCount, seed) => {
    const dirX = Math.sin(yaw) * Math.cos(pitch);
    const dirY = Math.sin(pitch);
    const dirZ = Math.cos(yaw) * Math.cos(pitch);

    const p0 = origin.clone();
    const p1 = p0.clone().add(new THREE.Vector3(dirX * frondLen * 0.42, dirY * frondLen * 0.46 + 0.025, dirZ * frondLen * 0.42));
    const p2 = p0.clone().add(new THREE.Vector3(dirX * frondLen * 0.78, dirY * frondLen * 0.70 - 0.015, dirZ * frondLen * 0.78));
    const p3 = p0.clone().add(new THREE.Vector3(dirX * frondLen, dirY * frondLen * 0.62 - 0.068, dirZ * frondLen));

    // Clamp away from East wardrobe (x <= 2.14) and South wall (z <= 4.30)
    for (const pt of [p1, p2, p3]) {
      pt.x = Math.min(2.145, pt.x);
      pt.z = Math.min(4.30, pt.z);
    }

    const rachisCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
    stemParts.push(new THREE.TubeGeometry(rachisCurve, 8, 0.0018, 4, false));

    // Opposing pairs of lance leaflets along the rachis
    for (let k = 0; k < pairCount; k++) {
      const t = 0.22 + (k / Math.max(1, pairCount - 1)) * 0.74;
      const pt = rachisCurve.getPoint(t);
      rachisCurve.getTangent(t, tangent).normalize();
      sideVec.crossVectors(upVec, tangent);
      if (sideVec.lengthSq() < 1e-5) sideVec.set(1, 0, 0);
      else sideVec.normalize();

      const sizeProfile = 0.65 + 0.55 * Math.sin(t * Math.PI);
      for (const sgn of [-1, 1]) {
        const leafDir = sideVec
          .clone()
          .multiplyScalar(sgn * 0.82)
          .addScaledVector(tangent, 0.54)
          .add(new THREE.Vector3(0, 0.14 - t * 0.25, 0))
          .normalize();

        dummy.position.copy(pt);
        dummy.lookAt(pt.clone().add(leafDir));
        dummy.rotateZ(sgn * (0.22 + 0.15 * Math.sin(seed + k * 1.3)));
        const sc = sizeProfile * (0.85 + 0.25 * Math.abs(Math.sin(seed * 3.1 + k * 2.1 + sgn)));
        dummy.scale.set(sc, sc, sc * 1.08);
        dummy.updateMatrix();
        pinnateTransforms.push({
          matrix: dummy.matrix.clone(),
          heightRatio: Math.min(1, Math.max(0, (pt.y - 0.55) / 0.85)),
          seed: seed + k * 0.7 + sgn * 0.3,
        });
      }
    }

    // Terminal tip leaflet
    const tipPt = rachisCurve.getPoint(0.99);
    rachisCurve.getTangent(0.99, tangent).normalize();
    dummy.position.copy(tipPt);
    dummy.lookAt(tipPt.clone().add(tangent));
    dummy.scale.set(0.68, 0.68, 0.75);
    dummy.updateMatrix();
    pinnateTransforms.push({
      matrix: dummy.matrix.clone(),
      heightRatio: Math.min(1, Math.max(0, (tipPt.y - 0.55) / 0.85)),
      seed: seed + 9.1,
    });
  };

  // Build trunks & attach lush pinnate frond clusters along upper branches
  trunkSpecs.forEach((tr, ti) => {
    const worldPts = tr.pts.map(([dx, dy, dz]) => new THREE.Vector3(lg.x + dx, lg.y + dy, lg.z + dz));
    const curve = new THREE.CatmullRomCurve3(worldPts);
    const tubeGeo = new THREE.TubeGeometry(curve, 16, (tr.rBase + tr.rTip) * 0.5, 7, false);
    // Taper trunk radius slightly from base to tip
    const pos = tubeGeo.attributes.position;
    const tmp = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      tmp.fromBufferAttribute(pos, i);
      const frac = Math.min(1, Math.max(0, (tmp.y - (lg.y + 0.22)) / 1.1));
      const center = curve.getPoint(frac);
      const scaleR = THREE.MathUtils.lerp(1.35, 0.45, frac);
      tmp.sub(center).multiplyScalar(scaleR).add(center);
      pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }
    tubeGeo.computeVertexNormals();
    stemParts.push(tubeGeo);

    // Spawn 6-7 fronds radiating gracefully from each trunk's upper nodes
    const frondNodes = [0.58, 0.72, 0.84, 0.92, 0.98, 1.0];
    frondNodes.forEach((nodeT, fi) => {
      const origin = curve.getPoint(nodeT);
      // Fan fronds primarily toward -Z, -X, and gentle +Z (away from wardrobe x=2.17)
      const baseYaw = -Math.PI * 0.75 + ((ti * 2.1 + fi * 1.18) % (Math.PI * 1.55));
      const pitch = 0.16 + 0.35 * (fi / frondNodes.length);
      const len = 0.24 + 0.08 * Math.sin(ti * 1.7 + fi * 2.3);
      addPinnateFrond(origin, baseYaw, pitch, len, 4 + (fi % 2), ti * 10 + fi);
    });
  });

  const pinnateLeafGeo = createLeafGeometry('pinnate');
  const pinnateMesh = new THREE.InstancedMesh(pinnateLeafGeo, leafMat, pinnateTransforms.length);
  pinnateMesh.name = 'plant_large_leaves';
  const leafColor = new THREE.Color();
  for (let i = 0; i < pinnateTransforms.length; i++) {
    const item = pinnateTransforms[i];
    pinnateMesh.setMatrixAt(i, item.matrix);
    // Fresh lighter olive-emerald at sunlit canopy top, deeper lush green lower down
    const hueShift = Math.sin(item.seed * 4.3) * 0.03;
    const lightness = 0.80 + item.heightRatio * 0.26 + Math.cos(item.seed * 2.7) * 0.07;
    leafColor.setRGB(
      Math.min(1.15, (0.86 + hueShift) * lightness),
      Math.min(1.15, 1.0 * lightness),
      Math.min(1.15, (0.76 - hueShift) * lightness)
    );
    pinnateMesh.setColorAt(i, leafColor);
  }
  pinnateMesh.instanceMatrix.needsUpdate = true;
  if (pinnateMesh.instanceColor) pinnateMesh.instanceColor.needsUpdate = true;
  group.add(pinnateMesh);

  // ===========================================================================
  // 2. BAY WINDOW TRAILING POTHOS (飘窗绿萝, x=0.81, z=-0.37, y=0.50)
  // ===========================================================================
  const po = cfg.bayPothos;
  terracottaParts.push(createPotAndSaucerGeometry(po.potRadius, po.potRadius * 0.76, po.potHeight, po.x, po.y, po.z));
  soilParts.push(createSoilGeometry(po.potRadius, po.potHeight, po.x, po.y, po.z));

  const pothosVineSpecs = [
    // Trailing toward +Z (front of bay window sill, strictly clamped z <= -0.11 to clear flush blinds!)
    [
      [0.01, 0.095, 0.01],
      [0.03, 0.145, 0.06],
      [0.06, 0.105, 0.13],
      [0.08, 0.038, 0.20],
      [0.09, 0.014, 0.25],
    ],
    // Trailing toward +X/+Z onto the cushion corner
    [
      [0.02, 0.095, 0.0],
      [0.07, 0.135, 0.03],
      [0.14, 0.095, 0.07],
      [0.21, 0.068, 0.11],
    ],
    // Trailing toward -X/+Z along west alcove edge
    [
      [-0.015, 0.095, 0.015],
      [-0.055, 0.130, 0.065],
      [-0.082, 0.062, 0.13],
      [-0.092, 0.018, 0.19],
    ],
    // Lush upright crown arching back toward blinds (-Z)
    [
      [0.0, 0.095, -0.015],
      [0.01, 0.165, -0.055],
      [0.02, 0.195, -0.105],
    ],
    // Crown stem arching right-up
    [
      [0.01, 0.095, -0.01],
      [0.055, 0.172, -0.02],
      [0.095, 0.182, -0.04],
    ],
    // Crown stem arching left-up
    [
      [-0.015, 0.095, -0.01],
      [-0.055, 0.162, -0.035],
      [-0.088, 0.168, -0.06],
    ],
  ];

  const heartTransforms = [];
  pothosVineSpecs.forEach((vPts, vi) => {
    const pts = vPts.map(
      ([dx, dy, dz]) => new THREE.Vector3(po.x + dx, po.y + dy, Math.min(-0.11, po.z + dz))
    );
    const curve = new THREE.CatmullRomCurve3(pts);
    stemParts.push(new THREE.TubeGeometry(curve, 12, 0.0022, 5, false));

    const leafCount = vi < 3 ? 8 : 5;
    for (let k = 0; k < leafCount; k++) {
      const t = 0.18 + (k / Math.max(1, leafCount - 1)) * 0.80;
      const pt = curve.getPoint(t);
      curve.getTangent(t, tangent).normalize();
      sideVec.crossVectors(upVec, tangent);
      if (sideVec.lengthSq() < 1e-5) sideVec.set(1, 0, 0);
      else sideVec.normalize();

      const sgn = k % 2 === 0 ? 1 : -1;
      const dir = sideVec
        .clone()
        .multiplyScalar(sgn * 0.65)
        .addScaledVector(tangent, 0.55)
        .add(new THREE.Vector3(0, 0.25 - t * 0.25, 0))
        .normalize();

      dummy.position.copy(pt);
      dummy.lookAt(pt.clone().add(dir));
      dummy.rotateZ(sgn * 0.28);
      const sc = (0.72 + 0.32 * Math.sin(t * Math.PI)) * (0.9 + 0.18 * Math.sin(vi * 2.1 + k));
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      heartTransforms.push({ matrix: dummy.matrix.clone(), seed: vi * 7 + k });
    }
  });

  const heartLeafGeo = createLeafGeometry('heart');
  const pothosMesh = new THREE.InstancedMesh(heartLeafGeo, leafMat, heartTransforms.length);
  pothosMesh.name = 'plant_pothos_leaves';
  for (let i = 0; i < heartTransforms.length; i++) {
    pothosMesh.setMatrixAt(i, heartTransforms[i].matrix);
    const v = 0.85 + 0.25 * Math.abs(Math.sin(heartTransforms[i].seed * 1.9));
    leafColor.setRGB(0.84 * v, 1.02 * v, 0.72 * v);
    pothosMesh.setColorAt(i, leafColor);
  }
  pothosMesh.instanceMatrix.needsUpdate = true;
  if (pothosMesh.instanceColor) pothosMesh.instanceColor.needsUpdate = true;
  group.add(pothosMesh);

  // ===========================================================================
  // 3. SMALL DESK POTTED PLANT (书桌小盆栽, x=0.18, z=4.16, y=0.74)
  // ===========================================================================
  const dk = cfg.desk;
  // Glazed ceramic pot for desk plant (nice material variety with terracotta)
  const deskPotGeo = createPotAndSaucerGeometry(dk.potRadius, dk.potRadius * 0.8, dk.potHeight, dk.x, dk.y, dk.z);
  const deskPotMesh = new THREE.Mesh(deskPotGeo, ctx.mat('ceramic_white'));
  deskPotMesh.name = 'plant_desk_pot';
  group.add(deskPotMesh);

  soilParts.push(createSoilGeometry(dk.potRadius, dk.potHeight, dk.x, dk.y, dk.z));

  const broadTransforms = [];
  const rosetteCount = 16;
  for (let i = 0; i < rosetteCount; i++) {
    const tier = i < 6 ? 0 : i < 12 ? 1 : 2;
    const ang = i * 2.39996 + 0.4; // golden angle phyllotaxis!
    const stemH = 0.055 + tier * 0.036 + 0.012 * Math.sin(i * 3.1);
    const spread = 0.072 - tier * 0.018;

    const p0 = new THREE.Vector3(dk.x + Math.cos(ang) * 0.01, dk.y + dk.potHeight - 0.02, dk.z + Math.sin(ang) * 0.01);
    const p1 = new THREE.Vector3(dk.x + Math.cos(ang) * spread * 0.55, dk.y + dk.potHeight + stemH * 0.72, dk.z + Math.sin(ang) * spread * 0.55);
    const p2 = new THREE.Vector3(dk.x + Math.cos(ang) * spread, dk.y + dk.potHeight + stemH, dk.z + Math.sin(ang) * spread);
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
    stemParts.push(new THREE.TubeGeometry(curve, 6, 0.0018, 4, false));

    const outDir = new THREE.Vector3(Math.cos(ang), 0.25 + tier * 0.22, Math.sin(ang)).normalize();
    dummy.position.copy(p2);
    dummy.lookAt(p2.clone().add(outDir));
    const sc = (0.76 - tier * 0.12) * (0.9 + 0.15 * Math.sin(i * 2.7));
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    broadTransforms.push({ matrix: dummy.matrix.clone(), tier, idx: i });
  }

  const broadLeafGeo = createLeafGeometry('broad');
  const deskLeavesMesh = new THREE.InstancedMesh(broadLeafGeo, leafMat, broadTransforms.length);
  deskLeavesMesh.name = 'plant_desk_leaves';
  for (let i = 0; i < broadTransforms.length; i++) {
    const item = broadTransforms[i];
    deskLeavesMesh.setMatrixAt(i, item.matrix);
    const l = 0.82 + item.tier * 0.14;
    leafColor.setRGB(0.80 * l, 0.98 * l, 0.74 * l);
    deskLeavesMesh.setColorAt(i, leafColor);
  }
  deskLeavesMesh.instanceMatrix.needsUpdate = true;
  if (deskLeavesMesh.instanceColor) deskLeavesMesh.instanceColor.needsUpdate = true;
  group.add(deskLeavesMesh);

  // --- Merge Terracotta Pots, Soils, and All Stems/Branches (3 draw calls total!) ---
  const terracottaGeo = safeMerge(terracottaParts);
  for (const g of terracottaParts) g.dispose();
  const terracottaMesh = new THREE.Mesh(terracottaGeo, terracottaMat);
  terracottaMesh.name = 'plants_terracotta_pots';
  group.add(terracottaMesh);

  const soilsGeo = safeMerge(soilParts);
  for (const g of soilParts) g.dispose();
  const soilsMesh = new THREE.Mesh(soilsGeo, ctx.mat('soil'));
  soilsMesh.name = 'plants_soil';
  group.add(soilsMesh);

  const stemsGeo = safeMerge(stemParts);
  for (const g of stemParts) g.dispose();
  const stemsMesh = new THREE.Mesh(stemsGeo, ctx.mat('wood_teak_brown'));
  stemsMesh.name = 'plants_stems';
  group.add(stemsMesh);

  // Collider & 3D label for the large floor plant
  ctx.addCollider({
    minX: lg.minX,
    maxX: lg.maxX,
    minZ: lg.minZ,
    maxZ: lg.maxZ,
    name: 'plant_large',
  });
  ctx.addLabel({
    id: 'plant_large',
    text: lg.label || '绿植',
    position: [lg.x, 1.38, lg.z],
  });

  return group;
}
