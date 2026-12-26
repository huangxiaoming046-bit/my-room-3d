import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ROOM } from '../config/room.js';

/**
 * Helper to create a beveled box mesh with real-world meter UV projection.
 */
function makeBevelBox(ctx, w, h, d, matKey, {
  radius = 0.004,
  segments = 2,
  grain = 'x',
  scale = 1,
  castShadow = true,
  receiveShadow = true,
  name = '',
} = {}) {
  const maxR = Math.min(w, h, d) * 0.42;
  const r = Math.min(radius, maxR);
  const geo = new RoundedBoxGeometry(w, h, d, segments, r);
  ctx.uv(geo, { grain, scale });
  const mesh = new THREE.Mesh(geo, ctx.mat(matKey));
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  if (name) mesh.name = name;
  return mesh;
}

/**
 * Places a beveled box spanning [x0..x1], [y0..y1], [z0..z1].
 */
function addSpanBox(parent, ctx, x0, x1, y0, y1, z0, z1, matKey, opts = {}) {
  const w = x1 - x0;
  const h = y1 - y0;
  const d = z1 - z0;
  if (w <= 0.0005 || h <= 0.0005 || d <= 0.0005) return null;
  const mesh = makeBevelBox(ctx, w, h, d, matKey, opts);
  mesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  parent.add(mesh);
  return mesh;
}

/**
 * Places a sharp structural masonry box spanning [x0..x1], [y0..y1], [z0..z1].
 * Used for outer walls/ceiling/floor so wall-to-wall and wall-to-ceiling junctions
 * stay 100% flush and light-tight with zero bevel seam leaks.
 */
function addSolidBox(parent, ctx, x0, x1, y0, y1, z0, z1, matKey, {
  grain = 'x',
  scale = 1,
  castShadow = true,
  receiveShadow = true,
  name = '',
} = {}) {
  const w = x1 - x0;
  const h = y1 - y0;
  const d = z1 - z0;
  if (w <= 0.0005 || h <= 0.0005 || d <= 0.0005) return null;
  const geo = new THREE.BoxGeometry(w, h, d);
  ctx.uv(geo, { grain, scale });
  const mesh = new THREE.Mesh(geo, ctx.mat(matKey));
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  if (name) mesh.name = name;
  mesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  parent.add(mesh);
  return mesh;
}

function buildBayWindowFrames(parent, ctx, bw) {
  const group = new THREE.Group();
  group.name = 'bay-window-frames';

  const z = bw.glassZ;
  const fd = bw.frameDepth;
  const fw = bw.frameWidth;
  const mw = bw.mullionWidth;
  const x0 = bw.x0;
  const x1 = bw.x1;
  const y0 = bw.sillY;
  const y1 = bw.topY;

  // Outer perimeter frame
  addSpanBox(group, ctx, x0, x1, y0, y0 + fw, z - fd * 0.5, z + fd * 0.5, 'trim_teak', { grain: 'x', radius: 0.004, name: 'win-frame-bot' });
  addSpanBox(group, ctx, x0, x1, y1 - fw, y1, z - fd * 0.5, z + fd * 0.5, 'trim_teak', { grain: 'x', radius: 0.004, name: 'win-frame-top' });
  addSpanBox(group, ctx, x0, x0 + fw, y0 + fw, y1 - fw, z - fd * 0.5, z + fd * 0.5, 'trim_teak', { grain: 'y', radius: 0.004, name: 'win-frame-left' });
  addSpanBox(group, ctx, x1 - fw, x1, y0 + fw, y1 - fw, z - fd * 0.5, z + fd * 0.5, 'trim_teak', { grain: 'y', radius: 0.004, name: 'win-frame-right' });

  // Divide into 3 panels with 2 vertical mullions
  const innerW = (x1 - x0) - fw * 2;
  const panelSpan = (innerW - mw * (bw.panels - 1)) / bw.panels;
  const innerY0 = y0 + fw;
  const innerY1 = y1 - fw;
  const sashW = 0.022;
  const sashD = 0.032;

  for (let i = 0; i < bw.panels; i++) {
    const px0 = x0 + fw + i * (panelSpan + mw);
    const px1 = px0 + panelSpan;

    // Mullion to the right of panel i (except last)
    if (i < bw.panels - 1) {
      addSpanBox(group, ctx, px1, px1 + mw, innerY0, innerY1, z - fd * 0.48, z + fd * 0.48, 'trim_teak', {
        grain: 'y',
        radius: 0.003,
        name: `win-mullion-${i}`,
      });
    }

    // Slim inner sash around each panel for crisp Japanese window detail
    addSpanBox(group, ctx, px0, px1, innerY0, innerY0 + sashW, z - sashD * 0.5, z + sashD * 0.5, 'wood_teak_brown', { grain: 'x', radius: 0.003 });
    addSpanBox(group, ctx, px0, px1, innerY1 - sashW, innerY1, z - sashD * 0.5, z + sashD * 0.5, 'wood_teak_brown', { grain: 'x', radius: 0.003 });
    addSpanBox(group, ctx, px0, px0 + sashW, innerY0 + sashW, innerY1 - sashW, z - sashD * 0.5, z + sashD * 0.5, 'wood_teak_brown', { grain: 'y', radius: 0.003 });
    addSpanBox(group, ctx, px1 - sashW, px1, innerY0 + sashW, innerY1 - sashW, z - sashD * 0.5, z + sashD * 0.5, 'wood_teak_brown', { grain: 'y', radius: 0.003 });

    // Subtle thin transom bar at upper quarter for classical touch
    const transomY = innerY1 - (innerY1 - innerY0) * 0.24;
    addSpanBox(group, ctx, px0 + sashW, px1 - sashW, transomY - 0.011, transomY + 0.011, z - 0.012, z + 0.012, 'wood_teak_brown', { grain: 'x', radius: 0.002 });

    // Glass pane — MUST NOT cast shadow so sunlight passes cleanly into the room
    const glassW = Math.max(0.05, (px1 - px0) - sashW * 2);
    const glassH = Math.max(0.05, (innerY1 - innerY0) - sashW * 2);
    const glassGeo = new THREE.PlaneGeometry(glassW, glassH);
    const glassMesh = new THREE.Mesh(glassGeo, ctx.mat('glass_clear'));
    glassMesh.position.set((px0 + px1) * 0.5, (innerY0 + innerY1) * 0.5, z);
    glassMesh.castShadow = false;
    glassMesh.receiveShadow = false;
    glassMesh.name = `win-glass-${i}`;
    group.add(glassMesh);
  }

  // Register windowGlass anchor for lighting (RectAreaLight facing +z into room)
  const glassAnchor = new THREE.Object3D();
  glassAnchor.name = 'anchor-windowGlass';
  glassAnchor.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, z + 0.03);
  glassAnchor.userData = {
    width: x1 - x0 - fw * 2,
    height: y1 - y0 - fw * 2,
  };
  group.add(glassAnchor);
  ctx.addAnchor('windowGlass', glassAnchor);

  parent.add(group);
  return group;
}

function buildJapaneseDoor(parent, ctx, room) {
  const d = room.door;
  const wt = room.wallThickness;
  const xIn = room.width; // 2.77
  const xOut = room.width + wt; // 3.01
  const jt = d.jambThickness; // 0.022
  const cw = d.casingWidth; // 0.055
  const cd = 0.016;
  const leafT = d.leafThickness; // 0.04

  const doorGroup = new THREE.Group();
  doorGroup.name = 'east-door-assembly';

  // Door jamb (lining inside wall opening)
  addSpanBox(doorGroup, ctx, xIn - 0.002, xOut + 0.002, 0, d.height, d.z0, d.z0 + jt, 'trim_teak', { grain: 'y', radius: 0.003, name: 'door-jamb-north' });
  addSpanBox(doorGroup, ctx, xIn - 0.002, xOut + 0.002, 0, d.height, d.z1 - jt, d.z1, 'trim_teak', { grain: 'y', radius: 0.003, name: 'door-jamb-south' });
  addSpanBox(doorGroup, ctx, xIn - 0.002, xOut + 0.002, d.height - jt, d.height, d.z0 + jt, d.z1 - jt, 'trim_teak', { grain: 'z', radius: 0.003, name: 'door-jamb-top' });

  // Recessed door stop (戸当たり) behind closed leaf plane (x = xIn + leafT + 0.002) to seal hallway light at 0°
  const stopX0 = xIn + leafT + 0.002;
  const stopX1 = stopX0 + 0.014;
  const stopW = 0.014;
  addSolidBox(doorGroup, ctx, stopX0, stopX1, 0, d.height - jt, d.z0 + jt, d.z0 + jt + stopW, 'trim_teak', { grain: 'y', name: 'door-stop-north' });
  addSolidBox(doorGroup, ctx, stopX0, stopX1, 0, d.height - jt, d.z1 - jt - stopW, d.z1 - jt, 'trim_teak', { grain: 'y', name: 'door-stop-south' });
  addSolidBox(doorGroup, ctx, stopX0, stopX1, d.height - jt - stopW, d.height - jt, d.z0 + jt + stopW, d.z1 - jt - stopW, 'trim_teak', { grain: 'z', name: 'door-stop-top' });
  // Low teak threshold bar under closed door to block bottom light sliver at 0°
  addSolidBox(doorGroup, ctx, xIn, stopX1, 0, 0.006, d.z0 + jt, d.z1 - jt, 'trim_teak', { grain: 'z', name: 'door-threshold' });

  // Inner architrave casing (room side x = 2.77) — zero corner overlap
  addSpanBox(doorGroup, ctx, xIn - cd, xIn, 0, d.height, d.z0 - cw, d.z0, 'trim_teak', { grain: 'y', radius: 0.003, name: 'door-casing-in-n' });
  addSpanBox(doorGroup, ctx, xIn - cd, xIn, 0, d.height, d.z1, d.z1 + cw, 'trim_teak', { grain: 'y', radius: 0.003, name: 'door-casing-in-s' });
  addSpanBox(doorGroup, ctx, xIn - cd, xIn, d.height, d.height + cw, d.z0 - cw, d.z1 + cw, 'trim_teak', { grain: 'z', radius: 0.003, name: 'door-casing-in-t' });

  // Outer architrave casing (hallway side x = 3.01)
  addSpanBox(doorGroup, ctx, xOut, xOut + cd, 0, d.height, d.z0 - cw, d.z0, 'trim_teak', { grain: 'y', radius: 0.003 });
  addSpanBox(doorGroup, ctx, xOut, xOut + cd, 0, d.height, d.z1, d.z1 + cw, 'trim_teak', { grain: 'y', radius: 0.003 });
  addSpanBox(doorGroup, ctx, xOut, xOut + cd, d.height, d.height + cw, d.z0 - cw, d.z1 + cw, 'trim_teak', { grain: 'z', radius: 0.003 });

  // Door leaf pivot at inner-south hinge corner (x = 2.77, z = 2.928)
  // Local leaf spans x: [0..leafT], z: [-leafW..0], so rotating +angle around +Y swings
  // cleanly inward (-X) with zero jamb/casing clipping across 0°..85°, and seals tight against stop at 0°.
  const leafW = d.width - jt * 2; // 0.776 (exact clear opening between north & south jambs)
  const leafH = d.height - jt - 0.004; // 2.074 (sits right over 6mm threshold, tucks behind top stop)

  const pivotX = xIn;
  const pivotZ = d.z1 - jt;
  const pivot = new THREE.Group();
  pivot.name = 'door-leaf-pivot';
  pivot.position.set(pivotX, 0.004, pivotZ);

  // Japanese wooden door frame (teak brown stiles & rails) + golden teak recessed panels
  const stileW = 0.082;
  const botRailH = 0.14;
  const topRailH = 0.085;
  const midRailH = 0.055;
  const panelT = 0.02;
  const panelX0 = (leafT - panelT) * 0.5;
  const panelX1 = panelX0 + panelT;

  // Hinge stile (z: -stileW .. 0) & Latch stile (z: -leafW .. -leafW+stileW)
  addSpanBox(pivot, ctx, 0, leafT, 0, leafH, -stileW, 0, 'wood_teak_brown', { grain: 'y', radius: 0.003, name: 'door-stile-hinge' });
  addSpanBox(pivot, ctx, 0, leafT, 0, leafH, -leafW, -leafW + stileW, 'wood_teak_brown', { grain: 'y', radius: 0.003, name: 'door-stile-latch' });

  const innerZ0 = -leafW + stileW;
  const innerZ1 = -stileW;

  // Bottom, Top, and 2 horizontal divider rails (classic 3-section Japanese panel rhythm)
  const rail1Y = 0.72;
  const rail2Y = 1.48;
  addSpanBox(pivot, ctx, 0, leafT, 0, botRailH, innerZ0, innerZ1, 'wood_teak_brown', { grain: 'z', radius: 0.003 });
  addSpanBox(pivot, ctx, 0, leafT, leafH - topRailH, leafH, innerZ0, innerZ1, 'wood_teak_brown', { grain: 'z', radius: 0.003 });
  addSpanBox(pivot, ctx, 0, leafT, rail1Y, rail1Y + midRailH, innerZ0, innerZ1, 'wood_teak_brown', { grain: 'z', radius: 0.003 });
  addSpanBox(pivot, ctx, 0, leafT, rail2Y, rail2Y + midRailH, innerZ0, innerZ1, 'wood_teak_brown', { grain: 'z', radius: 0.003 });

  // Recessed golden teak wood panels
  addSpanBox(pivot, ctx, panelX0, panelX1, botRailH - 0.004, rail1Y + 0.004, innerZ0 - 0.004, innerZ1 + 0.004, 'wood_golden_teak', { grain: 'y', radius: 0.003, name: 'door-panel-low' });
  addSpanBox(pivot, ctx, panelX0, panelX1, rail1Y + midRailH - 0.004, rail2Y + 0.004, innerZ0 - 0.004, innerZ1 + 0.004, 'wood_golden_teak', { grain: 'y', radius: 0.003, name: 'door-panel-mid' });
  addSpanBox(pivot, ctx, panelX0, panelX1, rail2Y + midRailH - 0.004, leafH - topRailH + 0.004, innerZ0 - 0.004, innerZ1 + 0.004, 'wood_golden_teak', { grain: 'y', radius: 0.003, name: 'door-panel-top' });

  // Subtle vertical center muntin in upper panel for refined Japanese lattice feel
  const midZ = (innerZ0 + innerZ1) * 0.5;
  addSpanBox(pivot, ctx, leafT * 0.5 - 0.015, leafT * 0.5 + 0.015, rail2Y + midRailH, leafH - topRailH, midZ - 0.01, midZ + 0.01, 'wood_teak_brown', { grain: 'y', radius: 0.002 });

  // Matte black lever handles on both sides at y = 1.00
  const handleZ = -leafW + 0.055;
  const handleY = 1.00;
  for (const side of [-1, 1]) {
    const faceX = side < 0 ? 0 : leafT;
    // Escutcheon backplate
    addSpanBox(pivot, ctx, faceX - 0.002, faceX + side * 0.008, handleY - 0.055, handleY + 0.045, handleZ - 0.018, handleZ + 0.018, 'metal_black', { radius: 0.003 });
    // Lever stem
    addSpanBox(pivot, ctx, faceX, faceX + side * 0.048, handleY - 0.009, handleY + 0.009, handleZ - 0.009, handleZ + 0.009, 'metal_black', { radius: 0.003 });
    // Lever grip extending toward hinge (+Z)
    addSpanBox(pivot, ctx, faceX + side * 0.036, faceX + side * 0.052, handleY - 0.009, handleY + 0.009, handleZ - 0.008, handleZ + 0.105, 'metal_black', { radius: 0.004 });
  }

  // Barrel hinges right on the hinge pin axis (x = -0.004, z = -0.004)
  for (const hy of [0.34, 1.72]) {
    const hingeGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.075, 10);
    const hingeMesh = new THREE.Mesh(hingeGeo, ctx.mat('metal_black'));
    hingeMesh.position.set(-0.004, hy, -0.004);
    hingeMesh.castShadow = true;
    pivot.add(hingeMesh);
  }

  doorGroup.add(pivot);
  parent.add(doorGroup);

  // 3-segment dynamic AABB colliders approximating the rotating door leaf in 2D
  const leafColliders = [0, 1, 2].map((idx) =>
    ctx.addCollider({ minX: pivotX, maxX: pivotX + leafT, minZ: pivotZ - leafW, maxZ: pivotZ, name: `door_leaf_${idx}` })
  );

  function updateDoorColliders(rad) {
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const segLen = leafW / 3;
    const padX0 = -0.012;
    const padX1 = leafT + 0.012;

    for (let i = 0; i < 3; i++) {
      const lz0 = -leafW + i * segLen;
      const lz1 = lz0 + segLen;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;

      for (const lx of [padX0, padX1]) {
        for (const lz of [lz0, lz1]) {
          const wx = pivotX + lx * cos + lz * sin;
          const wz = pivotZ - lx * sin + lz * cos;
          if (wx < minX) minX = wx;
          if (wx > maxX) maxX = wx;
          if (wz < minZ) minZ = wz;
          if (wz > maxZ) maxZ = wz;
        }
      }

      const box = leafColliders[i];
      box.minX = minX;
      box.maxX = maxX;
      box.minZ = minZ;
      box.maxZ = maxZ;
    }
  }

  function setDoorAngle(deg) {
    const minDeg = d.minOpenAngleDeg ?? 0;
    const maxDeg = d.maxOpenAngleDeg ?? 85;
    const clamped = Math.max(minDeg, Math.min(maxDeg, Number.isFinite(deg) ? deg : d.openAngleDeg));
    const rad = THREE.MathUtils.degToRad(clamped);
    pivot.rotation.y = rad;
    pivot.updateMatrixWorld(true);
    updateDoorColliders(rad);
    return clamped;
  }

  const initAngle = typeof ctx.state?.doorAngle === 'number' ? ctx.state.doorAngle : d.openAngleDeg;
  setDoorAngle(initAngle);
  ctx.on('doorAngle', (angle) => {
    setDoorAngle(angle);
  });

  return { doorGroup, pivot, setDoorAngle };
}

function buildLivingRoomPlaceholder(parent, ctx, room) {
  const lr = room.livingRoom;
  const H = room.height;
  const D = room.depth;
  const W = room.width;
  const wt = 0.16;
  const group = new THREE.Group();
  group.name = 'living-room-placeholder';

  // Floor (same teak wood so doorway transition looks continuous, overlapped under walls)
  addSolidBox(group, ctx, lr.x0 - 0.04, lr.x1 + wt + 0.04, -0.14, 0, lr.z0 - wt - 0.04, lr.z1 + wt + 0.04, 'floor_teak', {
    grain: 'z',
    castShadow: true,
    receiveShadow: true,
    name: 'lr-floor',
  });

  // Ceiling (castShadow=true + extended overlap so sunlight never penetrates hallway ceiling)
  addSolidBox(group, ctx, lr.x0 - 0.04, lr.x1 + wt + 0.04, H, H + 0.16, lr.z0 - wt - 0.04, lr.z1 + wt + 0.04, 'ceiling', {
    grain: 'x',
    castShadow: true,
    receiveShadow: true,
    name: 'lr-ceiling',
  });

  // Far East wall, North wall, South wall (sharp watertight slabs overlapped into hidden masonry)
  addSolidBox(group, ctx, lr.x1, lr.x1 + wt, -0.02, H + 0.02, lr.z0 - wt, lr.z1 + wt, 'wall_paint', { grain: 'z', name: 'lr-wall-east' });
  addSolidBox(group, ctx, lr.x0 - 0.03, lr.x1 + 0.03, -0.02, H + 0.02, lr.z0 - wt, lr.z0, 'wall_paint', { grain: 'x', name: 'lr-wall-north' });
  addSolidBox(group, ctx, lr.x0 - 0.03, lr.x1 + 0.03, -0.02, H + 0.02, lr.z1, lr.z1 + wt, 'wall_paint', { grain: 'x', name: 'lr-wall-south' });

  // Seal any remaining west gap of hallway beyond south wall exterior face
  if (lr.z1 + wt > D + room.wallThickness) {
    addSolidBox(group, ctx, W, lr.x0, -0.02, H + 0.02, D + room.wallThickness, lr.z1 + wt, 'wall_paint', { grain: 'z', name: 'lr-wall-west-seal' });
  }

  // Matching beveled baseboard in living room visible through door
  const bh = room.trim.baseboardHeight;
  const bd = room.trim.baseboardDepth;
  addSpanBox(group, ctx, lr.x1 - bd, lr.x1, 0, bh, lr.z0 + bd, lr.z1 - bd, 'trim_teak', { grain: 'z', radius: 0.003 });
  addSpanBox(group, ctx, lr.x0, lr.x1, 0, bh, lr.z0, lr.z0 + bd, 'trim_teak', { grain: 'x', radius: 0.003 });
  addSpanBox(group, ctx, lr.x0, lr.x1, 0, bh, lr.z1 - bd, lr.z1, 'trim_teak', { grain: 'x', radius: 0.003 });

  parent.add(group);
  return group;
}

function buildSchemeBWoodCeiling(parent, ctx, room) {
  const group = new THREE.Group();
  group.name = 'ceiling-wood-slats-B';

  const W = room.width;
  const D = room.depth;
  const H = room.height;

  // Dark recess backing right below main ceiling so plank gaps read cleanly
  const backGeo = new THREE.PlaneGeometry(W, D);
  const backMesh = new THREE.Mesh(backGeo, ctx.mat('trim_teak'));
  backMesh.rotation.x = Math.PI / 2;
  backMesh.position.set(W * 0.5, H - 0.003, D * 0.5);
  backMesh.receiveShadow = true;
  group.add(backMesh);

  // Instanced beveled golden teak ceiling planks running North-South
  const plankCount = 18;
  const gap = 0.005;
  const plankW = (W - gap * (plankCount + 1)) / plankCount;
  const plankH = 0.018;
  const plankD = D - 0.01;

  const plankGeo = new RoundedBoxGeometry(plankW, plankH, plankD, 2, 0.003);
  ctx.uv(plankGeo, { grain: 'z', scale: 1 });

  const inst = new THREE.InstancedMesh(plankGeo, ctx.mat('wood_golden_teak'), plankCount);
  inst.castShadow = false;
  inst.receiveShadow = true;
  inst.name = 'ceiling-slats-instanced';

  const dummy = new THREE.Object3D();
  for (let i = 0; i < plankCount; i++) {
    const x = gap + plankW * 0.5 + i * (plankW + gap);
    dummy.position.set(x, H - 0.004 - plankH * 0.5, D * 0.5);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  group.add(inst);

  // Two subtle transverse teak ceiling battens (竿縁) like classical Japanese rooms
  for (const bz of [1.45, 2.95]) {
    addSpanBox(group, ctx, 0, W, H - 0.036, H - 0.018, bz - 0.018, bz + 0.018, 'trim_teak', {
      grain: 'x',
      radius: 0.003,
      castShadow: true,
      receiveShadow: true,
    });
  }

  parent.add(group);
  return group;
}

export function buildShell(ctx) {
  const room = ctx.config.room || ROOM;
  ctx.config.room = room;

  const W = room.width;         // 2.77
  const D = room.depth;         // 4.35
  const H = room.height;        // 2.75
  const wt = room.wallThickness;// 0.24
  const bw = room.bayWindow;
  const door = room.door;
  const tr = room.trim;

  const shellGroup = new THREE.Group();
  shellGroup.name = 'room-shell';

  // Directional wall groups (attached to ctx.walls for camera auto-cutaway)
  const northWall = new THREE.Group();
  northWall.name = 'wall-north';
  const southWall = new THREE.Group();
  southWall.name = 'wall-south';
  const eastWall = new THREE.Group();
  eastWall.name = 'wall-east';
  const westWall = new THREE.Group();
  westWall.name = 'wall-west';
  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = 'ceiling';

  ctx.walls.north = northWall;
  ctx.walls.south = southWall;
  ctx.walls.east = eastWall;
  ctx.walls.west = westWall;
  ctx.ceiling = ceilingGroup;

  // Scheme C wainscoting containers (attached per wall so cutaway hides them with their wall)
  const wainscotGroups = [];
  function createWainscotGroup(parent, name) {
    const g = new THREE.Group();
    g.name = name;
    parent.add(g);
    wainscotGroups.push(g);
    return g;
  }

  // ==================== FLOOR ====================
  addSolidBox(shellGroup, ctx, -wt - 0.04, W + wt + 0.04, -0.14, 0, -wt - 0.04, D + wt + 0.04, 'floor_teak', {
    grain: 'z',
    castShadow: true,
    receiveShadow: true,
    name: 'room-floor',
  });

  // ==================== CEILING ====================
  addSolidBox(ceilingGroup, ctx, -wt - 0.04, W + wt + 0.04, H, H + 0.16, -wt - 0.04, D + wt + 0.04, 'ceiling', {
    grain: 'x',
    castShadow: true,
    receiveShadow: true,
    name: 'ceiling-slab',
  });
  const schemeBCeiling = buildSchemeBWoodCeiling(ceilingGroup, ctx, room);

  // ==================== NORTH WALL + BAY WINDOW ====================
  // Seamless interior faces (z = 0 unbroken across piers) + overlapped outer masonry so zero light leaks
  // West pier: full unbroken interior face x: -wt-0.02 .. bw.x0 (0.67), z: -wt .. 0
  addSolidBox(northWall, ctx, -wt - 0.02, bw.x0, -0.02, H + 0.02, -wt, 0, 'wall_paint', { grain: 'x', name: 'north-pier-w' });
  // Alcove west side wall behind pier: x: bw.x0-wt .. bw.x0, z: bw.z1-0.02 .. -wt (meets flush with pier at z=-wt)
  addSolidBox(northWall, ctx, bw.x0 - wt, bw.x0, -0.02, H + 0.02, bw.z1 - 0.02, -wt, 'wall_paint', { grain: 'z', name: 'bay-side-w' });
  // Exterior shadow seal behind z=-wt joint (hidden inside masonry, blocks grazing shadow bias leaks)
  addSolidBox(northWall, ctx, bw.x0 - wt - 0.03, bw.x0 - 0.02, -0.02, H + 0.02, -wt - 0.04, -wt + 0.04, 'wall_paint', { grain: 'z', name: 'bay-seal-w' });

  // East pier: full unbroken interior face x: bw.x1 (2.08) .. W+wt, z: -wt .. 0
  addSolidBox(northWall, ctx, bw.x1, W + wt, -0.02, H + 0.02, -wt, 0, 'wall_paint', { grain: 'x', name: 'north-pier-e' });
  // Alcove east side wall behind pier: x: bw.x1 .. bw.x1+wt, z: bw.z1-0.02 .. -wt
  addSolidBox(northWall, ctx, bw.x1, bw.x1 + wt, -0.02, H + 0.02, bw.z1 - 0.02, -wt, 'wall_paint', { grain: 'z', name: 'bay-side-e' });
  addSolidBox(northWall, ctx, bw.x1 + 0.02, bw.x1 + wt + 0.03, -0.02, H + 0.02, -wt - 0.04, -wt + 0.04, 'wall_paint', { grain: 'z', name: 'bay-seal-e' });

  // Alcove ceiling + lintel block: spans cleanly between x0..x1, capped externally above y=H
  addSolidBox(northWall, ctx, bw.x0, bw.x1, bw.topY, H + 0.02, bw.z1 - 0.02, 0, 'wall_paint', { grain: 'x', name: 'bay-lintel-top' });
  addSolidBox(northWall, ctx, bw.x0 - wt - 0.03, bw.x1 + wt + 0.03, H + 0.01, H + 0.16, bw.z1 - 0.04, -wt + 0.04, 'wall_paint', { grain: 'x', name: 'bay-roof-cap' });

  // Under-sill solid wall: x 0.67 .. 2.08, y -0.04 .. 0.47 (tucked 10mm into sill slab to block bottom light leaks)
  addSolidBox(northWall, ctx, bw.x0, bw.x1, -0.04, bw.sillY - bw.sillThickness + 0.01, bw.z1 - 0.02, 0, 'wall_paint', { grain: 'x', name: 'bay-under-sill' });

  // Teak brown bay window sill (0.04 thick, top y = 0.50, subtle room overhang)
  addSpanBox(
    northWall,
    ctx,
    bw.x0 - 0.01,
    bw.x1 + 0.01,
    bw.sillY - bw.sillThickness,
    bw.sillY,
    bw.z1,
    bw.sillOverhang,
    'wood_teak_brown',
    { grain: 'x', radius: 0.006, name: 'bay-sill-slab' }
  );

  // Bay window inner opening casing trim (at z = 0, tight 2mm bevel meets flush blinds valance cleanly)
  const bwTrimW = 0.042;
  const bwTrimD = 0.015;
  addSpanBox(northWall, ctx, bw.x0 - bwTrimW, bw.x0, bw.sillY, bw.topY, -0.001, bwTrimD, 'trim_teak', { grain: 'y', radius: 0.002 });
  addSpanBox(northWall, ctx, bw.x1, bw.x1 + bwTrimW, bw.sillY, bw.topY, -0.001, bwTrimD, 'trim_teak', { grain: 'y', radius: 0.002 });
  addSpanBox(northWall, ctx, bw.x0 - bwTrimW, bw.x1 + bwTrimW, bw.topY, bw.topY + bwTrimW, -0.001, bwTrimD, 'trim_teak', { grain: 'x', radius: 0.002 });

  // Three-panel window frames + glass panes + windowGlass anchor
  buildBayWindowFrames(northWall, ctx, bw);

  // North wall trim: baseboard (continuous across z=0), cornice, split nageshi
  addSpanBox(northWall, ctx, 0, W, 0, tr.baseboardHeight, 0, tr.baseboardDepth, 'trim_teak', { grain: 'x', radius: 0.003 });
  addSpanBox(northWall, ctx, 0, W, H - tr.corniceHeight, H, 0, tr.corniceDepth, 'trim_teak', { grain: 'x', radius: 0.004 });
  const nagY0 = tr.nageshiY - tr.nageshiHeight * 0.5;
  const nagY1 = tr.nageshiY + tr.nageshiHeight * 0.5;
  addSpanBox(northWall, ctx, 0, bw.x0 - bwTrimW, nagY0, nagY1, 0, tr.nageshiDepth, 'trim_teak', { grain: 'x', radius: 0.003 });
  addSpanBox(northWall, ctx, bw.x1 + bwTrimW, W, nagY0, nagY1, 0, tr.nageshiDepth, 'trim_teak', { grain: 'x', radius: 0.003 });

  // Scheme C wainscoting on North wall
  const wainNorth = createWainscotGroup(northWall, 'wainscot-north');
  const wTop = tr.wainscotHeight;
  const wd = tr.wainscotDepth;
  const wCapH = tr.wainscotCapHeight;
  const wCapD = tr.wainscotCapDepth;
  addSpanBox(wainNorth, ctx, 0, bw.x0, tr.baseboardHeight, wTop, 0, wd, 'wall_lower', { grain: 'y', radius: 0.003 });
  addSpanBox(wainNorth, ctx, 0, bw.x0, wTop, wTop + wCapH, 0, wCapD, 'trim_teak', { grain: 'x', radius: 0.004 });
  addSpanBox(wainNorth, ctx, bw.x1, W, tr.baseboardHeight, wTop, 0, wd, 'wall_lower', { grain: 'y', radius: 0.003 });
  addSpanBox(wainNorth, ctx, bw.x1, W, wTop, wTop + wCapH, 0, wCapD, 'trim_teak', { grain: 'x', radius: 0.004 });
  // Under-sill wainscoting panel
  addSpanBox(wainNorth, ctx, bw.x0, bw.x1, tr.baseboardHeight, bw.sillY - bw.sillThickness, 0, wd, 'wall_lower', { grain: 'y', radius: 0.003 });

  // ==================== SOUTH WALL ====================
  addSolidBox(southWall, ctx, -wt - 0.02, W + wt, -0.03, H + 0.03, D, D + wt, 'wall_paint', { grain: 'x', name: 'south-wall-main' });
  addSpanBox(southWall, ctx, 0, W, 0, tr.baseboardHeight, D - tr.baseboardDepth, D, 'trim_teak', { grain: 'x', radius: 0.003 });
  addSpanBox(southWall, ctx, 0, W, H - tr.corniceHeight, H, D - tr.corniceDepth, D, 'trim_teak', { grain: 'x', radius: 0.004 });
  addSpanBox(southWall, ctx, 0, W, nagY0, nagY1, D - tr.nageshiDepth, D, 'trim_teak', { grain: 'x', radius: 0.003 });

  const wainSouth = createWainscotGroup(southWall, 'wainscot-south');
  addSpanBox(wainSouth, ctx, 0, W, tr.baseboardHeight, wTop, D - wd, D, 'wall_lower', { grain: 'y', radius: 0.003 });
  addSpanBox(wainSouth, ctx, 0, W, wTop, wTop + wCapH, D - wCapD, D, 'trim_teak', { grain: 'x', radius: 0.004 });

  // ==================== WEST WALL ====================
  addSolidBox(westWall, ctx, -wt, 0, -0.03, H + 0.03, -0.03, D + 0.03, 'wall_paint', { grain: 'z', name: 'west-wall-main' });
  addSpanBox(westWall, ctx, 0, tr.baseboardDepth, 0, tr.baseboardHeight, tr.baseboardDepth, D - tr.baseboardDepth, 'trim_teak', { grain: 'z', radius: 0.003 });
  addSpanBox(westWall, ctx, 0, tr.corniceDepth, H - tr.corniceHeight, H, tr.corniceDepth, D - tr.corniceDepth, 'trim_teak', { grain: 'z', radius: 0.004 });
  addSpanBox(westWall, ctx, 0, tr.nageshiDepth, nagY0, nagY1, tr.nageshiDepth, D - tr.nageshiDepth, 'trim_teak', { grain: 'z', radius: 0.003 });

  const wainWest = createWainscotGroup(westWall, 'wainscot-west');
  addSpanBox(wainWest, ctx, 0, wd, tr.baseboardHeight, wTop, wd, D - wd, 'wall_lower', { grain: 'y', radius: 0.003 });
  addSpanBox(wainWest, ctx, 0, wCapD, wTop, wTop + wCapH, wCapD, D - wCapD, 'trim_teak', { grain: 'z', radius: 0.004 });

  // ==================== EAST WALL + DOOR + LIVING ROOM ====================
  // North segment (z: 0..2.13), South segment (z: 2.95..4.35), Lintel (y: 2.10..2.75)
  addSolidBox(eastWall, ctx, W, W + wt, -0.03, H + 0.03, -0.03, door.z0, 'wall_paint', { grain: 'z', name: 'east-wall-n' });
  addSolidBox(eastWall, ctx, W, W + wt, -0.03, H + 0.03, door.z1, D + 0.03, 'wall_paint', { grain: 'z', name: 'east-wall-s' });
  addSolidBox(eastWall, ctx, W, W + wt, door.height, H + 0.03, door.z0, door.z1, 'wall_paint', { grain: 'z', name: 'east-wall-lintel' });

  // Door jamb, casings, Japanese hinged wooden door (0°..85° rotatable, default 35°)
  const doorApi = buildJapaneseDoor(eastWall, ctx, room);
  shellGroup.userData.setDoorAngle = doorApi.setDoorAngle;

  // East wall trim (split around door opening + casings, zero corner overlap)
  const dCaseN = door.z0 - door.casingWidth;
  const dCaseS = door.z1 + door.casingWidth;
  addSpanBox(eastWall, ctx, W - tr.baseboardDepth, W, 0, tr.baseboardHeight, tr.baseboardDepth, dCaseN, 'trim_teak', { grain: 'z', radius: 0.003 });
  addSpanBox(eastWall, ctx, W - tr.baseboardDepth, W, 0, tr.baseboardHeight, dCaseS, D - tr.baseboardDepth, 'trim_teak', { grain: 'z', radius: 0.003 });
  addSpanBox(eastWall, ctx, W - tr.corniceDepth, W, H - tr.corniceHeight, H, tr.corniceDepth, D - tr.corniceDepth, 'trim_teak', { grain: 'z', radius: 0.004 });
  addSpanBox(eastWall, ctx, W - tr.nageshiDepth, W, nagY0, nagY1, tr.nageshiDepth, dCaseN, 'trim_teak', { grain: 'z', radius: 0.003 });
  addSpanBox(eastWall, ctx, W - tr.nageshiDepth, W, nagY0, nagY1, dCaseS, D - tr.nageshiDepth, 'trim_teak', { grain: 'z', radius: 0.003 });

  const wainEast = createWainscotGroup(eastWall, 'wainscot-east');
  addSpanBox(wainEast, ctx, W - wd, W, tr.baseboardHeight, wTop, wd, dCaseN, 'wall_lower', { grain: 'y', radius: 0.003 });
  addSpanBox(wainEast, ctx, W - wCapD, W, wTop, wTop + wCapH, wCapD, dCaseN, 'trim_teak', { grain: 'z', radius: 0.004 });
  addSpanBox(wainEast, ctx, W - wd, W, tr.baseboardHeight, wTop, dCaseS, D - wd, 'wall_lower', { grain: 'y', radius: 0.003 });
  addSpanBox(wainEast, ctx, W - wCapD, W, wTop, wTop + wCapH, dCaseS, D - wCapD, 'trim_teak', { grain: 'z', radius: 0.004 });

  // Living room placeholder outside east door (attached to eastWall so cutaway hides cleanly)
  buildLivingRoomPlaceholder(eastWall, ctx, room);

  // Assemble shell
  shellGroup.add(northWall, southWall, eastWall, westWall, ceilingGroup);
  ctx.scene.add(shellGroup);

  // ==================== WALL SCHEME TOGGLING (A / B / C) ====================
  function applyWallScheme(scheme) {
    const s = (scheme || 'A').toUpperCase();
    schemeBCeiling.visible = s === 'B';
    for (const g of wainscotGroups) {
      g.visible = s === 'C';
    }
  }
  applyWallScheme(ctx.state.wallScheme || 'A');
  ctx.on('wallScheme', (scheme) => {
    applyWallScheme(scheme);
    ctx.requestEnvUpdate();
  });

  // ==================== COLLIDERS (2D AABB for walk mode) ====================
  ctx.addCollider({ minX: -wt, maxX: 0, minZ: bw.z1, maxZ: D + wt, name: 'wall_west' });
  ctx.addCollider({ minX: -wt, maxX: W + wt, minZ: D, maxZ: D + wt, name: 'wall_south' });
  ctx.addCollider({ minX: -wt, maxX: bw.x0, minZ: bw.z1, maxZ: 0, name: 'wall_north_west' });
  ctx.addCollider({ minX: bw.x1, maxX: W + wt, minZ: bw.z1, maxZ: 0, name: 'wall_north_east' });
  ctx.addCollider({ minX: bw.x0, maxX: bw.x1, minZ: bw.z1, maxZ: 0, name: 'bay_window_sill' });
  ctx.addCollider({ minX: W, maxX: W + wt, minZ: -wt, maxZ: door.z0, name: 'wall_east_north' });
  ctx.addCollider({ minX: W, maxX: W + wt, minZ: door.z1, maxZ: D + wt, name: 'wall_east_south' });
  // Keep walkthrough inside the bedroom at the threshold
  ctx.addCollider({ minX: W + 0.03, maxX: W + wt, minZ: door.z0, maxZ: door.z1, name: 'doorway_threshold' });

  // ==================== LABELS ====================
  ctx.addLabel({
    id: 'bay_window',
    text: '飘窗',
    position: [(bw.x0 + bw.x1) * 0.5, bw.sillY + 0.55, bw.z1 * 0.45],
  });
  ctx.addLabel({
    id: 'door',
    text: '房门',
    position: [W - 0.15, 1.35, (door.z0 + door.z1) * 0.5],
  });

  return shellGroup;
}
