// 西墙通顶书架（米白竖隔板 + 金柚木层板 + 下柜门 + 层板下小射灯 + 书架杂货内容，参考 4.png / 6.png）

import { GeometryBatcher, cloneEmissiveMat, createRNG } from './helpers.js';

export function buildBookshelf(ctx, cfg, bookCollector) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_bookshelf';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(40602);

  const bs = cfg.bookshelf;
  const { minX, maxX, minZ, maxZ, height, lowerHeight, dividerThickness, shelfThickness, shelfYs } = bs;
  const depth = maxX - minX;         // 0.36
  const totalW = maxZ - minZ;        // 2.25
  const centerZ = (minZ + maxZ) / 2; // 2.575

  // 3 个开间的边界 Z（4 块 25mm 竖隔板均分 2.25m）
  const baySpan = (totalW - dividerThickness) / 3; // 0.7417
  const dividerZs = [
    minZ + dividerThickness / 2,
    minZ + dividerThickness / 2 + baySpan,
    minZ + dividerThickness / 2 + baySpan * 2,
    maxZ - dividerThickness / 2,
  ];
  const bays = [0, 1, 2].map((i) => {
    const z0 = dividerZs[i] + dividerThickness / 2;
    const z1 = dividerZs[i + 1] - dividerThickness / 2;
    return { index: i, z0, z1, width: z1 - z0, midZ: (z0 + z1) / 2 };
  });

  // --- 1. 通顶书架主体结构 ---
  // 4 块米白竖隔板（通顶 y=0 -> 2.75，参考 4.png / 6.png 标志性米白竖框）
  for (const dz of dividerZs) {
    batch.addBox('lacquer_offwhite', depth, height, dividerThickness, {
      pos: [minX + depth / 2, height / 2, dz],
      grain: 'y',
      radius: 0.004,
    });
  }

  // 顶收口米白横板（贴顶面 y=2.75）
  batch.addBox('lacquer_offwhite', depth, 0.028, totalW, {
    pos: [minX + depth / 2, height - 0.014, centerZ],
    grain: 'z',
    radius: 0.003,
  });

  // 书架背部薄背板（米白，避免与墙面方案重叠穿帮同时让阴影层次干净）
  batch.addBox('lacquer_offwhite', 0.010, height - 0.02, totalW - 0.02, {
    pos: [minX + 0.006, height / 2, centerZ],
    grain: 'y',
    radius: 0.002,
  });

  // 下柜（y = 0 -> 0.85）：每开间含内缩踢脚、金柚木台面、双开平板门（带 3mm 中缝与顶部隐形扣手阴影缝）
  const toeKickH = 0.045;
  const counterT = 0.026;
  const doorH = lowerHeight - toeKickH - counterT - 0.008; // 约 0.771m
  const doorCenterY = toeKickH + doorH / 2 + 0.002;
  const doorX = maxX - 0.014;

  for (const bay of bays) {
    // 踢脚板（略内缩）
    batch.addBox('wood_golden_teak', depth - 0.055, toeKickH, bay.width - 0.004, {
      pos: [minX + (depth - 0.055) / 2, toeKickH / 2, bay.midZ],
      grain: 'z',
      radius: 0.003,
    });

    // 下柜内箱体底板与暗背（防门缝透光）
    batch.addBox('wood_golden_teak', depth - 0.032, lowerHeight - toeKickH - counterT, bay.width - 0.006, {
      pos: [minX + 0.012 + (depth - 0.032) / 2, toeKickH + (lowerHeight - toeKickH - counterT) / 2, bay.midZ],
      grain: 'y',
      radius: 0.003,
    });

    // 下柜顶台面板（y = 0.85，金柚木）
    batch.addBox('wood_golden_teak', depth - 0.004, counterT, bay.width - 0.002, {
      pos: [minX + (depth - 0.004) / 2, lowerHeight - counterT / 2, bay.midZ],
      grain: 'z',
      radius: 0.0045,
    });

    // 双开平板门（2 扇，竖向木纹，中缝 3.5mm，顶部留 6mm 隐形拉手缝）
    const singleDoorW = (bay.width - 0.010) / 2;
    for (const side of [-1, 1]) {
      const dz = bay.midZ + side * (singleDoorW / 2 + 0.002);
      batch.addBox('wood_golden_teak', 0.020, doorH, singleDoorW, {
        pos: [doorX, doorCenterY, dz],
        grain: 'y',
        radius: 0.004,
      });
    }
  }

  // 上部 4 层金柚木层板（y ≈ 1.25 / 1.62 / 2.00 / 2.38）
  const shelfDepth = depth - 0.022;
  const shelfCenterX = minX + 0.011 + shelfDepth / 2;

  for (const sy of shelfYs) {
    for (const bay of bays) {
      batch.addBox('wood_golden_teak', shelfDepth, shelfThickness, bay.width - 0.002, {
        pos: [shelfCenterX, sy - shelfThickness / 2, bay.midZ],
        grain: 'z',
        radius: 0.0045,
      });
    }
  }

  // --- 2. 层板下小射灯（外观 + 发光透镜 + 登记锚点 shelfPuck_0..5） ---
  const puckLensMat = cloneEmissiveMat(ctx, 'ceramic_white', 0xffe0a8, 0.0);
  if (typeof ctx.addEmissive === 'function') {
    ctx.addEmissive('shelfPucks', puckLensMat, { day: 0.0, dusk: 0.45, night: 2.2 });
  }

  // 在 3 个开间的 y=1.62 与 y=2.38 层板底面布置 6 颗核心射灯锚点，并在 y=1.25 / 2.00 补充视觉灯体
  const anchorConfigs = [
    { bay: 0, sy: shelfYs[1] }, // shelfPuck_0: 北格中层
    { bay: 1, sy: shelfYs[0] }, // shelfPuck_1: 中格下层（照亮复古收音机与双反相机）
    { bay: 2, sy: shelfYs[1] }, // shelfPuck_2: 南格中层（照亮书区）
    { bay: 0, sy: shelfYs[3] }, // shelfPuck_3: 北格顶层手办盒
    { bay: 1, sy: shelfYs[3] }, // shelfPuck_4: 中格复古小电视
    { bay: 2, sy: shelfYs[3] }, // shelfPuck_5: 南格手办盒
  ];

  const allPuckSpots = [];
  for (let bi = 0; bi < 3; bi++) {
    for (const sy of shelfYs) {
      allPuckSpots.push({ bay: bi, sy });
    }
  }

  // 所有 12 颗灯杯外观合批 + 透镜小圆片
  for (const spot of allPuckSpots) {
    const bay = bays[spot.bay];
    const px = maxX - 0.075;
    const py = spot.sy - shelfThickness - 0.004;
    const pz = bay.midZ;

    // 镀铬薄灯杯外壳
    batch.addCylinder('metal_chrome', 0.022, 0.020, 0.008, 16, {
      pos: [px, py, pz],
    });
    // 发光灯珠透镜（共享同一 emissive 材质，单独轻量 Mesh 或合批；仅需 1 个 merged 透镜 mesh 更省 draw call）
  }

  // 将 12 个发光圆片直接做成一个 InstancedMesh（1 draw call!）
  {
    const lensGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.003, 14);
    const lensInst = new THREE.InstancedMesh(lensGeo, puckLensMat, allPuckSpots.length);
    lensInst.name = 'bookshelf_puck_lenses';
    const dummy = new THREE.Object3D();
    allPuckSpots.forEach((spot, idx) => {
      const bay = bays[spot.bay];
      dummy.position.set(maxX - 0.075, spot.sy - shelfThickness - 0.008, bay.midZ);
      dummy.updateMatrix();
      lensInst.setMatrixAt(idx, dummy.matrix);
    });
    lensInst.instanceMatrix.needsUpdate = true;
    group.add(lensInst);
  }

  // 注册 6 个灯光锚点 shelfPuck_0..5
  anchorConfigs.forEach((cfgSpot, idx) => {
    const bay = bays[cfgSpot.bay];
    const anchor = new THREE.Object3D();
    anchor.name = `anchor_shelfPuck_${idx}`;
    anchor.position.set(maxX - 0.075, cfgSpot.sy - shelfThickness - 0.018, bay.midZ);
    group.add(anchor);
    if (typeof ctx.addAnchor === 'function') {
      ctx.addAnchor(`shelfPuck_${idx}`, anchor);
    }
  });

  // --- 3. 书架丰富内容（参考 4.png / 6.png） ---
  // 各层台面顶 Y：
  const Y0 = lowerHeight; // 0.85（下柜顶面）
  const Y1 = shelfYs[0];  // 1.25
  const Y2 = shelfYs[1];  // 1.62
  const Y3 = shelfYs[2];  // 2.00
  const Y4 = shelfYs[3];  // 2.38

  // 辅助：白色 Muji 风收纳盒（圆角箱体 + 盒盖缝线 + 胶囊形圆角提手凹槽，参考 4.png / 6.png）
  const addWhiteBox = (x, yBottom, z, dBox, hBox, wBox, matKey = 'plastic_white', withToteArch = false) => {
    // 箱体主体
    batch.addBox(matKey, dBox, hBox - 0.010, wBox, {
      pos: [x, yBottom + (hBox - 0.010) / 2, z],
      radius: 0.009,
    });
    // 盒盖微檐与阴影缝
    batch.addBox(matKey, dBox + 0.007, 0.013, wBox + 0.007, {
      pos: [x, yBottom + hBox - 0.006, z],
      radius: 0.0045,
    });
    // 正面圆角胶囊形提手孔（白色微凸包边 + 深色胶囊内槽，告别生硬黑方块）
    const hx = x + dBox / 2;
    const hy = yBottom + hBox - 0.044;
    batch.addGeo(matKey, new THREE.CapsuleGeometry(0.012, 0.052, 4, 10), {
      pos: [hx - 0.001, hy, z],
      rot: [Math.PI / 2, 0, 0],
      uvOffset: false,
    });
    batch.addGeo('metal_black', new THREE.CapsuleGeometry(0.0075, 0.044, 4, 10), {
      pos: [hx + 0.002, hy, z],
      rot: [Math.PI / 2, 0, 0],
      uvOffset: false,
    });

    // 参考 6.png 左下标志性带顶提手与中央标签窗的白色收纳提箱
    if (withToteArch) {
      // 顶部圆弧提耳
      batch.addBox(matKey, 0.014, 0.036, 0.145, {
        pos: [hx - 0.012, yBottom + hBox + 0.014, z],
        radius: 0.012,
      });
      batch.addGeo('metal_black', new THREE.CapsuleGeometry(0.008, 0.056, 4, 10), {
        pos: [hx - 0.005, yBottom + hBox + 0.016, z],
        rot: [Math.PI / 2, 0, 0],
        uvOffset: false,
      });
      // 正面中央复古标签窗框
      batch.addBox('metal_black', 0.005, 0.072, 0.092, {
        pos: [hx + 0.001, yBottom + hBox * 0.48, z],
        radius: 0.003,
      });
      batch.addBox('washi_paper', 0.006, 0.044, 0.058, {
        pos: [hx + 0.002, yBottom + hBox * 0.48, z],
        radius: 0.002,
      });
    }
  };

  // 辅助：藤编收纳筐（带翻边口沿，可单放或叠放，参考 4.png / 6.png）
  const addRattanBasket = (x, yBottom, z, dB, hB, wB) => {
    batch.addBox('rattan_weave', dB, hB, wB, {
      pos: [x, yBottom + hB / 2, z],
      radius: 0.014,
    });
    // 上口编织粗边沿
    batch.addBox('rattan_weave', dB + 0.008, 0.016, wB + 0.008, {
      pos: [x, yBottom + hB - 0.008, z],
      radius: 0.006,
    });
  };

  // 辅助：亚克力透明手办展示盒 + 内部精细潮玩公仔（参考 4.png / 6.png 顶层）
  const addAcrylicShowcase = (bay, yBottom, variant = 0) => {
    const boxW = bay.width - 0.05;
    const boxH = 0.295;
    const boxD = 0.25;
    const cx = 0.185;
    const cz = bay.midZ;

    // 底部木/白托盘与细边框收口
    batch.addBox('lacquer_offwhite', boxD, 0.014, boxW, {
      pos: [cx, yBottom + 0.007, cz],
      radius: 0.003,
    });
    batch.addBox('lacquer_offwhite', boxD, 0.007, boxW, {
      pos: [cx, yBottom + boxH + 0.012, cz],
      radius: 0.002,
    });
    // 亚克力透明罩五面薄板 + 四角细棱条
    const t = 0.004;
    batch.addBox('glass_clear', t, boxH, boxW, { pos: [cx + boxD / 2, yBottom + boxH / 2 + 0.01, cz], radius: 0.001 });
    batch.addBox('glass_clear', boxD, boxH, t, { pos: [cx, yBottom + boxH / 2 + 0.01, cz - boxW / 2], radius: 0.001 });
    batch.addBox('glass_clear', boxD, boxH, t, { pos: [cx, yBottom + boxH / 2 + 0.01, cz + boxW / 2], radius: 0.001 });

    const figY = yBottom + 0.014;
    // 辅助：分叉小鹿潮玩（身体+四肢+头+吻部+双耳+分叉鹿角+豆豆眼）
    const addDeerFigurine = (fz, outfitKey, scale = 1.0) => {
      const s = scale;
      // 双腿
      for (const side of [-1, 1]) {
        batch.addGeo('wood_teak_brown', new THREE.CapsuleGeometry(0.013 * s, 0.022 * s, 5, 10), {
          pos: [cx, figY + 0.022 * s, fz + side * 0.018 * s],
          uvOffset: false,
        });
      }
      // 圆润衣身
      batch.addGeo(outfitKey, new THREE.CapsuleGeometry(0.032 * s, 0.038 * s, 6, 12), {
        pos: [cx, figY + 0.072 * s, fz],
        uvOffset: false,
      });
      // 可爱小手臂
      for (const side of [-1, 1]) {
        batch.addGeo(outfitKey, new THREE.CapsuleGeometry(0.011 * s, 0.028 * s, 5, 10), {
          pos: [cx + 0.008 * s, figY + 0.074 * s, fz + side * 0.038 * s],
          rot: [side * 0.45, 0, -0.2],
          uvOffset: false,
        });
      }
      // 头部 + 浅色小鼻子吻部 + 圆耳
      batch.addSphere('wood_honey', 0.044 * s, 16, 12, {
        pos: [cx, figY + 0.138 * s, fz],
        scale: [1.05, 0.96, 1.0],
      });
      batch.addSphere('washi_paper', 0.017 * s, 12, 10, {
        pos: [cx + 0.040 * s, figY + 0.128 * s, fz],
        scale: [0.85, 0.78, 1.1],
      });
      batch.addSphere('metal_black', 0.006 * s, 8, 8, {
        pos: [cx + 0.052 * s, figY + 0.132 * s, fz],
      });
      for (const side of [-1, 1]) {
        // 眼睛
        batch.addSphere('metal_black', 0.0055 * s, 8, 8, {
          pos: [cx + 0.040 * s, figY + 0.146 * s, fz + side * 0.018 * s],
        });
        // 圆耳朵
        batch.addSphere('wood_honey', 0.016 * s, 10, 8, {
          pos: [cx - 0.004 * s, figY + 0.162 * s, fz + side * 0.042 * s],
          scale: [0.55, 0.85, 1.2],
        });
        // 分叉鹿角（主枝 + 侧叉）
        batch.addCylinder('wood_teak_brown', 0.0045 * s, 0.006 * s, 0.062 * s, 8, {
          pos: [cx, figY + 0.198 * s, fz + side * 0.024 * s],
          rot: [side * -0.32, 0, 0],
        });
        batch.addCylinder('wood_teak_brown', 0.0035 * s, 0.0045 * s, 0.032 * s, 8, {
          pos: [cx, figY + 0.208 * s, fz + side * 0.042 * s],
          rot: [side * -0.95, 0, 0],
        });
      }
    };

    if (variant === 0) {
      // 组合 A：分叉小鹿潮玩 + 软萌小象 + 胖乎乎团子公仔（参考 6.png 左上）
      addDeerFigurine(cz - 0.20, 'fabric_navy', 1.0);

      // 2) 中间坐姿小象公仔（大圆招风耳 + 弯曲小象鼻 + 圆肚肚）
      const z2 = cz;
      batch.addSphere('fabric_linen_oat', 0.046, 16, 12, {
        pos: [cx, figY + 0.048, z2],
        scale: [0.95, 1.08, 1.02],
      });
      batch.addSphere('fabric_linen_oat', 0.038, 16, 12, {
        pos: [cx + 0.004, figY + 0.116, z2],
      });
      // 坐姿小胖脚
      for (const side of [-1, 1]) {
        batch.addSphere('fabric_linen_oat', 0.016, 10, 8, {
          pos: [cx + 0.036, figY + 0.018, z2 + side * 0.024],
          scale: [1.2, 0.85, 0.9],
        });
        // 大圆招风耳
        batch.addCylinder('fabric_linen_oat', 0.030, 0.030, 0.009, 16, {
          pos: [cx - 0.006, figY + 0.118, z2 + side * 0.044],
          rot: [0, side * 0.25, Math.PI / 2],
        });
        batch.addSphere('metal_black', 0.005, 8, 8, {
          pos: [cx + 0.038, figY + 0.126, z2 + side * 0.016],
        });
      }
      // 向上微翘的小象鼻
      batch.addTube('fabric_linen_oat', [
        [cx + 0.036, figY + 0.112, z2],
        [cx + 0.062, figY + 0.098, z2],
        [cx + 0.072, figY + 0.114, z2],
      ], 0.010, 12, 8);

      // 3) 右侧圆润白团子公仔（梨形软糯体态 + 腮红 + 小短手 + 豆豆眼）
      const z3 = cz + 0.20;
      batch.addSphere('ceramic_white', 0.062, 18, 14, {
        pos: [cx, figY + 0.058, z3],
        scale: [0.92, 0.96, 1.06],
      });
      batch.addSphere('ceramic_white', 0.046, 16, 12, {
        pos: [cx, figY + 0.105, z3],
        scale: [0.92, 0.88, 1.02],
      });
      for (const side of [-1, 1]) {
        batch.addSphere('metal_black', 0.0055, 8, 8, {
          pos: [cx + 0.048, figY + 0.098, z3 + side * 0.018],
        });
        batch.addSphere('wood_honey', 0.009, 8, 8, {
          pos: [cx + 0.046, figY + 0.084, z3 + side * 0.030],
          scale: [0.4, 0.7, 1.0],
        });
        batch.addSphere('ceramic_white', 0.013, 10, 8, {
          pos: [cx + 0.022, figY + 0.058, z3 + side * 0.058],
        });
      }
    } else {
      // 组合 B：橄榄绿小恐龙 + 焦糖色分叉小鹿 + 日系招财猫/木偶（参考 4.png 右上）
      // 1) 橄榄绿胖恐龙（含尾巴、小短手、背棘、大脑袋）
      const z1 = cz - 0.19;
      batch.addSphere('fabric_olive', 0.046, 16, 12, {
        pos: [cx, figY + 0.054, z1],
        scale: [1.05, 1.12, 0.92],
      });
      batch.addSphere('washi_paper', 0.034, 12, 10, {
        pos: [cx + 0.024, figY + 0.052, z1],
        scale: [0.65, 1.05, 0.85],
      });
      batch.addGeo('fabric_olive', new THREE.CapsuleGeometry(0.018, 0.045, 5, 10), {
        pos: [cx - 0.042, figY + 0.034, z1],
        rot: [0, 0, 1.15],
        uvOffset: false,
      });
      batch.addSphere('fabric_olive', 0.040, 16, 12, {
        pos: [cx + 0.014, figY + 0.132, z1],
        scale: [1.22, 0.94, 0.92],
      });
      for (const side of [-1, 1]) {
        batch.addSphere('fabric_olive', 0.016, 10, 8, {
          pos: [cx + 0.008, figY + 0.014, z1 + side * 0.024],
          scale: [1.2, 0.8, 0.85],
        });
        batch.addSphere('metal_black', 0.0055, 8, 8, {
          pos: [cx + 0.052, figY + 0.144, z1 + side * 0.018],
        });
      }
      // 4 颗背棘
      for (let sp = 0; sp < 4; sp++) {
        batch.addBox('wood_honey', 0.016, 0.016, 0.010, {
          pos: [cx - 0.030 - sp * 0.006, figY + 0.136 - sp * 0.028, z1],
          rot: [0, 0, 0.45],
          radius: 0.003,
        });
      }

      // 2) 中间焦糖色小鹿
      addDeerFigurine(cz + 0.02, 'leather_tan', 0.98);

      // 3) 右侧日系木质小熊/芥子木偶（Kokeshi 风格）
      const z3 = cz + 0.21;
      batch.addCylinder('fabric_navy', 0.028, 0.036, 0.092, 16, { pos: [cx, figY + 0.046, z3] });
      batch.addSphere('wood_honey', 0.038, 16, 12, { pos: [cx, figY + 0.124, z3] });
      batch.addSphere('wood_teak_brown', 0.039, 14, 10, {
        pos: [cx - 0.006, figY + 0.134, z3],
        thetaStart: 0,
        thetaLength: Math.PI * 0.48,
      });
      for (const side of [-1, 1]) {
        batch.addSphere('metal_black', 0.0045, 8, 8, {
          pos: [cx + 0.036, figY + 0.124, z3 + side * 0.014],
        });
      }
    }
  };

  // --- BAY 0（北开间，靠近电视柜，参考 6.png 左列） ---
  {
    const b = bays[0];
    // Y0 (0.85): 标志性带顶提手与标签窗白色收纳提箱 + 镀铬金属线筐（参考 6.png 左下）
    addWhiteBox(0.18, Y0, b.z0 + 0.20, 0.25, 0.24, 0.30, 'plastic_white', true);
    // 镀铬细铁丝收纳篮
    const wz = b.z1 - 0.18;
    batch.addBox('metal_chrome', 0.22, 0.005, 0.24, { pos: [0.18, Y0 + 0.005, wz], radius: 0.002 });
    for (const wy of [0.05, 0.10]) {
      batch.addFrame('metal_chrome', 0.24, 0.006, 0.22, 0.006, {
        pos: [0.18, Y0 + wy, wz],
        faceAxis: 'x',
        radius: 0.002,
      });
    }
    for (const dx of [-0.105, 0.105]) {
      for (const dz of [-0.115, 0.115]) {
        batch.addCylinder('metal_chrome', 0.003, 0.003, 0.105, 8, { pos: [0.18 + dx, Y0 + 0.052, wz + dz] });
      }
    }

    // Y1 (1.25): 整排艺术画册与横叠书本（参考 5.png / 6.png）
    if (bookCollector) {
      bookCollector.addWestShelfRow({
        yBottom: Y1,
        zStart: b.z0 + 0.015,
        zEnd: b.z1 - 0.015,
        minHeight: 0.19,
        maxHeight: 0.28,
        rng,
      });
    }

    // Y2 (1.62): 两个白色收纳箱
    addWhiteBox(0.18, Y2, b.z0 + 0.24, 0.26, 0.20, 0.38, 'plastic_white');
    addWhiteBox(0.18, Y2, b.z1 - 0.14, 0.24, 0.16, 0.20, 'lacquer_offwhite');

    // Y3 (2.00): 亚克力手办展示盒 A
    addAcrylicShowcase(b, Y3, 0);

    // Y4 (2.38): 顶层复古缝纫机轮廓摆件 + 黑色画框
    batch.addBox('wood_teak_brown', 0.18, 0.025, 0.30, { pos: [0.18, Y4 + 0.0125, b.z0 + 0.20], radius: 0.004 });
    batch.addBox('metal_black', 0.07, 0.15, 0.06, { pos: [0.18, Y4 + 0.095, b.z0 + 0.11], radius: 0.008 });
    batch.addBox('metal_black', 0.06, 0.045, 0.21, { pos: [0.18, Y4 + 0.16, b.z0 + 0.20], radius: 0.008 });
    batch.addCylinder('metal_chrome', 0.028, 0.028, 0.012, 16, { pos: [0.18, Y4 + 0.15, b.z0 + 0.08], rot: [Math.PI / 2, 0, 0] });
    // 右侧黑框装饰画靠墙
    batch.addFrame('metal_black', 0.26, 0.20, 0.018, 0.016, { pos: [0.15, Y4 + 0.105, b.z1 - 0.17], faceAxis: 'x' });
    batch.addBox('washi_paper', 0.006, 0.17, 0.23, { pos: [0.145, Y4 + 0.105, b.z1 - 0.17], radius: 0.001 });
  }

  // --- BAY 1（中开间：复古收音机、双反相机、藤编筐、复古小电视与红台灯，参考 6.png 中列） ---
  {
    const b = bays[1];

    // Y0 (0.85): 复古立体声收音机（Boombox） + 双反相机（TLR）
    {
      // 复古银黑收音机（左半，宽 0.34m）
      const rx = 0.18;
      const rz = b.z0 + 0.21;
      batch.addBox('metal_black', 0.14, 0.20, 0.34, {
        pos: [rx, Y0 + 0.10, rz],
        radius: 0.007,
      });
      // 前面板银灰/镀铬饰板
      batch.addBox('metal_chrome', 0.012, 0.175, 0.315, {
        pos: [rx + 0.068, Y0 + 0.10, rz],
        radius: 0.004,
      });
      // 左右双圆形喇叭网罩
      for (const dz of [-0.105, 0.105]) {
        batch.addCylinder('metal_black', 0.052, 0.052, 0.012, 20, {
          pos: [rx + 0.074, Y0 + 0.088, rz + dz],
          rot: [0, 0, Math.PI / 2],
        });
        batch.addTorus('metal_chrome', 0.052, 0.004, 8, 22, {
          pos: [rx + 0.079, Y0 + 0.088, rz + dz],
          rot: [0, Math.PI / 2, 0],
        });
      }
      // 中间磁带仓 + 顶部频率窗 + 提手
      batch.addBox('metal_black', 0.010, 0.072, 0.082, {
        pos: [rx + 0.074, Y0 + 0.086, rz],
        radius: 0.003,
      });
      batch.addBox('washi_paper', 0.006, 0.022, 0.18, {
        pos: [rx + 0.076, Y0 + 0.155, rz],
        radius: 0.002,
      });
      // 顶部提手
      batch.addTube('metal_chrome', [
        [rx, Y0 + 0.20, rz - 0.12],
        [rx, Y0 + 0.245, rz - 0.11],
        [rx, Y0 + 0.245, rz + 0.11],
        [rx, Y0 + 0.20, rz + 0.12],
      ], 0.007, 18, 8);
    }

    // 复古双反相机（Rolleiflex TLR，立在收音机旁）
    {
      const cx = 0.20;
      const cz = b.z1 - 0.14;
      // 黑色荔枝纹相机机身
      batch.addBox('metal_black', 0.105, 0.17, 0.105, {
        pos: [cx, Y0 + 0.085, cz],
        radius: 0.006,
      });
      // 镀铬上下边缘包框
      batch.addBox('metal_chrome', 0.110, 0.014, 0.110, {
        pos: [cx, Y0 + 0.172, cz],
        radius: 0.003,
      });
      // 顶部腰平取景器折叠罩
      batch.addBox('metal_black', 0.088, 0.048, 0.088, {
        pos: [cx, Y0 + 0.20, cz],
        radius: 0.004,
      });
      // 正面上下双镜头（镀铬镜环 + 黑色镜片）
      for (const ly of [0.062, 0.124]) {
        batch.addCylinder('metal_chrome', 0.026, 0.028, 0.024, 18, {
          pos: [cx + 0.056, Y0 + ly, cz],
          rot: [0, 0, Math.PI / 2],
        });
        batch.addCylinder('screen_black', 0.020, 0.020, 0.008, 16, {
          pos: [cx + 0.068, Y0 + ly, cz],
          rot: [0, 0, Math.PI / 2],
        });
      }
      // 侧面镀铬过片摇柄
      batch.addCylinder('metal_chrome', 0.015, 0.015, 0.016, 14, {
        pos: [cx, Y0 + 0.095, cz + 0.058],
        rot: [Math.PI / 2, 0, 0],
      });
    }

    // Y1 (1.25): 叠放的藤编筐 + 小圆白台灯（发光）+ 几本书（参考 6.png）
    addRattanBasket(0.18, Y1, b.z1 - 0.19, 0.25, 0.12, 0.28);
    addRattanBasket(0.18, Y1 + 0.122, b.z1 - 0.19, 0.24, 0.11, 0.27);
    // 发光迷你磨砂球灯
    const miniLampMat = cloneEmissiveMat(ctx, 'ceramic_white', 0xffd28e, 0.1);
    if (typeof ctx.addEmissive === 'function') {
      ctx.addEmissive('shelfMiniLamp', miniLampMat, { day: 0.05, dusk: 0.7, night: 1.8 });
    }
    const miniLamp = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), miniLampMat);
    miniLamp.name = 'bookshelf_mini_lamp';
    miniLamp.position.set(0.20, Y1 + 0.058, b.z0 + 0.16);
    miniLamp.scale.set(1, 1.18, 1);
    group.add(miniLamp);
    batch.addCylinder('wood_teak_brown', 0.040, 0.044, 0.016, 16, {
      pos: [0.20, Y1 + 0.008, b.z0 + 0.16],
    });
    // 几本横放的书陪衬
    if (bookCollector) {
      bookCollector.addHorizontalStack({
        x: 0.19,
        yBottom: Y1,
        z: b.z0 + 0.34,
        count: 3,
        baseLength: 0.18,
        baseDepth: 0.16,
        yaw: Math.PI * 0.5,
        rng,
      });
    }

    // Y2 (1.62): 藤编篮 + 白色高收纳盒 + 金属圆罐（参考 6.png）
    addRattanBasket(0.18, Y2, b.z0 + 0.14, 0.22, 0.15, 0.22);
    addWhiteBox(0.18, Y2, b.midZ + 0.02, 0.24, 0.21, 0.22, 'plastic_white');
    batch.addCylinder('metal_chrome', 0.068, 0.068, 0.155, 22, {
      pos: [0.19, Y2 + 0.078, b.z1 - 0.11],
    });

    // Y3 (2.00): 复古木壳迷你电视/收音机 + 迷你折臂台灯（参考 6.png 中上）
    {
      const tx = 0.18;
      const tz = b.z0 + 0.24;
      batch.addBox('wood_teak_brown', 0.22, 0.27, 0.36, {
        pos: [tx, Y3 + 0.135, tz],
        radius: 0.010,
      });
      // 复古圆角微凸暗玻璃屏幕
      batch.addBox('screen_black', 0.018, 0.21, 0.25, {
        pos: [tx + 0.106, Y3 + 0.135, tz - 0.03],
        radius: 0.012,
      });
      // 右侧白色调频面板 + 两个复古旋钮
      batch.addBox('washi_paper', 0.008, 0.20, 0.065, {
        pos: [tx + 0.110, Y3 + 0.135, tz + 0.13],
        radius: 0.003,
      });
      for (const ky of [0.09, 0.15]) {
        batch.addCylinder('metal_black', 0.014, 0.015, 0.014, 14, {
          pos: [tx + 0.116, Y3 + ky, tz + 0.13],
          rot: [0, 0, Math.PI / 2],
        });
      }

      // 旁边迷你折臂台灯（铁锈红/木质风格，参考 6.png）
      const lx = 0.19;
      const lz = b.z1 - 0.13;
      batch.addCylinder('wood_teak_brown', 0.052, 0.056, 0.016, 16, { pos: [lx, Y3 + 0.008, lz] });
      batch.addTube('wood_teak_brown', [
        [lx, Y3 + 0.016, lz],
        [lx - 0.03, Y3 + 0.13, lz + 0.04],
        [lx + 0.03, Y3 + 0.23, lz - 0.04],
      ], 0.006, 16, 8);
      batch.addCylinder('wood_teak_brown', 0.018, 0.044, 0.065, 16, {
        pos: [lx + 0.045, Y3 + 0.215, lz - 0.06],
        rot: [0.4, 0, -0.45],
      });
    }

    // Y4 (2.38): 顶层简洁陈列小灯与木圆盘
    batch.addCylinder('metal_black', 0.045, 0.05, 0.015, 14, { pos: [0.18, Y4 + 0.008, b.z0 + 0.18] });
    batch.addCylinder('metal_black', 0.006, 0.006, 0.16, 10, { pos: [0.18, Y4 + 0.09, b.z0 + 0.18] });
    batch.addCylinder('metal_black', 0.016, 0.045, 0.055, 14, { pos: [0.20, Y4 + 0.17, b.z0 + 0.18], rot: [0, 0, -0.5] });
    batch.addCylinder('wood_honey', 0.075, 0.075, 0.012, 18, { pos: [0.14, Y4 + 0.11, b.z1 - 0.20], rot: [0, 0, Math.PI / 2 - 0.18] });
  }

  // --- BAY 2（南开间，紧邻书桌，参考 2.png / 3.png / 6.png 右列） ---
  {
    const b = bays[2];

    // Y0 (0.85): 下层书籍与档案盒
    if (bookCollector) {
      bookCollector.addWestShelfRow({
        yBottom: Y0,
        zStart: b.z0 + 0.015,
        zEnd: b.z1 - 0.22,
        minHeight: 0.20,
        maxHeight: 0.28,
        rng,
      });
    }
    addWhiteBox(0.18, Y0, b.z1 - 0.11, 0.24, 0.22, 0.18, 'lacquer_offwhite');

    // Y1 (1.25): 满满一排艺术书与设计画册（参考 2.png 左上）
    if (bookCollector) {
      bookCollector.addWestShelfRow({
        yBottom: Y1,
        zStart: b.z0 + 0.012,
        zEnd: b.z1 - 0.012,
        minHeight: 0.21,
        maxHeight: 0.29,
        rng,
        allowStack: false,
      });
    }

    // Y2 (1.62): 第二排精装画册（参考 2.png / 3.png）
    if (bookCollector) {
      bookCollector.addWestShelfRow({
        yBottom: Y2,
        zStart: b.z0 + 0.012,
        zEnd: b.z1 - 0.012,
        minHeight: 0.20,
        maxHeight: 0.29,
        rng,
        allowStack: true,
      });
    }

    // Y3 (2.00): 亚克力手办展示盒 B（参考 3.png）
    addAcrylicShowcase(b, Y3, 1);

    // Y4 (2.38): 顶层牛皮/木色与白色杂物收纳箱叠放（参考 3.png 顶格）
    addWhiteBox(0.18, Y4, b.z0 + 0.15, 0.25, 0.11, 0.24, 'lacquer_offwhite');
    addWhiteBox(0.18, Y4 + 0.114, b.z0 + 0.15, 0.24, 0.10, 0.23, 'lacquer_offwhite');
    addWhiteBox(0.18, Y4, b.z1 - 0.20, 0.25, 0.13, 0.34, 'wood_golden_teak');
    addWhiteBox(0.18, Y4 + 0.134, b.z1 - 0.20, 0.25, 0.13, 0.34, 'wood_golden_teak');
  }

  batch.commit(group, 'bookshelf');
  return group;
}
