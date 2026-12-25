import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fbm2, safeMerge } from './cloth.js';

/**
 * Generates a procedural 4x4 vintage Japanese postcard & Polaroid photo atlas
 * (canvas-generated, no external images) for the cork photo wall (ref 1.png).
 */
function createPostcardAtlasTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d');
  const cell = size / 4; // 128px each

  const palettes = [
    ['#d9c8ae', '#7d8458', '#3c4a38', '#e9e2d2'], // matcha hills
    ['#e6d7be', '#c97b52', '#2b3a55', '#f3ede1'], // coastal sunset
    ['#e8dfcf', '#8d5b34', '#262320', '#d99647'], // kyoto eaves
    ['#dfe5e2', '#4c6b82', '#202c49', '#f5f2eb'], // mount fuji blue
    ['#ede3d0', '#b85a3a', '#4a2c1a', '#f7f2e8'], // red torii
    ['#ded8c8', '#687354', '#2f3628', '#d99647'], // botanical leaf
    ['#e7ddd0', '#a66d42', '#52341c', '#f2ebe0'], // coffee cup
    ['#2a354d', '#d99647', '#e9e2d2', '#52627a'], // night moon
    ['#ebe3d4', '#8f4f3b', '#3b2b23', '#c8a97e'], // vintage ticket
    ['#d7dfd6', '#5f6669', '#2b3336', '#e9e2d2'], // misty pines
    ['#e6ccb0', '#985d2f', '#5f3917', '#f5eee2'], // wooden street
    ['#e3dac9', '#202c49', '#b85a3a', '#f4efe6'], // poster type
    ['#d9d2c5', '#7d8458', '#5f3917', '#f3ede0'], // potted fern
    ['#c9d6dc', '#3d5a73', '#1f2c3d', '#ece7dd'], // sea wave
    ['#ebd9bd', '#d99647', '#6a4222', '#f7f1e6'], // autumn ginkgo
    ['#e4ddd0', '#4f5547', '#262624', '#d5c8b4'], // monochrome film
  ];

  for (let idx = 0; idx < 16; idx++) {
    const gx = (idx % 4) * cell;
    const gy = Math.floor(idx / 4) * cell;
    const [bg, mid, dark, light] = palettes[idx];

    // Paper border (Polaroid or postcard margin)
    c.fillStyle = light;
    c.fillRect(gx, gy, cell, cell);

    const pad = idx % 3 === 0 ? 10 : 6;
    const botPad = idx % 3 === 0 ? 24 : 6;
    const ix = gx + pad;
    const iy = gy + pad;
    const iw = cell - pad * 2;
    const ih = cell - pad - botPad;

    c.save();
    c.beginPath();
    c.rect(ix, iy, iw, ih);
    c.clip();

    // Base sky/background
    const grad = c.createLinearGradient(ix, iy, ix, iy + ih);
    grad.addColorStop(0, bg);
    grad.addColorStop(1, light);
    c.fillStyle = grad;
    c.fillRect(ix, iy, iw, ih);

    // Distinct stylized artwork per cell
    const mode = idx % 8;
    if (mode === 0) {
      // Layered hills + warm sun
      c.fillStyle = '#d99647';
      c.beginPath();
      c.arc(ix + iw * 0.72, iy + ih * 0.3, 13, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = mid;
      c.beginPath();
      c.moveTo(ix, iy + ih);
      c.quadraticCurveTo(ix + iw * 0.35, iy + ih * 0.45, ix + iw, iy + ih * 0.68);
      c.lineTo(ix + iw, iy + ih);
      c.fill();
      c.fillStyle = dark;
      c.beginPath();
      c.moveTo(ix, iy + ih);
      c.quadraticCurveTo(ix + iw * 0.65, iy + ih * 0.58, ix + iw, iy + ih * 0.88);
      c.lineTo(ix + iw, iy + ih);
      c.fill();
    } else if (mode === 1) {
      // Coastal horizon & sun reflection
      c.fillStyle = mid;
      c.fillRect(ix, iy + ih * 0.56, iw, ih * 0.44);
      c.fillStyle = light;
      c.beginPath();
      c.arc(ix + iw * 0.5, iy + ih * 0.48, 15, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = dark;
      c.fillRect(ix, iy + ih * 0.76, iw, 5);
    } else if (mode === 2) {
      // Minimalist wooden roof / window geometry
      c.fillStyle = dark;
      c.fillRect(ix + iw * 0.14, iy + ih * 0.25, iw * 0.72, ih * 0.75);
      c.fillStyle = light;
      c.fillRect(ix + iw * 0.24, iy + ih * 0.36, iw * 0.22, ih * 0.36);
      c.fillRect(ix + iw * 0.52, iy + ih * 0.36, iw * 0.22, ih * 0.36);
      c.fillStyle = mid;
      c.fillRect(ix, iy + ih * 0.15, iw, 12);
    } else if (mode === 3) {
      // Mount Fuji silhouette
      c.fillStyle = mid;
      c.beginPath();
      c.moveTo(ix + iw * 0.06, iy + ih);
      c.lineTo(ix + iw * 0.44, iy + ih * 0.34);
      c.lineTo(ix + iw * 0.56, iy + ih * 0.34);
      c.lineTo(ix + iw * 0.94, iy + ih);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(ix + iw * 0.36, iy + ih * 0.48);
      c.lineTo(ix + iw * 0.44, iy + ih * 0.34);
      c.lineTo(ix + iw * 0.56, iy + ih * 0.34);
      c.lineTo(ix + iw * 0.64, iy + ih * 0.48);
      c.lineTo(ix + iw * 0.54, iy + ih * 0.44);
      c.lineTo(ix + iw * 0.46, iy + ih * 0.49);
      c.fill();
    } else if (mode === 4) {
      // Torii gate
      c.fillStyle = mid;
      c.fillRect(ix + iw * 0.14, iy + ih * 0.24, iw * 0.72, 8);
      c.fillRect(ix + iw * 0.20, iy + ih * 0.38, iw * 0.60, 6);
      c.fillRect(ix + iw * 0.26, iy + ih * 0.28, 7, ih * 0.72);
      c.fillRect(ix + iw * 0.66, iy + ih * 0.28, 7, ih * 0.72);
    } else if (mode === 5) {
      // Botanical leaf sprig illustration
      c.strokeStyle = dark;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(ix + iw * 0.25, iy + ih * 0.9);
      c.quadraticCurveTo(ix + iw * 0.45, iy + ih * 0.5, ix + iw * 0.72, iy + ih * 0.16);
      c.stroke();
      c.fillStyle = mid;
      for (let k = 0; k < 5; k++) {
        const lx = ix + iw * (0.32 + k * 0.09);
        const ly = iy + ih * (0.76 - k * 0.12);
        c.beginPath();
        c.ellipse(lx - 8, ly - 3, 11, 5, -0.5, 0, Math.PI * 2);
        c.ellipse(lx + 9, ly + 2, 11, 5, 0.4, 0, Math.PI * 2);
        c.fill();
      }
    } else if (mode === 6) {
      // Warm cafe ceramic cup & circle art
      c.fillStyle = dark;
      c.beginPath();
      c.arc(ix + iw * 0.5, iy + ih * 0.52, 24, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = mid;
      c.beginPath();
      c.arc(ix + iw * 0.5, iy + ih * 0.52, 16, 0, Math.PI * 2);
      c.fill();
    } else {
      // Vintage exhibition typography card
      c.fillStyle = mid;
      c.fillRect(ix + 10, iy + 14, iw - 20, ih * 0.42);
      c.fillStyle = dark;
      c.fillRect(ix + 10, iy + ih * 0.66, iw * 0.55, 5);
      c.fillRect(ix + 10, iy + ih * 0.78, iw * 0.38, 4);
    }
    c.restore();

    // Subtle film border line
    c.strokeStyle = 'rgba(60, 45, 30, 0.16)';
    c.lineWidth = 1;
    c.strokeRect(gx + 0.5, gy + 0.5, cell - 1, cell - 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a clean Japanese minimalist wall clock face CanvasTexture.
 */
function createClockDialTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;

  c.fillStyle = '#f2eadc';
  c.fillRect(0, 0, size, size);

  // Subtle concentric paper warmth
  const grad = c.createRadialGradient(cx, cy, 10, cx, cy, 120);
  grad.addColorStop(0, '#f7f1e5');
  grad.addColorStop(1, '#e6dcc8');
  c.fillStyle = grad;
  c.beginPath();
  c.arc(cx, cy, 124, 0, Math.PI * 2);
  c.fill();

  // Hour & minute ticks
  for (let i = 0; i < 60; i++) {
    const ang = (i / 60) * Math.PI * 2 - Math.PI * 0.5;
    const isHour = i % 5 === 0;
    const rOuter = 108;
    const rInner = isHour ? 92 : 101;
    c.strokeStyle = isHour ? '#4a3019' : '#8a7a68';
    c.lineWidth = isHour ? 3.5 : 1.5;
    c.beginPath();
    c.moveTo(cx + Math.cos(ang) * rInner, cy + Math.sin(ang) * rInner);
    c.lineTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
    c.stroke();
  }

  // Minimal serif numerals at 12, 3, 6, 9
  c.fillStyle = '#4a3019';
  c.font = '600 22px Georgia, serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('12', cx, cy - 72);
  c.fillText('3', cx + 74, cy + 1);
  c.fillText('6', cx, cy + 75);
  c.fillText('9', cx - 74, cy + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a quiet Japanese botanical woodblock print texture for the small framed art.
 */
function createBotanicalPrintTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const c = canvas.getContext('2d');

  // Warm cream paper mat
  c.fillStyle = '#f2ebdc';
  c.fillRect(0, 0, 256, 320);

  // Inner print window
  c.fillStyle = '#e6decb';
  c.fillRect(32, 36, 192, 248);

  // Soft ochre moon circle
  c.fillStyle = '#d9a45b';
  c.beginPath();
  c.arc(148, 120, 44, 0, Math.PI * 2);
  c.fill();

  // Olive botanical branch
  c.strokeStyle = '#474f38';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(64, 266);
  c.quadraticCurveTo(106, 185, 162, 92);
  c.stroke();

  c.fillStyle = '#65704a';
  const leaves = [
    [94, 212, -0.7],
    [118, 200, 0.5],
    [112, 168, -0.6],
    [138, 158, 0.45],
    [132, 128, -0.55],
    [156, 118, 0.4],
  ];
  for (const [lx, ly, rot] of leaves) {
    c.beginPath();
    c.ellipse(lx, ly, 22, 9, rot, 0, Math.PI * 2);
    c.fill();
  }

  // Tiny red hanko seal stamp
  c.fillStyle = '#a84232';
  c.fillRect(184, 236, 14, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the cork photo wall, hanging canvas tote bag on wooden peg rail,
 * vintage round wooden wall clock, small framed print, and nightstand ceramic mug.
 */
export function buildDecor(ctx, corkCfg, decorCfg) {
  const group = new THREE.Group();
  group.name = 'soft_decor';

  // ===========================================================================
  // 1. CORK PHOTO WALL (East wall above bed head: z 0.35->1.25, y 1.05->1.75)
  // ===========================================================================
  const cb = corkCfg;
  const cbMidZ = (cb.minZ + cb.maxZ) * 0.5;
  const cbMidY = (cb.minY + cb.maxY) * 0.5;
  const frameBar = 0.024;
  const frameD = cb.depth;

  // Cork backing panel (recessed slightly inside frame)
  const corkGeo = new THREE.BoxGeometry(0.012, cb.height - frameBar * 1.6, cb.width - frameBar * 1.6);
  ctx.uv(corkGeo, { grain: 'z', scale: 1.2 });
  corkGeo.translate(cb.wallX - 0.009, cbMidY, cbMidZ);
  const corkMesh = new THREE.Mesh(corkGeo, ctx.mat('cork'));
  corkMesh.name = 'corkboard_panel';
  group.add(corkMesh);

  // Teak brown wooden perimeter frame (4 RoundedBox bars merged into 1 draw call)
  const cbFrameParts = [];
  const addBar = (h, w, y, z, grain) => {
    const g = new RoundedBoxGeometry(frameD, h, w, 2, 0.003);
    ctx.uv(g, { grain, scale: 1 });
    g.translate(cb.wallX - frameD * 0.5, y, z);
    cbFrameParts.push(g);
  };
  addBar(frameBar, cb.width, cb.maxY - frameBar * 0.5, cbMidZ, 'z'); // top
  addBar(frameBar, cb.width, cb.minY + frameBar * 0.5, cbMidZ, 'z'); // bottom
  addBar(cb.height - frameBar * 2, frameBar, cbMidY, cb.minZ + frameBar * 0.5, 'y'); // north
  addBar(cb.height - frameBar * 2, frameBar, cbMidY, cb.maxZ - frameBar * 0.5, 'y'); // south

  const cbFrameGeo = safeMerge(cbFrameParts);
  for (const g of cbFrameParts) g.dispose();
  const cbFrameMesh = new THREE.Mesh(cbFrameGeo, ctx.mat('wood_teak_brown'));
  cbFrameMesh.name = 'corkboard_frame';
  group.add(cbFrameMesh);

  // 18 Pinned Postcards & Polaroids (merged into 1 mesh with procedural 4x4 atlas)
  const cardSpecs = [
    // { zOff, yOff, w, h, rot, cell, layer }
    { z: -0.34, y: 0.21, w: 0.135, h: 0.165, r: 0.05, cell: 0, l: 0 },
    { z: -0.19, y: 0.22, w: 0.145, h: 0.115, r: -0.06, cell: 1, l: 1 },
    { z: -0.02, y: 0.20, w: 0.125, h: 0.160, r: 0.03, cell: 2, l: 0 },
    { z: 0.14, y: 0.22, w: 0.145, h: 0.110, r: -0.04, cell: 3, l: 1 },
    { z: 0.31, y: 0.20, w: 0.130, h: 0.165, r: 0.07, cell: 4, l: 0 },

    { z: -0.33, y: 0.02, w: 0.150, h: 0.110, r: -0.05, cell: 5, l: 1 },
    { z: -0.16, y: 0.03, w: 0.120, h: 0.155, r: 0.06, cell: 6, l: 2 },
    { z: 0.01, y: 0.01, w: 0.145, h: 0.120, r: -0.03, cell: 7, l: 1 },
    { z: 0.18, y: 0.03, w: 0.125, h: 0.155, r: 0.05, cell: 8, l: 2 },
    { z: 0.34, y: 0.01, w: 0.130, h: 0.120, r: -0.07, cell: 9, l: 1 },

    { z: -0.35, y: -0.17, w: 0.125, h: 0.155, r: 0.04, cell: 10, l: 0 },
    { z: -0.20, y: -0.18, w: 0.150, h: 0.115, r: -0.05, cell: 11, l: 1 },
    { z: -0.03, y: -0.16, w: 0.130, h: 0.155, r: 0.06, cell: 12, l: 0 },
    { z: 0.13, y: -0.19, w: 0.145, h: 0.115, r: -0.04, cell: 13, l: 2 },
    { z: 0.30, y: -0.17, w: 0.135, h: 0.150, r: 0.05, cell: 14, l: 1 },

    // Casual overlapping Polaroid snapshots
    { z: -0.09, y: 0.12, w: 0.095, h: 0.115, r: -0.11, cell: 15, l: 3 },
    { z: 0.24, y: -0.08, w: 0.095, h: 0.115, r: 0.10, cell: 6, l: 3 },
    { z: -0.27, y: -0.08, w: 0.100, h: 0.080, r: 0.08, cell: 1, l: 3 },
  ];

  const cardParts = [];
  const pinPositions = [];
  for (const card of cardSpecs) {
    // Facing -X (into room from East wall)
    const g = new THREE.PlaneGeometry(card.w, card.h);
    // Map UV into the 4x4 cell in the procedural atlas
    const col = card.cell % 4;
    const row = 3 - Math.floor(card.cell / 4); // flip Y for canvas UV
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (col + uv.getX(i)) * 0.25, (row + uv.getY(i)) * 0.25);
    }
    g.rotateY(-Math.PI * 0.5);
    g.rotateX(card.r);
    const xPos = cb.wallX - 0.0162 - card.l * 0.0012;
    g.translate(xPos, cbMidY + card.y, cbMidZ + card.z);
    cardParts.push(g);

    pinPositions.push([xPos - 0.003, cbMidY + card.y + card.h * 0.41, cbMidZ + card.z]);
  }

  const cardsGeo = safeMerge(cardParts);
  for (const g of cardParts) g.dispose();

  const postcardMat = ctx.mat('washi_paper').clone();
  postcardMat.map = createPostcardAtlasTexture();
  postcardMat.color = new THREE.Color(0xffffff);
  postcardMat.roughness = 0.72;
  const cardsMesh = new THREE.Mesh(cardsGeo, postcardMat);
  cardsMesh.name = 'corkboard_postcards';
  group.add(cardsMesh);

  // Push-pins (1 InstancedMesh)
  const pinGeo = new THREE.CylinderGeometry(0.0045, 0.0035, 0.007, 8);
  pinGeo.rotateZ(Math.PI * 0.5);
  const pinsMesh = new THREE.InstancedMesh(pinGeo, ctx.mat('wood_honey'), pinPositions.length);
  pinsMesh.name = 'corkboard_pins';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < pinPositions.length; i++) {
    dummy.position.set(pinPositions[i][0], pinPositions[i][1], pinPositions[i][2]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pinsMesh.setMatrixAt(i, dummy.matrix);
  }
  pinsMesh.instanceMatrix.needsUpdate = true;
  group.add(pinsMesh);

  // ===========================================================================
  // 2. EAST WALL PEG RAIL + HANGING CANVAS TOTE BAG (挂墙帆布袋)
  // ===========================================================================
  const pr = decorCfg.pegRail;
  const pegParts = [];
  const railGeo = new RoundedBoxGeometry(0.018, 0.048, pr.length, 2, 0.004);
  ctx.uv(railGeo, { grain: 'z', scale: 1 });
  railGeo.translate(pr.wallX - 0.009, pr.y, pr.centerZ);
  pegParts.push(railGeo);

  for (const dz of [-0.11, 0, 0.11]) {
    const peg = new THREE.CylinderGeometry(0.0085, 0.010, 0.044, 12);
    peg.rotateZ(Math.PI * 0.5);
    peg.translate(pr.wallX - 0.036, pr.y, pr.centerZ + dz);
    pegParts.push(peg);
  }
  const pegRailGeo = safeMerge(pegParts);
  for (const g of pegParts) g.dispose();
  const pegRailMesh = new THREE.Mesh(pegRailGeo, ctx.mat('wood_teak_brown'));
  pegRailMesh.name = 'decor_peg_rail';
  group.add(pegRailMesh);

  // Sculpted Hanging Canvas Tote Bag draped softly from south peg (z = 1.93)
  const tb = decorCfg.toteBag;
  const toteParts = [];
  const bagW = 0.29; // along Z
  const bagH = 0.34; // along Y
  const bagD = 0.055; // along X (soft slumped depth)
  const bagTopY = tb.pegY - 0.155;
  const bagCenterY = bagTopY - bagH * 0.5;
  const bagX = tb.wallX - 0.042;

  const bagBody = new RoundedBoxGeometry(bagD, bagH, bagW, 8, 0.014);
  const bPos = bagBody.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    let x = bPos.getX(i);
    let y = bPos.getY(i);
    let z = bPos.getZ(i);
    const ny = y / (bagH * 0.5); // -1 bottom .. +1 top
    const nz = z / (bagW * 0.5);

    // Taper top slightly inward where handles pull up, swell softly toward heavy bottom
    const pinchTop = 1 - Math.max(0, ny) * 0.16;
    const swellBot = 1 + Math.max(0, -ny) * 0.22 * (1 - nz * nz * 0.5);
    z *= pinchTop;
    x *= swellBot;

    // Natural canvas hanging folds & slight gravity slouch
    const hangFold = Math.sin(nz * 5.2 + ny * 1.4) * 0.008 + fbm2(z * 12, y * 10, 2) * 0.006;
    x += hangFold * (0.4 + 0.6 * (1 - Math.abs(ny) * 0.5));
    // Slight inward scoop at bag mouth
    if (ny > 0.7) y -= (1 - nz * nz) * 0.016 * ((ny - 0.7) / 0.3);

    bPos.setXYZ(i, x, y, z);
  }
  bagBody.computeVertexNormals();
  ctx.uv(bagBody, { grain: 'y', scale: 1.5 });
  bagBody.translate(bagX, bagCenterY, tb.z);
  toteParts.push(bagBody);

  // Stitched front outer pocket
  const pocket = new RoundedBoxGeometry(0.009, 0.13, 0.135, 3, 0.003);
  ctx.uv(pocket, { grain: 'y', scale: 1.5 });
  pocket.translate(bagX - bagD * 0.52, bagCenterY - 0.01, tb.z);
  toteParts.push(pocket);

  // Looped canvas shoulder straps hanging over the wooden peg
  for (const sgn of [-1, 1]) {
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bagX + sgn * 0.014, bagTopY - 0.01, tb.z - 0.068),
      new THREE.Vector3(bagX + sgn * 0.008, tb.pegY - 0.04, tb.z - 0.025),
      new THREE.Vector3(tb.wallX - 0.036, tb.pegY + 0.011, tb.z),
      new THREE.Vector3(bagX + sgn * 0.008, tb.pegY - 0.04, tb.z + 0.025),
      new THREE.Vector3(bagX + sgn * 0.014, bagTopY - 0.01, tb.z + 0.068),
    ]);
    const strap = new THREE.TubeGeometry(strapCurve, 18, 0.006, 6, false);
    toteParts.push(strap);
  }

  const toteGeo = safeMerge(toteParts);
  for (const g of toteParts) g.dispose();
  const toteMesh = new THREE.Mesh(toteGeo, ctx.mat('fabric_linen_oat'));
  toteMesh.name = 'decor_tote_bag';
  group.add(toteMesh);

  // ===========================================================================
  // 3. VINTAGE ROUND WOODEN WALL CLOCK (North wall right of bay window)
  // ===========================================================================
  const clk = decorCfg.wallClock;
  const clkR = clk.radius;
  const clkZ = clk.wallZ + 0.02;

  // Turned teak wood bezel ring
  const bezelPts = [
    new THREE.Vector2(clkR - 0.014, -0.020),
    new THREE.Vector2(clkR, -0.020),
    new THREE.Vector2(clkR, 0.018),
    new THREE.Vector2(clkR - 0.008, 0.022),
    new THREE.Vector2(clkR - 0.015, 0.016),
    new THREE.Vector2(clkR - 0.015, -0.010),
  ];
  const bezelGeo = new THREE.LatheGeometry(bezelPts, 32);
  bezelGeo.rotateX(Math.PI * 0.5);
  bezelGeo.translate(clk.x, clk.y, clkZ);
  const bezelMesh = new THREE.Mesh(bezelGeo, ctx.mat('wood_teak_brown'));
  bezelMesh.name = 'decor_clock_bezel';
  group.add(bezelMesh);

  // Clock dial face
  const dialGeo = new THREE.CircleGeometry(clkR - 0.013, 32);
  dialGeo.translate(clk.x, clk.y, clkZ + 0.006);
  const dialMat = ctx.mat('washi_paper').clone();
  dialMat.map = createClockDialTexture();
  dialMat.color = new THREE.Color(0xffffff);
  const dialMesh = new THREE.Mesh(dialGeo, dialMat);
  dialMesh.name = 'decor_clock_dial';
  group.add(dialMesh);

  // Hour & minute hands (classic 10:10 Japanese aesthetic)
  const handParts = [];
  const hourHand = new THREE.BoxGeometry(0.0055, clkR * 0.48, 0.002);
  hourHand.translate(0, clkR * 0.2, 0);
  hourHand.rotateZ(THREE.MathUtils.degToRad(55)); // ~10 o'clock
  hourHand.translate(clk.x, clk.y, clkZ + 0.011);
  handParts.push(hourHand);

  const minHand = new THREE.BoxGeometry(0.0038, clkR * 0.72, 0.002);
  minHand.translate(0, clkR * 0.30, 0);
  minHand.rotateZ(THREE.MathUtils.degToRad(-60)); // ~10 min
  minHand.translate(clk.x, clk.y, clkZ + 0.013);
  handParts.push(minHand);

  const centerPin = new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 10);
  centerPin.rotateX(Math.PI * 0.5);
  centerPin.translate(clk.x, clk.y, clkZ + 0.013);
  handParts.push(centerPin);

  const handsGeo = safeMerge(handParts);
  for (const g of handParts) g.dispose();
  const handsMesh = new THREE.Mesh(handsGeo, ctx.mat('metal_black'));
  handsMesh.name = 'decor_clock_hands';
  group.add(handsMesh);

  // Thin clear glass cover
  const glassGeo = new THREE.CircleGeometry(clkR - 0.012, 32);
  glassGeo.translate(clk.x, clk.y, clkZ + 0.017);
  const glassMesh = new THREE.Mesh(glassGeo, ctx.mat('glass_clear'));
  glassMesh.name = 'decor_clock_glass';
  glassMesh.userData.noCastShadow = true;
  glassMesh.castShadow = false;
  group.add(glassMesh);

  // ===========================================================================
  // 4. SMALL FRAMED BOTANICAL PRINT (North wall below clock)
  // ===========================================================================
  const fr = decorCfg.smallFrame;
  const fBar = 0.015;
  const fD = 0.018;
  const fParts = [];
  const addFBar = (w, h, x, y, grain) => {
    const g = new RoundedBoxGeometry(w, h, fD, 2, 0.002);
    ctx.uv(g, { grain, scale: 1 });
    g.translate(x, y, fr.wallZ + fD * 0.5);
    fParts.push(g);
  };
  addFBar(fr.width, fBar, fr.x, fr.y + fr.height * 0.5 - fBar * 0.5, 'x');
  addFBar(fr.width, fBar, fr.x, fr.y - fr.height * 0.5 + fBar * 0.5, 'x');
  addFBar(fBar, fr.height - fBar * 2, fr.x - fr.width * 0.5 + fBar * 0.5, fr.y, 'y');
  addFBar(fBar, fr.height - fBar * 2, fr.x + fr.width * 0.5 - fBar * 0.5, fr.y, 'y');

  const sfGeo = safeMerge(fParts);
  for (const g of fParts) g.dispose();
  const sfMesh = new THREE.Mesh(sfGeo, ctx.mat('wood_teak_brown'));
  sfMesh.name = 'decor_small_frame';
  group.add(sfMesh);

  const printGeo = new THREE.PlaneGeometry(fr.width - fBar * 1.8, fr.height - fBar * 1.8);
  printGeo.translate(fr.x, fr.y, fr.wallZ + fD * 0.55);
  const printMat = ctx.mat('washi_paper').clone();
  printMat.map = createBotanicalPrintTexture();
  printMat.color = new THREE.Color(0xffffff);
  const printMesh = new THREE.Mesh(printGeo, printMat);
  printMesh.name = 'decor_small_print';
  group.add(printMesh);

  // ===========================================================================
  // 5. NIGHTSTAND CERAMIC MUG & COZY PAPERBACK BOOK
  // ===========================================================================
  const mug = decorCfg.nightstandMug;
  // Small paperback resting flat on nightstand
  const nsBookGeo = new RoundedBoxGeometry(0.145, 0.018, 0.195, 2, 0.002);
  const nsBookNonIdx = nsBookGeo.index ? nsBookGeo.toNonIndexed() : nsBookGeo.clone();
  nsBookGeo.dispose();
  const bc = new Float32Array(nsBookNonIdx.attributes.position.count * 3);
  const bookCol = new THREE.Color(0x52614b);
  for (let i = 0; i < nsBookNonIdx.attributes.position.count; i++) {
    bc[i * 3] = bookCol.r;
    bc[i * 3 + 1] = bookCol.g;
    bc[i * 3 + 2] = bookCol.b;
  }
  nsBookNonIdx.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  nsBookNonIdx.rotateY(0.24);
  nsBookNonIdx.translate(mug.x, mug.y + 0.009, mug.z);
  const nsBookMesh = new THREE.Mesh(nsBookNonIdx, ctx.mat('book_cover'));
  nsBookMesh.name = 'decor_nightstand_book';
  group.add(nsBookMesh);

  // Handmade ceramic mug resting atop the book
  const mugParts = [];
  const mugPts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.033, 0.0),
    new THREE.Vector2(0.038, 0.022),
    new THREE.Vector2(0.037, 0.082),
    new THREE.Vector2(0.033, 0.085),
    new THREE.Vector2(0.031, 0.010),
  ];
  const mugBody = new THREE.LatheGeometry(mugPts, 20);
  mugParts.push(mugBody);

  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.036, 0.068, 0),
    new THREE.Vector3(0.058, 0.062, 0),
    new THREE.Vector3(0.056, 0.026, 0),
    new THREE.Vector3(0.036, 0.022, 0),
  ]);
  mugParts.push(new THREE.TubeGeometry(handleCurve, 12, 0.0045, 6, false));

  const mugGeo = safeMerge(mugParts);
  for (const g of mugParts) g.dispose();
  mugGeo.rotateY(-0.65);
  mugGeo.translate(mug.x + 0.01, mug.y + 0.018, mug.z - 0.01);
  const mugMesh = new THREE.Mesh(mugGeo, ctx.mat('ceramic_white'));
  mugMesh.name = 'decor_nightstand_mug';
  group.add(mugMesh);

  return group;
}
