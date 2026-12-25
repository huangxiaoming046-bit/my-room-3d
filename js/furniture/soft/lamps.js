import * as THREE from 'three';
import { safeMerge } from './cloth.js';

/**
 * Builds softgoods lighting fixtures:
 * 1. Double-tier woven rattan pendant lamp (ref 9.jpg):
 *    - Openwork alphaTest rattan shade casting dappled shadows at night
 *    - Inset BackSide emissive inner weave + Edison bulb registered with ctx.addEmissive
 *    - Anchor 'pendant' registered with ctx.addAnchor
 * 2. Bedside ceramic/washi mushroom lamp on nightstand:
 *    - Sculpted ceramic base + warm emissive translucent dome shade
 *    - Anchor 'nightLamp' registered with ctx.addAnchor
 */
export function buildLamps(ctx, pendantCfg, nightLampCfg) {
  const group = new THREE.Group();
  group.name = 'soft_lamps';

  // ===========================================================================
  // 1. RATTAN PENDANT LAMP (center x=1.40, z=2.20, bottom y=2.05, h=0.45, d=0.42)
  // ===========================================================================
  const pGroup = new THREE.Group();
  pGroup.name = 'lamp_rattan_pendant';
  const px = pendantCfg.x;
  const pz = pendantCfg.z;
  const botY = pendantCfg.bottomY; // 2.05
  const topShadeY = botY + pendantCfg.height; // 2.50
  const maxR = pendantCfg.diameter * 0.5; // 0.21
  const ceilY = pendantCfg.ceilingY; // 2.75

  // Ceiling canopy + braided cord (metal_black)
  const cordParts = [];
  const canopy = new THREE.CylinderGeometry(0.052, 0.056, 0.022, 20);
  canopy.translate(px, ceilY - 0.011, pz);
  cordParts.push(canopy);

  const cordLen = ceilY - (botY + 0.30);
  const cord = new THREE.CylinderGeometry(0.0042, 0.0042, cordLen, 8);
  cord.translate(px, ceilY - cordLen * 0.5, pz);
  cordParts.push(cord);

  const cordGeo = safeMerge(cordParts);
  for (const g of cordParts) g.dispose();
  const cordMesh = new THREE.Mesh(cordGeo, ctx.mat('metal_black'));
  cordMesh.name = 'pendant_cord';
  pGroup.add(cordMesh);

  // Wooden bulb socket holder inside top of shade
  const socketGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.058, 16);
  ctx.uv(socketGeo, { grain: 'y', scale: 1 });
  socketGeo.translate(px, botY + 0.31, pz);
  const socketMesh = new THREE.Mesh(socketGeo, ctx.mat('wood_teak_brown'));
  socketMesh.name = 'pendant_socket';
  pGroup.add(socketMesh);

  // Helper to build a curved woven bamboo basket profile with true arc-length meter UVs.
  // Note: rattan_weave texture already has repeat = [1/0.14, 1/0.14] (7.143 tiles per 1 UV unit = 1m).
  // Using real-world meter UVs (~1.1x circumference x arcLength) yields ~25-28 crisp open kagome
  // bamboo holes across the visible front (matching 9.jpg!) without mipmap blur sealing the holes.
  const buildTierLathe = (points, radialSegs, densityScale = 1.08) => {
    const geo = new THREE.LatheGeometry(points, radialSegs);
    const nPts = points.length;
    const cumArc = new Float32Array(nPts);
    let totalArc = 0;
    let avgR = 0;
    for (let i = 0; i < nPts; i++) {
      avgR += points[i].x;
      if (i > 0) {
        totalArc += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
        cumArc[i] = totalArc;
      }
    }
    avgR /= nPts;
    const uScale = Math.PI * 2 * avgR * densityScale;
    const vScale = totalArc * densityScale;

    const uv = geo.attributes.uv;
    for (let s = 0; s <= radialSegs; s++) {
      const uVal = (s / radialSegs) * uScale;
      for (let i = 0; i < nPts; i++) {
        const idx = s * nPts + i;
        if (idx < uv.count) {
          const vFrac = totalArc > 1e-6 ? cumArc[i] / totalArc : 0;
          uv.setXY(idx, uVal, vFrac * vScale);
        }
      }
    }
    uv.needsUpdate = true;
    return geo;
  };

  // Upper bulbous tier (y: 2.185 -> 2.50, max radius 0.21) — ref 9.jpg
  const upperPts = [
    new THREE.Vector2(0.155, 0.135),
    new THREE.Vector2(0.188, 0.175),
    new THREE.Vector2(maxR, 0.245),
    new THREE.Vector2(maxR, 0.325),
    new THREE.Vector2(0.195, 0.388),
    new THREE.Vector2(0.158, 0.428),
    new THREE.Vector2(0.105, 0.450),
  ];

  // Lower nested drum tier (y: 2.05 -> 2.22, max radius 0.156) — ref 9.jpg
  const lowerPts = [
    new THREE.Vector2(0.118, 0.000),
    new THREE.Vector2(0.146, 0.036),
    new THREE.Vector2(0.158, 0.092),
    new THREE.Vector2(0.154, 0.145),
    new THREE.Vector2(0.142, 0.178),
  ];

  const outerUpperGeo = buildTierLathe(upperPts, 40, 1.05);
  const outerLowerGeo = buildTierLathe(lowerPts, 36, 1.05);
  const outerShadeGeo = safeMerge([outerUpperGeo, outerLowerGeo]);
  outerUpperGeo.dispose();
  outerLowerGeo.dispose();
  outerShadeGeo.translate(px, botY, pz);

  const rattanMat = ctx.mat('rattan_weave');
  const outerShadeMesh = new THREE.Mesh(outerShadeGeo, rattanMat);
  outerShadeMesh.name = 'pendant_rattan_outer';
  outerShadeMesh.castShadow = true;
  outerShadeMesh.receiveShadow = true;
  pGroup.add(outerShadeMesh);

  // Inner glowing surface: EXACT same radialSegs & UV density as outer mesh (only 2.5mm inset)
  // so openwork bamboo holes stay 100% concentrically aligned and never seal shut in daytime!
  const insetPts = (pts, delta) => pts.map((v) => new THREE.Vector2(Math.max(0.02, v.x - delta), v.y));
  const innerUpperGeo = buildTierLathe(insetPts(upperPts, 0.0025), 40, 1.05);
  const innerLowerGeo = buildTierLathe(insetPts(lowerPts, 0.0025), 36, 1.05);
  const innerShadeGeo = safeMerge([innerUpperGeo, innerLowerGeo]);
  innerUpperGeo.dispose();
  innerLowerGeo.dispose();
  innerShadeGeo.translate(px, botY, pz);

  const innerRattanMat = rattanMat.clone();
  innerRattanMat.side = THREE.BackSide;
  innerRattanMat.color = new THREE.Color(0xcfa878); // slightly richer inner shadow tone in daytime
  innerRattanMat.emissive = new THREE.Color(0xffa448);
  innerRattanMat.emissiveIntensity = 0.0;
  ctx.addEmissive('pendant_shade', innerRattanMat, { day: 0.0, dusk: 0.42, night: 1.35 });

  const innerShadeMesh = new THREE.Mesh(innerShadeGeo, innerRattanMat);
  innerShadeMesh.name = 'pendant_rattan_inner';
  innerShadeMesh.userData.noCastShadow = true;
  innerShadeMesh.castShadow = false;
  innerShadeMesh.receiveShadow = false;
  pGroup.add(innerShadeMesh);

  // Bamboo woven trim rings + interior structural ribs (wood_honey, merged into 1 mesh)
  const trimParts = [];
  const addRing = (radius, yOff, tube = 0.0065) => {
    const t = new THREE.TorusGeometry(radius, tube, 8, 36);
    t.rotateX(Math.PI * 0.5);
    t.translate(px, botY + yOff, pz);
    trimParts.push(t);
  };
  addRing(0.105, 0.450, 0.006); // top collar
  addRing(0.155, 0.135, 0.007); // upper tier bottom rim
  addRing(0.118, 0.002, 0.0075); // lower tier open bottom rim

  // 4 thin bamboo spokes connecting socket collar to top hoop
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const spoke = new THREE.CylinderGeometry(0.0025, 0.0025, 0.13, 6);
    spoke.rotateZ(Math.PI * 0.5 - 0.65);
    spoke.rotateY(ang);
    spoke.translate(px + Math.cos(ang) * 0.058, botY + 0.405, pz + Math.sin(ang) * 0.058);
    trimParts.push(spoke);
  }

  const trimGeo = safeMerge(trimParts);
  for (const g of trimParts) g.dispose();
  const trimMesh = new THREE.Mesh(trimGeo, ctx.mat('wood_honey'));
  trimMesh.name = 'pendant_bamboo_rims';
  pGroup.add(trimMesh);

  // Warm Edison glass bulb suspended inside shade
  const bulbPts = [
    new THREE.Vector2(0.001, -0.044),
    new THREE.Vector2(0.022, -0.036),
    new THREE.Vector2(0.031, -0.014),
    new THREE.Vector2(0.026, 0.015),
    new THREE.Vector2(0.014, 0.038),
    new THREE.Vector2(0.012, 0.050),
  ];
  const bulbGeo = new THREE.LatheGeometry(bulbPts, 18);
  bulbGeo.translate(px, pendantCfg.anchorY, pz);

  const bulbMat = ctx.mat('washi_paper').clone();
  bulbMat.color = new THREE.Color(0xfff4df);
  bulbMat.emissive = new THREE.Color(0xffb85c);
  bulbMat.emissiveIntensity = 0.05;
  bulbMat.roughness = 0.25;
  ctx.addEmissive('pendant_bulb', bulbMat, { day: 0.05, dusk: 1.0, night: 2.35 });

  const bulbMesh = new THREE.Mesh(bulbGeo, bulbMat);
  bulbMesh.name = 'pendant_bulb';
  bulbMesh.userData.noCastShadow = true;
  bulbMesh.castShadow = false;
  bulbMesh.receiveShadow = false;
  pGroup.add(bulbMesh);

  // Register lighting anchor 'pendant' & label
  const pendantAnchor = new THREE.Object3D();
  pendantAnchor.name = 'anchor_pendant';
  pendantAnchor.position.set(px, pendantCfg.anchorY, pz);
  pGroup.add(pendantAnchor);
  ctx.addAnchor('pendant', pendantAnchor);

  ctx.addLabel({
    id: 'pendant',
    text: pendantCfg.label || '藤编吊灯',
    position: [px, botY + 0.25, pz],
  });

  group.add(pGroup);

  // ===========================================================================
  // 2. BEDSIDE MUSHROOM LAMP (on nightstand x=2.53, z=1.77, baseY=0.50)
  // ===========================================================================
  const mGroup = new THREE.Group();
  mGroup.name = 'lamp_mushroom';
  const mx = nightLampCfg.x;
  const my = nightLampCfg.baseY;
  const mz = nightLampCfg.z;
  const sr = nightLampCfg.shadeRadius;

  // Sculpted ceramic stem & weighted base (y: 0 -> 0.165)
  const basePts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.056, 0.0),
    new THREE.Vector2(0.060, 0.014),
    new THREE.Vector2(0.052, 0.048),
    new THREE.Vector2(0.036, 0.095),
    new THREE.Vector2(0.028, 0.145),
    new THREE.Vector2(0.034, 0.168),
  ];
  const mBaseGeo = new THREE.LatheGeometry(basePts, 28);
  mBaseGeo.translate(mx, my, mz);
  const mBaseMesh = new THREE.Mesh(mBaseGeo, ctx.mat('ceramic_white'));
  mBaseMesh.name = 'mushroom_lamp_base';
  mGroup.add(mBaseMesh);

  // Translucent domed washi/frosted-ceramic mushroom shade (y: 0.125 -> 0.27)
  const shadePts = [
    new THREE.Vector2(0.032, 0.140),
    new THREE.Vector2(sr * 0.86, 0.128),
    new THREE.Vector2(sr * 0.99, 0.136),
    new THREE.Vector2(sr, 0.162),
    new THREE.Vector2(sr * 0.93, 0.198),
    new THREE.Vector2(sr * 0.75, 0.236),
    new THREE.Vector2(sr * 0.44, 0.262),
    new THREE.Vector2(0.001, 0.272),
  ];
  const mShadeGeo = new THREE.LatheGeometry(shadePts, 32);
  mShadeGeo.translate(mx, my, mz);

  const mShadeMat = ctx.mat('washi_paper').clone();
  mShadeMat.color = new THREE.Color(0xf6efe2);
  mShadeMat.emissive = new THREE.Color(0xff9b40);
  mShadeMat.emissiveIntensity = 0.0;
  mShadeMat.roughness = 0.55;
  ctx.addEmissive('nightLamp', mShadeMat, { day: 0.0, dusk: 0.40, night: 1.35 });

  const mShadeMesh = new THREE.Mesh(mShadeGeo, mShadeMat);
  mShadeMesh.name = 'mushroom_lamp_shade';
  // Allow the 2400K nightLamp PointLight inside the shade to radiate cleanly onto nightstand & wall
  mShadeMesh.userData.noCastShadow = true;
  mShadeMesh.castShadow = false;
  mShadeMesh.receiveShadow = true;
  mGroup.add(mShadeMesh);

  // Subtle teak accent finial cap on top of mushroom dome
  const finialGeo = new THREE.CylinderGeometry(0.009, 0.011, 0.008, 12);
  finialGeo.translate(mx, my + 0.274, mz);
  const finialMesh = new THREE.Mesh(finialGeo, ctx.mat('wood_teak_brown'));
  finialMesh.name = 'mushroom_lamp_finial';
  mGroup.add(finialMesh);

  // Register lighting anchor 'nightLamp'
  const nightAnchor = new THREE.Object3D();
  nightAnchor.name = 'anchor_nightLamp';
  nightAnchor.position.set(mx, nightLampCfg.anchorY, mz);
  mGroup.add(nightAnchor);
  ctx.addAnchor('nightLamp', nightAnchor);

  group.add(mGroup);
  return group;
}
