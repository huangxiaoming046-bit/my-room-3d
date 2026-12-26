import * as THREE from 'three';
import { GeometryBatcher } from './helpers.js';

function makeScreenTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 300;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, '#2b1d3a');
  sky.addColorStop(0.45, '#7a3b52');
  sky.addColorStop(0.7, '#e08a5a');
  sky.addColorStop(1, '#f6c98a');
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 300);

  g.fillStyle = '#ffd9a0';
  g.beginPath();
  g.arc(360, 145, 32, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,220,170,0.22)';
  g.beginPath();
  g.arc(360, 145, 68, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = '#241a2b';
  g.beginPath();
  g.moveTo(0, 300);
  g.lineTo(0, 210);
  g.lineTo(90, 170);
  g.lineTo(170, 205);
  g.lineTo(250, 160);
  g.lineTo(340, 200);
  g.lineTo(430, 165);
  g.lineTo(512, 205);
  g.lineTo(512, 300);
  g.closePath();
  g.fill();

  g.fillStyle = '#3a2a3f';
  g.fillRect(0, 248, 512, 52);
  g.fillStyle = '#f2e2c4';
  g.fillRect(60, 198, 120, 68);
  g.fillStyle = '#c9a06a';
  g.fillRect(60, 198, 120, 12);
  g.fillStyle = '#ffcf7a';
  g.fillRect(80, 220, 34, 30);
  g.fillRect(128, 220, 34, 30);

  g.fillStyle = '#2a2030';
  g.fillRect(300, 188, 150, 78);
  g.fillStyle = '#4a3a52';
  g.fillRect(300, 188, 150, 14);
  g.fillStyle = '#ffb45e';
  g.fillRect(320, 212, 40, 34);
  g.fillRect(378, 212, 40, 34);

  g.fillStyle = '#1b1420';
  g.fillRect(0, 266, 512, 34);
  g.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 36; i++) {
    g.fillRect((i * 97) % 512, (i * 53) % 120, 2, 2);
  }
  g.fillStyle = 'rgba(255,240,210,0.92)';
  g.font = 'bold 18px sans-serif';
  g.fillText('21:47  ·  COZY EVENING', 22, 36);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * V3.2 Bauhaus Chrome-Tube + Walnut C-Shaped Mobile Side Table with 27" Monitor & Lightbar
 * Three animated states: 'window' (default), 'bed', 'sofa'
 */
export function buildTvUnit(ctx) {
  const group = new THREE.Group();
  group.name = 'gaming_rolling_cart';
  group.userData.skipMerge = true;

  const batch = new GeometryBatcher(ctx);

  // 1. Four discreet matte-black mini casters (slimmed depth 0.38m -> strictly passes 43.8cm bed-to-chest diagonal gap!)
  const casterPos = [
    [-0.285, -0.145],
    [0.285, -0.145],
    [-0.285, 0.135],
    [0.285, 0.135],
  ];
  for (const [cx, cz] of casterPos) {
    batch.addCylinder('metal_black', 0.020, 0.020, 0.016, 14, {
      pos: [cx, 0.020, cz],
      rot: [0, 0, Math.PI / 2],
    });
    batch.addCylinder('metal_black', 0.006, 0.006, 0.022, 8, {
      pos: [cx, 0.036, cz],
    });
  }

  // 2. Continuous bent chrome tubular steel C-frame (38cm deep, slides effortlessly through 43.8cm gap & under 20cm bed!)
  const tubeR = 0.010;
  for (const sx of [-0.285, 0.285]) {
    const pts = [
      [sx, 0.052, 0.145],
      [sx, 0.052, -0.105],
      [sx, 0.058, -0.155],
      [sx, 0.14, -0.160],
      [sx, 0.58, -0.160],
      [sx, 0.655, -0.155],
      [sx, 0.664, -0.09],
      [sx, 0.664, 0.145],
    ];
    batch.addTube('metal_chrome', pts, tubeR, 32, 10, { tension: 0.22 });
  }
  // Rear chrome cross-bars
  batch.addCylinder('metal_chrome', tubeR, tubeR, 0.57, 12, {
    pos: [0, 0.052, -0.155],
    rot: [0, 0, Math.PI / 2],
  });
  batch.addCylinder('metal_chrome', tubeR, tubeR, 0.57, 12, {
    pos: [0, 0.655, -0.155],
    rot: [0, 0, Math.PI / 2],
  });

  // 3. Warm walnut rounded tabletop (0.62 x 0.38 x 0.022 at y = 0.680)
  batch.addBox('wood_golden_teak', 0.62, 0.022, 0.38, {
    pos: [0, 0.680, 0],
    grain: 'x',
    radius: 0.007,
  });

  // 4. Under-table chrome wire laptop tray (y = 0.602) + closed dark laptop
  const trayY = 0.602;
  batch.addBox('metal_chrome', 0.46, 0.005, 0.006, { pos: [0, trayY, 0.13], radius: 0.002 });
  batch.addBox('metal_chrome', 0.46, 0.005, 0.006, { pos: [0, trayY, -0.13], radius: 0.002 });
  for (let i = -3; i <= 3; i++) {
    batch.addBox('metal_chrome', 0.46, 0.004, 0.005, {
      pos: [0, trayY, i * 0.038],
      radius: 0.0015,
    });
  }
  for (const hx of [-0.22, 0.22]) {
    for (const hz of [-0.12, 0.12]) {
      batch.addCylinder('metal_chrome', 0.003, 0.003, 0.068, 8, {
        pos: [hx, trayY + 0.034, hz],
      });
    }
  }
  batch.addBox('metal_black', 0.31, 0.015, 0.215, {
    pos: [0, trayY + 0.011, 0],
    radius: 0.004,
  });

  // 5. Cognac saddle-leather hanging magazine sling on left (-x) side + magazines + headphone
  batch.addBox('leather_cognac', 0.008, 0.24, 0.30, {
    pos: [-0.308, 0.51, -0.01],
    rot: [0, 0, 0.14],
    radius: 0.003,
  });
  batch.addBox('leather_cognac', 0.008, 0.22, 0.30, {
    pos: [-0.278, 0.50, -0.01],
    rot: [0, 0, -0.14],
    radius: 0.003,
  });
  batch.addBox('leather_cognac', 0.042, 0.012, 0.30, {
    pos: [-0.293, 0.392, -0.01],
    radius: 0.005,
  });
  // Two magazines tucked in leather sling
  batch.addBox('fabric_indigo', 0.010, 0.22, 0.17, {
    pos: [-0.296, 0.52, -0.03],
    rot: [0, 0, 0.06],
    radius: 0.002,
  });
  batch.addBox('fabric_honey', 0.009, 0.20, 0.15, {
    pos: [-0.285, 0.51, 0.03],
    rot: [0, 0, -0.05],
    radius: 0.002,
  });
  // Compact headphone draped on upper-left chrome bend
  batch.addTorus('metal_black', 0.048, 0.007, 8, 16, {
    pos: [-0.302, 0.615, -0.17],
    rot: [0, Math.PI / 2, 0],
    arc: Math.PI,
  });
  batch.addCylinder('fabric_olive', 0.025, 0.025, 0.020, 12, {
    pos: [-0.302, 0.565, -0.17],
    rot: [0, 0, Math.PI / 2],
  });

  // 6. Desktop Setup (y = 0.691): 27" monitor + rear stand + lightbar + keyboard + mouse + portable mini-PC/speaker
  const topY = 0.691;
  const monY = topY + 0.255;
  // Flat base & slim rear stand neck (strictly behind monitor body at z = -0.135)
  batch.addBox('metal_black', 0.18, 0.008, 0.16, {
    pos: [0, topY + 0.004, -0.08],
    radius: 0.002,
  });
  batch.addBox('metal_black', 0.048, 0.24, 0.018, {
    pos: [0, topY + 0.125, -0.138],
    radius: 0.003,
  });
  // 27" monitor chassis
  batch.addBox('metal_black', 0.61, 0.36, 0.020, {
    pos: [0, monY, -0.11],
    radius: 0.005,
  });
  // Top clip-on monitor lightbar housing
  const lbY = monY + 0.186;
  batch.addBox('metal_black', 0.42, 0.018, 0.024, {
    pos: [0, lbY, -0.10],
    radius: 0.006,
  });
  // Compact 65% mechanical keyboard + off-white mouse + desk dial + portable handle mini-PC/speaker
  batch.addBox('metal_black', 0.31, 0.018, 0.115, {
    pos: [-0.06, topY + 0.010, 0.07],
    rot: [-0.06, 0, 0],
    radius: 0.004,
  });
  batch.addBox('plastic_white', 0.058, 0.026, 0.100, {
    pos: [0.19, topY + 0.013, 0.08],
    radius: 0.010,
  });
  batch.addCylinder('metal_black', 0.028, 0.028, 0.018, 18, {
    pos: [0.075, topY + 0.009, -0.005],
  });
  batch.addBox('metal_black', 0.095, 0.165, 0.125, {
    pos: [-0.24, topY + 0.083, -0.03],
    radius: 0.010,
  });
  batch.addTorus('metal_black', 0.036, 0.006, 8, 16, {
    pos: [-0.24, topY + 0.165, -0.03],
    arc: Math.PI,
  });

  batch.commit(group, 'bauhausCart');

  // Independent emissive screen & lightbar strip
  const screenTex = makeScreenTexture();
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissiveMap: screenTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.15,
    roughness: 0.30,
    metalness: 0.0,
  });
  screenMat.name = 'gaming_cart_screen';
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.59, 0.34), screenMat);
  screenMesh.name = 'gaming_cart_screen_mesh';
  screenMesh.position.set(0, monY, -0.099);
  screenMesh.castShadow = false;
  screenMesh.receiveShadow = false;
  group.add(screenMesh);

  const lightbarMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d0,
    emissive: new THREE.Color(0xffd296),
    emissiveIntensity: 0.18,
    roughness: 0.4,
  });
  lightbarMat.name = 'bauhaus_lightbar_strip';
  const lbMesh = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.004, 0.014), lightbarMat);
  lbMesh.position.set(0, lbY - 0.011, -0.098);
  lbMesh.castShadow = false;
  group.add(lbMesh);

  // Mark every child so casework/index.js static merge never absorbs the moving cart
  group.traverse((o) => {
    o.userData.skipMerge = true;
  });

  const anchor = new THREE.Object3D();
  anchor.name = 'anchor_tvScreen';
  anchor.position.set(0, monY, -0.08);
  group.add(anchor);
  if (typeof ctx.addAnchor === 'function') ctx.addAnchor('tvScreen', anchor);
  if (typeof ctx.addEmissive === 'function') ctx.addEmissive('tvScreen', screenMat, { day: 0, dusk: 0, night: 0 });

  // 7. Three smooth states: 'window' (default), 'bed', 'sofa'
  const STATES = {
    window: { x: 0.27, z: 0.66, rotY: Math.PI / 2, screen: 0.12, lb: 0.15, dim: 0.45 },
    bed:    { x: 1.24, z: 1.46, rotY: Math.PI,     screen: 0.65, lb: 0.65, dim: 1.0 },
    sofa:   { x: 0.88, z: 1.78, rotY: 0.92,        screen: 0.65, lb: 0.65, dim: 1.0 },
  };

  const cartCollider = typeof ctx.addCollider === 'function'
    ? ctx.addCollider({ minX: 0.04, maxX: 0.50, minZ: 0.34, maxZ: 0.98, name: '包豪斯移动边几' })
    : null;

  const updateCollider = (x, z) => {
    if (!cartCollider) return;
    cartCollider.minX = x - 0.30;
    cartCollider.maxX = x + 0.30;
    cartCollider.minZ = z - 0.28;
    cartCollider.maxZ = z + 0.28;
  };

  let anim = null;
  function applyPose(x, z, rotY, scr, lb, dim) {
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    screenMat.color.setScalar(dim);
    screenMat.emissiveIntensity = scr;
    lightbarMat.emissiveIntensity = lb;
    updateCollider(x, z);
  }

  const initKey = STATES[ctx.state?.gamingMode] ? ctx.state.gamingMode : 'window';
  const initS = STATES[initKey];
  applyPose(initS.x, initS.z, initS.rotY, initS.screen, initS.lb, initS.dim);

  function setState(mode) {
    const norm = mode === 'hidden' ? 'window' : (mode === 'gaming' ? 'sofa' : mode);
    const target = STATES[norm];
    if (!target) return;
    anim = {
      t: 0,
      dur: 0.85,
      from: {
        x: group.position.x,
        z: group.position.z,
        rotY: group.rotation.y,
        screen: screenMat.emissiveIntensity,
        lb: lightbarMat.emissiveIntensity,
        dim: screenMat.color.r,
      },
      to: target,
    };
  }

  if (typeof ctx.on === 'function') {
    ctx.on('gamingMode', setState);
  }

  if (typeof ctx.onFrame === 'function') {
    ctx.onFrame((dt) => {
      if (!anim) return;
      anim.t += dt;
      const k = Math.min(1, anim.t / anim.dur);
      const e = k * k * (3 - 2 * k);
      const lerp = (a, b) => a + (b - a) * e;
      applyPose(
        lerp(anim.from.x, anim.to.x),
        lerp(anim.from.z, anim.to.z),
        lerp(anim.from.rotY, anim.to.rotY),
        lerp(anim.from.screen, anim.to.screen),
        lerp(anim.from.lb, anim.to.lb),
        lerp(anim.from.dim, anim.to.dim)
      );
      if (k >= 1) {
        anim = null;
        if (typeof ctx.requestEnvUpdate === 'function') ctx.requestEnvUpdate();
      }
    });
  }

  return group;
}

export default buildTvUnit;
