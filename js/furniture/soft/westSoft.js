import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createLeafGeometry, fbm2, safeMerge } from './cloth.js';

/**
 * Procedural Japanese Shin-hanga woodblock print texture for West Wall Art A (0.30x0.40).
 */
function createWoodblockArtATexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 340;
  const c = canvas.getContext('2d');

  // Warm cream mat
  c.fillStyle = '#efe7d6';
  c.fillRect(0, 0, 256, 340);

  // Recessed print area
  const px = 26, py = 30, pw = 204, ph = 280;
  const sky = c.createLinearGradient(px, py, px, py + ph);
  sky.addColorStop(0, '#36455d');
  sky.addColorStop(0.55, '#c6996b');
  sky.addColorStop(1, '#e7d4b5');
  c.fillStyle = sky;
  c.fillRect(px, py, pw, ph);

  // Soft harvest moon
  c.fillStyle = '#f5ebd6';
  c.beginPath();
  c.arc(px + pw * 0.68, py + ph * 0.28, 22, 0, Math.PI * 2);
  c.fill();

  // Distant misty ridge
  c.fillStyle = '#4e5b61';
  c.beginPath();
  c.moveTo(px, py + ph * 0.72);
  c.quadraticCurveTo(px + pw * 0.36, py + ph * 0.48, px + pw, py + ph * 0.64);
  c.lineTo(px + pw, py + ph);
  c.lineTo(px, py + ph);
  c.fill();

  // Foreground dark temple eaves & pine bough
  c.fillStyle = '#25292d';
  c.beginPath();
  c.moveTo(px, py + ph * 0.82);
  c.quadraticCurveTo(px + pw * 0.55, py + ph * 0.72, px + pw, py + ph * 0.88);
  c.lineTo(px + pw, py + ph);
  c.lineTo(px, py + ph);
  c.fill();

  // Stylized pine branch silhouette from upper-left
  c.strokeStyle = '#222624';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(px, py + ph * 0.20);
  c.quadraticCurveTo(px + pw * 0.28, py + ph * 0.28, px + pw * 0.48, py + ph * 0.24);
  c.stroke();
  c.fillStyle = '#2d3b32';
  for (const [dx, dy, r] of [[0.18, 0.24, 18], [0.34, 0.27, 22], [0.46, 0.23, 15]]) {
    c.beginPath();
    c.ellipse(px + pw * dx, py + ph * dy, r, r * 0.55, -0.2, 0, Math.PI * 2);
    c.fill();
  }

  // Vermilion artist seal
  c.fillStyle = '#9e3b2e';
  c.fillRect(px + pw - 22, py + ph - 32, 11, 15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural quiet ink-brush botanical sketch texture for West Wall Art B (0.18x0.24).
 */
function createInkSketchArtBTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 256;
  const c = canvas.getContext('2d');

  c.fillStyle = '#f1e9d8';
  c.fillRect(0, 0, 192, 256);

  // Subtle inner washi paper card
  c.fillStyle = '#e8dec9';
  c.fillRect(22, 24, 148, 208);

  // Minimalist sumi-e ceramic vessel + single twig
  c.strokeStyle = '#3b3228';
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(96, 174, 24, 30, 0, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.moveTo(96, 146);
  c.quadraticCurveTo(86, 102, 116, 62);
  c.stroke();

  c.fillStyle = '#626d4d';
  for (const [x, y, a] of [[92, 115, -0.6], [106, 98, 0.5], [104, 78, -0.4]]) {
    c.beginPath();
    c.ellipse(x, y, 13, 6, a, 0, Math.PI * 2);
    c.fill();
  }

  c.fillStyle = '#9e3b2e';
  c.fillRect(136, 196, 10, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural sepia snapshot texture for leaning small chest photo frame (0.12x0.16).
 */
function createSepiaPhotoTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 210;
  const c = canvas.getContext('2d');

  c.fillStyle = '#efe7d6';
  c.fillRect(0, 0, 160, 210);
  const g = c.createLinearGradient(16, 16, 16, 194);
  g.addColorStop(0, '#c8b69b');
  g.addColorStop(1, '#755c42');
  c.fillStyle = g;
  c.fillRect(16, 16, 128, 178);

  // Soft silhouette of old wooden lane & lantern
  c.fillStyle = '#473628';
  c.fillRect(16, 112, 46, 82);
  c.fillRect(102, 98, 42, 96);
  c.fillStyle = '#ecd7b4';
  c.beginPath();
  c.arc(80, 78, 14, 0, Math.PI * 2);
  c.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a radially pleated fabric empire lamp shade (real pleated folds, NOT a smooth cone!).
 */
function createPleatedLampShadeGeometry(rBot, rTop, height, pleats = 28) {
  const radialSegs = pleats * 4;
  const heightSegs = 6;
  const cols = radialSegs + 1;
  const rows = heightSegs + 1;

  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices = [];

  for (let j = 0; j <= heightSegs; j++) {
    const v = j / heightSegs; // 0 = bottom, 1 = top
    const baseR = THREE.MathUtils.lerp(rBot, rTop, v);
    const y = v * height;
    // Pleats slightly deeper toward bottom edge
    const pleatAmp = THREE.MathUtils.lerp(0.0085, 0.0045, v);

    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      const ang = u * Math.PI * 2;
      const wave = Math.cos(ang * pleats);
      const r = baseR + wave * pleatAmp;
      const idx = j * cols + i;

      positions[idx * 3] = Math.cos(ang) * r;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = Math.sin(ang) * r;
      uvs[idx * 2] = u * 1.4;
      uvs[idx * 2 + 1] = v * 0.5;
    }
  }

  for (let j = 0; j < heightSegs; j++) {
    for (let i = 0; i < radialSegs; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds all V2 West Wall softgoods & styling (§3.3-A & §6.2):
 * 1. Vintage Chest Table Lamp (brass slender stem + pleated oatmeal fabric shade,
 *    anchor 'chestLamp' at (0.20, 1.20, 1.66) + emissive)
 * 2. Chest top amber ceramic cup (on books) + leaning small oak photo frame
 * 3. Staggered Wall Art A (woodblock print) & Wall Art B (ink sketch)
 * 4. Indigo Wall Tapestry hung from a brass nageshi hook with natural hanging drape
 * 5. Ladder shelf top glass bottle with dried botanical flowers rising to y = 2.08
 * 6. Ladder shelf S2 amber ceramic mini succulent pot
 * 7. Folded indigo cloth peeking out from wooden crate C1
 */
export function buildWestSoft(ctx, chestLampCfg, westCfg) {
  const group = new THREE.Group();
  group.name = 'soft_west';

  const brassParts = [];

  // ===========================================================================
  // 1. CHEST TABLE LAMP (x=0.20, z=1.66, baseY=0.88, totalHeight=0.42 -> y=1.30)
  // ===========================================================================
  {
    const cl = chestLampCfg;
    const lx = cl.x;
    const ly = cl.baseY;
    const lz = cl.z;

    // Turned vintage brass weighted base + slender stem + finial
    const basePts = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.068, 0.0),
      new THREE.Vector2(0.066, 0.012),
      new THREE.Vector2(0.050, 0.022),
      new THREE.Vector2(0.022, 0.036),
      new THREE.Vector2(0.0085, 0.052),
      new THREE.Vector2(0.0068, 0.255),
      new THREE.Vector2(0.014, 0.265),
      new THREE.Vector2(0.014, 0.295),
      new THREE.Vector2(0.005, 0.310),
    ];
    const baseGeo = new THREE.LatheGeometry(basePts, 24);
    baseGeo.translate(lx, ly, lz);
    brassParts.push(baseGeo);

    // Subtle brass shade spider spokes + top finial at y=1.305
    const finial = new THREE.SphereGeometry(0.009, 10, 8);
    finial.scale(1, 1.35, 1);
    finial.translate(lx, cl.shadeTopY + 0.008, lz);
    brassParts.push(finial);

    // Pleated oatmeal fabric shade (y: 1.06 -> 1.30, phi 0.26 -> 0.19)
    const shadeH = cl.shadeTopY - cl.shadeBottomY;
    const shadeGeo = createPleatedLampShadeGeometry(
      cl.shadeBottomRadius,
      cl.shadeTopRadius,
      shadeH,
      28
    );
    shadeGeo.translate(lx, cl.shadeBottomY, lz);

    const shadeMat = ctx.mat('fabric_linen_oat').clone();
    shadeMat.side = THREE.DoubleSide;
    shadeMat.emissive = new THREE.Color(0xffa042);
    shadeMat.emissiveIntensity = 0.0;
    ctx.addEmissive('chestLamp', shadeMat, { day: 0.0, dusk: 0.52, night: 1.50 });

    const shadeMesh = new THREE.Mesh(shadeGeo, shadeMat);
    shadeMesh.name = 'chest_lamp_shade';
    shadeMesh.userData.noCastShadow = true;
    shadeMesh.castShadow = false;
    shadeMesh.receiveShadow = true;
    group.add(shadeMesh);

    // Warm inner bulb
    const bulbGeo = new THREE.SphereGeometry(0.022, 12, 10);
    bulbGeo.scale(1, 1.25, 1);
    bulbGeo.translate(lx, cl.anchorY, lz);
    const bulbMat = ctx.mat('washi_paper').clone();
    bulbMat.color = new THREE.Color(0xfff4df);
    bulbMat.emissive = new THREE.Color(0xffb558);
    bulbMat.emissiveIntensity = 0.0;
    ctx.addEmissive('chestLamp_bulb', bulbMat, { day: 0.0, dusk: 0.9, night: 2.2 });

    const bulbMesh = new THREE.Mesh(bulbGeo, bulbMat);
    bulbMesh.name = 'chest_lamp_bulb';
    bulbMesh.userData.noCastShadow = true;
    bulbMesh.castShadow = false;
    bulbMesh.receiveShadow = false;
    group.add(bulbMesh);

    // Register lighting anchor 'chestLamp' at (0.20, 1.20, 1.66)
    const anchor = new THREE.Object3D();
    anchor.name = 'anchor_chestLamp';
    anchor.position.set(lx, cl.anchorY, lz);
    group.add(anchor);
    ctx.addAnchor('chestLamp', anchor);
  }

  // ===========================================================================
  // 2. CHEST TOP STYLING: AMBER CERAMIC YUNOMI CUP + LEANING SMALL PHOTO FRAME
  // ===========================================================================
  {
    const cup = westCfg.chestCup;
    const cupPts = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.026, 0.0),
      new THREE.Vector2(0.036, 0.022),
      new THREE.Vector2(0.039, 0.062),
      new THREE.Vector2(0.036, 0.078),
      new THREE.Vector2(0.032, 0.078),
      new THREE.Vector2(0.029, 0.012),
    ];
    const cupGeo = new THREE.LatheGeometry(cupPts, 22);
    cupGeo.translate(cup.x, cup.y, cup.z);
    const cupMesh = new THREE.Mesh(cupGeo, ctx.mat('ceramic_amber'));
    cupMesh.name = 'west_chest_amber_cup';
    group.add(cupMesh);

    // Small leaning photo frame (0.12x0.16, wood_oak_natural, leaning back against west wall)
    const cf = westCfg.chestFrame;
    const fBar = 0.010;
    const fD = 0.012;
    const frameGroup = new THREE.Group();
    frameGroup.name = 'west_chest_leaning_frame';

    const fParts = [];
    const addBar = (w, h, y, z, grain) => {
      const g = new RoundedBoxGeometry(fD, h, w, 2, 0.002);
      ctx.uv(g, { grain, scale: 1 });
      g.translate(0, y, z);
      fParts.push(g);
    };
    addBar(cf.width, fBar, cf.height - fBar * 0.5, 0, 'z');
    addBar(cf.width, fBar, fBar * 0.5, 0, 'z');
    addBar(fBar, cf.height - fBar * 2, cf.height * 0.5, -cf.width * 0.5 + fBar * 0.5, 'y');
    addBar(fBar, cf.height - fBar * 2, cf.height * 0.5, cf.width * 0.5 - fBar * 0.5, 'y');

    const cfGeo = safeMerge(fParts);
    for (const g of fParts) g.dispose();
    frameGroup.add(new THREE.Mesh(cfGeo, ctx.mat('wood_oak_natural')));

    const photoGeo = new THREE.PlaneGeometry(cf.width - fBar * 1.8, cf.height - fBar * 1.8);
    photoGeo.rotateY(Math.PI * 0.5);
    photoGeo.translate(fD * 0.35, cf.height * 0.5, 0);
    const photoMat = ctx.mat('washi_paper').clone();
    photoMat.map = createSepiaPhotoTexture();
    photoMat.color = new THREE.Color(0xffffff);
    frameGroup.add(new THREE.Mesh(photoGeo, photoMat));

    frameGroup.position.set(cf.x, cf.y, cf.z);
    frameGroup.rotation.order = 'YXZ';
    frameGroup.rotation.y = -0.14;
    frameGroup.rotation.z = 0.20; // leans top edge back toward -X west wall
    group.add(frameGroup);
  }

  // ===========================================================================
  // 3. WEST WALL STAGGERED ART FRAMES A & B (above vintage chest, x = 0)
  // ===========================================================================
  const buildWestWallFrame = (name, spec, frameMatKey, textureFn) => {
    const w = spec.maxZ - spec.minZ;
    const h = spec.maxY - spec.minY;
    const midZ = (spec.minZ + spec.maxZ) * 0.5;
    const midY = (spec.minY + spec.maxY) * 0.5;
    const bar = 0.017;
    const d = spec.depth;

    const parts = [];
    const addB = (bh, bw, y, z, grain) => {
      const g = new RoundedBoxGeometry(d, bh, bw, 2, 0.0025);
      ctx.uv(g, { grain, scale: 1 });
      g.translate(spec.wallX + d * 0.5, y, z);
      parts.push(g);
    };
    addB(bar, w, spec.maxY - bar * 0.5, midZ, 'z');
    addB(bar, w, spec.minY + bar * 0.5, midZ, 'z');
    addB(h - bar * 2, bar, midY, spec.minZ + bar * 0.5, 'y');
    addB(h - bar * 2, bar, midY, spec.maxZ - bar * 0.5, 'y');

    const geo = safeMerge(parts);
    for (const g of parts) g.dispose();
    const fMesh = new THREE.Mesh(geo, ctx.mat(frameMatKey));
    fMesh.name = `${name}_frame`;
    group.add(fMesh);

    const artGeo = new THREE.PlaneGeometry(w - bar * 1.8, h - bar * 1.8);
    artGeo.rotateY(Math.PI * 0.5); // faces +X into room
    artGeo.translate(spec.wallX + d * 0.62, midY, midZ);
    const artMat = ctx.mat('washi_paper').clone();
    artMat.map = textureFn();
    artMat.color = new THREE.Color(0xffffff);
    const artMesh = new THREE.Mesh(artGeo, artMat);
    artMesh.name = `${name}_print`;
    group.add(artMesh);
  };

  buildWestWallFrame('west_wall_art_A', westCfg.wallArtA, 'wood_teak_brown', createWoodblockArtATexture);
  buildWestWallFrame('west_wall_art_B', westCfg.wallArtB, 'wood_oak_natural', createInkSketchArtBTexture);

  // ===========================================================================
  // 4. INDIGO WALL TAPESTRY ON BRASS NAGESHI HOOK (藍染挂布, z 3.19->3.53)
  // ===========================================================================
  {
    const tp = westCfg.indigoTapestry;
    const midZ = (tp.minZ + tp.maxZ) * 0.5;
    const w = tp.maxZ - tp.minZ; // 0.34
    const h = tp.maxY - tp.minY; // 0.62

    // Brass nageshi hook clipped over West wall nageshi rail (y=1.95, x~0.018)
    const hookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.008, tp.hookY + 0.048, tp.hookZ),
      new THREE.Vector3(0.022, tp.hookY + 0.048, tp.hookZ),
      new THREE.Vector3(0.024, tp.hookY - 0.002, tp.hookZ),
      new THREE.Vector3(0.032, tp.hookY - 0.012, tp.hookZ),
      new THREE.Vector3(0.034, tp.hookY + 0.002, tp.hookZ),
    ]);
    brassParts.push(new THREE.TubeGeometry(hookCurve, 14, 0.0028, 6, false));

    // V-shaped hanging cotton cord from brass hook to top dowel
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.014, tp.maxY + 0.004, tp.minZ + 0.02),
      new THREE.Vector3(0.029, tp.hookY - 0.008, tp.hookZ),
      new THREE.Vector3(0.014, tp.maxY + 0.004, tp.maxZ - 0.02),
    ]);
    const cordGeo = new THREE.TubeGeometry(cordCurve, 12, 0.0014, 5, false);
    const cordMesh = new THREE.Mesh(cordGeo, ctx.mat('fabric_linen_oat'));
    cordMesh.name = 'west_tapestry_cord';
    group.add(cordMesh);

    // Top wooden hanging dowel (z 3.16->3.56, y=1.86) + slim bottom weighting dowel
    const dowelParts = [];
    const topDowel = new THREE.CylinderGeometry(0.0065, 0.0065, tp.dowelMaxZ - tp.dowelMinZ, 10);
    topDowel.rotateX(Math.PI * 0.5);
    topDowel.translate(0.014, tp.maxY, midZ);
    dowelParts.push(topDowel);

    const botDowel = new THREE.CylinderGeometry(0.0042, 0.0042, w + 0.02, 10);
    botDowel.rotateX(Math.PI * 0.5);
    botDowel.translate(0.012, tp.minY, midZ);
    dowelParts.push(botDowel);

    const dowelsGeo = safeMerge(dowelParts);
    for (const g of dowelParts) g.dispose();
    const dowelsMesh = new THREE.Mesh(dowelsGeo, ctx.mat('wood_teak_brown'));
    dowelsMesh.name = 'west_tapestry_dowels';
    group.add(dowelsMesh);

    // Softly draped indigo cloth panel (gentle natural gravity belly & vertical wave, NOT a flat board!)
    const segZ = 20;
    const segY = 28;
    const clothGeo = new THREE.PlaneGeometry(w, h, segZ, segY);
    const pos = clothGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i); // -w/2..+w/2 -> will map to Z
      const v = pos.getY(i); // -h/2..+h/2 -> Y
      const nu = u / (w * 0.5); // -1..1
      const nv = (v + h * 0.5) / h; // 0 bottom .. 1 top

      // Natural catenary drape away from wall + gentle organic ripples & slightly curled side hems
      const midDrape = Math.sin(nv * Math.PI) * 0.0075;
      const vertFold = Math.sin(nu * Math.PI * 2.5 + 0.4) * 0.0038 * Math.sin(nv * Math.PI);
      const edgeCurl = nu * nu * 0.004 * Math.sin(nv * Math.PI);
      const micro = fbm2(nu * 3.0 + 1.2, nv * 4.5, 2) * 0.0028 * Math.sin(nv * Math.PI);
      const zOut = midDrape + vertFold + edgeCurl + micro;

      pos.setXYZ(i, u, v, zOut);
    }
    clothGeo.computeVertexNormals();
    clothGeo.rotateY(Math.PI * 0.5); // plane normal faces +X into room
    clothGeo.translate(0.011, (tp.minY + tp.maxY) * 0.5, midZ);

    const indigoMat = ctx.mat('fabric_indigo').clone();
    indigoMat.side = THREE.DoubleSide;
    const tapestryMesh = new THREE.Mesh(clothGeo, indigoMat);
    tapestryMesh.name = 'west_indigo_tapestry';
    group.add(tapestryMesh);
  }

  // ===========================================================================
  // 5. LADDER SHELF TOP GLASS BOTTLE + DRIED FLOWERS (x=0.13, y=1.70, z=2.78, peak y=2.08)
  // ===========================================================================
  {
    const df = westCfg.shelfDriedFlowers;
    const vx = df.x;
    const vy = df.y;
    const vz = df.z;

    // Vintage Japanese glass apothecary bottle (h = 0.20m -> y=1.90)
    const bPts = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.040, 0.0),
      new THREE.Vector2(0.044, 0.020),
      new THREE.Vector2(0.044, 0.115),
      new THREE.Vector2(0.032, 0.145),
      new THREE.Vector2(0.015, 0.168),
      new THREE.Vector2(0.014, 0.195),
      new THREE.Vector2(0.018, 0.200),
      new THREE.Vector2(0.013, 0.200),
    ];
    const bottleGeo = new THREE.LatheGeometry(bPts, 24);
    bottleGeo.translate(vx, vy, vz);
    const bottleMesh = new THREE.Mesh(bottleGeo, ctx.mat('glass_clear'));
    bottleMesh.name = 'west_shelf_glass_bottle';
    bottleMesh.userData.noCastShadow = true;
    bottleMesh.castShadow = false;
    group.add(bottleMesh);

    // 5 graceful arching dried botanical stems reaching up to y = 2.08 (sole west line-crossing!)
    const stemSpecs = [
      [[0, 0.14, 0], [0.008, 0.25, -0.012], [0.025, 0.34, -0.028], [0.042, 0.378, -0.042]], // peak 2.078
      [[0, 0.14, 0], [-0.006, 0.24, 0.014], [-0.014, 0.32, 0.038], [-0.018, 0.365, 0.056]], // peak 2.065
      [[0, 0.14, 0], [0.016, 0.23, 0.010], [0.048, 0.30, 0.026], [0.072, 0.335, 0.036]],
      [[0, 0.14, 0], [0.004, 0.24, -0.022], [0.015, 0.31, -0.055], [0.024, 0.342, -0.076]],
      [[0, 0.14, 0], [0.014, 0.22, -0.004], [0.036, 0.27, -0.008], [0.054, 0.295, -0.012]],
    ];

    const twigParts = [];
    const plumeParts = [];
    for (let si = 0; si < stemSpecs.length; si++) {
      const pts = stemSpecs[si].map(([dx, dy, dz]) => new THREE.Vector3(vx + dx, vy + dy, vz + dz));
      const curve = new THREE.CatmullRomCurve3(pts);
      twigParts.push(new THREE.TubeGeometry(curve, 10, 0.0018, 5, false));

      // Delicate dried pampas / lunaria seed plumes near upper third of each stem
      for (let k = 0; k < 5; k++) {
        const t = 0.62 + k * 0.095;
        const pt = curve.getPoint(t);
        const pod = new THREE.SphereGeometry(0.011 - k * 0.0012, 7, 6);
        pod.scale(0.65, 1.55, 0.65);
        pod.rotateZ((si % 2 ? 1 : -1) * 0.35);
        pod.translate(pt.x + (k % 2 ? 0.005 : -0.005), pt.y, pt.z);
        plumeParts.push(pod);
      }
    }

    const twigsGeo = safeMerge(twigParts);
    for (const g of twigParts) g.dispose();
    const twigsMesh = new THREE.Mesh(twigsGeo, ctx.mat('wood_aged_cedar'));
    twigsMesh.name = 'west_dried_flower_stems';
    group.add(twigsMesh);

    const plumesGeo = safeMerge(plumeParts);
    for (const g of plumeParts) g.dispose();
    const plumesMesh = new THREE.Mesh(plumesGeo, ctx.mat('fabric_linen_oat'));
    plumesMesh.name = 'west_dried_flower_plumes';
    group.add(plumesMesh);
  }

  // ===========================================================================
  // 6. LADDER SHELF S2 AMBER CERAMIC MINI SUCCULENT POT (x=0.19, y=0.88, z=2.34)
  // ===========================================================================
  {
    const sc = westCfg.shelfSucculent;
    const pPts = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(sc.potRadius * 0.78, 0.0),
      new THREE.Vector2(sc.potRadius, sc.potHeight * 0.6),
      new THREE.Vector2(sc.potRadius * 0.96, sc.potHeight),
      new THREE.Vector2(sc.potRadius * 0.82, sc.potHeight),
      new THREE.Vector2(sc.potRadius * 0.78, sc.potHeight - 0.014),
    ];
    const potGeo = new THREE.LatheGeometry(pPts, 20);
    potGeo.translate(sc.x, sc.y, sc.z);
    const potMesh = new THREE.Mesh(potGeo, ctx.mat('ceramic_amber'));
    potMesh.name = 'west_shelf_succulent_pot';
    group.add(potMesh);

    const soilGeo = new THREE.CylinderGeometry(sc.potRadius * 0.80, sc.potRadius * 0.80, 0.006, 14);
    soilGeo.translate(sc.x, sc.y + sc.potHeight - 0.008, sc.z);
    const soilMesh = new THREE.Mesh(soilGeo, ctx.mat('soil'));
    soilMesh.name = 'west_shelf_succulent_soil';
    group.add(soilMesh);

    // Sculpted echeveria succulent rosette (merged curved fleshy leaves)
    const baseLeaf = createLeafGeometry('broad');
    const succParts = [];
    const tiers = [
      { n: 7, pitch: 0.25, scale: 0.42, yOff: 0.002 },
      { n: 6, pitch: 0.58, scale: 0.34, yOff: 0.008 },
      { n: 5, pitch: 0.95, scale: 0.24, yOff: 0.014 },
    ];
    for (let ti = 0; ti < tiers.length; ti++) {
      const tr = tiers[ti];
      for (let k = 0; k < tr.n; k++) {
        const ang = (k / tr.n) * Math.PI * 2 + ti * 0.52;
        const lg = baseLeaf.clone();
        lg.scale(tr.scale, tr.scale * 1.4, tr.scale * 0.78);
        lg.rotateX(-tr.pitch);
        lg.rotateY(ang);
        lg.translate(
          sc.x + Math.sin(ang) * 0.006,
          sc.y + sc.potHeight - 0.004 + tr.yOff,
          sc.z + Math.cos(ang) * 0.006
        );
        succParts.push(lg);
      }
    }
    baseLeaf.dispose();

    const succGeo = safeMerge(succParts);
    for (const g of succParts) g.dispose();
    const succMat = ctx.mat('plant_leaf').clone();
    succMat.side = THREE.DoubleSide;
    const succMesh = new THREE.Mesh(succGeo, succMat);
    succMesh.name = 'west_shelf_succulent_leaves';
    group.add(succMesh);
  }

  // ===========================================================================
  // 7. FOLDED INDIGO CLOTH PEEKING OUT OF WOODEN CRATE C1
  // ===========================================================================
  {
    const cc = westCfg.crateCloth;
    const clothParts = [];
    // Soft folded blanket stack tucked inside crate C1 (y: 0.018 -> 0.11)
    for (let layer = 0; layer < 2; layer++) {
      const g = new RoundedBoxGeometry(0.22, 0.036, 0.18, 6, 0.012);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const ripple = fbm2(x * 10 + layer * 3.1, z * 10, 2) * 0.005;
        pos.setXYZ(i, x, y + ripple, z);
      }
      g.computeVertexNormals();
      ctx.uv(g, { grain: 'z', scale: 1.4 });
      g.rotateY(layer === 0 ? 0.06 : -0.09);
      g.translate(cc.x + layer * 0.015, cc.y + 0.018 + layer * 0.032, cc.z - layer * 0.01);
      clothParts.push(g);
    }

    // Soft peeking corner lip draping slightly over the +x crate floor edge (x ~ 0.39)
    const lipGeo = new THREE.PlaneGeometry(0.11, 0.08, 8, 6);
    const lPos = lipGeo.attributes.position;
    for (let i = 0; i < lPos.count; i++) {
      const u = lPos.getX(i); // along Z
      const v = lPos.getY(i); // along X outward
      const t = (v + 0.04) / 0.08; // 0 inside .. 1 peeking out
      const droop = -0.022 * t * t;
      const wave = Math.sin(u * 35) * 0.004 * t;
      lPos.setXYZ(i, u, droop + wave, v);
    }
    lipGeo.computeVertexNormals();
    lipGeo.rotateY(Math.PI * 0.5);
    lipGeo.translate(cc.x + 0.125, cc.y + 0.042, cc.z - 0.01);
    clothParts.push(lipGeo);

    const crateClothGeo = safeMerge(clothParts);
    for (const g of clothParts) g.dispose();
    const crateClothMat = ctx.mat('fabric_indigo').clone();
    crateClothMat.side = THREE.DoubleSide;
    const crateClothMesh = new THREE.Mesh(crateClothGeo, crateClothMat);
    crateClothMesh.name = 'west_crate_indigo_cloth';
    group.add(crateClothMesh);
  }

  // Merge all brass hardware (lamp base/stem/finial + nageshi hook) into 1 draw call
  if (brassParts.length > 0) {
    const g = safeMerge(brassParts);
    for (const p of brassParts) p.dispose();
    const mesh = new THREE.Mesh(g, ctx.mat('metal_brass'));
    mesh.name = 'west_brass_hardware';
    group.add(mesh);
  }

  return group;
}
