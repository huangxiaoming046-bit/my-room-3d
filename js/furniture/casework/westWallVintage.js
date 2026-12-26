// V2 西墙三件昭和日杂成品家具（替代原通顶白书架，严格对齐《设计方案-v2.md》§3.3-A & §6.2）：
//   1. 中古斗柜（整理箪笥，深柚木 + 黑铁吊环拉手与隅金具，南侧小抽屉微拉 3.5cm）
//   2. 梯形细柱层架（中古栎木，前腿 A 字后倾 + φ16mm 细圆柱 + 无背板透墙 + 下密上疏日杂陈设）
//   3. 旧杉木果箱（印褪色砖红「青森りんご」）+ 藤编带盖筐 + 木壳真空管收音机

import { GeometryBatcher, createRNG } from './helpers.js';

// 程序化生成褪色砖红戳记「青森りんご」透明贴图（#9E3B2E 50% 透明，旧木箱印章感）
function createAppleCrateStampMaterial(THREE) {
  if (typeof document === 'undefined') {
    return new THREE.MeshStandardMaterial({
      color: 0x9e3b2e,
      transparent: true,
      opacity: 0.45,
      roughness: 0.92,
      depthWrite: false,
    });
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, 512, 256);

  // 略带磨损感的双线木箱红章边框
  g.strokeStyle = 'rgba(158, 59, 46, 0.56)';
  g.lineWidth = 6;
  g.strokeRect(22, 24, 468, 208);
  g.lineWidth = 2.5;
  g.strokeRect(32, 34, 448, 188);

  // 顶部小字「特選・津軽」
  g.fillStyle = 'rgba(158, 59, 46, 0.52)';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 26px "Yu Mincho", "Hiragino Mincho ProN", "Songti SC", serif';
  g.fillText('特 選 ・ 津 軽', 256, 72);

  // 主字「青森りんご」
  g.font = 'bold 68px "Yu Mincho", "Hiragino Mincho ProN", "Songti SC", serif';
  g.fillText('青森りんご', 256, 142);

  // 底部印章号
  g.font = '20px monospace';
  g.fillText('NO. 14   SHOWA ORCHARDS', 256, 198);

  // 模拟老印泥斑驳擦除噪点（destination-out 轻微做旧）
  g.globalCompositeOperation = 'destination-out';
  let seed = 7731;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const rx = next() * 512;
    const ry = next() * 256;
    const rw = 2 + next() * 14;
    const rh = 1 + next() * 5;
    g.fillStyle = `rgba(0,0,0,${0.18 + next() * 0.42})`;
    g.fillRect(rx, ry, rw, rh);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  return new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    opacity: 0.88,
    roughness: 0.92,
    metalness: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}

// =========================================================================
// 1. 中古斗柜（整理箪笥：x 0.02->0.40, y 0->0.88, z 1.48->2.18）
// =========================================================================
export function buildVintageChest(ctx, cfg, bookCollector) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_chest';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(33101);

  const c = cfg.chest;
  const { minX, maxX, topMaxX, minZ, maxZ, topMinZ, topMaxZ, height } = c;
  const depth = maxX - minX;         // 0.38
  const width = maxZ - minZ;         // 0.70
  const centerX = (minX + maxX) / 2; // 0.21
  const centerZ = (minZ + maxZ) / 2; // 1.83

  const plinthH = 0.06;
  const topT = 0.025; // y 0.855 -> 0.880
  const bodyBottomY = plinthH;
  const bodyTopY = height - topT;
  const bodyH = bodyTopY - bodyBottomY;
  const bodyMidY = (bodyBottomY + bodyTopY) / 2;

  // 台輪（底座，内缩 1cm，y 0->0.06）
  batch.addBox('wood_teak_brown', depth - 0.02, plinthH, width - 0.02, {
    pos: [centerX, plinthH / 2, centerZ],
    grain: 'z',
    radius: 0.003,
  });

  // 柜体外壳：左右侧板、背板、底板与上横档（前部保留内凹阴影槽使抽屉缝清晰，且南上小抽屉可真实拉出）
  const wallT = 0.018;
  // 背板
  batch.addBox('wood_teak_brown', wallT, bodyH, width, {
    pos: [minX + wallT / 2, bodyMidY, centerZ],
    grain: 'z',
    radius: 0.003,
  });
  // 北/南侧板
  batch.addBox('wood_teak_brown', depth - 0.006, bodyH, wallT, {
    pos: [minX + (depth - 0.006) / 2, bodyMidY, minZ + wallT / 2],
    grain: 'y',
    radius: 0.004,
  });
  batch.addBox('wood_teak_brown', depth - 0.006, bodyH, wallT, {
    pos: [minX + (depth - 0.006) / 2, bodyMidY, maxZ - wallT / 2],
    grain: 'y',
    radius: 0.004,
  });
  // 内部暗背箱体（避开南侧小抽屉位置，或退后到 x=0.385 以免遮挡抽屉拉出后的抽屉腔）
  batch.addBox('wood_teak_brown', depth - 0.025, bodyH - 0.16, width - wallT * 2, {
    pos: [minX + (depth - 0.025) / 2, bodyBottomY + (bodyH - 0.16) / 2, centerZ],
    grain: 'z',
    radius: 0.003,
  });
  // R1 小抽屉之间的中隔板 + 底横档
  batch.addBox('wood_teak_brown', depth - 0.02, 0.155, 0.014, {
    pos: [minX + (depth - 0.02) / 2, 0.77, 1.83],
    grain: 'y',
    radius: 0.003,
  });
  batch.addBox('wood_teak_brown', depth - 0.02, 0.012, width - wallT * 2, {
    pos: [minX + (depth - 0.02) / 2, 0.695, centerZ],
    grain: 'z',
    radius: 0.002,
  });

  // 天板（前出 1.5cm 到 x=0.415，两侧各出 1.5cm 到 z=1.465..2.195，面取り倒角 6mm）
  const topD = topMaxX - minX; // 0.395
  const topW = topMaxZ - topMinZ; // 0.73
  batch.addBox('wood_teak_brown', topD, topT, topW, {
    pos: [minX + topD / 2, height - topT / 2, (topMinZ + topMaxZ) / 2],
    grain: 'z',
    radius: 0.006,
  });

  // 辅助：黑铁吊环拉手（7×3.5cm 背板 + 铆钉 + φ5cm 下垂铁环）
  const addIronRingPull = (frontX, cy, cz) => {
    // 背板（沿 Z 宽 7cm，沿 Y 高 3.5cm，厚 4mm）
    batch.addBox('metal_black', 0.004, 0.035, 0.070, {
      pos: [frontX + 0.002, cy, cz],
      radius: 0.002,
    });
    // 两颗小铆钉点缀
    for (const dz of [-0.024, 0.024]) {
      batch.addCylinder('metal_black', 0.003, 0.003, 0.005, 8, {
        pos: [frontX + 0.004, cy, cz + dz],
        rot: [0, 0, Math.PI / 2],
      });
    }
    // 中央环座
    batch.addCylinder('metal_black', 0.0065, 0.0075, 0.010, 12, {
      pos: [frontX + 0.006, cy + 0.004, cz],
      rot: [0, 0, Math.PI / 2],
    });
    // 下垂吊环（φ5cm -> radius 0.025，略微前倾自然垂挂）
    batch.addTorus('metal_black', 0.024, 0.0032, 8, 22, {
      pos: [frontX + 0.011, cy - 0.015, cz],
      rot: [0, Math.PI / 2, -0.14],
    });
  };

  // 天板前两角 L 形黑铁隅金具（5cm 经典箪笥包角）
  for (const side of [-1, 1]) {
    const cornerZ = side < 0 ? topMinZ : topMaxZ;
    const zSign = side < 0 ? 1 : -1;
    // 前沿 L 边
    batch.addBox('metal_black', 0.004, topT + 0.002, 0.050, {
      pos: [topMaxX + 0.001, height - topT / 2, cornerZ + zSign * 0.025],
      radius: 0.0015,
    });
    // 侧沿 L 边
    batch.addBox('metal_black', 0.050, topT + 0.002, 0.004, {
      pos: [topMaxX - 0.025, height - topT / 2, cornerZ - zSign * 0.001],
      radius: 0.0015,
    });
    // 顶面折边
    batch.addBox('metal_black', 0.022, 0.003, 0.050, {
      pos: [topMaxX - 0.011, height + 0.001, cornerZ + zSign * 0.025],
      radius: 0.001,
    });
    batch.addBox('metal_black', 0.050, 0.003, 0.022, {
      pos: [topMaxX - 0.025, height + 0.001, cornerZ + zSign * 0.011],
      radius: 0.001,
    });
    // 柜身下角黑铁小隅金具（呼应顶部五金，强化昭和箪笥韵味）
    batch.addBox('metal_black', 0.004, 0.044, 0.044, {
      pos: [maxX - 0.001, bodyBottomY + 0.024, (side < 0 ? minZ : maxZ) + zSign * 0.022],
      radius: 0.0015,
    });
  }

  // --- 抽屉排布（上小下大，前平面 x=0.405） ---
  const panelT = 0.016;
  const closedFrontX = 0.405;
  const closedCenterX = closedFrontX - panelT / 2;

  // R1 北侧小抽屉（闭合）：y 0.700->0.840, z 1.495->1.825
  batch.addBox('wood_teak_brown', panelT, 0.140, 0.330, {
    pos: [closedCenterX, 0.770, 1.660],
    grain: 'z',
    radius: 0.004,
  });
  addIronRingPull(closedFrontX, 0.770, 1.660);

  // R1 南侧小抽屉（拉出 3.5cm 制造生活痕迹！含完整真实侧板与底板）：y 0.700->0.840, z 1.835->2.165
  const pullOut = 0.035;
  const openFrontX = closedFrontX + pullOut;
  const r1SouthMidZ = 2.000;
  const r1SouthW = 0.330;
  const r1SouthH = 0.140;
  // 面板
  batch.addBox('wood_teak_brown', panelT, r1SouthH, r1SouthW, {
    pos: [openFrontX - panelT / 2, 0.770, r1SouthMidZ],
    grain: 'z',
    radius: 0.004,
  });
  // 拉出抽屉的左右侧帮与底板（略低矮内缩，露出抽屉内侧老杉木/桐木感）
  const boxD = 0.24;
  const boxX = openFrontX - panelT - boxD / 2;
  for (const side of [-1, 1]) {
    batch.addBox('wood_aged_cedar', boxD, r1SouthH - 0.022, 0.011, {
      pos: [boxX, 0.764, r1SouthMidZ + side * (r1SouthW / 2 - 0.010)],
      grain: 'x',
      radius: 0.002,
    });
  }
  batch.addBox('wood_aged_cedar', boxD, 0.010, r1SouthW - 0.022, {
    pos: [boxX, 0.708, r1SouthMidZ],
    grain: 'z',
    radius: 0.002,
  });
  // 抽屉内露出一角牛皮纸记事本，拉开更真实
  batch.addBox('paper_kraft', 0.12, 0.012, 0.18, {
    pos: [openFrontX - 0.08, 0.720, r1SouthMidZ - 0.02],
    rot: [0, 0.08, 0],
    radius: 0.002,
  });
  addIronRingPull(openFrontX, 0.770, r1SouthMidZ);

  // R2 / R3 / R4 三个长抽屉（上小下大：高 0.165 / 0.185 / 0.250）
  const longDrawers = [
    { y0: 0.525, y1: 0.690 },
    { y0: 0.330, y1: 0.515 },
    { y0: 0.070, y1: 0.320 },
  ];
  for (const d of longDrawers) {
    const dh = d.y1 - d.y0;
    const dy = (d.y0 + d.y1) / 2;
    batch.addBox('wood_teak_brown', panelT, dh, 0.670, {
      pos: [closedCenterX, dy, centerZ],
      grain: 'z',
      radius: 0.004,
    });
    addIronRingPull(closedFrontX, dy, 1.66);
    addIronRingPull(closedFrontX, dy, 2.00);
  }

  // 斗柜顶面两本平放旧书（z 1.92->2.06，顶面精确到 y=0.94 供 softgoods 放飴釉小杯）
  if (bookCollector) {
    bookCollector.addHorizontalStack({
      x: 0.22,
      yBottom: height,
      z: 1.99,
      count: 2,
      baseLength: 0.15,
      baseDepth: 0.21,
      yaw: 0.06,
      rng,
      exactTotalHeight: 0.060,
    });
  }

  batch.commit(group, 'chest');
  return group;
}

// =========================================================================
// 2. 中古栎木梯形细柱层架（x 0.02->0.41, y 0->1.70, z 2.22->3.02，参考 6ef79…jpg）
// =========================================================================
export function buildLadderShelf(ctx, cfg, bookCollector) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_ladderShelf';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(33202);

  const ls = cfg.ladderShelf;
  const { minZ, maxZ, height, shelfYs, shelfFrontXs } = ls;
  const centerZ = (minZ + maxZ) / 2; // 2.62
  const legH = 1.678;

  // 辅助：放置从点 p0 到点 p1 的圆柱或方柱
  const addSegmentBetween = (matKey, p0, p1, radius, isBox = false, boxSize = 0.030) => {
    const v0 = new THREE.Vector3(p0[0], p0[1], p0[2]);
    const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
    const dir = new THREE.Vector3().subVectors(v1, v0);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(v0, v1).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const mat4 = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
    if (isBox) {
      batch.addBox(matKey, boxSize, len, boxSize, { matrix: mat4, grain: 'y', radius: 0.005 });
    } else {
      batch.addCylinder(matKey, radius, radius, len, 12, { matrix: mat4 });
    }
  };

  // 后腿 ×2（贴墙竖直，x 0.025->0.055，中心 x=0.040）与前腿 ×2（A 字后倾，脚中心 0.385 -> 顶中心 0.250）
  const legZs = [2.255, 2.985];
  const rearX = 0.040;
  const frontXBot = 0.385;
  const frontXTop = 0.250;
  const frontXAtY = (y) => frontXBot + ((frontXTop - frontXBot) / legH) * y;

  for (const lz of legZs) {
    // 后立柱（竖直 30×30mm 圆角）
    batch.addBox('wood_oak_natural', 0.030, legH, 0.030, {
      pos: [rearX, legH / 2, lz],
      grain: 'y',
      radius: 0.005,
    });
    // 前立柱（明显 A 字后倾，底 0.385 -> 顶 0.250）
    addSegmentBetween('wood_oak_natural', [frontXBot, 0.004, lz], [frontXTop, legH, lz], 0.015, true, 0.030);

    // 每侧 3 根 φ16mm 细圆柱（位于前后腿间 1/4、1/2、3/4 处，y 0.12->1.678，扇形呼应梯形轮廓）
    const yStart = 0.12;
    const yEnd = legH;
    for (const t of [0.25, 0.5, 0.75]) {
      const xb = rearX + (frontXAtY(yStart) - rearX) * t;
      const xt = rearX + (frontXAtY(yEnd) - rearX) * t;
      addSegmentBetween('wood_oak_natural', [xb, yStart, lz], [xt, yEnd, lz], 0.008, false);
    }

    // 每层侧面承重横档（连接前后腿）
    for (let i = 0; i < shelfYs.length; i++) {
      const sy = shelfYs[i] - 0.022;
      const fx = frontXAtY(sy);
      const barLen = fx - rearX;
      batch.addBox('wood_oak_natural', barLen, 0.020, 0.020, {
        pos: [rearX + barLen / 2, sy - 0.008, lz],
        grain: 'x',
        radius: 0.003,
      });
    }
  }

  // 4 块层板 S0/S1/S2/S3（厚 2.2cm，顶面 y=0.12/0.50/0.88/1.26，前缘随前腿斜线内收）
  const shelfT = 0.022;
  const shelfW = 2.995 - 2.245; // 0.75
  for (let i = 0; i < shelfYs.length; i++) {
    const sy = shelfYs[i];
    const fx = shelfFrontXs[i];
    const d = fx - 0.030;
    batch.addBox('wood_oak_natural', d, shelfT, shelfW, {
      pos: [0.030 + d / 2, sy - shelfT / 2, centerZ],
      grain: 'z',
      radius: 0.0045,
    });
  }

  // 顶板（y 1.678->1.700，x 0.02->0.28，z 2.22->3.02 两端各出 2cm）
  batch.addBox('wood_oak_natural', 0.26, 0.022, maxZ - minZ, {
    pos: [0.02 + 0.13, height - 0.011, centerZ],
    grain: 'z',
    radius: 0.005,
  });

  // --- 层架昭和日杂陈设（下密上疏，每层留白 ≥ 30%，零白色塑料盒，见 §6.2） ---
  const [Y0, Y1, Y2, Y3] = shelfYs; // 0.12, 0.50, 0.88, 1.26

  // S0 (y=0.12, ~85%): 3 本大开本画册平放 + 藤编筐 + 几张黑胶斜靠
  if (bookCollector) {
    bookCollector.addHorizontalStack({
      x: 0.21,
      yBottom: Y0,
      z: 2.38,
      count: 3,
      baseLength: 0.25,
      baseDepth: 0.28,
      yaw: 0.04,
      rng,
    });
  }
  // 藤编筐（0.28深 × 0.22高 × 0.30宽）
  batch.addBox('rattan_weave', 0.28, 0.21, 0.29, {
    pos: [0.21, Y0 + 0.105, 2.67],
    radius: 0.014,
  });
  batch.addBox('rattan_weave', 0.288, 0.018, 0.298, {
    pos: [0.21, Y0 + 0.205, 2.67],
    radius: 0.007,
  });
  // 5 张复古黑胶唱片斜靠南端细柱（牛皮/藍染/橄榄/柚木色封套）
  const lpMats = ['paper_kraft', 'fabric_indigo', 'wood_honey', 'fabric_olive', 'wood_teak_brown'];
  for (let i = 0; i < lpMats.length; i++) {
    const tilt = 0.14 + i * 0.018;
    const zBase = 2.86 + i * 0.016;
    batch.addBox(lpMats[i], 0.305, 0.305, 0.006, {
      pos: [0.21, Y0 + 0.152 * Math.cos(tilt), zBase],
      rot: [tilt, 0, 0],
      radius: 0.0015,
    });
  }

  // S1 (y=0.50, ~70%): 一排竖放旧书（约 22 本）+ 黄铜书立 + 1 件白瓷小物（右侧留白呼吸）
  let bookEndZ = 2.74;
  if (bookCollector) {
    bookEndZ = bookCollector.addWestShelfRow({
      xBack: 0.05,
      xFront: 0.33,
      yBottom: Y1,
      zStart: 2.27,
      zEnd: 2.74,
      minHeight: 0.17,
      maxHeight: 0.26,
      rng,
      allowStack: false,
      allowLean: false,
      maxCount: 23,
    });
  }
  // L 形复古黄铜书立（紧靠书排南端）
  const beZ = Math.min(2.76, bookEndZ + 0.008);
  batch.addBox('metal_brass', 0.13, 0.145, 0.004, { pos: [0.20, Y1 + 0.073, beZ], radius: 0.001 });
  batch.addBox('metal_brass', 0.13, 0.004, 0.065, { pos: [0.20, Y1 + 0.002, beZ + 0.032], radius: 0.001 });
  // 1 件小巧白瓷壶/器皿（右侧留白区 z ≈ 2.89）
  batch.addSphere('ceramic_white', 0.044, 16, 12, {
    pos: [0.20, Y1 + 0.044, 2.89],
    scale: [1.0, 1.12, 1.0],
  });
  batch.addCylinder('ceramic_white', 0.020, 0.026, 0.038, 14, {
    pos: [0.20, Y1 + 0.102, 2.89],
  });

  // S2 (y=0.88, ~50%): V1 复古双反相机（改黄铜镜环）+ 唯一 1 个小亚克力手办盒（南侧留空给 softgoods 多肉盆）
  {
    // 复古双反相机（z = 2.38）
    const cx = 0.19;
    const cz = 2.38;
    batch.addBox('metal_black', 0.095, 0.155, 0.095, { pos: [cx, Y2 + 0.0775, cz], radius: 0.006 });
    batch.addBox('metal_brass', 0.099, 0.012, 0.099, { pos: [cx, Y2 + 0.156, cz], radius: 0.003 });
    batch.addBox('metal_black', 0.080, 0.042, 0.080, { pos: [cx, Y2 + 0.180, cz], radius: 0.004 });
    for (const ly of [0.056, 0.114]) {
      batch.addCylinder('metal_brass', 0.024, 0.025, 0.022, 16, {
        pos: [cx + 0.050, Y2 + ly, cz],
        rot: [0, 0, Math.PI / 2],
      });
      batch.addCylinder('screen_black', 0.018, 0.018, 0.007, 14, {
        pos: [cx + 0.061, Y2 + ly, cz],
        rot: [0, 0, Math.PI / 2],
      });
    }
    batch.addCylinder('metal_brass', 0.013, 0.013, 0.014, 12, {
      pos: [cx, Y2 + 0.086, cz + 0.052],
      rot: [Math.PI / 2, 0, 0],
    });
  }
  {
    // 唯一 1 个小亚克力手办展示盒（z = 2.66，0.20深 × 0.22高 × 0.25宽，栎木底座）
    const bx = 0.18;
    const bz = 2.65;
    const bD = 0.20;
    const bH = 0.22;
    const bW = 0.25;
    batch.addBox('wood_oak_natural', bD, 0.012, bW, { pos: [bx, Y2 + 0.006, bz], radius: 0.003 });
    const t = 0.0035;
    batch.addBox('glass_clear', t, bH, bW, { pos: [bx + bD / 2, Y2 + bH / 2 + 0.01, bz], radius: 0.001 });
    batch.addBox('glass_clear', bD, t, bW, { pos: [bx, Y2 + bH + 0.01, bz], radius: 0.001 });
    batch.addBox('glass_clear', bD, bH, t, { pos: [bx, Y2 + bH / 2 + 0.01, bz - bW / 2], radius: 0.001 });
    batch.addBox('glass_clear', bD, bH, t, { pos: [bx, Y2 + bH / 2 + 0.01, bz + bW / 2], radius: 0.001 });

    // 盒内 2 只精致小潮玩：分叉鹿角小鹿 + 圆润白团子
    const fy = Y2 + 0.012;
    const dz = bz - 0.055;
    batch.addGeo('fabric_indigo', new THREE.CapsuleGeometry(0.025, 0.030, 5, 10), { pos: [bx, fy + 0.044, dz], uvOffset: false });
    batch.addSphere('wood_honey', 0.034, 14, 10, { pos: [bx, fy + 0.098, dz] });
    for (const side of [-1, 1]) {
      batch.addCylinder('wood_teak_brown', 0.0035, 0.0045, 0.046, 8, {
        pos: [bx, fy + 0.144, dz + side * 0.018],
        rot: [side * -0.32, 0, 0],
      });
      batch.addSphere('metal_black', 0.004, 8, 8, { pos: [bx + 0.031, fy + 0.104, dz + side * 0.013] });
    }
    const mz = bz + 0.055;
    batch.addSphere('ceramic_white', 0.045, 14, 12, { pos: [bx, fy + 0.042, mz], scale: [0.92, 0.96, 1.04] });
    for (const side of [-1, 1]) {
      batch.addSphere('metal_black', 0.004, 8, 8, { pos: [bx + 0.038, fy + 0.054, mz + side * 0.014] });
    }
  }

  // S3 (y=1.26, ~40%): 3 本平放旧书 + 一对传统木质小芥子人偶（こけし）+ 复古黄铜烛台
  if (bookCollector) {
    bookCollector.addHorizontalStack({
      x: 0.17,
      yBottom: Y3,
      z: 2.39,
      count: 3,
      baseLength: 0.19,
      baseDepth: 0.15,
      yaw: 0.08,
      rng,
    });
  }
  // 一对传统木质小芥子（高低错落，z=2.62 & 2.69）
  const kokeshiList = [
    { z: 2.61, h: 0.115, rTop: 0.019, rBot: 0.016, headR: 0.027, bandMat: 'ceramic_amber' },
    { z: 2.69, h: 0.085, rTop: 0.016, rBot: 0.014, headR: 0.022, bandMat: 'fabric_indigo' },
  ];
  for (const k of kokeshiList) {
    const kx = 0.18;
    batch.addCylinder('wood_honey', k.rTop, k.rBot, k.h, 16, { pos: [kx, Y3 + k.h / 2, k.z] });
    batch.addCylinder(k.bandMat, k.rTop + 0.001, k.rTop + 0.001, k.h * 0.24, 16, { pos: [kx, Y3 + k.h * 0.52, k.z] });
    batch.addSphere('wood_honey', k.headR, 14, 12, { pos: [kx, Y3 + k.h + k.headR * 0.82, k.z] });
    // 齐刘海黑木发顶
    batch.addSphere('wood_teak_brown', k.headR * 1.03, 14, 10, {
      pos: [kx - 0.003, Y3 + k.h + k.headR * 0.90, k.z],
      thetaStart: 0,
      thetaLength: Math.PI * 0.48,
    });
  }
  // 复古黄铜烛台（z = 2.86）
  {
    const cx = 0.18;
    const cz = 2.86;
    batch.addCylinder('metal_brass', 0.044, 0.048, 0.009, 18, { pos: [cx, Y3 + 0.0045, cz] });
    batch.addTorus('metal_brass', 0.016, 0.003, 8, 14, { pos: [cx, Y3 + 0.018, cz + 0.044], rot: [0, Math.PI / 2, 0] });
    batch.addCylinder('metal_brass', 0.007, 0.011, 0.11, 14, { pos: [cx, Y3 + 0.062, cz] });
    batch.addCylinder('metal_brass', 0.020, 0.014, 0.024, 14, { pos: [cx, Y3 + 0.125, cz] });
    // 暖旧白短蜡烛
    batch.addCylinder('washi_paper', 0.010, 0.010, 0.075, 12, { pos: [cx, Y3 + 0.165, cz] });
  }

  // 顶板 (y=1.70, ~30%): 北侧小木抽屉盒（0.12深×0.10高×0.18宽），南侧 z=2.70..2.98 完整留空给 softgoods 干花瓶！
  {
    const bx = 0.15;
    const bz = 2.40;
    const bw = 0.18;
    const bh = 0.10;
    const bd = 0.12;
    batch.addBox('wood_teak_brown', bd, bh, bw, { pos: [bx, height + bh / 2, bz], grain: 'z', radius: 0.004 });
    // 双层小抽屉面板 + 黄铜小拉钮
    for (const dy of [0.026, 0.074]) {
      batch.addBox('wood_golden_teak', 0.010, 0.040, bw - 0.018, {
        pos: [bx + bd / 2 + 0.002, height + dy, bz],
        grain: 'z',
        radius: 0.0025,
      });
      batch.addSphere('metal_brass', 0.006, 10, 8, {
        pos: [bx + bd / 2 + 0.010, height + dy, bz],
      });
    }
  }

  batch.commit(group, 'ladderShelf');
  return group;
}

// =========================================================================
// 3. 旧杉木果箱堆叠（C1 果箱 + C2 藤编带盖筐 + C3 木壳真空管收音机）
//    x 0.02->0.40, y 0->0.72, z 3.06->3.66
// =========================================================================
export function buildCrateStack(ctx, cfg, bookCollector) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_crateStack';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(33303);

  const cs = cfg.crateStack;
  const { minZ, maxZ } = cs; // 3.06 -> 3.66

  // --- C1: 旧杉木果箱（x 0.02->0.38, y 0->0.30, z 3.06->3.66，开口朝 +X 屋内） ---
  const cX0 = 0.02;
  const cX1 = 0.38;
  const cD = cX1 - cX0;          // 0.36
  const cW = maxZ - minZ;        // 0.60
  const cH = 0.30;
  const cMidX = (cX0 + cX1) / 2; // 0.20
  const cMidZ = (minZ + maxZ) / 2; // 3.36
  const slatT = 0.015;

  // 顶板与底板（各由 3 条宽 11cm 的旧杉木板带 1cm 透气缝组成，板厚 1.5cm）
  const plankXOffsets = [-0.122, 0.0, 0.122];
  for (const py of [slatT / 2, cH - slatT / 2]) {
    for (const px of plankXOffsets) {
      batch.addBox('wood_aged_cedar', 0.112, slatT, cW, {
        pos: [cMidX + px, py, cMidZ],
        grain: 'z',
        radius: 0.003,
      });
    }
  }
  // 北、南两侧立面（各由 3 条横向板带缝构成，经典日式果箱条板结构）
  const sidePlankYs = [0.052, 0.150, 0.248];
  for (const sz of [minZ + slatT / 2, maxZ - slatT / 2]) {
    for (const py of sidePlankYs) {
      batch.addBox('wood_aged_cedar', cD, 0.088, slatT, {
        pos: [cMidX, py, sz],
        grain: 'x',
        radius: 0.003,
      });
    }
  }
  // 背板（靠西墙，3 条横板带缝）
  for (const py of sidePlankYs) {
    batch.addBox('wood_aged_cedar', slatT, 0.088, cW - slatT * 2, {
      pos: [cX0 + slatT / 2, py, cMidZ],
      grain: 'z',
      radius: 0.003,
    });
  }
  // 4 根内部竖向加固角柱（苹果木箱标志性内角木条）
  for (const cx of [cX0 + 0.028, cX1 - 0.020]) {
    for (const cz of [minZ + 0.028, maxZ - 0.028]) {
      batch.addBox('wood_aged_cedar', 0.024, cH - slatT * 2, 0.024, {
        pos: [cx, cH / 2, cz],
        grain: 'y',
        radius: 0.0025,
      });
    }
  }

  // 外侧褪色砖红戳记「青森りんご」（印于朝向房间的北端面中条板 y=0.150 上，不悬空跨越板缝）
  const stampMat = createAppleCrateStampMaterial(THREE);
  const stampGeo = new THREE.PlaneGeometry(0.24, 0.078);
  stampGeo.rotateY(Math.PI); // 朝向 -Z（北侧缝隙/门口方向可见）
  const stampMesh = new THREE.Mesh(stampGeo, stampMat);
  stampMesh.name = 'crate_aomori_stamp';
  stampMesh.position.set(cMidX, 0.150, minZ - 0.0012);
  group.add(stampMesh);

  // 同步在果箱内背板中条板上印一处更浅的批次章（正对西墙观看时也能读出旧果箱韵味）
  const innerStampGeo = new THREE.PlaneGeometry(0.24, 0.078);
  innerStampGeo.rotateY(Math.PI / 2); // 朝向 +X
  const innerStampMesh = new THREE.Mesh(innerStampGeo, stampMat);
  innerStampMesh.name = 'crate_aomori_stamp_inner';
  innerStampMesh.position.set(cX0 + slatT + 0.0012, 0.150, cMidZ + 0.12);
  group.add(innerStampMesh);

  // 果箱内部北半侧塞 6 本旧杂志/画册（南半侧留给 softgoods 放折好的藍染/条纹毯露出一角）
  if (bookCollector) {
    bookCollector.addWestShelfRow({
      xBack: 0.05,
      xFront: 0.34,
      yBottom: slatT,
      zStart: minZ + 0.045,
      zEnd: minZ + 0.27,
      minHeight: 0.20,
      maxHeight: 0.25,
      rng,
      allowStack: false,
      allowLean: true,
      maxCount: 7,
    });
  }

  // --- C2: 藤编带盖筐（x 0.04->0.37, y 0.30->0.52, z 3.10->3.56，rotY +3°） ---
  {
    const bMidX = 0.205;
    const bMidZ = 3.33;
    const bD = 0.33;
    const bW = 0.46;
    const bH = 0.22;
    const rotY = (3 * Math.PI) / 180; // +3°

    // 筐身
    batch.addBox('rattan_weave', bD - 0.014, bH - 0.032, bW - 0.014, {
      pos: [bMidX, 0.30 + (bH - 0.032) / 2, bMidZ],
      rot: [0, rotY, 0],
      radius: 0.016,
    });
    // 扣盖（略宽于筐身，顶面平整坐落在 y=0.52 承托收音机）
    batch.addBox('rattan_weave', bD, 0.036, bW, {
      pos: [bMidX, 0.52 - 0.018, bMidZ],
      rot: [0, rotY, 0],
      radius: 0.010,
    });
    // 正面小皮扣带（干邑旧皮 + 黄铜扣钉）
    const frontX = bMidX + (bD / 2) * Math.cos(rotY);
    const frontZ = bMidZ - (bD / 2) * Math.sin(rotY);
    batch.addBox('leather_cognac', 0.008, 0.055, 0.022, {
      pos: [frontX + 0.002, 0.485, frontZ],
      rot: [0, rotY, 0],
      radius: 0.002,
    });
    batch.addSphere('metal_brass', 0.005, 10, 8, {
      pos: [frontX + 0.007, 0.474, frontZ],
    });
  }

  // --- C3: 昭和木壳真空管收音机（x 0.08->0.27, y 0.52->0.72, z 3.16->3.48，朝向 +X） ---
  {
    const rx0 = 0.08;
    const rx1 = 0.27;
    const rz0 = 3.16;
    const rz1 = 3.48;
    const rD = rx1 - rx0;          // 0.19
    const rW = rz1 - rz0;          // 0.32
    const rH = 0.192;              // 含 8mm 小垫脚总高 0.20 (y 0.52->0.72)
    const rMidX = (rx0 + rx1) / 2; // 0.175
    const rMidZ = (rz0 + rz1) / 2; // 3.32
    const baseY = 0.52;

    // 4 颗矮橡胶/黑木支脚（8mm，牢牢坐实在藤盖 y=0.52 上）
    for (const dx of [-0.065, 0.065]) {
      for (const dz of [-0.125, 0.125]) {
        batch.addCylinder('wood_teak_brown', 0.012, 0.010, 0.008, 12, {
          pos: [rMidX + dx, baseY + 0.004, rMidZ + dz],
        });
      }
    }

    // 复古圆角深柚木机壳
    batch.addBox('wood_teak_brown', rD, rH, rW, {
      pos: [rMidX, baseY + 0.008 + rH / 2, rMidZ],
      grain: 'z',
      radius: 0.012,
    });

    // 正面左侧（北侧）复古燕麦色织物喇叭布罩 + 3 条黄铜细格栅
    const faceX = rx1;
    batch.addBox('fabric_linen_oat', 0.006, 0.128, 0.155, {
      pos: [faceX - 0.001, baseY + 0.118, rMidZ - 0.056],
      radius: 0.003,
    });
    batch.addFrame('metal_brass', 0.162, 0.136, 0.007, 0.005, {
      pos: [faceX + 0.001, baseY + 0.118, rMidZ - 0.056],
      faceAxis: 'x',
      radius: 0.0015,
    });
    for (const dy of [-0.032, 0.0, 0.032]) {
      batch.addBox('metal_brass', 0.004, 0.004, 0.152, {
        pos: [faceX + 0.003, baseY + 0.118 + dy, rMidZ - 0.056],
        radius: 0.001,
      });
    }

    // 正面右侧（南侧）调频玻璃刻度窗（暖纸底 + 黄铜框 + 砖红指针 + 透明玻璃片）
    const dialZ = rMidZ + 0.082;
    const dialY = baseY + 0.132;
    batch.addBox('washi_paper', 0.004, 0.072, 0.092, {
      pos: [faceX - 0.001, dialY, dialZ],
      radius: 0.002,
    });
    batch.addBox('metal_black', 0.005, 0.003, 0.074, {
      pos: [faceX + 0.001, dialY + 0.008, dialZ],
      radius: 0.001,
    });
    batch.addBox('ceramic_amber', 0.005, 0.052, 0.003, {
      pos: [faceX + 0.002, dialY, dialZ + 0.012],
      radius: 0.001,
    });
    batch.addFrame('metal_brass', 0.100, 0.080, 0.008, 0.005, {
      pos: [faceX + 0.002, dialY, dialZ],
      faceAxis: 'x',
      radius: 0.0015,
    });
    batch.addBox('glass_clear', 0.003, 0.072, 0.092, {
      pos: [faceX + 0.004, dialY, dialZ],
      radius: 0.001,
    });

    // 底部 3 颗复古车制黄铜旋钮
    for (const kz of [rMidZ - 0.085, rMidZ + 0.055, rMidZ + 0.108]) {
      batch.addCylinder('metal_brass', 0.013, 0.015, 0.016, 16, {
        pos: [faceX + 0.006, baseY + 0.046, kz],
        rot: [0, 0, Math.PI / 2],
      });
    }
  }

  batch.commit(group, 'crateStack');
  return group;
}
