import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { safeMerge } from './cloth.js';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * V2 Wooden Venetian Blinds (§5.1 & §5.2):
 * - Mount modes: 'flush' (default, slat center z = -0.028, valance front z = -0.001,
 *   headrail top flush at bay alcove top y = 2.35) vs 'inset' (z = -0.66),
 *   gliding smoothly over 0.6s on 'blindMount'.
 * - Drop range: blindDrop in [0..1] mapping bottom rail y from 2.10 (retracted)
 *   to 0.509 (full drop sitting on bay sill y = 0.50).
 * - Stacked slats at the top ALWAYS remain strictly horizontal (rotX = 0);
 *   deployed slats below take the tilt angle. Ladder cords scale cleanly with bottom rail.
 * - Brass tilt wand (metal_brass per §4.3); InstancedMesh slats always castShadow = true.
 */
export function buildBlinds(ctx, cfg) {
  const group = new THREE.Group();
  group.name = 'soft_blinds';

  // Inner mover slides cleanly along Z when switching between 'flush' and 'inset'
  const mover = new THREE.Group();
  mover.name = 'soft_blinds_mover';
  group.add(mover);

  const {
    centerX,
    width,
    valanceWidth = 1.406,
    flushZ = -0.028,
    insetZ = -0.66,
    topY = 2.35,
    retractedBottomY = 2.10,
    fullDropBottomY = 0.509,
    slatWidth = 0.025,
    slatThickness = 0.0028,
    slatPitch = 0.026,
    stackStep = 0.00285,
    defaultTilt = 35,
    defaultMount = 'flush',
    defaultDrop = 1.0,
  } = cfg;

  const slatMat = ctx.mat('blind_slat');

  // --- 1. Headrail + Flush Valance (fixed at topY = 2.35, local z = 0) ---
  // Headrail: y 2.314->2.350 (h=0.036), local z -0.019->+0.019 (world -0.047->-0.009 in flush)
  // Valance:  y 2.290->2.350 (h=0.060), local z +0.018->+0.027 (world -0.010->-0.001 in flush)
  const topParts = [];
  const headrail = new RoundedBoxGeometry(width + 0.01, 0.036, 0.038, 2, 0.0025);
  ctx.uv(headrail, { grain: 'x', scale: 1 });
  headrail.translate(centerX, topY - 0.018, 0);
  topParts.push(headrail);

  const valance = new RoundedBoxGeometry(valanceWidth, 0.060, 0.009, 2, 0.002);
  ctx.uv(valance, { grain: 'x', scale: 1, offset: [0.22, 0] });
  valance.translate(centerX, topY - 0.030, 0.0225);
  topParts.push(valance);

  // Subtle side valance return caps so headrail looks finished from oblique angles
  for (const sgn of [-1, 1]) {
    const cap = new RoundedBoxGeometry(0.008, 0.056, 0.042, 2, 0.0015);
    ctx.uv(cap, { grain: 'z', scale: 1 });
    cap.translate(centerX + sgn * (valanceWidth * 0.5 - 0.004), topY - 0.028, 0.004);
    topParts.push(cap);
  }

  const headGeo = safeMerge(topParts);
  for (const g of topParts) g.dispose();
  const headMesh = new THREE.Mesh(headGeo, slatMat);
  headMesh.name = 'blinds_headrail';
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  mover.add(headMesh);

  // --- 2. Movable Weighted Bottom Rail (y moves smoothly 2.10 -> 0.509) ---
  const bottomRailGeo = new RoundedBoxGeometry(width, 0.018, 0.028, 2, 0.003);
  ctx.uv(bottomRailGeo, { grain: 'x', scale: 1, offset: [0.4, 0] });
  const bottomRailMesh = new THREE.Mesh(bottomRailGeo, slatMat);
  bottomRailMesh.name = 'blinds_bottom_rail';
  bottomRailMesh.position.set(centerX, fullDropBottomY, 0);
  bottomRailMesh.castShadow = true;
  bottomRailMesh.receiveShadow = true;
  mover.add(bottomRailMesh);

  // --- 3. Instanced Wooden Slats (68 slats cover y 2.31 -> 0.52 cleanly) ---
  const stackTopY = topY - 0.042; // 2.308 (just under headrail bottom 2.314)
  const maxSpan = stackTopY - (fullDropBottomY + 0.016); // ~1.783m
  const slatCount = Math.floor(maxSpan / slatPitch) + 1; // 69 slats

  const slatGeo = new RoundedBoxGeometry(width, slatThickness, slatWidth, 2, 0.0007);
  ctx.uv(slatGeo, { grain: 'x', scale: 1 });

  const slatsMesh = new THREE.InstancedMesh(slatGeo, slatMat, slatCount);
  slatsMesh.name = 'blinds_slats';
  slatsMesh.castShadow = true;
  slatsMesh.receiveShadow = true;
  // Disable frustum culling on instanced slats so animated drop/mount never clips early
  slatsMesh.frustumCulled = false;
  mover.add(slatsMesh);

  // --- 4. Dynamic Ladder Cords (anchored at top y = 2.314, scale.y follows bottomRail) ---
  const ladderParts = [];
  const ladderXs = [centerX - width * 0.38, centerX, centerX + width * 0.38];
  for (const lx of ladderXs) {
    for (const dz of [-0.011, 0.011]) {
      const c = new THREE.CylinderGeometry(0.0011, 0.0011, 1.0, 5);
      // Shift so y=0 is top anchor and y=-1 is bottom
      c.translate(lx, -0.5, dz);
      ladderParts.push(c);
    }
  }
  const ladderGeo = safeMerge(ladderParts);
  for (const g of ladderParts) g.dispose();
  const ladderMesh = new THREE.Mesh(ladderGeo, ctx.mat('fabric_linen_oat'));
  ladderMesh.name = 'blinds_ladder_cords';
  ladderMesh.position.set(0, topY - 0.036, 0);
  mover.add(ladderMesh);

  // --- 5. Fixed Lift Pull Cords + Teak Tassels (fixed to y = 1.38 per §5.2) ---
  const pullX = centerX + width * 0.44;
  const pullBottomY = 1.38;
  const pullLen = topY - 0.036 - pullBottomY;
  const pullMidY = (topY - 0.036 + pullBottomY) * 0.5;
  const pullParts = [];
  for (const dx of [-0.005, 0.005]) {
    const p = new THREE.CylinderGeometry(0.0013, 0.0013, pullLen, 5);
    p.translate(pullX + dx, pullMidY, 0.014);
    pullParts.push(p);
  }
  const pullGeo = safeMerge(pullParts);
  for (const g of pullParts) g.dispose();
  const pullMesh = new THREE.Mesh(pullGeo, ctx.mat('fabric_linen_oat'));
  pullMesh.name = 'blinds_pull_cords';
  mover.add(pullMesh);

  const tasselParts = [];
  for (const dx of [-0.005, 0.005]) {
    const t = new THREE.CylinderGeometry(0.004, 0.007, 0.028, 8);
    t.translate(pullX + dx, pullBottomY - 0.012, 0.014);
    tasselParts.push(t);
  }
  const tasselGeo = safeMerge(tasselParts);
  for (const g of tasselParts) g.dispose();
  const tasselMesh = new THREE.Mesh(tasselGeo, ctx.mat('wood_teak_brown'));
  tasselMesh.name = 'blinds_tassels';
  mover.add(tasselMesh);

  // --- 6. Vintage Brass Tilt Wand (metal_brass per V2 §4.3) ---
  const wandLen = 0.72;
  const wandX = centerX - width * 0.45;
  const wandGeo = new THREE.CylinderGeometry(0.0038, 0.0038, wandLen, 8);
  wandGeo.translate(wandX, topY - 0.04 - wandLen * 0.5, 0.016);
  const wandMesh = new THREE.Mesh(wandGeo, ctx.mat('metal_brass'));
  wandMesh.name = 'blinds_wand';
  mover.add(wandMesh);

  // --- Animation & Layout State ---
  let currentTilt =
    typeof ctx.state?.blindTilt === 'number' ? ctx.state.blindTilt : defaultTilt;
  let currentDrop =
    typeof ctx.state?.blindDrop === 'number' ? ctx.state.blindDrop : defaultDrop;
  let currentMount =
    ctx.state?.blindMount === 'inset' || ctx.state?.blindMount === 'flush'
      ? ctx.state.blindMount
      : defaultMount;

  let currentZ = currentMount === 'inset' ? insetZ : flushZ;
  mover.position.z = currentZ;

  // Smooth animation descriptors
  let mountAnim = null; // { fromZ, toZ, t, dur }
  let dropAnim = null; // { fromDrop, toDrop, t, dur }

  const dummy = new THREE.Object3D();

  function updateSlatsGeometry() {
    const clampedDrop = Math.max(0, Math.min(1, currentDrop));
    const bottomY = THREE.MathUtils.lerp(retractedBottomY, fullDropBottomY, clampedDrop);

    // Move bottom rail & scale ladder cords to meet bottom rail cleanly
    bottomRailMesh.position.y = bottomY;
    const cordSpan = Math.max(0.04, topY - 0.036 - bottomY);
    ladderMesh.scale.y = cordSpan;

    // Smooth monotonic tilt curve so default 35° casts crisp balanced stripes
    const clampedTilt = Math.max(-85, Math.min(85, currentTilt));
    const mappedDeg =
      Math.sign(clampedTilt) * 90 * Math.pow(Math.abs(clampedTilt) / 90, 1.45);
    const tiltRad = THREE.MathUtils.degToRad(mappedDeg);

    // Solve how many slats are deployed vs stacked horizontally at the top (§5.2)
    // At drop=0: availableH ~= (slatCount-1)*stackStep -> deployedCount = 0 (ALL horizontal stack!)
    // At drop=1: availableH ~= (slatCount-1)*slatPitch -> deployedCount = slatCount (ALL deployed!)
    const lowestSlatY = bottomY + 0.016;
    const availableH = Math.max(0, stackTopY - lowestSlatY);
    const minStackH = (slatCount - 1) * stackStep;
    const stepDiff = Math.max(0.001, slatPitch - stackStep);

    const deployedCount = Math.max(
      0,
      Math.min(slatCount, Math.floor((availableH - minStackH) / stepDiff + 0.5))
    );
    const stackedCount = slatCount - deployedCount;

    // 1) Top stacked slats: strictly horizontal (rotX = 0), neatly packed below headrail
    let stackBottomY = stackTopY;
    for (let i = 0; i < stackedCount; i++) {
      const y = stackTopY - i * stackStep;
      stackBottomY = y;
      dummy.position.set(centerX, y, 0);
      dummy.rotation.set(0, 0, 0); // NEVER tilted while stacked!
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      slatsMesh.setMatrixAt(i, dummy.matrix);
    }

    // 2) Deployed slats below stack: evenly spaced down to bottom rail & tilted by tiltRad
    if (deployedCount > 0) {
      const firstDeployedY =
        stackedCount > 0 ? stackBottomY - slatPitch : stackTopY;
      const span = Math.max(0, firstDeployedY - lowestSlatY);
      for (let k = 0; k < deployedCount; k++) {
        const idx = stackedCount + k;
        const frac = deployedCount > 1 ? k / (deployedCount - 1) : 1;
        const y = firstDeployedY - frac * span;
        dummy.position.set(centerX, y, 0);
        dummy.rotation.set(tiltRad, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        slatsMesh.setMatrixAt(idx, dummy.matrix);
      }
    }

    slatsMesh.instanceMatrix.needsUpdate = true;
  }

  function setTilt(deg) {
    const val = Number(deg);
    if (!Number.isFinite(val)) return;
    currentTilt = Math.max(-85, Math.min(85, val));
    updateSlatsGeometry();
  }

  function setDrop(payload) {
    let targetDrop;
    let animate = false;
    if (typeof payload === 'number') {
      targetDrop = payload;
    } else if (payload && typeof payload === 'object') {
      targetDrop = Number(payload.drop ?? payload.value);
      animate = Boolean(payload.animate);
    } else {
      return;
    }
    if (!Number.isFinite(targetDrop)) return;
    targetDrop = Math.max(0, Math.min(1, targetDrop));

    if (animate && Math.abs(targetDrop - currentDrop) > 0.002) {
      dropAnim = { fromDrop: currentDrop, toDrop: targetDrop, t: 0, dur: 0.8 };
    } else {
      dropAnim = null;
      currentDrop = targetDrop;
      updateSlatsGeometry();
    }
  }

  function setMount(mode, instant = false) {
    const next = mode === 'inset' ? 'inset' : 'flush';
    currentMount = next;
    const targetZ = next === 'inset' ? insetZ : flushZ;
    if (instant || Math.abs(targetZ - currentZ) < 0.0005) {
      mountAnim = null;
      currentZ = targetZ;
      mover.position.z = currentZ;
    } else {
      mountAnim = { fromZ: currentZ, toZ: targetZ, t: 0, dur: 0.6 };
    }
  }

  // Per-frame smooth transitions for mount (0.6s) & preset drop (0.8s)
  if (typeof ctx.onFrame === 'function') {
    ctx.onFrame((dt) => {
      const safeDt = Math.min(0.05, Math.max(0, dt || 0));
      if (mountAnim) {
        mountAnim.t = Math.min(mountAnim.dur, mountAnim.t + safeDt);
        const k = easeInOutCubic(mountAnim.t / mountAnim.dur);
        currentZ = THREE.MathUtils.lerp(mountAnim.fromZ, mountAnim.toZ, k);
        mover.position.z = currentZ;
        if (mountAnim.t >= mountAnim.dur) {
          currentZ = mountAnim.toZ;
          mover.position.z = currentZ;
          mountAnim = null;
        }
      }
      if (dropAnim) {
        dropAnim.t = Math.min(dropAnim.dur, dropAnim.t + safeDt);
        const k = easeInOutCubic(dropAnim.t / dropAnim.dur);
        currentDrop = THREE.MathUtils.lerp(dropAnim.fromDrop, dropAnim.toDrop, k);
        updateSlatsGeometry();
        if (dropAnim.t >= dropAnim.dur) {
          currentDrop = dropAnim.toDrop;
          updateSlatsGeometry();
          dropAnim = null;
        }
      }
    });
  }

  // Initial layout
  updateSlatsGeometry();

  // Subscribe to UI / ctx events
  ctx.on('blindTilt', (deg) => setTilt(deg));
  ctx.on('blindDrop', (payload) => setDrop(payload));
  ctx.on('blindMount', (mode) => setMount(mode, false));

  group.userData.setTilt = setTilt;
  group.userData.setDrop = setDrop;
  group.userData.setMount = setMount;

  return {
    group,
    setTilt,
    setDrop,
    setMount,
    getTilt: () => currentTilt,
    getDrop: () => currentDrop,
    getMount: () => currentMount,
  };
}
