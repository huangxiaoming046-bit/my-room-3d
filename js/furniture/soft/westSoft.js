import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const SRGB = THREE.SRGBColorSpace;
const smooth = (t) => t * t * (3 - 2 * t);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = SRGB;
  t.anisotropy = 4;
  return t;
}

function posterTexture() {
  return canvasTex(512, 768, (g, w, h) => {
    g.fillStyle = '#f2ead9'; g.fillRect(0, 0, w, h);
    const m = 46, iw = w - m * 2, ih = h - m * 2 - 96;
    const sky = g.createLinearGradient(0, m, 0, m + ih * 0.62);
    sky.addColorStop(0, '#1b2a4a'); sky.addColorStop(0.55, '#3d4a6b');
    sky.addColorStop(0.85, '#c96a3a'); sky.addColorStop(1, '#f0a35c');
    g.fillStyle = sky; g.fillRect(m, m, iw, ih * 0.62);
    g.fillStyle = '#16203a';
    g.beginPath(); g.moveTo(m, m + ih * 0.62);
    for (let i = 0; i <= 12; i++) {
      const x = m + (iw * i) / 12;
      const y = m + ih * 0.62 - Math.abs(Math.sin(i * 1.7)) * 46 - 8;
      g.lineTo(x, y);
    }
    g.lineTo(m + iw, m + ih * 0.62); g.closePath(); g.fill();
    const sea = g.createLinearGradient(0, m + ih * 0.62, 0, m + ih);
    sea.addColorStop(0, '#e08a4a'); sea.addColorStop(0.35, '#4a5a7a'); sea.addColorStop(1, '#1b2a4a');
    g.fillStyle = sea; g.fillRect(m, m + ih * 0.62, iw, ih * 0.38);
    g.strokeStyle = 'rgba(255,220,170,0.35)'; g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const y = m + ih * 0.66 + i * 9;
      g.beginPath(); g.moveTo(m + 20 + (i % 3) * 30, y);
      g.lineTo(m + iw - 20 - (i % 4) * 24, y); g.stroke();
    }
    g.strokeStyle = '#0e1526'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(m, m + ih * 0.80); g.lineTo(m + iw, m + ih * 0.74); g.stroke();
    g.fillStyle = '#0e1526';
    for (let i = 0; i < 5; i++) {
      const x = m + 40 + i * 78, y = m + ih * 0.80 - i * 5;
      g.fillRect(x, y - 26, 62, 26);
      g.fillStyle = '#ffcf8a';
      for (let k = 0; k < 4; k++) g.fillRect(x + 6 + k * 14, y - 20, 9, 12);
      g.fillStyle = '#0e1526';
    }
    g.fillStyle = '#1b2a4a'; g.textAlign = 'center';
    g.font = '600 30px "Noto Serif JP", serif';
    g.fillText('暮色海岸線', w / 2, h - 74);
    g.font = '400 15px sans-serif'; g.fillStyle = '#5a5348';
    g.fillText('TWILIGHT COASTAL LINE — EXHIBITION', w / 2, h - 48);
    g.fillText('2024 · 海辺の電車と夕暮れ', w / 2, h - 28);
  });
}

function artTexture(kind) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#efe6d4'; g.fillRect(0, 0, w, h);
    if (kind === 'A') {
      g.fillStyle = '#2f4a6b'; g.fillRect(24, 24, w - 48, h - 48);
      g.fillStyle = '#e8a05a'; g.beginPath(); g.arc(w * 0.62, h * 0.42, 34, 0, 7); g.fill();
      g.fillStyle = '#1b2a3a'; g.beginPath(); g.moveTo(24, h - 24);
      g.lineTo(w * 0.35, h * 0.55); g.lineTo(w * 0.6, h * 0.72); g.lineTo(w - 24, h * 0.5);
      g.lineTo(w - 24, h - 24); g.closePath(); g.fill();
    } else {
      g.fillStyle = '#d9c9a8'; g.fillRect(20, 20, w - 40, h - 40);
      g.strokeStyle = '#3a4a5a'; g.lineWidth = 6;
      for (let i = 0; i < 5; i++) {
        g.beginPath(); g.moveTo(40, 60 + i * 34);
        g.bezierCurveTo(100, 40 + i * 34, 160, 80 + i * 34, w - 40, 60 + i * 34);
        g.stroke();
      }
    }
  });
}

function pleatedShade(rTop, rBot, h, pleats) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, pleats * 2, 1, true);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.055 * Math.cos(a * pleats);
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildWestSoft(ctx, chestLampCfg, westCfg) {
  const group = new THREE.Group();
  group.name = 'westSoft';
  const M = ctx.materials || {};
  const mat = (k, fb) => M[k] || fb;
  const cfg = westCfg || (ctx.config && ctx.config.westSoft) || {};
  const lampCfg = chestLampCfg || (ctx.config && ctx.config.chestLamp) || {
    x: 0.21, z: 1.54, baseY: 0.80, totalHeight: 0.42, anchorY: 1.12,
  };
  const add = (m) => { group.add(m); return m; };
  const box = (w, h, d, r, m) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), m);

  /* ---------- 1. Bed-foot vertical poster (west wall) ---------- */
  const bp = cfg.bedFootPoster || { wallX: 0, minZ: 0.44, maxZ: 0.99, minY: 0.86, maxY: 1.68, depth: 0.022 };
  const pw = bp.maxZ - bp.minZ, ph = bp.maxY - bp.minY;
  const posterG = new THREE.Group();
  posterG.position.set(bp.wallX + bp.depth / 2, (bp.minY + bp.maxY) / 2, (bp.minZ + bp.maxZ) / 2);
  posterG.rotation.y = Math.PI / 2;
  const frameMat = mat('wood_golden_teak', new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.6 }));
  const fT = 0.022;
  const fr = [
    [pw, fT, bp.depth, 0, ph / 2 - fT / 2, 0],
    [pw, fT, bp.depth, 0, -ph / 2 + fT / 2, 0],
    [fT, ph, bp.depth, -pw / 2 + fT / 2, 0, 0],
    [fT, ph, bp.depth, pw / 2 - fT / 2, 0, 0],
  ];
  fr.forEach(([w, h, d, x, y, z]) => {
    const m = box(w, h, d, 0.004, frameMat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    posterG.add(m);
  });
  const artMat = new THREE.MeshStandardMaterial({ map: posterTexture(), roughness: 0.85 });
  const art = new THREE.Mesh(new THREE.PlaneGeometry(pw - fT * 2, ph - fT * 2), artMat);
  art.position.set(0, 0, bp.depth / 2 - 0.004);
  art.name = 'bed_foot_poster_art';
  art.userData.skipMerge = true;
  posterG.add(art);
  add(posterG);

  /* ---------- 2. Chest-top lamp, speaker, mug, frame + wall art ---------- */
  const lampG = new THREE.Group();
  lampG.position.set(lampCfg.x, lampCfg.baseY, lampCfg.z);
  const brass = mat('metal_brass', new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.85, roughness: 0.32 }));
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.022, 24), brass);
  base.position.y = 0.011; base.castShadow = true; lampG.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.20, 16), brass);
  stem.position.y = 0.12; stem.castShadow = true; lampG.add(stem);
  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0xe6d8bd, roughness: 0.9, side: THREE.DoubleSide,
    emissive: new THREE.Color(0xffc98a), emissiveIntensity: 0,
  });
  const shade = new THREE.Mesh(pleatedShade(0.095, 0.13, 0.24, 28), shadeMat);
  shade.position.y = 0.30; shade.castShadow = false;
  shade.userData.noCastShadow = true; shade.userData.skipMerge = true;
  lampG.add(shade);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff2d0, emissive: new THREE.Color(0xffd9a0), emissiveIntensity: 0,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), bulbMat);
  bulb.position.y = 0.28; bulb.userData.noCastShadow = true; bulb.userData.skipMerge = true;
  lampG.add(bulb);
  if (ctx.addEmissive) ctx.addEmissive('chestLamp', shadeMat, { day: 0, dusk: 0.52, night: 1.45 });
  if (ctx.addEmissive) ctx.addEmissive('chestLamp', bulbMat, { day: 0, dusk: 0.9, night: 2.2 });
  const anchor = new THREE.Object3D();
  anchor.position.set(0, lampCfg.anchorY - lampCfg.baseY, 0);
  anchor.name = 'chestLamp';
  lampG.add(anchor);
  if (ctx.addAnchor) ctx.addAnchor('chestLamp', anchor);
  add(lampG);

  // Retro speaker
  const spkG = new THREE.Group();
  spkG.position.set(0.20, 0.80, 1.78);
  const walnut = mat('wood_golden_teak', new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.6 }));
  const spkBody = box(0.14, 0.11, 0.19, 0.008, walnut);
  spkBody.position.y = 0.055; spkBody.castShadow = true; spkG.add(spkBody);
  const grille = new THREE.Mesh(new THREE.CircleGeometry(0.042, 20),
    mat('metal_black', new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 })));
  grille.position.set(0.071, 0.055, 0); grille.rotation.y = Math.PI / 2; spkG.add(grille);
  add(spkG);

  // Amber mug (on 2 flat books)
  const mugMat = mat('ceramic_amber', new THREE.MeshStandardMaterial({ color: 0xb5762f, roughness: 0.35 }));
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.075, 18), mugMat);
  mug.position.set(0.22, 0.86 + 0.0375, 2.04); mug.castShadow = true; add(mug);

  // Leaning photo frame
  const pf = cfg.chestFrame || { x: 0.05, y: 0.80, z: 2.14, width: 0.12, height: 0.16 };
  const pfG = new THREE.Group();
  pfG.position.set(pf.x, pf.y, pf.z);
  pfG.rotation.y = Math.PI / 2; pfG.rotation.x = -0.12;
  const pfFrame = box(pf.width, pf.height, 0.012, 0.004, frameMat);
  pfFrame.position.y = pf.height / 2; pfFrame.castShadow = true; pfG.add(pfFrame);
  const pfArt = new THREE.Mesh(new THREE.PlaneGeometry(pf.width - 0.02, pf.height - 0.02),
    new THREE.MeshStandardMaterial({ map: artTexture('B'), roughness: 0.9 }));
  pfArt.position.set(0, pf.height / 2, 0.007); pfArt.userData.skipMerge = true; pfG.add(pfArt);
  add(pfG);

  // Two offset wall prints
  const wallArt = (a, kind) => {
    const w = a.maxZ - a.minZ, h = a.maxY - a.minY;
    const g = new THREE.Group();
    g.position.set(a.wallX + a.depth / 2, (a.minY + a.maxY) / 2, (a.minZ + a.maxZ) / 2);
    g.rotation.y = Math.PI / 2;
    const t = 0.016;
    [[w, t, 0, h / 2 - t / 2], [w, t, 0, -h / 2 + t / 2],
     [t, h, -w / 2 + t / 2, 0], [t, h, w / 2 - t / 2, 0]].forEach(([bw, bh, bx, by]) => {
      const m = box(bw, bh, a.depth, 0.003, frameMat);
      m.position.set(bx, by, 0); m.castShadow = true; g.add(m);
    });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w - t * 2, h - t * 2),
      new THREE.MeshStandardMaterial({ map: artTexture(kind), roughness: 0.9 }));
    p.position.z = a.depth / 2 - 0.003; p.userData.skipMerge = true; g.add(p);
    add(g);
  };
  wallArt(cfg.wallArtA || { wallX: 0, depth: 0.022, minY: 1.16, maxY: 1.56, minZ: 1.80, maxZ: 2.12 }, 'A');
  wallArt(cfg.wallArtB || { wallX: 0, depth: 0.018, minY: 1.44, maxY: 1.68, minZ: 1.54, maxZ: 1.74 }, 'B');

  /* ---------- 3. Trailing pothos on ladder shelf tier 4 ---------- */
  const pot = cfg.shelfPothos || { x: 0.20, y: 1.24, z: 2.42, potRadius: 0.052, potHeight: 0.072 };
  const potG = new THREE.Group();
  potG.position.set(pot.x, pot.y, pot.z);
  const ceramic = mat('ceramic_white', new THREE.MeshStandardMaterial({ color: 0xf0ece2, roughness: 0.5 }));
  const potMesh = new THREE.Mesh(new THREE.CylinderGeometry(pot.potRadius, pot.potRadius * 0.78, pot.potHeight, 20), ceramic);
  potMesh.position.y = pot.potHeight / 2; potMesh.castShadow = true; potG.add(potMesh);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(pot.potRadius * 0.92, pot.potRadius * 0.92, 0.012, 16),
    mat('soil', new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 })));
  soil.position.y = pot.potHeight - 0.006; potG.add(soil);
  const leafMat = mat('plant_leaf', new THREE.MeshStandardMaterial({ color: 0x3f6b3a, roughness: 0.75 }));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const lf = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), leafMat);
    lf.scale.set(1, 0.35, 1.5);
    lf.position.set(Math.cos(a) * 0.035, pot.potHeight + 0.02 + (i % 3) * 0.012, Math.sin(a) * 0.035);
    lf.rotation.y = a; lf.castShadow = true; potG.add(lf);
  }
  for (let v = 0; v < 3; v++) {
    const a = (v / 3) * Math.PI * 2 + 0.6;
    const pts = [];
    for (let s = 0; s <= 6; s++) {
      const t = s / 6;
      pts.push(new THREE.Vector3(
        Math.cos(a) * (0.05 + t * 0.05),
        pot.potHeight - t * 0.30,
        Math.sin(a) * (0.05 + t * 0.05)
      ));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const vine = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.004, 5, false), leafMat);
    vine.castShadow = true; potG.add(vine);
    for (let s = 1; s <= 5; s++) {
      const p = curve.getPoint(s / 6);
      const lf = new THREE.Mesh(new THREE.SphereGeometry(0.022, 7, 5), leafMat);
      lf.scale.set(1, 0.3, 1.4);
      lf.position.copy(p); lf.rotation.y = a + s; lf.castShadow = true; potG.add(lf);
    }
  }
  add(potG);

  /* ---------- 4. Rattan laundry hamper (east wall, north of nightstand) ---------- */
  const ham = (ctx.config && ctx.config.decor && ctx.config.decor.laundryHamper) ||
    { x: 2.55, z: 1.96, r: 0.15, h: 0.44 };
  const hamG = new THREE.Group();
  hamG.position.set(ham.x, 0, ham.z);
  const rattan = mat('rattan_weave', new THREE.MeshStandardMaterial({ color: 0xb08a55, roughness: 0.85 }));
  const hamBody = new THREE.Mesh(new THREE.CylinderGeometry(ham.r, ham.r * 0.82, ham.h, 22, 1, true), rattan);
  hamBody.position.y = ham.h / 2; hamBody.castShadow = true; hamBody.receiveShadow = true;
  hamBody.material.side = THREE.DoubleSide;
  hamG.add(hamBody);
  const hamBottom = new THREE.Mesh(new THREE.CircleGeometry(ham.r * 0.82, 22), rattan);
  hamBottom.rotation.x = -Math.PI / 2; hamBottom.position.y = 0.004; hamG.add(hamBottom);
  const clothMat = mat('fabric_linen_oat', new THREE.MeshStandardMaterial({ color: 0xd8cbb0, roughness: 0.95 }));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(ham.r, 0.022, 8, 24), clothMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = ham.h; rim.castShadow = true; hamG.add(rim);
  add(hamG);

  /* ---------- 5. Deep-sea-blue corduroy Togo beanbag sofa ---------- */
  const bbCfg = (ctx.config && ctx.config.beanbag) || {
    width: 0.76, depth: 0.82, height: 0.66,
    hidden: { x: 1.54, z: 1.98, rotY: -0.72 },
    gaming: { x: 1.64, z: 2.34, rotY: -2.45 },
  };
  const sofa = new THREE.Group();
  sofa.name = 'gaming_beanbag_sofa';
  sofa.userData.skipMerge = true;
  const navy = mat('fabric_navy', new THREE.MeshStandardMaterial({ color: 0x1e2f4d, roughness: 0.95 }));
  const rib = (w, h, d, x, y, z, rx, rz) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.42), navy);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (rz) m.rotation.z = rz;
    m.castShadow = true; m.receiveShadow = true;
    m.userData.skipMerge = true;
    sofa.add(m);
    return m;
  };
  // Seat base channels (horizontal corduroy ribs)
  for (let i = 0; i < 4; i++) {
    rib(0.74, 0.13, 0.20, 0, 0.075 + i * 0.005, -0.30 + i * 0.19, 0, 0);
  }
  // Reclining backrest channels
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    rib(0.72, 0.115, 0.17, 0, 0.20 + t * 0.34, 0.30 + t * 0.10, -0.55 - t * 0.35, 0);
  }
  // Rolled side bolsters
  [-1, 1].forEach((s) => {
    for (let i = 0; i < 3; i++) {
      rib(0.15, 0.16, 0.30, s * 0.31, 0.10 + i * 0.02, -0.22 + i * 0.24, 0, s * 0.18);
    }
  });
  // Top headrest roll
  rib(0.66, 0.14, 0.16, 0, 0.58, 0.40, -0.9, 0);
  sofa.position.set(bbCfg.hidden.x, 0, bbCfg.hidden.z);
  sofa.rotation.y = bbCfg.hidden.rotY;
  add(sofa);

  // Dynamic collider
  const halfW = bbCfg.width / 2, halfD = bbCfg.depth / 2;
  const collider = ctx.addCollider
    ? ctx.addCollider({ id: 'beanbag', minX: 0, maxX: 0, minZ: 0, maxZ: 0, height: bbCfg.height })
    : { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
  const updateCollider = (x, z, rotY) => {
    const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
    const ex = halfW * c + halfD * s, ez = halfW * s + halfD * c;
    collider.minX = x - ex; collider.maxX = x + ex;
    collider.minZ = z - ez; collider.maxZ = z + ez;
  };
  updateCollider(bbCfg.hidden.x, bbCfg.hidden.z, bbCfg.hidden.rotY);

  // Animation state
  let mode = (ctx.state && ctx.state.gamingMode) || 'hidden';
  let from = { ...bbCfg[mode] }, to = { ...bbCfg[mode] };
  let tAnim = 1;
  const DUR = 0.9;
  if (ctx.on) {
    ctx.on('gamingMode', (m) => {
      if (m !== 'hidden' && m !== 'gaming') return;
      from = { x: sofa.position.x, z: sofa.position.z, rotY: sofa.rotation.y };
      to = { ...bbCfg[m] };
      tAnim = 0; mode = m;
    });
  }
  if (ctx.onFrame) {
    ctx.onFrame((dt) => {
      if (tAnim >= 1) return;
      tAnim = Math.min(1, tAnim + dt / DUR);
      const k = smooth(tAnim);
      const x = from.x + (to.x - from.x) * k;
      const z = from.z + (to.z - from.z) * k;
      const r = from.rotY + (to.rotY - from.rotY) * k;
      sofa.position.set(x, 0, z);
      sofa.rotation.y = r;
      updateCollider(x, z, r);
    });
  }

  return group;
}

export default buildWestSoft;
