import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { safeMerge } from './cloth.js';

/**
 * Builds the wooden Venetian blinds inside the north bay window alcove.
 * Uses a single InstancedMesh for all slats (castShadow = true — essential for
 * daytime & dusk slatted sunlight bands across the bed and floor!).
 * Listens to ctx 'blindTilt' events and returns { group, setTilt }.
 */
export function buildBlinds(ctx, cfg) {
  const group = new THREE.Group();
  group.name = 'soft_blinds';

  const {
    centerX,
    width,
    z,
    topY,
    bottomY,
    slatWidth,
    slatThickness,
    slatPitch,
    defaultTilt,
  } = cfg;

  const slatMat = ctx.mat('blind_slat');

  // --- 1. Headrail + Valance + Bottom Rail (merged into 1 draw call) ---
  const railParts = [];

  // Recessed headrail box
  const headrail = new RoundedBoxGeometry(width + 0.01, 0.036, 0.038, 2, 0.003);
  ctx.uv(headrail, { grain: 'x', scale: 1 });
  headrail.translate(centerX, topY - 0.018, z);
  railParts.push(headrail);

  // Decorative wooden valance strip on room-facing (+Z) front of headrail
  const valance = new RoundedBoxGeometry(width + 0.014, 0.048, 0.010, 2, 0.002);
  ctx.uv(valance, { grain: 'x', scale: 1, offset: [0.2, 0] });
  valance.translate(centerX, topY - 0.022, z + 0.022);
  railParts.push(valance);

  // Weighted bottom rail
  const bottomRail = new RoundedBoxGeometry(width, 0.018, 0.028, 2, 0.003);
  ctx.uv(bottomRail, { grain: 'x', scale: 1, offset: [0.4, 0] });
  bottomRail.translate(centerX, bottomY, z);
  railParts.push(bottomRail);

  const railsGeo = safeMerge(railParts);
  for (const g of railParts) g.dispose();
  const railsMesh = new THREE.Mesh(railsGeo, slatMat);
  railsMesh.name = 'blinds_rails';
  railsMesh.castShadow = true;
  railsMesh.receiveShadow = true;
  group.add(railsMesh);

  // --- 2. Instanced Wooden Slats (MUST castShadow for sun stripes!) ---
  const firstSlatY = topY - 0.046;
  const lastSlatY = bottomY + 0.018;
  const spanY = Math.max(0.1, firstSlatY - lastSlatY);
  const slatCount = Math.floor(spanY / slatPitch) + 1;

  const slatGeo = new RoundedBoxGeometry(width, slatThickness, slatWidth, 2, 0.0008);
  ctx.uv(slatGeo, { grain: 'x', scale: 1 });

  const slatsMesh = new THREE.InstancedMesh(slatGeo, slatMat, slatCount);
  slatsMesh.name = 'blinds_slats';
  slatsMesh.castShadow = true;
  slatsMesh.receiveShadow = true;

  const slatYs = new Float32Array(slatCount);
  for (let i = 0; i < slatCount; i++) {
    slatYs[i] = firstSlatY - (i / Math.max(1, slatCount - 1)) * spanY;
  }

  const dummy = new THREE.Object3D();
  let currentTilt = defaultTilt ?? 35;

  function setTilt(deg) {
    const val = Number(deg);
    if (!Number.isFinite(val)) return;
    currentTilt = Math.max(-85, Math.min(85, val));
    // Smooth monotonic physical tilt curve: 0 deg = flat horizontal,
    // default 35 deg -> ~22.8 deg so 35 deg day sun & 13 deg dusk sun both cast
    // crisp, balanced ~50/50 Venetian blind light stripes instead of going edge-on;
    // 85 deg -> ~83 deg closes slats cleanly.
    const mappedDeg =
      Math.sign(currentTilt) * 90 * Math.pow(Math.abs(currentTilt) / 90, 1.45);
    const rad = THREE.MathUtils.degToRad(mappedDeg);
    for (let i = 0; i < slatCount; i++) {
      dummy.position.set(centerX, slatYs[i], z);
      dummy.rotation.set(rad, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      slatsMesh.setMatrixAt(i, dummy.matrix);
    }
    slatsMesh.instanceMatrix.needsUpdate = true;
  }

  const initialTilt =
    typeof ctx.state?.blindTilt === 'number' ? ctx.state.blindTilt : defaultTilt;
  setTilt(initialTilt);
  group.add(slatsMesh);

  // --- 3. Ladder Strings & Lift Pull Cords (merged into 1 draw call) ---
  const cordParts = [];
  const ladderXs = [centerX - width * 0.38, centerX, centerX + width * 0.38];
  const cordLen = topY - 0.036 - bottomY;
  const cordMidY = (topY - 0.036 + bottomY) * 0.5;

  for (const lx of ladderXs) {
    // Front & back vertical ladder strings
    for (const dz of [-0.011, 0.011]) {
      const c = new THREE.CylinderGeometry(0.0011, 0.0011, cordLen, 5);
      c.translate(lx, cordMidY, z + dz);
      cordParts.push(c);
    }
  }

  // Two lift pull cords on the right (east) side
  const pullX = centerX + width * 0.44;
  const pullBottomY = 1.38;
  const pullLen = topY - 0.036 - pullBottomY;
  const pullMidY = (topY - 0.036 + pullBottomY) * 0.5;
  for (const dx of [-0.005, 0.005]) {
    const p = new THREE.CylinderGeometry(0.0013, 0.0013, pullLen, 5);
    p.translate(pullX + dx, pullMidY, z + 0.015);
    cordParts.push(p);
  }

  const cordsGeo = safeMerge(cordParts);
  for (const g of cordParts) g.dispose();
  const cordsMesh = new THREE.Mesh(cordsGeo, ctx.mat('fabric_linen_oat'));
  cordsMesh.name = 'blinds_cords';
  group.add(cordsMesh);

  // Turned wooden cord tassels
  const tasselParts = [];
  for (const dx of [-0.005, 0.005]) {
    const t = new THREE.CylinderGeometry(0.004, 0.007, 0.028, 8);
    t.translate(pullX + dx, pullBottomY - 0.012, z + 0.015);
    tasselParts.push(t);
  }
  const tasselGeo = safeMerge(tasselParts);
  for (const g of tasselParts) g.dispose();
  const tasselMesh = new THREE.Mesh(tasselGeo, ctx.mat('wood_teak_brown'));
  tasselMesh.name = 'blinds_tassels';
  group.add(tasselMesh);

  // Tilt wand on the left (west) side
  const wandLen = 0.72;
  const wandX = centerX - width * 0.45;
  const wandGeo = new THREE.CylinderGeometry(0.0038, 0.0038, wandLen, 8);
  wandGeo.translate(wandX, topY - 0.04 - wandLen * 0.5, z + 0.018);
  const wandMesh = new THREE.Mesh(wandGeo, ctx.mat('metal_chrome'));
  wandMesh.name = 'blinds_wand';
  group.add(wandMesh);

  // Listen to UI blindTilt slider events
  ctx.on('blindTilt', (deg) => {
    setTilt(deg);
  });

  group.userData.setTilt = setTilt;
  return { group, setTilt, getTilt: () => currentTilt };
}
