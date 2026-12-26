// V2 东墙和洋折衷衣柜（高 1.80m 去天袋，下 2 抽屉 + 上 2 扇和纸襖 + 复古黄铜五金，严格按 §3.3-B）与床头柜

import { GeometryBatcher, createRNG } from './helpers.js';

export function buildWardrobe(ctx, cfg) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_wardrobe';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(80822);

  const w = cfg.wardrobe;
  const { minX, maxX, minZ, maxZ, height } = w; // x 2.17->2.75, y 0->1.80, z 3.035->4.345
  const centerZ = (minZ + maxZ) / 2; // 3.690

  // =========================================================================
  // 1. 和洋衣柜本体（台輪 + 金柚木侧板/背板 + 中框 + 鴨居上框 + 天板）
  // =========================================================================
  // 台輪（内缩底座：x 2.20->2.73, y 0->0.06, z 3.07->4.32，柚木棕）
  batch.addBox('wood_teak_brown', 0.53, 0.06, 1.25, {
    pos: [2.465, 0.03, 3.695],
    grain: 'z',
    radius: 0.003,
  });

  // 北侧板 & 南侧板（厚 2.2cm：x 2.19->2.75, y 0.06->1.76，金柚木，联动面板木色切换）
  const bodyH = 1.70; // 0.06 -> 1.76
  const bodyMidY = 0.91;
  batch.addBox('wood_golden_teak', 0.56, bodyH, 0.022, {
    pos: [2.47, bodyMidY, 3.061], // 3.050 -> 3.072
    grain: 'y',
    radius: 0.004,
  });
  batch.addBox('wood_golden_teak', 0.56, bodyH, 0.022, {
    pos: [2.47, bodyMidY, 4.329], // 4.318 -> 4.340
    grain: 'y',
    radius: 0.004,
  });

  // 背板（x 2.73->2.75, y 0.06->1.76, z 3.072->4.318，金柚木）+ 内壁和纸衬板（开门不黑洞）
  const innerW = 4.318 - 3.072; // 1.246
  const innerMidZ = (3.072 + 4.318) / 2; // 3.695
  batch.addBox('wood_golden_teak', 0.020, bodyH, innerW, {
    pos: [2.74, bodyMidY, innerMidZ],
    grain: 'y',
    radius: 0.003,
  });
  batch.addBox('washi_paper', 0.006, 1.15, innerW - 0.012, {
    pos: [2.726, 1.145, innerMidZ],
    grain: 'y',
    radius: 0.001,
  });

  // 底部抽屉箱体背衬（x 2.21->2.73, y 0.06->0.54，防抽屉缝漏光）
  batch.addBox('wood_teak_brown', 0.52, 0.48, innerW - 0.004, {
    pos: [2.47, 0.30, innerMidZ],
    grain: 'z',
    radius: 0.003,
  });

  // 下部 2 只大抽屉面板 D1 / D2（前平面 x = 2.19，厚 2cm，金柚木）
  // D1: y 0.075 -> 0.300; D2: y 0.315 -> 0.540; z 3.080 -> 4.310
  const drawerW = 4.310 - 3.080; // 1.230
  const drawers = [
    { id: 'D1', y0: 0.075, y1: 0.300, hasLock: false },
    { id: 'D2', y0: 0.315, y1: 0.540, hasLock: true },
  ];

  // 辅助：复古黄铜吊环拉手（和洋折衷温润旧铜，朝 -X）
  const addBrassRingPull = (frontX, cy, cz) => {
    // 圆形雕花感底片
    batch.addCylinder('metal_brass', 0.022, 0.024, 0.005, 18, {
      pos: [frontX - 0.002, cy, cz],
      rot: [0, 0, Math.PI / 2],
    });
    // 环座小鼻
    batch.addCylinder('metal_brass', 0.006, 0.007, 0.010, 12, {
      pos: [frontX - 0.006, cy + 0.004, cz],
      rot: [0, 0, Math.PI / 2],
    });
    // 下垂复古黄铜环（φ5cm）
    batch.addTorus('metal_brass', 0.024, 0.0032, 8, 22, {
      pos: [frontX - 0.011, cy - 0.015, cz],
      rot: [0, Math.PI / 2, 0.14],
    });
  };

  for (const d of drawers) {
    const dh = d.y1 - d.y0; // 0.225
    const dy = (d.y0 + d.y1) / 2;
    batch.addBox('wood_golden_teak', 0.020, dh, drawerW, {
      pos: [2.20, dy, innerMidZ],
      grain: 'z',
      radius: 0.004,
    });
    // 两侧黄铜吊环（z = 3.40 / 3.99）
    addBrassRingPull(2.19, dy, 3.40);
    addBrassRingPull(2.19, dy, 3.99);

    // D2 中央复古黄铜锁片（錠前，z = 3.695）
    if (d.hasLock) {
      batch.addBox('metal_brass', 0.005, 0.056, 0.044, {
        pos: [2.188, dy, 3.695],
        radius: 0.0025,
      });
      // 锁孔细节（深木影槽，保持整柜单一黄铜金属）
      batch.addCylinder('wood_teak_brown', 0.005, 0.005, 0.006, 10, {
        pos: [2.185, dy + 0.008, 3.695],
        rot: [0, 0, Math.PI / 2],
      });
      batch.addBox('wood_teak_brown', 0.006, 0.014, 0.004, {
        pos: [2.185, dy - 0.003, 3.695],
        radius: 0.001,
      });
    }
  }

  // 中框（y 0.540->0.570，前条柚木棕 + 内部整块承重底板 + 双滑槽敷居）
  batch.addBox('wood_teak_brown', 0.048, 0.030, innerW, {
    pos: [2.214, 0.555, innerMidZ],
    grain: 'z',
    radius: 0.003,
  });
  batch.addBox('wood_golden_teak', 0.495, 0.026, innerW, {
    pos: [2.482, 0.557, innerMidZ],
    grain: 'z',
    radius: 0.003,
  });
  // 敷居滑轨细凸棱（y 0.570->0.585）
  for (const rx of [2.188, 2.210, 2.232]) {
    batch.addBox('wood_teak_brown', 0.005, 0.010, innerW, {
      pos: [rx, 0.574, innerMidZ],
      grain: 'z',
      radius: 0.001,
    });
  }

  // 上框（鴨居：x 2.19->2.23, y 1.715->1.760, z 3.072->4.318，柚木棕）
  batch.addBox('wood_teak_brown', 0.042, 0.045, innerW, {
    pos: [2.211, 1.7375, innerMidZ],
    grain: 'z',
    radius: 0.003,
  });
  // 柜内顶板封口（x 2.23->2.73, y 1.735->1.760）
  batch.addBox('wood_golden_teak', 0.50, 0.024, innerW, {
    pos: [2.48, 1.748, innerMidZ],
    grain: 'z',
    radius: 0.003,
  });

  // 天板（x 2.170->2.750 前出 2cm，y 1.760->1.800，z 3.035->4.345，面取り倒角 6mm）
  // 顶面精确为 y = 1.800，距离長押下沿 y=1.905 留出 10.5cm 呼吸白墙！
  batch.addBox('wood_teak_brown', maxX - minX, 0.040, maxZ - minZ, {
    pos: [(minX + maxX) / 2, height - 0.020, centerZ],
    grain: 'z',
    radius: 0.006,
  });

  // =========================================================================
  // 2. 上部两扇和纸襖推拉门（y 0.585->1.715，细柚木棕框 2.2cm + 和纸芯 + 黄铜引手）
  // =========================================================================
  const addFusumaLeaf = ({ xMin, xMax, zMin, zMax, pullZ }) => {
    const thick = xMax - xMin;         // 0.018
    const midX = (xMin + xMax) / 2;
    const pW = zMax - zMin;            // 0.655
    const midZ = (zMin + zMax) / 2;
    const pH = 1.715 - 0.585;          // 1.130
    const midY = (0.585 + 1.715) / 2;  // 1.150
    const border = 0.022;

    // 细柚木棕门框（2.2cm）
    batch.addFrame('wood_teak_brown', pW, pH, thick, border, {
      pos: [midX, midY, midZ],
      faceAxis: 'x',
      radius: 0.0025,
    });

    // 内嵌和纸门芯（#EDE4D1 暖和纸）
    batch.addBox('washi_paper', thick - 0.006, pH - border * 1.9, pW - border * 1.9, {
      pos: [midX, midY, midZ],
      grain: 'y',
      uvScale: 1.15,
      radius: 0.001,
    });

    // 圆形黄铜凹拉手（引手，φ5.5cm -> r=0.0275，y=1.10，外圈黄铜+内凹深铜/黑底）
    const faceX = xMin + 0.003;
    const pullY = 1.10;
    batch.addTorus('metal_brass', 0.0275, 0.0038, 10, 24, {
      pos: [faceX - 0.001, pullY, pullZ],
      rot: [0, Math.PI / 2, 0],
    });
    batch.addCylinder('wood_teak_brown', 0.0245, 0.0245, 0.004, 20, {
      pos: [faceX + 0.001, pullY, pullZ],
      rot: [0, 0, Math.PI / 2],
    });
  };

  // 北扇（外轨 x 2.190->2.208）：z 3.072->3.727，引手在 z=3.13
  addFusumaLeaf({
    xMin: 2.190,
    xMax: 2.208,
    zMin: 3.072,
    zMax: 3.727,
    pullZ: 3.13,
  });

  // 南扇（内轨 x 2.212->2.230）：默认推到北侧 z 3.080->3.735，完整露出南半内部（z 3.735->4.318）！
  addFusumaLeaf({
    xMin: 2.212,
    xMax: 2.230,
    zMin: 3.080,
    zMax: 3.735,
    pullZ: 3.675, // 距南外缘 6cm
  });

  // =========================================================================
  // 3. 柜内结构与南半露出陈设（黄铜挂衣杆 + 6 件短上衣 + 藤筐 + 叠放毛衣）
  // =========================================================================
  // 复古黄铜挂衣杆（φ1.9cm -> r=0.0095，x=2.47, y=1.60, z 3.08->4.31）
  const rodX = 2.47;
  const rodY = 1.60;
  batch.addCylinder('metal_brass', 0.0095, 0.0095, 1.23, 14, {
    pos: [rodX, rodY, 3.695],
    rot: [Math.PI / 2, 0, 0],
  });
  // 两端黄铜法兰座
  for (const rz of [3.082, 4.308]) {
    batch.addCylinder('metal_brass', 0.022, 0.022, 0.012, 14, {
      pos: [rodX, rodY, rz],
      rot: [Math.PI / 2, 0, 0],
    });
  }

  // 6 件日系棉麻短上衣/开衫（集中于南半露出区 z 3.77->4.25，下摆 y 0.85~1.00，复古黄铜钩 + 木衣架）
  const garmentMats = [
    'fabric_olive',
    'fabric_linen_oat',
    'fabric_navy',
    'fabric_stripe_cream',
    'fabric_indigo',
    'fabric_honey',
  ];
  for (let i = 0; i < garmentMats.length; i++) {
    const gz = 3.78 + i * 0.092;
    const matKey = garmentMats[i];
    const hemY = 0.86 + rng() * 0.13; // 下摆严格在 y 0.85~1.00
    const shoulderY = rodY - 0.082;   // 1.518
    const gLen = shoulderY - hemY;    // ~0.53..0.66
    const gWidth = 0.34 + rng() * 0.05;
    const gThick = 0.036 + rng() * 0.016;
    const gYaw = (rng() - 0.5) * 0.07;

    // 黄铜衣架挂钩 + 栎木肩架
    batch.addTorus('metal_brass', 0.016, 0.0026, 6, 12, {
      pos: [rodX, rodY + 0.004, gz],
      rot: [0, Math.PI / 2, 0],
      arc: Math.PI * 1.4,
    });
    batch.addBox('wood_oak_natural', gWidth * 0.86, 0.013, 0.010, {
      pos: [rodX, shoulderY + 0.020, gz],
      rot: [0, gYaw, 0],
      radius: 0.004,
    });

    // 衣服肩领部
    batch.addBox(matKey, gWidth, 0.10, gThick, {
      pos: [rodX, shoulderY - 0.032, gz],
      rot: [0, gYaw, 0],
      radius: 0.016,
      segments: 2,
    });
    // 衣服下摆垂坠段
    const bodyLen = Math.max(0.28, gLen - 0.075);
    batch.addBox(matKey, gWidth * 1.03, bodyLen, gThick * 1.12, {
      pos: [rodX + (rng() - 0.5) * 0.012, shoulderY - 0.075 - bodyLen / 2, gz],
      rot: [0, gYaw + (rng() - 0.5) * 0.04, (rng() - 0.5) * 0.025],
      radius: 0.015,
      segments: 2,
    });
  }

  // 内底（y = 0.57）南半露出区：1 只藤编筐 + 叠放日系针织毛衣（零白色塑料箱）
  const intFloorY = 0.570;
  // 藤编收纳筐（z ≈ 3.91）
  batch.addBox('rattan_weave', 0.36, 0.19, 0.30, {
    pos: [2.46, intFloorY + 0.095, 3.91],
    radius: 0.014,
  });
  batch.addBox('rattan_weave', 0.37, 0.016, 0.31, {
    pos: [2.46, intFloorY + 0.186, 3.91],
    radius: 0.006,
  });
  // 叠放针织毛衣（z ≈ 4.19，三层软糯圆角折衣）
  batch.addBox('fabric_linen_oat', 0.32, 0.068, 0.22, {
    pos: [2.47, intFloorY + 0.034, 4.19],
    rot: [0, 0.05, 0],
    radius: 0.015,
  });
  batch.addBox('fabric_olive', 0.30, 0.062, 0.21, {
    pos: [2.47, intFloorY + 0.098, 4.19],
    rot: [0, -0.04, 0],
    radius: 0.015,
  });
  batch.addBox('fabric_indigo', 0.28, 0.052, 0.19, {
    pos: [2.47, intFloorY + 0.152, 4.19],
    rot: [0, 0.07, 0],
    radius: 0.014,
  });

  batch.commit(group, 'wardrobe');
  return group;
}

// 兼容导出名
export { buildWardrobe as buildOshiire };

// 床头柜（东墙 x: 2.33 -> 2.77, z: 1.62 -> 2.02, 高 0.50，柚木棕带单抽屉 + 开放格 + 收分腿，保留 V1）
export function buildNightstand(ctx, cfg, bookCollector) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_nightstand';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(90905);

  const ns = cfg.nightstand;
  const { minX, maxX, minZ, maxZ, height } = ns;
  const depth = maxX - minX;         // 0.44
  const width = maxZ - minZ;         // 0.40
  const centerX = (minX + maxX) / 2; // 2.55
  const centerZ = (minZ + maxZ) / 2; // 1.82

  const legH = 0.16;
  const boardT = 0.020;
  const boxBottomY = legH;
  const boxH = height - legH; // 0.34
  const boxMidY = boxBottomY + boxH / 2;

  for (const dx of [-depth / 2 + 0.045, depth / 2 - 0.045]) {
    for (const dz of [-width / 2 + 0.045, width / 2 - 0.045]) {
      batch.addCylinder('wood_teak_brown', 0.017, 0.011, legH, 14, {
        pos: [centerX + dx, legH / 2, centerZ + dz],
      });
      batch.addCylinder('metal_black', 0.0115, 0.012, 0.008, 12, {
        pos: [centerX + dx, 0.004, centerZ + dz],
      });
    }
  }

  batch.addBox('wood_teak_brown', depth, boardT, width, {
    pos: [centerX, height - boardT / 2, centerZ],
    grain: 'z',
    radius: 0.005,
  });
  batch.addBox('wood_teak_brown', depth - 0.008, boardT, width, {
    pos: [centerX, boxBottomY + boardT / 2, centerZ],
    grain: 'z',
    radius: 0.004,
  });

  const sideH = boxH - boardT * 2;
  for (const side of [-1, 1]) {
    batch.addBox('wood_teak_brown', depth - 0.008, sideH, boardT, {
      pos: [centerX, boxMidY, centerZ + side * (width / 2 - boardT / 2)],
      grain: 'y',
      radius: 0.004,
    });
  }
  batch.addBox('wood_teak_brown', 0.014, sideH, width - boardT * 2, {
    pos: [maxX - 0.012, boxMidY, centerZ],
    grain: 'z',
    radius: 0.003,
  });

  const midDivY = 0.328;
  batch.addBox('wood_teak_brown', depth - 0.024, 0.016, width - boardT * 2, {
    pos: [centerX + 0.004, midDivY, centerZ],
    grain: 'z',
    radius: 0.003,
  });

  const drawerH = height - boardT - midDivY - 0.014;
  const drawerY = midDivY + 0.008 + drawerH / 2;
  batch.addBox('wood_teak_brown', 0.020, drawerH, width - boardT * 2 - 0.006, {
    pos: [minX + 0.014, drawerY, centerZ],
    grain: 'z',
    radius: 0.004,
  });
  batch.addCylinder('metal_brass', 0.006, 0.006, 0.010, 12, {
    pos: [minX + 0.002, drawerY, centerZ],
    rot: [0, 0, Math.PI / 2],
  });
  batch.addCylinder('metal_brass', 0.013, 0.011, 0.012, 16, {
    pos: [minX - 0.006, drawerY, centerZ],
    rot: [0, 0, Math.PI / 2],
  });

  if (bookCollector) {
    bookCollector.addHorizontalStack({
      x: centerX - 0.04,
      yBottom: boxBottomY + boardT,
      z: centerZ,
      count: 2,
      baseLength: 0.21,
      baseDepth: 0.15,
      yaw: -Math.PI * 0.5,
      rng,
    });
  }

  batch.commit(group, 'nightstand');
  return group;
}
