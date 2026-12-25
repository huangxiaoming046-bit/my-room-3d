import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createLeafGeometry, createPillowGeometry, fbm2, safeMerge } from './cloth.js';

/**
 * Builds bay window soft furnishings:
 * - Soft oatmeal linen seat cushion with organic linen ripples
 * - Cozy striped accent cushion against east alcove wall
 * - Small stack of vintage books
 * - Artisanal ceramic vase on teak coaster with slender dried botanical branches
 * (Note: Bay window pothos is built in plants.js on the exposed west teak sill.)
 */
export function buildBayWindowSoft(ctx, cfg) {
  const group = new THREE.Group();
  group.name = 'soft_bay_window';

  // --- 1. Oatmeal Linen Bay Window Cushion ---
  const c = cfg.cushion;
  const cw = c.maxX - c.minX;
  const cd = c.maxZ - c.minZ;
  const ch = c.thickness;
  const cx = (c.minX + c.maxX) * 0.5;
  const cz = (c.minZ + c.maxZ) * 0.5;
  const cy = cfg.sillY + ch * 0.5;

  const cushionGeo = new RoundedBoxGeometry(cw, ch, cd, 8, 0.018);
  const pos = cushionGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const nx = x / (cw * 0.5);
    const nz = z / (cd * 0.5);
    const ny = y / (ch * 0.5);

    if (ny > 0.2) {
      // Softly crowned linen cushion with subtle tufted wave & organic creases
      const crown = (1 - nx * nx * 0.72) * (1 - nz * nz * 0.72);
      const linenWave = fbm2(x * 4.5 + 1.1, z * 4.5 - 0.9, 3) * 0.0045;
      // Two gentle subtle upholstery tuft dimples
      const d1 = Math.hypot((x + 0.24) * 4.2, z * 4.2);
      const d2 = Math.hypot((x - 0.24) * 4.2, z * 4.2);
      const tuft = -0.006 * (Math.exp(-d1 * d1) + Math.exp(-d2 * d2));
      y += crown * 0.009 + linenWave + tuft;
    }
    pos.setXYZ(i, x, y, z);
  }
  cushionGeo.computeVertexNormals();
  ctx.uv(cushionGeo, { grain: 'x', scale: 1.15 });
  cushionGeo.translate(cx, cy, cz);

  const cushionMesh = new THREE.Mesh(cushionGeo, ctx.mat('fabric_linen_oat'));
  cushionMesh.name = 'bay_window_cushion';
  group.add(cushionMesh);

  // --- 2. Cozy Leaning Accent Cushion on East Alcove Wall ---
  const acGeo = createPillowGeometry(0.32, 0.32, 0.125, {
    segX: 18,
    segZ: 18,
    indent: 0.008,
    wrinkle: 0.006,
    seed: 12.4,
    bottomRatio: 0.45,
    uvScale: 1.3,
  });
  const acMesh = new THREE.Mesh(acGeo, ctx.mat('fabric_stripe_cream'));
  acMesh.name = 'bay_window_accent_cushion';
  acMesh.rotation.order = 'YXZ';
  acMesh.rotation.y = -0.45;
  acMesh.rotation.z = 1.18; // leans gently against east alcove wall
  acMesh.position.set(cfg.accentCushion.x, cfg.accentCushion.y + 0.14, cfg.accentCushion.z);
  group.add(acMesh);

  // --- 3. Vintage Books Stack on Bay Window Cushion ---
  const bookSpecs = [
    { w: 0.215, h: 0.024, d: 0.148, rotY: 0.18, dx: 0.0, dz: 0.0, color: 0x6f7b5b },
    { w: 0.195, h: 0.020, d: 0.136, rotY: -0.14, dx: -0.008, dz: 0.006, color: 0xc28a49 },
    { w: 0.175, h: 0.016, d: 0.122, rotY: 0.26, dx: 0.005, dz: -0.004, color: 0x33415c },
  ];

  const coverParts = [];
  const pageParts = [];
  let stackY = cfg.books.y;
  const tmpColor = new THREE.Color();

  for (const b of bookSpecs) {
    const yMid = stackY + b.h * 0.5;
    const mat4 = new THREE.Matrix4().compose(
      new THREE.Vector3(cfg.books.x + b.dx, yMid, cfg.books.z + b.dz),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.rotY),
      new THREE.Vector3(1, 1, 1)
    );

    // Book cover (outer jacket slightly larger than pages)
    const cover = new RoundedBoxGeometry(b.w, b.h, b.d, 2, 0.0025);
    const nonIdx = cover.index ? cover.toNonIndexed() : cover.clone();
    cover.dispose();
    const vCount = nonIdx.attributes.position.count;
    const colArr = new Float32Array(vCount * 3);
    tmpColor.setHex(b.color);
    for (let k = 0; k < vCount; k++) {
      colArr[k * 3] = tmpColor.r;
      colArr[k * 3 + 1] = tmpColor.g;
      colArr[k * 3 + 2] = tmpColor.b;
    }
    nonIdx.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    nonIdx.applyMatrix4(mat4);
    coverParts.push(nonIdx);

    // Recessed cream paper pages visible on three edges
    const pages = new THREE.BoxGeometry(b.w - 0.006, b.h - 0.006, b.d - 0.006);
    pages.translate(0.002, 0, 0.002);
    pages.applyMatrix4(mat4);
    pageParts.push(pages);

    stackY += b.h;
  }

  const coversGeo = safeMerge(coverParts, true);
  for (const g of coverParts) g.dispose();
  const coversMesh = new THREE.Mesh(coversGeo, ctx.mat('book_cover'));
  coversMesh.name = 'bay_window_book_covers';
  group.add(coversMesh);

  const pagesGeo = safeMerge(pageParts);
  for (const g of pageParts) g.dispose();
  const pagesMesh = new THREE.Mesh(pagesGeo, ctx.mat('washi_paper'));
  pagesMesh.name = 'bay_window_book_pages';
  group.add(pagesMesh);

  // --- 4. Artisanal Ceramic Vase + Wooden Coaster + Dried Botanical Twigs ---
  const vx = cfg.vase.x;
  const vy = cfg.vase.y;
  const vz = cfg.vase.z;

  // Thin round wooden coaster
  const coasterGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.007, 20);
  ctx.uv(coasterGeo, { grain: 'x', scale: 1 });
  coasterGeo.translate(vx, vy + 0.0035, vz);
  const coasterMesh = new THREE.Mesh(coasterGeo, ctx.mat('wood_golden_teak'));
  coasterMesh.name = 'bay_window_coaster';
  group.add(coasterMesh);

  // Sculpted wabi-sabi LatheGeometry ceramic vase (h = 0.21m)
  const vasePts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.044, 0.0),
    new THREE.Vector2(0.056, 0.032),
    new THREE.Vector2(0.062, 0.078),
    new THREE.Vector2(0.053, 0.125),
    new THREE.Vector2(0.028, 0.165),
    new THREE.Vector2(0.024, 0.194),
    new THREE.Vector2(0.030, 0.210),
    new THREE.Vector2(0.024, 0.212),
    new THREE.Vector2(0.020, 0.185),
  ];
  const vaseGeo = new THREE.LatheGeometry(vasePts, 28);
  vaseGeo.translate(vx, vy + 0.007, vz);
  const vaseMesh = new THREE.Mesh(vaseGeo, ctx.mat('ceramic_white'));
  vaseMesh.name = 'bay_window_vase';
  group.add(vaseMesh);

  // Dried botanical twigs rising gracefully from the vase neck
  const twigSpecs = [
    [
      [0, 0.17, 0],
      [0.012, 0.27, 0.006],
      [0.045, 0.36, 0.022],
      [0.072, 0.43, 0.032],
    ],
    [
      [0, 0.17, 0],
      [-0.015, 0.26, -0.010],
      [-0.048, 0.34, -0.028],
      [-0.068, 0.40, -0.045],
    ],
    [
      [0, 0.17, 0],
      [0.004, 0.28, -0.014],
      [0.022, 0.37, -0.032],
      [0.035, 0.45, -0.042],
    ],
  ];

  const twigParts = [];
  const sprigLeafParts = [];
  const baseSprigLeaf = createLeafGeometry('pinnate');
  baseSprigLeaf.scale(0.42, 0.42, 0.42);

  for (let ti = 0; ti < twigSpecs.length; ti++) {
    const pts = twigSpecs[ti].map(([dx, dy, dz]) => new THREE.Vector3(vx + dx, vy + 0.007 + dy, vz + dz));
    const curve = new THREE.CatmullRomCurve3(pts);
    twigParts.push(new THREE.TubeGeometry(curve, 12, 0.0022, 5, false));

    // Attach sparse eucalyptus/dried leaves along the upper half of each twig
    for (let li = 0; li < 4; li++) {
      const t = 0.48 + li * 0.15;
      const p = curve.getPoint(t);
      const lg = baseSprigLeaf.clone();
      const ang = ti * 2.1 + li * 2.5;
      const m = new THREE.Matrix4().compose(
        p,
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, ang, (li % 2 ? 1 : -1) * 0.4)),
        new THREE.Vector3(1, 1, 1)
      );
      lg.applyMatrix4(m);
      sprigLeafParts.push(lg);
    }
  }
  baseSprigLeaf.dispose();

  const twigsGeo = safeMerge(twigParts);
  for (const g of twigParts) g.dispose();
  const twigsMesh = new THREE.Mesh(twigsGeo, ctx.mat('wood_teak_brown'));
  twigsMesh.name = 'bay_window_vase_twigs';
  group.add(twigsMesh);

  const sprigsGeo = safeMerge(sprigLeafParts);
  for (const g of sprigLeafParts) g.dispose();
  const sprigsMesh = new THREE.Mesh(sprigsGeo, ctx.mat('plant_leaf'));
  sprigsMesh.name = 'bay_window_vase_leaves';
  group.add(sprigsMesh);

  return group;
}
