import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createLeafGeometry, fbm2, safeMerge } from './cloth.js';

/**
 * Generates a faded vintage Japanese tea-chest paper label reading「茶」
 * (canvas-generated, warm aged washi tone with muted ink & vermilion stamp).
 */
function createTeaLabelTexture() {
  const w = 192;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');

  // Aged yellowed rice paper background
  c.fillStyle = '#e7dac0';
  c.fillRect(0, 0, w, h);

  // Subtle paper aging vignette
  const grad = c.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, 145);
  grad.addColorStop(0, 'rgba(245, 236, 218, 0.45)');
  grad.addColorStop(1, 'rgba(155, 125, 86, 0.28)');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);

  // Traditional double border frame
  c.strokeStyle = 'rgba(72, 48, 28, 0.55)';
  c.lineWidth = 4;
  c.strokeRect(14, 14, w - 28, h - 28);
  c.lineWidth = 1.5;
  c.strokeRect(21, 21, w - 42, h - 42);

  // Main kanji「茶」in faded sumi ink
  c.fillStyle = 'rgba(54, 38, 26, 0.78)';
  c.font = '700 108px "Songti SC", "SimSun", "Yu Mincho", Georgia, serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('茶', w * 0.5, h * 0.48);

  // Small faded subtitle strokes
  c.fillStyle = 'rgba(72, 48, 28, 0.48)';
  c.font = '500 18px "Songti SC", "SimSun", serif';
  c.fillText('宇治・特選', w * 0.5, h * 0.80);

  // Muted brick-red hanko seal
  c.fillStyle = 'rgba(158, 59, 46, 0.62)';
  c.fillRect(w - 50, h - 56, 18, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper to create a matrix rotating around a box center by rotY.
 */
function centerRotMatrix(cx, cy, cz, rotY) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(cx, cy, cz),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
    new THREE.Vector3(1, 1, 1)
  );
}

/**
 * Builds the East Wall Wardrobe Top Zakka Stacking (V2 §3.3-C):
 * North-to-south triangular skyline (y=1.80 base, peak y=2.30, all east faces x <= 2.70):
 *  - E: Amber ceramic pot + trailing plant (7 cascading vines, lowest leaf y >= 1.42)
 *  - C: Lidded woven rattan storage box (rotY -3 deg)
 *  - D: Kraft paper box with crossed hemp twine (rotY -6 deg)
 *  - A: Vintage cognac leather suitcase with 8 brass corners, 2 dark straps & west handle
 *  - B: Aged cedar Japanese tea chest with brass corner brackets & faded「茶」label (rotY +4 deg)
 *  - B2: Soft knotted indigo furoshiki cloth bundle (rotY +10 deg)
 */
export function buildWardrobeTop(ctx, cfg) {
  const group = new THREE.Group();
  group.name = 'soft_wardrobe_top';

  const brassParts = [];
  const darkLeatherParts = [];
  const linenParts = [];

  // ===========================================================================
  // E. TRAILING PLANT (北端, pot center 2.50, 1.80, 3.19, r=0.075, h=0.13)
  // ===========================================================================
  {
    const tp = cfg.trailingPlant;
    const px = tp.x;
    const py = cfg.baseY;
    const pz = tp.z;

    // Amber ceramic glazed pot (LatheGeometry, y: 1.80 -> 1.93)
    const potPts = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(tp.potRadius * 0.78, 0.0),
      new THREE.Vector2(tp.potRadius * 0.96, tp.potHeight * 0.55),
      new THREE.Vector2(tp.potRadius, tp.potHeight * 0.88),
      new THREE.Vector2(tp.potRadius * 1.03, tp.potHeight),
      new THREE.Vector2(tp.potRadius * 0.86, tp.potHeight),
      new THREE.Vector2(tp.potRadius * 0.82, tp.potHeight - 0.024),
    ];
    const potGeo = new THREE.LatheGeometry(potPts, 24);
    potGeo.translate(px, py, pz);
    const potMesh = new THREE.Mesh(potGeo, ctx.mat('ceramic_amber'));
    potMesh.name = 'wtop_plant_pot';
    group.add(potMesh);

    // Mounded potting soil
    const soilGeo = new THREE.SphereGeometry(tp.potRadius * 0.84, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.45);
    soilGeo.scale(1, 0.18, 1);
    soilGeo.translate(px, py + tp.potHeight - 0.02, pz);
    const soilMesh = new THREE.Mesh(soilGeo, ctx.mat('soil'));
    soilMesh.name = 'wtop_plant_soil';
    group.add(soilMesh);

    // 7 organic vines: 2 leafy crown arches (up to y ~ 2.05) + 5 cascading vines over
    // the north side (z < 3.04) and front-north corner (x ~ 2.15..2.45), lowest y >= 1.42
    // so they NEVER block the north fusuma hikite at (z=3.13, y=1.10)!
    const vineSpecs = [
      // 1. Cascading down front-north corner (west face x=2.16, z=3.08, stops at y=1.46)
      [
        [2.48, 1.92, 3.17],
        [2.32, 1.94, 3.10],
        [2.16, 1.83, 3.06],
        [2.14, 1.66, 3.06],
        [2.15, 1.48, 3.07],
      ],
      // 2. Cascading down front-west edge slightly further south (z=3.17, stops at y=1.52)
      [
        [2.46, 1.92, 3.21],
        [2.30, 1.92, 3.20],
        [2.15, 1.81, 3.18],
        [2.13, 1.66, 3.19],
        [2.14, 1.54, 3.20],
      ],
      // 3. Cascading over north side of wardrobe (z=3.03, stops at y=1.46, clear of door at 85 deg)
      [
        [2.49, 1.92, 3.15],
        [2.44, 1.93, 3.07],
        [2.40, 1.81, 3.03],
        [2.38, 1.63, 3.03],
        [2.39, 1.46, 3.03],
      ],
      // 4. Shorter north-side drape (z=3.03, stops at y=1.58)
      [
        [2.53, 1.92, 3.16],
        [2.55, 1.93, 3.08],
        [2.56, 1.80, 3.03],
        [2.56, 1.60, 3.03],
      ],
      // 5. Diagonal drape over front-north corner (stops at y=1.50)
      [
        [2.46, 1.92, 3.16],
        [2.29, 1.91, 3.06],
        [2.21, 1.78, 3.02],
        [2.19, 1.62, 3.02],
        [2.20, 1.50, 3.03],
      ],
      // 6. Lush leafy crown arch reaching y=2.03 (staying x <= 2.66 clear of nageshi)
      [
        [2.50, 1.92, 3.19],
        [2.56, 2.00, 3.22],
        [2.63, 2.02, 3.24],
      ],
      // 7. Lush crown arch toward west-south reaching y=2.04
      [
        [2.49, 1.92, 3.20],
        [2.43, 2.02, 3.25],
        [2.36, 2.00, 3.29],
      ],
    ];

    const stemParts = [];
    const leafTransforms = [];
    const dummy = new THREE.Object3D();
    const upVec = new THREE.Vector3(0, 1, 0);
    const tangent = new THREE.Vector3();
    const sideVec = new THREE.Vector3();

    vineSpecs.forEach((ptsArr, vi) => {
      const pts = ptsArr.map(([x, y, z]) => new THREE.Vector3(x, y, z));
      const curve = new THREE.CatmullRomCurve3(pts);
      stemParts.push(new THREE.TubeGeometry(curve, 12, 0.0022, 5, false));

      const leafCount = vi < 5 ? 9 : 6;
      for (let k = 0; k < leafCount; k++) {
        const t = 0.14 + (k / Math.max(1, leafCount - 1)) * 0.84;
        const pt = curve.getPoint(t);
        if (pt.y < tp.minLeafY) continue;
        curve.getTangent(t, tangent).normalize();
        sideVec.crossVectors(upVec, tangent);
        if (sideVec.lengthSq() < 1e-5) sideVec.set(1, 0, 0);
        else sideVec.normalize();

        const sgn = k % 2 === 0 ? 1 : -1;
        const dir = sideVec
          .clone()
          .multiplyScalar(sgn * 0.62)
          .addScaledVector(tangent, 0.56)
          .add(new THREE.Vector3(-0.22, 0.14, -0.10))
          .normalize();

        dummy.position.copy(pt);
        dummy.lookAt(pt.clone().add(dir));
        dummy.rotateZ(sgn * 0.25);
        const sc = (0.64 + 0.26 * Math.sin(t * Math.PI)) * (0.9 + 0.16 * Math.sin(vi * 2.3 + k));
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        leafTransforms.push({ matrix: dummy.matrix.clone(), seed: vi * 11 + k });
      }
    });

    const stemsGeo = safeMerge(stemParts);
    for (const g of stemParts) g.dispose();
    const stemsMesh = new THREE.Mesh(stemsGeo, ctx.mat('wood_teak_brown'));
    stemsMesh.name = 'wtop_plant_stems';
    group.add(stemsMesh);

    const leafMat = ctx.mat('plant_leaf').clone();
    leafMat.side = THREE.DoubleSide;
    const leafGeo = createLeafGeometry('heart');
    const leavesMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafTransforms.length);
    leavesMesh.name = 'wtop_plant_leaves';
    const col = new THREE.Color();
    for (let i = 0; i < leafTransforms.length; i++) {
      leavesMesh.setMatrixAt(i, leafTransforms[i].matrix);
      const v = 0.82 + 0.24 * Math.abs(Math.sin(leafTransforms[i].seed * 1.7));
      col.setRGB(0.84 * v, 1.0 * v, 0.72 * v);
      leavesMesh.setColorAt(i, col);
    }
    leavesMesh.instanceMatrix.needsUpdate = true;
    if (leavesMesh.instanceColor) leavesMesh.instanceColor.needsUpdate = true;
    group.add(leavesMesh);
  }

  // ===========================================================================
  // C. LIDDED RATTAN BOX (2.36->2.66, 1.80->2.00, 3.38->3.66, rotY -3 deg)
  // ===========================================================================
  {
    const rb = cfg.rattanBox;
    const w = rb.maxX - rb.minX;
    const h = rb.maxY - rb.minY;
    const d = rb.maxZ - rb.minZ;
    const cx = (rb.minX + rb.maxX) * 0.5;
    const cy = (rb.minY + rb.maxY) * 0.5;
    const cz = (rb.minZ + rb.maxZ) * 0.5;
    const m = centerRotMatrix(cx, cy, cz, rb.rotY);

    const parts = [];
    // Main woven body
    const body = new RoundedBoxGeometry(w - 0.008, h - 0.032, d - 0.008, 3, 0.008);
    ctx.uv(body, { grain: 'z', scale: 1 });
    body.translate(0, -0.016, 0);
    body.applyMatrix4(m);
    parts.push(body);

    // Slightly overhanging woven lid
    const lid = new RoundedBoxGeometry(w, 0.036, d, 3, 0.008);
    ctx.uv(lid, { grain: 'z', scale: 1, offset: [0.15, 0.1] });
    lid.translate(0, h * 0.5 - 0.018, 0);
    lid.applyMatrix4(m);
    parts.push(lid);

    const rattanGeo = safeMerge(parts);
    for (const g of parts) g.dispose();
    const rattanMesh = new THREE.Mesh(rattanGeo, ctx.mat('rattan_weave'));
    rattanMesh.name = 'wtop_rattan_box';
    group.add(rattanMesh);

    // Small brass front clasp on west (-x) face
    const clasp = new RoundedBoxGeometry(0.008, 0.026, 0.022, 2, 0.002);
    clasp.translate(-w * 0.5 - 0.002, h * 0.5 - 0.034, 0);
    clasp.applyMatrix4(m);
    brassParts.push(clasp);
  }

  // ===========================================================================
  // D. KRAFT PAPER BOX + CROSSED HEMP TWINE (2.40->2.62, 2.00->2.10, 3.42->3.64)
  // ===========================================================================
  {
    const kb = cfg.kraftBox;
    const w = kb.maxX - kb.minX;
    const h = kb.maxY - kb.minY;
    const d = kb.maxZ - kb.minZ;
    const cx = (kb.minX + kb.maxX) * 0.5;
    const cy = (kb.minY + kb.maxY) * 0.5;
    const cz = (kb.minZ + kb.maxZ) * 0.5;
    const m = centerRotMatrix(cx, cy, cz, kb.rotY);

    const parts = [];
    const boxBody = new RoundedBoxGeometry(w - 0.006, h - 0.024, d - 0.006, 2, 0.003);
    ctx.uv(boxBody, { grain: 'x', scale: 1 });
    boxBody.translate(0, -0.012, 0);
    boxBody.applyMatrix4(m);
    parts.push(boxBody);

    const boxLid = new RoundedBoxGeometry(w, 0.028, d, 2, 0.0035);
    ctx.uv(boxLid, { grain: 'x', scale: 1, offset: [0.2, 0.1] });
    boxLid.translate(0, h * 0.5 - 0.014, 0);
    boxLid.applyMatrix4(m);
    parts.push(boxLid);

    const kraftGeo = safeMerge(parts);
    for (const g of parts) g.dispose();
    const kraftMesh = new THREE.Mesh(kraftGeo, ctx.mat('paper_kraft'));
    kraftMesh.name = 'wtop_kraft_box';
    group.add(kraftMesh);

    // Crossed hemp twine wrapped around the kraft box + small knot on top
    const twineR = 0.0022;
    const addBand = (alongZ) => {
      const len = alongZ ? d + 0.004 : w + 0.004;
      const topStr = new THREE.CylinderGeometry(twineR, twineR, len, 6);
      if (alongZ) topStr.rotateX(Math.PI * 0.5);
      else topStr.rotateZ(Math.PI * 0.5);
      topStr.translate(0, h * 0.5 + 0.0015, 0);
      topStr.applyMatrix4(m);
      linenParts.push(topStr);

      for (const sgn of [-1, 1]) {
        const sideStr = new THREE.CylinderGeometry(twineR, twineR, h, 6);
        if (alongZ) sideStr.translate(0, 0, sgn * (d * 0.5 + 0.0015));
        else sideStr.translate(sgn * (w * 0.5 + 0.0015), 0, 0);
        sideStr.applyMatrix4(m);
        linenParts.push(sideStr);
      }
    };
    addBand(true);
    addBand(false);

    // Tiny bow knot at center top
    const knot = new THREE.SphereGeometry(0.006, 8, 6);
    knot.scale(1.3, 0.7, 1.3);
    knot.translate(0, h * 0.5 + 0.004, 0);
    knot.applyMatrix4(m);
    linenParts.push(knot);
  }

  // ===========================================================================
  // A. VINTAGE LEATHER SUITCASE (2.31->2.69, 1.80->1.98, 3.74->4.30)
  // ===========================================================================
  {
    const sc = cfg.suitcase;
    const w = sc.maxX - sc.minX; // 0.38 (X)
    const h = sc.maxY - sc.minY; // 0.18 (Y)
    const d = sc.maxZ - sc.minZ; // 0.56 (Z)
    const cx = (sc.minX + sc.maxX) * 0.5;
    const cy = (sc.minY + sc.maxY) * 0.5;
    const cz = (sc.minZ + sc.maxZ) * 0.5;

    const leatherParts = [];
    // Bottom & top clamshell halves creating an authentic recessed suitcase seam
    const lowerHalf = new RoundedBoxGeometry(w, h * 0.62, d, 4, 0.012);
    ctx.uv(lowerHalf, { grain: 'z', scale: 1 });
    lowerHalf.translate(cx, sc.minY + h * 0.31, cz);
    leatherParts.push(lowerHalf);

    const upperHalf = new RoundedBoxGeometry(w - 0.002, h * 0.38, d - 0.002, 4, 0.011);
    ctx.uv(upperHalf, { grain: 'z', scale: 1, offset: [0.3, 0.1] });
    upperHalf.translate(cx, sc.minY + h * 0.81, cz);
    leatherParts.push(upperHalf);

    // Curved leather grip handle on West (-x) face (facing into room)
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sc.minX, cy, cz - 0.068),
      new THREE.Vector3(sc.minX - 0.026, cy, cz - 0.048),
      new THREE.Vector3(sc.minX - 0.032, cy, cz),
      new THREE.Vector3(sc.minX - 0.026, cy, cz + 0.048),
      new THREE.Vector3(sc.minX, cy, cz + 0.068),
    ]);
    const handleGeo = new THREE.TubeGeometry(handleCurve, 16, 0.0085, 8, false);
    leatherParts.push(handleGeo);

    const suitcaseGeo = safeMerge(leatherParts);
    for (const g of leatherParts) g.dispose();
    const suitcaseMesh = new THREE.Mesh(suitcaseGeo, ctx.mat('leather_cognac'));
    suitcaseMesh.name = 'wtop_leather_suitcase';
    group.add(suitcaseMesh);

    // 8 Brass Corner Protectors (metal_brass)
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cap = new RoundedBoxGeometry(0.034, 0.028, 0.034, 2, 0.005);
          cap.translate(
            cx + sx * (w * 0.5 - 0.012),
            cy + sy * (h * 0.5 - 0.010),
            cz + sz * (d * 0.5 - 0.012)
          );
          brassParts.push(cap);
        }
      }
    }

    // 2 Brass locks + handle D-ring mounts on West face
    for (const dz of [-0.15, 0.15]) {
      const lock = new RoundedBoxGeometry(0.010, 0.030, 0.028, 2, 0.002);
      lock.translate(sc.minX - 0.003, sc.minY + h * 0.62, cz + dz);
      brassParts.push(lock);
    }
    for (const dz of [-0.068, 0.068]) {
      const mount = new RoundedBoxGeometry(0.010, 0.022, 0.018, 2, 0.002);
      mount.translate(sc.minX - 0.002, cy, cz + dz);
      brassParts.push(mount);
    }

    // 2 Belted Dark Leather Straps wrapping around the suitcase + brass buckles
    for (const dz of [-0.18, 0.18]) {
      const strapTop = new RoundedBoxGeometry(w + 0.008, 0.006, 0.024, 2, 0.002);
      strapTop.translate(cx, sc.maxY + 0.002, cz + dz);
      darkLeatherParts.push(strapTop);

      const strapWest = new RoundedBoxGeometry(0.006, h + 0.006, 0.024, 2, 0.002);
      strapWest.translate(sc.minX - 0.002, cy, cz + dz);
      darkLeatherParts.push(strapWest);

      const strapEast = new RoundedBoxGeometry(0.006, h + 0.006, 0.024, 2, 0.002);
      strapEast.translate(sc.maxX + 0.002, cy, cz + dz);
      darkLeatherParts.push(strapEast);

      // Brass buckle on West face
      const buckle = new RoundedBoxGeometry(0.008, 0.026, 0.030, 2, 0.002);
      buckle.translate(sc.minX - 0.005, cy - 0.01, cz + dz);
      brassParts.push(buckle);
    }
  }

  // ===========================================================================
  // B. JAPANESE TEA CHEST 茶箱 (2.36->2.66, 1.98->2.22, 3.86->4.24, rotY +4 deg)
  // ===========================================================================
  {
    const tc = cfg.teaChest;
    const w = tc.maxX - tc.minX; // 0.30
    const h = tc.maxY - tc.minY; // 0.24
    const d = tc.maxZ - tc.minZ; // 0.38
    const cx = (tc.minX + tc.maxX) * 0.5;
    const cy = (tc.minY + tc.maxY) * 0.5;
    const cz = (tc.minZ + tc.maxZ) * 0.5;
    const m = centerRotMatrix(cx, cy, cz, tc.rotY);

    const cedarParts = [];
    // Main cedar box body
    const body = new RoundedBoxGeometry(w - 0.012, h - 0.032, d - 0.012, 3, 0.004);
    ctx.uv(body, { grain: 'z', scale: 1 });
    body.translate(0, -0.016, 0);
    body.applyMatrix4(m);
    cedarParts.push(body);

    // Classic overhanging tea-chest lid (slightly beveled)
    const lid = new RoundedBoxGeometry(w, 0.034, d, 3, 0.0045);
    ctx.uv(lid, { grain: 'z', scale: 1, offset: [0.25, 0.15] });
    lid.translate(0, h * 0.5 - 0.017, 0);
    lid.applyMatrix4(m);
    cedarParts.push(lid);

    const teaGeo = safeMerge(cedarParts);
    for (const g of cedarParts) g.dispose();
    const teaMesh = new THREE.Mesh(teaGeo, ctx.mat('wood_aged_cedar'));
    teaMesh.name = 'wtop_tea_chest';
    group.add(teaMesh);

    // 8 Vintage brass corner brackets on the tea chest
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const brk = new RoundedBoxGeometry(0.022, 0.022, 0.022, 2, 0.002);
          brk.translate(
            sx * (w * 0.5 - 0.010),
            sy * (h * 0.5 - 0.010),
            sz * (d * 0.5 - 0.010)
          );
          brk.applyMatrix4(m);
          brassParts.push(brk);
        }
      }
    }

    // Faded vintage paper label「茶」on the West (-x) face
    const labelGeo = new THREE.PlaneGeometry(0.095, 0.125);
    labelGeo.rotateY(-Math.PI * 0.5);
    labelGeo.translate(-w * 0.5 + 0.004, -0.015, 0.01);
    labelGeo.applyMatrix4(m);
    const labelMat = ctx.mat('washi_paper').clone();
    labelMat.map = createTeaLabelTexture();
    labelMat.color = new THREE.Color(0xffffff);
    labelMat.roughness = 0.88;
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.name = 'wtop_tea_label';
    group.add(labelMesh);
  }

  // ===========================================================================
  // B2. INDIGO FUROSHIKI CLOTH BUNDLE (2.44->2.60, 2.22->2.30, 4.02->4.18)
  // ===========================================================================
  {
    const fb = cfg.furoshiki;
    const w = fb.maxX - fb.minX; // 0.16
    const h = fb.maxY - fb.minY; // 0.08
    const d = fb.maxZ - fb.minZ; // 0.16
    const cx = (fb.minX + fb.maxX) * 0.5;
    const cz = (fb.minZ + fb.maxZ) * 0.5;
    const m = centerRotMatrix(cx, fb.minY, cz, fb.rotY);

    const fParts = [];
    // Soft organic cloth-wrapped pillowy parcel (flatter bottom, softly gathered top)
    const body = new THREE.SphereGeometry(1, 20, 14);
    const pos = body.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      // Softly square-off bottom & gather cloth folds radially toward top knot
      const ang = Math.atan2(z, x);
      const fold = 1 + 0.055 * Math.sin(ang * 4.0 + 0.6) * (0.4 + 0.6 * Math.max(0, y)) + fbm2(x * 3, z * 3, 2) * 0.04;
      x *= w * 0.5 * fold;
      z *= d * 0.5 * fold;
      // Flatten underside cleanly onto tea chest top y=0
      y = y < 0 ? y * (h * 0.34) : y * (h * 0.44);
      y += h * 0.34;
      pos.setXYZ(i, x, y, z);
    }
    body.computeVertexNormals();
    body.applyMatrix4(m);
    fParts.push(body);

    // Top cloth knot + two bunny-ear folded cloth tips (peak reaches y = 2.30)
    const knot = new THREE.SphereGeometry(0.016, 10, 8);
    knot.scale(1.15, 0.85, 1.15);
    knot.translate(0, h * 0.78, 0);
    knot.applyMatrix4(m);
    fParts.push(knot);

    for (const sgn of [-1, 1]) {
      const ear = new THREE.SphereGeometry(0.018, 10, 8);
      ear.scale(1.45, 0.45, 0.72);
      ear.rotateZ(sgn * 0.38);
      ear.rotateY(sgn * 0.25);
      ear.translate(sgn * 0.024, h * 0.86, sgn * 0.008);
      ear.applyMatrix4(m);
      fParts.push(ear);
    }

    const furoGeo = safeMerge(fParts);
    for (const g of fParts) g.dispose();
    const furoMesh = new THREE.Mesh(furoGeo, ctx.mat('fabric_indigo'));
    furoMesh.name = 'wtop_furoshiki';
    group.add(furoMesh);
  }

  // --- Merge Shared Hardware / Straps / Twine into 3 lean draw calls ---
  if (brassParts.length > 0) {
    const g = safeMerge(brassParts);
    for (const p of brassParts) p.dispose();
    const mesh = new THREE.Mesh(g, ctx.mat('metal_brass'));
    mesh.name = 'wtop_brass_hardware';
    group.add(mesh);
  }
  if (darkLeatherParts.length > 0) {
    const g = safeMerge(darkLeatherParts);
    for (const p of darkLeatherParts) p.dispose();
    const mesh = new THREE.Mesh(g, ctx.mat('wood_teak_brown'));
    mesh.name = 'wtop_suitcase_straps';
    group.add(mesh);
  }
  if (linenParts.length > 0) {
    const g = safeMerge(linenParts);
    for (const p of linenParts) p.dispose();
    const mesh = new THREE.Mesh(g, ctx.mat('fabric_linen_oat'));
    mesh.name = 'wtop_kraft_twine';
    group.add(mesh);
  }

  return group;
}
