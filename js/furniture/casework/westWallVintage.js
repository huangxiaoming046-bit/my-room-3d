// V3 西墙年轻化男大日杂配套（严格对齐《设计方案-v3.md》§3.3-A & §6.2）：
//   1. 胡桃木推拉栅格门矮边柜（北半 12 根竖细格栅推拉门 + 南半 4 平抽屉）
//   2. 同木色黑铁细框背光高展示架（5 层胡桃层板 + 中层双格玻璃门手办龛）
//   3. buildCrateStack 保留空 Group 导出（V3 已删除旧杉木果箱堆叠）

import { GeometryBatcher, createRNG, cloneEmissiveMat } from './helpers.js';

// =========================================================================
// 1. 胡桃木推拉栅格门矮边柜（x 0.02..0.40, z 1.38..2.22, y 0..0.80）
// =========================================================================
export function buildVintageChest(ctx, cfg, bookCollector) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_chest';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(33101);

  const c = cfg.chest;
  const { minX, maxX, topMaxX, minZ, maxZ, topMinZ, topMaxZ, height } = c;
  const depth = maxX - minX;
  const width = maxZ - minZ;
  const centerZ = (minZ + maxZ) / 2;
  const legH = c.legHeight ?? 0.12;
  const bodyBottomY = legH;
  const topT = 0.022;
  const bodyTopY = height - topT;
  const bodyH = bodyTopY - bodyBottomY;
  const bodyMidY = (bodyBottomY + bodyTopY) / 2;
  const splitZ = c.splitZ ?? 1.80;
  const wood = 'wood_golden_teak';

  // 4 条细收分圆木腿
  const legInset = 0.032;
  for (const lx of [minX + legInset, maxX - legInset]) {
    for (const lz of [minZ + legInset, maxZ - legInset]) {
      batch.addCylinder(wood, 0.016, 0.011, legH, 14, { pos: [lx, legH / 2, lz] });
    }
  }

  // 柜体外壳
  const wallT = 0.016;
  batch.addBox(wood, wallT, bodyH, width, {
    pos: [minX + wallT / 2, bodyMidY, centerZ], grain: 'z', radius: 0.003,
  });
  for (const sz of [minZ + wallT / 2, maxZ - wallT / 2]) {
    batch.addBox(wood, depth - 0.004, bodyH, wallT, {
      pos: [minX + (depth - 0.004) / 2, bodyMidY, sz], grain: 'y', radius: 0.004,
    });
  }
  batch.addBox(wood, depth - 0.004, 0.014, width - wallT * 2, {
    pos: [minX + (depth - 0.004) / 2, bodyBottomY + 0.007, centerZ], grain: 'z', radius: 0.003,
  });
  batch.addBox(wood, depth - 0.004, bodyH - 0.014, 0.014, {
    pos: [minX + (depth - 0.004) / 2, bodyBottomY + 0.014 + (bodyH - 0.014) / 2, splitZ],
    grain: 'y', radius: 0.003,
  });

  // 天板
  const topD = topMaxX - minX;
  const topW = topMaxZ - topMinZ;
  batch.addBox(wood, topD, topT, topW, {
    pos: [minX + topD / 2, height - topT / 2, (topMinZ + topMaxZ) / 2],
    grain: 'z', radius: 0.006,
  });

  // --- 北半：竖向细格栅推拉门 ---
  const slatBay = c.slatBay ?? { minZ, maxZ: splitZ };
  const slatZ0 = slatBay.minZ + wallT + 0.006;
  const slatZ1 = slatBay.maxZ - 0.006;
  const slatSpan = slatZ1 - slatZ0;
  const slatCount = 12;
  const slatW = 0.014;
  const slatGap = (slatSpan - slatCount * slatW) / (slatCount - 1);
  const slatFrontX = maxX - 0.006;
  const slatY0 = bodyBottomY + 0.020;
  const slatY1 = bodyTopY - 0.020;
  const slatH = slatY1 - slatY0;
  const slatMidY = (slatY0 + slatY1) / 2;

  batch.addBox(wood, 0.014, 0.018, slatSpan + 0.012, {
    pos: [slatFrontX, slatY1 + 0.009, (slatZ0 + slatZ1) / 2], grain: 'z', radius: 0.003,
  });
  batch.addBox(wood, 0.014, 0.018, slatSpan + 0.012, {
    pos: [slatFrontX, slatY0 - 0.009, (slatZ0 + slatZ1) / 2], grain: 'z', radius: 0.003,
  });
  for (const sz of [slatZ0 - 0.006, slatZ1 + 0.006]) {
    batch.addBox(wood, 0.014, slatH + 0.036, 0.012, {
      pos: [slatFrontX, slatMidY, sz], grain: 'y', radius: 0.003,
    });
  }
  for (let i = 0; i < slatCount; i++) {
    const sz = slatZ0 + slatW / 2 + i * (slatW + slatGap);
    batch.addBox(wood, 0.010, slatH, slatW, {
      pos: [slatFrontX - 0.002, slatMidY, sz], grain: 'y', radius: 0.0025,
    });
  }
  batch.addBox(wood, 0.006, 0.090, 0.010, {
    pos: [slatFrontX + 0.004, slatMidY, slatZ1 - 0.030], grain: 'y', radius: 0.002,
  });

  // --- 南半：4 层简约平抽屉 ---
  const drawerBay = c.drawerBay ?? { minZ: splitZ, maxZ, count: 4 };
  const dCount = drawerBay.count;
  const dZ0 = drawerBay.minZ + 0.008;
  const dZ1 = drawerBay.maxZ - 0.008;
  const dW = dZ1 - dZ0;
  const dMidZ = (dZ0 + dZ1) / 2;
  const dAreaY0 = bodyBottomY + 0.018;
  const dAreaY1 = bodyTopY - 0.018;
  const dGap = 0.008;
  const dH = (dAreaY1 - dAreaY0 - dGap * (dCount - 1)) / dCount;
  const panelT = 0.016;
  const frontX = maxX - 0.004;
  const panelCX = frontX - panelT / 2;

  for (let i = 0; i < dCount; i++) {
    const dy0 = dAreaY0 + i * (dH + dGap);
    const dy = dy0 + dH / 2;
    batch.addBox(wood, panelT, dH, dW, {
      pos: [panelCX, dy, dMidZ], grain: 'z', radius: 0.004,
    });
    batch.addBox(wood, 0.008, 0.014, 0.130, {
      pos: [frontX - 0.002, dy + dH / 2 - 0.022, dMidZ], grain: 'z', radius: 0.003,
    });
    batch.addBox('wood_teak_brown', 0.004, 0.010, 0.118, {
      pos: [frontX - 0.006, dy + dH / 2 - 0.022, dMidZ], grain: 'z', radius: 0.002,
    });
  }

  // 顶面 2 本平放画册（随矮柜 minZ 动态对齐）
  if (bookCollector) {
    bookCollector.addHorizontalStack({
      x: (minX + maxX) / 2, yBottom: height, z: minZ + 0.66, count: 2,
      baseLength: 0.15, baseDepth: 0.21, yaw: 0.05, rng,
      exactTotalHeight: 0.060,
    });
  }

  batch.commit(group, 'chest');
  return group;
}

// =========================================================================
// 2. 黑铁细框背光高展示架 + 双格玻璃门二次元美少女手办龛
// =========================================================================
export function buildLadderShelf(ctx, cfg, bookCollector) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_ladderShelf';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(33202);

  const ls = cfg.ladderShelf;
  const { minX, maxX, minZ, maxZ, height, shelfYs } = ls;
  const depth = maxX - minX;
  const width = maxZ - minZ;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const frameS = ls.frameSize ?? 0.018;
  const shelfT = ls.shelfThickness ?? 0.018;
  const wood = 'wood_golden_teak';
  const iron = 'metal_black';

  // 黑铁方管框架
  const postXs = [minX + frameS / 2, maxX - frameS / 2];
  const postZs = [minZ + frameS / 2, maxZ - frameS / 2];
  for (const px of postXs) {
    for (const pz of postZs) {
      batch.addBox(iron, frameS, height, frameS, {
        pos: [px, height / 2, pz], grain: 'y', radius: 0.003,
      });
    }
  }
  for (const pz of postZs) {
    batch.addBox(iron, depth, frameS, frameS, {
      pos: [centerX, height - frameS / 2, pz], grain: 'x', radius: 0.003,
    });
  }
  for (const px of postXs) {
    batch.addBox(iron, frameS, frameS, width, {
      pos: [px, height - frameS / 2, centerZ], grain: 'z', radius: 0.003,
    });
  }
  for (const pz of postZs) {
    batch.addBox(iron, depth, frameS, frameS, {
      pos: [centerX, frameS / 2, pz], grain: 'x', radius: 0.003,
    });
  }

  // 5 层胡桃木层板
  const shelfD = depth - frameS * 2 - 0.004;
  const shelfW = width - frameS * 2 - 0.004;
  for (const sy of shelfYs) {
    batch.addBox(wood, shelfD, shelfT, shelfW, {
      pos: [centerX, sy - shelfT / 2, centerZ], grain: 'z', radius: 0.0045,
    });
  }

  // 暖光 LED 隐藏灯条
  const ledMat = cloneEmissiveMat(ctx, 'washi_paper', 0xffd9a0, 0.0);
  ledMat.name = 'shelf_led_strip';
  if (typeof ctx.addEmissive === 'function') {
    ctx.addEmissive('shelfLight', ledMat, { day: 0, dusk: 1.4, night: 2.4 });
  }
  const ledYs = [0.80, 1.22, 1.64];
  const ledGroup = new THREE.Group();
  ledGroup.name = 'shelf_led_strip';
  ledGroup.userData.skipMerge = true;
  for (const ly of ledYs) {
    const g = new THREE.BoxGeometry(shelfD * 0.72, 0.006, 0.020);
    const m = new THREE.Mesh(g, ledMat);
    m.position.set(centerX, ly, centerZ);
    m.castShadow = false;
    m.receiveShadow = false;
    ledGroup.add(m);
  }
  group.add(ledGroup);

  const dz = minZ - 2.30;
  if (typeof ctx.addAnchor === 'function') {
    ctx.addAnchor('shelfLight', new THREE.Vector3(0.24, 1.38, centerZ));
    ctx.addAnchor('figureLight', new THREE.Vector3(0.24, 1.18, centerZ));
  }

  // --- 中层双格玻璃门手办龛 ---
  const cubby = ls.figureCubby ?? { bottomY: 0.82, topY: 1.24 };
  const cubbyY0 = cubby.bottomY;
  const cubbyY1 = cubby.topY;
  const cubbyH = cubbyY1 - cubbyY0;
  const cubbyMidY = (cubbyY0 + cubbyY1) / 2;
  const cubbyX0 = minX + frameS + 0.004;
  const cubbyX1 = maxX - frameS - 0.004;
  const cubbyD = cubbyX1 - cubbyX0;
  const cubbyCX = (cubbyX0 + cubbyX1) / 2;
  const cubbyZ0 = minZ + frameS + 0.004;
  const cubbyZ1 = maxZ - frameS - 0.004;
  const cubbyW = cubbyZ1 - cubbyZ0;
  const cubbyCZ = (cubbyZ0 + cubbyZ1) / 2;
  const cubbyMat = ls.cubbyMatKey ?? 'wood_teak_brown';

  batch.addBox(cubbyMat, 0.012, cubbyH, cubbyW, {
    pos: [cubbyX0 + 0.006, cubbyMidY, cubbyCZ], grain: 'z', radius: 0.002,
  });
  for (const sz of [cubbyZ0 + 0.006, cubbyZ1 - 0.006]) {
    batch.addBox(cubbyMat, cubbyD, cubbyH, 0.012, {
      pos: [cubbyCX, cubbyMidY, sz], grain: 'y', radius: 0.002,
    });
  }
  batch.addBox(cubbyMat, cubbyD, cubbyH, 0.012, {
    pos: [cubbyCX, cubbyMidY, cubbyCZ], grain: 'y', radius: 0.002,
  });
  batch.addBox(cubbyMat, cubbyD, 0.010, cubbyW, {
    pos: [cubbyCX, cubbyY1 - 0.005, cubbyCZ], grain: 'z', radius: 0.002,
  });
  batch.addBox(cubbyMat, cubbyD, 0.010, cubbyW, {
    pos: [cubbyCX, cubbyY0 + 0.005, cubbyCZ], grain: 'z', radius: 0.002,
  });

  // 两扇极细胡桃木框超白玻璃门
  const doorX = cubbyX1 - 0.004;
  const doorFrameT = 0.010;
  const doorH = cubbyH - 0.014;
  const doorMidY = cubbyMidY;
  const halfW = (cubbyW - 0.012) / 2;
  for (const side of [-1, 1]) {
    const dz = cubbyCZ + side * (halfW / 2 + 0.003);
    batch.addBox('glass_clear', 0.004, doorH - doorFrameT * 2, halfW - doorFrameT * 2, {
      pos: [doorX, doorMidY, dz], radius: 0.001,
    });
    batch.addBox(wood, 0.008, doorFrameT, halfW, {
      pos: [doorX, doorMidY + doorH / 2 - doorFrameT / 2, dz], grain: 'z', radius: 0.002,
    });
    batch.addBox(wood, 0.008, doorFrameT, halfW, {
      pos: [doorX, doorMidY - doorH / 2 + doorFrameT / 2, dz], grain: 'z', radius: 0.002,
    });
    for (const fz of [dz - halfW / 2 + doorFrameT / 2, dz + halfW / 2 - doorFrameT / 2]) {
      batch.addBox(wood, 0.008, doorH, doorFrameT, {
        pos: [doorX, doorMidY, fz], grain: 'y', radius: 0.002,
      });
    }
    batch.addSphere('metal_brass', 0.006, 10, 8, {
      pos: [doorX + 0.008, doorMidY, cubbyCZ + side * 0.020],
    });
  }

  // --- 3 尊二次元美少女比例手办 ---
  const figureGroup = new THREE.Group();
  figureGroup.name = 'anime_figure_group';
  figureGroup.userData.skipMerge = true;

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf6ddd0, roughness: 0.62, metalness: 0.0 });
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.15, metalness: 0.0, transparent: true, opacity: 0.35,
  });

  const buildFigure = (opts) => {
    const fg = new THREE.Group();
    const { hairColor, dressColor, hairStyle, height: fh } = opts;
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.55, metalness: 0.05 });
    const dressMat = new THREE.MeshStandardMaterial({ color: dressColor, roughness: 0.68, metalness: 0.0 });
    const sockMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.7, metalness: 0.0 });
    const s = fh / 0.24;

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.036 * s, 0.040 * s, 0.008 * s, 20), baseMat);
    base.position.y = 0.004 * s;
    fg.add(base);

    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065 * s, 0.062 * s, 4, 8), skinMat);
      leg.position.set(side * 0.013 * s, 0.048 * s, 0);
      fg.add(leg);
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.0072 * s, 0.0068 * s, 0.030 * s, 10), sockMat);
      sock.position.set(side * 0.013 * s, 0.030 * s, 0);
      fg.add(sock);
    }

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.020 * s, 0.034 * s, 0.040 * s, 14, 1, true), dressMat);
    skirt.position.y = 0.092 * s;
    fg.add(skirt);
    const skirtHem = new THREE.Mesh(new THREE.TorusGeometry(0.034 * s, 0.0035 * s, 6, 16), dressMat);
    skirtHem.rotation.x = Math.PI / 2;
    skirtHem.position.y = 0.072 * s;
    fg.add(skirtHem);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.017 * s, 0.020 * s, 0.048 * s, 12), dressMat);
    torso.position.y = 0.136 * s;
    fg.add(torso);

    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055 * s, 0.040 * s, 4, 8), skinMat);
      arm.position.set(side * 0.026 * s, 0.140 * s, 0);
      arm.rotation.z = side * 0.55;
      fg.add(arm);
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.021 * s, 16, 12), skinMat);
    head.position.y = 0.180 * s;
    fg.add(head);

    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.023 * s, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hairCap.position.y = 0.184 * s;
    fg.add(hairCap);

    if (hairStyle === 'twintail') {
      for (const side of [-1, 1]) {
        const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.008 * s, 0.070 * s, 4, 8), hairMat);
        tail.position.set(side * 0.030 * s, 0.150 * s, -0.006 * s);
        tail.rotation.z = side * 0.35;
        tail.rotation.x = 0.25;
        fg.add(tail);
      }
    } else if (hairStyle === 'long') {
      const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.014 * s, 0.090 * s, 4, 10), hairMat);
      back.position.set(0, 0.130 * s, -0.014 * s);
      fg.add(back);
      for (const side of [-1, 1]) {
        const strand = new THREE.Mesh(new THREE.CapsuleGeometry(0.007 * s, 0.060 * s, 4, 8), hairMat);
        strand.position.set(side * 0.020 * s, 0.150 * s, -0.004 * s);
        strand.rotation.z = side * 0.18;
        fg.add(strand);
      }
    } else {
      const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.015 * s, 0.100 * s, 4, 10), hairMat);
      back.position.set(0, 0.126 * s, -0.016 * s);
      fg.add(back);
      for (const side of [-1, 1]) {
        const strand = new THREE.Mesh(new THREE.CapsuleGeometry(0.008 * s, 0.075 * s, 4, 8), hairMat);
        strand.position.set(side * 0.022 * s, 0.146 * s, -0.006 * s);
        strand.rotation.z = side * 0.22;
        fg.add(strand);
      }
    }

    fg.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    return fg;
  };

  const figSpecs = [
    { hairColor: 0xf2b8c6, dressColor: 0xfaf6f0, hairStyle: 'twintail', height: 0.235, z: cubbyCZ - 0.22 },
    { hairColor: 0x454f86, dressColor: 0x2b2f4a, hairStyle: 'long', height: 0.245, z: cubbyCZ },
    { hairColor: 0xe8e6ee, dressColor: 0xd8e4f0, hairStyle: 'silver', height: 0.240, z: cubbyCZ + 0.22 },
  ];
  for (const spec of figSpecs) {
    const fig = buildFigure(spec);
    fig.position.set(cubbyCX - 0.02, cubbyY0 + 0.010, spec.z);
    fig.rotation.y = Math.PI * 0.5;
    figureGroup.add(fig);
  }
  group.add(figureGroup);

  // --- 底层 (y=0.08)：藤编筐 + 黑胶唱片 ---
  const Y0 = shelfYs[0];
  for (const bz of [2.48 + dz, 2.78 + dz]) {
    batch.addBox('rattan_weave', 0.26, 0.20, 0.26, {
      pos: [centerX, Y0 + 0.10, bz], radius: 0.014,
    });
    batch.addBox('rattan_weave', 0.268, 0.016, 0.268, {
      pos: [centerX, Y0 + 0.196, bz], radius: 0.007,
    });
  }
  const lpMats = ['paper_kraft', 'fabric_indigo', 'wood_honey', 'fabric_olive', 'wood_teak_brown'];
  for (let i = 0; i < lpMats.length; i++) {
    const tilt = 0.14 + i * 0.018;
    const zBase = 3.02 + dz + i * 0.014;
    batch.addBox(lpMats[i], 0.28, 0.28, 0.006, {
      pos: [centerX, Y0 + 0.142 * Math.cos(tilt), zBase],
      rot: [tilt, 0, 0], radius: 0.0015,
    });
  }

  // --- 二层 (y=0.44)：漫画书排 + 游戏手柄 ---
  const Y1 = shelfYs[1];
  if (bookCollector) {
    bookCollector.addWestShelfRow({
      xBack: 0.05, xFront: 0.33, yBottom: Y1,
      zStart: 2.34 + dz, zEnd: 2.86 + dz,
      minHeight: 0.17, maxHeight: 0.25, rng,
      allowStack: false, allowLean: false, maxCount: 22,
    });
  }
  {
    const gx = centerX;
    const gz = 3.02 + dz;
    const gy = Y1 + 0.020;
    batch.addBox('plastic_white', 0.10, 0.030, 0.16, { pos: [gx, gy, gz], radius: 0.012 });
    batch.addBox('metal_black', 0.06, 0.012, 0.10, { pos: [gx, gy + 0.018, gz], radius: 0.005 });
    for (const side of [-1, 1]) {
      batch.addCylinder('metal_black', 0.010, 0.010, 0.008, 12, {
        pos: [gx + side * 0.030, gy + 0.022, gz - 0.030],
        rot: [0, 0, Math.PI / 2],
      });
    }
  }

  // --- 四层 (y=1.24)：一对小芥子 + 叠放画册 ---
  const Y3 = shelfYs[3];
  const kokeshiList = [
    { z: 2.62 + dz, h: 0.105, rTop: 0.018, rBot: 0.015, headR: 0.025, bandMat: 'ceramic_amber' },
    { z: 2.70 + dz, h: 0.080, rTop: 0.015, rBot: 0.013, headR: 0.021, bandMat: 'fabric_indigo' },
  ];
  for (const k of kokeshiList) {
    const kx = centerX;
    batch.addCylinder('wood_honey', k.rTop, k.rBot, k.h, 16, { pos: [kx, Y3 + k.h / 2, k.z] });
    batch.addCylinder(k.bandMat, k.rTop + 0.001, k.rTop + 0.001, k.h * 0.24, 16, {
      pos: [kx, Y3 + k.h * 0.52, k.z],
    });
    batch.addSphere('wood_honey', k.headR, 14, 12, { pos: [kx, Y3 + k.h + k.headR * 0.82, k.z] });
    batch.addSphere('wood_teak_brown', k.headR * 1.03, 14, 10, {
      pos: [kx - 0.003, Y3 + k.h + k.headR * 0.90, k.z],
      thetaStart: 0, thetaLength: Math.PI * 0.48,
    });
  }
  if (bookCollector) {
    bookCollector.addHorizontalStack({
      x: centerX, yBottom: Y3, z: 2.86 + dz, count: 2,
      baseLength: 0.19, baseDepth: 0.15, yaw: 0.06, rng,
    });
  }
  // 浅陶碗
  batch.addCylinder('ceramic_white', 0.070, 0.045, 0.055, 20, {
    pos: [centerX, Y3 + 0.0275, 3.06 + dz],
  });

  // --- 五层 (y=1.66)：少量画册 + 小摆件 ---
  const Y4 = shelfYs[4];
  if (bookCollector) {
    bookCollector.addWestShelfRow({
      xBack: 0.05, xFront: 0.33, yBottom: Y4,
      zStart: 2.36 + dz, zEnd: 2.72 + dz,
      minHeight: 0.16, maxHeight: 0.22, rng,
      allowStack: false, allowLean: false, maxCount: 10,
    });
  }
  batch.addCylinder('ceramic_amber', 0.030, 0.038, 0.090, 16, {
    pos: [centerX, Y4 + 0.045, 2.94 + dz],
  });
  batch.addSphere('ceramic_white', 0.032, 14, 12, {
    pos: [centerX, Y4 + 0.032, 3.10 + dz],
  });

  batch.commit(group, 'ladderShelf');
  return group;
}

// =========================================================================
// 3. buildCrateStack（V3 已删除旧杉木果箱堆叠，保留空 Group 导出）
// =========================================================================
export function buildCrateStack(ctx, cfg) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_crateStack_empty';
  return group;
}
